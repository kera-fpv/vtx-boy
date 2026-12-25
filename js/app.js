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
      heroPrimary.innerHTML = "📦 アプリ・v4.1.5 パッケージをDL";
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

  // 2. Chapter 02-03 Sticky Scrollytelling Controller (Desktop split-stage; strictly hidden on mobile)
  const stickyStageEl = document.querySelector(".sticky-stage");
  const inlineMedias = Array.from(document.querySelectorAll(".story-inline-media"));
  const mobileScrollyMq = window.matchMedia("(max-width: 980px)");

  function syncScrollyStageVisibility() {
    const isMobileLayout = mobileScrollyMq.matches;
    if (stickyStageEl) stickyStageEl.hidden = isMobileLayout;
    inlineMedias.forEach((el) => {
      el.hidden = !isMobileLayout;
    });
  }
  syncScrollyStageVisibility();
  if (mobileScrollyMq.addEventListener) {
    mobileScrollyMq.addEventListener("change", syncScrollyStageVisibility);
  }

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
        note: "地上受信側（RX-RF）。USB-C接続するだけでデジタル受信機になります。"
      },
      {
        part: "XIAO ESP32C3/S3用 2.4GHz ロッドアンテナ",
        qty: "1",
        note: "RX-RF（受信側）の付属アンテナと交換して装着します。このアンテナに変えるだけで貫通力・通信距離がストックアンテナと比べて劇的に改善します。"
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
      }
    ],
    analog: [
      {
        part: "Seeed Studio XIAO ESP32S3 Sense",
        qty: "1",
        note: "機体送信側（TX）。カメラ基板・付属U.FLアンテナ付きモデル（付属ヒートシンクは長時間据え置きテスト時など必要に応じて推奨）。"
      },
      {
        part: "Seeed Studio XIAO ESP32S3（通常版またはSense）",
        qty: "1",
        note: "地上受信側（RX-RF）。ATOM Lite と並べて VRX モジュールを構成します。"
      },
      {
        part: "XIAO ESP32C3/S3用 2.4GHz ロッドアンテナ",
        qty: "1",
        note: "RX-RF（受信側）の付属アンテナと交換して装着します。このアンテナに変えるだけで貫通力・通信距離がストックアンテナと比べて劇的に改善します。"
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
        note: "ATOM Lite G25端子からゴーグルVIDEO入力（6番ピン）への出力保護・インピーダンス整合用直列抵抗。"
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

  // 5. Chapter 06 Direct DVR Video Player & Playlist Switcher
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

  // 8. SNS Share (X, LINE, Copy URL, Native Web Share API)
  const CANONICAL_URL = "https://kera-fpv.github.io/vtx-boy/";
  const shareUrl =
    window.location.protocol === "https:"
      ? window.location.origin + window.location.pathname
      : CANONICAL_URL;
  const shareTitle = "VTX-BOY | 汎用ESP32-S3マイコンで楽しむ自作FPVシステム";
  const shareText =
    "汎用マイコン（XIAO ESP32S3 / ATOM Lite）でつくる1万円未満・免許不要の自作FPVシステム「VTX-BOY」\nPC・Android 2眼VR・アナログゴーグル両対応、ブラウザから直接ファーム書込OK！";
  const shareHashtags = "VTXBOY,FPV,ESP32";

  if (typeof navigator.share === "function") {
    document.querySelectorAll('[data-share="native"]').forEach((btn) => {
      btn.hidden = false;
    });
  }

  document.querySelectorAll("[data-share]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const target = btn.dataset.share;
      if (target === "x") {
        const intentUrl =
          "https://twitter.com/intent/tweet?text=" +
          encodeURIComponent(shareText) +
          "&url=" +
          encodeURIComponent(shareUrl) +
          "&hashtags=" +
          encodeURIComponent(shareHashtags);
        window.open(intentUrl, "_blank", "noopener,noreferrer");
      } else if (target === "line") {
        const lineUrl =
          "https://social-plugins.line.me/lineit/share?url=" +
          encodeURIComponent(shareUrl) +
          "&text=" +
          encodeURIComponent(shareText);
        window.open(lineUrl, "_blank", "noopener,noreferrer");
      } else if (target === "copy") {
        try {
          if (navigator.clipboard && navigator.clipboard.writeText) {
            await navigator.clipboard.writeText(shareUrl);
          } else {
            const ta = document.createElement("textarea");
            ta.value = shareUrl;
            ta.setAttribute("readonly", "");
            ta.style.position = "fixed";
            ta.style.opacity = "0";
            document.body.appendChild(ta);
            ta.select();
            document.execCommand("copy");
            document.body.removeChild(ta);
          }
          showToast("共有URLをコピーしました");
        } catch (_) {
          showToast("URLのコピーに失敗しました");
        }
      } else if (target === "native" && typeof navigator.share === "function") {
        try {
          await navigator.share({
            title: shareTitle,
            text: shareText,
            url: shareUrl,
          });
        } catch (_) {
          // User cancelled native share sheet
        }
      }
    });
  });
})();
