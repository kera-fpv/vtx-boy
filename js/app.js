/**
 * VTX-BOY Official LP - Scrollytelling, WebGL STL Preview & Mobile-Aware UI Controller
 */
(function () {
  "use strict";

  // 0. Mobile / WebSerial capability routing (redirect Flash CTAs to Downloads on mobile)
  const isMobileDevice = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || "");
  const canUseWebSerial = "serial" in navigator && !isMobileDevice;

  if (!canUseWebSerial) {
    document.documentElement.classList.add("no-webserial");
    const navFlashBtn = document.getElementById("navPrimaryCta");
    const navSubBtn = document.getElementById("navSecondaryCta");
    if (navFlashBtn) {
      navFlashBtn.href = "#downloads";
      navFlashBtn.textContent = "アプリ・配布DL";
    }
    if (navSubBtn) {
      navSubBtn.hidden = true;
    }

    const heroPrimary = document.getElementById("heroPrimaryCta");
    const heroSecondary = document.getElementById("heroSecondaryCta");
    if (heroPrimary) {
      heroPrimary.href = "#downloads";
      heroPrimary.innerHTML = "📦 アプリ・v4.1.4 パッケージをDL";
    }
    if (heroSecondary) {
      heroSecondary.href = "#wiring";
      heroSecondary.innerHTML = "🔌 配線イラストを見る";
    }
  }

  // 1. Scroll progress bar & Navbar active link highlight
  const progressEl = document.getElementById("scrollProgress");
  const navLinks = Array.from(document.querySelectorAll(".nav-links a"));
  const navTargets = navLinks
    .map((a) => document.querySelector(a.getAttribute("href")))
    .filter(Boolean);

  window.addEventListener(
    "scroll",
    () => {
      const top = window.scrollY;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const pct = max > 0 ? Math.min(100, (top / max) * 100) : 0;
      if (progressEl) progressEl.style.width = `${pct.toFixed(1)}%`;
    },
    { passive: true }
  );

  if ("IntersectionObserver" in window && navTargets.length > 0) {
    const navObs = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const id = `#${entry.target.id}`;
            navLinks.forEach((a) => a.classList.toggle("active", a.getAttribute("href") === id));
          }
        });
      },
      { rootMargin: "-25% 0px -60% 0px" }
    );
    navTargets.forEach((sec) => navObs.observe(sec));
  }

  // Toast helper
  const toastEl = document.getElementById("toast");
  let toastTimer = null;
  function showToast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove("show"), 2000);
  }

  // Copy buttons
  document.querySelectorAll("[data-copy]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const txt = btn.getAttribute("data-copy");
      if (navigator.clipboard) {
        navigator.clipboard.writeText(txt);
      }
      showToast("クリップボードにコピーしました");
    });
  });

  // 2. Chapter 02-03 Sticky Scrollytelling Controller (Desktop split-stage)
  const storyCards = Array.from(document.querySelectorAll(".story-card"));
  const stagePanels = Array.from(document.querySelectorAll(".stage-panel"));
  const stageDots = Array.from(document.querySelectorAll(".stage-dot"));
  const stageTitleEl = document.getElementById("stageSceneLabel");

  const sceneLabels = [
    "SCENE 01 // COMPACT HARDWARE",
    "SCENE 02 // ~53ms LOW-LATENCY FEEL",
    "SCENE 03 // DIGITAL OSD DISPLAY",
    "SCENE 04 // MULTI-SCREEN OUTPUT"
  ];

  function activateScene(index) {
    storyCards.forEach((c, i) => c.classList.toggle("is-active", i === index));
    stagePanels.forEach((p, i) => p.classList.toggle("active", i === index));
    stageDots.forEach((d, i) => d.classList.toggle("active", i === index));
    if (stageTitleEl && sceneLabels[index]) {
      stageTitleEl.textContent = sceneLabels[index];
    }
  }

  if ("IntersectionObserver" in window && storyCards.length > 0) {
    const storyObs = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const idx = Number(entry.target.dataset.scene || 0);
            activateScene(idx);
          }
        });
      },
      { rootMargin: "-30% 0px -40% 0px", threshold: 0.25 }
    );
    storyCards.forEach((card) => storyObs.observe(card));
  }

  stageDots.forEach((dot) => {
    dot.addEventListener("click", () => {
      const idx = Number(dot.dataset.jumpScene || 0);
      activateScene(idx);
      if (storyCards[idx]) {
        storyCards[idx].scrollIntoView({ behavior: "smooth", block: "center" });
      }
    });
  });

  // 3. Chapter 04 Style Selector (Pattern A Digital vs Pattern B Analog)
  const bomContainer = document.getElementById("bomTableBody");
  const bomPanelEl = document.getElementById("bomPanel");
  const bomBadgeEl = document.getElementById("bomStyleBadge");
  const styleCards = Array.from(document.querySelectorAll(".style-card"));

  const bomItems = {
    digital: [
      {
        part: "Seeed Studio XIAO ESP32S3 Sense",
        qty: "1",
        note: "機体送信側（TX）。カメラ基板・付属U.FLアンテナ付きモデル（付属ヒートシンクは長時間据え置きテスト時など必要に応じて推奨）。"
      },
      {
        part: "Seeed Studio XIAO ESP32S3（通常版またはSense）",
        qty: "1",
        note: "地上受信側（RX-RF）。付属U.FLアンテナを取り付けてUSB-C接続するだけで受信機になります。"
      },
      {
        part: "データ転送対応 USB-C ケーブル（OTG対応）",
        qty: "1〜2",
        note: "ファーム書込および PC / Android スマホ接続用（※充電専用ケーブル不可。Android用は短い良質なケーブル推奨）。"
      },
      {
        part: "FC / 5V電源配線用シリコン細線（AWG28〜30）",
        qty: "適量",
        note: "機体側 TX への 5V BEC 給電＋FC UART 接続の計4本（単体カメラ用途なら電源2本のみ）。"
      },
      {
        part: "（任意）3Dプリント キャノピー",
        qty: "1",
        note: "TinyWhoop搭載時に便利な15°マウント（本ページからSTLデータを無料DL可能）。"
      }
    ],
    analog: [
      {
        part: "XIAO ESP32S3 Sense（TX）＋ XIAO ESP32S3（RX-RF）",
        qty: "各1",
        note: "基本の無線送受信ペア。どちらも必ず付属U.FLアンテナを取り付けて使用します。"
      },
      {
        part: "M5Stack ATOM Lite（初代 ESP32-PICO-D4）",
        qty: "1",
        note: "アナログCVBS映像出力側（RX-CVBS）。内蔵DAC（G25）でNTSC映像を生成（※ATOM S3等は非対応）。"
      },
      {
        part: "ユニバーサル基板 ＋ 2.54mm 1×9ピンヘッダ",
        qty: "1式",
        note: "ゴーグルのVRXモジュールベイ（FatShark / Skyzone互換サイズ約40mm幅）に合わせてカット・実装。"
      },
      {
        part: "カーボン抵抗 75Ω 〜 150Ω（1/4W等）",
        qty: "1本",
        note: "ATOM Lite G25端子からゴーグルVIDEO入力への出力保護・インピーダンス整合用直列抵抗。"
      },
      {
        part: "基板間配線用細線（AWG26〜30）",
        qty: "適量",
        note: "RX-RF と RX-CVBS 間を繋ぐ配線（映像安定のため必ず配線長 5cm 以内で最短接続）。"
      }
    ]
  };

  function selectStyle(styleKey, userTriggered) {
    styleCards.forEach((c) => c.classList.toggle("selected", c.dataset.style === styleKey));
    if (!bomContainer) return;
    const rows = bomItems[styleKey] || bomItems.digital;
    bomContainer.innerHTML = rows
      .map(
        (r) => `
      <tr>
        <td class="col-part">
          <div class="m-part-header">
            <strong>${r.part}</strong>
            <span class="m-qty-pill">数量: ${r.qty}</span>
          </div>
        </td>
        <td class="col-qty">${r.qty}</td>
        <td class="col-note">${r.note}</td>
      </tr>`
      )
      .join("");

    if (bomBadgeEl) {
      bomBadgeEl.textContent =
        styleKey === "digital"
          ? "パターンA（2台・はんだ不要）"
          : "パターンB（3台・ゴーグル併用）";
    }

    if (userTriggered && bomPanelEl) {
      bomPanelEl.classList.remove("flash-update");
      void bomPanelEl.offsetWidth;
      bomPanelEl.classList.add("flash-update");
    }
  }

  styleCards.forEach((card) => {
    card.addEventListener("click", () => {
      const key = card.dataset.style;
      selectStyle(key, true);
      const targetTab = key === "analog" ? "rx-cvbs" : "rx-otg";
      const btn = document.querySelector(`[data-wiring-tab="${targetTab}"]`);
      if (btn) btn.click();
    });
  });
  selectStyle("digital", false);

  // 4. Generic Tab Switchers (Wiring tabs, FC OSD tabs, Viewer Manual tabs)
  function setupTabs(btnAttr, panelPrefix) {
    const btns = Array.from(document.querySelectorAll(`[${btnAttr}]`));
    btns.forEach((btn) => {
      btn.addEventListener("click", () => {
        const key = btn.getAttribute(btnAttr);
        btns.forEach((b) => b.classList.toggle("active", b === btn));
        document.querySelectorAll(`[id^="${panelPrefix}"]`).forEach((p) => {
          p.classList.toggle("active", p.id === `${panelPrefix}${key}`);
        });
      });
    });
  }

  setupTabs("data-wiring-tab", "wiring-panel-");
  setupTabs("data-fc-tab", "fc-panel-");
  setupTabs("data-manual-tab", "manual-panel-");

  // 5. Full-Mesh WebGL1 3D Binary STL Canopy Viewer (Renders 100% of 39,550 triangles!)
  async function initCanopyStlViewer() {
    const canvas = document.getElementById("canopyStlCanvas");
    const statusBadge = document.getElementById("stlStatusBadge");
    if (!canvas) return;

    const gl =
      canvas.getContext("webgl", { antialias: true, alpha: true, depth: true }) ||
      canvas.getContext("experimental-webgl", { antialias: true, alpha: true, depth: true });

    if (!gl) {
      if (statusBadge) statusBadge.textContent = "WebGL非対応環境です（下のボタンからSTLをDL可能）";
      return;
    }

    const vsSource = `
      attribute vec3 aPos;
      attribute vec3 aNorm;
      uniform mat4 uProj;
      uniform mat4 uModelView;
      uniform mat3 uNormalMat;
      varying vec3 vNormal;
      varying vec3 vViewPos;
      void main() {
        vec4 mvPos = uModelView * vec4(aPos, 1.0);
        vViewPos = -mvPos.xyz;
        vNormal = normalize(uNormalMat * aNorm);
        gl_Position = uProj * mvPos;
      }
    `;

    const fsSource = `
      precision mediump float;
      varying vec3 vNormal;
      varying vec3 vViewPos;
      void main() {
        vec3 N = normalize(vNormal);
        if (!gl_FrontFacing) {
          N = -N;
        }
        vec3 V = normalize(vViewPos);
        vec3 L1 = normalize(vec3(0.48, 0.78, 0.62));
        vec3 L2 = normalize(vec3(-0.65, -0.25, 0.45));

        float diff1 = max(dot(N, L1), 0.0);
        float diff2 = max(dot(N, L2), 0.0);

        vec3 H = normalize(L1 + V);
        float spec = pow(max(dot(N, H), 0.0), 32.0);
        float rim = pow(1.0 - max(dot(N, V), 0.0), 2.4);

        vec3 baseCol = vec3(0.38, 0.90, 0.20);
        vec3 col = baseCol * (0.24 + 0.72 * diff1)
                 + vec3(0.05, 0.55, 0.75) * (0.22 * diff2 + 0.18 * rim)
                 + vec3(0.85, 1.0, 0.80) * (0.26 * spec);

        gl_FragColor = vec4(col, 1.0);
      }
    `;

    function compileShader(type, src) {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        gl.deleteShader(sh);
        return null;
      }
      return sh;
    }

    const vs = compileShader(gl.VERTEX_SHADER, vsSource);
    const fs = compileShader(gl.FRAGMENT_SHADER, fsSource);
    if (!vs || !fs) return;

    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;

    const locPos = gl.getAttribLocation(prog, "aPos");
    const locNorm = gl.getAttribLocation(prog, "aNorm");
    const locProj = gl.getUniformLocation(prog, "uProj");
    const locMV = gl.getUniformLocation(prog, "uModelView");
    const locNMat = gl.getUniformLocation(prog, "uNormalMat");

    const vbo = gl.createBuffer();
    let vertexCount = 0;

    function buildInterleavedMeshFromStl(arrayBuffer) {
      const dv = new DataView(arrayBuffer);
      if (arrayBuffer.byteLength < 84) return null;
      const triCount = dv.getUint32(80, true);
      if (triCount === 0 || 84 + triCount * 50 > arrayBuffer.byteLength) return null;

      let minX = Infinity, minY = Infinity, minZ = Infinity;
      let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;

      for (let i = 0; i < triCount; i++) {
        const base = 84 + i * 50 + 12;
        for (let k = 0; k < 3; k++) {
          const x = dv.getFloat32(base + k * 12, true);
          const y = dv.getFloat32(base + k * 12 + 4, true);
          const z = dv.getFloat32(base + k * 12 + 8, true);
          if (x < minX) minX = x; if (x > maxX) maxX = x;
          if (y < minY) minY = y; if (y > maxY) maxY = y;
          if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
        }
      }

      const cx = (minX + maxX) * 0.5;
      const cy = (minY + maxY) * 0.5;
      const cz = (minZ + maxZ) * 0.5;
      const maxSpan = Math.max(maxX - minX, maxY - minY, maxZ - minZ) || 1;
      const scale = 1.65 / maxSpan;

      // 3 vertices per triangle * 6 floats (px, py, pz, nx, ny, nz)
      const out = new Float32Array(triCount * 18);
      let ptr = 0;

      for (let i = 0; i < triCount; i++) {
        const base = 84 + i * 50 + 12;
        // Map STL (X, Y, Z-up) -> WebGL (X, Y-up, -Z) right-handed
        const x0 = (dv.getFloat32(base, true) - cx) * scale;
        const z0 = -(dv.getFloat32(base + 4, true) - cy) * scale;
        const y0 = (dv.getFloat32(base + 8, true) - cz) * scale;

        const x1 = (dv.getFloat32(base + 12, true) - cx) * scale;
        const z1 = -(dv.getFloat32(base + 16, true) - cy) * scale;
        const y1 = (dv.getFloat32(base + 20, true) - cz) * scale;

        const x2 = (dv.getFloat32(base + 24, true) - cx) * scale;
        const z2 = -(dv.getFloat32(base + 28, true) - cy) * scale;
        const y2 = (dv.getFloat32(base + 32, true) - cz) * scale;

        const ux = x1 - x0, uy = y1 - y0, uz = z1 - z0;
        const vx = x2 - x0, vy = y2 - y0, vz = z2 - z0;
        let nx = uy * vz - uz * vy;
        let ny = uz * vx - ux * vz;
        let nz = ux * vy - uy * vx;
        const nLen = Math.hypot(nx, ny, nz) || 1;
        nx /= nLen; ny /= nLen; nz /= nLen;

        out[ptr++] = x0; out[ptr++] = y0; out[ptr++] = z0;
        out[ptr++] = nx; out[ptr++] = ny; out[ptr++] = nz;

        out[ptr++] = x1; out[ptr++] = y1; out[ptr++] = z1;
        out[ptr++] = nx; out[ptr++] = ny; out[ptr++] = nz;

        out[ptr++] = x2; out[ptr++] = y2; out[ptr++] = z2;
        out[ptr++] = nx; out[ptr++] = ny; out[ptr++] = nz;
      }

      return { data: out, count: triCount * 3 };
    }

    function buildFallbackCanopyMesh() {
      // Clean watertight canopy hood fallback only for local file:// direct double-click
      const V = [
        [-0.75, -0.35, -0.65], [0.75, -0.35, -0.65], [0.75, -0.35, 0.65], [-0.75, -0.35, 0.65],
        [-0.42,  0.42, -0.35], [0.42,  0.42, -0.35], [0.42,  0.28, 0.45], [-0.42,  0.28, 0.45]
      ];
      const F = [
        [0, 2, 1], [0, 3, 2],
        [4, 5, 6], [4, 6, 7],
        [0, 1, 5], [0, 5, 4],
        [1, 2, 6], [1, 6, 5],
        [2, 3, 7], [2, 7, 6],
        [3, 0, 4], [3, 4, 7]
      ];
      const out = new Float32Array(F.length * 18);
      let p = 0;
      for (const [a, b, c] of F) {
        const p0 = V[a], p1 = V[b], p2 = V[c];
        const ux = p1[0] - p0[0], uy = p1[1] - p0[1], uz = p1[2] - p0[2];
        const vx = p2[0] - p0[0], vy = p2[1] - p0[1], vz = p2[2] - p0[2];
        let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
        const l = Math.hypot(nx, ny, nz) || 1;
        nx /= l; ny /= l; nz /= l;
        for (const pt of [p0, p1, p2]) {
          out[p++] = pt[0]; out[p++] = pt[1]; out[p++] = pt[2];
          out[p++] = nx;    out[p++] = ny;    out[p++] = nz;
        }
      }
      return { data: out, count: F.length * 3 };
    }

    let mesh = null;
    try {
      if (window.location.protocol !== "file:") {
        const res = await fetch("./downloads/XIAO-ESP32S3-Sense_canopy15deg.stl");
        if (res.ok) {
          const buf = await res.arrayBuffer();
          mesh = buildInterleavedMeshFromStl(buf);
          if (mesh && statusBadge) {
            statusBadge.textContent = "左右ドラッグで360°回転 (canopy15deg.stl)";
          }
        }
      }
    } catch (_) {}

    if (!mesh) {
      mesh = buildFallbackCanopyMesh();
      if (statusBadge) {
        statusBadge.textContent =
          window.location.protocol === "file:"
            ? "簡易プレビュー（サーバー/公開環境で実STLを表示）"
            : "3Dプレビュー";
      }
    }

    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, mesh.data, gl.STATIC_DRAW);
    vertexCount = mesh.count;

    let rotY = -0.65;
    let rotX = 0.36;
    let dragging = false;
    let lastX = 0;
    let lastY = 0;
    let autoSpin = true;

    canvas.addEventListener("pointerdown", (e) => {
      dragging = true;
      autoSpin = false;
      lastX = e.clientX;
      lastY = e.clientY;
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch (_) {}
    });
    canvas.addEventListener("pointermove", (e) => {
      if (!dragging) return;
      rotY += (e.clientX - lastX) * 0.013;
      rotX = Math.max(-1.2, Math.min(1.2, rotX + (e.clientY - lastY) * 0.011));
      lastX = e.clientX;
      lastY = e.clientY;
    });
    canvas.addEventListener("pointerup", () => (dragging = false));
    canvas.addEventListener("pointercancel", () => (dragging = false));

    function makePerspective(fovRad, aspect, near, far) {
      const f = 1.0 / Math.tan(fovRad * 0.5);
      const nf = 1.0 / (near - far);
      return new Float32Array([
        f / aspect, 0, 0, 0,
        0, f, 0, 0,
        0, 0, (far + near) * nf, -1,
        0, 0, 2 * far * near * nf, 0
      ]);
    }

    function render() {
      const rect = canvas.parentElement.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(1, Math.floor(rect.width * dpr));
      const h = Math.max(1, Math.floor(rect.height * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }

      gl.viewport(0, 0, w, h);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);

      if (autoSpin) rotY += 0.008;

      const cy = Math.cos(rotY), sy = Math.sin(rotY);
      const cx = Math.cos(rotX), sx = Math.sin(rotX);

      // R = Rx(rotX) * Ry(rotY), column-major for WebGL
      const r00 = cy,       r01 = sx * sy, r02 = -cx * sy;
      const r10 = 0,        r11 = cx,      r12 = sx;
      const r20 = sy,       r21 = -sx * cy, r22 = cx * cy;

      const mv = new Float32Array([
        r00, r01, r02, 0,
        r10, r11, r12, 0,
        r20, r21, r22, 0,
        0,   -0.05, -2.45, 1
      ]);

      const nMat = new Float32Array([
        r00, r01, r02,
        r10, r11, r12,
        r20, r21, r22
      ]);

      const proj = makePerspective((38 * Math.PI) / 180, w / h, 0.2, 10.0);

      gl.useProgram(prog);
      gl.uniformMatrix4fv(locProj, false, proj);
      gl.uniformMatrix4fv(locMV, false, mv);
      gl.uniformMatrix3fv(locNMat, false, nMat);

      gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
      gl.enableVertexAttribArray(locPos);
      gl.vertexAttribPointer(locPos, 3, gl.FLOAT, false, 24, 0);
      gl.enableVertexAttribArray(locNorm);
      gl.vertexAttribPointer(locNorm, 3, gl.FLOAT, false, 24, 12);

      gl.drawArrays(gl.TRIANGLES, 0, vertexCount);
      requestAnimationFrame(render);
    }

    requestAnimationFrame(render);
  }
  initCanopyStlViewer();

  // 6. Chapter 06 Direct DVR Video Player & Playlist Switcher
  const directVideo = document.getElementById("dvrDirectVideo");
  const directTitle = document.getElementById("dvrDirectTitle");
  const directDesc = document.getElementById("dvrDirectDesc");

  document.querySelectorAll(".dvr-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".dvr-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      const src = btn.dataset.video;
      const titleTxt = btn.querySelector("strong")?.textContent || "";
      const descTxt = btn.querySelector("span")?.textContent || "";
      if (directTitle) directTitle.textContent = titleTxt;
      if (directDesc) directDesc.textContent = descTxt;
      if (directVideo && src) {
        directVideo.src = src;
        directVideo.play().catch(() => {});
      }
    });
  });

  // 7. Chapter 09 Troubleshooting Category Filter
  const faqFilterBtns = Array.from(document.querySelectorAll("[data-faq-filter]"));
  const faqItems = Array.from(document.querySelectorAll(".faq-item"));
  faqFilterBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const cat = btn.dataset.faqFilter;
      faqFilterBtns.forEach((b) => b.classList.toggle("active", b === btn));
      faqItems.forEach((item) => {
        const match = cat === "all" || item.dataset.cat === cat;
        item.hidden = !match;
      });
    });
  });
})();
