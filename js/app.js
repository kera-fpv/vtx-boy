/**
 * VTX-BOY Official LP - Scrollytelling & Interactive UI Controller
 */
(function () {
  "use strict";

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

  // 2. Chapter 02-03 Sticky Scrollytelling Controller
  const storyCards = Array.from(document.querySelectorAll(".story-card"));
  const stagePanels = Array.from(document.querySelectorAll(".stage-panel"));
  const stageDots = Array.from(document.querySelectorAll(".stage-dot"));
  const stageTitleEl = document.getElementById("stageSceneLabel");

  const sceneLabels = [
    "SCENE 01 // COMPACT HARDWARE",
    "SCENE 02 // ~53ms LOW-LATENCY FEEL",
    "SCENE 03 // DIGITAL OSD OVERLAY",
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
  const bomBadgeEl = document.getElementById("bomStyleBadge");
  const styleCards = Array.from(document.querySelectorAll(".style-card"));

  const bomItems = {
    digital: [
      {
        part: "Seeed Studio XIAO ESP32S3 Sense",
        qty: "1",
        note: "機体送信側（TX）。カメラ拡張基板・付属U.FLアンテナ付きモデル（付属ヒートシンクは長時間据え置きテスト時など必要に応じて推奨）。"
      },
      {
        part: "Seeed Studio XIAO ESP32S3（通常版またはSense）",
        qty: "1",
        note: "地上受信側（RX-RF）。付属U.FLアンテナを取り付けてUSB-C接続するだけで受信機になります。"
      },
      {
        part: "データ転送対応 USB-C ケーブル（OTG対応）",
        qty: "1〜2",
        note: "WebSerial書込および PC / Android スマホ接続用（※充電専用ケーブル不可。Android用は短い良質なケーブル推奨）。"
      },
      {
        part: "FC / 5V電源配線用シリコン細線（AWG28〜30）",
        qty: "適量",
        note: "機体側 TX への 5V BEC 給電＋FC UART 接続の計4本（単体カメラ用途なら電源2本のみ）。"
      },
      {
        part: "（任意）3Dプリント キャノピー",
        qty: "1",
        note: "TinyWhoop搭載時に便利な15°マウント（本ページ下部からSTLデータを無料DL可能）。"
      }
    ],
    analog: [
      {
        part: "Seeed Studio XIAO ESP32S3 Sense（TX）＋ XIAO ESP32S3（RX-RF）",
        qty: "各1",
        note: "基本の無線送受信ペア。どちらも必ず付属U.FLアンテナを取り付けて使用します。"
      },
      {
        part: "M5Stack ATOM Lite（初代 ESP32-PICO-D4 モデル）",
        qty: "1",
        note: "アナログCVBS映像出力側（RX-CVBS）。内蔵DAC（G25）でNTSC映像を生成します（※ATOM S3等は非対応）。"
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

  function selectStyle(styleKey) {
    styleCards.forEach((c) => c.classList.toggle("selected", c.dataset.style === styleKey));
    if (!bomContainer) return;
    const rows = bomItems[styleKey] || bomItems.digital;
    bomContainer.innerHTML = rows
      .map(
        (r) => `
      <tr>
        <td><strong>${r.part}</strong></td>
        <td style="text-align:center; white-space:nowrap;">${r.qty}</td>
        <td>${r.note}</td>
      </tr>`
      )
      .join("");

    if (bomBadgeEl) {
      bomBadgeEl.textContent =
        styleKey === "digital"
          ? "表示中：パターンA（基板2台・受信側はんだ付け不要）"
          : "表示中：パターンB（基板3台・アナログVRXベイ＆USB両対応）";
    }
  }

  styleCards.forEach((card) => {
    card.addEventListener("click", () => {
      const key = card.dataset.style;
      selectStyle(key);
      // Also switch receiver wiring tab automatically to match user's choice
      const targetTab = key === "analog" ? "rx-cvbs" : "rx-otg";
      const btn = document.querySelector(`[data-wiring-tab="${targetTab}"]`);
      if (btn) btn.click();
    });
  });
  selectStyle("digital");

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

  // 5. Interactive 3D Binary STL Canopy Preview (Zero-Dependency Canvas Renderer)
  async function initCanopyStlViewer() {
    const canvas = document.getElementById("canopyStlCanvas");
    const statusBadge = document.getElementById("stlStatusBadge");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");

    let triangles = [];
    let rotY = 0.55;
    let rotX = -0.35;
    let dragging = false;
    let lastX = 0;
    let lastY = 0;
    let autoSpin = true;

    function resize() {
      const rect = canvas.parentElement.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(rect.width * dpr);
      canvas.height = Math.floor(rect.height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    window.addEventListener("resize", resize);
    resize();

    canvas.addEventListener("pointerdown", (e) => {
      dragging = true;
      autoSpin = false;
      lastX = e.clientX;
      lastY = e.clientY;
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener("pointermove", (e) => {
      if (!dragging) return;
      rotY += (e.clientX - lastX) * 0.012;
      rotX = Math.max(-1.3, Math.min(1.3, rotX + (e.clientY - lastY) * 0.012));
      lastX = e.clientX;
      lastY = e.clientY;
    });
    canvas.addEventListener("pointerup", () => (dragging = false));

    // Parse binary STL & decimate lightly if very dense for silky 60fps 2D canvas rendering
    try {
      if (window.location.protocol !== "file:") {
        const res = await fetch("./downloads/XIAO-ESP32S3-Sense_canopy15deg.stl");
        if (res.ok) {
          const buf = await res.arrayBuffer();
          const dv = new DataView(buf);
          const triCount = dv.getUint32(80, true);
          if (84 + triCount * 50 <= buf.byteLength && triCount > 0) {
            const step = Math.max(1, Math.floor(triCount / 2200));
            let minX = Infinity, minY = Infinity, minZ = Infinity;
            let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
            const raw = [];
            for (let i = 0; i < triCount; i += step) {
              const off = 84 + i * 50;
              const v = [];
              for (let k = 0; k < 3; k++) {
                const vx = dv.getFloat32(off + 12 + k * 12, true);
                const vy = dv.getFloat32(off + 16 + k * 12, true);
                const vz = dv.getFloat32(off + 20 + k * 12, true);
                minX = Math.min(minX, vx); maxX = Math.max(maxX, vx);
                minY = Math.min(minY, vy); maxY = Math.max(maxY, vy);
                minZ = Math.min(minZ, vz); maxZ = Math.max(maxZ, vz);
                v.push([vx, vy, vz]);
              }
              raw.push(v);
            }
            const cx = (minX + maxX) / 2;
            const cy = (minY + maxY) / 2;
            const cz = (minZ + maxZ) / 2;
            const scale = 2.0 / Math.max(maxX - minX, maxY - minY, maxZ - minZ || 1);
            triangles = raw.map((tri) =>
              tri.map(([x, y, z]) => [(x - cx) * scale, -(z - cz) * scale, (y - cy) * scale])
            );
            if (statusBadge) {
              statusBadge.textContent = "ドラッグで360°回転プレビュー (canopy15deg.stl)";
            }
          }
        }
      }
    } catch (_) {}

    // Fallback procedural low-poly 15-deg canopy mesh when opened via file://
    if (triangles.length === 0) {
      const pts = [
        [-0.8, 0.45, -0.8], [0.8, 0.45, -0.8], [0.8, 0.45, 0.8], [-0.8, 0.45, 0.8],
        [-0.45, -0.5, -0.42], [0.45, -0.5, -0.42], [0.45, -0.35, 0.5], [-0.45, -0.35, 0.5]
      ];
      const faces = [
        [0, 1, 5], [0, 5, 4], [1, 2, 6], [1, 6, 5],
        [2, 3, 7], [2, 7, 6], [3, 0, 4], [3, 4, 7],
        [4, 5, 6], [4, 6, 7]
      ];
      triangles = faces.map(([a, b, c]) => [pts[a], pts[b], pts[c]]);
      if (statusBadge && window.location.protocol === "file:") {
        statusBadge.textContent = "3Dプレビュー（GitHub Pages公開時は実STLメッシュを表示）";
      }
    }

    function renderLoop() {
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      ctx.clearRect(0, 0, w, h);

      if (autoSpin) rotY += 0.009;
      const cosY = Math.cos(rotY), sinY = Math.sin(rotY);
      const cosX = Math.cos(rotX), sinX = Math.sin(rotX);

      const projected = [];
      for (let i = 0; i < triangles.length; i++) {
        const tri = triangles[i];
        const tv = [];
        for (let k = 0; k < 3; k++) {
          const [x, y, z] = tri[k];
          const x1 = x * cosY - z * sinY;
          const z1 = x * sinY + z * cosY;
          const y2 = y * cosX - z1 * sinX;
          const z2 = y * sinX + z1 * cosX;
          tv.push([x1, y2, z2]);
        }
        // Surface normal
        const ux = tv[1][0] - tv[0][0], uy = tv[1][1] - tv[0][1], uz = tv[1][2] - tv[0][2];
        const vx = tv[2][0] - tv[0][0], vy = tv[2][1] - tv[0][1], vz = tv[2][2] - tv[0][2];
        let nx = uy * vz - uz * vy;
        let ny = uz * vx - ux * vz;
        let nz = ux * vy - uy * vx;
        const nLen = Math.hypot(nx, ny, nz) || 1;
        nx /= nLen; ny /= nLen; nz /= nLen;

        const zAvg = (tv[0][2] + tv[1][2] + tv[2][2]) / 3;
        const shade = Math.max(0.18, Math.abs(nx * 0.35 - ny * 0.55 + nz * 0.75));
        projected.push({ tv, zAvg, shade });
      }

      projected.sort((a, b) => b.zAvg - a.zAvg);
      const fov = Math.min(w, h) * 0.72;

      for (let i = 0; i < projected.length; i++) {
        const { tv, shade } = projected[i];
        ctx.beginPath();
        for (let k = 0; k < 3; k++) {
          const persp = fov / (3.1 + tv[k][2]);
          const sx = w * 0.5 + tv[k][0] * persp;
          const sy = h * 0.54 + tv[k][1] * persp;
          if (k === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        }
        ctx.closePath();
        const r = Math.round(45 + 85 * shade);
        const g = Math.round(115 + 140 * shade);
        const b = Math.round(25 + 40 * shade);
        ctx.fillStyle = `rgb(${r},${g},${b})`;
        ctx.fill();
      }
      requestAnimationFrame(renderLoop);
    }
    requestAnimationFrame(renderLoop);
  }
  initCanopyStlViewer();

  // 6. Chapter 06 Direct DVR Video Player & Playlist Switcher
  const directVideo = document.getElementById("dvrDirectVideo");
  const directTitle = document.getElementById("dvrDirectTitle");
  const directDesc  = document.getElementById("dvrDirectDesc");

  document.querySelectorAll(".dvr-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".dvr-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      const src = btn.dataset.video;
      const titleTxt = btn.querySelector("strong")?.textContent || "";
      const descTxt  = btn.querySelector("span")?.textContent || "";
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
