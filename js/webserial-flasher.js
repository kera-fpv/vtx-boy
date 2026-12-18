/**
 * VTX-BOY WebSerial Firmware Flasher
 * Zero-dependency browser port of VTX-BOY's proven ESP32 / ESP32-S3 ROM Bootloader SLIP flasher (--no-stub).
 * Supports:
 *   - Seeed Studio XIAO ESP32S3 / Sense (Native USB-JTAG/Serial + RTC WDT disable + 8MB SPI flash)
 *   - M5Stack ATOM Lite (ESP32-PICO-D4 SiP eFuse SPI pin auto-config + 4MB SPI flash)
 *   - Hardware chip mismatch protection & hardware SPI_FLASH_MD5 verification
 */
(function () {
  "use strict";

  const OP_FLASH_BEGIN    = 0x02;
  const OP_FLASH_DATA     = 0x03;
  const OP_SYNC           = 0x08;
  const OP_WRITE_REG      = 0x09;
  const OP_READ_REG       = 0x0a;
  const OP_SPI_SET_PARAMS = 0x0b;
  const OP_SPI_ATTACH     = 0x0d;
  const OP_SPI_FLASH_MD5  = 0x13;
  const OP_GET_SECURITY   = 0x14;

  const SLIP_END     = 0xc0;
  const SLIP_ESC     = 0xdb;
  const SLIP_ESC_END = 0xdc;
  const SLIP_ESC_ESC = 0xdd;
  const CHK_MAGIC    = 0xef;

  const FLASH_BLOCK_SIZE = 0x400; // 1024 bytes per ROM block
  const ROM_STATUS_BYTES = 4;

  const CHIP_MAGIC_ADDR = 0x40001000;
  const MAGIC_ESP32     = 0x00f01d83;
  const MAGIC_ESP32S3   = 0x00000009;

  // ESP32-S3 USB-JTAG/Serial & RTC WDT registers
  const S3_UART_DEV_BUF_NO  = 0x3fcef14c;
  const S3_UART_USB_JTAG    = 4;
  const S3_RTC_WDT_CONFIG0  = 0x60008090;
  const S3_RTC_WDT_WPROTECT = 0x600080b0;
  const S3_RTC_WDT_WKEY     = 0x50d83aa1;

  const FALLBACK_MANIFEST = {
    version: "4.1.4",
    targets: {
      tx: {
        id: "tx",
        title: "TX（機体カメラ送信側）",
        board: "Seeed Studio XIAO ESP32S3 Sense",
        chip: "esp32s3",
        flashSize: 8 * 1024 * 1024,
        hint: "カメラ基板＋付属U.FLアンテナを装着した XIAO ESP32S3 Sense を USB-C でPCに接続してください。",
        segments: [
          { name: "bootloader.bin", offset: 0x0000,  url: "./firmware/tx/bootloader.bin" },
          { name: "partitions.bin", offset: 0x8000,  url: "./firmware/tx/partitions.bin" },
          { name: "boot_app0.bin",  offset: 0xe000,  url: "./firmware/common/boot_app0.bin" },
          { name: "firmware.bin",   offset: 0x10000, url: "./firmware/tx/firmware.bin" }
        ]
      },
      rx_rf: {
        id: "rx_rf",
        title: "RX-RF（地上受信・USB-OTG側）",
        board: "Seeed Studio XIAO ESP32S3",
        chip: "esp32s3",
        flashSize: 8 * 1024 * 1024,
        hint: "地上受信用の XIAO ESP32S3 を USB-C でPCに接続してください（※ゴーグルのVRXベイからは必ず外してください）。",
        segments: [
          { name: "bootloader.bin", offset: 0x0000,  url: "./firmware/rx_rf/bootloader.bin" },
          { name: "partitions.bin", offset: 0x8000,  url: "./firmware/rx_rf/partitions.bin" },
          { name: "boot_app0.bin",  offset: 0xe000,  url: "./firmware/common/boot_app0.bin" },
          { name: "firmware.bin",   offset: 0x10000, url: "./firmware/rx_rf/firmware.bin" }
        ]
      },
      rx_cvbs: {
        id: "rx_cvbs",
        title: "RX-CVBS（アナログ映像出力側）",
        board: "M5Stack ATOM Lite (初代 ESP32-PICO-D4)",
        chip: "esp32",
        flashSize: 4 * 1024 * 1024,
        hint: "アナログゴーグル併用構成（パターンB）のみ使用します。M5Stack ATOM Lite をゴーグルから外して USB-C 接続してください。",
        segments: [
          { name: "bootloader.bin", offset: 0x1000,  url: "./firmware/rx_cvbs/bootloader.bin" },
          { name: "partitions.bin", offset: 0x8000,  url: "./firmware/rx_cvbs/partitions.bin" },
          { name: "boot_app0.bin",  offset: 0xe000,  url: "./firmware/common/boot_app0.bin" },
          { name: "firmware.bin",   offset: 0x10000, url: "./firmware/rx_cvbs/firmware.bin" }
        ]
      }
    }
  };

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  function hexEncode(bytes) {
    let s = "";
    for (let i = 0; i < bytes.length; i++) {
      s += bytes[i].toString(16).padStart(2, "0");
    }
    return s;
  }

  function pushU16Le(arr, v) {
    arr.push(v & 0xff, (v >>> 8) & 0xff);
  }

  function pushU32Le(arr, v) {
    arr.push(v & 0xff, (v >>> 8) & 0xff, (v >>> 16) & 0xff, (v >>> 24) & 0xff);
  }

  function readU32Le(u8, off) {
    return (
      (u8[off] |
        (u8[off + 1] << 8) |
        (u8[off + 2] << 16) |
        (u8[off + 3] << 24)) >>>
      0
    );
  }

  function xorChecksum(u8) {
    let st = CHK_MAGIC;
    for (let i = 0; i < u8.length; i++) st ^= u8[i];
    return st & 0xff;
  }

  // Compact RFC 1321 MD5 implementation for Uint8Array -> 32-char lowercase hex
  const MD5_K = new Uint32Array(64);
  for (let i = 0; i < 64; i++) {
    MD5_K[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296) >>> 0;
  }
  const MD5_S = [
    7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22,
    5,  9, 14, 20, 5,  9, 14, 20, 5,  9, 14, 20, 5,  9, 14, 20,
    4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23,
    6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21
  ];

  function md5Hex(inputU8) {
    const origLen = inputU8.length;
    const bitLenLo = (origLen * 8) >>> 0;
    const bitLenHi = Math.floor((origLen * 8) / 4294967296) >>> 0;
    const padLen = ((56 - ((origLen + 1) % 64)) + 64) % 64;
    const total = origLen + 1 + padLen + 8;
    const buf = new Uint8Array(total);
    buf.set(inputU8, 0);
    buf[origLen] = 0x80;
    const dv = new DataView(buf.buffer);
    dv.setUint32(total - 8, bitLenLo, true);
    dv.setUint32(total - 4, bitLenHi, true);

    let a0 = 0x67452301 >>> 0;
    let b0 = 0xefcdab89 >>> 0;
    let c0 = 0x98badcfe >>> 0;
    let d0 = 0x10325476 >>> 0;

    const M = new Uint32Array(16);
    for (let off = 0; off < total; off += 64) {
      for (let j = 0; j < 16; j++) M[j] = dv.getUint32(off + j * 4, true);
      let A = a0, B = b0, C = c0, D = d0;
      for (let i = 0; i < 64; i++) {
        let F = 0, g = 0;
        if (i < 16) {
          F = (B & C) | (~B & D);
          g = i;
        } else if (i < 32) {
          F = (D & B) | (~D & C);
          g = (5 * i + 1) % 16;
        } else if (i < 48) {
          F = B ^ C ^ D;
          g = (3 * i + 5) % 16;
        } else {
          F = C ^ (B | ~D);
          g = (7 * i) % 16;
        }
        F = (F + A + MD5_K[i] + M[g]) >>> 0;
        A = D;
        D = C;
        C = B;
        const s = MD5_S[i];
        B = (B + (((F << s) | (F >>> (32 - s))) >>> 0)) >>> 0;
      }
      a0 = (a0 + A) >>> 0;
      b0 = (b0 + B) >>> 0;
      c0 = (c0 + C) >>> 0;
      d0 = (d0 + D) >>> 0;
    }

    const out = new Uint8Array(16);
    const outDv = new DataView(out.buffer);
    outDv.setUint32(0, a0, true);
    outDv.setUint32(4, b0, true);
    outDv.setUint32(8, c0, true);
    outDv.setUint32(12, d0, true);
    return hexEncode(out);
  }

  class WebSerialTransport {
    constructor(port) {
      this.port = port;
      this.reader = null;
      this.writer = null;
      this.rxQueue = [];
      this.rxHead = 0;
      this.waiters = [];
      this.closed = false;
    }

    async open(baudRate = 115200) {
      await this.port.open({ baudRate, bufferSize: 32768 });
      this.writer = this.port.writable.getWriter();
      this.reader = this.port.readable.getReader();
      this.closed = false;
      this._pumpLoop();
    }

    async _pumpLoop() {
      try {
        while (!this.closed && this.reader) {
          const { value, done } = await this.reader.read();
          if (done) break;
          if (value && value.length > 0) {
            for (let i = 0; i < value.length; i++) {
              this.rxQueue.push(value[i]);
            }
            // Compact buffer periodically
            if (this.rxHead > 8192) {
              this.rxQueue = this.rxQueue.slice(this.rxHead);
              this.rxHead = 0;
            }
            while (this.waiters.length > 0) {
              const w = this.waiters.shift();
              w();
            }
          }
        }
      } catch (_) {
        // Closed or disconnected
      } finally {
        while (this.waiters.length > 0) {
          const w = this.waiters.shift();
          w();
        }
      }
    }

    flushInput() {
      this.rxQueue = [];
      this.rxHead = 0;
    }

    async setSignals(signals) {
      await this.port.setSignals(signals);
    }

    async writeAll(u8) {
      if (!this.writer) throw new Error("シリアルポートが開かれていません。");
      await this.writer.write(u8);
    }

    async readByte(timeoutMs) {
      if (this.rxHead < this.rxQueue.length) {
        return this.rxQueue[this.rxHead++];
      }
      if (this.closed) return -1;

      return new Promise((resolve) => {
        let settled = false;
        const timer = setTimeout(() => {
          if (!settled) {
            settled = true;
            resolve(-1);
          }
        }, Math.max(1, timeoutMs));

        this.waiters.push(() => {
          if (!settled) {
            settled = true;
            clearTimeout(timer);
            if (this.rxHead < this.rxQueue.length) {
              resolve(this.rxQueue[this.rxHead++]);
            } else {
              resolve(-1);
            }
          }
        });
      });
    }

    async close() {
      this.closed = true;
      try {
        if (this.reader) {
          await this.reader.cancel();
          this.reader.releaseLock();
          this.reader = null;
        }
      } catch (_) {}
      try {
        if (this.writer) {
          this.writer.releaseLock();
          this.writer = null;
        }
      } catch (_) {}
      try {
        await this.port.close();
      } catch (_) {}
    }
  }

  class EspRomSession {
    constructor(transport, targetSpec, callbacks) {
      this.tp = transport;
      this.spec = targetSpec;
      this.cb = callbacks;
      this.usesUsbJtag = false;
    }

    log(msg) {
      if (this.cb.onLog) this.cb.onLog(msg);
    }

    progress(pct, stage) {
      if (this.cb.onProgress) this.cb.onProgress(pct, stage);
    }

    async resetClassic() {
      await this.tp.setSignals({ dataTerminalReady: false, requestToSend: true });
      await sleep(100);
      await this.tp.setSignals({ dataTerminalReady: true, requestToSend: false });
      await sleep(50);
      await this.tp.setSignals({ dataTerminalReady: false, requestToSend: false });
    }

    async resetUsbJtagSerial() {
      await this.tp.setSignals({ requestToSend: false, dataTerminalReady: false });
      await sleep(100);
      await this.tp.setSignals({ dataTerminalReady: true, requestToSend: false });
      await sleep(100);
      await this.tp.setSignals({ requestToSend: true, dataTerminalReady: false });
      await sleep(100);
      await this.tp.setSignals({ dataTerminalReady: false, requestToSend: false });
    }

    async hardReset() {
      await this.tp.setSignals({ dataTerminalReady: false, requestToSend: true });
      await sleep(150);
      await this.tp.setSignals({ dataTerminalReady: false, requestToSend: false });
    }

    async writeSlipPacket(rawBytes) {
      const slip = [SLIP_END];
      for (let i = 0; i < rawBytes.length; i++) {
        const b = rawBytes[i];
        if (b === SLIP_END) {
          slip.push(SLIP_ESC, SLIP_ESC_END);
        } else if (b === SLIP_ESC) {
          slip.push(SLIP_ESC, SLIP_ESC_ESC);
        } else {
          slip.push(b);
        }
      }
      slip.push(SLIP_END);
      await this.tp.writeAll(new Uint8Array(slip));
    }

    async readSlipPacket(timeoutMs) {
      const out = [];
      let started = false;
      let inEsc = false;
      const deadline = performance.now() + timeoutMs;

      for (;;) {
        const rem = deadline - performance.now();
        if (rem <= 0) return null;
        const c = await this.tp.readByte(rem);
        if (c < 0) return null;

        if (!started) {
          if (c === SLIP_END) {
            started = true;
            out.length = 0;
          }
          continue;
        }
        if (inEsc) {
          inEsc = false;
          if (c === SLIP_ESC_END) out.push(SLIP_END);
          else if (c === SLIP_ESC_ESC) out.push(SLIP_ESC);
          else return null;
        } else if (c === SLIP_ESC) {
          inEsc = true;
        } else if (c === SLIP_END) {
          if (out.length === 0) continue; // stray leading 0xC0
          return new Uint8Array(out);
        } else {
          out.push(c);
        }
      }
    }

    async sendCommand(op, payloadArr, chk, timeoutMs) {
      const pkt = [0x00, op];
      pushU16Le(pkt, payloadArr.length);
      pushU32Le(pkt, chk >>> 0);
      for (let i = 0; i < payloadArr.length; i++) pkt.push(payloadArr[i]);

      await this.writeSlipPacket(pkt);

      for (let tries = 0; tries < 40; tries++) {
        const resp = await this.readSlipPacket(timeoutMs);
        if (!resp) {
          throw new Error(`ROM応答タイムアウト (op=0x${op.toString(16).padStart(2, "0")})`);
        }
        if (resp.length < 8 || resp[0] !== 0x01) continue;
        if (resp[1] === op) {
          return {
            val: readU32Le(resp, 4),
            body: resp.slice(8)
          };
        }
      }
      throw new Error("ROM応答オペコード不一致");
    }

    async checkCommand(desc, op, payloadArr, chk, timeoutMs) {
      let res;
      try {
        res = await this.sendCommand(op, payloadArr, chk, timeoutMs);
      } catch (e) {
        throw new Error(`${desc}: ${e.message}`);
      }
      if (res.body.length < ROM_STATUS_BYTES) {
        throw new Error(`${desc}: ROMステータス応答長不足`);
      }
      const stOff = res.body.length - ROM_STATUS_BYTES;
      if (res.body[stOff] !== 0) {
        const errCode = res.body[stOff].toString(16).padStart(2, "0");
        const reason = res.body[stOff + 1].toString(16).padStart(2, "0");
        throw new Error(`${desc} 失敗 (err=0x${errCode}, reason=0x${reason})`);
      }
      return {
        val: res.val,
        payload: res.body.slice(0, stOff)
      };
    }

    async trySync() {
      const syncPl = [0x07, 0x07, 0x12, 0x20];
      for (let i = 0; i < 32; i++) syncPl.push(0x55);
      try {
        await this.sendCommand(OP_SYNC, syncPl, 0, 160);
      } catch (_) {
        return false;
      }
      for (let i = 0; i < 7; i++) {
        const extra = await this.readSlipPacket(60);
        if (!extra) break;
      }
      this.tp.flushInput();
      return true;
    }

    async readReg(addr) {
      const pl = [];
      pushU32Le(pl, addr >>> 0);
      const res = await this.sendCommand(OP_READ_REG, pl, 0, 1000);
      if (res.body.length < ROM_STATUS_BYTES || res.body[res.body.length - ROM_STATUS_BYTES] !== 0) {
        throw new Error(`レジスタ読取失敗 (0x${addr.toString(16)})`);
      }
      return res.val;
    }

    async writeReg(addr, val) {
      const pl = [];
      pushU32Le(pl, addr >>> 0);
      pushU32Le(pl, val >>> 0);
      pushU32Le(pl, 0xffffffff);
      pushU32Le(pl, 0);
      await this.checkCommand("write_reg", OP_WRITE_REG, pl, 0, 1000);
    }

    async connectAndVerifyChip() {
      // Include "no_reset" early in case the user manually entered BOOT mode (B+R on XIAO S3)
      const modes =
        this.spec.chip === "esp32s3"
          ? ["no_reset", "usb_jtag", "classic", "usb_jtag"]
          : ["classic", "no_reset", "classic", "usb_jtag"];

      let synced = false;
      for (let attempt = 0; attempt < modes.length && !synced; attempt++) {
        const m = modes[attempt];
        this.log(`ブートローダ同期試行 ${attempt + 1}/${modes.length} (${m})...`);
        if (m === "usb_jtag") await this.resetUsbJtagSerial();
        else if (m === "classic") await this.resetClassic();

        await sleep(60);
        this.tp.flushInput();

        for (let t = 0; t < 4; t++) {
          if (await this.trySync()) {
            synced = true;
            break;
          }
          await sleep(45);
        }
      }

      if (!synced) {
        throw new Error(
          "ブートローダ同期に失敗しました。\n" +
            "・データ通信対応の USB-C ケーブルか確認してください。\n" +
            "・XIAO ESP32S3 の場合は基板の「B (BOOT)」ボタンを押しながら「R (RESET)」を1回押し、指を離してからもう一度実行してください。"
        );
      }

      let magic = await this.readReg(CHIP_MAGIC_ADDR);
      if (magic !== MAGIC_ESP32S3 && magic !== MAGIC_ESP32) {
        try {
          const sec = await this.checkCommand("get_security_info", OP_GET_SECURITY, [], 0, 1000);
          if (sec.payload.length >= 16 && readU32Le(sec.payload, 12) === 9) {
            magic = MAGIC_ESP32S3;
          }
        } catch (_) {}
      }

      this.log(`チップ識別 Magic: 0x${magic.toString(16).padStart(8, "0")}`);

      if (this.spec.chip === "esp32s3" && magic === MAGIC_ESP32) {
        throw new Error(
          "【誤書込防止ストップ】接続されている基板は ESP32 (M5Stack ATOM Lite等) です。「RX-CVBS」を選択して書き込んでください。"
        );
      }
      if (this.spec.chip === "esp32" && magic === MAGIC_ESP32S3) {
        throw new Error(
          "【誤書込防止ストップ】接続されている基板は ESP32-S3 (XIAO ESP32S3) です。「TX」または「RX-RF」を選択して書き込んでください。"
        );
      }

      if (this.spec.chip === "esp32s3") {
        try {
          const uartNo = await this.readReg(S3_UART_DEV_BUF_NO);
          if ((uartNo & 0xff) === S3_UART_USB_JTAG) {
            this.log("ESP32-S3 ネイティブ USB-JTAG 接続を検出 → RTC Watchdog を無効化...");
            await this.writeReg(S3_RTC_WDT_WPROTECT, S3_RTC_WDT_WKEY);
            await this.writeReg(S3_RTC_WDT_CONFIG0, 0);
            await this.writeReg(S3_RTC_WDT_WPROTECT, 0);
            this.usesUsbJtag = true;
          }
        } catch (_) {}
      }
    }

    async configureSpiFlash() {
      let hspiArg = 0;
      if (this.spec.chip === "esp32") {
        // Match ESP32-PICO-D4 (M5Stack ATOM Lite) eFuse SiP flash pin mapping
        try {
          const r3 = await this.readReg(0x3ff5a00c);
          const r5 = await this.readReg(0x3ff5a014);
          const clk = r5 & 0x1f;
          const q   = (r5 >>> 5) & 0x1f;
          const d   = (r5 >>> 10) & 0x1f;
          const cs0 = (r5 >>> 15) & 0x1f;
          const hd  = (r3 >>> 4) & 0x1f;
          const packed = (clk | (q << 6) | (d << 12) | (cs0 << 18) | (hd << 24)) >>> 0;
          if (packed !== 0) {
            hspiArg = packed;
            this.log(`ESP32 eFuse SPIピン設定を適用: 0x${hspiArg.toString(16).padStart(8, "0")}`);
          }
        } catch (_) {}
      }

      const attachPl = [];
      pushU32Le(attachPl, hspiArg);
      pushU32Le(attachPl, 0);
      await this.checkCommand("SPIフラッシュ接続", OP_SPI_ATTACH, attachPl, 0, 3000);

      const paramsPl = [];
      pushU32Le(paramsPl, 0);
      pushU32Le(paramsPl, this.spec.flashSize >>> 0);
      pushU32Le(paramsPl, 64 * 1024);
      pushU32Le(paramsPl, 4 * 1024);
      pushU32Le(paramsPl, 256);
      pushU32Le(paramsPl, 0xffff);
      await this.checkCommand("SPIパラメータ設定", OP_SPI_SET_PARAMS, paramsPl, 0, 3000);
    }

    async flashAndVerifySegment(seg, doneBefore, totalBytes, isCancelledFn) {
      const rem4 = seg.data.length & 3;
      const padSize = rem4 === 0 ? seg.data.length : seg.data.length + (4 - rem4);
      const img = new Uint8Array(padSize);
      img.fill(0xff);
      img.set(seg.data, 0);
      if (img.length === 0) return;

      const expectedMd5 = md5Hex(img);
      const numBlocks = Math.ceil(img.length / FLASH_BLOCK_SIZE);
      const eraseMs = Math.max(5000, Math.floor((img.length / 1024) * 35) + 4000);

      this.log(
        `消去＆書込開始: ${seg.name} (${img.length.toLocaleString()} bytes @ 0x${seg.offset
          .toString(16)
          .padStart(5, "0")})`
      );
      const basePct = totalBytes > 0 ? Math.floor((doneBefore * 100) / totalBytes) : 0;
      this.progress(basePct, `${seg.name} 領域を消去中...`);

      const beginPl = [];
      pushU32Le(beginPl, img.length);
      pushU32Le(beginPl, numBlocks);
      pushU32Le(beginPl, FLASH_BLOCK_SIZE);
      pushU32Le(beginPl, seg.offset);
      if (this.spec.chip === "esp32s3") {
        pushU32Le(beginPl, 0); // SUPPORTS_ENCRYPTED_FLASH ROM arg
      }
      await this.checkCommand(`flash_begin(${seg.name})`, OP_FLASH_BEGIN, beginPl, 0, eraseMs);

      for (let seq = 0; seq < numBlocks; seq++) {
        if (isCancelledFn && isCancelledFn()) {
          throw new Error("ユーザーによって書き込みが中断されました。");
        }
        const pos = seq * FLASH_BLOCK_SIZE;
        const block = new Uint8Array(FLASH_BLOCK_SIZE);
        block.fill(0xff);
        block.set(img.subarray(pos, Math.min(pos + FLASH_BLOCK_SIZE, img.length)), 0);

        const chk = xorChecksum(block);
        const pkt = [];
        pushU32Le(pkt, FLASH_BLOCK_SIZE);
        pushU32Le(pkt, seq);
        pushU32Le(pkt, 0);
        pushU32Le(pkt, 0);
        for (let i = 0; i < block.length; i++) pkt.push(block[i]);

        let ok = false;
        let lastErr = null;
        for (let retry = 0; retry < 3; retry++) {
          try {
            await this.checkCommand(`block#${seq}`, OP_FLASH_DATA, pkt, chk, 4000);
            ok = true;
            break;
          } catch (e) {
            lastErr = e;
          }
        }
        if (!ok) throw lastErr;

        if ((seq & 3) === 0 || seq + 1 === numBlocks) {
          const segDone = Math.min(img.length, (seq + 1) * FLASH_BLOCK_SIZE);
          const pct = Math.min(99, Math.floor(((doneBefore + segDone) * 100) / totalBytes));
          this.progress(
            pct,
            `${seg.name} 書き込み中 (${Math.floor(segDone / 1024)} / ${Math.ceil(img.length / 1024)} KB)`
          );
        }
      }

      // Hardware MD5 verification
      const md5Pl = [];
      pushU32Le(md5Pl, seg.offset);
      pushU32Le(md5Pl, img.length);
      pushU32Le(md5Pl, 0);
      pushU32Le(md5Pl, 0);
      const md5Ms = Math.max(4000, Math.floor((img.length / 1024) * 12) + 2000);
      const md5Res = await this.checkCommand(`MD5検証(${seg.name})`, OP_SPI_FLASH_MD5, md5Pl, 0, md5Ms);

      let gotHex = "";
      if (md5Res.payload.length === 16) {
        gotHex = hexEncode(md5Res.payload);
      } else if (md5Res.payload.length >= 32) {
        gotHex = new TextDecoder().decode(md5Res.payload.slice(0, 32)).toLowerCase();
      } else {
        throw new Error(`${seg.name} のMD5応答長が不正です。`);
      }

      if (gotHex !== expectedMd5) {
        throw new Error(`${seg.name} のMD5照合エラー (期待値:${expectedMd5} / 実測:${gotHex})`);
      }
      this.log(`✓ MD5照合OK: ${seg.name} (${expectedMd5})`);
    }
  }

  // ==================== UI CONTROLLER ====================
  async function initWebSerialFlasher() {
    const root = document.getElementById("webserialApp");
    if (!root) return;

    const supportBanner = document.getElementById("wsSupportBanner");
    const roleInputs    = Array.from(document.querySelectorAll('input[name="wsRole"]'));
    const hintBox       = document.getElementById("wsBoardHint");
    const btnFlash      = document.getElementById("wsFlashBtn");
    const btnCancel     = document.getElementById("wsCancelBtn");
    const progFill      = document.getElementById("wsProgressFill");
    const progPct       = document.getElementById("wsProgressPct");
    const progStage     = document.getElementById("wsProgressStage");
    const logArea       = document.getElementById("wsLogOutput");

    let manifest = FALLBACK_MANIFEST;
    const isFileProto = window.location.protocol === "file:";
    const isMobileDevice = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || "");
    const hasWebSerial = "serial" in navigator && !isMobileDevice;

    if (!hasWebSerial) {
      supportBanner.className = "ws-banner warn";
      supportBanner.innerHTML = isMobileDevice
        ? "📱 スマートフォン／タブレットのブラウザからはマイコンへのUSB直接書き込みはできません。<br>ファームウェアの書き込みは <strong>PC版の Google Chrome / Microsoft Edge</strong> からアクセスして行うか、下のダウンロード欄から <strong>Android版ビューア（APK）／PC用フルパッケージ</strong> を入手してください。"
        : "⚠ お使いのブラウザは WebSerial API に非対応です。<strong>PC版の Google Chrome または Microsoft Edge</strong> で開くか、下の配布パッケージ内の <code>vtx_boy_flasher.exe</code> をご利用ください。";
      btnFlash.disabled = true;
      root.classList.add("is-unsupported-mobile");
    } else if (isFileProto) {
      supportBanner.className = "ws-banner warn";
      supportBanner.innerHTML =
        "💡 ローカルファイル (<code>file://</code>) で開かれています。GitHub Pages 公開時（<code>https://</code>）またはローカルWebサーバー（<code>http://localhost</code>）経由で開くとブラウザ直接書込が動作します。";
    } else {
      supportBanner.className = "ws-banner ok";
      supportBanner.innerHTML =
        "✓ WebSerial 対応ブラウザを検出しました！PC に基板を 1 枚 USB-C 接続して、その場で書き込みできます（PlatformIO・専用ソフト不要）。";
      try {
        const r = await fetch("./firmware/manifest.json", { cache: "no-cache" });
        if (r.ok) manifest = await r.json();
      } catch (_) {}
    }

    function appendLog(line) {
      const ts = new Date().toLocaleTimeString("ja-JP", { hour12: false });
      logArea.textContent += `[${ts}] ${line}\n`;
      logArea.scrollTop = logArea.scrollHeight;
    }

    function setProgress(pct, stageText) {
      progFill.style.width = `${pct}%`;
      progPct.textContent = `${pct}%`;
      progStage.textContent = stageText;
    }

    function getSelectedSpec() {
      const checked = roleInputs.find((r) => r.checked);
      const key = checked ? checked.value : "tx";
      return manifest.targets[key] || FALLBACK_MANIFEST.targets.tx;
    }

    function refreshHint() {
      const spec = getSelectedSpec();
      hintBox.innerHTML = `<strong>接続対象：${spec.board}</strong><br>${spec.hint}`;
    }
    roleInputs.forEach((r) => r.addEventListener("change", refreshHint));
    refreshHint();

    let busy = false;
    let cancelRequested = false;

    btnCancel.addEventListener("click", () => {
      if (busy) {
        cancelRequested = true;
        appendLog("中断リクエストを受け付けました...");
      }
    });

    btnFlash.addEventListener("click", async () => {
      if (busy || !hasWebSerial) return;
      if (window.location.protocol === "file:") {
        appendLog("エラー: file:// 直開きではブラウザのセキュリティ制限によりバイナリ取得がブロックされます。GitHub Pages または localhost サーバー経由で実行してください。");
        return;
      }

      const spec = getSelectedSpec();
      cancelRequested = false;
      logArea.textContent = "";

      let port = null;
      try {
        appendLog(`対象ファームウェア: ${spec.title} (${spec.board})`);
        // Offer helpful USB vendor filters while still allowing user to see ESP/UART ports
        port = await navigator.serial.requestPort({
          filters:
            spec.chip === "esp32s3"
              ? [
                  { usbVendorId: 0x303a }, // Espressif Native USB-JTAG/Serial
                  { usbVendorId: 0x2886 }, // Seeed
                  { usbVendorId: 0x10c4 },
                  { usbVendorId: 0x1a86 }
                ]
              : [
                  { usbVendorId: 0x0403 }, // FTDI (M5Stack ATOM Lite)
                  { usbVendorId: 0x1a86 }, // CH9102 / CH340
                  { usbVendorId: 0x10c4 }, // CP210x
                  { usbVendorId: 0x303a }
                ]
        });
      } catch (e) {
        appendLog("ポート選択がキャンセルされました。");
        return;
      }

      busy = true;
      btnFlash.disabled = true;
      btnCancel.hidden = false;
      roleInputs.forEach((r) => (r.disabled = true));
      setProgress(2, "ファームウェアデータをダウンロード中...");

      const transport = new WebSerialTransport(port);
      try {
        // 1. Fetch all segments
        const loadedSegments = [];
        for (const s of spec.segments) {
          appendLog(`バイナリ取得中: ${s.name} ...`);
          const res = await fetch(s.url, { cache: "no-cache" });
          if (!res.ok) throw new Error(`${s.name} の取得に失敗しました (HTTP ${res.status})`);
          const buf = new Uint8Array(await res.arrayBuffer());
          loadedSegments.push({ name: s.name, offset: s.offset, data: buf });
        }

        // 2. Open serial at 115200 bps
        setProgress(5, "シリアルポートを開いています...");
        const info = port.getInfo ? port.getInfo() : {};
        if (info.usbVendorId) {
          appendLog(
            `USBデバイス VID:0x${info.usbVendorId.toString(16).padStart(4, "0")} PID:0x${(
              info.usbProductId || 0
            )
              .toString(16)
              .padStart(4, "0")}`
          );
        }
        await transport.open(115200);
        appendLog("シリアルポート接続完了 (115200 bps)");

        // 3. Connect ROM bootloader & verify chip magic
        const session = new EspRomSession(transport, spec, {
          onLog: appendLog,
          onProgress: setProgress
        });
        setProgress(8, "ブートローダ同期・チップ確認中...");
        await session.connectAndVerifyChip();

        setProgress(12, "SPIフラッシュ初期化中...");
        await session.configureSpiFlash();

        // 4. Flash & MD5 verify all 4 segments
        let totalBytes = 0;
        for (const seg of loadedSegments) {
          totalBytes += (seg.data.length + 3) & ~3;
        }
        let doneBytes = 0;
        for (const seg of loadedSegments) {
          await session.flashAndVerifySegment(seg, doneBytes, totalBytes, () => cancelRequested);
          doneBytes += (seg.data.length + 3) & ~3;
        }

        setProgress(100, "書き込み＆MD5ベリファイ正常完了！基板を再起動しています...");
        appendLog("🎉 全セグメントの書き込みとMD5検証が完了しました！デバイスをリセットします。");
        await session.hardReset();
        await sleep(150);
      } catch (err) {
        setProgress(0, "エラーにより停止しました（下のログを確認してください）");
        appendLog(`❌ エラー: ${err.message || err}`);
      } finally {
        await transport.close();
        busy = false;
        btnFlash.disabled = false;
        btnCancel.hidden = true;
        roleInputs.forEach((r) => (r.disabled = false));
      }
    });
  }

  window.addEventListener("DOMContentLoaded", initWebSerialFlasher);
})();
