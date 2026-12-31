/**
 * 奥瑞利安大陆 · 魔导星盘悬浮球宿主常驻脚本（v1.0.7）
 * 集成本体自由停靠/侧边栏 + 世界地图 + 异闻录实体古书 + BGM 留声匣 + 魔导总控台
 * 幂等挂载于 SillyTavern 宿主页面，跨楼层不断播，切卡自动隐藏并停播清理。
 */
(() => {
  'use strict';

  const INSTANCE_KEY = '__aurelianFloatingOrbCleanup';
  const STYLE_ID = 'aurFloatingOrbHostStyle';
  const ROOT_ID = 'aurFloatingOrbRoot';

  function getHostWin() {
    let cur = window;
    try {
      while (cur.parent && cur.parent !== cur) {
        void cur.parent.document;
        cur = cur.parent;
      }
    } catch (_e) {}
    return cur;
  }

  const scriptWin = window;
  const hw = getHostWin();
  const doc = hw.document;
  if (!doc || !doc.body) return;

  if (typeof hw[INSTANCE_KEY] === 'function') {
    try { hw[INSTANCE_KEY](); } catch (_e) {}
  }

  const PRIMARY_CDN = "https://cdn.jsdelivr.net/gh/Suits486/aurelian-assets@main";
  const ACTIVE_CDN = (typeof globalThis.__aurelianCdnBase === 'string' && globalThis.__aurelianCdnBase)
    || (hw && typeof hw.__aurelianCdnBase === 'string' && hw.__aurelianCdnBase)
    || PRIMARY_CDN;
  const CDN_BASES = [
    ACTIVE_CDN,
    PRIMARY_CDN,
    PRIMARY_CDN.replace('cdn.jsdelivr.net', 'fastly.jsdelivr.net'),
    PRIMARY_CDN.replace('cdn.jsdelivr.net', 'testingcf.jsdelivr.net'),
  ].filter((v, i, a) => v && a.indexOf(v) === i);
  const ORB_CSS = ACTIVE_CDN === PRIMARY_CDN
    ? "\n#aurFloatingOrbRoot {\n\n    --aur-wood-deepest: #120905;\n    --aur-wood-dark: #201209;\n    --aur-wood-mid: #321c10;\n    --aur-wood-warm: #4c2d18;\n    --aur-brass-bright: #fff3cc;\n    --aur-brass-hi: #f2cb7a;\n    --aur-brass-mid: #c18d43;\n    --aur-brass-low: #784c1c;\n    --aur-brass-dark: #38200a;\n    --aur-arcane-deep: #0b1322;\n    --aur-arcane-mid: #162844;\n    --aur-arcane-glow: #6fd3ff;\n    --aur-amber-glow: #ffcf6e;\n    --aur-cream: #f7e9ce;\n    --aur-cream-soft: #d7bc92;\n    --aur-cream-dim: #9a805a;\n    --aur-font: \"荆南波波黑\", \"Noto Serif SC\", \"Source Han Serif SC\", \"Microsoft YaHei UI\", \"PingFang SC\", serif;\n    --aur-font-ui: \"荆南波波黑\", \"Microsoft YaHei UI\", \"PingFang SC\", \"Noto Sans SC\", sans-serif;\n\n    /* 悬浮球、侧边栏与星盘几何真值（稳定布局尺寸，避免测动画缩放态 rect） */\n    --aur-orb-size: 58px;\n    --aur-tab-w: 22px;\n    --aur-tab-h: 78px;\n    --aur-dial-size: 236px;\n    --aur-dial-radius: 78px;\n    --aur-dial-btn-w: 66px;\n    --aur-dial-btn-h: 58px;\n  \n  position: fixed;\n  inset: 0;\n  pointer-events: none;\n  z-index: 9500;\n  overflow: hidden;\n  font-family: var(--aur-font-ui);\n  color: var(--aur-cream);\n  -webkit-font-smoothing: antialiased;\n}\n#aurFloatingOrbRoot *, #aurFloatingOrbRoot *::before, #aurFloatingOrbRoot *::after {\n  box-sizing: border-box;\n}\n#aurFloatingOrbRoot[data-vp=\"mobile\"] {\n  --aur-orb-size: 54px;\n    --aur-tab-w: 20px;\n    --aur-tab-h: 70px;\n    --aur-dial-size: 214px;\n    --aur-dial-radius: 70px;\n    --aur-dial-btn-w: 62px;\n    --aur-dial-btn-h: 54px;\n}\n  /* =========================================================================\n     奥瑞利安大陆 · 魔导星盘悬浮球（v1.1 自由停靠 + 靠边自动收缩侧边栏）\n     ========================================================================= */\n  .aur-orb-layer {\n    position: absolute;\n    inset: 0;\n    pointer-events: none;\n    z-index: 650;\n    overflow: hidden;\n  }\n\n  /* 拖动进入左右靠边阈值时的微弱金光吸附预告条（仅提示「松手将缩为侧边栏」） */\n  .aur-edge-cue {\n    position: absolute;\n    top: 52px;\n    bottom: 66px;\n    width: 4px;\n    opacity: 0;\n    pointer-events: none;\n    transition: opacity 0.16s ease;\n    background: linear-gradient(180deg, transparent 0%, rgba(242, 203, 122, 0.72) 50%, transparent 100%);\n    box-shadow: 0 0 14px rgba(242, 203, 122, 0.55);\n  }\n\n  .aur-edge-cue[data-edge=\"left\"]  { left: 0; border-radius: 0 4px 4px 0; }\n  .aur-edge-cue[data-edge=\"right\"] { right: 0; border-radius: 4px 0 0 4px; }\n\n  .aur-orb-layer[data-drag-edge=\"left\"]  .aur-edge-cue[data-edge=\"left\"],\n  .aur-orb-layer[data-drag-edge=\"right\"] .aur-edge-cue[data-edge=\"right\"] {\n    opacity: 1;\n  }\n\n  /* 展开圆盘时的轻暗角点击收起层 */\n  .aur-orb-backdrop {\n    position: absolute;\n    inset: 0;\n    background: radial-gradient(circle at var(--aur-cx, 50%) var(--aur-cy, 50%), rgba(10, 14, 24, 0.14) 0%, rgba(8, 6, 5, 0.46) 65%);\n    opacity: 0;\n    pointer-events: none;\n    transition: opacity 0.2s ease;\n  }\n\n  .aur-orb-layer[data-open=\"true\"] .aur-orb-backdrop {\n    opacity: 1;\n    pointer-events: auto;\n  }\n\n  /* 悬浮锚点（统一以中心点坐标定位） */\n  .aur-orb-anchor {\n    position: absolute;\n    left: 0;\n    top: 0;\n    width: 0;\n    height: 0;\n    pointer-events: none;\n    will-change: transform;\n    transition: transform 0.28s cubic-bezier(0.22, 1, 0.36, 1);\n  }\n\n  .aur-orb-layer[data-dragging=\"true\"] .aur-orb-anchor {\n    transition: none;\n  }\n\n  /* ===== 1. 展开星盘圆盘（360° 古铜四象限圆盘） ===== */\n  .aur-dial {\n    position: absolute;\n    left: calc(var(--aur-dial-size) * -0.5);\n    top: calc(var(--aur-dial-size) * -0.5);\n    width: var(--aur-dial-size);\n    height: var(--aur-dial-size);\n    border-radius: 50%;\n    pointer-events: none;\n    opacity: 0;\n    transform: scale(0.38) rotate(-32deg);\n    transition:\n      opacity 0.22s ease,\n      transform 0.28s cubic-bezier(0.22, 1.12, 0.36, 1);\n  }\n\n  .aur-orb-layer[data-open=\"true\"] .aur-dial {\n    opacity: 1;\n    transform: scale(1) rotate(0deg);\n    pointer-events: auto;\n  }\n\n  .aur-dial-plate {\n    position: absolute;\n    inset: 0;\n    width: 100%;\n    height: 100%;\n    pointer-events: none;\n    filter: drop-shadow(0 12px 28px rgba(0, 0, 0, 0.72));\n  }\n\n  .aur-dial-needle {\n    transform-origin: 120px 120px;\n    opacity: 0;\n    transition: transform 0.22s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.16s ease;\n  }\n\n  .aur-dial[data-active-dir] .aur-dial-needle {\n    opacity: 1;\n  }\n\n  .aur-dial[data-active-dir=\"north\"] .aur-dial-needle { transform: rotate(0deg); }\n  .aur-dial[data-active-dir=\"east\"]  .aur-dial-needle { transform: rotate(90deg); }\n  .aur-dial[data-active-dir=\"south\"] .aur-dial-needle { transform: rotate(180deg); }\n  .aur-dial[data-active-dir=\"west\"]  .aur-dial-needle { transform: rotate(270deg); }\n\n  .aur-dial-sector-glow {\n    opacity: 0;\n    transition: opacity 0.16s ease;\n  }\n\n  .aur-dial[data-active-dir=\"north\"] .aur-dial-sector-glow[data-dir=\"north\"],\n  .aur-dial[data-active-dir=\"east\"]  .aur-dial-sector-glow[data-dir=\"east\"],\n  .aur-dial[data-active-dir=\"south\"] .aur-dial-sector-glow[data-dir=\"south\"],\n  .aur-dial[data-active-dir=\"west\"]  .aur-dial-sector-glow[data-dir=\"west\"] {\n    opacity: 1;\n  }\n\n  .aur-dial-item {\n    position: absolute;\n    left: 50%;\n    top: 50%;\n    width: var(--aur-dial-btn-w);\n    height: var(--aur-dial-btn-h);\n    margin-left: calc(var(--aur-dial-btn-w) * -0.5);\n    margin-top: calc(var(--aur-dial-btn-h) * -0.5);\n    appearance: none;\n    border: 1px solid transparent;\n    border-radius: 14px;\n    background: transparent;\n    color: var(--aur-cream);\n    cursor: pointer;\n    display: flex;\n    flex-direction: column;\n    align-items: center;\n    justify-content: center;\n    gap: 3px;\n    padding: 4px;\n    font-family: var(--aur-font);\n    outline: none;\n    opacity: 0;\n    transition:\n      opacity 0.18s ease,\n      transform 0.24s cubic-bezier(0.22, 1.1, 0.36, 1),\n      color 0.15s ease;\n  }\n\n  .aur-dial-item[data-dir=\"north\"] { transform: translate(0, calc(var(--aur-dial-radius) * -0.6)) scale(0.84); }\n  .aur-dial-item[data-dir=\"east\"]  { transform: translate(calc(var(--aur-dial-radius) * 0.6), 0) scale(0.84); }\n  .aur-dial-item[data-dir=\"south\"] { transform: translate(0, calc(var(--aur-dial-radius) * 0.6)) scale(0.84); }\n  .aur-dial-item[data-dir=\"west\"]  { transform: translate(calc(var(--aur-dial-radius) * -0.6), 0) scale(0.84); }\n\n  .aur-orb-layer[data-open=\"true\"] .aur-dial-item {\n    opacity: 1;\n  }\n\n  .aur-orb-layer[data-open=\"true\"] .aur-dial-item[data-dir=\"north\"] {\n    transform: translate(0, calc(var(--aur-dial-radius) * -1)) scale(1);\n    transition-delay: 0.03s;\n  }\n  .aur-orb-layer[data-open=\"true\"] .aur-dial-item[data-dir=\"east\"] {\n    transform: translate(var(--aur-dial-radius), 0) scale(1);\n    transition-delay: 0.055s;\n  }\n  .aur-orb-layer[data-open=\"true\"] .aur-dial-item[data-dir=\"south\"] {\n    transform: translate(0, var(--aur-dial-radius)) scale(1);\n    transition-delay: 0.08s;\n  }\n  .aur-orb-layer[data-open=\"true\"] .aur-dial-item[data-dir=\"west\"] {\n    transform: translate(calc(var(--aur-dial-radius) * -1), 0) scale(1);\n    transition-delay: 0.105s;\n  }\n\n  .aur-dial-item:hover,\n  .aur-dial-item:focus-visible {\n    background: transparent;\n    border-color: transparent;\n    color: var(--aur-brass-bright);\n    text-shadow: 0 0 10px rgba(255, 224, 148, 0.72);\n  }\n\n  .aur-dial-item:focus-visible {\n    outline: 2px solid var(--aur-brass-bright);\n    outline-offset: 2px;\n  }\n\n  .aur-dial-icon-wrap {\n    position: relative;\n    width: 26px;\n    height: 26px;\n    display: grid;\n    place-items: center;\n  }\n\n  .aur-dial-icon {\n    width: 24px;\n    height: 24px;\n    display: block;\n    filter: drop-shadow(0 2px 3px rgba(0, 0, 0, 0.65));\n    transition: transform 0.16s ease, filter 0.16s ease;\n  }\n\n  .aur-dial-item:hover .aur-dial-icon,\n  .aur-dial-item:focus-visible .aur-dial-icon {\n    transform: scale(1.14);\n    filter: drop-shadow(0 0 8px rgba(255, 215, 118, 0.72));\n  }\n\n  .aur-dial-label {\n    font-size: 11.5px;\n    font-weight: 700;\n    line-height: 1.15;\n    letter-spacing: 0.04em;\n    text-shadow: 0 1px 3px rgba(0, 0, 0, 0.92);\n    white-space: nowrap;\n  }\n\n  .aur-bgm-dot {\n    position: absolute;\n    top: -1px;\n    right: -2px;\n    width: 7px;\n    height: 7px;\n    border-radius: 50%;\n    background: #69f0ae;\n    border: 1px solid #16221b;\n    box-shadow: 0 0 6px rgba(105, 240, 174, 0.85);\n    opacity: 0;\n    transform: scale(0.5);\n    transition: opacity 0.2s ease, transform 0.2s ease;\n  }\n\n  .aur-orb-layer[data-bgm=\"playing\"] .aur-bgm-dot {\n    opacity: 1;\n    transform: scale(1);\n  }\n\n  /* ===== 2. 悬浮球本体 & 靠边侧边栏（双态丝滑变形） ===== */\n  .aur-orb-btn {\n    position: absolute;\n    left: calc(var(--aur-orb-size) * -0.5);\n    top: calc(var(--aur-orb-size) * -0.5);\n    width: var(--aur-orb-size);\n    height: var(--aur-orb-size);\n    border-radius: 50%;\n    border: none;\n    padding: 0;\n    background: transparent;\n    cursor: grab;\n    pointer-events: auto;\n    touch-action: none;\n    user-select: none;\n    outline: none;\n    display: grid;\n    place-items: center;\n    transition: transform 0.22s cubic-bezier(0.22, 1, 0.36, 1), filter 0.2s ease;\n  }\n\n  /* 扩大不可见触控热区，保证侧边栏形态下也 ≥ 44×78 CSS px 易点易拖 */\n  .aur-orb-btn::before {\n    content: \"\";\n    position: absolute;\n    inset: -8px;\n    border-radius: 50%;\n  }\n\n  .aur-orb-layer[data-dragging=\"true\"] .aur-orb-btn {\n    cursor: grabbing;\n    transform: scale(1.06);\n    filter: drop-shadow(0 10px 22px rgba(0, 0, 0, 0.78));\n  }\n\n  .aur-orb-layer[data-dragging=\"true\"][data-drag-edge=\"left\"] .aur-orb-btn,\n  .aur-orb-layer[data-dragging=\"true\"][data-drag-edge=\"right\"] .aur-orb-btn {\n    transform: scaleX(0.86) scaleY(1.08);\n  }\n\n  .aur-orb-btn:hover {\n    transform: scale(1.05);\n  }\n\n  .aur-orb-btn:focus-visible {\n    box-shadow: 0 0 0 3px rgba(255, 243, 204, 0.9), 0 0 18px rgba(242, 203, 122, 0.65);\n  }\n\n  /* 球体形态视觉层 */\n  .aur-orb-visual {\n    position: absolute;\n    inset: 0;\n    border-radius: 50%;\n    opacity: 1;\n    transform: scale(1);\n    transition: transform 0.24s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.18s ease;\n    filter: drop-shadow(0 6px 14px rgba(0, 0, 0, 0.7));\n  }\n\n  .aur-orb-svg {\n    width: 100%;\n    height: 100%;\n    display: block;\n    overflow: visible;\n  }\n\n  /* 靠边侧边栏形态（仅当靠边且未展开圆盘、未拖动时显形，完全贴紧屏幕边不挤占空间） */\n  .aur-side-tab {\n    position: absolute;\n    top: 50%;\n    width: var(--aur-tab-w);\n    height: var(--aur-tab-h);\n    margin-top: calc(var(--aur-tab-h) * -0.5);\n    opacity: 0;\n    pointer-events: none;\n    display: flex;\n    flex-direction: column;\n    align-items: center;\n    justify-content: center;\n    gap: 5px;\n    background: linear-gradient(180deg, #2d190d 0%, #141c2f 50%, #2b170c 100%);\n    border: 1.5px solid rgba(242, 203, 122, 0.78);\n    box-shadow: 0 4px 16px rgba(0, 0, 0, 0.72), inset 0 0 8px rgba(255, 224, 152, 0.16);\n    transform: scaleX(0.45);\n    transition:\n      opacity 0.2s ease,\n      transform 0.24s cubic-bezier(0.22, 1, 0.36, 1),\n      width 0.18s ease,\n      border-color 0.18s ease,\n      box-shadow 0.18s ease;\n  }\n\n  /* 右侧侧边栏：贴紧右边，左缘圆角雕边 */\n  .aur-orb-layer[data-mode=\"tab-right\"] .aur-orb-btn {\n    left: calc(var(--aur-tab-w) * -1);\n    top: calc(var(--aur-tab-h) * -0.5);\n    width: var(--aur-tab-w);\n    height: var(--aur-tab-h);\n    border-radius: 13px 0 0 13px;\n  }\n\n  .aur-orb-layer[data-mode=\"tab-right\"] .aur-orb-btn::before {\n    inset: -6px 0 -6px -24px;\n    border-radius: 18px 0 0 18px;\n  }\n\n  .aur-orb-layer[data-mode=\"tab-right\"] .aur-side-tab {\n    right: 0;\n    border-right: none;\n    border-radius: 13px 0 0 13px;\n    transform-origin: right center;\n  }\n\n  /* 左侧侧边栏：贴紧左边，右缘圆角雕边 */\n  .aur-orb-layer[data-mode=\"tab-left\"] .aur-orb-btn {\n    left: 0;\n    top: calc(var(--aur-tab-h) * -0.5);\n    width: var(--aur-tab-w);\n    height: var(--aur-tab-h);\n    border-radius: 0 13px 13px 0;\n  }\n\n  .aur-orb-layer[data-mode=\"tab-left\"] .aur-orb-btn::before {\n    inset: -6px -24px -6px 0;\n    border-radius: 0 18px 18px 0;\n  }\n\n  .aur-orb-layer[data-mode=\"tab-left\"] .aur-side-tab {\n    left: 0;\n    border-left: none;\n    border-radius: 0 13px 13px 0;\n    transform-origin: left center;\n  }\n\n  /* 处于靠边侧边栏态：隐藏圆球、展现纤薄魔导侧边栏 */\n  .aur-orb-layer[data-mode=\"tab-right\"] .aur-orb-visual,\n  .aur-orb-layer[data-mode=\"tab-left\"] .aur-orb-visual {\n    opacity: 0;\n    transform: scale(0.42);\n    pointer-events: none;\n  }\n\n  .aur-orb-layer[data-mode=\"tab-right\"] .aur-side-tab,\n  .aur-orb-layer[data-mode=\"tab-left\"] .aur-side-tab {\n    opacity: 1;\n    transform: scaleX(1);\n  }\n\n  .aur-orb-layer[data-mode=\"tab-right\"] .aur-orb-btn:hover,\n  .aur-orb-layer[data-mode=\"tab-left\"] .aur-orb-btn:hover {\n    transform: none;\n  }\n\n  .aur-orb-layer[data-mode=\"tab-right\"] .aur-orb-btn:hover .aur-side-tab,\n  .aur-orb-layer[data-mode=\"tab-left\"] .aur-orb-btn:hover .aur-side-tab,\n  .aur-orb-layer[data-mode=\"tab-right\"] .aur-orb-btn:focus-visible .aur-side-tab,\n  .aur-orb-layer[data-mode=\"tab-left\"] .aur-orb-btn:focus-visible .aur-side-tab {\n    width: calc(var(--aur-tab-w) + 5px);\n    border-color: var(--aur-brass-bright);\n    box-shadow: 0 4px 18px rgba(0, 0, 0, 0.78), 0 0 12px rgba(242, 203, 122, 0.42);\n  }\n\n  /* 侧边栏内部精雕装饰：上下铆钉 + 魔晶竖纹 + 方向小箭 */\n  .aur-tab-rivet {\n    width: 4px;\n    height: 4px;\n    border-radius: 50%;\n    background: var(--aur-brass-hi);\n    box-shadow: 0 0 3px rgba(0, 0, 0, 0.85);\n  }\n\n  .aur-tab-core {\n    width: 6px;\n    height: 22px;\n    border-radius: 99px;\n    background: linear-gradient(180deg, #5eb8ff 0%, #ffe69b 50%, #5eb8ff 100%);\n    box-shadow: 0 0 8px rgba(111, 211, 255, 0.55);\n    opacity: 0.88;\n  }\n\n  .aur-orb-layer[data-bgm=\"playing\"] .aur-tab-core {\n    animation: aurTabPulse 1.9s ease-in-out infinite;\n  }\n\n  .aur-tab-chevron {\n    width: 10px;\n    height: 10px;\n    display: block;\n    transition: transform 0.2s ease;\n  }\n\n  .aur-orb-layer[data-mode=\"tab-left\"] .aur-tab-chevron {\n    transform: rotate(180deg);\n  }\n\n  /* 悬浮球外刻度环与内星结动画 */\n  .aur-orb-ring-outer {\n    transform-origin: 32px 32px;\n    animation: aurOrbSlowSpin 28s linear infinite;\n  }\n\n  .aur-orb-layer[data-open=\"true\"] .aur-orb-ring-outer {\n    animation-play-state: paused;\n  }\n\n  .aur-orb-star {\n    transform-origin: 32px 32px;\n    transition: transform 0.28s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.2s ease;\n  }\n\n  .aur-orb-close-mark {\n    transform-origin: 32px 32px;\n    opacity: 0;\n    transform: scale(0.55) rotate(-45deg);\n    transition: transform 0.24s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.18s ease;\n  }\n\n  .aur-orb-layer[data-open=\"true\"] .aur-orb-star {\n    opacity: 0.18;\n    transform: rotate(45deg) scale(0.75);\n  }\n\n  .aur-orb-layer[data-open=\"true\"] .aur-orb-close-mark {\n    opacity: 1;\n    transform: scale(1) rotate(0deg);\n  }\n\n  .aur-orb-core-pulse {\n    transform-origin: 32px 32px;\n    animation: aurCoreBreathe 3.6s ease-in-out infinite;\n  }\n\n  .aur-orb-bgm-ring {\n    transform-origin: 32px 32px;\n    opacity: 0;\n    pointer-events: none;\n    transition: opacity 0.25s ease;\n  }\n\n  .aur-orb-layer[data-bgm=\"playing\"][data-open=\"false\"][data-mode=\"orb\"] .aur-orb-bgm-ring {\n    opacity: 1;\n    animation: aurBgmWave 2.4s ease-out infinite;\n  }\n\n  /* ===== 3. 轻量命令回执条 ===== */\n  .aur-toast {\n    position: absolute;\n    left: 50%;\n    bottom: 72px;\n    transform: translate(-50%, 10px);\n    max-width: min(360px, calc(100% - 28px));\n    padding: 10px 14px;\n    border-radius: 6px;\n    background: linear-gradient(180deg, rgba(40, 23, 13, 0.96) 0%, rgba(22, 12, 7, 0.98) 100%);\n    border: 1px solid rgba(242, 203, 122, 0.62);\n    box-shadow: 0 10px 26px rgba(0, 0, 0, 0.72), inset 0 0 0 1px rgba(120, 76, 28, 0.45);\n    color: var(--aur-cream);\n    font-size: 12.5px;\n    line-height: 1.5;\n    opacity: 0;\n    pointer-events: none;\n    z-index: 820;\n    transition: opacity 0.18s ease, transform 0.2s cubic-bezier(0.22, 1, 0.36, 1);\n  }\n\n  .aur-toast[data-show=\"true\"] {\n    opacity: 1;\n    transform: translate(-50%, 0);\n    pointer-events: auto;\n  }\n\n  .aur-toast-head {\n    display: flex;\n    align-items: center;\n    justify-content: space-between;\n    gap: 10px;\n    margin-bottom: 3px;\n  }\n\n  .aur-toast-title {\n    font-family: var(--aur-font);\n    font-weight: 700;\n    color: var(--aur-brass-hi);\n    font-size: 13px;\n  }\n\n  .aur-toast-close {\n    appearance: none;\n    border: none;\n    background: transparent;\n    color: var(--aur-cream-dim);\n    font-size: 14px;\n    cursor: pointer;\n    padding: 0 2px;\n    line-height: 1;\n  }\n\n  .aur-toast-close:hover {\n    color: var(--aur-brass-bright);\n  }\n\n  .aur-toast-desc {\n    color: var(--aur-cream-soft);\n    font-size: 12px;\n  }\n\n  @keyframes aurOrbSlowSpin {\n    from { transform: rotate(0deg); }\n    to   { transform: rotate(360deg); }\n  }\n\n  @keyframes aurCoreBreathe {\n    0%, 100% { opacity: 0.78; transform: scale(0.96); }\n    50%      { opacity: 1;    transform: scale(1.04); }\n  }\n\n  @keyframes aurBgmWave {\n    0%   { opacity: 0.72; transform: scale(1); }\n    100% { opacity: 0;    transform: scale(1.36); }\n  }\n\n  @keyframes aurTabPulse {\n    0%, 100% { opacity: 0.72; box-shadow: 0 0 6px rgba(111, 211, 255, 0.45); }\n    50%      { opacity: 1;    box-shadow: 0 0 12px rgba(255, 226, 140, 0.92); }\n  }\n\n  /* Reduced Motion */\n  #aurFloatingOrbRoot[data-reduced-motion=\"true\"] .aur-orb-ring-outer,\n  #aurFloatingOrbRoot[data-reduced-motion=\"true\"] .aur-orb-core-pulse,\n  #aurFloatingOrbRoot[data-reduced-motion=\"true\"] .aur-orb-bgm-ring,\n  #aurFloatingOrbRoot[data-reduced-motion=\"true\"] .aur-tab-core {\n    animation: none !important;\n  }\n\n  #aurFloatingOrbRoot[data-reduced-motion=\"true\"] .aur-orb-anchor,\n  #aurFloatingOrbRoot[data-reduced-motion=\"true\"] .aur-dial,\n  #aurFloatingOrbRoot[data-reduced-motion=\"true\"] .aur-dial-item,\n  #aurFloatingOrbRoot[data-reduced-motion=\"true\"] .aur-dial-needle,\n  #aurFloatingOrbRoot[data-reduced-motion=\"true\"] .aur-orb-btn,\n  #aurFloatingOrbRoot[data-reduced-motion=\"true\"] .aur-orb-visual,\n  #aurFloatingOrbRoot[data-reduced-motion=\"true\"] .aur-side-tab,\n  #aurFloatingOrbRoot[data-reduced-motion=\"true\"] .aur-orb-star,\n  #aurFloatingOrbRoot[data-reduced-motion=\"true\"] .aur-orb-close-mark,\n  #aurFloatingOrbRoot[data-reduced-motion=\"true\"] .aur-orb-backdrop {\n    transition-duration: 1ms !important;\n    transition-delay: 0ms !important;\n  }\n\n  @media (prefers-reduced-motion: reduce) {\n    .aur-orb-ring-outer,\n    .aur-orb-core-pulse,\n    .aur-orb-bgm-ring,\n    .aur-tab-core,\n    .aur-map-player-pulse,\n    .aur-map-fog-drift {\n      animation: none !important;\n    }\n    .aur-orb-anchor,\n    .aur-dial,\n    .aur-dial-item,\n    .aur-dial-needle,\n    .aur-orb-btn,\n    .aur-orb-visual,\n    .aur-side-tab,\n    .aur-orb-star,\n    .aur-orb-close-mark,\n    .aur-orb-backdrop,\n    .aur-map-overlay,\n    .aur-map-drawer,\n    .aur-map-marker {\n      transition-duration: 1ms !important;\n      transition-delay: 0ms !important;\n    }\n  }\n\n  /* =========================================================================\n     世界地图交互浮窗（古铜羊皮纸海图 + 矢量叠加层 + 双页签抽屉）\n     ========================================================================= */\n  .aur-map-overlay {\n    position: absolute;\n    inset: 0;\n    z-index: 780;\n    display: flex;\n    align-items: center;\n    justify-content: center;\n    padding: 16px;\n    background: rgba(7, 5, 4, 0.78);\n    backdrop-filter: blur(4px);\n    opacity: 0;\n    pointer-events: none;\n    transition: opacity 0.2s ease;\n  }\n\n  .aur-map-overlay[data-open=\"true\"] {\n    opacity: 1;\n    pointer-events: auto;\n  }\n\n  .aur-map-overlay[hidden] {\n    display: none !important;\n  }\n\n  .aur-map-dialog {\n    position: relative;\n    width: 100%;\n    height: 100%;\n    max-width: 1240px;\n    max-height: 780px;\n    display: flex;\n    flex-direction: column;\n    overflow: hidden;\n    border-radius: 10px;\n    background: linear-gradient(180deg, #1d120a 0%, #130b06 100%);\n    border: 1.5px solid rgba(214, 166, 86, 0.62);\n    box-shadow:\n      0 20px 56px rgba(0, 0, 0, 0.78),\n      inset 0 0 0 1px rgba(255, 240, 194, 0.14);\n  }\n\n  /* 顶部栏 */\n  .aur-map-header {\n    flex: 0 0 auto;\n    display: flex;\n    align-items: center;\n    justify-content: space-between;\n    gap: 10px;\n    padding: 9px 14px;\n    background: linear-gradient(180deg, #2a180d 0%, #1b0f08 100%);\n    border-bottom: 1px solid rgba(193, 141, 67, 0.36);\n    min-width: 0;\n  }\n\n  .aur-map-title-group {\n    display: flex;\n    align-items: center;\n    gap: 10px;\n    min-width: 0;\n  }\n\n  .aur-map-emblem {\n    width: 24px;\n    height: 24px;\n    flex: 0 0 auto;\n    display: grid;\n    place-items: center;\n    border-radius: 50%;\n    background: radial-gradient(circle at 38% 34%, #356799, #101f36);\n    border: 1.2px solid #e7ba66;\n  }\n\n  .aur-map-heading {\n    font-family: var(--aur-font);\n    font-size: 15px;\n    font-weight: 700;\n    color: var(--aur-brass-bright);\n    letter-spacing: 0.05em;\n    white-space: nowrap;\n  }\n\n  .aur-map-world-pill {\n    font-size: 12px;\n    color: var(--aur-cream-soft);\n    background: rgba(16, 26, 42, 0.75);\n    border: 1px solid rgba(193, 141, 67, 0.32);\n    border-radius: 999px;\n    padding: 3px 10px;\n    overflow: hidden;\n    text-overflow: ellipsis;\n    white-space: nowrap;\n    max-width: 380px;\n  }\n\n  .aur-map-toolbar {\n    display: flex;\n    align-items: center;\n    gap: 6px;\n    flex-shrink: 0;\n  }\n\n  .aur-map-chip {\n    appearance: none;\n    border: 1px solid rgba(193, 141, 67, 0.42);\n    background: rgba(38, 22, 12, 0.9);\n    color: var(--aur-cream-soft);\n    font-size: 12px;\n    font-family: inherit;\n    padding: 4px 9px;\n    border-radius: 5px;\n    cursor: pointer;\n    white-space: nowrap;\n    transition: border-color 0.14s, background 0.14s, color 0.14s;\n  }\n\n  .aur-map-chip:hover {\n    border-color: var(--aur-brass-hi);\n    color: var(--aur-brass-bright);\n  }\n\n  .aur-map-chip[aria-pressed=\"true\"] {\n    background: linear-gradient(180deg, #6d471f 0%, #44280f 100%);\n    border-color: var(--aur-brass-bright);\n    color: #fff9ea;\n  }\n\n  .aur-map-close {\n    appearance: none;\n    width: 30px;\n    height: 30px;\n    border-radius: 6px;\n    border: 1px solid rgba(193, 141, 67, 0.48);\n    background: rgba(45, 24, 13, 0.95);\n    color: var(--aur-brass-hi);\n    font-size: 18px;\n    line-height: 1;\n    cursor: pointer;\n    display: grid;\n    place-items: center;\n    transition: background 0.14s, border-color 0.14s, color 0.14s;\n  }\n\n  .aur-map-close:hover {\n    background: #5c3217;\n    border-color: var(--aur-brass-bright);\n    color: #fff;\n  }\n\n  .aur-map-chip:focus-visible,\n  .aur-map-close:focus-visible,\n  .aur-map-ctrl-btn:focus-visible,\n  .aur-map-tab:focus-visible,\n  .aur-map-marker:focus-visible,\n  .aur-map-jump-btn:focus-visible {\n    outline: 2px solid #fff2c6;\n    outline-offset: 2px;\n  }\n\n  /* 主体分割：左图舞台 + 右侧双页签抽屉 */\n  .aur-map-body {\n    position: relative;\n    flex: 1 1 auto;\n    min-height: 0;\n    display: flex;\n    overflow: hidden;\n  }\n\n  .aur-map-viewport {\n    position: relative;\n    flex: 1 1 auto;\n    min-width: 0;\n    min-height: 0;\n    overflow: hidden;\n    background:\n      radial-gradient(circle at 50% 45%, #1d2c36 0%, #0e161d 72%, #090d11 100%);\n    touch-action: none;\n    user-select: none;\n    cursor: grab;\n  }\n\n  .aur-map-viewport[data-panning=\"true\"] {\n    cursor: grabbing;\n  }\n\n  .aur-map-stage {\n    position: absolute;\n    inset: 0;\n    pointer-events: none;\n    overflow: hidden;\n  }\n\n  .aur-map-canvas {\n    position: absolute;\n    inset: 0;\n    width: 100%;\n    height: 100%;\n    display: block;\n    pointer-events: none;\n  }\n\n  .aur-map-img {\n    position: absolute;\n    top: 0;\n    left: 0;\n    width: 1px;\n    height: 1px;\n    opacity: 0;\n    pointer-events: none;\n    user-select: none;\n    -webkit-user-drag: none;\n  }\n\n  .aur-map-svg {\n    position: absolute;\n    inset: 0;\n    width: 100%;\n    height: 100%;\n    pointer-events: none;\n    overflow: hidden;\n  }\n\n  .aur-map-pin-overlay {\n    position: absolute;\n    inset: 0;\n    overflow: hidden;\n    pointer-events: none;\n    z-index: 15;\n  }\n\n  .aur-map-routes[data-visible=\"false\"] {\n    opacity: 0;\n  }\n\n  .aur-map-route-land {\n    fill: none;\n    stroke: rgba(255, 226, 156, 0.8);\n    stroke-width: 2.2;\n    stroke-dasharray: 8 6;\n    stroke-linecap: round;\n    vector-effect: non-scaling-stroke;\n  }\n\n  .aur-map-route-sea {\n    fill: none;\n    stroke: rgba(154, 232, 245, 0.8);\n    stroke-width: 2;\n    stroke-dasharray: 5 7;\n    stroke-linecap: round;\n    vector-effect: non-scaling-stroke;\n  }\n\n  .aur-map-route-hazard {\n    fill: none;\n    stroke: rgba(226, 118, 122, 0.78);\n    stroke-width: 2.1;\n    stroke-dasharray: 4 6;\n    stroke-linecap: round;\n    vector-effect: non-scaling-stroke;\n  }\n\n  .aur-map-route-fog {\n    fill: none;\n    stroke: rgba(228, 238, 244, 0.56);\n    stroke-width: 1.8;\n    stroke-dasharray: 3 8;\n    stroke-linecap: round;\n    vector-effect: non-scaling-stroke;\n  }\n\n  .aur-map-fog-drift {\n    opacity: 0.9;\n  }\n\n  @keyframes aurFogDrift {\n    0%   { opacity: 0.78; transform: translate(0px, 0px) scale(1); }\n    100% { opacity: 0.96; transform: translate(-8px, -5px) scale(1.04); }\n  }\n\n  @keyframes aurPlayerPulse {\n    0%   { transform: scale(0.95); opacity: 0.92; }\n    100% { transform: scale(1.85); opacity: 0; }\n  }\n\n  .aur-map-markers {\n    position: absolute;\n    inset: 0;\n    pointer-events: none;\n  }\n\n  /* 通用标点基类（统一缓存尺寸 + 整数像素 translate3d，兼顾 GPU 零重排与 1:1 字体/图标高清） */\n  .aur-map-marker {\n    position: absolute;\n    top: 0;\n    left: 0;\n    pointer-events: auto;\n    appearance: none;\n    border: none;\n    background: none;\n    padding: 0;\n    font-family: var(--aur-font-ui);\n    cursor: pointer;\n    transition: opacity 0.16s ease, filter 0.14s ease;\n    -webkit-font-smoothing: auto;\n  }\n\n  .aur-map-marker:hover {\n    z-index: 25 !important;\n    filter: brightness(1.12);\n  }\n\n  /* 第一级：10 大区古铜建筑徽章名牌 */\n  .aur-region-pin {\n    z-index: 8;\n    display: inline-flex;\n    align-items: center;\n    gap: 6px;\n    padding: 3px 10px 3px 5px;\n    border-radius: 6px;\n    background: linear-gradient(180deg, rgba(32, 20, 12, 0.94) 0%, rgba(18, 11, 7, 0.96) 100%);\n    border: 1px solid rgba(226, 182, 102, 0.82);\n    box-shadow: 0 3px 8px rgba(0, 0, 0, 0.65), inset 0 1px 0 rgba(255, 240, 200, 0.2);\n    color: #fff4de;\n    font-family: var(--aur-font-ui);\n    font-size: 12.5px;\n    font-weight: 700;\n    letter-spacing: 0.04em;\n    white-space: nowrap;\n    text-shadow: 0 1px 1px #000;\n  }\n\n  .aur-region-crest {\n    width: 26px;\n    height: 26px;\n    flex: 0 0 auto;\n    object-fit: contain;\n    filter: drop-shadow(0 1px 2px rgba(0, 0, 0, 0.75));\n    pointer-events: none;\n  }\n\n  .aur-map-viewport.is-perf-map .aur-region-crest {\n    width: 22px;\n    height: 22px;\n    filter: none;\n  }\n\n  .aur-region-pin[data-selected=\"true\"] {\n    border-color: #fff2c6;\n    background: linear-gradient(180deg, rgba(84, 52, 22, 0.96) 0%, rgba(42, 24, 10, 0.98) 100%);\n    box-shadow: 0 0 0 2px rgba(255, 232, 165, 0.45), 0 5px 14px rgba(0, 0, 0, 0.75);\n  }\n\n  .aur-region-pin[data-dimmed=\"true\"] {\n    opacity: 0.28;\n    pointer-events: none;\n  }\n\n  .aur-region-badge {\n    font-family: var(--aur-font-ui);\n    font-size: 10px;\n    font-weight: 700;\n    padding: 1px 5px;\n    border-radius: 999px;\n    background: rgba(242, 203, 122, 0.2);\n    color: #ffe39c;\n    border: 1px solid rgba(242, 203, 122, 0.45);\n  }\n\n  /* 第二级：37 处 LOC- 手绘羊皮纸微缩建筑图章（彻底替代扁平圆底按钮） */\n  .aur-loc-pin {\n    z-index: 12;\n    display: inline-flex;\n    flex-direction: column;\n    align-items: center;\n    transform: translate(-50%, -62%);\n    transition: opacity 0.16s ease, filter 0.14s ease;\n  }\n\n  .aur-loc-pin[data-hidden=\"true\"] {\n    display: none;\n    opacity: 0;\n    pointer-events: none;\n  }\n\n  .aur-loc-pin[data-label-hidden=\"true\"] .aur-loc-label {\n    display: none;\n  }\n\n  .aur-loc-sprite-wrap {\n    position: relative;\n    width: 44px;\n    height: 44px;\n    display: grid;\n    place-items: end center;\n    transition: transform 0.15s ease, filter 0.15s ease;\n  }\n\n  .aur-loc-pin[data-kind=\"capital\"] .aur-loc-sprite-wrap {\n    width: 56px;\n    height: 56px;\n  }\n\n  .aur-loc-pin[data-loc-id=\"LOC-12a\"] .aur-loc-sprite-wrap {\n    width: 60px;\n    height: 60px;\n  }\n\n  .aur-loc-sprite {\n    width: 100%;\n    height: 100%;\n    object-fit: contain;\n    display: block;\n    pointer-events: none;\n    user-select: none;\n    -webkit-user-drag: none;\n    filter:\n      drop-shadow(0 3px 4px rgba(18, 10, 4, 0.72))\n      drop-shadow(0 0 1px rgba(255, 240, 204, 0.3));\n  }\n\n  .aur-loc-pin:hover .aur-loc-sprite-wrap {\n    transform: translateY(-2px) scale(1.06);\n  }\n\n  .aur-loc-pin:hover .aur-loc-sprite {\n    filter:\n      drop-shadow(0 0 8px rgba(255, 224, 134, 0.88))\n      drop-shadow(0 4px 6px rgba(18, 10, 4, 0.82));\n  }\n\n  .aur-loc-pin[data-selected=\"true\"] .aur-loc-sprite {\n    filter:\n      drop-shadow(0 0 10px rgba(255, 232, 152, 0.98))\n      drop-shadow(0 0 3px rgba(255, 247, 214, 0.9))\n      drop-shadow(0 4px 6px rgba(18, 10, 4, 0.85));\n  }\n\n  .aur-loc-label {\n    margin-top: -2px;\n    font-family: var(--aur-font-ui);\n    font-size: 12px;\n    font-weight: 700;\n    letter-spacing: 0.02em;\n    color: #fff6e0;\n    background: linear-gradient(180deg, rgba(26, 16, 9, 0.93) 0%, rgba(15, 9, 5, 0.95) 100%);\n    border: 1px solid rgba(218, 174, 98, 0.68);\n    border-radius: 3px;\n    padding: 2px 7px;\n    white-space: nowrap;\n    text-shadow: 0 1px 1px #000;\n    box-shadow: 0 2px 5px rgba(0, 0, 0, 0.62);\n    line-height: 1.3;\n  }\n\n  .aur-map-viewport.is-perf-map .aur-loc-label {\n    font-size: 11px;\n    padding: 1px 5px;\n    box-shadow: none;\n  }\n\n  .aur-loc-pin[data-kind=\"capital\"] .aur-loc-label {\n    border-color: rgba(245, 207, 126, 0.82);\n    color: #fff6dc;\n  }\n\n  .aur-loc-pin[data-selected=\"true\"] .aur-loc-label {\n    background: linear-gradient(180deg, rgba(92, 56, 20, 0.96) 0%, rgba(50, 29, 10, 0.98) 100%);\n    border-color: #fff2c6;\n    color: #fffaf0;\n  }\n\n  /* 东南雾海防剧透标 */\n  .aur-fog-pin {\n    z-index: 10;\n    display: inline-flex;\n    align-items: center;\n    gap: 5px;\n    padding: 4px 10px;\n    border-radius: 999px;\n    background: rgba(24, 34, 42, 0.78);\n    border: 1px dashed rgba(206, 226, 236, 0.62);\n    color: #dcebf2;\n    font-size: 12px;\n    letter-spacing: 0.06em;\n    white-space: nowrap;\n    box-shadow: 0 2px 10px rgba(0, 0, 0, 0.45);\n  }\n\n  .aur-fog-pin[data-selected=\"true\"] {\n    border-style: solid;\n    border-color: #fff2c6;\n    background: rgba(34, 48, 60, 0.92);\n  }\n\n  /* 实时实体标：玩家 / 角色头像 / 名下产业 */\n  .aur-live-layer[data-visible=\"false\"] {\n    display: none;\n  }\n\n  .aur-player-pin {\n    z-index: 22;\n    width: 34px;\n    height: 34px;\n    display: grid;\n    place-items: center;\n    transform: translate(-50%, -155%);\n  }\n\n  .aur-player-avatar svg,\n  .aur-npc-avatar svg {\n    shape-rendering: crispEdges;\n    image-rendering: pixelated;\n  }\n\n  .aur-player-pin::after {\n    content: \"\";\n    position: absolute;\n    left: 50%;\n    top: calc(100% + 1px);\n    transform: translateX(-50%);\n    width: 0;\n    height: 0;\n    border-left: 5px solid transparent;\n    border-right: 5px solid transparent;\n    border-top: 7px solid #fff2c6;\n    filter: drop-shadow(0 2px 3px rgba(0, 0, 0, 0.7));\n    pointer-events: none;\n  }\n\n  .aur-map-player-pulse {\n    position: absolute;\n    inset: -5px;\n    border-radius: 50%;\n    border: 2px solid #ffe08a;\n    animation: aurPlayerPulse 2.1s cubic-bezier(0.2, 0.6, 0.35, 1) infinite;\n    pointer-events: none;\n  }\n\n  .aur-player-avatar {\n    position: relative;\n    width: 32px;\n    height: 32px;\n    border-radius: 50%;\n    overflow: hidden;\n    border: 2.2px solid #fff2c6;\n    background: #142238;\n    box-shadow: 0 0 12px rgba(255, 215, 108, 0.75), 0 3px 8px rgba(0, 0, 0, 0.8);\n  }\n\n  .aur-player-tag {\n    position: absolute;\n    bottom: calc(100% + 3px);\n    left: 50%;\n    transform: translateX(-50%);\n    padding: 0 5px;\n    border-radius: 3px;\n    background: linear-gradient(180deg, #9d6822, #5f390e);\n    border: 1px solid #fff1c2;\n    color: #fffaf0;\n    font-size: 10px;\n    font-weight: 700;\n    white-space: nowrap;\n    box-shadow: 0 2px 5px rgba(0, 0, 0, 0.7);\n  }\n\n  .aur-npc-pin {\n    z-index: 18;\n    width: 26px;\n    height: 26px;\n    border-radius: 50%;\n    overflow: visible;\n    display: grid;\n    place-items: center;\n  }\n\n  .aur-npc-avatar {\n    width: 26px;\n    height: 26px;\n    border-radius: 50%;\n    overflow: hidden;\n    background: #1a120d;\n    border: 2px solid #c9a060;\n    box-shadow: 0 2px 7px rgba(0, 0, 0, 0.78);\n  }\n\n  .aur-npc-pin[data-stance=\"同行\"] .aur-npc-avatar { border-color: #ffd978; }\n  .aur-npc-pin[data-stance=\"友方\"] .aur-npc-avatar { border-color: #79d89c; }\n  .aur-npc-pin[data-stance=\"中立\"] .aur-npc-avatar { border-color: #d6b685; }\n  .aur-npc-pin[data-stance=\"敌对\"] .aur-npc-avatar { border-color: #ef6a6a; }\n  .aur-npc-pin[data-stance=\"离场\"] .aur-npc-avatar { border-color: #9cb4c9; }\n\n  .aur-npc-count {\n    position: absolute;\n    right: -6px;\n    bottom: -4px;\n    min-width: 15px;\n    height: 15px;\n    padding: 0 3px;\n    border-radius: 999px;\n    background: #24130a;\n    border: 1px solid #f2cb7a;\n    color: #fff2c6;\n    font-size: 9px;\n    font-weight: 700;\n    display: grid;\n    place-items: center;\n  }\n\n  .aur-biz-pin {\n    z-index: 16;\n    width: 22px;\n    height: 22px;\n    border-radius: 5px;\n    display: grid;\n    place-items: center;\n    background: linear-gradient(180deg, #5c3a14 0%, #2c1808 100%);\n    border: 1.5px solid #f3ca78;\n    color: #fff2c6;\n    box-shadow: 0 2px 7px rgba(0, 0, 0, 0.78);\n  }\n\n  .aur-biz-pin[data-finance=\"盈余\"] { border-color: #ffd978; color: #fff4cc; }\n  .aur-biz-pin[data-finance=\"持平\"] { border-color: #9dc6d8; color: #dff2fa; }\n  .aur-biz-pin[data-finance=\"吃紧\"] { border-color: #f0a456; color: #ffe0bd; }\n  .aur-biz-pin[data-finance=\"亏损\"] { border-color: #ec6d6d; color: #ffd4d4; }\n\n  /* 地图破图诊断兜底 */\n  .aur-map-error {\n    position: absolute;\n    inset: 16px;\n    z-index: 30;\n    display: none;\n    flex-direction: column;\n    align-items: center;\n    justify-content: center;\n    gap: 10px;\n    padding: 20px;\n    text-align: center;\n    background: rgba(20, 12, 8, 0.94);\n    border: 1px solid rgba(230, 120, 100, 0.55);\n    border-radius: 8px;\n    color: var(--aur-cream);\n  }\n\n  .aur-map-error[data-show=\"true\"] {\n    display: flex;\n  }\n\n  /* 舞台左下角图例 & 右下角缩放控件 */\n  .aur-map-legend {\n    position: absolute;\n    left: 12px;\n    bottom: 12px;\n    z-index: 26;\n    display: flex;\n    align-items: center;\n    gap: 10px;\n    padding: 5px 10px;\n    border-radius: 6px;\n    background: rgba(18, 11, 7, 0.86);\n    border: 1px solid rgba(193, 141, 67, 0.36);\n    font-size: 11px;\n    color: var(--aur-cream-soft);\n    pointer-events: none;\n  }\n\n  .aur-legend-item {\n    display: inline-flex;\n    align-items: center;\n    gap: 4px;\n  }\n\n  .aur-legend-dot {\n    width: 8px;\n    height: 8px;\n    border-radius: 50%;\n    display: inline-block;\n  }\n\n  .aur-map-controls {\n    position: absolute;\n    right: 12px;\n    bottom: 12px;\n    z-index: 26;\n    display: flex;\n    align-items: center;\n    gap: 4px;\n    padding: 4px;\n    border-radius: 8px;\n    background: rgba(18, 11, 7, 0.9);\n    border: 1px solid rgba(193, 141, 67, 0.45);\n    box-shadow: 0 4px 14px rgba(0, 0, 0, 0.55);\n  }\n\n  .aur-map-zoom-val {\n    min-width: 44px;\n    text-align: center;\n    font-size: 11px;\n    color: var(--aur-brass-hi);\n    font-variant-numeric: tabular-nums;\n  }\n\n  .aur-map-ctrl-btn {\n    appearance: none;\n    min-width: 32px;\n    height: 30px;\n    padding: 0 7px;\n    border-radius: 5px;\n    border: 1px solid rgba(193, 141, 67, 0.36);\n    background: rgba(45, 27, 15, 0.9);\n    color: var(--aur-cream);\n    font-size: 12px;\n    font-family: inherit;\n    cursor: pointer;\n    display: inline-flex;\n    align-items: center;\n    justify-content: center;\n    transition: border-color 0.14s, background 0.14s;\n  }\n\n  .aur-map-ctrl-btn:hover {\n    border-color: var(--aur-brass-bright);\n    background: #5b3719;\n    color: #fff;\n  }\n\n  /* 右侧双页签抽屉 */\n  .aur-map-drawer {\n    flex: 0 0 344px;\n    width: 344px;\n    min-width: 0;\n    display: flex;\n    flex-direction: column;\n    background: linear-gradient(180deg, #21130b 0%, #160c07 100%);\n    border-left: 1px solid rgba(193, 141, 67, 0.38);\n    overflow: hidden;\n    transition: width 0.2s ease, flex-basis 0.2s ease, transform 0.22s ease;\n  }\n\n  .aur-map-drawer[data-collapsed=\"true\"] {\n    flex-basis: 0;\n    width: 0;\n    border-left-width: 0;\n  }\n\n  .aur-drawer-head {\n    flex: 0 0 auto;\n    padding: 12px 14px 10px;\n    border-bottom: 1px solid rgba(193, 141, 67, 0.26);\n    background: rgba(34, 20, 11, 0.65);\n  }\n\n  .aur-drawer-crumb-row {\n    display: flex;\n    align-items: center;\n    justify-content: space-between;\n    gap: 8px;\n    margin-bottom: 4px;\n  }\n\n  .aur-drawer-crumb {\n    appearance: none;\n    border: none;\n    background: none;\n    padding: 0;\n    color: var(--aur-brass-hi);\n    font-size: 11px;\n    cursor: pointer;\n    font-family: inherit;\n  }\n\n  .aur-drawer-crumb:hover {\n    text-decoration: underline;\n  }\n\n  .aur-drawer-title-row {\n    display: flex;\n    align-items: center;\n    gap: 10px;\n  }\n\n  .aur-drawer-crest {\n    width: 46px;\n    height: 46px;\n    flex: 0 0 auto;\n    object-fit: contain;\n    filter: drop-shadow(0 2px 5px rgba(0, 0, 0, 0.72));\n  }\n\n  .aur-drawer-crest[hidden] {\n    display: none !important;\n  }\n\n  .aur-drawer-title-col {\n    min-width: 0;\n    flex: 1 1 auto;\n  }\n\n  .aur-drawer-title {\n    font-family: var(--aur-font);\n    font-size: 17px;\n    font-weight: 700;\n    color: var(--aur-brass-bright);\n    line-height: 1.3;\n    min-width: 0;\n    word-break: break-word;\n  }\n\n  .aur-drawer-sub {\n    margin-top: 3px;\n    font-size: 12px;\n    color: var(--aur-cream-dim);\n  }\n\n  .aur-map-tabs {\n    flex: 0 0 auto;\n    display: grid;\n    grid-template-columns: 1fr 1fr;\n    border-bottom: 1px solid rgba(193, 141, 67, 0.28);\n    background: rgba(16, 9, 6, 0.65);\n  }\n\n  .aur-map-tab {\n    appearance: none;\n    border: none;\n    border-bottom: 2px solid transparent;\n    background: none;\n    padding: 9px 10px;\n    color: var(--aur-cream-dim);\n    font-size: 13px;\n    font-weight: 600;\n    font-family: inherit;\n    cursor: pointer;\n    display: inline-flex;\n    align-items: center;\n    justify-content: center;\n    gap: 6px;\n    transition: color 0.14s, border-color 0.14s, background 0.14s;\n  }\n\n  .aur-map-tab:hover {\n    color: var(--aur-cream);\n  }\n\n  .aur-map-tab[aria-selected=\"true\"] {\n    color: var(--aur-brass-bright);\n    border-bottom-color: var(--aur-brass-hi);\n    background: rgba(193, 141, 67, 0.12);\n  }\n\n  .aur-tab-badge {\n    font-size: 10px;\n    padding: 1px 6px;\n    border-radius: 999px;\n    background: rgba(242, 203, 122, 0.2);\n    color: #ffe39c;\n  }\n\n  .aur-drawer-body {\n    flex: 1 1 auto;\n    min-height: 0;\n    overflow-y: auto;\n    padding: 12px 14px 16px;\n    display: flex;\n    flex-direction: column;\n    gap: 12px;\n    scrollbar-width: thin;\n    scrollbar-color: rgba(193, 141, 67, 0.45) transparent;\n  }\n\n  .aur-drawer-body[hidden] {\n    display: none !important;\n  }\n\n  .aur-drawer-tags {\n    display: flex;\n    flex-wrap: wrap;\n    gap: 6px;\n  }\n\n  .aur-drawer-tag {\n    font-size: 11px;\n    padding: 2px 8px;\n    border-radius: 4px;\n    background: rgba(193, 141, 67, 0.14);\n    border: 1px solid rgba(193, 141, 67, 0.34);\n    color: #f3dca8;\n  }\n\n  .aur-drawer-prose {\n    font-size: 13px;\n    line-height: 1.68;\n    color: var(--aur-cream);\n  }\n\n  .aur-drawer-meta-grid {\n    display: grid;\n    grid-template-columns: 1fr;\n    gap: 6px;\n    padding: 9px 10px;\n    border-radius: 6px;\n    background: rgba(12, 8, 5, 0.56);\n    border: 1px solid rgba(193, 141, 67, 0.24);\n    font-size: 12px;\n  }\n\n  .aur-drawer-meta-row {\n    display: flex;\n    justify-content: space-between;\n    gap: 8px;\n  }\n\n  .aur-drawer-meta-k {\n    color: var(--aur-cream-dim);\n    flex: 0 0 auto;\n  }\n\n  .aur-drawer-meta-v {\n    color: var(--aur-cream);\n    text-align: right;\n  }\n\n  .aur-drawer-sec-title {\n    font-size: 12px;\n    font-weight: 700;\n    color: var(--aur-brass-hi);\n    letter-spacing: 0.04em;\n    margin-bottom: 6px;\n  }\n\n  .aur-jump-list {\n    display: flex;\n    flex-direction: column;\n    gap: 6px;\n  }\n\n  .aur-map-jump-btn {\n    appearance: none;\n    width: 100%;\n    text-align: left;\n    padding: 8px 10px;\n    border-radius: 6px;\n    border: 1px solid rgba(193, 141, 67, 0.28);\n    background: rgba(34, 21, 13, 0.72);\n    color: var(--aur-cream);\n    font-family: inherit;\n    font-size: 12px;\n    cursor: pointer;\n    display: flex;\n    align-items: center;\n    justify-content: space-between;\n    gap: 8px;\n    transition: border-color 0.14s, background 0.14s;\n  }\n\n  .aur-map-jump-btn:hover {\n    border-color: var(--aur-brass-hi);\n    background: rgba(62, 37, 18, 0.86);\n  }\n\n  .aur-jump-name {\n    font-weight: 600;\n    color: #fbf0d8;\n  }\n\n  .aur-jump-meta {\n    font-size: 11px;\n    color: var(--aur-cream-dim);\n    display: flex;\n    align-items: center;\n    gap: 5px;\n    flex-shrink: 0;\n  }\n\n  /* 地区动态卡片 */\n  .aur-live-banner {\n    padding: 9px 11px;\n    border-radius: 6px;\n    background: linear-gradient(135deg, rgba(114, 73, 24, 0.34), rgba(24, 42, 68, 0.42));\n    border: 1px solid rgba(242, 203, 122, 0.56);\n    font-size: 12px;\n    color: #fff2cf;\n    display: flex;\n    align-items: center;\n    gap: 9px;\n  }\n\n  .aur-live-card {\n    padding: 9px 10px;\n    border-radius: 7px;\n    background: rgba(15, 10, 7, 0.68);\n    border: 1px solid rgba(193, 141, 67, 0.28);\n    display: flex;\n    flex-direction: column;\n    gap: 6px;\n  }\n\n  .aur-live-card-top {\n    display: flex;\n    align-items: center;\n    gap: 9px;\n    min-width: 0;\n  }\n\n  .aur-live-card-avatar {\n    width: 36px;\n    height: 36px;\n    border-radius: 6px;\n    overflow: hidden;\n    flex: 0 0 auto;\n    border: 1.5px solid rgba(231, 186, 102, 0.65);\n    background: #140e0a;\n  }\n\n  .aur-live-card-info {\n    flex: 1 1 auto;\n    min-width: 0;\n  }\n\n  .aur-live-card-name-row {\n    display: flex;\n    align-items: center;\n    gap: 6px;\n    flex-wrap: wrap;\n  }\n\n  .aur-live-card-name {\n    font-size: 13px;\n    font-weight: 700;\n    color: var(--aur-brass-bright);\n  }\n\n  .aur-live-pill {\n    font-size: 10px;\n    padding: 1px 6px;\n    border-radius: 999px;\n    border: 1px solid rgba(193, 141, 67, 0.4);\n    background: rgba(48, 29, 15, 0.85);\n    color: #f3dca8;\n  }\n\n  .aur-live-pill[data-tone=\"good\"] { border-color: rgba(121, 216, 156, 0.6); color: #9ceab8; background: rgba(20, 52, 34, 0.72); }\n  .aur-live-pill[data-tone=\"warn\"] { border-color: rgba(240, 164, 86, 0.65); color: #ffd4a3; background: rgba(66, 36, 12, 0.72); }\n  .aur-live-pill[data-tone=\"bad\"]  { border-color: rgba(239, 106, 106, 0.65); color: #ffc6c6; background: rgba(68, 20, 20, 0.72); }\n\n  .aur-live-card-desc {\n    font-size: 12px;\n    line-height: 1.55;\n    color: var(--aur-cream-soft);\n  }\n\n  .aur-live-card-note {\n    font-size: 11px;\n    line-height: 1.5;\n    color: var(--aur-cream-dim);\n    border-top: 1px dashed rgba(193, 141, 67, 0.22);\n    padding-top: 5px;\n  }\n\n  .aur-rumor-list {\n    margin: 0;\n    padding-left: 16px;\n    display: flex;\n    flex-direction: column;\n    gap: 6px;\n    font-size: 12px;\n    line-height: 1.55;\n    color: var(--aur-cream-soft);\n  }\n\n  .aur-news-head-row {\n    display: flex;\n    align-items: center;\n    justify-content: space-between;\n    gap: 8px;\n    flex-wrap: wrap;\n    margin-bottom: 6px;\n  }\n\n  .aur-news-filter-group {\n    display: inline-flex;\n    align-items: center;\n    gap: 4px;\n  }\n\n  .aur-news-filter-btn {\n    appearance: none;\n    border: 1px solid rgba(193, 141, 67, 0.36);\n    background: rgba(24, 15, 9, 0.72);\n    color: var(--aur-cream-dim);\n    border-radius: 999px;\n    padding: 2px 7px;\n    font-size: 10.5px;\n    line-height: 1.3;\n    cursor: pointer;\n    transition: background 0.14s ease, border-color 0.14s ease, color 0.14s ease;\n  }\n\n  .aur-news-filter-btn[aria-pressed=\"true\"] {\n    border-color: rgba(242, 203, 122, 0.78);\n    background: rgba(88, 56, 22, 0.85);\n    color: #fff2ce;\n    font-weight: 600;\n  }\n\n  .aur-news-list {\n    display: flex;\n    flex-direction: column;\n    gap: 8px;\n  }\n\n  .aur-news-card {\n    display: flex;\n    flex-direction: column;\n    gap: 5px;\n    padding: 8px 10px;\n    border-radius: 7px;\n    border: 1px solid rgba(193, 141, 67, 0.34);\n    background: linear-gradient(180deg, rgba(32, 21, 13, 0.86) 0%, rgba(19, 12, 8, 0.92) 100%);\n  }\n\n  .aur-news-card[data-kind=\"character\"] {\n    border-color: rgba(114, 198, 184, 0.42);\n    background: linear-gradient(180deg, rgba(19, 32, 30, 0.86) 0%, rgba(13, 21, 21, 0.92) 100%);\n  }\n\n  .aur-news-card[data-local=\"true\"] {\n    box-shadow: inset 2px 0 0 #f2cb7a;\n  }\n\n  .aur-news-meta-row {\n    display: flex;\n    align-items: center;\n    gap: 5px;\n    flex-wrap: wrap;\n  }\n\n  .aur-news-kind {\n    font-size: 10px;\n    font-weight: 700;\n    padding: 1px 6px;\n    border-radius: 999px;\n    border: 1px solid rgba(242, 203, 122, 0.55);\n    background: rgba(84, 52, 18, 0.78);\n    color: #ffe4a8;\n  }\n\n  .aur-news-card[data-kind=\"character\"] .aur-news-kind {\n    border-color: rgba(124, 216, 198, 0.58);\n    background: rgba(20, 62, 56, 0.78);\n    color: #b7f5e8;\n  }\n\n  .aur-news-local-tag {\n    font-size: 10px;\n    padding: 1px 5px;\n    border-radius: 999px;\n    border: 1px solid rgba(255, 224, 138, 0.52);\n    background: rgba(108, 72, 20, 0.65);\n    color: #fff0c2;\n  }\n\n  .aur-news-loc-btn {\n    margin-left: auto;\n    appearance: none;\n    border: 1px solid rgba(193, 141, 67, 0.42);\n    background: rgba(42, 26, 14, 0.72);\n    color: #f3dca8;\n    border-radius: 999px;\n    padding: 1px 7px;\n    font-size: 10.5px;\n    cursor: pointer;\n    transition: border-color 0.14s ease, background 0.14s ease, color 0.14s ease;\n  }\n\n  .aur-news-loc-btn:hover {\n    border-color: #ffe4a8;\n    background: rgba(94, 58, 24, 0.9);\n    color: #fff6dc;\n  }\n\n  .aur-news-body {\n    font-size: 12px;\n    line-height: 1.56;\n    color: var(--aur-cream-soft);\n  }\n\n  .aur-empty-box {\n    padding: 12px;\n    border-radius: 6px;\n    border: 1px dashed rgba(193, 141, 67, 0.3);\n    background: rgba(12, 8, 5, 0.42);\n    font-size: 12px;\n    color: var(--aur-cream-dim);\n    text-align: center;\n    line-height: 1.6;\n  }\n\n  /* 窄栏 & 手机端适配：抽屉切换为底部可展开面板，避免挤占地图交互面积 */\n  #aurFloatingOrbRoot[data-vp=\"narrow\"] .aur-map-overlay,\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-map-overlay {\n    padding: 6px;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"narrow\"] .aur-map-dialog,\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-map-dialog {\n    max-height: none;\n    border-radius: 8px;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"narrow\"] .aur-map-header,\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-map-header {\n    flex-wrap: wrap;\n    padding: 7px 10px;\n    gap: 6px;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-map-world-pill {\n    display: none;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"narrow\"] .aur-map-body,\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-map-body {\n    flex-direction: column;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"narrow\"] .aur-map-drawer,\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-map-drawer {\n    flex: 0 0 auto;\n    width: 100%;\n    height: 46%;\n    min-height: 210px;\n    border-left: none;\n    border-top: 1.5px solid rgba(214, 166, 86, 0.52);\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"narrow\"] .aur-map-drawer[data-collapsed=\"true\"],\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-map-drawer[data-collapsed=\"true\"] {\n    height: 0;\n    min-height: 0;\n    border-top-width: 0;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-map-legend {\n    display: none;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-map-controls {\n    right: 8px;\n    bottom: 8px;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-map-chip {\n    padding: 4px 7px;\n    font-size: 11px;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-map-overlay,\n  #aurFloatingOrbRoot[data-vp=\"narrow\"] .aur-map-overlay {\n    backdrop-filter: none;\n    background: radial-gradient(circle at 50% 45%, rgba(20, 13, 8, 0.94) 0%, rgba(7, 5, 4, 0.98) 100%);\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-region-pin {\n    font-size: 9.5px;\n    padding: 2px 5px 2px 3px;\n    gap: 3px;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-region-crest {\n    width: 15px;\n    height: 15px;\n    filter: none;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-loc-sprite-wrap {\n    width: 26px;\n    height: 26px;\n    transition: none;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-loc-pin[data-kind=\"capital\"] .aur-loc-sprite-wrap {\n    width: 32px;\n    height: 32px;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-loc-pin[data-loc-id=\"LOC-12a\"] .aur-loc-sprite-wrap {\n    width: 34px;\n    height: 34px;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-loc-sprite,\n  #aurFloatingOrbRoot[data-vp=\"narrow\"] .aur-loc-sprite {\n    filter: none;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-loc-pin[data-selected=\"true\"] .aur-loc-sprite,\n  #aurFloatingOrbRoot[data-vp=\"narrow\"] .aur-loc-pin[data-selected=\"true\"] .aur-loc-sprite {\n    filter: drop-shadow(0 0 6px rgba(255, 228, 140, 0.92));\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-loc-label {\n    font-size: 9.5px;\n    padding: 1px 4px;\n    margin-top: -2px;\n    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.65);\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-fog-pin {\n    font-size: 9.5px;\n    padding: 2px 5px;\n  }\n\n  #aurFloatingOrbRoot[data-reduced-motion=\"true\"] .aur-map-player-pulse,\n  #aurFloatingOrbRoot[data-reduced-motion=\"true\"] .aur-map-fog-drift {\n    animation: none !important;\n  }\n\n  /* =========================================================================\n     世界地图 v2 · 真实羊皮纸外框 + 国徽城标 + 高清地标 + 大陆纪事独立页\n     ========================================================================= */\n  .aur-map-overlay {\n    padding: 18px;\n    background: rgba(12, 7, 3, 0.78);\n    backdrop-filter: blur(4px);\n  }\n\n  .aur-map-dialog {\n    max-width: 1280px;\n    max-height: 820px;\n    border-radius: 0;\n    background: transparent;\n    border-style: solid;\n    border-color: transparent;\n    border-width: 28px 32px;\n    border-image-source: url('https://cdn.jsdelivr.net/gh/Suits486/aurelian-assets@main/assets/ui/opening-parchment.webp');\n    border-image-slice: 148 156 148 156 fill;\n    border-image-repeat: stretch;\n    box-shadow: none;\n    filter: drop-shadow(0 24px 48px rgba(8, 4, 1, 0.8));\n    overflow: visible;\n    color: #2c1909;\n    --map-ink: #2a1708;\n    --map-ink-mid: #53361a;\n    --map-ink-soft: #755534;\n    --map-rule: rgba(112, 72, 30, 0.36);\n    --map-rule-strong: rgba(102, 62, 22, 0.62);\n    --map-crimson: #8f2419;\n    --map-gold: #a97520;\n    --map-paper-hi: rgba(251, 243, 223, 0.88);\n    --map-paper-mid: rgba(236, 218, 181, 0.82);\n    --map-paper-lo: rgba(214, 189, 142, 0.72);\n  }\n\n  .aur-map-shell {\n    flex: 1 1 auto;\n    min-height: 0;\n    display: flex;\n    flex-direction: column;\n    overflow: hidden;\n    border-radius: 3px;\n    border: 1.5px solid var(--map-rule-strong);\n    box-shadow:\n      inset 0 0 0 1px rgba(255, 248, 230, 0.45),\n      0 2px 10px rgba(48, 26, 8, 0.18);\n    background: #d8c096;\n  }\n\n  .aur-map-dialog[data-realm=\"eden\"] .aur-map-shell {\n    background: #1c0c0f;\n    border-color: rgba(164, 48, 60, 0.7);\n  }\n\n  /* 顶部羊皮纸羊毫标题栏 */\n  .aur-map-header {\n    padding: 8px 14px;\n    gap: 12px;\n    background: linear-gradient(180deg, rgba(246, 233, 204, 0.94) 0%, rgba(226, 205, 164, 0.95) 100%);\n    border-bottom: 1.5px solid var(--map-rule-strong);\n    box-shadow: inset 0 -1px 0 rgba(255, 249, 234, 0.55);\n  }\n\n  .aur-map-dialog[data-realm=\"eden\"] .aur-map-header {\n    background: linear-gradient(180deg, rgba(48, 16, 20, 0.96) 0%, rgba(30, 10, 14, 0.98) 100%);\n    border-bottom-color: rgba(186, 54, 68, 0.6);\n    box-shadow: none;\n  }\n\n  .aur-map-emblem {\n    width: 34px;\n    height: 34px;\n    border-radius: 50%;\n    background: transparent;\n    border: none;\n    overflow: visible;\n  }\n\n  .aur-map-emblem img {\n    width: 34px;\n    height: 34px;\n    object-fit: contain;\n    display: block;\n    filter: drop-shadow(0 1px 2px rgba(40, 20, 6, 0.45));\n  }\n\n  .aur-map-heading-wrap {\n    display: flex;\n    flex-direction: column;\n    min-width: 0;\n    gap: 1px;\n  }\n\n  .aur-map-heading {\n    font-size: 16px;\n    font-weight: 800;\n    color: var(--map-ink);\n    letter-spacing: 0.08em;\n    line-height: 1.2;\n  }\n\n  .aur-map-dialog[data-realm=\"eden\"] .aur-map-heading {\n    color: #ffdce0;\n  }\n\n  .aur-map-world-pill {\n    font-size: 11px;\n    color: var(--map-ink-mid);\n    background: none;\n    border: none;\n    border-radius: 0;\n    padding: 0;\n    max-width: 320px;\n  }\n\n  .aur-map-dialog[data-realm=\"eden\"] .aur-map-world-pill {\n    color: #e4aeb4;\n  }\n\n  /* 顶部主视图切换（大陆版图 / 大陆纪事） */\n  .aur-map-page-switch {\n    display: inline-flex;\n    align-items: center;\n    padding: 2px;\n    border-radius: 6px;\n    background: rgba(122, 82, 38, 0.16);\n    border: 1px solid var(--map-rule);\n    gap: 2px;\n    flex-shrink: 0;\n  }\n\n  .aur-map-page-tab {\n    appearance: none;\n    border: 1px solid transparent;\n    background: transparent;\n    color: var(--map-ink-mid);\n    font-family: var(--aur-font);\n    font-size: 12.5px;\n    font-weight: 700;\n    letter-spacing: 0.04em;\n    padding: 4px 12px;\n    border-radius: 4px;\n    cursor: pointer;\n    display: inline-flex;\n    align-items: center;\n    gap: 6px;\n    white-space: nowrap;\n    transition: background 0.15s ease, color 0.15s ease, border-color 0.15s ease;\n  }\n\n  .aur-map-page-tab:hover {\n    color: var(--map-ink);\n    background: rgba(255, 248, 230, 0.48);\n  }\n\n  .aur-map-page-tab[aria-selected=\"true\"] {\n    background: linear-gradient(180deg, #fbf3df 0%, #ead6ae 100%);\n    color: var(--map-crimson);\n    border-color: rgba(143, 36, 25, 0.48);\n    box-shadow: 0 1px 3px rgba(48, 26, 8, 0.18);\n  }\n\n  .aur-page-tab-badge {\n    font-family: var(--aur-font-ui);\n    font-size: 10px;\n    font-weight: 800;\n    min-width: 17px;\n    height: 17px;\n    padding: 0 5px;\n    border-radius: 999px;\n    display: inline-grid;\n    place-items: center;\n    background: rgba(122, 82, 38, 0.22);\n    color: var(--map-ink);\n  }\n\n  .aur-page-tab-badge[hidden] {\n    display: none !important;\n  }\n\n  .aur-page-tab-badge[data-alert=\"true\"] {\n    background: #a4261a;\n    color: #fff6e6;\n    box-shadow: 0 0 0 2px rgba(212, 92, 64, 0.35);\n    animation: aurSealPulse 1.8s ease-in-out infinite;\n  }\n\n  @keyframes aurSealPulse {\n    0%, 100% { transform: scale(1); }\n    50% { transform: scale(1.1); }\n  }\n\n  .aur-map-dialog[data-page=\"chronicle\"] .aur-map-only-ctrl {\n    display: none !important;\n  }\n\n  .aur-map-chip {\n    border: 1px solid var(--map-rule-strong);\n    background: rgba(249, 240, 218, 0.72);\n    color: var(--map-ink-mid);\n    font-size: 12px;\n    font-weight: 600;\n    padding: 4px 9px;\n    border-radius: 4px;\n  }\n\n  .aur-map-chip:hover {\n    border-color: var(--map-ink);\n    color: var(--map-ink);\n    background: rgba(255, 250, 236, 0.92);\n  }\n\n  .aur-map-chip[aria-pressed=\"true\"] {\n    background: linear-gradient(180deg, #6e4520 0%, #4d2e13 100%);\n    border-color: #3d230c;\n    color: #fff7e4;\n  }\n\n  .aur-map-close {\n    width: 28px;\n    height: 28px;\n    border-radius: 5px;\n    border: 1px solid var(--map-rule-strong);\n    background: rgba(249, 240, 218, 0.8);\n    color: var(--map-ink);\n    font-size: 18px;\n  }\n\n  .aur-map-close:hover {\n    background: #8f2419;\n    border-color: #6a180f;\n    color: #fff6e6;\n  }\n\n  .aur-map-dialog[data-realm=\"eden\"] .aur-map-chip,\n  .aur-map-dialog[data-realm=\"eden\"] .aur-map-close,\n  .aur-map-dialog[data-realm=\"eden\"] .aur-map-page-tab {\n    background: rgba(42, 16, 20, 0.86);\n    border-color: rgba(186, 62, 74, 0.45);\n    color: #f3c6cb;\n  }\n\n  .aur-map-dialog[data-realm=\"eden\"] .aur-map-page-tab[aria-selected=\"true\"] {\n    background: rgba(142, 28, 40, 0.82);\n    color: #fff1f2;\n    border-color: #e87682;\n  }\n\n  .aur-map-body[hidden] {\n    display: none !important;\n  }\n\n  /* 地图画布：与 world-map.webp 边缘色 (#ccb48c) 无缝衔接的羊皮纸底 + 柔光暗角 */\n  .aur-map-viewport {\n    background: radial-gradient(ellipse at 50% 48%, #e2cca4 0%, #cfb68c 68%, #b99b6d 100%);\n  }\n\n  .aur-map-viewport::after {\n    content: '';\n    position: absolute;\n    inset: 0;\n    pointer-events: none;\n    z-index: 13;\n    box-shadow:\n      inset 0 0 38px rgba(72, 44, 16, 0.34),\n      inset 0 0 6px rgba(48, 28, 8, 0.38);\n  }\n\n  .aur-map-dialog[data-realm=\"eden\"] .aur-map-viewport {\n    background: radial-gradient(ellipse at 50% 48%, #261015 0%, #14080b 75%, #0a0305 100%);\n  }\n\n  /* 商路在羊皮纸上更清晰锐利 */\n  .aur-map-route-land {\n    stroke: rgba(98, 52, 18, 0.68);\n    stroke-width: 2.1;\n  }\n  .aur-map-route-sea {\n    stroke: rgba(34, 96, 128, 0.72);\n    stroke-width: 2;\n  }\n  .aur-map-route-hazard {\n    stroke: rgba(154, 34, 28, 0.74);\n    stroke-width: 2.1;\n  }\n\n  /* 第一级：10 大区国徽/城标（立式盾徽 + 羊皮纸名牌，放大后完全隐藏） */\n  .aur-region-pin {\n    z-index: 9;\n    display: inline-flex;\n    flex-direction: column;\n    align-items: center;\n    gap: 2px;\n    padding: 0;\n    border: none;\n    border-radius: 0;\n    background: none;\n    box-shadow: none;\n    color: var(--map-ink);\n    text-shadow: none;\n  }\n\n  .aur-region-crest-wrap {\n    position: relative;\n    width: 52px;\n    height: 52px;\n    display: grid;\n    place-items: center;\n    transition: transform 0.16s ease, filter 0.16s ease;\n  }\n\n  .aur-region-crest {\n    width: 52px;\n    height: 52px;\n    object-fit: contain;\n    display: block;\n    filter: drop-shadow(0 3px 4px rgba(24, 12, 3, 0.56));\n    pointer-events: none;\n  }\n\n  .aur-region-label-row {\n    display: inline-flex;\n    align-items: center;\n    gap: 4px;\n    padding: 1.5px 9px;\n    border-radius: 3px;\n    background: linear-gradient(180deg, rgba(251, 242, 218, 0.96) 0%, rgba(229, 208, 166, 0.96) 100%);\n    border: 1.5px solid #6b451e;\n    box-shadow: 0 2px 5px rgba(24, 12, 3, 0.42), inset 0 1px 0 rgba(255, 252, 242, 0.72);\n    color: #281506;\n    font-family: var(--aur-font);\n    font-size: 12px;\n    font-weight: 800;\n    letter-spacing: 0.05em;\n    white-space: nowrap;\n    line-height: 1.3;\n  }\n\n  .aur-region-pin:hover .aur-region-crest-wrap {\n    transform: translateY(-2px) scale(1.08);\n  }\n\n  .aur-region-pin:hover .aur-region-crest {\n    filter: drop-shadow(0 0 8px rgba(212, 152, 42, 0.85)) drop-shadow(0 4px 6px rgba(24, 12, 3, 0.65));\n  }\n\n  .aur-region-pin[data-selected=\"true\"] {\n    background: none;\n    box-shadow: none;\n    z-index: 18;\n  }\n\n  .aur-region-pin[data-selected=\"true\"] .aur-region-crest-wrap {\n    transform: scale(1.12);\n  }\n\n  .aur-region-pin[data-selected=\"true\"] .aur-region-crest {\n    filter: drop-shadow(0 0 10px rgba(228, 166, 48, 0.95)) drop-shadow(0 3px 6px rgba(28, 12, 3, 0.72));\n  }\n\n  .aur-region-pin[data-selected=\"true\"] .aur-region-label-row {\n    background: linear-gradient(180deg, #8f2419 0%, #68170f 100%);\n    border-color: #f3d285;\n    color: #fff6e0;\n    box-shadow: 0 0 0 2px rgba(212, 152, 42, 0.45), 0 3px 8px rgba(24, 10, 3, 0.6);\n  }\n\n  .aur-region-pin[data-dimmed=\"true\"],\n  .aur-region-pin[data-hidden=\"true\"] {\n    display: none !important;\n    opacity: 0;\n    pointer-events: none;\n  }\n\n  .aur-region-badge {\n    font-family: var(--aur-font-ui);\n    font-size: 9.5px;\n    font-weight: 800;\n    padding: 0 5px;\n    border-radius: 999px;\n    background: #8f2419;\n    color: #fff6e2;\n    border: 1px solid rgba(255, 224, 160, 0.7);\n    line-height: 1.5;\n  }\n\n  .aur-region-pin[data-selected=\"true\"] .aur-region-badge {\n    background: #f2cb72;\n    color: #2b1506;\n    border-color: #fff6dc;\n  }\n\n  /* 第二级：37 处高清手绘建筑地标（去叠层糊边，单层锐利投影） */\n  .aur-loc-pin {\n    transform: none;\n  }\n\n  .aur-loc-sprite-wrap {\n    width: 48px;\n    height: 48px;\n  }\n\n  .aur-loc-pin[data-kind=\"capital\"] .aur-loc-sprite-wrap {\n    width: 60px;\n    height: 60px;\n  }\n\n  .aur-loc-pin[data-loc-id=\"LOC-12a\"] .aur-loc-sprite-wrap {\n    width: 66px;\n    height: 66px;\n  }\n\n  .aur-loc-sprite {\n    filter: drop-shadow(0 2px 2px rgba(22, 12, 4, 0.62));\n    image-rendering: -webkit-optimize-contrast;\n  }\n\n  .aur-loc-pin:hover .aur-loc-sprite {\n    filter: drop-shadow(0 0 6px rgba(232, 174, 56, 0.9)) drop-shadow(0 2px 3px rgba(22, 12, 4, 0.72));\n  }\n\n  .aur-loc-pin[data-selected=\"true\"] .aur-loc-sprite {\n    filter: drop-shadow(0 0 8px rgba(212, 140, 28, 0.98)) drop-shadow(0 2px 4px rgba(22, 12, 4, 0.78));\n  }\n\n  .aur-loc-label {\n    margin-top: 0;\n    font-family: var(--aur-font);\n    font-size: 11.5px;\n    font-weight: 800;\n    letter-spacing: 0.03em;\n    color: #271506;\n    background: rgba(251, 243, 224, 0.95);\n    border: 1px solid rgba(108, 68, 28, 0.8);\n    border-radius: 3px;\n    padding: 1px 6px;\n    text-shadow: none;\n    box-shadow: 0 1px 4px rgba(26, 14, 4, 0.36);\n  }\n\n  .aur-loc-pin[data-kind=\"capital\"] .aur-loc-label {\n    border-color: #9c4a1a;\n    background: linear-gradient(180deg, #fff8e8 0%, #f1dfb7 100%);\n    color: #3a1608;\n  }\n\n  .aur-loc-pin[data-selected=\"true\"] .aur-loc-label {\n    background: linear-gradient(180deg, #8f2419 0%, #68170f 100%);\n    border-color: #f3d285;\n    color: #fff8e6;\n  }\n\n  .aur-fog-pin {\n    background: rgba(235, 242, 245, 0.88);\n    border: 1px dashed rgba(76, 106, 122, 0.75);\n    color: #2c4654;\n    font-weight: 700;\n    box-shadow: 0 2px 5px rgba(20, 32, 38, 0.25);\n  }\n\n  /* 地图左下角图例与右下角缩放控件（羊皮纸风） */\n  .aur-map-legend {\n    background: rgba(249, 239, 215, 0.9);\n    border: 1px solid var(--map-rule-strong);\n    color: var(--map-ink-mid);\n    font-weight: 600;\n    box-shadow: 0 2px 8px rgba(32, 18, 6, 0.22);\n  }\n\n  .aur-map-controls {\n    background: rgba(249, 239, 215, 0.92);\n    border: 1px solid var(--map-rule-strong);\n    box-shadow: 0 3px 10px rgba(32, 18, 6, 0.28);\n  }\n\n  .aur-map-zoom-val {\n    color: var(--map-ink);\n    font-weight: 700;\n  }\n\n  .aur-map-ctrl-btn {\n    border: 1px solid var(--map-rule);\n    background: rgba(255, 250, 238, 0.85);\n    color: var(--map-ink);\n    font-weight: 700;\n  }\n\n  .aur-map-ctrl-btn:hover {\n    border-color: var(--map-ink);\n    background: #6e4520;\n    color: #fff7e4;\n  }\n\n  /* 右侧抽屉：纯「风貌志」（不含地区动态，温润手抄羊皮纸） */\n  .aur-map-drawer {\n    flex: 0 0 318px;\n    width: 318px;\n    background: linear-gradient(180deg, #f3e5c7 0%, #e5d1a7 100%);\n    border-left: 1.5px solid var(--map-rule-strong);\n    box-shadow: inset 1px 0 0 rgba(255, 249, 234, 0.55);\n    color: var(--map-ink);\n  }\n\n  .aur-drawer-head {\n    padding: 12px 14px 10px;\n    border-bottom: 1px solid var(--map-rule);\n    background: rgba(255, 248, 232, 0.45);\n  }\n\n  .aur-drawer-crumb {\n    color: var(--map-crimson);\n    font-weight: 700;\n  }\n\n  .aur-drawer-crest {\n    width: 54px;\n    height: 54px;\n    filter: drop-shadow(0 2px 4px rgba(32, 16, 4, 0.45));\n  }\n\n  .aur-drawer-title {\n    color: var(--map-ink);\n    font-size: 18px;\n    font-weight: 800;\n  }\n\n  .aur-drawer-sub {\n    color: var(--map-ink-soft);\n    font-weight: 600;\n  }\n\n  .aur-drawer-body {\n    scrollbar-color: rgba(122, 82, 38, 0.45) transparent;\n  }\n\n  .aur-drawer-tag {\n    background: rgba(138, 92, 40, 0.12);\n    border: 1px solid rgba(122, 78, 30, 0.36);\n    color: var(--map-ink-mid);\n    font-weight: 600;\n  }\n\n  .aur-drawer-prose {\n    color: var(--map-ink);\n    font-size: 13px;\n    line-height: 1.72;\n  }\n\n  .aur-drawer-meta-grid {\n    background: rgba(255, 250, 238, 0.55);\n    border: 1px solid var(--map-rule);\n  }\n\n  .aur-drawer-meta-k {\n    color: var(--map-ink-soft);\n    font-weight: 600;\n  }\n\n  .aur-drawer-meta-v {\n    color: var(--map-ink);\n    font-weight: 600;\n  }\n\n  .aur-drawer-sec-title {\n    color: var(--map-crimson);\n    font-family: var(--aur-font);\n    font-size: 13px;\n    font-weight: 800;\n    border-bottom: 1px dashed var(--map-rule);\n    padding-bottom: 4px;\n  }\n\n  .aur-map-jump-btn {\n    border: 1px solid var(--map-rule);\n    background: rgba(255, 250, 238, 0.62);\n    color: var(--map-ink);\n  }\n\n  .aur-map-jump-btn:hover {\n    border-color: var(--map-crimson);\n    background: rgba(255, 252, 244, 0.96);\n  }\n\n  .aur-jump-name {\n    color: var(--map-ink);\n    font-weight: 700;\n    display: inline-flex;\n    align-items: center;\n    gap: 6px;\n  }\n\n  .aur-jump-ico {\n    width: 18px;\n    height: 18px;\n    object-fit: contain;\n    flex: 0 0 auto;\n  }\n\n  .aur-jump-meta {\n    color: var(--map-ink-soft);\n  }\n\n  .aur-live-banner {\n    background: linear-gradient(135deg, rgba(169, 117, 32, 0.2), rgba(143, 36, 25, 0.12));\n    border: 1px solid rgba(143, 36, 25, 0.42);\n    color: var(--map-ink);\n  }\n\n  .aur-live-card {\n    background: rgba(255, 250, 238, 0.72);\n    border: 1px solid var(--map-rule);\n  }\n\n  .aur-live-card-avatar {\n    border-color: var(--map-rule-strong);\n    background: #d8c298;\n  }\n\n  .aur-live-card-name {\n    color: var(--map-ink);\n  }\n\n  .aur-live-pill {\n    border-color: var(--map-rule);\n    background: rgba(138, 92, 40, 0.14);\n    color: var(--map-ink-mid);\n    font-weight: 600;\n  }\n\n  .aur-live-pill[data-tone=\"good\"] { border-color: rgba(42, 128, 78, 0.5); color: #1d643b; background: rgba(46, 148, 88, 0.14); }\n  .aur-live-pill[data-tone=\"warn\"] { border-color: rgba(186, 108, 22, 0.55); color: #8c4d08; background: rgba(212, 132, 34, 0.16); }\n  .aur-live-pill[data-tone=\"bad\"]  { border-color: rgba(168, 42, 34, 0.55); color: #8f1d16; background: rgba(192, 52, 42, 0.14); }\n\n  .aur-live-card-desc {\n    color: var(--map-ink-mid);\n  }\n\n  .aur-live-card-note {\n    color: var(--map-ink-soft);\n    border-top-color: var(--map-rule);\n  }\n\n  .aur-drawer-chronicle-cta {\n    appearance: none;\n    width: 100%;\n    padding: 8px 10px;\n    border-radius: 5px;\n    border: 1px dashed rgba(143, 36, 25, 0.55);\n    background: rgba(143, 36, 25, 0.08);\n    color: var(--map-crimson);\n    font-family: var(--aur-font);\n    font-size: 12px;\n    font-weight: 800;\n    cursor: pointer;\n    transition: background 0.14s ease, border-color 0.14s ease;\n  }\n\n  .aur-drawer-chronicle-cta:hover {\n    background: rgba(143, 36, 25, 0.16);\n    border-style: solid;\n  }\n\n  /* =========================================================================\n     独立页面：大陆纪事（世界动态变化 + 5次计数仪 + 十域动态档案）\n     ========================================================================= */\n  .aur-map-chronicle {\n    flex: 1 1 auto;\n    min-height: 0;\n    overflow-y: auto;\n    padding: 20px 26px 32px;\n    background:\n      radial-gradient(ellipse at 50% 0%, rgba(255, 249, 232, 0.62) 0%, rgba(235, 217, 178, 0.92) 55%, rgba(218, 195, 148, 0.98) 100%);\n    color: var(--map-ink);\n    display: flex;\n    flex-direction: column;\n    gap: 18px;\n    scrollbar-width: thin;\n    scrollbar-color: rgba(122, 82, 38, 0.45) transparent;\n  }\n\n  .aur-map-chronicle[hidden] {\n    display: none !important;\n  }\n\n  .aur-chr-wrap {\n    width: 100%;\n    max-width: 1080px;\n    margin: 0 auto;\n    display: flex;\n    flex-direction: column;\n    gap: 18px;\n  }\n\n  /* 顶部：世界动态变化主卡 */\n  .aur-chr-hero {\n    position: relative;\n    padding: 18px 22px;\n    border-radius: 6px;\n    background: linear-gradient(180deg, rgba(252, 246, 230, 0.92) 0%, rgba(241, 227, 196, 0.94) 100%);\n    border: 1.5px solid var(--map-rule-strong);\n    box-shadow:\n      inset 0 0 0 1px rgba(255, 252, 244, 0.7),\n      0 4px 16px rgba(48, 26, 8, 0.12);\n    display: flex;\n    flex-direction: column;\n    gap: 14px;\n    overflow: hidden;\n  }\n\n  .aur-chr-hero::before {\n    content: '';\n    position: absolute;\n    top: 0;\n    left: 0;\n    right: 0;\n    height: 3px;\n    background: linear-gradient(90deg, transparent, #8f2419 18%, #c79332 50%, #8f2419 82%, transparent);\n  }\n\n  .aur-chr-hero[data-ready=\"true\"] {\n    border-color: rgba(164, 38, 26, 0.82);\n    box-shadow:\n      inset 0 0 0 1px rgba(255, 240, 210, 0.8),\n      0 0 22px rgba(176, 48, 32, 0.22);\n  }\n\n  .aur-chr-hero-top {\n    display: flex;\n    align-items: center;\n    justify-content: space-between;\n    gap: 16px;\n    flex-wrap: wrap;\n  }\n\n  .aur-chr-hero-title-group {\n    display: flex;\n    align-items: center;\n    gap: 12px;\n  }\n\n  .aur-chr-seal {\n    width: 44px;\n    height: 44px;\n    object-fit: contain;\n    flex: 0 0 auto;\n    filter: drop-shadow(0 2px 4px rgba(64, 16, 8, 0.42));\n  }\n\n  .aur-chr-hero-title {\n    margin: 0;\n    font-family: var(--aur-font);\n    font-size: 20px;\n    font-weight: 900;\n    color: var(--map-crimson);\n    letter-spacing: 0.08em;\n  }\n\n  .aur-chr-hero-sub {\n    font-size: 12px;\n    color: var(--map-ink-soft);\n    margin-top: 2px;\n  }\n\n  /* 5 次地区变化积蓄仪 */\n  .aur-chr-gauge {\n    display: flex;\n    flex-direction: column;\n    align-items: flex-end;\n    gap: 5px;\n    padding: 8px 14px;\n    border-radius: 6px;\n    background: rgba(138, 92, 40, 0.09);\n    border: 1px solid var(--map-rule);\n  }\n\n  .aur-chr-hero[data-ready=\"true\"] .aur-chr-gauge {\n    background: rgba(164, 38, 26, 0.12);\n    border-color: rgba(164, 38, 26, 0.55);\n  }\n\n  .aur-chr-gauge-head {\n    display: flex;\n    align-items: center;\n    gap: 8px;\n    font-size: 12px;\n    font-weight: 800;\n    color: var(--map-ink);\n  }\n\n  .aur-chr-gauge-num {\n    font-family: var(--aur-font-ui);\n    color: var(--map-crimson);\n    font-size: 14px;\n  }\n\n  .aur-chr-pips {\n    display: flex;\n    align-items: center;\n    gap: 8px;\n  }\n\n  .aur-chr-pip {\n    width: 18px;\n    height: 18px;\n    border-radius: 50%;\n    border: 1.5px solid rgba(112, 72, 30, 0.52);\n    background: rgba(255, 250, 238, 0.65);\n    display: grid;\n    place-items: center;\n    font-size: 10px;\n    color: transparent;\n    transition: transform 0.18s ease, background 0.18s ease;\n  }\n\n  .aur-chr-pip[data-filled=\"true\"] {\n    background: radial-gradient(circle at 35% 32%, #d8513c, #861b12 78%);\n    border-color: #f0c975;\n    color: #fff6dc;\n    box-shadow: 0 1px 4px rgba(108, 22, 14, 0.5);\n  }\n\n  .aur-chr-ready-pill {\n    font-size: 11px;\n    font-weight: 800;\n    padding: 1px 8px;\n    border-radius: 999px;\n    background: #9c2015;\n    color: #fff6e0;\n    letter-spacing: 0.03em;\n  }\n\n  /* 世界变局条列表 */\n  .aur-chr-upheaval-list {\n    display: flex;\n    flex-direction: column;\n    gap: 8px;\n  }\n\n  .aur-chr-upheaval {\n    display: flex;\n    align-items: flex-start;\n    gap: 12px;\n    padding: 11px 14px;\n    border-radius: 5px;\n    background: rgba(255, 252, 244, 0.78);\n    border: 1px solid var(--map-rule);\n    border-left: 4px solid var(--map-gold);\n  }\n\n  .aur-chr-upheaval[data-latest=\"true\"] {\n    background: linear-gradient(90deg, rgba(164, 38, 26, 0.1), rgba(255, 252, 244, 0.92) 32%);\n    border-left-color: var(--map-crimson);\n    border-color: rgba(143, 36, 25, 0.42);\n    border-left-width: 4px;\n  }\n\n  .aur-chr-up-tag {\n    flex: 0 0 auto;\n    font-size: 11px;\n    font-weight: 800;\n    padding: 2px 8px;\n    border-radius: 3px;\n    background: rgba(143, 36, 25, 0.12);\n    color: var(--map-crimson);\n    border: 1px solid rgba(143, 36, 25, 0.32);\n    margin-top: 1px;\n    white-space: nowrap;\n  }\n\n  .aur-chr-up-body {\n    font-size: 13.5px;\n    line-height: 1.65;\n    color: var(--map-ink);\n    font-weight: 600;\n  }\n\n  .aur-chr-divider {\n    display: flex;\n    align-items: center;\n    justify-content: center;\n    margin: -2px 0;\n    opacity: 0.78;\n  }\n\n  .aur-chr-divider img {\n    height: 28px;\n    width: auto;\n    max-width: 320px;\n    object-fit: contain;\n    pointer-events: none;\n  }\n\n  /* 区域动态板块 */\n  .aur-chr-sec-head {\n    display: flex;\n    align-items: center;\n    justify-content: space-between;\n    gap: 12px;\n    flex-wrap: wrap;\n  }\n\n  .aur-chr-sec-title {\n    font-family: var(--aur-font);\n    font-size: 17px;\n    font-weight: 900;\n    color: var(--map-ink);\n    letter-spacing: 0.06em;\n    display: inline-flex;\n    align-items: center;\n    gap: 8px;\n  }\n\n  .aur-chr-type-tabs {\n    display: inline-flex;\n    gap: 4px;\n    padding: 2px;\n    border-radius: 6px;\n    background: rgba(122, 82, 38, 0.14);\n    border: 1px solid var(--map-rule);\n  }\n\n  .aur-chr-type-btn {\n    appearance: none;\n    border: 1px solid transparent;\n    background: transparent;\n    color: var(--map-ink-mid);\n    font-family: inherit;\n    font-size: 12px;\n    font-weight: 700;\n    padding: 4px 11px;\n    border-radius: 4px;\n    cursor: pointer;\n  }\n\n  .aur-chr-type-btn[aria-pressed=\"true\"] {\n    background: #fbf3df;\n    color: var(--map-crimson);\n    border-color: rgba(143, 36, 25, 0.42);\n  }\n\n  /* 十域国徽筛选条 */\n  .aur-chr-region-strip {\n    display: flex;\n    align-items: center;\n    gap: 6px;\n    overflow-x: auto;\n    padding: 4px 2px 6px;\n    scrollbar-width: thin;\n  }\n\n  .aur-chr-reg-chip {\n    appearance: none;\n    flex: 0 0 auto;\n    display: inline-flex;\n    align-items: center;\n    gap: 5px;\n    padding: 4px 10px 4px 6px;\n    border-radius: 999px;\n    border: 1px solid var(--map-rule);\n    background: rgba(252, 245, 228, 0.78);\n    color: var(--map-ink-mid);\n    font-family: inherit;\n    font-size: 12px;\n    font-weight: 700;\n    cursor: pointer;\n    transition: border-color 0.14s, background 0.14s, transform 0.14s;\n  }\n\n  .aur-chr-reg-chip:hover {\n    border-color: var(--map-ink);\n    background: #fffaf0;\n  }\n\n  .aur-chr-reg-chip[aria-pressed=\"true\"] {\n    background: linear-gradient(180deg, #6e4520 0%, #4d2e13 100%);\n    border-color: #3d230c;\n    color: #fff7e4;\n  }\n\n  .aur-chr-reg-chip img {\n    width: 20px;\n    height: 20px;\n    object-fit: contain;\n    display: block;\n  }\n\n  .aur-chr-reg-cnt {\n    font-size: 10px;\n    padding: 0 5px;\n    border-radius: 999px;\n    background: rgba(143, 36, 25, 0.16);\n    color: var(--map-crimson);\n  }\n\n  .aur-chr-reg-chip[aria-pressed=\"true\"] .aur-chr-reg-cnt {\n    background: rgba(255, 228, 168, 0.28);\n    color: #fff1cc;\n  }\n\n  /* 动态卡片双列排版 */\n  .aur-chr-feed-grid {\n    display: grid;\n    grid-template-columns: repeat(2, minmax(0, 1fr));\n    gap: 12px;\n  }\n\n  .aur-chr-card {\n    position: relative;\n    display: flex;\n    flex-direction: column;\n    gap: 8px;\n    padding: 13px 15px;\n    border-radius: 6px;\n    background: linear-gradient(180deg, rgba(252, 246, 232, 0.9) 0%, rgba(242, 229, 199, 0.9) 100%);\n    border: 1px solid var(--map-rule-strong);\n    border-left: 3.5px solid var(--card-accent, #a97520);\n    box-shadow: 0 2px 8px rgba(48, 26, 8, 0.08);\n  }\n\n  .aur-chr-card-top {\n    display: flex;\n    align-items: center;\n    gap: 8px;\n    flex-wrap: wrap;\n  }\n\n  .aur-chr-card-crest {\n    width: 28px;\n    height: 28px;\n    object-fit: contain;\n    flex: 0 0 auto;\n    filter: drop-shadow(0 1px 2px rgba(32, 16, 4, 0.35));\n  }\n\n  .aur-chr-card-kind {\n    font-size: 10.5px;\n    font-weight: 800;\n    padding: 1px 7px;\n    border-radius: 3px;\n    background: rgba(169, 117, 32, 0.16);\n    border: 1px solid rgba(169, 117, 32, 0.45);\n    color: #6b450b;\n  }\n\n  .aur-chr-card[data-kind=\"character\"] .aur-chr-card-kind {\n    background: rgba(34, 108, 100, 0.14);\n    border-color: rgba(34, 108, 100, 0.45);\n    color: #16554e;\n  }\n\n  .aur-chr-card-region {\n    font-size: 11.5px;\n    font-weight: 700;\n    color: var(--map-ink-soft);\n  }\n\n  .aur-chr-jump-btn {\n    margin-left: auto;\n    appearance: none;\n    border: 1px solid var(--map-rule-strong);\n    background: rgba(255, 251, 242, 0.85);\n    color: var(--map-ink-mid);\n    font-family: inherit;\n    font-size: 11px;\n    font-weight: 700;\n    padding: 2px 9px;\n    border-radius: 999px;\n    cursor: pointer;\n    transition: background 0.14s, color 0.14s, border-color 0.14s;\n  }\n\n  .aur-chr-jump-btn:hover {\n    background: var(--map-crimson);\n    border-color: var(--map-crimson);\n    color: #fff6e6;\n  }\n\n  .aur-chr-card-body {\n    font-size: 13px;\n    line-height: 1.66;\n    color: var(--map-ink);\n  }\n\n  /* 十域现状一览总表 */\n  .aur-chr-atlas-grid {\n    display: grid;\n    grid-template-columns: repeat(5, minmax(0, 1fr));\n    gap: 10px;\n  }\n\n  .aur-chr-realm-card {\n    appearance: none;\n    text-align: left;\n    display: flex;\n    flex-direction: column;\n    gap: 6px;\n    padding: 10px 11px;\n    border-radius: 6px;\n    background: rgba(252, 246, 232, 0.8);\n    border: 1px solid var(--map-rule);\n    border-top: 3px solid var(--card-accent, #a97520);\n    cursor: pointer;\n    font-family: inherit;\n    color: var(--map-ink);\n    transition: transform 0.14s ease, border-color 0.14s ease, box-shadow 0.14s ease;\n  }\n\n  .aur-chr-realm-card:hover {\n    transform: translateY(-2px);\n    border-color: var(--map-ink-mid);\n    box-shadow: 0 4px 12px rgba(48, 26, 8, 0.14);\n    background: #fffaf0;\n  }\n\n  .aur-chr-realm-head {\n    display: flex;\n    align-items: center;\n    gap: 7px;\n  }\n\n  .aur-chr-realm-head img {\n    width: 32px;\n    height: 32px;\n    object-fit: contain;\n    flex: 0 0 auto;\n  }\n\n  .aur-chr-realm-name {\n    font-family: var(--aur-font);\n    font-size: 13px;\n    font-weight: 800;\n    color: var(--map-ink);\n    line-height: 1.25;\n  }\n\n  .aur-chr-realm-stats {\n    display: flex;\n    flex-wrap: wrap;\n    gap: 4px;\n    font-size: 10.5px;\n    color: var(--map-ink-soft);\n    font-weight: 600;\n  }\n\n  .aur-chr-realm-snippet {\n    font-size: 11px;\n    line-height: 1.48;\n    color: var(--map-ink-mid);\n    display: -webkit-box;\n    -webkit-line-clamp: 2;\n    -webkit-box-orient: vertical;\n    overflow: hidden;\n  }\n\n  .aur-chr-empty {\n    padding: 18px;\n    border-radius: 6px;\n    border: 1px dashed var(--map-rule-strong);\n    background: rgba(255, 250, 238, 0.5);\n    text-align: center;\n    font-size: 13px;\n    color: var(--map-ink-soft);\n  }\n\n  /* 窄屏与手机端适配 */\n  #aurFloatingOrbRoot[data-vp=\"narrow\"] .aur-map-overlay,\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-map-overlay {\n    padding: 6px;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"narrow\"] .aur-map-dialog,\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-map-dialog {\n    border-width: 14px 12px;\n    max-height: none;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-region-crest-wrap,\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-region-crest {\n    width: 34px;\n    height: 34px;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-region-label-row {\n    font-size: 10px;\n    padding: 1px 5px;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-loc-sprite-wrap {\n    width: 34px;\n    height: 34px;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-loc-pin[data-kind=\"capital\"] .aur-loc-sprite-wrap {\n    width: 42px;\n    height: 42px;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-loc-pin[data-loc-id=\"LOC-12a\"] .aur-loc-sprite-wrap {\n    width: 46px;\n    height: 46px;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"narrow\"] .aur-chr-atlas-grid {\n    grid-template-columns: repeat(2, minmax(0, 1fr));\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-map-chronicle {\n    padding: 12px;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-chr-feed-grid,\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-chr-atlas-grid {\n    grid-template-columns: 1fr;\n  }\n\n  @media (max-width: 960px) {\n    .aur-chr-atlas-grid {\n      grid-template-columns: repeat(2, minmax(0, 1fr));\n    }\n  }\n\n  @media (max-width: 680px) {\n    .aur-map-dialog {\n      border-width: 14px 12px;\n    }\n    .aur-chr-feed-grid,\n    .aur-chr-atlas-grid {\n      grid-template-columns: 1fr;\n    }\n    .aur-map-chronicle {\n      padding: 12px;\n    }\n  }\n\n  /* =========================================================================\n     奥瑞利安异闻录 · 实体摊开羊皮纸古书 UI（人物录 + 奇异魔物志，挂载 codex.open）\n     ========================================================================= */\n  .aur-codex-overlay {\n    position: absolute;\n    inset: 0;\n    z-index: 785;\n    display: flex;\n    align-items: center;\n    justify-content: center;\n    padding: 36px 18px 14px;\n    background:\n      radial-gradient(circle at 50% 45%, rgba(28, 16, 9, 0.72) 0%, rgba(7, 4, 3, 0.9) 100%);\n    backdrop-filter: blur(5px);\n    opacity: 0;\n    pointer-events: none;\n    transition: opacity 0.22s ease;\n  }\n\n  .aur-codex-overlay[data-open=\"true\"] {\n    opacity: 1;\n    pointer-events: auto;\n  }\n\n  .aur-codex-overlay[hidden] {\n    display: none !important;\n  }\n\n  /* 桌面实体双页古书外壳：严格锁齐 book-spread.webp (1600x1044 -> 1.5326:1) */\n  .aur-codex-dialog {\n    --ink-main: #2a180d;\n    --ink-mid: #573b22;\n    --ink-muted: #7a5c3c;\n    --ink-crimson: #8b201b;\n    --ink-rule: rgba(114, 77, 36, 0.3);\n    --ink-rule-strong: rgba(114, 77, 36, 0.56);\n    position: relative;\n    width: min(1130px, calc(100% - 12px), calc((100% - 8px) * 1.5326));\n    max-height: calc(100% - 8px);\n    aspect-ratio: 1600 / 1044;\n    display: flex;\n    flex-direction: column;\n    overflow: visible;\n    filter: drop-shadow(0 26px 46px rgba(0, 0, 0, 0.86));\n  }\n\n  .aur-book-spread-bg {\n    position: absolute;\n    inset: 0;\n    width: 100%;\n    height: 100%;\n    object-fit: fill;\n    pointer-events: none;\n    user-select: none;\n    -webkit-user-drag: none;\n    z-index: 1;\n  }\n\n  /* 书顶探出的实体丝带分卷页签 + 古铜锁扣工具条 */\n  .aur-codex-header {\n    position: absolute;\n    top: -31px;\n    left: 7%;\n    right: 7%;\n    height: 36px;\n    z-index: 4;\n    display: flex;\n    align-items: flex-end;\n    justify-content: space-between;\n    gap: 10px;\n    pointer-events: none;\n  }\n\n  .aur-codex-vol-tabs {\n    display: inline-flex;\n    align-items: flex-end;\n    gap: 8px;\n    pointer-events: auto;\n  }\n\n  .aur-codex-vol-btn {\n    appearance: none;\n    position: relative;\n    border: 1.2px solid rgba(232, 188, 108, 0.72);\n    border-bottom: none;\n    border-radius: 6px 6px 0 0;\n    padding: 6px 18px 8px;\n    font-family: var(--aur-font);\n    font-size: 13px;\n    font-weight: 700;\n    letter-spacing: 0.08em;\n    color: #ead3a6;\n    cursor: pointer;\n    box-shadow: 0 -3px 10px rgba(0, 0, 0, 0.45), inset 0 1px 0 rgba(255, 240, 200, 0.28);\n    transition: transform 0.16s ease, filter 0.15s ease, color 0.15s ease;\n    transform: translateY(4px);\n  }\n\n  .aur-codex-vol-btn[data-vol=\"characters\"] {\n    background: linear-gradient(180deg, #7d1e1b 0%, #4e110f 100%);\n  }\n\n  .aur-codex-vol-btn[data-vol=\"bestiary\"] {\n    background: linear-gradient(180deg, #2b4f34 0%, #193120 100%);\n  }\n\n  .aur-codex-vol-btn:hover {\n    filter: brightness(1.12);\n    color: #fff8e6;\n  }\n\n  .aur-codex-vol-btn[aria-selected=\"true\"] {\n    transform: translateY(0);\n    color: #fff8e2;\n    border-color: #fff0c2;\n    padding-bottom: 10px;\n    box-shadow: 0 -5px 14px rgba(0, 0, 0, 0.55), inset 0 1px 0 rgba(255, 246, 214, 0.45);\n  }\n\n  .aur-codex-clasps {\n    display: inline-flex;\n    align-items: flex-end;\n    gap: 8px;\n    pointer-events: auto;\n  }\n\n  .aur-book-clasp-btn {\n    appearance: none;\n    border: 1.2px solid rgba(228, 182, 102, 0.78);\n    border-bottom: none;\n    border-radius: 6px 6px 0 0;\n    background: linear-gradient(180deg, #4b2d14 0%, #2a1709 100%);\n    color: #f3dba8;\n    font-family: var(--aur-font);\n    font-size: 12px;\n    font-weight: 700;\n    padding: 5px 13px 7px;\n    letter-spacing: 0.05em;\n    cursor: pointer;\n    box-shadow: 0 -3px 10px rgba(0, 0, 0, 0.5), inset 0 1px 0 rgba(255, 242, 200, 0.25);\n    transition: filter 0.14s, border-color 0.14s, color 0.14s;\n  }\n\n  .aur-book-clasp-btn:hover {\n    border-color: #fff2c6;\n    color: #fffaf0;\n    filter: brightness(1.12);\n  }\n\n  .aur-book-clasp-btn[aria-pressed=\"true\"] {\n    background: linear-gradient(180deg, #8e231e 0%, #571210 100%);\n    border-color: #ffe299;\n    color: #fff7e0;\n  }\n\n  .aur-codex-vol-btn:focus-visible,\n  .aur-book-clasp-btn:focus-visible,\n  .aur-codex-filter-btn:focus-visible,\n  .aur-codex-item:focus-visible,\n  .aur-codex-action-btn:focus-visible,\n  .aur-codex-mobile-back:focus-visible {\n    outline: 2px solid #8b201b;\n    outline-offset: 2px;\n  }\n\n  /* 摊开双页内部排版层（精确贴合 book-spread.webp 左右羊皮纸安全区内框） */\n  .aur-codex-body {\n    position: absolute;\n    inset: 0;\n    z-index: 3;\n    pointer-events: none;\n  }\n\n  .aur-codex-sidebar,\n  .aur-codex-detail {\n    position: absolute;\n    top: 7.4%;\n    bottom: 15.2%;\n    pointer-events: auto;\n    display: flex;\n    flex-direction: column;\n    min-width: 0;\n    min-height: 0;\n    color: var(--ink-main);\n    overflow: hidden;\n  }\n\n  .aur-codex-sidebar {\n    left: 9.0%;\n    width: 37.2%;\n    padding: 4px 8px 2px 6px;\n  }\n\n  .aur-codex-detail {\n    left: 53.8%;\n    width: 37.2%;\n    padding: 4px 8px 8px 10px;\n    overflow-y: auto;\n    gap: 10px;\n    scrollbar-width: thin;\n    scrollbar-color: rgba(122, 84, 38, 0.42) transparent;\n  }\n\n  /* 书页页眉（古典手抄卷名 + 细花体分隔线） */\n  .aur-book-page-head {\n    flex: 0 0 auto;\n    text-align: center;\n    padding-bottom: 4px;\n  }\n\n  .aur-book-vol-title {\n    font-family: var(--aur-font);\n    font-size: 18px;\n    font-weight: 700;\n    color: var(--ink-main);\n    letter-spacing: 0.14em;\n    line-height: 1.25;\n  }\n\n  .aur-codex-progress {\n    margin-top: 2px;\n    font-size: 11px;\n    color: var(--ink-muted);\n    letter-spacing: 0.04em;\n  }\n\n  .aur-book-divider {\n    display: block;\n    width: min(240px, 76%);\n    height: auto;\n    margin: 5px auto 4px;\n    opacity: 0.88;\n    pointer-events: none;\n    user-select: none;\n  }\n\n  .aur-book-folio-num {\n    flex: 0 0 auto;\n    margin-top: 4px;\n    text-align: center;\n    font-family: var(--aur-font);\n    font-size: 11px;\n    color: var(--ink-muted);\n    letter-spacing: 0.2em;\n    opacity: 0.82;\n  }\n\n  /* 左页墨水筛选栏（手写下划线风格，无暗色现代胶囊） */\n  .aur-codex-filters {\n    flex: 0 0 auto;\n    display: flex;\n    flex-wrap: wrap;\n    justify-content: center;\n    gap: 4px 10px;\n    padding: 4px 4px 7px;\n    border-bottom: 1px solid var(--ink-rule);\n  }\n\n  .aur-codex-filter-btn {\n    appearance: none;\n    border: none;\n    border-bottom: 2px solid transparent;\n    background: transparent;\n    color: var(--ink-muted);\n    font-family: var(--aur-font);\n    font-size: 12px;\n    font-weight: 600;\n    padding: 2px 3px 3px;\n    cursor: pointer;\n    transition: color 0.14s, border-color 0.14s;\n  }\n\n  .aur-codex-filter-btn:hover {\n    color: var(--ink-main);\n  }\n\n  .aur-codex-filter-btn[aria-pressed=\"true\"] {\n    color: var(--ink-crimson);\n    border-bottom-color: var(--ink-crimson);\n    font-weight: 700;\n  }\n\n  /* 左页目录手抄条目列表 */\n  .aur-codex-list {\n    flex: 1 1 auto;\n    min-height: 0;\n    overflow-y: auto;\n    padding: 4px 4px 6px 2px;\n    display: flex;\n    flex-direction: column;\n    gap: 2px;\n    scrollbar-width: thin;\n    scrollbar-color: rgba(122, 84, 38, 0.4) transparent;\n  }\n\n  .aur-codex-item {\n    appearance: none;\n    position: relative;\n    width: 100%;\n    text-align: left;\n    display: flex;\n    align-items: center;\n    gap: 10px;\n    padding: 7px 8px 7px 10px;\n    border: none;\n    border-bottom: 1px dashed var(--ink-rule);\n    border-radius: 4px;\n    background: transparent;\n    color: var(--ink-main);\n    font-family: inherit;\n    cursor: pointer;\n    transition: background 0.14s ease;\n  }\n\n  .aur-codex-item:hover {\n    background: rgba(138, 92, 36, 0.12);\n  }\n\n  .aur-codex-item[aria-current=\"true\"] {\n    background: linear-gradient(90deg, rgba(142, 35, 30, 0.14) 0%, rgba(182, 132, 54, 0.14) 70%, transparent 100%);\n    box-shadow: inset 3px 0 0 var(--ink-crimson);\n  }\n\n  .aur-codex-thumb {\n    position: relative;\n    width: 42px;\n    height: 42px;\n    border-radius: 4px;\n    overflow: hidden;\n    flex: 0 0 auto;\n    border: 1.3px solid rgba(114, 77, 36, 0.65);\n    background: rgba(94, 62, 28, 0.12);\n    display: grid;\n    place-items: center;\n    box-shadow: 0 1px 4px rgba(48, 28, 12, 0.25);\n  }\n\n  .aur-codex-thumb[data-bestiary=\"true\"] {\n    width: 54px;\n    height: 40px;\n    background: #ebdcc0;\n  }\n\n  .aur-codex-thumb img {\n    width: 100%;\n    height: 100%;\n    object-fit: cover;\n    display: block;\n  }\n\n  .aur-codex-thumb svg {\n    shape-rendering: crispEdges;\n    image-rendering: pixelated;\n  }\n\n  .aur-codex-thumb[data-sealed=\"true\"] img:not(.aur-codex-seal-img),\n  .aur-codex-thumb[data-sealed=\"true\"] svg {\n    filter: brightness(0.18) sepia(0.7) contrast(1.25);\n  }\n\n  .aur-codex-seal-img {\n    position: absolute;\n    width: 30px !important;\n    height: 30px !important;\n    object-fit: contain !important;\n    top: 50%;\n    left: 50%;\n    transform: translate(-50%, -50%);\n    filter: drop-shadow(0 2px 3px rgba(0, 0, 0, 0.55));\n    pointer-events: none;\n  }\n\n  .aur-codex-seal-mark {\n    position: absolute;\n    inset: 0;\n    display: grid;\n    place-items: center;\n    font-family: var(--aur-font);\n    font-size: 16px;\n    font-weight: 700;\n    color: #f6e4bd;\n    background: rgba(58, 34, 18, 0.45);\n    text-shadow: 0 1px 3px rgba(0, 0, 0, 0.8);\n  }\n\n  .aur-codex-item-main {\n    flex: 1 1 auto;\n    min-width: 0;\n  }\n\n  .aur-codex-item-row {\n    display: flex;\n    align-items: center;\n    justify-content: space-between;\n    gap: 6px;\n  }\n\n  .aur-codex-item-name {\n    font-family: var(--aur-font);\n    font-size: 14px;\n    font-weight: 700;\n    color: var(--ink-main);\n    overflow: hidden;\n    text-overflow: ellipsis;\n    white-space: nowrap;\n  }\n\n  .aur-codex-item-sub {\n    margin-top: 2px;\n    font-size: 11px;\n    color: var(--ink-muted);\n    overflow: hidden;\n    text-overflow: ellipsis;\n    white-space: nowrap;\n  }\n\n  /* 纸面印章标签（替代暗色药丸） */\n  .aur-ink-stamp {\n    font-family: var(--aur-font);\n    font-size: 10px;\n    font-weight: 700;\n    padding: 1px 6px;\n    border-radius: 3px;\n    border: 1px solid rgba(114, 77, 36, 0.5);\n    background: rgba(145, 98, 42, 0.11);\n    color: var(--ink-mid);\n    white-space: nowrap;\n    flex-shrink: 0;\n  }\n\n  .aur-ink-stamp[data-tone=\"good\"] {\n    border-color: rgba(45, 108, 66, 0.65);\n    background: rgba(45, 108, 66, 0.12);\n    color: #215734;\n  }\n\n  .aur-ink-stamp[data-tone=\"warn\"] {\n    border-color: rgba(148, 88, 22, 0.68);\n    background: rgba(182, 118, 36, 0.14);\n    color: #7c470c;\n  }\n\n  .aur-ink-stamp[data-tone=\"bad\"] {\n    border-color: rgba(142, 35, 30, 0.72);\n    background: rgba(142, 35, 30, 0.12);\n    color: var(--ink-crimson);\n  }\n\n  /* 右页详录手记排版 */\n  .aur-codex-mobile-back {\n    display: none;\n    appearance: none;\n    align-self: flex-start;\n    border: 1px solid var(--ink-rule-strong);\n    background: rgba(138, 92, 36, 0.12);\n    color: var(--ink-crimson);\n    font-family: var(--aur-font);\n    font-size: 12px;\n    font-weight: 700;\n    padding: 4px 10px;\n    border-radius: 4px;\n    cursor: pointer;\n    margin-bottom: 2px;\n  }\n\n  .aur-codex-hero {\n    flex: 0 0 auto;\n    display: flex;\n    align-items: stretch;\n    gap: 16px;\n    padding: 4px 0 12px;\n    border-bottom: 1px solid var(--ink-rule);\n  }\n\n  /* 异闻录 3:4 直显人物立绘框（无厚木框遮挡，对齐状态栏角色详情页 3:4 比例） */\n  .aur-codex-portrait-frame {\n    position: relative;\n    width: 210px;\n    height: 280px;\n    flex: 0 0 auto;\n    border-radius: 6px;\n    border: 1.5px solid rgba(138, 92, 36, 0.72);\n    box-shadow: 0 6px 14px rgba(42, 22, 8, 0.34);\n    transition: transform 0.16s ease, box-shadow 0.16s ease;\n  }\n\n  .aur-codex-portrait-frame[data-zoomable=\"true\"] {\n    cursor: zoom-in;\n  }\n\n  .aur-codex-portrait-frame[data-flippable=\"true\"] {\n    cursor: pointer;\n    perspective: 1000px;\n  }\n\n  .aur-codex-flip-stage {\n    position: absolute;\n    inset: 0;\n    transform-style: preserve-3d;\n    transition: transform 0.56s cubic-bezier(0.22, 0.61, 0.36, 1);\n  }\n\n  .aur-codex-portrait-frame[data-flipped=\"true\"] .aur-codex-flip-stage {\n    transform: rotateY(180deg);\n  }\n\n  .aur-codex-flip-face {\n    position: absolute;\n    inset: 0;\n    backface-visibility: hidden;\n    -webkit-backface-visibility: hidden;\n    border-radius: 5px;\n    overflow: hidden;\n  }\n\n  .aur-codex-flip-face.is-back {\n    transform: rotateY(180deg);\n    background: #23160d;\n  }\n\n  .aur-codex-flip-face.is-back img {\n    width: 100%;\n    height: 100%;\n    object-fit: cover;\n    object-position: center top;\n    display: block;\n  }\n\n  .aur-codex-portrait-zoom-btn {\n    position: absolute;\n    top: 7px;\n    left: 7px;\n    z-index: 4;\n    width: 24px;\n    height: 24px;\n    display: inline-flex;\n    align-items: center;\n    justify-content: center;\n    border-radius: 3px;\n    background: rgba(28, 16, 8, 0.68);\n    border: 1px solid rgba(212, 175, 102, 0.55);\n    color: #f6e7c8;\n    cursor: zoom-in;\n    padding: 0;\n    opacity: 0.78;\n    transition: opacity 0.16s ease, background 0.16s ease;\n  }\n\n  .aur-codex-portrait-zoom-btn:hover,\n  .aur-codex-portrait-zoom-btn:focus-visible {\n    opacity: 1;\n    background: rgba(46, 26, 12, 0.92);\n    outline: none;\n  }\n\n  .aur-codex-portrait-flip-tag {\n    position: absolute;\n    top: 7px;\n    right: 7px;\n    z-index: 4;\n    padding: 2px 7px;\n    border-radius: 3px;\n    background: rgba(28, 16, 8, 0.72);\n    border: 1px solid rgba(212, 175, 102, 0.55);\n    color: #f6e7c8;\n    font-family: var(--aur-font);\n    font-size: 10.5px;\n    letter-spacing: 0.04em;\n    pointer-events: none;\n    opacity: 0.8;\n    transition: opacity 0.16s ease;\n  }\n\n  .aur-codex-portrait-frame[data-flippable=\"true\"]:hover .aur-codex-portrait-flip-tag,\n  .aur-codex-portrait-frame[data-flippable=\"true\"]:focus-visible .aur-codex-portrait-flip-tag {\n    opacity: 1;\n  }\n\n  @media (prefers-reduced-motion: reduce) {\n    .aur-codex-flip-stage {\n      transition-duration: 0.01ms;\n    }\n  }\n\n  .aur-codex-portrait-frame[data-zoomable=\"true\"]:hover {\n    transform: translateY(-1px);\n    box-shadow: 0 8px 18px rgba(42, 22, 8, 0.44);\n  }\n\n  .aur-codex-portrait-slot {\n    position: absolute;\n    inset: 0;\n    border-radius: 5px;\n    overflow: hidden;\n    background: #23160d;\n    display: grid;\n    place-items: center;\n  }\n\n  .aur-codex-portrait-slot img {\n    width: 100%;\n    height: 100%;\n    object-fit: cover;\n    object-position: center top;\n    image-rendering: auto;\n    display: block;\n  }\n\n  .aur-codex-portrait-slot svg {\n    shape-rendering: geometricPrecision;\n    image-rendering: auto;\n  }\n\n  .aur-codex-portrait-slot[data-sealed=\"true\"] svg,\n  .aur-codex-portrait-slot[data-sealed=\"true\"] img {\n    filter: brightness(0.18) sepia(0.75) contrast(1.3);\n  }\n\n  .aur-codex-portrait-zoom-tag {\n    position: absolute;\n    right: 8px;\n    bottom: 8px;\n    z-index: 3;\n    padding: 2px 7px;\n    border-radius: 3px;\n    background: rgba(28, 16, 8, 0.72);\n    border: 1px solid rgba(212, 175, 102, 0.55);\n    color: #f6e7c8;\n    font-family: var(--aur-font);\n    font-size: 10.5px;\n    letter-spacing: 0.04em;\n    pointer-events: none;\n    opacity: 0;\n    transition: opacity 0.16s ease;\n  }\n\n  .aur-codex-portrait-frame[data-zoomable=\"true\"]:hover .aur-codex-portrait-zoom-tag {\n    opacity: 1;\n  }\n\n  .aur-codex-portrait-seal {\n    position: absolute;\n    width: 68px;\n    height: 68px;\n    right: -12px;\n    bottom: -10px;\n    object-fit: contain;\n    z-index: 3;\n    filter: drop-shadow(0 3px 5px rgba(0, 0, 0, 0.55));\n    pointer-events: none;\n  }\n\n  .aur-codex-hero-info {\n    flex: 1 1 auto;\n    min-width: 0;\n    display: flex;\n    flex-direction: column;\n    gap: 7px;\n    padding-top: 4px;\n  }\n\n  .aur-codex-hero-meta {\n    margin-top: auto;\n    padding-top: 8px;\n    border-top: 1px dashed var(--ink-rule);\n    display: flex;\n    flex-direction: column;\n    gap: 5px;\n  }\n\n  .aur-codex-hero-meta-row {\n    display: flex;\n    align-items: baseline;\n    justify-content: space-between;\n    gap: 8px;\n    font-size: 12px;\n    line-height: 1.45;\n  }\n\n  .aur-codex-hero-meta-k {\n    color: var(--ink-mid);\n    flex: 0 0 auto;\n  }\n\n  .aur-codex-hero-meta-v {\n    color: var(--ink-main);\n    font-weight: 700;\n    text-align: right;\n    word-break: break-word;\n  }\n\n  /* 异闻录立绘点击放大灯箱 */\n  .aur-codex-lightbox {\n    position: fixed;\n    inset: 0;\n    z-index: 9999;\n    background: rgba(16, 10, 6, 0.84);\n    display: flex;\n    flex-direction: column;\n    align-items: center;\n    justify-content: center;\n    gap: 10px;\n    padding: 20px;\n    cursor: zoom-out;\n  }\n\n  .aur-codex-lightbox img {\n    max-width: min(90vw, 560px);\n    max-height: 82vh;\n    border-radius: 6px;\n    border: 2px solid rgba(206, 168, 98, 0.72);\n    box-shadow: 0 18px 48px rgba(0, 0, 0, 0.75);\n    object-fit: contain;\n    background: #1a110b;\n  }\n\n  .aur-codex-lightbox-cap {\n    color: #f4e6c8;\n    font-family: var(--aur-font);\n    font-size: 13px;\n    letter-spacing: 0.08em;\n    text-shadow: 0 2px 6px rgba(0, 0, 0, 0.8);\n  }\n\n  .aur-codex-hero-title-row {\n    display: flex;\n    align-items: center;\n    justify-content: space-between;\n    gap: 8px;\n    flex-wrap: wrap;\n  }\n\n  .aur-codex-hero-name {\n    font-family: var(--aur-font);\n    font-size: 20px;\n    font-weight: 700;\n    color: var(--ink-main);\n    letter-spacing: 0.06em;\n    line-height: 1.2;\n  }\n\n  .aur-codex-hero-sub {\n    font-family: var(--aur-font);\n    font-size: 12.5px;\n    font-weight: 600;\n    color: var(--ink-crimson);\n  }\n\n  .aur-codex-tags {\n    display: flex;\n    flex-wrap: wrap;\n    gap: 5px;\n    margin-top: 2px;\n  }\n\n  .aur-codex-action-btn {\n    appearance: none;\n    border: 1.2px solid rgba(139, 32, 27, 0.72);\n    background: linear-gradient(180deg, rgba(142, 35, 30, 0.14) 0%, rgba(142, 35, 30, 0.24) 100%);\n    color: var(--ink-crimson);\n    font-family: var(--aur-font);\n    font-size: 11.5px;\n    font-weight: 700;\n    padding: 4px 10px;\n    border-radius: 4px;\n    cursor: pointer;\n    white-space: nowrap;\n    transition: background 0.14s, color 0.14s, border-color 0.14s;\n  }\n\n  .aur-codex-action-btn:hover {\n    background: var(--ink-crimson);\n    border-color: #6b1511;\n    color: #fff6e0;\n  }\n\n  .aur-codex-quote {\n    flex: 0 0 auto;\n    margin: 2px 0 0;\n    padding: 8px 12px;\n    border-left: 3px solid var(--ink-crimson);\n    background: rgba(139, 32, 27, 0.06);\n    border-radius: 0 4px 4px 0;\n    font-family: var(--aur-font);\n    font-size: 12.5px;\n    line-height: 1.65;\n    color: #422414;\n  }\n\n  .aur-codex-section {\n    flex: 0 0 auto;\n    padding: 6px 2px 8px;\n    border-bottom: 1px dashed var(--ink-rule);\n    display: flex;\n    flex-direction: column;\n    gap: 6px;\n  }\n\n  .aur-codex-section:last-child {\n    border-bottom: none;\n  }\n\n  .aur-codex-section-title {\n    font-family: var(--aur-font);\n    font-size: 13px;\n    font-weight: 700;\n    color: var(--ink-crimson);\n    letter-spacing: 0.08em;\n    display: flex;\n    align-items: center;\n    gap: 6px;\n  }\n\n  .aur-codex-section-title::before {\n    content: \"✦\";\n    font-size: 10px;\n    color: #9e6b27;\n  }\n\n  .aur-book-prose {\n    font-size: 12.5px;\n    line-height: 1.72;\n    color: var(--ink-main);\n  }\n\n  .aur-book-note {\n    font-size: 11.5px;\n    line-height: 1.6;\n    color: var(--ink-mid);\n  }\n\n  .aur-book-callout {\n    padding: 8px 10px;\n    border-radius: 4px;\n    border: 1px dashed var(--ink-rule-strong);\n    background: rgba(138, 92, 36, 0.08);\n    font-size: 12px;\n    line-height: 1.6;\n    color: var(--ink-mid);\n    text-align: center;\n  }\n\n  .aur-codex-grid {\n    display: grid;\n    grid-template-columns: repeat(auto-fit, minmax(156px, 1fr));\n    gap: 6px 14px;\n    font-size: 12px;\n  }\n\n  .aur-codex-kv {\n    display: flex;\n    justify-content: space-between;\n    align-items: baseline;\n    gap: 8px;\n    padding-bottom: 3px;\n    border-bottom: 1px dotted var(--ink-rule);\n  }\n\n  .aur-codex-k {\n    color: var(--ink-muted);\n    white-space: nowrap;\n    flex: 0 0 auto;\n  }\n\n  .aur-codex-v {\n    color: var(--ink-main);\n    font-weight: 600;\n    text-align: right;\n  }\n\n  .aur-codex-favor-bar {\n    height: 7px;\n    border-radius: 999px;\n    background: rgba(114, 77, 36, 0.18);\n    overflow: hidden;\n    border: 1px solid rgba(114, 77, 36, 0.45);\n  }\n\n  .aur-codex-favor-fill {\n    height: 100%;\n    background: linear-gradient(90deg, #d84b82 0%, #f27aa8 58%, #ffa6c9 100%);\n  }\n\n  /* 博物手绘魔物图版：如手帖插画直接装订在右页羊皮纸上 */\n  .aur-bestiary-plate-box {\n    flex: 0 0 auto;\n    position: relative;\n    width: 100%;\n    max-width: 410px;\n    margin: 2px auto;\n    aspect-ratio: 4 / 3;\n    padding: 4px;\n    border-radius: 3px;\n    background: rgba(248, 239, 218, 0.72);\n    border: 1.2px solid rgba(114, 77, 36, 0.58);\n    box-shadow:\n      0 3px 10px rgba(48, 26, 10, 0.24),\n      inset 0 0 0 1px rgba(255, 250, 235, 0.7);\n  }\n\n  .aur-bestiary-plate-img {\n    width: 100%;\n    height: 100%;\n    object-fit: contain;\n    display: block;\n    border-radius: 2px;\n  }\n\n  .aur-bestiary-plate-fallback {\n    position: absolute;\n    inset: 4px;\n    display: none;\n    place-items: center;\n    padding: 16px;\n    text-align: center;\n    font-size: 12px;\n    color: var(--ink-mid);\n    background: rgba(235, 220, 186, 0.94);\n  }\n\n  .aur-bestiary-plate-fallback[data-show=\"true\"] {\n    display: grid;\n  }\n\n  /* 绝密星月火漆封缄整页 */\n  .aur-codex-sealed-card {\n    flex: 1 1 auto;\n    display: flex;\n    flex-direction: column;\n    align-items: center;\n    justify-content: center;\n    text-align: center;\n    padding: 20px 14px;\n    gap: 12px;\n    border: 1px double rgba(139, 32, 27, 0.35);\n    border-radius: 6px;\n    background: radial-gradient(circle at 50% 42%, rgba(142, 35, 30, 0.08), transparent 72%);\n  }\n\n  .aur-wax-seal-hero {\n    width: 104px;\n    height: 104px;\n    object-fit: contain;\n    filter: drop-shadow(0 6px 12px rgba(48, 16, 10, 0.42));\n    pointer-events: none;\n  }\n\n  /* 窄栏 700 & 手机 390：切换为单页古书手抄翻页视图（目录页 ↔ 详录页） */\n  #aurFloatingOrbRoot[data-vp=\"narrow\"] .aur-codex-overlay,\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-codex-overlay {\n    padding: 36px 8px 8px;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"narrow\"] .aur-codex-dialog,\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-codex-dialog {\n    width: 100%;\n    height: 100%;\n    max-height: none;\n    aspect-ratio: auto;\n    border-radius: 8px;\n    border: 6px solid #3c2212;\n    box-shadow:\n      0 18px 42px rgba(0, 0, 0, 0.85),\n      inset 0 0 0 2px #c5964a,\n      inset 0 0 28px rgba(108, 72, 32, 0.28);\n    background:\n      radial-gradient(circle at 50% 30%, #f5ead0 0%, #ead8b2 65%, #dfc798 100%);\n    filter: none;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"narrow\"] .aur-book-spread-bg,\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-book-spread-bg {\n    display: none;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"narrow\"] .aur-codex-header,\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-codex-header {\n    left: 6px;\n    right: 6px;\n    top: -32px;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-codex-header {\n    gap: 4px;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-codex-vol-tabs,\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-codex-clasps {\n    gap: 4px;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-codex-vol-btn {\n    padding: 5px 8px 7px;\n    font-size: 11px;\n    letter-spacing: 0.02em;\n    white-space: nowrap;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-book-clasp-btn {\n    padding: 5px 7px 7px;\n    font-size: 11px;\n    letter-spacing: 0.02em;\n    white-space: nowrap;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"narrow\"] .aur-codex-sidebar,\n  #aurFloatingOrbRoot[data-vp=\"narrow\"] .aur-codex-detail,\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-codex-sidebar,\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-codex-detail {\n    inset: 10px 12px 10px;\n    width: auto;\n    padding: 4px 2px;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"narrow\"] .aur-codex-dialog[data-mobile-page=\"index\"] .aur-codex-detail,\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-codex-dialog[data-mobile-page=\"index\"] .aur-codex-detail {\n    display: none;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"narrow\"] .aur-codex-dialog[data-mobile-page=\"detail\"] .aur-codex-sidebar,\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-codex-dialog[data-mobile-page=\"detail\"] .aur-codex-sidebar {\n    display: none;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"narrow\"] .aur-codex-mobile-back,\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-codex-mobile-back {\n    display: inline-flex;\n    align-items: center;\n    gap: 4px;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"narrow\"] .aur-codex-portrait-frame {\n    width: 180px;\n    height: 240px;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-codex-hero {\n    flex-direction: column;\n    align-items: center;\n    text-align: center;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-codex-portrait-frame {\n    width: 210px;\n    height: 280px;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-codex-hero-info {\n    width: 100%;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-codex-hero-meta-row {\n    text-align: left;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-codex-hero-title-row,\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-codex-tags {\n    justify-content: center;\n  }\n\n  /* =========================================================================\n     魔导留声匣 · BGM 宿主不断播播放器（Flow 胡桃木黄铜九宫格 + 旋转星盘唱碟 + 落针唱臂）\n     ========================================================================= */\n  .aur-bgm-dock {\n    position: absolute;\n    right: 22px;\n    bottom: 22px;\n    width: 404px;\n    max-width: calc(100% - 32px);\n    max-height: calc(100% - 76px);\n    z-index: 790;\n    display: flex;\n    flex-direction: column;\n    pointer-events: none;\n    opacity: 0;\n    transform: translateY(14px) scale(0.96);\n    transition: opacity 0.22s ease, transform 0.26s cubic-bezier(0.22, 1, 0.36, 1);\n  }\n\n  .aur-bgm-dock[hidden] {\n    display: none !important;\n  }\n\n  .aur-bgm-dock[data-open=\"true\"] {\n    pointer-events: auto;\n    opacity: 1;\n    transform: translateY(0) scale(1);\n  }\n\n  .aur-bgm-dock[data-open=\"true\"] .aur-bgm-cabinet {\n    pointer-events: auto;\n  }\n\n  #aurFloatingOrbRoot[data-reduced-motion=\"true\"] .aur-bgm-dock {\n    transition: none;\n  }\n\n  .aur-bgm-crest {\n    position: relative;\n    z-index: 4;\n    width: 176px;\n    height: auto;\n    margin: 0 auto -22px;\n    display: block;\n    pointer-events: none;\n    filter: drop-shadow(0 5px 10px rgba(0, 0, 0, 0.72));\n    user-select: none;\n  }\n\n  .aur-bgm-cabinet {\n    position: relative;\n    display: flex;\n    flex-direction: column;\n    max-height: calc(100% - 28px);\n    min-height: 0;\n    color: #efe1c4;\n    border: 16px solid transparent;\n    border-image: url(\"https://cdn.jsdelivr.net/gh/Suits486/aurelian-assets@main/assets/ui/bgm/frame-9slice.webp\") 86 / 30px / 3px stretch;\n    padding: 10px 8px 8px;\n    background:\n      radial-gradient(ellipse at 24% 14%, rgba(108, 206, 240, 0.12), transparent 54%),\n      linear-gradient(180deg, rgba(22, 14, 10, 0.78), rgba(14, 9, 7, 0.9)),\n      url(\"https://cdn.jsdelivr.net/gh/Suits486/aurelian-assets@main/assets/ui/bgm/wood-tile.webp\") center / 176px 176px repeat;\n    box-shadow:\n      0 22px 48px rgba(0, 0, 0, 0.78),\n      inset 0 0 28px rgba(0, 0, 0, 0.72);\n    border-radius: 8px;\n    overflow: visible;\n  }\n\n  .aur-bgm-inner {\n    display: flex;\n    flex-direction: column;\n    min-height: 0;\n    max-height: 100%;\n    padding: 4px 2px 2px;\n    gap: 8px;\n  }\n\n  .aur-bgm-head {\n    display: flex;\n    align-items: center;\n    justify-content: space-between;\n    gap: 8px;\n    padding: 2px 4px 0;\n  }\n\n  .aur-bgm-scene-pill {\n    display: inline-flex;\n    align-items: center;\n    gap: 6px;\n    min-width: 0;\n    max-width: 220px;\n    padding: 3px 9px;\n    border-radius: 999px;\n    border: 1px solid rgba(214, 174, 102, 0.44);\n    background: rgba(16, 11, 8, 0.74);\n    font-size: 11px;\n    color: #edd7a8;\n    white-space: nowrap;\n    overflow: hidden;\n    text-overflow: ellipsis;\n  }\n\n  .aur-bgm-scene-pill[data-kind=\"combat\"] {\n    border-color: rgba(235, 110, 90, 0.72);\n    background: rgba(68, 18, 16, 0.78);\n    color: #ffd0c4;\n  }\n\n  .aur-bgm-scene-pill[data-kind=\"manual\"] {\n    border-color: rgba(111, 211, 255, 0.56);\n    background: rgba(14, 34, 48, 0.76);\n    color: #c5eeff;\n  }\n\n  .aur-bgm-scene-dot {\n    width: 6px;\n    height: 6px;\n    border-radius: 50%;\n    flex: none;\n    background: #6fd3ff;\n    box-shadow: 0 0 8px rgba(111, 211, 255, 0.85);\n  }\n\n  .aur-bgm-scene-pill[data-kind=\"combat\"] .aur-bgm-scene-dot {\n    background: #ff7058;\n    box-shadow: 0 0 8px rgba(255, 112, 88, 0.9);\n  }\n\n  .aur-bgm-head-actions {\n    display: inline-flex;\n    align-items: center;\n    gap: 5px;\n    flex: none;\n  }\n\n  .aur-bgm-mini-btn {\n    border: 1px solid rgba(206, 166, 98, 0.45);\n    background: linear-gradient(180deg, rgba(56, 39, 25, 0.9), rgba(29, 20, 13, 0.92));\n    color: #e9d3a6;\n    border-radius: 6px;\n    padding: 3px 8px;\n    font-size: 11px;\n    line-height: 1.3;\n    cursor: pointer;\n    transition: border-color 0.16s ease, color 0.16s ease, background 0.16s ease;\n  }\n\n  .aur-bgm-mini-btn:hover {\n    border-color: rgba(242, 203, 122, 0.85);\n    color: #fff2cf;\n  }\n\n  .aur-bgm-mini-btn[aria-pressed=\"true\"] {\n    border-color: rgba(111, 211, 255, 0.82);\n    background: linear-gradient(180deg, rgba(24, 58, 78, 0.92), rgba(14, 34, 48, 0.94));\n    color: #d6f4ff;\n  }\n\n  .aur-bgm-close-btn {\n    width: 24px;\n    height: 24px;\n    border-radius: 6px;\n    border: 1px solid rgba(206, 166, 98, 0.45);\n    background: rgba(25, 16, 11, 0.88);\n    color: #dfbe84;\n    font-size: 15px;\n    line-height: 1;\n    cursor: pointer;\n    display: inline-flex;\n    align-items: center;\n    justify-content: center;\n  }\n\n  .aur-bgm-close-btn:hover {\n    border-color: #f4cc7b;\n    color: #fff3d2;\n  }\n\n  /* 唱盘主舞台：左侧 Flow 星盘黑胶 + 落针唱臂，右侧曲目信息与音律 */\n  .aur-bgm-stage {\n    display: flex;\n    align-items: center;\n    gap: 12px;\n    padding: 4px 6px 2px;\n  }\n\n  .aur-bgm-turntable {\n    position: relative;\n    width: 112px;\n    height: 112px;\n    flex: none;\n    border-radius: 50%;\n    background: radial-gradient(circle at 50% 50%, rgba(12, 18, 28, 0.96) 55%, rgba(8, 5, 4, 0.98) 72%, rgba(214, 174, 102, 0.25) 100%);\n    box-shadow:\n      inset 0 3px 12px rgba(0, 0, 0, 0.9),\n      0 0 0 1px rgba(214, 174, 102, 0.34),\n      0 6px 18px rgba(0, 0, 0, 0.65);\n    overflow: visible;\n  }\n\n  .aur-bgm-disc-halo {\n    position: absolute;\n    inset: -5px;\n    border-radius: 50%;\n    background: radial-gradient(circle, rgba(111, 211, 255, 0.22) 0%, rgba(242, 203, 122, 0.08) 54%, transparent 72%);\n    opacity: 0;\n    transition: opacity 0.35s ease;\n    pointer-events: none;\n  }\n\n  .aur-bgm-dock[data-playing=\"true\"] .aur-bgm-disc-halo {\n    opacity: 1;\n  }\n\n  .aur-bgm-disc {\n    position: relative;\n    z-index: 1;\n    width: 100%;\n    height: 100%;\n    object-fit: contain;\n    display: block;\n    user-select: none;\n    pointer-events: none;\n    filter: drop-shadow(0 3px 8px rgba(0, 0, 0, 0.65));\n    animation: aurBgmDiscSpin 16s linear infinite;\n    animation-play-state: paused;\n  }\n\n  .aur-bgm-dock[data-playing=\"true\"] .aur-bgm-disc {\n    animation-play-state: running;\n  }\n\n  #aurFloatingOrbRoot[data-reduced-motion=\"true\"] .aur-bgm-disc {\n    animation: none;\n  }\n\n  @keyframes aurBgmDiscSpin {\n    from { transform: rotate(0deg); }\n    to   { transform: rotate(360deg); }\n  }\n\n  .aur-bgm-tonearm {\n    position: absolute;\n    z-index: 3;\n    top: -10px;\n    right: -13px;\n    width: 34px;\n    height: auto;\n    transform-origin: 48.8% 18.9%;\n    transform: rotate(-20deg);\n    transition: transform 0.48s cubic-bezier(0.22, 1, 0.36, 1);\n    pointer-events: none;\n    user-select: none;\n    filter: drop-shadow(0 4px 6px rgba(0, 0, 0, 0.72));\n  }\n\n  .aur-bgm-dock[data-playing=\"true\"] .aur-bgm-tonearm {\n    transform: rotate(10deg);\n  }\n\n  #aurFloatingOrbRoot[data-reduced-motion=\"true\"] .aur-bgm-tonearm {\n    transition: none;\n  }\n\n  .aur-bgm-meta {\n    flex: 1;\n    min-width: 0;\n    display: flex;\n    flex-direction: column;\n    gap: 4px;\n  }\n\n  .aur-bgm-title-row {\n    display: flex;\n    align-items: center;\n    justify-content: space-between;\n    gap: 6px;\n  }\n\n  .aur-bgm-title {\n    margin: 0;\n    font-family: \"Noto Serif SC\", \"Songti SC\", \"STSong\", Georgia, serif;\n    font-size: 16px;\n    font-weight: 700;\n    color: #f8e2b2;\n    letter-spacing: 0.04em;\n    white-space: nowrap;\n    overflow: hidden;\n    text-overflow: ellipsis;\n  }\n\n  .aur-bgm-eq {\n    display: inline-flex;\n    align-items: flex-end;\n    gap: 2px;\n    height: 14px;\n    flex: none;\n  }\n\n  .aur-bgm-eq i {\n    display: block;\n    width: 2.5px;\n    height: 4px;\n    border-radius: 2px;\n    background: linear-gradient(180deg, #9be8ff, #f2cb7a);\n    opacity: 0.38;\n  }\n\n  .aur-bgm-dock[data-playing=\"true\"] .aur-bgm-eq i {\n    opacity: 1;\n    animation: aurBgmEqBounce 0.9s ease-in-out infinite alternate;\n  }\n\n  .aur-bgm-dock[data-playing=\"true\"] .aur-bgm-eq i:nth-child(2) { animation-delay: 0.18s; animation-duration: 0.72s; }\n  .aur-bgm-dock[data-playing=\"true\"] .aur-bgm-eq i:nth-child(3) { animation-delay: 0.35s; animation-duration: 1.04s; }\n  .aur-bgm-dock[data-playing=\"true\"] .aur-bgm-eq i:nth-child(4) { animation-delay: 0.12s; animation-duration: 0.84s; }\n  .aur-bgm-dock[data-playing=\"true\"] .aur-bgm-eq i:nth-child(5) { animation-delay: 0.28s; animation-duration: 0.96s; }\n\n  #aurFloatingOrbRoot[data-reduced-motion=\"true\"] .aur-bgm-dock[data-playing=\"true\"] .aur-bgm-eq i {\n    animation: none;\n    height: 9px;\n  }\n\n  @keyframes aurBgmEqBounce {\n    0%   { height: 3px; }\n    100% { height: 14px; }\n  }\n\n  .aur-bgm-sub {\n    font-size: 11.5px;\n    line-height: 1.45;\n    color: #c7b494;\n    display: -webkit-box;\n    -webkit-line-clamp: 2;\n    -webkit-box-orient: vertical;\n    overflow: hidden;\n  }\n\n  .aur-bgm-status-badge {\n    display: inline-flex;\n    align-items: center;\n    gap: 5px;\n    align-self: flex-start;\n    margin-top: 2px;\n    padding: 2px 8px;\n    border-radius: 999px;\n    font-size: 10.5px;\n    border: 1px solid rgba(206, 166, 98, 0.34);\n    background: rgba(14, 10, 8, 0.65);\n    color: #d6be93;\n  }\n\n  .aur-bgm-status-badge[data-state=\"audio\"] {\n    border-color: rgba(114, 214, 152, 0.52);\n    color: #b7f0cb;\n  }\n\n  .aur-bgm-status-badge[data-state=\"off\"] {\n    border-color: rgba(214, 108, 108, 0.56);\n    background: rgba(54, 18, 20, 0.72);\n    color: #f3c1c1;\n    cursor: pointer;\n  }\n\n  .aur-bgm-dock[data-disabled=\"true\"] .aur-bgm-disc {\n    filter: grayscale(0.55) brightness(0.72);\n  }\n\n  .aur-bgm-status-badge[data-state=\"blocked\"] {\n    border-color: rgba(244, 186, 86, 0.72);\n    color: #ffe3a8;\n    cursor: pointer;\n  }\n\n  /* 播控与进度音量区 */\n  .aur-bgm-transport {\n    display: flex;\n    flex-direction: column;\n    gap: 7px;\n    padding: 4px 6px 0;\n  }\n\n  .aur-bgm-progress-row {\n    display: flex;\n    align-items: center;\n    gap: 8px;\n    font-size: 10.5px;\n    color: #bfa985;\n    font-variant-numeric: tabular-nums;\n  }\n\n  .aur-bgm-range {\n    -webkit-appearance: none;\n    appearance: none;\n    flex: 1;\n    min-width: 0;\n    width: 100%;\n    height: 4px;\n    border-radius: 999px;\n    background: linear-gradient(90deg, rgba(226, 182, 102, 0.36), rgba(111, 211, 255, 0.28));\n    outline: none;\n    cursor: pointer;\n  }\n\n  .aur-bgm-range::-webkit-slider-thumb {\n    -webkit-appearance: none;\n    appearance: none;\n    width: 12px;\n    height: 12px;\n    border-radius: 50%;\n    border: 1.5px solid #4e3113;\n    background: radial-gradient(circle at 35% 35%, #fff5d6, #d9a148);\n    box-shadow: 0 0 6px rgba(242, 203, 122, 0.65);\n  }\n\n  .aur-bgm-controls-row {\n    display: flex;\n    align-items: center;\n    justify-content: space-between;\n    gap: 8px;\n  }\n\n  .aur-bgm-btn-group {\n    display: inline-flex;\n    align-items: center;\n    gap: 6px;\n  }\n\n  .aur-bgm-ctrl-btn {\n    width: 30px;\n    height: 30px;\n    border-radius: 50%;\n    border: 1px solid rgba(214, 174, 102, 0.52);\n    background: radial-gradient(circle at 35% 30%, rgba(68, 48, 28, 0.94), rgba(26, 17, 11, 0.96));\n    color: #f2d59b;\n    cursor: pointer;\n    display: inline-flex;\n    align-items: center;\n    justify-content: center;\n    font-size: 12px;\n    transition: transform 0.14s ease, border-color 0.16s ease, box-shadow 0.16s ease;\n  }\n\n  .aur-bgm-ctrl-btn:hover {\n    border-color: #ffe29f;\n    color: #fff6dc;\n    transform: translateY(-1px);\n  }\n\n  .aur-bgm-play-btn {\n    width: 38px;\n    height: 38px;\n    font-size: 14px;\n    border-width: 1.5px;\n    border-color: rgba(242, 203, 122, 0.85);\n    background: radial-gradient(circle at 32% 28%, #527c9c 0%, #203b54 48%, #101b29 100%);\n    color: #fff3cf;\n    box-shadow: 0 0 12px rgba(111, 211, 255, 0.25), inset 0 0 8px rgba(242, 203, 122, 0.28);\n  }\n\n  .aur-bgm-dock[data-playing=\"true\"] .aur-bgm-play-btn {\n    border-color: #9ce7ff;\n    box-shadow: 0 0 16px rgba(111, 211, 255, 0.5), inset 0 0 10px rgba(111, 211, 255, 0.35);\n  }\n\n  .aur-bgm-vol-wrap {\n    display: flex;\n    align-items: center;\n    gap: 6px;\n    flex: 1;\n    min-width: 0;\n    max-width: 152px;\n  }\n\n  .aur-bgm-vol-pct {\n    width: 30px;\n    flex: none;\n    text-align: right;\n    font-size: 10.5px;\n    color: #cbb590;\n    font-variant-numeric: tabular-nums;\n  }\n\n  .aur-bgm-toggles {\n    display: flex;\n    flex-wrap: wrap;\n    gap: 6px;\n    padding: 0 6px;\n  }\n\n  .aur-bgm-chip-toggle {\n    flex: 1;\n    min-width: 120px;\n    border: 1px solid rgba(196, 156, 90, 0.34);\n    background: rgba(18, 12, 9, 0.72);\n    color: #cfb993;\n    border-radius: 6px;\n    padding: 4px 8px;\n    font-size: 11px;\n    cursor: pointer;\n    display: inline-flex;\n    align-items: center;\n    justify-content: center;\n    gap: 5px;\n    transition: border-color 0.16s ease, background 0.16s ease, color 0.16s ease;\n  }\n\n  .aur-bgm-chip-toggle[aria-pressed=\"true\"] {\n    border-color: rgba(111, 211, 255, 0.74);\n    background: rgba(18, 44, 62, 0.78);\n    color: #d6f3ff;\n  }\n\n  .aur-bgm-chip-toggle.is-power {\n    border-color: rgba(214, 114, 102, 0.52);\n    background: rgba(56, 20, 18, 0.74);\n    color: #f4c8be;\n    font-weight: 600;\n  }\n\n  .aur-bgm-chip-toggle.is-power:hover {\n    border-color: rgba(238, 134, 120, 0.82);\n    background: rgba(78, 24, 22, 0.86);\n    color: #ffe2dc;\n  }\n\n  .aur-bgm-chip-toggle.is-power[data-power=\"off\"] {\n    border-color: rgba(114, 214, 152, 0.68);\n    background: rgba(18, 52, 34, 0.82);\n    color: #c8f7d9;\n  }\n\n  .aur-bgm-chip-toggle.is-power[data-power=\"off\"]:hover {\n    border-color: rgba(146, 235, 180, 0.9);\n    background: rgba(24, 68, 44, 0.9);\n    color: #e6fff0;\n  }\n\n  .aur-bgm-divider-img {\n    width: 100%;\n    height: auto;\n    max-height: 22px;\n    object-fit: contain;\n    display: block;\n    margin: 2px 0;\n    pointer-events: none;\n    user-select: none;\n    opacity: 0.94;\n  }\n\n  .aur-bgm-pane {\n    min-height: 0;\n    max-height: 250px;\n    overflow-y: auto;\n    padding: 2px 4px 4px;\n    scrollbar-width: thin;\n    scrollbar-color: rgba(206, 166, 98, 0.45) transparent;\n  }\n\n  .aur-bgm-pane[hidden] {\n    display: none;\n  }\n\n  .aur-bgm-group-title {\n    margin: 7px 2px 4px;\n    font-size: 10.5px;\n    letter-spacing: 0.08em;\n    color: #b79c73;\n    text-transform: uppercase;\n  }\n\n  .aur-bgm-group-title:first-child {\n    margin-top: 2px;\n  }\n\n  .aur-bgm-track-item {\n    width: 100%;\n    border: 1px solid rgba(188, 148, 86, 0.2);\n    background: rgba(16, 11, 8, 0.62);\n    color: #e9d9ba;\n    border-radius: 7px;\n    padding: 6px 8px;\n    margin-bottom: 5px;\n    display: flex;\n    align-items: center;\n    justify-content: space-between;\n    gap: 8px;\n    cursor: pointer;\n    text-align: left;\n    transition: border-color 0.15s ease, background 0.15s ease;\n  }\n\n  .aur-bgm-track-item:hover {\n    border-color: rgba(235, 194, 118, 0.56);\n    background: rgba(34, 24, 16, 0.8);\n  }\n\n  .aur-bgm-track-item[data-active=\"true\"] {\n    border-color: rgba(111, 211, 255, 0.78);\n    background: linear-gradient(90deg, rgba(20, 44, 60, 0.86), rgba(32, 23, 15, 0.84));\n  }\n\n  .aur-bgm-track-main {\n    min-width: 0;\n    flex: 1;\n  }\n\n  .aur-bgm-track-name {\n    font-size: 12.5px;\n    font-weight: 600;\n    color: #f4e2bd;\n    white-space: nowrap;\n    overflow: hidden;\n    text-overflow: ellipsis;\n  }\n\n  .aur-bgm-track-desc {\n    font-size: 10.5px;\n    color: #b8a382;\n    white-space: nowrap;\n    overflow: hidden;\n    text-overflow: ellipsis;\n  }\n\n  .aur-bgm-track-right {\n    display: inline-flex;\n    align-items: center;\n    gap: 6px;\n    flex: none;\n  }\n\n  .aur-bgm-tag {\n    padding: 1px 6px;\n    border-radius: 999px;\n    font-size: 10px;\n    border: 1px solid rgba(206, 166, 98, 0.34);\n    color: #d6bd92;\n  }\n\n  .aur-bgm-src-dot {\n    width: 7px;\n    height: 7px;\n    border-radius: 50%;\n    background: rgba(176, 156, 128, 0.38);\n  }\n\n  .aur-bgm-src-dot[data-src=\"url\"] {\n    background: #68df9b;\n    box-shadow: 0 0 6px rgba(104, 223, 155, 0.75);\n  }\n\n  /* 窄栏 700 与 手机 390 响应式 */\n  #aurFloatingOrbRoot[data-vp=\"narrow\"] .aur-bgm-dock {\n    right: 12px;\n    bottom: 12px;\n    width: 372px;\n    max-height: calc(100% - 62px);\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-bgm-dock {\n    left: 6px;\n    right: 6px;\n    bottom: 6px;\n    width: auto;\n    max-width: none;\n    max-height: 82%;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-bgm-crest {\n    width: 142px;\n    margin-bottom: -18px;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-bgm-cabinet {\n    border-width: 14px;\n    border-image-width: 24px;\n    padding: 8px 6px 6px;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-bgm-vol-wrap {\n    max-width: 138px;\n    gap: 4px;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-bgm-turntable {\n    width: 90px;\n    height: 90px;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-bgm-tonearm {\n    width: 28px;\n    top: -8px;\n    right: -10px;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-bgm-pane {\n    max-height: 170px;\n  }\n\n  /* =========================================================================\n     魔导总控台 · 总设置浮窗（复用胡桃木黄铜九宫格 + Flow 专属齿轮星盘顶饰与 3 枚模块圆徽）\n     ========================================================================= */\n  .aur-set-overlay {\n    position: absolute;\n    inset: 0;\n    z-index: 795;\n    display: flex;\n    align-items: center;\n    justify-content: center;\n    padding: 28px 16px 18px;\n    background: rgba(8, 5, 4, 0.52);\n    backdrop-filter: blur(2px);\n    opacity: 0;\n    pointer-events: none;\n    transition: opacity 0.2s ease;\n  }\n\n  .aur-set-overlay[hidden] {\n    display: none !important;\n  }\n\n  .aur-set-overlay[data-open=\"true\"] {\n    opacity: 1;\n    pointer-events: auto;\n  }\n\n  .aur-set-shell {\n    position: relative;\n    width: 504px;\n    max-width: 100%;\n    max-height: 100%;\n    display: flex;\n    flex-direction: column;\n    transform: translateY(10px) scale(0.97);\n    transition: transform 0.24s cubic-bezier(0.22, 1, 0.36, 1);\n  }\n\n  .aur-set-overlay[data-open=\"true\"] .aur-set-shell {\n    transform: translateY(0) scale(1);\n  }\n\n  #aurFloatingOrbRoot[data-reduced-motion=\"true\"] .aur-set-overlay,\n  #aurFloatingOrbRoot[data-reduced-motion=\"true\"] .aur-set-shell {\n    transition: none;\n  }\n\n  .aur-set-crest {\n    position: relative;\n    z-index: 4;\n    width: 204px;\n    height: auto;\n    margin: 0 auto -26px;\n    display: block;\n    pointer-events: none;\n    user-select: none;\n    filter: drop-shadow(0 6px 12px rgba(0, 0, 0, 0.78));\n  }\n\n  .aur-set-cabinet {\n    position: relative;\n    display: flex;\n    flex-direction: column;\n    min-height: 0;\n    max-height: calc(100% - 30px);\n    color: #efe1c4;\n    border: 16px solid transparent;\n    border-image: url(\"https://cdn.jsdelivr.net/gh/Suits486/aurelian-assets@main/assets/ui/bgm/frame-9slice.webp\") 86 / 30px / 3px stretch;\n    padding: 14px 12px 10px;\n    background:\n      radial-gradient(ellipse at 50% 6%, rgba(108, 206, 240, 0.12), transparent 52%),\n      linear-gradient(180deg, rgba(22, 14, 10, 0.8), rgba(13, 8, 6, 0.92)),\n      url(\"https://cdn.jsdelivr.net/gh/Suits486/aurelian-assets@main/assets/ui/bgm/wood-tile.webp\") center / 176px 176px repeat;\n    box-shadow:\n      0 26px 56px rgba(0, 0, 0, 0.82),\n      inset 0 0 32px rgba(0, 0, 0, 0.76);\n    border-radius: 8px;\n  }\n\n  .aur-set-head {\n    display: flex;\n    align-items: center;\n    justify-content: space-between;\n    gap: 10px;\n    padding: 2px 2px 8px;\n    border-bottom: 1px solid rgba(206, 166, 98, 0.24);\n  }\n\n  .aur-set-title-wrap {\n    display: flex;\n    flex-direction: column;\n    gap: 2px;\n    min-width: 0;\n  }\n\n  .aur-set-title {\n    margin: 0;\n    font-family: \"Noto Serif SC\", \"Songti SC\", \"STSong\", Georgia, serif;\n    font-size: 16px;\n    font-weight: 700;\n    letter-spacing: 0.06em;\n    color: #f8e2b2;\n  }\n\n  .aur-set-subtitle {\n    font-size: 11px;\n    color: #baa481;\n  }\n\n  .aur-set-scroll {\n    flex: 1;\n    min-height: 0;\n    overflow-y: auto;\n    padding: 10px 2px 4px;\n    display: flex;\n    flex-direction: column;\n    gap: 10px;\n    scrollbar-width: thin;\n    scrollbar-color: rgba(206, 166, 98, 0.45) transparent;\n  }\n\n  .aur-set-card {\n    border: 1px solid rgba(206, 166, 98, 0.28);\n    background: linear-gradient(180deg, rgba(18, 12, 9, 0.76), rgba(12, 8, 6, 0.84));\n    border-radius: 8px;\n    padding: 10px 11px;\n    display: flex;\n    flex-direction: column;\n    gap: 9px;\n    box-shadow: inset 0 1px 0 rgba(242, 203, 122, 0.08);\n  }\n\n  .aur-set-card-head {\n    display: flex;\n    align-items: center;\n    justify-content: space-between;\n    gap: 10px;\n  }\n\n  .aur-set-card-id {\n    display: flex;\n    align-items: center;\n    gap: 10px;\n    min-width: 0;\n    flex: 1;\n  }\n\n  .aur-set-badge {\n    width: 38px;\n    height: 38px;\n    flex: none;\n    object-fit: contain;\n    display: block;\n    user-select: none;\n    filter: drop-shadow(0 2px 5px rgba(0, 0, 0, 0.65));\n  }\n\n  .aur-set-card-text {\n    min-width: 0;\n    flex: 1;\n  }\n\n  .aur-set-card-title {\n    font-size: 13.5px;\n    font-weight: 700;\n    color: #f6e1b5;\n    line-height: 1.3;\n  }\n\n  .aur-set-card-desc {\n    font-size: 11px;\n    color: #bfa987;\n    line-height: 1.4;\n    margin-top: 2px;\n  }\n\n  /* 古铜青蓝魔晶拨动开关 */\n  .aur-set-switch {\n    position: relative;\n    width: 48px;\n    height: 26px;\n    flex: none;\n    border-radius: 999px;\n    border: 1px solid rgba(206, 166, 98, 0.55);\n    background: rgba(14, 10, 8, 0.92);\n    cursor: pointer;\n    padding: 0;\n    transition: background 0.2s ease, border-color 0.2s ease;\n  }\n\n  .aur-set-switch::after {\n    content: \"\";\n    position: absolute;\n    top: 3px;\n    left: 3px;\n    width: 18px;\n    height: 18px;\n    border-radius: 50%;\n    background: radial-gradient(circle at 35% 30%, #f5dfb0, #a57736);\n    box-shadow: 0 1px 4px rgba(0, 0, 0, 0.65);\n    transition: transform 0.2s cubic-bezier(0.22, 1, 0.36, 1), background 0.2s ease, box-shadow 0.2s ease;\n  }\n\n  .aur-set-switch[aria-checked=\"true\"] {\n    border-color: rgba(111, 211, 255, 0.85);\n    background: linear-gradient(90deg, rgba(20, 56, 78, 0.95), rgba(34, 88, 114, 0.95));\n  }\n\n  .aur-set-switch[aria-checked=\"true\"]::after {\n    transform: translateX(22px);\n    background: radial-gradient(circle at 35% 30%, #e8fbff, #6fd3ff);\n    box-shadow: 0 0 10px rgba(111, 211, 255, 0.8);\n  }\n\n  /* 分段切换钮（字体选择） */\n  .aur-set-seg {\n    display: grid;\n    grid-template-columns: 1fr 1fr;\n    gap: 6px;\n  }\n\n  .aur-set-seg-btn {\n    border: 1px solid rgba(196, 156, 90, 0.36);\n    background: rgba(16, 11, 8, 0.78);\n    color: #cbb590;\n    border-radius: 6px;\n    padding: 6px 8px;\n    font-size: 12px;\n    cursor: pointer;\n    display: flex;\n    flex-direction: column;\n    align-items: center;\n    gap: 2px;\n    transition: border-color 0.16s ease, background 0.16s ease, color 0.16s ease;\n  }\n\n  .aur-set-seg-btn small {\n    font-size: 10px;\n    opacity: 0.78;\n  }\n\n  .aur-set-seg-btn[aria-pressed=\"true\"] {\n    border-color: rgba(111, 211, 255, 0.82);\n    background: linear-gradient(180deg, rgba(22, 52, 72, 0.86), rgba(14, 30, 44, 0.92));\n    color: #e6f7ff;\n    box-shadow: inset 0 0 12px rgba(111, 211, 255, 0.18);\n  }\n\n  .aur-set-font-preview {\n    padding: 6px 9px;\n    border-radius: 6px;\n    border: 1px dashed rgba(206, 166, 98, 0.3);\n    background: rgba(9, 7, 6, 0.62);\n    font-size: 12px;\n    color: #e6d4b3;\n    display: flex;\n    align-items: center;\n    justify-content: space-between;\n    gap: 8px;\n    flex-wrap: wrap;\n  }\n\n  .aur-set-font-tag {\n    font-size: 10px;\n    padding: 1px 6px;\n    border-radius: 999px;\n    border: 1px solid rgba(206, 166, 98, 0.36);\n    color: #d7be92;\n  }\n\n  /* 独立 API 表单区 */\n  .aur-set-api-body {\n    display: flex;\n    flex-direction: column;\n    gap: 8px;\n    padding-top: 4px;\n    border-top: 1px solid rgba(206, 166, 98, 0.16);\n  }\n\n  .aur-set-api-body[data-disabled=\"true\"] {\n    opacity: 0.62;\n  }\n\n  .aur-set-field {\n    display: flex;\n    flex-direction: column;\n    gap: 4px;\n  }\n\n  .aur-set-label {\n    font-size: 11px;\n    color: #d8c29a;\n    display: flex;\n    align-items: center;\n    justify-content: space-between;\n    gap: 6px;\n  }\n\n  .aur-set-label-hint {\n    font-size: 10px;\n    color: #9e8a6c;\n  }\n\n  .aur-set-input-row {\n    display: flex;\n    align-items: center;\n    gap: 6px;\n  }\n\n  .aur-set-input {\n    flex: 1;\n    min-width: 0;\n    width: 100%;\n    border: 1px solid rgba(196, 156, 90, 0.38);\n    background: rgba(8, 6, 5, 0.88);\n    color: #f4e6ca;\n    border-radius: 6px;\n    padding: 6px 8px;\n    font-size: 12px;\n    outline: none;\n    transition: border-color 0.16s ease;\n  }\n\n  .aur-set-input:focus {\n    border-color: #7fd9ff;\n  }\n\n  .aur-set-grid-3 {\n    display: grid;\n    grid-template-columns: repeat(3, minmax(0, 1fr));\n    gap: 7px;\n  }\n\n  .aur-set-scopes {\n    display: flex;\n    flex-wrap: wrap;\n    gap: 6px;\n  }\n\n  .aur-set-scope-chip {\n    flex: 1;\n    min-width: 150px;\n    border: 1px solid rgba(196, 156, 90, 0.34);\n    background: rgba(14, 10, 8, 0.78);\n    color: #cbb590;\n    border-radius: 6px;\n    padding: 5px 8px;\n    font-size: 11px;\n    cursor: pointer;\n    display: inline-flex;\n    align-items: center;\n    justify-content: center;\n    gap: 6px;\n  }\n\n  .aur-set-scope-chip[aria-pressed=\"true\"] {\n    border-color: rgba(111, 211, 255, 0.74);\n    background: rgba(18, 44, 62, 0.78);\n    color: #d8f4ff;\n  }\n\n  .aur-set-actions {\n    display: flex;\n    flex-wrap: wrap;\n    align-items: center;\n    gap: 6px;\n    padding-top: 2px;\n  }\n\n  .aur-set-btn {\n    border: 1px solid rgba(206, 166, 98, 0.5);\n    background: linear-gradient(180deg, rgba(58, 40, 24, 0.92), rgba(29, 20, 12, 0.96));\n    color: #f2dab0;\n    border-radius: 6px;\n    padding: 5px 10px;\n    font-size: 11.5px;\n    cursor: pointer;\n    transition: border-color 0.16s ease, color 0.16s ease, background 0.16s ease;\n  }\n\n  .aur-set-btn:hover {\n    border-color: #ffe19e;\n    color: #fff5d8;\n  }\n\n  .aur-set-btn.is-primary {\n    border-color: rgba(111, 211, 255, 0.78);\n    background: linear-gradient(180deg, rgba(28, 66, 90, 0.94), rgba(16, 38, 54, 0.96));\n    color: #e4f7ff;\n  }\n\n  .aur-set-btn:disabled {\n    opacity: 0.55;\n    cursor: wait;\n  }\n\n  .aur-set-api-status {\n    font-size: 11px;\n    line-height: 1.45;\n    padding: 6px 8px;\n    border-radius: 6px;\n    border: 1px solid rgba(196, 156, 90, 0.25);\n    background: rgba(10, 7, 6, 0.72);\n    color: #c5b08d;\n    word-break: break-word;\n  }\n\n  .aur-set-api-status[data-tone=\"ok\"] {\n    border-color: rgba(104, 223, 155, 0.56);\n    color: #bbf2d0;\n    background: rgba(12, 34, 22, 0.72);\n  }\n\n  .aur-set-api-status[data-tone=\"err\"] {\n    border-color: rgba(235, 110, 90, 0.6);\n    color: #ffd0c6;\n    background: rgba(46, 16, 14, 0.74);\n  }\n\n  /* 窄栏 700 与 手机 390 响应式 */\n  #aurFloatingOrbRoot[data-vp=\"narrow\"] .aur-set-shell {\n    width: 468px;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-set-overlay {\n    padding: 18px 6px 8px;\n    align-items: flex-end;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-set-shell {\n    width: 100%;\n    max-height: 92%;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-set-crest {\n    width: 158px;\n    margin-bottom: -20px;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-set-cabinet {\n    border-width: 14px;\n    border-image-width: 24px;\n    padding: 10px 8px 8px;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-set-badge {\n    width: 32px;\n    height: 32px;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-set-grid-3 {\n    grid-template-columns: repeat(3, minmax(0, 1fr));\n    gap: 5px;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-set-scope-chip {\n    min-width: 0;\n  }\n\n  /* =========================================================================\n     开头前端素材预加载弹窗（复用胡桃木黄铜九宫格 + 齿轮星盘顶饰）\n     ========================================================================= */\n  .aur-pre-overlay {\n    position: absolute;\n    inset: 0;\n    z-index: 810;\n    display: flex;\n    align-items: center;\n    justify-content: center;\n    padding: 26px 14px 18px;\n    background: rgba(7, 5, 4, 0.58);\n    backdrop-filter: blur(2.5px);\n    opacity: 0;\n    pointer-events: none;\n    transition: opacity 0.2s ease;\n  }\n\n  .aur-pre-overlay[hidden] {\n    display: none !important;\n  }\n\n  .aur-pre-overlay[data-open=\"true\"] {\n    opacity: 1;\n    pointer-events: auto;\n  }\n\n  .aur-pre-shell {\n    position: relative;\n    width: 432px;\n    max-width: 100%;\n    display: flex;\n    flex-direction: column;\n    transform: translateY(10px) scale(0.96);\n    transition: transform 0.24s cubic-bezier(0.22, 1, 0.36, 1);\n  }\n\n  .aur-pre-overlay[data-open=\"true\"] .aur-pre-shell {\n    transform: translateY(0) scale(1);\n  }\n\n  #aurFloatingOrbRoot[data-reduced-motion=\"true\"] .aur-pre-overlay,\n  #aurFloatingOrbRoot[data-reduced-motion=\"true\"] .aur-pre-shell {\n    transition: none;\n  }\n\n  .aur-pre-crest {\n    position: relative;\n    z-index: 4;\n    width: 184px;\n    height: auto;\n    margin: 0 auto -24px;\n    display: block;\n    pointer-events: none;\n    user-select: none;\n    filter: drop-shadow(0 6px 12px rgba(0, 0, 0, 0.78));\n  }\n\n  .aur-pre-cabinet {\n    position: relative;\n    display: flex;\n    flex-direction: column;\n    gap: 11px;\n    color: #efe1c4;\n    border: 16px solid transparent;\n    border-image: url(\"https://cdn.jsdelivr.net/gh/Suits486/aurelian-assets@main/assets/ui/bgm/frame-9slice.webp\") 86 / 30px / 3px stretch;\n    padding: 16px 14px 12px;\n    background:\n      radial-gradient(ellipse at 50% 8%, rgba(108, 206, 240, 0.14), transparent 56%),\n      linear-gradient(180deg, rgba(22, 14, 10, 0.82), rgba(13, 8, 6, 0.94)),\n      url(\"https://cdn.jsdelivr.net/gh/Suits486/aurelian-assets@main/assets/ui/bgm/wood-tile.webp\") center / 176px 176px repeat;\n    box-shadow:\n      0 26px 56px rgba(0, 0, 0, 0.84),\n      inset 0 0 32px rgba(0, 0, 0, 0.76);\n    border-radius: 8px;\n  }\n\n  .aur-pre-head {\n    display: flex;\n    align-items: flex-start;\n    justify-content: space-between;\n    gap: 8px;\n  }\n\n  .aur-pre-title {\n    margin: 0;\n    font-family: \"Noto Serif SC\", \"Songti SC\", \"STSong\", Georgia, serif;\n    font-size: 16px;\n    font-weight: 700;\n    letter-spacing: 0.06em;\n    color: #f8e2b2;\n  }\n\n  .aur-pre-desc {\n    margin: 0;\n    font-size: 12px;\n    line-height: 1.62;\n    color: #d6c2a0;\n  }\n\n  .aur-pre-progress-box {\n    display: flex;\n    flex-direction: column;\n    gap: 6px;\n    padding: 8px 10px;\n    border-radius: 7px;\n    border: 1px solid rgba(206, 166, 98, 0.3);\n    background: rgba(11, 8, 6, 0.72);\n  }\n\n  .aur-pre-progress-box[hidden] {\n    display: none;\n  }\n\n  .aur-pre-prog-meta {\n    display: flex;\n    align-items: center;\n    justify-content: space-between;\n    gap: 8px;\n    font-size: 11px;\n    color: #d8c29a;\n    font-variant-numeric: tabular-nums;\n  }\n\n  .aur-pre-bar {\n    height: 7px;\n    border-radius: 999px;\n    background: rgba(255, 255, 255, 0.08);\n    border: 1px solid rgba(206, 166, 98, 0.32);\n    overflow: hidden;\n  }\n\n  .aur-pre-bar-fill {\n    width: 0%;\n    height: 100%;\n    border-radius: 999px;\n    background: linear-gradient(90deg, #c9923d 0%, #f2cb7a 45%, #7de0ff 100%);\n    box-shadow: 0 0 10px rgba(111, 211, 255, 0.55);\n    transition: width 0.16s ease;\n  }\n\n  .aur-pre-checks {\n    display: flex;\n    flex-direction: column;\n    gap: 6px;\n    padding: 2px 2px 0;\n  }\n\n  .aur-pre-check {\n    display: inline-flex;\n    align-items: center;\n    gap: 7px;\n    font-size: 11.5px;\n    color: #cab48f;\n    cursor: pointer;\n    user-select: none;\n  }\n\n  .aur-pre-check input {\n    accent-color: #6fd3ff;\n    width: 14px;\n    height: 14px;\n    cursor: pointer;\n  }\n\n  .aur-pre-actions {\n    display: flex;\n    flex-wrap: wrap;\n    gap: 8px;\n    padding-top: 2px;\n  }\n\n  .aur-pre-actions .aur-set-btn {\n    flex: 1;\n    min-width: 112px;\n    padding: 7px 10px;\n    font-size: 12.5px;\n    font-weight: 600;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-pre-overlay {\n    padding: 16px 8px 12px;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-pre-crest {\n    width: 152px;\n    margin-bottom: -20px;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-pre-cabinet {\n    border-width: 14px;\n    border-image-width: 24px;\n    padding: 12px 10px 10px;\n  }\n\n"
    : "\n#aurFloatingOrbRoot {\n\n    --aur-wood-deepest: #120905;\n    --aur-wood-dark: #201209;\n    --aur-wood-mid: #321c10;\n    --aur-wood-warm: #4c2d18;\n    --aur-brass-bright: #fff3cc;\n    --aur-brass-hi: #f2cb7a;\n    --aur-brass-mid: #c18d43;\n    --aur-brass-low: #784c1c;\n    --aur-brass-dark: #38200a;\n    --aur-arcane-deep: #0b1322;\n    --aur-arcane-mid: #162844;\n    --aur-arcane-glow: #6fd3ff;\n    --aur-amber-glow: #ffcf6e;\n    --aur-cream: #f7e9ce;\n    --aur-cream-soft: #d7bc92;\n    --aur-cream-dim: #9a805a;\n    --aur-font: \"荆南波波黑\", \"Noto Serif SC\", \"Source Han Serif SC\", \"Microsoft YaHei UI\", \"PingFang SC\", serif;\n    --aur-font-ui: \"荆南波波黑\", \"Microsoft YaHei UI\", \"PingFang SC\", \"Noto Sans SC\", sans-serif;\n\n    /* 悬浮球、侧边栏与星盘几何真值（稳定布局尺寸，避免测动画缩放态 rect） */\n    --aur-orb-size: 58px;\n    --aur-tab-w: 22px;\n    --aur-tab-h: 78px;\n    --aur-dial-size: 236px;\n    --aur-dial-radius: 78px;\n    --aur-dial-btn-w: 66px;\n    --aur-dial-btn-h: 58px;\n  \n  position: fixed;\n  inset: 0;\n  pointer-events: none;\n  z-index: 9500;\n  overflow: hidden;\n  font-family: var(--aur-font-ui);\n  color: var(--aur-cream);\n  -webkit-font-smoothing: antialiased;\n}\n#aurFloatingOrbRoot *, #aurFloatingOrbRoot *::before, #aurFloatingOrbRoot *::after {\n  box-sizing: border-box;\n}\n#aurFloatingOrbRoot[data-vp=\"mobile\"] {\n  --aur-orb-size: 54px;\n    --aur-tab-w: 20px;\n    --aur-tab-h: 70px;\n    --aur-dial-size: 214px;\n    --aur-dial-radius: 70px;\n    --aur-dial-btn-w: 62px;\n    --aur-dial-btn-h: 54px;\n}\n  /* =========================================================================\n     奥瑞利安大陆 · 魔导星盘悬浮球（v1.1 自由停靠 + 靠边自动收缩侧边栏）\n     ========================================================================= */\n  .aur-orb-layer {\n    position: absolute;\n    inset: 0;\n    pointer-events: none;\n    z-index: 650;\n    overflow: hidden;\n  }\n\n  /* 拖动进入左右靠边阈值时的微弱金光吸附预告条（仅提示「松手将缩为侧边栏」） */\n  .aur-edge-cue {\n    position: absolute;\n    top: 52px;\n    bottom: 66px;\n    width: 4px;\n    opacity: 0;\n    pointer-events: none;\n    transition: opacity 0.16s ease;\n    background: linear-gradient(180deg, transparent 0%, rgba(242, 203, 122, 0.72) 50%, transparent 100%);\n    box-shadow: 0 0 14px rgba(242, 203, 122, 0.55);\n  }\n\n  .aur-edge-cue[data-edge=\"left\"]  { left: 0; border-radius: 0 4px 4px 0; }\n  .aur-edge-cue[data-edge=\"right\"] { right: 0; border-radius: 4px 0 0 4px; }\n\n  .aur-orb-layer[data-drag-edge=\"left\"]  .aur-edge-cue[data-edge=\"left\"],\n  .aur-orb-layer[data-drag-edge=\"right\"] .aur-edge-cue[data-edge=\"right\"] {\n    opacity: 1;\n  }\n\n  /* 展开圆盘时的轻暗角点击收起层 */\n  .aur-orb-backdrop {\n    position: absolute;\n    inset: 0;\n    background: radial-gradient(circle at var(--aur-cx, 50%) var(--aur-cy, 50%), rgba(10, 14, 24, 0.14) 0%, rgba(8, 6, 5, 0.46) 65%);\n    opacity: 0;\n    pointer-events: none;\n    transition: opacity 0.2s ease;\n  }\n\n  .aur-orb-layer[data-open=\"true\"] .aur-orb-backdrop {\n    opacity: 1;\n    pointer-events: auto;\n  }\n\n  /* 悬浮锚点（统一以中心点坐标定位） */\n  .aur-orb-anchor {\n    position: absolute;\n    left: 0;\n    top: 0;\n    width: 0;\n    height: 0;\n    pointer-events: none;\n    will-change: transform;\n    transition: transform 0.28s cubic-bezier(0.22, 1, 0.36, 1);\n  }\n\n  .aur-orb-layer[data-dragging=\"true\"] .aur-orb-anchor {\n    transition: none;\n  }\n\n  /* ===== 1. 展开星盘圆盘（360° 古铜四象限圆盘） ===== */\n  .aur-dial {\n    position: absolute;\n    left: calc(var(--aur-dial-size) * -0.5);\n    top: calc(var(--aur-dial-size) * -0.5);\n    width: var(--aur-dial-size);\n    height: var(--aur-dial-size);\n    border-radius: 50%;\n    pointer-events: none;\n    opacity: 0;\n    transform: scale(0.38) rotate(-32deg);\n    transition:\n      opacity 0.22s ease,\n      transform 0.28s cubic-bezier(0.22, 1.12, 0.36, 1);\n  }\n\n  .aur-orb-layer[data-open=\"true\"] .aur-dial {\n    opacity: 1;\n    transform: scale(1) rotate(0deg);\n    pointer-events: auto;\n  }\n\n  .aur-dial-plate {\n    position: absolute;\n    inset: 0;\n    width: 100%;\n    height: 100%;\n    pointer-events: none;\n    filter: drop-shadow(0 12px 28px rgba(0, 0, 0, 0.72));\n  }\n\n  .aur-dial-needle {\n    transform-origin: 120px 120px;\n    opacity: 0;\n    transition: transform 0.22s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.16s ease;\n  }\n\n  .aur-dial[data-active-dir] .aur-dial-needle {\n    opacity: 1;\n  }\n\n  .aur-dial[data-active-dir=\"north\"] .aur-dial-needle { transform: rotate(0deg); }\n  .aur-dial[data-active-dir=\"east\"]  .aur-dial-needle { transform: rotate(90deg); }\n  .aur-dial[data-active-dir=\"south\"] .aur-dial-needle { transform: rotate(180deg); }\n  .aur-dial[data-active-dir=\"west\"]  .aur-dial-needle { transform: rotate(270deg); }\n\n  .aur-dial-sector-glow {\n    opacity: 0;\n    transition: opacity 0.16s ease;\n  }\n\n  .aur-dial[data-active-dir=\"north\"] .aur-dial-sector-glow[data-dir=\"north\"],\n  .aur-dial[data-active-dir=\"east\"]  .aur-dial-sector-glow[data-dir=\"east\"],\n  .aur-dial[data-active-dir=\"south\"] .aur-dial-sector-glow[data-dir=\"south\"],\n  .aur-dial[data-active-dir=\"west\"]  .aur-dial-sector-glow[data-dir=\"west\"] {\n    opacity: 1;\n  }\n\n  .aur-dial-item {\n    position: absolute;\n    left: 50%;\n    top: 50%;\n    width: var(--aur-dial-btn-w);\n    height: var(--aur-dial-btn-h);\n    margin-left: calc(var(--aur-dial-btn-w) * -0.5);\n    margin-top: calc(var(--aur-dial-btn-h) * -0.5);\n    appearance: none;\n    border: 1px solid transparent;\n    border-radius: 14px;\n    background: transparent;\n    color: var(--aur-cream);\n    cursor: pointer;\n    display: flex;\n    flex-direction: column;\n    align-items: center;\n    justify-content: center;\n    gap: 3px;\n    padding: 4px;\n    font-family: var(--aur-font);\n    outline: none;\n    opacity: 0;\n    transition:\n      opacity 0.18s ease,\n      transform 0.24s cubic-bezier(0.22, 1.1, 0.36, 1),\n      color 0.15s ease;\n  }\n\n  .aur-dial-item[data-dir=\"north\"] { transform: translate(0, calc(var(--aur-dial-radius) * -0.6)) scale(0.84); }\n  .aur-dial-item[data-dir=\"east\"]  { transform: translate(calc(var(--aur-dial-radius) * 0.6), 0) scale(0.84); }\n  .aur-dial-item[data-dir=\"south\"] { transform: translate(0, calc(var(--aur-dial-radius) * 0.6)) scale(0.84); }\n  .aur-dial-item[data-dir=\"west\"]  { transform: translate(calc(var(--aur-dial-radius) * -0.6), 0) scale(0.84); }\n\n  .aur-orb-layer[data-open=\"true\"] .aur-dial-item {\n    opacity: 1;\n  }\n\n  .aur-orb-layer[data-open=\"true\"] .aur-dial-item[data-dir=\"north\"] {\n    transform: translate(0, calc(var(--aur-dial-radius) * -1)) scale(1);\n    transition-delay: 0.03s;\n  }\n  .aur-orb-layer[data-open=\"true\"] .aur-dial-item[data-dir=\"east\"] {\n    transform: translate(var(--aur-dial-radius), 0) scale(1);\n    transition-delay: 0.055s;\n  }\n  .aur-orb-layer[data-open=\"true\"] .aur-dial-item[data-dir=\"south\"] {\n    transform: translate(0, var(--aur-dial-radius)) scale(1);\n    transition-delay: 0.08s;\n  }\n  .aur-orb-layer[data-open=\"true\"] .aur-dial-item[data-dir=\"west\"] {\n    transform: translate(calc(var(--aur-dial-radius) * -1), 0) scale(1);\n    transition-delay: 0.105s;\n  }\n\n  .aur-dial-item:hover,\n  .aur-dial-item:focus-visible {\n    background: transparent;\n    border-color: transparent;\n    color: var(--aur-brass-bright);\n    text-shadow: 0 0 10px rgba(255, 224, 148, 0.72);\n  }\n\n  .aur-dial-item:focus-visible {\n    outline: 2px solid var(--aur-brass-bright);\n    outline-offset: 2px;\n  }\n\n  .aur-dial-icon-wrap {\n    position: relative;\n    width: 26px;\n    height: 26px;\n    display: grid;\n    place-items: center;\n  }\n\n  .aur-dial-icon {\n    width: 24px;\n    height: 24px;\n    display: block;\n    filter: drop-shadow(0 2px 3px rgba(0, 0, 0, 0.65));\n    transition: transform 0.16s ease, filter 0.16s ease;\n  }\n\n  .aur-dial-item:hover .aur-dial-icon,\n  .aur-dial-item:focus-visible .aur-dial-icon {\n    transform: scale(1.14);\n    filter: drop-shadow(0 0 8px rgba(255, 215, 118, 0.72));\n  }\n\n  .aur-dial-label {\n    font-size: 11.5px;\n    font-weight: 700;\n    line-height: 1.15;\n    letter-spacing: 0.04em;\n    text-shadow: 0 1px 3px rgba(0, 0, 0, 0.92);\n    white-space: nowrap;\n  }\n\n  .aur-bgm-dot {\n    position: absolute;\n    top: -1px;\n    right: -2px;\n    width: 7px;\n    height: 7px;\n    border-radius: 50%;\n    background: #69f0ae;\n    border: 1px solid #16221b;\n    box-shadow: 0 0 6px rgba(105, 240, 174, 0.85);\n    opacity: 0;\n    transform: scale(0.5);\n    transition: opacity 0.2s ease, transform 0.2s ease;\n  }\n\n  .aur-orb-layer[data-bgm=\"playing\"] .aur-bgm-dot {\n    opacity: 1;\n    transform: scale(1);\n  }\n\n  /* ===== 2. 悬浮球本体 & 靠边侧边栏（双态丝滑变形） ===== */\n  .aur-orb-btn {\n    position: absolute;\n    left: calc(var(--aur-orb-size) * -0.5);\n    top: calc(var(--aur-orb-size) * -0.5);\n    width: var(--aur-orb-size);\n    height: var(--aur-orb-size);\n    border-radius: 50%;\n    border: none;\n    padding: 0;\n    background: transparent;\n    cursor: grab;\n    pointer-events: auto;\n    touch-action: none;\n    user-select: none;\n    outline: none;\n    display: grid;\n    place-items: center;\n    transition: transform 0.22s cubic-bezier(0.22, 1, 0.36, 1), filter 0.2s ease;\n  }\n\n  /* 扩大不可见触控热区，保证侧边栏形态下也 ≥ 44×78 CSS px 易点易拖 */\n  .aur-orb-btn::before {\n    content: \"\";\n    position: absolute;\n    inset: -8px;\n    border-radius: 50%;\n  }\n\n  .aur-orb-layer[data-dragging=\"true\"] .aur-orb-btn {\n    cursor: grabbing;\n    transform: scale(1.06);\n    filter: drop-shadow(0 10px 22px rgba(0, 0, 0, 0.78));\n  }\n\n  .aur-orb-layer[data-dragging=\"true\"][data-drag-edge=\"left\"] .aur-orb-btn,\n  .aur-orb-layer[data-dragging=\"true\"][data-drag-edge=\"right\"] .aur-orb-btn {\n    transform: scaleX(0.86) scaleY(1.08);\n  }\n\n  .aur-orb-btn:hover {\n    transform: scale(1.05);\n  }\n\n  .aur-orb-btn:focus-visible {\n    box-shadow: 0 0 0 3px rgba(255, 243, 204, 0.9), 0 0 18px rgba(242, 203, 122, 0.65);\n  }\n\n  /* 球体形态视觉层 */\n  .aur-orb-visual {\n    position: absolute;\n    inset: 0;\n    border-radius: 50%;\n    opacity: 1;\n    transform: scale(1);\n    transition: transform 0.24s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.18s ease;\n    filter: drop-shadow(0 6px 14px rgba(0, 0, 0, 0.7));\n  }\n\n  .aur-orb-svg {\n    width: 100%;\n    height: 100%;\n    display: block;\n    overflow: visible;\n  }\n\n  /* 靠边侧边栏形态（仅当靠边且未展开圆盘、未拖动时显形，完全贴紧屏幕边不挤占空间） */\n  .aur-side-tab {\n    position: absolute;\n    top: 50%;\n    width: var(--aur-tab-w);\n    height: var(--aur-tab-h);\n    margin-top: calc(var(--aur-tab-h) * -0.5);\n    opacity: 0;\n    pointer-events: none;\n    display: flex;\n    flex-direction: column;\n    align-items: center;\n    justify-content: center;\n    gap: 5px;\n    background: linear-gradient(180deg, #2d190d 0%, #141c2f 50%, #2b170c 100%);\n    border: 1.5px solid rgba(242, 203, 122, 0.78);\n    box-shadow: 0 4px 16px rgba(0, 0, 0, 0.72), inset 0 0 8px rgba(255, 224, 152, 0.16);\n    transform: scaleX(0.45);\n    transition:\n      opacity 0.2s ease,\n      transform 0.24s cubic-bezier(0.22, 1, 0.36, 1),\n      width 0.18s ease,\n      border-color 0.18s ease,\n      box-shadow 0.18s ease;\n  }\n\n  /* 右侧侧边栏：贴紧右边，左缘圆角雕边 */\n  .aur-orb-layer[data-mode=\"tab-right\"] .aur-orb-btn {\n    left: calc(var(--aur-tab-w) * -1);\n    top: calc(var(--aur-tab-h) * -0.5);\n    width: var(--aur-tab-w);\n    height: var(--aur-tab-h);\n    border-radius: 13px 0 0 13px;\n  }\n\n  .aur-orb-layer[data-mode=\"tab-right\"] .aur-orb-btn::before {\n    inset: -6px 0 -6px -24px;\n    border-radius: 18px 0 0 18px;\n  }\n\n  .aur-orb-layer[data-mode=\"tab-right\"] .aur-side-tab {\n    right: 0;\n    border-right: none;\n    border-radius: 13px 0 0 13px;\n    transform-origin: right center;\n  }\n\n  /* 左侧侧边栏：贴紧左边，右缘圆角雕边 */\n  .aur-orb-layer[data-mode=\"tab-left\"] .aur-orb-btn {\n    left: 0;\n    top: calc(var(--aur-tab-h) * -0.5);\n    width: var(--aur-tab-w);\n    height: var(--aur-tab-h);\n    border-radius: 0 13px 13px 0;\n  }\n\n  .aur-orb-layer[data-mode=\"tab-left\"] .aur-orb-btn::before {\n    inset: -6px -24px -6px 0;\n    border-radius: 0 18px 18px 0;\n  }\n\n  .aur-orb-layer[data-mode=\"tab-left\"] .aur-side-tab {\n    left: 0;\n    border-left: none;\n    border-radius: 0 13px 13px 0;\n    transform-origin: left center;\n  }\n\n  /* 处于靠边侧边栏态：隐藏圆球、展现纤薄魔导侧边栏 */\n  .aur-orb-layer[data-mode=\"tab-right\"] .aur-orb-visual,\n  .aur-orb-layer[data-mode=\"tab-left\"] .aur-orb-visual {\n    opacity: 0;\n    transform: scale(0.42);\n    pointer-events: none;\n  }\n\n  .aur-orb-layer[data-mode=\"tab-right\"] .aur-side-tab,\n  .aur-orb-layer[data-mode=\"tab-left\"] .aur-side-tab {\n    opacity: 1;\n    transform: scaleX(1);\n  }\n\n  .aur-orb-layer[data-mode=\"tab-right\"] .aur-orb-btn:hover,\n  .aur-orb-layer[data-mode=\"tab-left\"] .aur-orb-btn:hover {\n    transform: none;\n  }\n\n  .aur-orb-layer[data-mode=\"tab-right\"] .aur-orb-btn:hover .aur-side-tab,\n  .aur-orb-layer[data-mode=\"tab-left\"] .aur-orb-btn:hover .aur-side-tab,\n  .aur-orb-layer[data-mode=\"tab-right\"] .aur-orb-btn:focus-visible .aur-side-tab,\n  .aur-orb-layer[data-mode=\"tab-left\"] .aur-orb-btn:focus-visible .aur-side-tab {\n    width: calc(var(--aur-tab-w) + 5px);\n    border-color: var(--aur-brass-bright);\n    box-shadow: 0 4px 18px rgba(0, 0, 0, 0.78), 0 0 12px rgba(242, 203, 122, 0.42);\n  }\n\n  /* 侧边栏内部精雕装饰：上下铆钉 + 魔晶竖纹 + 方向小箭 */\n  .aur-tab-rivet {\n    width: 4px;\n    height: 4px;\n    border-radius: 50%;\n    background: var(--aur-brass-hi);\n    box-shadow: 0 0 3px rgba(0, 0, 0, 0.85);\n  }\n\n  .aur-tab-core {\n    width: 6px;\n    height: 22px;\n    border-radius: 99px;\n    background: linear-gradient(180deg, #5eb8ff 0%, #ffe69b 50%, #5eb8ff 100%);\n    box-shadow: 0 0 8px rgba(111, 211, 255, 0.55);\n    opacity: 0.88;\n  }\n\n  .aur-orb-layer[data-bgm=\"playing\"] .aur-tab-core {\n    animation: aurTabPulse 1.9s ease-in-out infinite;\n  }\n\n  .aur-tab-chevron {\n    width: 10px;\n    height: 10px;\n    display: block;\n    transition: transform 0.2s ease;\n  }\n\n  .aur-orb-layer[data-mode=\"tab-left\"] .aur-tab-chevron {\n    transform: rotate(180deg);\n  }\n\n  /* 悬浮球外刻度环与内星结动画 */\n  .aur-orb-ring-outer {\n    transform-origin: 32px 32px;\n    animation: aurOrbSlowSpin 28s linear infinite;\n  }\n\n  .aur-orb-layer[data-open=\"true\"] .aur-orb-ring-outer {\n    animation-play-state: paused;\n  }\n\n  .aur-orb-star {\n    transform-origin: 32px 32px;\n    transition: transform 0.28s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.2s ease;\n  }\n\n  .aur-orb-close-mark {\n    transform-origin: 32px 32px;\n    opacity: 0;\n    transform: scale(0.55) rotate(-45deg);\n    transition: transform 0.24s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.18s ease;\n  }\n\n  .aur-orb-layer[data-open=\"true\"] .aur-orb-star {\n    opacity: 0.18;\n    transform: rotate(45deg) scale(0.75);\n  }\n\n  .aur-orb-layer[data-open=\"true\"] .aur-orb-close-mark {\n    opacity: 1;\n    transform: scale(1) rotate(0deg);\n  }\n\n  .aur-orb-core-pulse {\n    transform-origin: 32px 32px;\n    animation: aurCoreBreathe 3.6s ease-in-out infinite;\n  }\n\n  .aur-orb-bgm-ring {\n    transform-origin: 32px 32px;\n    opacity: 0;\n    pointer-events: none;\n    transition: opacity 0.25s ease;\n  }\n\n  .aur-orb-layer[data-bgm=\"playing\"][data-open=\"false\"][data-mode=\"orb\"] .aur-orb-bgm-ring {\n    opacity: 1;\n    animation: aurBgmWave 2.4s ease-out infinite;\n  }\n\n  /* ===== 3. 轻量命令回执条 ===== */\n  .aur-toast {\n    position: absolute;\n    left: 50%;\n    bottom: 72px;\n    transform: translate(-50%, 10px);\n    max-width: min(360px, calc(100% - 28px));\n    padding: 10px 14px;\n    border-radius: 6px;\n    background: linear-gradient(180deg, rgba(40, 23, 13, 0.96) 0%, rgba(22, 12, 7, 0.98) 100%);\n    border: 1px solid rgba(242, 203, 122, 0.62);\n    box-shadow: 0 10px 26px rgba(0, 0, 0, 0.72), inset 0 0 0 1px rgba(120, 76, 28, 0.45);\n    color: var(--aur-cream);\n    font-size: 12.5px;\n    line-height: 1.5;\n    opacity: 0;\n    pointer-events: none;\n    z-index: 820;\n    transition: opacity 0.18s ease, transform 0.2s cubic-bezier(0.22, 1, 0.36, 1);\n  }\n\n  .aur-toast[data-show=\"true\"] {\n    opacity: 1;\n    transform: translate(-50%, 0);\n    pointer-events: auto;\n  }\n\n  .aur-toast-head {\n    display: flex;\n    align-items: center;\n    justify-content: space-between;\n    gap: 10px;\n    margin-bottom: 3px;\n  }\n\n  .aur-toast-title {\n    font-family: var(--aur-font);\n    font-weight: 700;\n    color: var(--aur-brass-hi);\n    font-size: 13px;\n  }\n\n  .aur-toast-close {\n    appearance: none;\n    border: none;\n    background: transparent;\n    color: var(--aur-cream-dim);\n    font-size: 14px;\n    cursor: pointer;\n    padding: 0 2px;\n    line-height: 1;\n  }\n\n  .aur-toast-close:hover {\n    color: var(--aur-brass-bright);\n  }\n\n  .aur-toast-desc {\n    color: var(--aur-cream-soft);\n    font-size: 12px;\n  }\n\n  @keyframes aurOrbSlowSpin {\n    from { transform: rotate(0deg); }\n    to   { transform: rotate(360deg); }\n  }\n\n  @keyframes aurCoreBreathe {\n    0%, 100% { opacity: 0.78; transform: scale(0.96); }\n    50%      { opacity: 1;    transform: scale(1.04); }\n  }\n\n  @keyframes aurBgmWave {\n    0%   { opacity: 0.72; transform: scale(1); }\n    100% { opacity: 0;    transform: scale(1.36); }\n  }\n\n  @keyframes aurTabPulse {\n    0%, 100% { opacity: 0.72; box-shadow: 0 0 6px rgba(111, 211, 255, 0.45); }\n    50%      { opacity: 1;    box-shadow: 0 0 12px rgba(255, 226, 140, 0.92); }\n  }\n\n  /* Reduced Motion */\n  #aurFloatingOrbRoot[data-reduced-motion=\"true\"] .aur-orb-ring-outer,\n  #aurFloatingOrbRoot[data-reduced-motion=\"true\"] .aur-orb-core-pulse,\n  #aurFloatingOrbRoot[data-reduced-motion=\"true\"] .aur-orb-bgm-ring,\n  #aurFloatingOrbRoot[data-reduced-motion=\"true\"] .aur-tab-core {\n    animation: none !important;\n  }\n\n  #aurFloatingOrbRoot[data-reduced-motion=\"true\"] .aur-orb-anchor,\n  #aurFloatingOrbRoot[data-reduced-motion=\"true\"] .aur-dial,\n  #aurFloatingOrbRoot[data-reduced-motion=\"true\"] .aur-dial-item,\n  #aurFloatingOrbRoot[data-reduced-motion=\"true\"] .aur-dial-needle,\n  #aurFloatingOrbRoot[data-reduced-motion=\"true\"] .aur-orb-btn,\n  #aurFloatingOrbRoot[data-reduced-motion=\"true\"] .aur-orb-visual,\n  #aurFloatingOrbRoot[data-reduced-motion=\"true\"] .aur-side-tab,\n  #aurFloatingOrbRoot[data-reduced-motion=\"true\"] .aur-orb-star,\n  #aurFloatingOrbRoot[data-reduced-motion=\"true\"] .aur-orb-close-mark,\n  #aurFloatingOrbRoot[data-reduced-motion=\"true\"] .aur-orb-backdrop {\n    transition-duration: 1ms !important;\n    transition-delay: 0ms !important;\n  }\n\n  @media (prefers-reduced-motion: reduce) {\n    .aur-orb-ring-outer,\n    .aur-orb-core-pulse,\n    .aur-orb-bgm-ring,\n    .aur-tab-core,\n    .aur-map-player-pulse,\n    .aur-map-fog-drift {\n      animation: none !important;\n    }\n    .aur-orb-anchor,\n    .aur-dial,\n    .aur-dial-item,\n    .aur-dial-needle,\n    .aur-orb-btn,\n    .aur-orb-visual,\n    .aur-side-tab,\n    .aur-orb-star,\n    .aur-orb-close-mark,\n    .aur-orb-backdrop,\n    .aur-map-overlay,\n    .aur-map-drawer,\n    .aur-map-marker {\n      transition-duration: 1ms !important;\n      transition-delay: 0ms !important;\n    }\n  }\n\n  /* =========================================================================\n     世界地图交互浮窗（古铜羊皮纸海图 + 矢量叠加层 + 双页签抽屉）\n     ========================================================================= */\n  .aur-map-overlay {\n    position: absolute;\n    inset: 0;\n    z-index: 780;\n    display: flex;\n    align-items: center;\n    justify-content: center;\n    padding: 16px;\n    background: rgba(7, 5, 4, 0.78);\n    backdrop-filter: blur(4px);\n    opacity: 0;\n    pointer-events: none;\n    transition: opacity 0.2s ease;\n  }\n\n  .aur-map-overlay[data-open=\"true\"] {\n    opacity: 1;\n    pointer-events: auto;\n  }\n\n  .aur-map-overlay[hidden] {\n    display: none !important;\n  }\n\n  .aur-map-dialog {\n    position: relative;\n    width: 100%;\n    height: 100%;\n    max-width: 1240px;\n    max-height: 780px;\n    display: flex;\n    flex-direction: column;\n    overflow: hidden;\n    border-radius: 10px;\n    background: linear-gradient(180deg, #1d120a 0%, #130b06 100%);\n    border: 1.5px solid rgba(214, 166, 86, 0.62);\n    box-shadow:\n      0 20px 56px rgba(0, 0, 0, 0.78),\n      inset 0 0 0 1px rgba(255, 240, 194, 0.14);\n  }\n\n  /* 顶部栏 */\n  .aur-map-header {\n    flex: 0 0 auto;\n    display: flex;\n    align-items: center;\n    justify-content: space-between;\n    gap: 10px;\n    padding: 9px 14px;\n    background: linear-gradient(180deg, #2a180d 0%, #1b0f08 100%);\n    border-bottom: 1px solid rgba(193, 141, 67, 0.36);\n    min-width: 0;\n  }\n\n  .aur-map-title-group {\n    display: flex;\n    align-items: center;\n    gap: 10px;\n    min-width: 0;\n  }\n\n  .aur-map-emblem {\n    width: 24px;\n    height: 24px;\n    flex: 0 0 auto;\n    display: grid;\n    place-items: center;\n    border-radius: 50%;\n    background: radial-gradient(circle at 38% 34%, #356799, #101f36);\n    border: 1.2px solid #e7ba66;\n  }\n\n  .aur-map-heading {\n    font-family: var(--aur-font);\n    font-size: 15px;\n    font-weight: 700;\n    color: var(--aur-brass-bright);\n    letter-spacing: 0.05em;\n    white-space: nowrap;\n  }\n\n  .aur-map-world-pill {\n    font-size: 12px;\n    color: var(--aur-cream-soft);\n    background: rgba(16, 26, 42, 0.75);\n    border: 1px solid rgba(193, 141, 67, 0.32);\n    border-radius: 999px;\n    padding: 3px 10px;\n    overflow: hidden;\n    text-overflow: ellipsis;\n    white-space: nowrap;\n    max-width: 380px;\n  }\n\n  .aur-map-toolbar {\n    display: flex;\n    align-items: center;\n    gap: 6px;\n    flex-shrink: 0;\n  }\n\n  .aur-map-chip {\n    appearance: none;\n    border: 1px solid rgba(193, 141, 67, 0.42);\n    background: rgba(38, 22, 12, 0.9);\n    color: var(--aur-cream-soft);\n    font-size: 12px;\n    font-family: inherit;\n    padding: 4px 9px;\n    border-radius: 5px;\n    cursor: pointer;\n    white-space: nowrap;\n    transition: border-color 0.14s, background 0.14s, color 0.14s;\n  }\n\n  .aur-map-chip:hover {\n    border-color: var(--aur-brass-hi);\n    color: var(--aur-brass-bright);\n  }\n\n  .aur-map-chip[aria-pressed=\"true\"] {\n    background: linear-gradient(180deg, #6d471f 0%, #44280f 100%);\n    border-color: var(--aur-brass-bright);\n    color: #fff9ea;\n  }\n\n  .aur-map-close {\n    appearance: none;\n    width: 30px;\n    height: 30px;\n    border-radius: 6px;\n    border: 1px solid rgba(193, 141, 67, 0.48);\n    background: rgba(45, 24, 13, 0.95);\n    color: var(--aur-brass-hi);\n    font-size: 18px;\n    line-height: 1;\n    cursor: pointer;\n    display: grid;\n    place-items: center;\n    transition: background 0.14s, border-color 0.14s, color 0.14s;\n  }\n\n  .aur-map-close:hover {\n    background: #5c3217;\n    border-color: var(--aur-brass-bright);\n    color: #fff;\n  }\n\n  .aur-map-chip:focus-visible,\n  .aur-map-close:focus-visible,\n  .aur-map-ctrl-btn:focus-visible,\n  .aur-map-tab:focus-visible,\n  .aur-map-marker:focus-visible,\n  .aur-map-jump-btn:focus-visible {\n    outline: 2px solid #fff2c6;\n    outline-offset: 2px;\n  }\n\n  /* 主体分割：左图舞台 + 右侧双页签抽屉 */\n  .aur-map-body {\n    position: relative;\n    flex: 1 1 auto;\n    min-height: 0;\n    display: flex;\n    overflow: hidden;\n  }\n\n  .aur-map-viewport {\n    position: relative;\n    flex: 1 1 auto;\n    min-width: 0;\n    min-height: 0;\n    overflow: hidden;\n    background:\n      radial-gradient(circle at 50% 45%, #1d2c36 0%, #0e161d 72%, #090d11 100%);\n    touch-action: none;\n    user-select: none;\n    cursor: grab;\n  }\n\n  .aur-map-viewport[data-panning=\"true\"] {\n    cursor: grabbing;\n  }\n\n  .aur-map-stage {\n    position: absolute;\n    inset: 0;\n    pointer-events: none;\n    overflow: hidden;\n  }\n\n  .aur-map-canvas {\n    position: absolute;\n    inset: 0;\n    width: 100%;\n    height: 100%;\n    display: block;\n    pointer-events: none;\n  }\n\n  .aur-map-img {\n    position: absolute;\n    top: 0;\n    left: 0;\n    width: 1px;\n    height: 1px;\n    opacity: 0;\n    pointer-events: none;\n    user-select: none;\n    -webkit-user-drag: none;\n  }\n\n  .aur-map-svg {\n    position: absolute;\n    inset: 0;\n    width: 100%;\n    height: 100%;\n    pointer-events: none;\n    overflow: hidden;\n  }\n\n  .aur-map-pin-overlay {\n    position: absolute;\n    inset: 0;\n    overflow: hidden;\n    pointer-events: none;\n    z-index: 15;\n  }\n\n  .aur-map-routes[data-visible=\"false\"] {\n    opacity: 0;\n  }\n\n  .aur-map-route-land {\n    fill: none;\n    stroke: rgba(255, 226, 156, 0.8);\n    stroke-width: 2.2;\n    stroke-dasharray: 8 6;\n    stroke-linecap: round;\n    vector-effect: non-scaling-stroke;\n  }\n\n  .aur-map-route-sea {\n    fill: none;\n    stroke: rgba(154, 232, 245, 0.8);\n    stroke-width: 2;\n    stroke-dasharray: 5 7;\n    stroke-linecap: round;\n    vector-effect: non-scaling-stroke;\n  }\n\n  .aur-map-route-hazard {\n    fill: none;\n    stroke: rgba(226, 118, 122, 0.78);\n    stroke-width: 2.1;\n    stroke-dasharray: 4 6;\n    stroke-linecap: round;\n    vector-effect: non-scaling-stroke;\n  }\n\n  .aur-map-route-fog {\n    fill: none;\n    stroke: rgba(228, 238, 244, 0.56);\n    stroke-width: 1.8;\n    stroke-dasharray: 3 8;\n    stroke-linecap: round;\n    vector-effect: non-scaling-stroke;\n  }\n\n  .aur-map-fog-drift {\n    opacity: 0.9;\n  }\n\n  @keyframes aurFogDrift {\n    0%   { opacity: 0.78; transform: translate(0px, 0px) scale(1); }\n    100% { opacity: 0.96; transform: translate(-8px, -5px) scale(1.04); }\n  }\n\n  @keyframes aurPlayerPulse {\n    0%   { transform: scale(0.95); opacity: 0.92; }\n    100% { transform: scale(1.85); opacity: 0; }\n  }\n\n  .aur-map-markers {\n    position: absolute;\n    inset: 0;\n    pointer-events: none;\n  }\n\n  /* 通用标点基类（统一缓存尺寸 + 整数像素 translate3d，兼顾 GPU 零重排与 1:1 字体/图标高清） */\n  .aur-map-marker {\n    position: absolute;\n    top: 0;\n    left: 0;\n    pointer-events: auto;\n    appearance: none;\n    border: none;\n    background: none;\n    padding: 0;\n    font-family: var(--aur-font-ui);\n    cursor: pointer;\n    transition: opacity 0.16s ease, filter 0.14s ease;\n    -webkit-font-smoothing: auto;\n  }\n\n  .aur-map-marker:hover {\n    z-index: 25 !important;\n    filter: brightness(1.12);\n  }\n\n  /* 第一级：10 大区古铜建筑徽章名牌 */\n  .aur-region-pin {\n    z-index: 8;\n    display: inline-flex;\n    align-items: center;\n    gap: 6px;\n    padding: 3px 10px 3px 5px;\n    border-radius: 6px;\n    background: linear-gradient(180deg, rgba(32, 20, 12, 0.94) 0%, rgba(18, 11, 7, 0.96) 100%);\n    border: 1px solid rgba(226, 182, 102, 0.82);\n    box-shadow: 0 3px 8px rgba(0, 0, 0, 0.65), inset 0 1px 0 rgba(255, 240, 200, 0.2);\n    color: #fff4de;\n    font-family: var(--aur-font-ui);\n    font-size: 12.5px;\n    font-weight: 700;\n    letter-spacing: 0.04em;\n    white-space: nowrap;\n    text-shadow: 0 1px 1px #000;\n  }\n\n  .aur-region-crest {\n    width: 26px;\n    height: 26px;\n    flex: 0 0 auto;\n    object-fit: contain;\n    filter: drop-shadow(0 1px 2px rgba(0, 0, 0, 0.75));\n    pointer-events: none;\n  }\n\n  .aur-map-viewport.is-perf-map .aur-region-crest {\n    width: 22px;\n    height: 22px;\n    filter: none;\n  }\n\n  .aur-region-pin[data-selected=\"true\"] {\n    border-color: #fff2c6;\n    background: linear-gradient(180deg, rgba(84, 52, 22, 0.96) 0%, rgba(42, 24, 10, 0.98) 100%);\n    box-shadow: 0 0 0 2px rgba(255, 232, 165, 0.45), 0 5px 14px rgba(0, 0, 0, 0.75);\n  }\n\n  .aur-region-pin[data-dimmed=\"true\"] {\n    opacity: 0.28;\n    pointer-events: none;\n  }\n\n  .aur-region-badge {\n    font-family: var(--aur-font-ui);\n    font-size: 10px;\n    font-weight: 700;\n    padding: 1px 5px;\n    border-radius: 999px;\n    background: rgba(242, 203, 122, 0.2);\n    color: #ffe39c;\n    border: 1px solid rgba(242, 203, 122, 0.45);\n  }\n\n  /* 第二级：37 处 LOC- 手绘羊皮纸微缩建筑图章（彻底替代扁平圆底按钮） */\n  .aur-loc-pin {\n    z-index: 12;\n    display: inline-flex;\n    flex-direction: column;\n    align-items: center;\n    transform: translate(-50%, -62%);\n    transition: opacity 0.16s ease, filter 0.14s ease;\n  }\n\n  .aur-loc-pin[data-hidden=\"true\"] {\n    display: none;\n    opacity: 0;\n    pointer-events: none;\n  }\n\n  .aur-loc-pin[data-label-hidden=\"true\"] .aur-loc-label {\n    display: none;\n  }\n\n  .aur-loc-sprite-wrap {\n    position: relative;\n    width: 44px;\n    height: 44px;\n    display: grid;\n    place-items: end center;\n    transition: transform 0.15s ease, filter 0.15s ease;\n  }\n\n  .aur-loc-pin[data-kind=\"capital\"] .aur-loc-sprite-wrap {\n    width: 56px;\n    height: 56px;\n  }\n\n  .aur-loc-pin[data-loc-id=\"LOC-12a\"] .aur-loc-sprite-wrap {\n    width: 60px;\n    height: 60px;\n  }\n\n  .aur-loc-sprite {\n    width: 100%;\n    height: 100%;\n    object-fit: contain;\n    display: block;\n    pointer-events: none;\n    user-select: none;\n    -webkit-user-drag: none;\n    filter:\n      drop-shadow(0 3px 4px rgba(18, 10, 4, 0.72))\n      drop-shadow(0 0 1px rgba(255, 240, 204, 0.3));\n  }\n\n  .aur-loc-pin:hover .aur-loc-sprite-wrap {\n    transform: translateY(-2px) scale(1.06);\n  }\n\n  .aur-loc-pin:hover .aur-loc-sprite {\n    filter:\n      drop-shadow(0 0 8px rgba(255, 224, 134, 0.88))\n      drop-shadow(0 4px 6px rgba(18, 10, 4, 0.82));\n  }\n\n  .aur-loc-pin[data-selected=\"true\"] .aur-loc-sprite {\n    filter:\n      drop-shadow(0 0 10px rgba(255, 232, 152, 0.98))\n      drop-shadow(0 0 3px rgba(255, 247, 214, 0.9))\n      drop-shadow(0 4px 6px rgba(18, 10, 4, 0.85));\n  }\n\n  .aur-loc-label {\n    margin-top: -2px;\n    font-family: var(--aur-font-ui);\n    font-size: 12px;\n    font-weight: 700;\n    letter-spacing: 0.02em;\n    color: #fff6e0;\n    background: linear-gradient(180deg, rgba(26, 16, 9, 0.93) 0%, rgba(15, 9, 5, 0.95) 100%);\n    border: 1px solid rgba(218, 174, 98, 0.68);\n    border-radius: 3px;\n    padding: 2px 7px;\n    white-space: nowrap;\n    text-shadow: 0 1px 1px #000;\n    box-shadow: 0 2px 5px rgba(0, 0, 0, 0.62);\n    line-height: 1.3;\n  }\n\n  .aur-map-viewport.is-perf-map .aur-loc-label {\n    font-size: 11px;\n    padding: 1px 5px;\n    box-shadow: none;\n  }\n\n  .aur-loc-pin[data-kind=\"capital\"] .aur-loc-label {\n    border-color: rgba(245, 207, 126, 0.82);\n    color: #fff6dc;\n  }\n\n  .aur-loc-pin[data-selected=\"true\"] .aur-loc-label {\n    background: linear-gradient(180deg, rgba(92, 56, 20, 0.96) 0%, rgba(50, 29, 10, 0.98) 100%);\n    border-color: #fff2c6;\n    color: #fffaf0;\n  }\n\n  /* 东南雾海防剧透标 */\n  .aur-fog-pin {\n    z-index: 10;\n    display: inline-flex;\n    align-items: center;\n    gap: 5px;\n    padding: 4px 10px;\n    border-radius: 999px;\n    background: rgba(24, 34, 42, 0.78);\n    border: 1px dashed rgba(206, 226, 236, 0.62);\n    color: #dcebf2;\n    font-size: 12px;\n    letter-spacing: 0.06em;\n    white-space: nowrap;\n    box-shadow: 0 2px 10px rgba(0, 0, 0, 0.45);\n  }\n\n  .aur-fog-pin[data-selected=\"true\"] {\n    border-style: solid;\n    border-color: #fff2c6;\n    background: rgba(34, 48, 60, 0.92);\n  }\n\n  /* 实时实体标：玩家 / 角色头像 / 名下产业 */\n  .aur-live-layer[data-visible=\"false\"] {\n    display: none;\n  }\n\n  .aur-player-pin {\n    z-index: 22;\n    width: 34px;\n    height: 34px;\n    display: grid;\n    place-items: center;\n    transform: translate(-50%, -155%);\n  }\n\n  .aur-player-avatar svg,\n  .aur-npc-avatar svg {\n    shape-rendering: crispEdges;\n    image-rendering: pixelated;\n  }\n\n  .aur-player-pin::after {\n    content: \"\";\n    position: absolute;\n    left: 50%;\n    top: calc(100% + 1px);\n    transform: translateX(-50%);\n    width: 0;\n    height: 0;\n    border-left: 5px solid transparent;\n    border-right: 5px solid transparent;\n    border-top: 7px solid #fff2c6;\n    filter: drop-shadow(0 2px 3px rgba(0, 0, 0, 0.7));\n    pointer-events: none;\n  }\n\n  .aur-map-player-pulse {\n    position: absolute;\n    inset: -5px;\n    border-radius: 50%;\n    border: 2px solid #ffe08a;\n    animation: aurPlayerPulse 2.1s cubic-bezier(0.2, 0.6, 0.35, 1) infinite;\n    pointer-events: none;\n  }\n\n  .aur-player-avatar {\n    position: relative;\n    width: 32px;\n    height: 32px;\n    border-radius: 50%;\n    overflow: hidden;\n    border: 2.2px solid #fff2c6;\n    background: #142238;\n    box-shadow: 0 0 12px rgba(255, 215, 108, 0.75), 0 3px 8px rgba(0, 0, 0, 0.8);\n  }\n\n  .aur-player-tag {\n    position: absolute;\n    bottom: calc(100% + 3px);\n    left: 50%;\n    transform: translateX(-50%);\n    padding: 0 5px;\n    border-radius: 3px;\n    background: linear-gradient(180deg, #9d6822, #5f390e);\n    border: 1px solid #fff1c2;\n    color: #fffaf0;\n    font-size: 10px;\n    font-weight: 700;\n    white-space: nowrap;\n    box-shadow: 0 2px 5px rgba(0, 0, 0, 0.7);\n  }\n\n  .aur-npc-pin {\n    z-index: 18;\n    width: 26px;\n    height: 26px;\n    border-radius: 50%;\n    overflow: visible;\n    display: grid;\n    place-items: center;\n  }\n\n  .aur-npc-avatar {\n    width: 26px;\n    height: 26px;\n    border-radius: 50%;\n    overflow: hidden;\n    background: #1a120d;\n    border: 2px solid #c9a060;\n    box-shadow: 0 2px 7px rgba(0, 0, 0, 0.78);\n  }\n\n  .aur-npc-pin[data-stance=\"同行\"] .aur-npc-avatar { border-color: #ffd978; }\n  .aur-npc-pin[data-stance=\"友方\"] .aur-npc-avatar { border-color: #79d89c; }\n  .aur-npc-pin[data-stance=\"中立\"] .aur-npc-avatar { border-color: #d6b685; }\n  .aur-npc-pin[data-stance=\"敌对\"] .aur-npc-avatar { border-color: #ef6a6a; }\n  .aur-npc-pin[data-stance=\"离场\"] .aur-npc-avatar { border-color: #9cb4c9; }\n\n  .aur-npc-count {\n    position: absolute;\n    right: -6px;\n    bottom: -4px;\n    min-width: 15px;\n    height: 15px;\n    padding: 0 3px;\n    border-radius: 999px;\n    background: #24130a;\n    border: 1px solid #f2cb7a;\n    color: #fff2c6;\n    font-size: 9px;\n    font-weight: 700;\n    display: grid;\n    place-items: center;\n  }\n\n  .aur-biz-pin {\n    z-index: 16;\n    width: 22px;\n    height: 22px;\n    border-radius: 5px;\n    display: grid;\n    place-items: center;\n    background: linear-gradient(180deg, #5c3a14 0%, #2c1808 100%);\n    border: 1.5px solid #f3ca78;\n    color: #fff2c6;\n    box-shadow: 0 2px 7px rgba(0, 0, 0, 0.78);\n  }\n\n  .aur-biz-pin[data-finance=\"盈余\"] { border-color: #ffd978; color: #fff4cc; }\n  .aur-biz-pin[data-finance=\"持平\"] { border-color: #9dc6d8; color: #dff2fa; }\n  .aur-biz-pin[data-finance=\"吃紧\"] { border-color: #f0a456; color: #ffe0bd; }\n  .aur-biz-pin[data-finance=\"亏损\"] { border-color: #ec6d6d; color: #ffd4d4; }\n\n  /* 地图破图诊断兜底 */\n  .aur-map-error {\n    position: absolute;\n    inset: 16px;\n    z-index: 30;\n    display: none;\n    flex-direction: column;\n    align-items: center;\n    justify-content: center;\n    gap: 10px;\n    padding: 20px;\n    text-align: center;\n    background: rgba(20, 12, 8, 0.94);\n    border: 1px solid rgba(230, 120, 100, 0.55);\n    border-radius: 8px;\n    color: var(--aur-cream);\n  }\n\n  .aur-map-error[data-show=\"true\"] {\n    display: flex;\n  }\n\n  /* 舞台左下角图例 & 右下角缩放控件 */\n  .aur-map-legend {\n    position: absolute;\n    left: 12px;\n    bottom: 12px;\n    z-index: 26;\n    display: flex;\n    align-items: center;\n    gap: 10px;\n    padding: 5px 10px;\n    border-radius: 6px;\n    background: rgba(18, 11, 7, 0.86);\n    border: 1px solid rgba(193, 141, 67, 0.36);\n    font-size: 11px;\n    color: var(--aur-cream-soft);\n    pointer-events: none;\n  }\n\n  .aur-legend-item {\n    display: inline-flex;\n    align-items: center;\n    gap: 4px;\n  }\n\n  .aur-legend-dot {\n    width: 8px;\n    height: 8px;\n    border-radius: 50%;\n    display: inline-block;\n  }\n\n  .aur-map-controls {\n    position: absolute;\n    right: 12px;\n    bottom: 12px;\n    z-index: 26;\n    display: flex;\n    align-items: center;\n    gap: 4px;\n    padding: 4px;\n    border-radius: 8px;\n    background: rgba(18, 11, 7, 0.9);\n    border: 1px solid rgba(193, 141, 67, 0.45);\n    box-shadow: 0 4px 14px rgba(0, 0, 0, 0.55);\n  }\n\n  .aur-map-zoom-val {\n    min-width: 44px;\n    text-align: center;\n    font-size: 11px;\n    color: var(--aur-brass-hi);\n    font-variant-numeric: tabular-nums;\n  }\n\n  .aur-map-ctrl-btn {\n    appearance: none;\n    min-width: 32px;\n    height: 30px;\n    padding: 0 7px;\n    border-radius: 5px;\n    border: 1px solid rgba(193, 141, 67, 0.36);\n    background: rgba(45, 27, 15, 0.9);\n    color: var(--aur-cream);\n    font-size: 12px;\n    font-family: inherit;\n    cursor: pointer;\n    display: inline-flex;\n    align-items: center;\n    justify-content: center;\n    transition: border-color 0.14s, background 0.14s;\n  }\n\n  .aur-map-ctrl-btn:hover {\n    border-color: var(--aur-brass-bright);\n    background: #5b3719;\n    color: #fff;\n  }\n\n  /* 右侧双页签抽屉 */\n  .aur-map-drawer {\n    flex: 0 0 344px;\n    width: 344px;\n    min-width: 0;\n    display: flex;\n    flex-direction: column;\n    background: linear-gradient(180deg, #21130b 0%, #160c07 100%);\n    border-left: 1px solid rgba(193, 141, 67, 0.38);\n    overflow: hidden;\n    transition: width 0.2s ease, flex-basis 0.2s ease, transform 0.22s ease;\n  }\n\n  .aur-map-drawer[data-collapsed=\"true\"] {\n    flex-basis: 0;\n    width: 0;\n    border-left-width: 0;\n  }\n\n  .aur-drawer-head {\n    flex: 0 0 auto;\n    padding: 12px 14px 10px;\n    border-bottom: 1px solid rgba(193, 141, 67, 0.26);\n    background: rgba(34, 20, 11, 0.65);\n  }\n\n  .aur-drawer-crumb-row {\n    display: flex;\n    align-items: center;\n    justify-content: space-between;\n    gap: 8px;\n    margin-bottom: 4px;\n  }\n\n  .aur-drawer-crumb {\n    appearance: none;\n    border: none;\n    background: none;\n    padding: 0;\n    color: var(--aur-brass-hi);\n    font-size: 11px;\n    cursor: pointer;\n    font-family: inherit;\n  }\n\n  .aur-drawer-crumb:hover {\n    text-decoration: underline;\n  }\n\n  .aur-drawer-title-row {\n    display: flex;\n    align-items: center;\n    gap: 10px;\n  }\n\n  .aur-drawer-crest {\n    width: 46px;\n    height: 46px;\n    flex: 0 0 auto;\n    object-fit: contain;\n    filter: drop-shadow(0 2px 5px rgba(0, 0, 0, 0.72));\n  }\n\n  .aur-drawer-crest[hidden] {\n    display: none !important;\n  }\n\n  .aur-drawer-title-col {\n    min-width: 0;\n    flex: 1 1 auto;\n  }\n\n  .aur-drawer-title {\n    font-family: var(--aur-font);\n    font-size: 17px;\n    font-weight: 700;\n    color: var(--aur-brass-bright);\n    line-height: 1.3;\n    min-width: 0;\n    word-break: break-word;\n  }\n\n  .aur-drawer-sub {\n    margin-top: 3px;\n    font-size: 12px;\n    color: var(--aur-cream-dim);\n  }\n\n  .aur-map-tabs {\n    flex: 0 0 auto;\n    display: grid;\n    grid-template-columns: 1fr 1fr;\n    border-bottom: 1px solid rgba(193, 141, 67, 0.28);\n    background: rgba(16, 9, 6, 0.65);\n  }\n\n  .aur-map-tab {\n    appearance: none;\n    border: none;\n    border-bottom: 2px solid transparent;\n    background: none;\n    padding: 9px 10px;\n    color: var(--aur-cream-dim);\n    font-size: 13px;\n    font-weight: 600;\n    font-family: inherit;\n    cursor: pointer;\n    display: inline-flex;\n    align-items: center;\n    justify-content: center;\n    gap: 6px;\n    transition: color 0.14s, border-color 0.14s, background 0.14s;\n  }\n\n  .aur-map-tab:hover {\n    color: var(--aur-cream);\n  }\n\n  .aur-map-tab[aria-selected=\"true\"] {\n    color: var(--aur-brass-bright);\n    border-bottom-color: var(--aur-brass-hi);\n    background: rgba(193, 141, 67, 0.12);\n  }\n\n  .aur-tab-badge {\n    font-size: 10px;\n    padding: 1px 6px;\n    border-radius: 999px;\n    background: rgba(242, 203, 122, 0.2);\n    color: #ffe39c;\n  }\n\n  .aur-drawer-body {\n    flex: 1 1 auto;\n    min-height: 0;\n    overflow-y: auto;\n    padding: 12px 14px 16px;\n    display: flex;\n    flex-direction: column;\n    gap: 12px;\n    scrollbar-width: thin;\n    scrollbar-color: rgba(193, 141, 67, 0.45) transparent;\n  }\n\n  .aur-drawer-body[hidden] {\n    display: none !important;\n  }\n\n  .aur-drawer-tags {\n    display: flex;\n    flex-wrap: wrap;\n    gap: 6px;\n  }\n\n  .aur-drawer-tag {\n    font-size: 11px;\n    padding: 2px 8px;\n    border-radius: 4px;\n    background: rgba(193, 141, 67, 0.14);\n    border: 1px solid rgba(193, 141, 67, 0.34);\n    color: #f3dca8;\n  }\n\n  .aur-drawer-prose {\n    font-size: 13px;\n    line-height: 1.68;\n    color: var(--aur-cream);\n  }\n\n  .aur-drawer-meta-grid {\n    display: grid;\n    grid-template-columns: 1fr;\n    gap: 6px;\n    padding: 9px 10px;\n    border-radius: 6px;\n    background: rgba(12, 8, 5, 0.56);\n    border: 1px solid rgba(193, 141, 67, 0.24);\n    font-size: 12px;\n  }\n\n  .aur-drawer-meta-row {\n    display: flex;\n    justify-content: space-between;\n    gap: 8px;\n  }\n\n  .aur-drawer-meta-k {\n    color: var(--aur-cream-dim);\n    flex: 0 0 auto;\n  }\n\n  .aur-drawer-meta-v {\n    color: var(--aur-cream);\n    text-align: right;\n  }\n\n  .aur-drawer-sec-title {\n    font-size: 12px;\n    font-weight: 700;\n    color: var(--aur-brass-hi);\n    letter-spacing: 0.04em;\n    margin-bottom: 6px;\n  }\n\n  .aur-jump-list {\n    display: flex;\n    flex-direction: column;\n    gap: 6px;\n  }\n\n  .aur-map-jump-btn {\n    appearance: none;\n    width: 100%;\n    text-align: left;\n    padding: 8px 10px;\n    border-radius: 6px;\n    border: 1px solid rgba(193, 141, 67, 0.28);\n    background: rgba(34, 21, 13, 0.72);\n    color: var(--aur-cream);\n    font-family: inherit;\n    font-size: 12px;\n    cursor: pointer;\n    display: flex;\n    align-items: center;\n    justify-content: space-between;\n    gap: 8px;\n    transition: border-color 0.14s, background 0.14s;\n  }\n\n  .aur-map-jump-btn:hover {\n    border-color: var(--aur-brass-hi);\n    background: rgba(62, 37, 18, 0.86);\n  }\n\n  .aur-jump-name {\n    font-weight: 600;\n    color: #fbf0d8;\n  }\n\n  .aur-jump-meta {\n    font-size: 11px;\n    color: var(--aur-cream-dim);\n    display: flex;\n    align-items: center;\n    gap: 5px;\n    flex-shrink: 0;\n  }\n\n  /* 地区动态卡片 */\n  .aur-live-banner {\n    padding: 9px 11px;\n    border-radius: 6px;\n    background: linear-gradient(135deg, rgba(114, 73, 24, 0.34), rgba(24, 42, 68, 0.42));\n    border: 1px solid rgba(242, 203, 122, 0.56);\n    font-size: 12px;\n    color: #fff2cf;\n    display: flex;\n    align-items: center;\n    gap: 9px;\n  }\n\n  .aur-live-card {\n    padding: 9px 10px;\n    border-radius: 7px;\n    background: rgba(15, 10, 7, 0.68);\n    border: 1px solid rgba(193, 141, 67, 0.28);\n    display: flex;\n    flex-direction: column;\n    gap: 6px;\n  }\n\n  .aur-live-card-top {\n    display: flex;\n    align-items: center;\n    gap: 9px;\n    min-width: 0;\n  }\n\n  .aur-live-card-avatar {\n    width: 36px;\n    height: 36px;\n    border-radius: 6px;\n    overflow: hidden;\n    flex: 0 0 auto;\n    border: 1.5px solid rgba(231, 186, 102, 0.65);\n    background: #140e0a;\n  }\n\n  .aur-live-card-info {\n    flex: 1 1 auto;\n    min-width: 0;\n  }\n\n  .aur-live-card-name-row {\n    display: flex;\n    align-items: center;\n    gap: 6px;\n    flex-wrap: wrap;\n  }\n\n  .aur-live-card-name {\n    font-size: 13px;\n    font-weight: 700;\n    color: var(--aur-brass-bright);\n  }\n\n  .aur-live-pill {\n    font-size: 10px;\n    padding: 1px 6px;\n    border-radius: 999px;\n    border: 1px solid rgba(193, 141, 67, 0.4);\n    background: rgba(48, 29, 15, 0.85);\n    color: #f3dca8;\n  }\n\n  .aur-live-pill[data-tone=\"good\"] { border-color: rgba(121, 216, 156, 0.6); color: #9ceab8; background: rgba(20, 52, 34, 0.72); }\n  .aur-live-pill[data-tone=\"warn\"] { border-color: rgba(240, 164, 86, 0.65); color: #ffd4a3; background: rgba(66, 36, 12, 0.72); }\n  .aur-live-pill[data-tone=\"bad\"]  { border-color: rgba(239, 106, 106, 0.65); color: #ffc6c6; background: rgba(68, 20, 20, 0.72); }\n\n  .aur-live-card-desc {\n    font-size: 12px;\n    line-height: 1.55;\n    color: var(--aur-cream-soft);\n  }\n\n  .aur-live-card-note {\n    font-size: 11px;\n    line-height: 1.5;\n    color: var(--aur-cream-dim);\n    border-top: 1px dashed rgba(193, 141, 67, 0.22);\n    padding-top: 5px;\n  }\n\n  .aur-rumor-list {\n    margin: 0;\n    padding-left: 16px;\n    display: flex;\n    flex-direction: column;\n    gap: 6px;\n    font-size: 12px;\n    line-height: 1.55;\n    color: var(--aur-cream-soft);\n  }\n\n  .aur-news-head-row {\n    display: flex;\n    align-items: center;\n    justify-content: space-between;\n    gap: 8px;\n    flex-wrap: wrap;\n    margin-bottom: 6px;\n  }\n\n  .aur-news-filter-group {\n    display: inline-flex;\n    align-items: center;\n    gap: 4px;\n  }\n\n  .aur-news-filter-btn {\n    appearance: none;\n    border: 1px solid rgba(193, 141, 67, 0.36);\n    background: rgba(24, 15, 9, 0.72);\n    color: var(--aur-cream-dim);\n    border-radius: 999px;\n    padding: 2px 7px;\n    font-size: 10.5px;\n    line-height: 1.3;\n    cursor: pointer;\n    transition: background 0.14s ease, border-color 0.14s ease, color 0.14s ease;\n  }\n\n  .aur-news-filter-btn[aria-pressed=\"true\"] {\n    border-color: rgba(242, 203, 122, 0.78);\n    background: rgba(88, 56, 22, 0.85);\n    color: #fff2ce;\n    font-weight: 600;\n  }\n\n  .aur-news-list {\n    display: flex;\n    flex-direction: column;\n    gap: 8px;\n  }\n\n  .aur-news-card {\n    display: flex;\n    flex-direction: column;\n    gap: 5px;\n    padding: 8px 10px;\n    border-radius: 7px;\n    border: 1px solid rgba(193, 141, 67, 0.34);\n    background: linear-gradient(180deg, rgba(32, 21, 13, 0.86) 0%, rgba(19, 12, 8, 0.92) 100%);\n  }\n\n  .aur-news-card[data-kind=\"character\"] {\n    border-color: rgba(114, 198, 184, 0.42);\n    background: linear-gradient(180deg, rgba(19, 32, 30, 0.86) 0%, rgba(13, 21, 21, 0.92) 100%);\n  }\n\n  .aur-news-card[data-local=\"true\"] {\n    box-shadow: inset 2px 0 0 #f2cb7a;\n  }\n\n  .aur-news-meta-row {\n    display: flex;\n    align-items: center;\n    gap: 5px;\n    flex-wrap: wrap;\n  }\n\n  .aur-news-kind {\n    font-size: 10px;\n    font-weight: 700;\n    padding: 1px 6px;\n    border-radius: 999px;\n    border: 1px solid rgba(242, 203, 122, 0.55);\n    background: rgba(84, 52, 18, 0.78);\n    color: #ffe4a8;\n  }\n\n  .aur-news-card[data-kind=\"character\"] .aur-news-kind {\n    border-color: rgba(124, 216, 198, 0.58);\n    background: rgba(20, 62, 56, 0.78);\n    color: #b7f5e8;\n  }\n\n  .aur-news-local-tag {\n    font-size: 10px;\n    padding: 1px 5px;\n    border-radius: 999px;\n    border: 1px solid rgba(255, 224, 138, 0.52);\n    background: rgba(108, 72, 20, 0.65);\n    color: #fff0c2;\n  }\n\n  .aur-news-loc-btn {\n    margin-left: auto;\n    appearance: none;\n    border: 1px solid rgba(193, 141, 67, 0.42);\n    background: rgba(42, 26, 14, 0.72);\n    color: #f3dca8;\n    border-radius: 999px;\n    padding: 1px 7px;\n    font-size: 10.5px;\n    cursor: pointer;\n    transition: border-color 0.14s ease, background 0.14s ease, color 0.14s ease;\n  }\n\n  .aur-news-loc-btn:hover {\n    border-color: #ffe4a8;\n    background: rgba(94, 58, 24, 0.9);\n    color: #fff6dc;\n  }\n\n  .aur-news-body {\n    font-size: 12px;\n    line-height: 1.56;\n    color: var(--aur-cream-soft);\n  }\n\n  .aur-empty-box {\n    padding: 12px;\n    border-radius: 6px;\n    border: 1px dashed rgba(193, 141, 67, 0.3);\n    background: rgba(12, 8, 5, 0.42);\n    font-size: 12px;\n    color: var(--aur-cream-dim);\n    text-align: center;\n    line-height: 1.6;\n  }\n\n  /* 窄栏 & 手机端适配：抽屉切换为底部可展开面板，避免挤占地图交互面积 */\n  #aurFloatingOrbRoot[data-vp=\"narrow\"] .aur-map-overlay,\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-map-overlay {\n    padding: 6px;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"narrow\"] .aur-map-dialog,\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-map-dialog {\n    max-height: none;\n    border-radius: 8px;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"narrow\"] .aur-map-header,\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-map-header {\n    flex-wrap: wrap;\n    padding: 7px 10px;\n    gap: 6px;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-map-world-pill {\n    display: none;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"narrow\"] .aur-map-body,\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-map-body {\n    flex-direction: column;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"narrow\"] .aur-map-drawer,\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-map-drawer {\n    flex: 0 0 auto;\n    width: 100%;\n    height: 46%;\n    min-height: 210px;\n    border-left: none;\n    border-top: 1.5px solid rgba(214, 166, 86, 0.52);\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"narrow\"] .aur-map-drawer[data-collapsed=\"true\"],\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-map-drawer[data-collapsed=\"true\"] {\n    height: 0;\n    min-height: 0;\n    border-top-width: 0;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-map-legend {\n    display: none;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-map-controls {\n    right: 8px;\n    bottom: 8px;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-map-chip {\n    padding: 4px 7px;\n    font-size: 11px;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-map-overlay,\n  #aurFloatingOrbRoot[data-vp=\"narrow\"] .aur-map-overlay {\n    backdrop-filter: none;\n    background: radial-gradient(circle at 50% 45%, rgba(20, 13, 8, 0.94) 0%, rgba(7, 5, 4, 0.98) 100%);\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-region-pin {\n    font-size: 9.5px;\n    padding: 2px 5px 2px 3px;\n    gap: 3px;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-region-crest {\n    width: 15px;\n    height: 15px;\n    filter: none;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-loc-sprite-wrap {\n    width: 26px;\n    height: 26px;\n    transition: none;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-loc-pin[data-kind=\"capital\"] .aur-loc-sprite-wrap {\n    width: 32px;\n    height: 32px;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-loc-pin[data-loc-id=\"LOC-12a\"] .aur-loc-sprite-wrap {\n    width: 34px;\n    height: 34px;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-loc-sprite,\n  #aurFloatingOrbRoot[data-vp=\"narrow\"] .aur-loc-sprite {\n    filter: none;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-loc-pin[data-selected=\"true\"] .aur-loc-sprite,\n  #aurFloatingOrbRoot[data-vp=\"narrow\"] .aur-loc-pin[data-selected=\"true\"] .aur-loc-sprite {\n    filter: drop-shadow(0 0 6px rgba(255, 228, 140, 0.92));\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-loc-label {\n    font-size: 9.5px;\n    padding: 1px 4px;\n    margin-top: -2px;\n    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.65);\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-fog-pin {\n    font-size: 9.5px;\n    padding: 2px 5px;\n  }\n\n  #aurFloatingOrbRoot[data-reduced-motion=\"true\"] .aur-map-player-pulse,\n  #aurFloatingOrbRoot[data-reduced-motion=\"true\"] .aur-map-fog-drift {\n    animation: none !important;\n  }\n\n  /* =========================================================================\n     世界地图 v2 · 真实羊皮纸外框 + 国徽城标 + 高清地标 + 大陆纪事独立页\n     ========================================================================= */\n  .aur-map-overlay {\n    padding: 18px;\n    background: rgba(12, 7, 3, 0.78);\n    backdrop-filter: blur(4px);\n  }\n\n  .aur-map-dialog {\n    max-width: 1280px;\n    max-height: 820px;\n    border-radius: 0;\n    background: transparent;\n    border-style: solid;\n    border-color: transparent;\n    border-width: 28px 32px;\n    border-image-source: url('https://cdn.jsdelivr.net/gh/Suits486/aurelian-assets@main/assets/ui/opening-parchment.webp');\n    border-image-slice: 148 156 148 156 fill;\n    border-image-repeat: stretch;\n    box-shadow: none;\n    filter: drop-shadow(0 24px 48px rgba(8, 4, 1, 0.8));\n    overflow: visible;\n    color: #2c1909;\n    --map-ink: #2a1708;\n    --map-ink-mid: #53361a;\n    --map-ink-soft: #755534;\n    --map-rule: rgba(112, 72, 30, 0.36);\n    --map-rule-strong: rgba(102, 62, 22, 0.62);\n    --map-crimson: #8f2419;\n    --map-gold: #a97520;\n    --map-paper-hi: rgba(251, 243, 223, 0.88);\n    --map-paper-mid: rgba(236, 218, 181, 0.82);\n    --map-paper-lo: rgba(214, 189, 142, 0.72);\n  }\n\n  .aur-map-shell {\n    flex: 1 1 auto;\n    min-height: 0;\n    display: flex;\n    flex-direction: column;\n    overflow: hidden;\n    border-radius: 3px;\n    border: 1.5px solid var(--map-rule-strong);\n    box-shadow:\n      inset 0 0 0 1px rgba(255, 248, 230, 0.45),\n      0 2px 10px rgba(48, 26, 8, 0.18);\n    background: #d8c096;\n  }\n\n  .aur-map-dialog[data-realm=\"eden\"] .aur-map-shell {\n    background: #1c0c0f;\n    border-color: rgba(164, 48, 60, 0.7);\n  }\n\n  /* 顶部羊皮纸羊毫标题栏 */\n  .aur-map-header {\n    padding: 8px 14px;\n    gap: 12px;\n    background: linear-gradient(180deg, rgba(246, 233, 204, 0.94) 0%, rgba(226, 205, 164, 0.95) 100%);\n    border-bottom: 1.5px solid var(--map-rule-strong);\n    box-shadow: inset 0 -1px 0 rgba(255, 249, 234, 0.55);\n  }\n\n  .aur-map-dialog[data-realm=\"eden\"] .aur-map-header {\n    background: linear-gradient(180deg, rgba(48, 16, 20, 0.96) 0%, rgba(30, 10, 14, 0.98) 100%);\n    border-bottom-color: rgba(186, 54, 68, 0.6);\n    box-shadow: none;\n  }\n\n  .aur-map-emblem {\n    width: 34px;\n    height: 34px;\n    border-radius: 50%;\n    background: transparent;\n    border: none;\n    overflow: visible;\n  }\n\n  .aur-map-emblem img {\n    width: 34px;\n    height: 34px;\n    object-fit: contain;\n    display: block;\n    filter: drop-shadow(0 1px 2px rgba(40, 20, 6, 0.45));\n  }\n\n  .aur-map-heading-wrap {\n    display: flex;\n    flex-direction: column;\n    min-width: 0;\n    gap: 1px;\n  }\n\n  .aur-map-heading {\n    font-size: 16px;\n    font-weight: 800;\n    color: var(--map-ink);\n    letter-spacing: 0.08em;\n    line-height: 1.2;\n  }\n\n  .aur-map-dialog[data-realm=\"eden\"] .aur-map-heading {\n    color: #ffdce0;\n  }\n\n  .aur-map-world-pill {\n    font-size: 11px;\n    color: var(--map-ink-mid);\n    background: none;\n    border: none;\n    border-radius: 0;\n    padding: 0;\n    max-width: 320px;\n  }\n\n  .aur-map-dialog[data-realm=\"eden\"] .aur-map-world-pill {\n    color: #e4aeb4;\n  }\n\n  /* 顶部主视图切换（大陆版图 / 大陆纪事） */\n  .aur-map-page-switch {\n    display: inline-flex;\n    align-items: center;\n    padding: 2px;\n    border-radius: 6px;\n    background: rgba(122, 82, 38, 0.16);\n    border: 1px solid var(--map-rule);\n    gap: 2px;\n    flex-shrink: 0;\n  }\n\n  .aur-map-page-tab {\n    appearance: none;\n    border: 1px solid transparent;\n    background: transparent;\n    color: var(--map-ink-mid);\n    font-family: var(--aur-font);\n    font-size: 12.5px;\n    font-weight: 700;\n    letter-spacing: 0.04em;\n    padding: 4px 12px;\n    border-radius: 4px;\n    cursor: pointer;\n    display: inline-flex;\n    align-items: center;\n    gap: 6px;\n    white-space: nowrap;\n    transition: background 0.15s ease, color 0.15s ease, border-color 0.15s ease;\n  }\n\n  .aur-map-page-tab:hover {\n    color: var(--map-ink);\n    background: rgba(255, 248, 230, 0.48);\n  }\n\n  .aur-map-page-tab[aria-selected=\"true\"] {\n    background: linear-gradient(180deg, #fbf3df 0%, #ead6ae 100%);\n    color: var(--map-crimson);\n    border-color: rgba(143, 36, 25, 0.48);\n    box-shadow: 0 1px 3px rgba(48, 26, 8, 0.18);\n  }\n\n  .aur-page-tab-badge {\n    font-family: var(--aur-font-ui);\n    font-size: 10px;\n    font-weight: 800;\n    min-width: 17px;\n    height: 17px;\n    padding: 0 5px;\n    border-radius: 999px;\n    display: inline-grid;\n    place-items: center;\n    background: rgba(122, 82, 38, 0.22);\n    color: var(--map-ink);\n  }\n\n  .aur-page-tab-badge[hidden] {\n    display: none !important;\n  }\n\n  .aur-page-tab-badge[data-alert=\"true\"] {\n    background: #a4261a;\n    color: #fff6e6;\n    box-shadow: 0 0 0 2px rgba(212, 92, 64, 0.35);\n    animation: aurSealPulse 1.8s ease-in-out infinite;\n  }\n\n  @keyframes aurSealPulse {\n    0%, 100% { transform: scale(1); }\n    50% { transform: scale(1.1); }\n  }\n\n  .aur-map-dialog[data-page=\"chronicle\"] .aur-map-only-ctrl {\n    display: none !important;\n  }\n\n  .aur-map-chip {\n    border: 1px solid var(--map-rule-strong);\n    background: rgba(249, 240, 218, 0.72);\n    color: var(--map-ink-mid);\n    font-size: 12px;\n    font-weight: 600;\n    padding: 4px 9px;\n    border-radius: 4px;\n  }\n\n  .aur-map-chip:hover {\n    border-color: var(--map-ink);\n    color: var(--map-ink);\n    background: rgba(255, 250, 236, 0.92);\n  }\n\n  .aur-map-chip[aria-pressed=\"true\"] {\n    background: linear-gradient(180deg, #6e4520 0%, #4d2e13 100%);\n    border-color: #3d230c;\n    color: #fff7e4;\n  }\n\n  .aur-map-close {\n    width: 28px;\n    height: 28px;\n    border-radius: 5px;\n    border: 1px solid var(--map-rule-strong);\n    background: rgba(249, 240, 218, 0.8);\n    color: var(--map-ink);\n    font-size: 18px;\n  }\n\n  .aur-map-close:hover {\n    background: #8f2419;\n    border-color: #6a180f;\n    color: #fff6e6;\n  }\n\n  .aur-map-dialog[data-realm=\"eden\"] .aur-map-chip,\n  .aur-map-dialog[data-realm=\"eden\"] .aur-map-close,\n  .aur-map-dialog[data-realm=\"eden\"] .aur-map-page-tab {\n    background: rgba(42, 16, 20, 0.86);\n    border-color: rgba(186, 62, 74, 0.45);\n    color: #f3c6cb;\n  }\n\n  .aur-map-dialog[data-realm=\"eden\"] .aur-map-page-tab[aria-selected=\"true\"] {\n    background: rgba(142, 28, 40, 0.82);\n    color: #fff1f2;\n    border-color: #e87682;\n  }\n\n  .aur-map-body[hidden] {\n    display: none !important;\n  }\n\n  /* 地图画布：与 world-map.webp 边缘色 (#ccb48c) 无缝衔接的羊皮纸底 + 柔光暗角 */\n  .aur-map-viewport {\n    background: radial-gradient(ellipse at 50% 48%, #e2cca4 0%, #cfb68c 68%, #b99b6d 100%);\n  }\n\n  .aur-map-viewport::after {\n    content: '';\n    position: absolute;\n    inset: 0;\n    pointer-events: none;\n    z-index: 13;\n    box-shadow:\n      inset 0 0 38px rgba(72, 44, 16, 0.34),\n      inset 0 0 6px rgba(48, 28, 8, 0.38);\n  }\n\n  .aur-map-dialog[data-realm=\"eden\"] .aur-map-viewport {\n    background: radial-gradient(ellipse at 50% 48%, #261015 0%, #14080b 75%, #0a0305 100%);\n  }\n\n  /* 商路在羊皮纸上更清晰锐利 */\n  .aur-map-route-land {\n    stroke: rgba(98, 52, 18, 0.68);\n    stroke-width: 2.1;\n  }\n  .aur-map-route-sea {\n    stroke: rgba(34, 96, 128, 0.72);\n    stroke-width: 2;\n  }\n  .aur-map-route-hazard {\n    stroke: rgba(154, 34, 28, 0.74);\n    stroke-width: 2.1;\n  }\n\n  /* 第一级：10 大区国徽/城标（立式盾徽 + 羊皮纸名牌，放大后完全隐藏） */\n  .aur-region-pin {\n    z-index: 9;\n    display: inline-flex;\n    flex-direction: column;\n    align-items: center;\n    gap: 2px;\n    padding: 0;\n    border: none;\n    border-radius: 0;\n    background: none;\n    box-shadow: none;\n    color: var(--map-ink);\n    text-shadow: none;\n  }\n\n  .aur-region-crest-wrap {\n    position: relative;\n    width: 52px;\n    height: 52px;\n    display: grid;\n    place-items: center;\n    transition: transform 0.16s ease, filter 0.16s ease;\n  }\n\n  .aur-region-crest {\n    width: 52px;\n    height: 52px;\n    object-fit: contain;\n    display: block;\n    filter: drop-shadow(0 3px 4px rgba(24, 12, 3, 0.56));\n    pointer-events: none;\n  }\n\n  .aur-region-label-row {\n    display: inline-flex;\n    align-items: center;\n    gap: 4px;\n    padding: 1.5px 9px;\n    border-radius: 3px;\n    background: linear-gradient(180deg, rgba(251, 242, 218, 0.96) 0%, rgba(229, 208, 166, 0.96) 100%);\n    border: 1.5px solid #6b451e;\n    box-shadow: 0 2px 5px rgba(24, 12, 3, 0.42), inset 0 1px 0 rgba(255, 252, 242, 0.72);\n    color: #281506;\n    font-family: var(--aur-font);\n    font-size: 12px;\n    font-weight: 800;\n    letter-spacing: 0.05em;\n    white-space: nowrap;\n    line-height: 1.3;\n  }\n\n  .aur-region-pin:hover .aur-region-crest-wrap {\n    transform: translateY(-2px) scale(1.08);\n  }\n\n  .aur-region-pin:hover .aur-region-crest {\n    filter: drop-shadow(0 0 8px rgba(212, 152, 42, 0.85)) drop-shadow(0 4px 6px rgba(24, 12, 3, 0.65));\n  }\n\n  .aur-region-pin[data-selected=\"true\"] {\n    background: none;\n    box-shadow: none;\n    z-index: 18;\n  }\n\n  .aur-region-pin[data-selected=\"true\"] .aur-region-crest-wrap {\n    transform: scale(1.12);\n  }\n\n  .aur-region-pin[data-selected=\"true\"] .aur-region-crest {\n    filter: drop-shadow(0 0 10px rgba(228, 166, 48, 0.95)) drop-shadow(0 3px 6px rgba(28, 12, 3, 0.72));\n  }\n\n  .aur-region-pin[data-selected=\"true\"] .aur-region-label-row {\n    background: linear-gradient(180deg, #8f2419 0%, #68170f 100%);\n    border-color: #f3d285;\n    color: #fff6e0;\n    box-shadow: 0 0 0 2px rgba(212, 152, 42, 0.45), 0 3px 8px rgba(24, 10, 3, 0.6);\n  }\n\n  .aur-region-pin[data-dimmed=\"true\"],\n  .aur-region-pin[data-hidden=\"true\"] {\n    display: none !important;\n    opacity: 0;\n    pointer-events: none;\n  }\n\n  .aur-region-badge {\n    font-family: var(--aur-font-ui);\n    font-size: 9.5px;\n    font-weight: 800;\n    padding: 0 5px;\n    border-radius: 999px;\n    background: #8f2419;\n    color: #fff6e2;\n    border: 1px solid rgba(255, 224, 160, 0.7);\n    line-height: 1.5;\n  }\n\n  .aur-region-pin[data-selected=\"true\"] .aur-region-badge {\n    background: #f2cb72;\n    color: #2b1506;\n    border-color: #fff6dc;\n  }\n\n  /* 第二级：37 处高清手绘建筑地标（去叠层糊边，单层锐利投影） */\n  .aur-loc-pin {\n    transform: none;\n  }\n\n  .aur-loc-sprite-wrap {\n    width: 48px;\n    height: 48px;\n  }\n\n  .aur-loc-pin[data-kind=\"capital\"] .aur-loc-sprite-wrap {\n    width: 60px;\n    height: 60px;\n  }\n\n  .aur-loc-pin[data-loc-id=\"LOC-12a\"] .aur-loc-sprite-wrap {\n    width: 66px;\n    height: 66px;\n  }\n\n  .aur-loc-sprite {\n    filter: drop-shadow(0 2px 2px rgba(22, 12, 4, 0.62));\n    image-rendering: -webkit-optimize-contrast;\n  }\n\n  .aur-loc-pin:hover .aur-loc-sprite {\n    filter: drop-shadow(0 0 6px rgba(232, 174, 56, 0.9)) drop-shadow(0 2px 3px rgba(22, 12, 4, 0.72));\n  }\n\n  .aur-loc-pin[data-selected=\"true\"] .aur-loc-sprite {\n    filter: drop-shadow(0 0 8px rgba(212, 140, 28, 0.98)) drop-shadow(0 2px 4px rgba(22, 12, 4, 0.78));\n  }\n\n  .aur-loc-label {\n    margin-top: 0;\n    font-family: var(--aur-font);\n    font-size: 11.5px;\n    font-weight: 800;\n    letter-spacing: 0.03em;\n    color: #271506;\n    background: rgba(251, 243, 224, 0.95);\n    border: 1px solid rgba(108, 68, 28, 0.8);\n    border-radius: 3px;\n    padding: 1px 6px;\n    text-shadow: none;\n    box-shadow: 0 1px 4px rgba(26, 14, 4, 0.36);\n  }\n\n  .aur-loc-pin[data-kind=\"capital\"] .aur-loc-label {\n    border-color: #9c4a1a;\n    background: linear-gradient(180deg, #fff8e8 0%, #f1dfb7 100%);\n    color: #3a1608;\n  }\n\n  .aur-loc-pin[data-selected=\"true\"] .aur-loc-label {\n    background: linear-gradient(180deg, #8f2419 0%, #68170f 100%);\n    border-color: #f3d285;\n    color: #fff8e6;\n  }\n\n  .aur-fog-pin {\n    background: rgba(235, 242, 245, 0.88);\n    border: 1px dashed rgba(76, 106, 122, 0.75);\n    color: #2c4654;\n    font-weight: 700;\n    box-shadow: 0 2px 5px rgba(20, 32, 38, 0.25);\n  }\n\n  /* 地图左下角图例与右下角缩放控件（羊皮纸风） */\n  .aur-map-legend {\n    background: rgba(249, 239, 215, 0.9);\n    border: 1px solid var(--map-rule-strong);\n    color: var(--map-ink-mid);\n    font-weight: 600;\n    box-shadow: 0 2px 8px rgba(32, 18, 6, 0.22);\n  }\n\n  .aur-map-controls {\n    background: rgba(249, 239, 215, 0.92);\n    border: 1px solid var(--map-rule-strong);\n    box-shadow: 0 3px 10px rgba(32, 18, 6, 0.28);\n  }\n\n  .aur-map-zoom-val {\n    color: var(--map-ink);\n    font-weight: 700;\n  }\n\n  .aur-map-ctrl-btn {\n    border: 1px solid var(--map-rule);\n    background: rgba(255, 250, 238, 0.85);\n    color: var(--map-ink);\n    font-weight: 700;\n  }\n\n  .aur-map-ctrl-btn:hover {\n    border-color: var(--map-ink);\n    background: #6e4520;\n    color: #fff7e4;\n  }\n\n  /* 右侧抽屉：纯「风貌志」（不含地区动态，温润手抄羊皮纸） */\n  .aur-map-drawer {\n    flex: 0 0 318px;\n    width: 318px;\n    background: linear-gradient(180deg, #f3e5c7 0%, #e5d1a7 100%);\n    border-left: 1.5px solid var(--map-rule-strong);\n    box-shadow: inset 1px 0 0 rgba(255, 249, 234, 0.55);\n    color: var(--map-ink);\n  }\n\n  .aur-drawer-head {\n    padding: 12px 14px 10px;\n    border-bottom: 1px solid var(--map-rule);\n    background: rgba(255, 248, 232, 0.45);\n  }\n\n  .aur-drawer-crumb {\n    color: var(--map-crimson);\n    font-weight: 700;\n  }\n\n  .aur-drawer-crest {\n    width: 54px;\n    height: 54px;\n    filter: drop-shadow(0 2px 4px rgba(32, 16, 4, 0.45));\n  }\n\n  .aur-drawer-title {\n    color: var(--map-ink);\n    font-size: 18px;\n    font-weight: 800;\n  }\n\n  .aur-drawer-sub {\n    color: var(--map-ink-soft);\n    font-weight: 600;\n  }\n\n  .aur-drawer-body {\n    scrollbar-color: rgba(122, 82, 38, 0.45) transparent;\n  }\n\n  .aur-drawer-tag {\n    background: rgba(138, 92, 40, 0.12);\n    border: 1px solid rgba(122, 78, 30, 0.36);\n    color: var(--map-ink-mid);\n    font-weight: 600;\n  }\n\n  .aur-drawer-prose {\n    color: var(--map-ink);\n    font-size: 13px;\n    line-height: 1.72;\n  }\n\n  .aur-drawer-meta-grid {\n    background: rgba(255, 250, 238, 0.55);\n    border: 1px solid var(--map-rule);\n  }\n\n  .aur-drawer-meta-k {\n    color: var(--map-ink-soft);\n    font-weight: 600;\n  }\n\n  .aur-drawer-meta-v {\n    color: var(--map-ink);\n    font-weight: 600;\n  }\n\n  .aur-drawer-sec-title {\n    color: var(--map-crimson);\n    font-family: var(--aur-font);\n    font-size: 13px;\n    font-weight: 800;\n    border-bottom: 1px dashed var(--map-rule);\n    padding-bottom: 4px;\n  }\n\n  .aur-map-jump-btn {\n    border: 1px solid var(--map-rule);\n    background: rgba(255, 250, 238, 0.62);\n    color: var(--map-ink);\n  }\n\n  .aur-map-jump-btn:hover {\n    border-color: var(--map-crimson);\n    background: rgba(255, 252, 244, 0.96);\n  }\n\n  .aur-jump-name {\n    color: var(--map-ink);\n    font-weight: 700;\n    display: inline-flex;\n    align-items: center;\n    gap: 6px;\n  }\n\n  .aur-jump-ico {\n    width: 18px;\n    height: 18px;\n    object-fit: contain;\n    flex: 0 0 auto;\n  }\n\n  .aur-jump-meta {\n    color: var(--map-ink-soft);\n  }\n\n  .aur-live-banner {\n    background: linear-gradient(135deg, rgba(169, 117, 32, 0.2), rgba(143, 36, 25, 0.12));\n    border: 1px solid rgba(143, 36, 25, 0.42);\n    color: var(--map-ink);\n  }\n\n  .aur-live-card {\n    background: rgba(255, 250, 238, 0.72);\n    border: 1px solid var(--map-rule);\n  }\n\n  .aur-live-card-avatar {\n    border-color: var(--map-rule-strong);\n    background: #d8c298;\n  }\n\n  .aur-live-card-name {\n    color: var(--map-ink);\n  }\n\n  .aur-live-pill {\n    border-color: var(--map-rule);\n    background: rgba(138, 92, 40, 0.14);\n    color: var(--map-ink-mid);\n    font-weight: 600;\n  }\n\n  .aur-live-pill[data-tone=\"good\"] { border-color: rgba(42, 128, 78, 0.5); color: #1d643b; background: rgba(46, 148, 88, 0.14); }\n  .aur-live-pill[data-tone=\"warn\"] { border-color: rgba(186, 108, 22, 0.55); color: #8c4d08; background: rgba(212, 132, 34, 0.16); }\n  .aur-live-pill[data-tone=\"bad\"]  { border-color: rgba(168, 42, 34, 0.55); color: #8f1d16; background: rgba(192, 52, 42, 0.14); }\n\n  .aur-live-card-desc {\n    color: var(--map-ink-mid);\n  }\n\n  .aur-live-card-note {\n    color: var(--map-ink-soft);\n    border-top-color: var(--map-rule);\n  }\n\n  .aur-drawer-chronicle-cta {\n    appearance: none;\n    width: 100%;\n    padding: 8px 10px;\n    border-radius: 5px;\n    border: 1px dashed rgba(143, 36, 25, 0.55);\n    background: rgba(143, 36, 25, 0.08);\n    color: var(--map-crimson);\n    font-family: var(--aur-font);\n    font-size: 12px;\n    font-weight: 800;\n    cursor: pointer;\n    transition: background 0.14s ease, border-color 0.14s ease;\n  }\n\n  .aur-drawer-chronicle-cta:hover {\n    background: rgba(143, 36, 25, 0.16);\n    border-style: solid;\n  }\n\n  /* =========================================================================\n     独立页面：大陆纪事（世界动态变化 + 5次计数仪 + 十域动态档案）\n     ========================================================================= */\n  .aur-map-chronicle {\n    flex: 1 1 auto;\n    min-height: 0;\n    overflow-y: auto;\n    padding: 20px 26px 32px;\n    background:\n      radial-gradient(ellipse at 50% 0%, rgba(255, 249, 232, 0.62) 0%, rgba(235, 217, 178, 0.92) 55%, rgba(218, 195, 148, 0.98) 100%);\n    color: var(--map-ink);\n    display: flex;\n    flex-direction: column;\n    gap: 18px;\n    scrollbar-width: thin;\n    scrollbar-color: rgba(122, 82, 38, 0.45) transparent;\n  }\n\n  .aur-map-chronicle[hidden] {\n    display: none !important;\n  }\n\n  .aur-chr-wrap {\n    width: 100%;\n    max-width: 1080px;\n    margin: 0 auto;\n    display: flex;\n    flex-direction: column;\n    gap: 18px;\n  }\n\n  /* 顶部：世界动态变化主卡 */\n  .aur-chr-hero {\n    position: relative;\n    padding: 18px 22px;\n    border-radius: 6px;\n    background: linear-gradient(180deg, rgba(252, 246, 230, 0.92) 0%, rgba(241, 227, 196, 0.94) 100%);\n    border: 1.5px solid var(--map-rule-strong);\n    box-shadow:\n      inset 0 0 0 1px rgba(255, 252, 244, 0.7),\n      0 4px 16px rgba(48, 26, 8, 0.12);\n    display: flex;\n    flex-direction: column;\n    gap: 14px;\n    overflow: hidden;\n  }\n\n  .aur-chr-hero::before {\n    content: '';\n    position: absolute;\n    top: 0;\n    left: 0;\n    right: 0;\n    height: 3px;\n    background: linear-gradient(90deg, transparent, #8f2419 18%, #c79332 50%, #8f2419 82%, transparent);\n  }\n\n  .aur-chr-hero[data-ready=\"true\"] {\n    border-color: rgba(164, 38, 26, 0.82);\n    box-shadow:\n      inset 0 0 0 1px rgba(255, 240, 210, 0.8),\n      0 0 22px rgba(176, 48, 32, 0.22);\n  }\n\n  .aur-chr-hero-top {\n    display: flex;\n    align-items: center;\n    justify-content: space-between;\n    gap: 16px;\n    flex-wrap: wrap;\n  }\n\n  .aur-chr-hero-title-group {\n    display: flex;\n    align-items: center;\n    gap: 12px;\n  }\n\n  .aur-chr-seal {\n    width: 44px;\n    height: 44px;\n    object-fit: contain;\n    flex: 0 0 auto;\n    filter: drop-shadow(0 2px 4px rgba(64, 16, 8, 0.42));\n  }\n\n  .aur-chr-hero-title {\n    margin: 0;\n    font-family: var(--aur-font);\n    font-size: 20px;\n    font-weight: 900;\n    color: var(--map-crimson);\n    letter-spacing: 0.08em;\n  }\n\n  .aur-chr-hero-sub {\n    font-size: 12px;\n    color: var(--map-ink-soft);\n    margin-top: 2px;\n  }\n\n  /* 5 次地区变化积蓄仪 */\n  .aur-chr-gauge {\n    display: flex;\n    flex-direction: column;\n    align-items: flex-end;\n    gap: 5px;\n    padding: 8px 14px;\n    border-radius: 6px;\n    background: rgba(138, 92, 40, 0.09);\n    border: 1px solid var(--map-rule);\n  }\n\n  .aur-chr-hero[data-ready=\"true\"] .aur-chr-gauge {\n    background: rgba(164, 38, 26, 0.12);\n    border-color: rgba(164, 38, 26, 0.55);\n  }\n\n  .aur-chr-gauge-head {\n    display: flex;\n    align-items: center;\n    gap: 8px;\n    font-size: 12px;\n    font-weight: 800;\n    color: var(--map-ink);\n  }\n\n  .aur-chr-gauge-num {\n    font-family: var(--aur-font-ui);\n    color: var(--map-crimson);\n    font-size: 14px;\n  }\n\n  .aur-chr-pips {\n    display: flex;\n    align-items: center;\n    gap: 8px;\n  }\n\n  .aur-chr-pip {\n    width: 18px;\n    height: 18px;\n    border-radius: 50%;\n    border: 1.5px solid rgba(112, 72, 30, 0.52);\n    background: rgba(255, 250, 238, 0.65);\n    display: grid;\n    place-items: center;\n    font-size: 10px;\n    color: transparent;\n    transition: transform 0.18s ease, background 0.18s ease;\n  }\n\n  .aur-chr-pip[data-filled=\"true\"] {\n    background: radial-gradient(circle at 35% 32%, #d8513c, #861b12 78%);\n    border-color: #f0c975;\n    color: #fff6dc;\n    box-shadow: 0 1px 4px rgba(108, 22, 14, 0.5);\n  }\n\n  .aur-chr-ready-pill {\n    font-size: 11px;\n    font-weight: 800;\n    padding: 1px 8px;\n    border-radius: 999px;\n    background: #9c2015;\n    color: #fff6e0;\n    letter-spacing: 0.03em;\n  }\n\n  /* 世界变局条列表 */\n  .aur-chr-upheaval-list {\n    display: flex;\n    flex-direction: column;\n    gap: 8px;\n  }\n\n  .aur-chr-upheaval {\n    display: flex;\n    align-items: flex-start;\n    gap: 12px;\n    padding: 11px 14px;\n    border-radius: 5px;\n    background: rgba(255, 252, 244, 0.78);\n    border: 1px solid var(--map-rule);\n    border-left: 4px solid var(--map-gold);\n  }\n\n  .aur-chr-upheaval[data-latest=\"true\"] {\n    background: linear-gradient(90deg, rgba(164, 38, 26, 0.1), rgba(255, 252, 244, 0.92) 32%);\n    border-left-color: var(--map-crimson);\n    border-color: rgba(143, 36, 25, 0.42);\n    border-left-width: 4px;\n  }\n\n  .aur-chr-up-tag {\n    flex: 0 0 auto;\n    font-size: 11px;\n    font-weight: 800;\n    padding: 2px 8px;\n    border-radius: 3px;\n    background: rgba(143, 36, 25, 0.12);\n    color: var(--map-crimson);\n    border: 1px solid rgba(143, 36, 25, 0.32);\n    margin-top: 1px;\n    white-space: nowrap;\n  }\n\n  .aur-chr-up-body {\n    font-size: 13.5px;\n    line-height: 1.65;\n    color: var(--map-ink);\n    font-weight: 600;\n  }\n\n  .aur-chr-divider {\n    display: flex;\n    align-items: center;\n    justify-content: center;\n    margin: -2px 0;\n    opacity: 0.78;\n  }\n\n  .aur-chr-divider img {\n    height: 28px;\n    width: auto;\n    max-width: 320px;\n    object-fit: contain;\n    pointer-events: none;\n  }\n\n  /* 区域动态板块 */\n  .aur-chr-sec-head {\n    display: flex;\n    align-items: center;\n    justify-content: space-between;\n    gap: 12px;\n    flex-wrap: wrap;\n  }\n\n  .aur-chr-sec-title {\n    font-family: var(--aur-font);\n    font-size: 17px;\n    font-weight: 900;\n    color: var(--map-ink);\n    letter-spacing: 0.06em;\n    display: inline-flex;\n    align-items: center;\n    gap: 8px;\n  }\n\n  .aur-chr-type-tabs {\n    display: inline-flex;\n    gap: 4px;\n    padding: 2px;\n    border-radius: 6px;\n    background: rgba(122, 82, 38, 0.14);\n    border: 1px solid var(--map-rule);\n  }\n\n  .aur-chr-type-btn {\n    appearance: none;\n    border: 1px solid transparent;\n    background: transparent;\n    color: var(--map-ink-mid);\n    font-family: inherit;\n    font-size: 12px;\n    font-weight: 700;\n    padding: 4px 11px;\n    border-radius: 4px;\n    cursor: pointer;\n  }\n\n  .aur-chr-type-btn[aria-pressed=\"true\"] {\n    background: #fbf3df;\n    color: var(--map-crimson);\n    border-color: rgba(143, 36, 25, 0.42);\n  }\n\n  /* 十域国徽筛选条 */\n  .aur-chr-region-strip {\n    display: flex;\n    align-items: center;\n    gap: 6px;\n    overflow-x: auto;\n    padding: 4px 2px 6px;\n    scrollbar-width: thin;\n  }\n\n  .aur-chr-reg-chip {\n    appearance: none;\n    flex: 0 0 auto;\n    display: inline-flex;\n    align-items: center;\n    gap: 5px;\n    padding: 4px 10px 4px 6px;\n    border-radius: 999px;\n    border: 1px solid var(--map-rule);\n    background: rgba(252, 245, 228, 0.78);\n    color: var(--map-ink-mid);\n    font-family: inherit;\n    font-size: 12px;\n    font-weight: 700;\n    cursor: pointer;\n    transition: border-color 0.14s, background 0.14s, transform 0.14s;\n  }\n\n  .aur-chr-reg-chip:hover {\n    border-color: var(--map-ink);\n    background: #fffaf0;\n  }\n\n  .aur-chr-reg-chip[aria-pressed=\"true\"] {\n    background: linear-gradient(180deg, #6e4520 0%, #4d2e13 100%);\n    border-color: #3d230c;\n    color: #fff7e4;\n  }\n\n  .aur-chr-reg-chip img {\n    width: 20px;\n    height: 20px;\n    object-fit: contain;\n    display: block;\n  }\n\n  .aur-chr-reg-cnt {\n    font-size: 10px;\n    padding: 0 5px;\n    border-radius: 999px;\n    background: rgba(143, 36, 25, 0.16);\n    color: var(--map-crimson);\n  }\n\n  .aur-chr-reg-chip[aria-pressed=\"true\"] .aur-chr-reg-cnt {\n    background: rgba(255, 228, 168, 0.28);\n    color: #fff1cc;\n  }\n\n  /* 动态卡片双列排版 */\n  .aur-chr-feed-grid {\n    display: grid;\n    grid-template-columns: repeat(2, minmax(0, 1fr));\n    gap: 12px;\n  }\n\n  .aur-chr-card {\n    position: relative;\n    display: flex;\n    flex-direction: column;\n    gap: 8px;\n    padding: 13px 15px;\n    border-radius: 6px;\n    background: linear-gradient(180deg, rgba(252, 246, 232, 0.9) 0%, rgba(242, 229, 199, 0.9) 100%);\n    border: 1px solid var(--map-rule-strong);\n    border-left: 3.5px solid var(--card-accent, #a97520);\n    box-shadow: 0 2px 8px rgba(48, 26, 8, 0.08);\n  }\n\n  .aur-chr-card-top {\n    display: flex;\n    align-items: center;\n    gap: 8px;\n    flex-wrap: wrap;\n  }\n\n  .aur-chr-card-crest {\n    width: 28px;\n    height: 28px;\n    object-fit: contain;\n    flex: 0 0 auto;\n    filter: drop-shadow(0 1px 2px rgba(32, 16, 4, 0.35));\n  }\n\n  .aur-chr-card-kind {\n    font-size: 10.5px;\n    font-weight: 800;\n    padding: 1px 7px;\n    border-radius: 3px;\n    background: rgba(169, 117, 32, 0.16);\n    border: 1px solid rgba(169, 117, 32, 0.45);\n    color: #6b450b;\n  }\n\n  .aur-chr-card[data-kind=\"character\"] .aur-chr-card-kind {\n    background: rgba(34, 108, 100, 0.14);\n    border-color: rgba(34, 108, 100, 0.45);\n    color: #16554e;\n  }\n\n  .aur-chr-card-region {\n    font-size: 11.5px;\n    font-weight: 700;\n    color: var(--map-ink-soft);\n  }\n\n  .aur-chr-jump-btn {\n    margin-left: auto;\n    appearance: none;\n    border: 1px solid var(--map-rule-strong);\n    background: rgba(255, 251, 242, 0.85);\n    color: var(--map-ink-mid);\n    font-family: inherit;\n    font-size: 11px;\n    font-weight: 700;\n    padding: 2px 9px;\n    border-radius: 999px;\n    cursor: pointer;\n    transition: background 0.14s, color 0.14s, border-color 0.14s;\n  }\n\n  .aur-chr-jump-btn:hover {\n    background: var(--map-crimson);\n    border-color: var(--map-crimson);\n    color: #fff6e6;\n  }\n\n  .aur-chr-card-body {\n    font-size: 13px;\n    line-height: 1.66;\n    color: var(--map-ink);\n  }\n\n  /* 十域现状一览总表 */\n  .aur-chr-atlas-grid {\n    display: grid;\n    grid-template-columns: repeat(5, minmax(0, 1fr));\n    gap: 10px;\n  }\n\n  .aur-chr-realm-card {\n    appearance: none;\n    text-align: left;\n    display: flex;\n    flex-direction: column;\n    gap: 6px;\n    padding: 10px 11px;\n    border-radius: 6px;\n    background: rgba(252, 246, 232, 0.8);\n    border: 1px solid var(--map-rule);\n    border-top: 3px solid var(--card-accent, #a97520);\n    cursor: pointer;\n    font-family: inherit;\n    color: var(--map-ink);\n    transition: transform 0.14s ease, border-color 0.14s ease, box-shadow 0.14s ease;\n  }\n\n  .aur-chr-realm-card:hover {\n    transform: translateY(-2px);\n    border-color: var(--map-ink-mid);\n    box-shadow: 0 4px 12px rgba(48, 26, 8, 0.14);\n    background: #fffaf0;\n  }\n\n  .aur-chr-realm-head {\n    display: flex;\n    align-items: center;\n    gap: 7px;\n  }\n\n  .aur-chr-realm-head img {\n    width: 32px;\n    height: 32px;\n    object-fit: contain;\n    flex: 0 0 auto;\n  }\n\n  .aur-chr-realm-name {\n    font-family: var(--aur-font);\n    font-size: 13px;\n    font-weight: 800;\n    color: var(--map-ink);\n    line-height: 1.25;\n  }\n\n  .aur-chr-realm-stats {\n    display: flex;\n    flex-wrap: wrap;\n    gap: 4px;\n    font-size: 10.5px;\n    color: var(--map-ink-soft);\n    font-weight: 600;\n  }\n\n  .aur-chr-realm-snippet {\n    font-size: 11px;\n    line-height: 1.48;\n    color: var(--map-ink-mid);\n    display: -webkit-box;\n    -webkit-line-clamp: 2;\n    -webkit-box-orient: vertical;\n    overflow: hidden;\n  }\n\n  .aur-chr-empty {\n    padding: 18px;\n    border-radius: 6px;\n    border: 1px dashed var(--map-rule-strong);\n    background: rgba(255, 250, 238, 0.5);\n    text-align: center;\n    font-size: 13px;\n    color: var(--map-ink-soft);\n  }\n\n  /* 窄屏与手机端适配 */\n  #aurFloatingOrbRoot[data-vp=\"narrow\"] .aur-map-overlay,\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-map-overlay {\n    padding: 6px;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"narrow\"] .aur-map-dialog,\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-map-dialog {\n    border-width: 14px 12px;\n    max-height: none;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-region-crest-wrap,\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-region-crest {\n    width: 34px;\n    height: 34px;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-region-label-row {\n    font-size: 10px;\n    padding: 1px 5px;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-loc-sprite-wrap {\n    width: 34px;\n    height: 34px;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-loc-pin[data-kind=\"capital\"] .aur-loc-sprite-wrap {\n    width: 42px;\n    height: 42px;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-loc-pin[data-loc-id=\"LOC-12a\"] .aur-loc-sprite-wrap {\n    width: 46px;\n    height: 46px;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"narrow\"] .aur-chr-atlas-grid {\n    grid-template-columns: repeat(2, minmax(0, 1fr));\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-map-chronicle {\n    padding: 12px;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-chr-feed-grid,\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-chr-atlas-grid {\n    grid-template-columns: 1fr;\n  }\n\n  @media (max-width: 960px) {\n    .aur-chr-atlas-grid {\n      grid-template-columns: repeat(2, minmax(0, 1fr));\n    }\n  }\n\n  @media (max-width: 680px) {\n    .aur-map-dialog {\n      border-width: 14px 12px;\n    }\n    .aur-chr-feed-grid,\n    .aur-chr-atlas-grid {\n      grid-template-columns: 1fr;\n    }\n    .aur-map-chronicle {\n      padding: 12px;\n    }\n  }\n\n  /* =========================================================================\n     奥瑞利安异闻录 · 实体摊开羊皮纸古书 UI（人物录 + 奇异魔物志，挂载 codex.open）\n     ========================================================================= */\n  .aur-codex-overlay {\n    position: absolute;\n    inset: 0;\n    z-index: 785;\n    display: flex;\n    align-items: center;\n    justify-content: center;\n    padding: 36px 18px 14px;\n    background:\n      radial-gradient(circle at 50% 45%, rgba(28, 16, 9, 0.72) 0%, rgba(7, 4, 3, 0.9) 100%);\n    backdrop-filter: blur(5px);\n    opacity: 0;\n    pointer-events: none;\n    transition: opacity 0.22s ease;\n  }\n\n  .aur-codex-overlay[data-open=\"true\"] {\n    opacity: 1;\n    pointer-events: auto;\n  }\n\n  .aur-codex-overlay[hidden] {\n    display: none !important;\n  }\n\n  /* 桌面实体双页古书外壳：严格锁齐 book-spread.webp (1600x1044 -> 1.5326:1) */\n  .aur-codex-dialog {\n    --ink-main: #2a180d;\n    --ink-mid: #573b22;\n    --ink-muted: #7a5c3c;\n    --ink-crimson: #8b201b;\n    --ink-rule: rgba(114, 77, 36, 0.3);\n    --ink-rule-strong: rgba(114, 77, 36, 0.56);\n    position: relative;\n    width: min(1130px, calc(100% - 12px), calc((100% - 8px) * 1.5326));\n    max-height: calc(100% - 8px);\n    aspect-ratio: 1600 / 1044;\n    display: flex;\n    flex-direction: column;\n    overflow: visible;\n    filter: drop-shadow(0 26px 46px rgba(0, 0, 0, 0.86));\n  }\n\n  .aur-book-spread-bg {\n    position: absolute;\n    inset: 0;\n    width: 100%;\n    height: 100%;\n    object-fit: fill;\n    pointer-events: none;\n    user-select: none;\n    -webkit-user-drag: none;\n    z-index: 1;\n  }\n\n  /* 书顶探出的实体丝带分卷页签 + 古铜锁扣工具条 */\n  .aur-codex-header {\n    position: absolute;\n    top: -31px;\n    left: 7%;\n    right: 7%;\n    height: 36px;\n    z-index: 4;\n    display: flex;\n    align-items: flex-end;\n    justify-content: space-between;\n    gap: 10px;\n    pointer-events: none;\n  }\n\n  .aur-codex-vol-tabs {\n    display: inline-flex;\n    align-items: flex-end;\n    gap: 8px;\n    pointer-events: auto;\n  }\n\n  .aur-codex-vol-btn {\n    appearance: none;\n    position: relative;\n    border: 1.2px solid rgba(232, 188, 108, 0.72);\n    border-bottom: none;\n    border-radius: 6px 6px 0 0;\n    padding: 6px 18px 8px;\n    font-family: var(--aur-font);\n    font-size: 13px;\n    font-weight: 700;\n    letter-spacing: 0.08em;\n    color: #ead3a6;\n    cursor: pointer;\n    box-shadow: 0 -3px 10px rgba(0, 0, 0, 0.45), inset 0 1px 0 rgba(255, 240, 200, 0.28);\n    transition: transform 0.16s ease, filter 0.15s ease, color 0.15s ease;\n    transform: translateY(4px);\n  }\n\n  .aur-codex-vol-btn[data-vol=\"characters\"] {\n    background: linear-gradient(180deg, #7d1e1b 0%, #4e110f 100%);\n  }\n\n  .aur-codex-vol-btn[data-vol=\"bestiary\"] {\n    background: linear-gradient(180deg, #2b4f34 0%, #193120 100%);\n  }\n\n  .aur-codex-vol-btn:hover {\n    filter: brightness(1.12);\n    color: #fff8e6;\n  }\n\n  .aur-codex-vol-btn[aria-selected=\"true\"] {\n    transform: translateY(0);\n    color: #fff8e2;\n    border-color: #fff0c2;\n    padding-bottom: 10px;\n    box-shadow: 0 -5px 14px rgba(0, 0, 0, 0.55), inset 0 1px 0 rgba(255, 246, 214, 0.45);\n  }\n\n  .aur-codex-clasps {\n    display: inline-flex;\n    align-items: flex-end;\n    gap: 8px;\n    pointer-events: auto;\n  }\n\n  .aur-book-clasp-btn {\n    appearance: none;\n    border: 1.2px solid rgba(228, 182, 102, 0.78);\n    border-bottom: none;\n    border-radius: 6px 6px 0 0;\n    background: linear-gradient(180deg, #4b2d14 0%, #2a1709 100%);\n    color: #f3dba8;\n    font-family: var(--aur-font);\n    font-size: 12px;\n    font-weight: 700;\n    padding: 5px 13px 7px;\n    letter-spacing: 0.05em;\n    cursor: pointer;\n    box-shadow: 0 -3px 10px rgba(0, 0, 0, 0.5), inset 0 1px 0 rgba(255, 242, 200, 0.25);\n    transition: filter 0.14s, border-color 0.14s, color 0.14s;\n  }\n\n  .aur-book-clasp-btn:hover {\n    border-color: #fff2c6;\n    color: #fffaf0;\n    filter: brightness(1.12);\n  }\n\n  .aur-book-clasp-btn[aria-pressed=\"true\"] {\n    background: linear-gradient(180deg, #8e231e 0%, #571210 100%);\n    border-color: #ffe299;\n    color: #fff7e0;\n  }\n\n  .aur-codex-vol-btn:focus-visible,\n  .aur-book-clasp-btn:focus-visible,\n  .aur-codex-filter-btn:focus-visible,\n  .aur-codex-item:focus-visible,\n  .aur-codex-action-btn:focus-visible,\n  .aur-codex-mobile-back:focus-visible {\n    outline: 2px solid #8b201b;\n    outline-offset: 2px;\n  }\n\n  /* 摊开双页内部排版层（精确贴合 book-spread.webp 左右羊皮纸安全区内框） */\n  .aur-codex-body {\n    position: absolute;\n    inset: 0;\n    z-index: 3;\n    pointer-events: none;\n  }\n\n  .aur-codex-sidebar,\n  .aur-codex-detail {\n    position: absolute;\n    top: 7.4%;\n    bottom: 15.2%;\n    pointer-events: auto;\n    display: flex;\n    flex-direction: column;\n    min-width: 0;\n    min-height: 0;\n    color: var(--ink-main);\n    overflow: hidden;\n  }\n\n  .aur-codex-sidebar {\n    left: 9.0%;\n    width: 37.2%;\n    padding: 4px 8px 2px 6px;\n  }\n\n  .aur-codex-detail {\n    left: 53.8%;\n    width: 37.2%;\n    padding: 4px 8px 8px 10px;\n    overflow-y: auto;\n    gap: 10px;\n    scrollbar-width: thin;\n    scrollbar-color: rgba(122, 84, 38, 0.42) transparent;\n  }\n\n  /* 书页页眉（古典手抄卷名 + 细花体分隔线） */\n  .aur-book-page-head {\n    flex: 0 0 auto;\n    text-align: center;\n    padding-bottom: 4px;\n  }\n\n  .aur-book-vol-title {\n    font-family: var(--aur-font);\n    font-size: 18px;\n    font-weight: 700;\n    color: var(--ink-main);\n    letter-spacing: 0.14em;\n    line-height: 1.25;\n  }\n\n  .aur-codex-progress {\n    margin-top: 2px;\n    font-size: 11px;\n    color: var(--ink-muted);\n    letter-spacing: 0.04em;\n  }\n\n  .aur-book-divider {\n    display: block;\n    width: min(240px, 76%);\n    height: auto;\n    margin: 5px auto 4px;\n    opacity: 0.88;\n    pointer-events: none;\n    user-select: none;\n  }\n\n  .aur-book-folio-num {\n    flex: 0 0 auto;\n    margin-top: 4px;\n    text-align: center;\n    font-family: var(--aur-font);\n    font-size: 11px;\n    color: var(--ink-muted);\n    letter-spacing: 0.2em;\n    opacity: 0.82;\n  }\n\n  /* 左页墨水筛选栏（手写下划线风格，无暗色现代胶囊） */\n  .aur-codex-filters {\n    flex: 0 0 auto;\n    display: flex;\n    flex-wrap: wrap;\n    justify-content: center;\n    gap: 4px 10px;\n    padding: 4px 4px 7px;\n    border-bottom: 1px solid var(--ink-rule);\n  }\n\n  .aur-codex-filter-btn {\n    appearance: none;\n    border: none;\n    border-bottom: 2px solid transparent;\n    background: transparent;\n    color: var(--ink-muted);\n    font-family: var(--aur-font);\n    font-size: 12px;\n    font-weight: 600;\n    padding: 2px 3px 3px;\n    cursor: pointer;\n    transition: color 0.14s, border-color 0.14s;\n  }\n\n  .aur-codex-filter-btn:hover {\n    color: var(--ink-main);\n  }\n\n  .aur-codex-filter-btn[aria-pressed=\"true\"] {\n    color: var(--ink-crimson);\n    border-bottom-color: var(--ink-crimson);\n    font-weight: 700;\n  }\n\n  /* 左页目录手抄条目列表 */\n  .aur-codex-list {\n    flex: 1 1 auto;\n    min-height: 0;\n    overflow-y: auto;\n    padding: 4px 4px 6px 2px;\n    display: flex;\n    flex-direction: column;\n    gap: 2px;\n    scrollbar-width: thin;\n    scrollbar-color: rgba(122, 84, 38, 0.4) transparent;\n  }\n\n  .aur-codex-item {\n    appearance: none;\n    position: relative;\n    width: 100%;\n    text-align: left;\n    display: flex;\n    align-items: center;\n    gap: 10px;\n    padding: 7px 8px 7px 10px;\n    border: none;\n    border-bottom: 1px dashed var(--ink-rule);\n    border-radius: 4px;\n    background: transparent;\n    color: var(--ink-main);\n    font-family: inherit;\n    cursor: pointer;\n    transition: background 0.14s ease;\n  }\n\n  .aur-codex-item:hover {\n    background: rgba(138, 92, 36, 0.12);\n  }\n\n  .aur-codex-item[aria-current=\"true\"] {\n    background: linear-gradient(90deg, rgba(142, 35, 30, 0.14) 0%, rgba(182, 132, 54, 0.14) 70%, transparent 100%);\n    box-shadow: inset 3px 0 0 var(--ink-crimson);\n  }\n\n  .aur-codex-thumb {\n    position: relative;\n    width: 42px;\n    height: 42px;\n    border-radius: 4px;\n    overflow: hidden;\n    flex: 0 0 auto;\n    border: 1.3px solid rgba(114, 77, 36, 0.65);\n    background: rgba(94, 62, 28, 0.12);\n    display: grid;\n    place-items: center;\n    box-shadow: 0 1px 4px rgba(48, 28, 12, 0.25);\n  }\n\n  .aur-codex-thumb[data-bestiary=\"true\"] {\n    width: 54px;\n    height: 40px;\n    background: #ebdcc0;\n  }\n\n  .aur-codex-thumb img {\n    width: 100%;\n    height: 100%;\n    object-fit: cover;\n    display: block;\n  }\n\n  .aur-codex-thumb svg {\n    shape-rendering: crispEdges;\n    image-rendering: pixelated;\n  }\n\n  .aur-codex-thumb[data-sealed=\"true\"] img:not(.aur-codex-seal-img),\n  .aur-codex-thumb[data-sealed=\"true\"] svg {\n    filter: brightness(0.18) sepia(0.7) contrast(1.25);\n  }\n\n  .aur-codex-seal-img {\n    position: absolute;\n    width: 30px !important;\n    height: 30px !important;\n    object-fit: contain !important;\n    top: 50%;\n    left: 50%;\n    transform: translate(-50%, -50%);\n    filter: drop-shadow(0 2px 3px rgba(0, 0, 0, 0.55));\n    pointer-events: none;\n  }\n\n  .aur-codex-seal-mark {\n    position: absolute;\n    inset: 0;\n    display: grid;\n    place-items: center;\n    font-family: var(--aur-font);\n    font-size: 16px;\n    font-weight: 700;\n    color: #f6e4bd;\n    background: rgba(58, 34, 18, 0.45);\n    text-shadow: 0 1px 3px rgba(0, 0, 0, 0.8);\n  }\n\n  .aur-codex-item-main {\n    flex: 1 1 auto;\n    min-width: 0;\n  }\n\n  .aur-codex-item-row {\n    display: flex;\n    align-items: center;\n    justify-content: space-between;\n    gap: 6px;\n  }\n\n  .aur-codex-item-name {\n    font-family: var(--aur-font);\n    font-size: 14px;\n    font-weight: 700;\n    color: var(--ink-main);\n    overflow: hidden;\n    text-overflow: ellipsis;\n    white-space: nowrap;\n  }\n\n  .aur-codex-item-sub {\n    margin-top: 2px;\n    font-size: 11px;\n    color: var(--ink-muted);\n    overflow: hidden;\n    text-overflow: ellipsis;\n    white-space: nowrap;\n  }\n\n  /* 纸面印章标签（替代暗色药丸） */\n  .aur-ink-stamp {\n    font-family: var(--aur-font);\n    font-size: 10px;\n    font-weight: 700;\n    padding: 1px 6px;\n    border-radius: 3px;\n    border: 1px solid rgba(114, 77, 36, 0.5);\n    background: rgba(145, 98, 42, 0.11);\n    color: var(--ink-mid);\n    white-space: nowrap;\n    flex-shrink: 0;\n  }\n\n  .aur-ink-stamp[data-tone=\"good\"] {\n    border-color: rgba(45, 108, 66, 0.65);\n    background: rgba(45, 108, 66, 0.12);\n    color: #215734;\n  }\n\n  .aur-ink-stamp[data-tone=\"warn\"] {\n    border-color: rgba(148, 88, 22, 0.68);\n    background: rgba(182, 118, 36, 0.14);\n    color: #7c470c;\n  }\n\n  .aur-ink-stamp[data-tone=\"bad\"] {\n    border-color: rgba(142, 35, 30, 0.72);\n    background: rgba(142, 35, 30, 0.12);\n    color: var(--ink-crimson);\n  }\n\n  /* 右页详录手记排版 */\n  .aur-codex-mobile-back {\n    display: none;\n    appearance: none;\n    align-self: flex-start;\n    border: 1px solid var(--ink-rule-strong);\n    background: rgba(138, 92, 36, 0.12);\n    color: var(--ink-crimson);\n    font-family: var(--aur-font);\n    font-size: 12px;\n    font-weight: 700;\n    padding: 4px 10px;\n    border-radius: 4px;\n    cursor: pointer;\n    margin-bottom: 2px;\n  }\n\n  .aur-codex-hero {\n    flex: 0 0 auto;\n    display: flex;\n    align-items: stretch;\n    gap: 16px;\n    padding: 4px 0 12px;\n    border-bottom: 1px solid var(--ink-rule);\n  }\n\n  /* 异闻录 3:4 直显人物立绘框（无厚木框遮挡，对齐状态栏角色详情页 3:4 比例） */\n  .aur-codex-portrait-frame {\n    position: relative;\n    width: 210px;\n    height: 280px;\n    flex: 0 0 auto;\n    border-radius: 6px;\n    border: 1.5px solid rgba(138, 92, 36, 0.72);\n    box-shadow: 0 6px 14px rgba(42, 22, 8, 0.34);\n    transition: transform 0.16s ease, box-shadow 0.16s ease;\n  }\n\n  .aur-codex-portrait-frame[data-zoomable=\"true\"] {\n    cursor: zoom-in;\n  }\n\n  .aur-codex-portrait-frame[data-flippable=\"true\"] {\n    cursor: pointer;\n    perspective: 1000px;\n  }\n\n  .aur-codex-flip-stage {\n    position: absolute;\n    inset: 0;\n    transform-style: preserve-3d;\n    transition: transform 0.56s cubic-bezier(0.22, 0.61, 0.36, 1);\n  }\n\n  .aur-codex-portrait-frame[data-flipped=\"true\"] .aur-codex-flip-stage {\n    transform: rotateY(180deg);\n  }\n\n  .aur-codex-flip-face {\n    position: absolute;\n    inset: 0;\n    backface-visibility: hidden;\n    -webkit-backface-visibility: hidden;\n    border-radius: 5px;\n    overflow: hidden;\n  }\n\n  .aur-codex-flip-face.is-back {\n    transform: rotateY(180deg);\n    background: #23160d;\n  }\n\n  .aur-codex-flip-face.is-back img {\n    width: 100%;\n    height: 100%;\n    object-fit: cover;\n    object-position: center top;\n    display: block;\n  }\n\n  .aur-codex-portrait-zoom-btn {\n    position: absolute;\n    top: 7px;\n    left: 7px;\n    z-index: 4;\n    width: 24px;\n    height: 24px;\n    display: inline-flex;\n    align-items: center;\n    justify-content: center;\n    border-radius: 3px;\n    background: rgba(28, 16, 8, 0.68);\n    border: 1px solid rgba(212, 175, 102, 0.55);\n    color: #f6e7c8;\n    cursor: zoom-in;\n    padding: 0;\n    opacity: 0.78;\n    transition: opacity 0.16s ease, background 0.16s ease;\n  }\n\n  .aur-codex-portrait-zoom-btn:hover,\n  .aur-codex-portrait-zoom-btn:focus-visible {\n    opacity: 1;\n    background: rgba(46, 26, 12, 0.92);\n    outline: none;\n  }\n\n  .aur-codex-portrait-flip-tag {\n    position: absolute;\n    top: 7px;\n    right: 7px;\n    z-index: 4;\n    padding: 2px 7px;\n    border-radius: 3px;\n    background: rgba(28, 16, 8, 0.72);\n    border: 1px solid rgba(212, 175, 102, 0.55);\n    color: #f6e7c8;\n    font-family: var(--aur-font);\n    font-size: 10.5px;\n    letter-spacing: 0.04em;\n    pointer-events: none;\n    opacity: 0.8;\n    transition: opacity 0.16s ease;\n  }\n\n  .aur-codex-portrait-frame[data-flippable=\"true\"]:hover .aur-codex-portrait-flip-tag,\n  .aur-codex-portrait-frame[data-flippable=\"true\"]:focus-visible .aur-codex-portrait-flip-tag {\n    opacity: 1;\n  }\n\n  @media (prefers-reduced-motion: reduce) {\n    .aur-codex-flip-stage {\n      transition-duration: 0.01ms;\n    }\n  }\n\n  .aur-codex-portrait-frame[data-zoomable=\"true\"]:hover {\n    transform: translateY(-1px);\n    box-shadow: 0 8px 18px rgba(42, 22, 8, 0.44);\n  }\n\n  .aur-codex-portrait-slot {\n    position: absolute;\n    inset: 0;\n    border-radius: 5px;\n    overflow: hidden;\n    background: #23160d;\n    display: grid;\n    place-items: center;\n  }\n\n  .aur-codex-portrait-slot img {\n    width: 100%;\n    height: 100%;\n    object-fit: cover;\n    object-position: center top;\n    image-rendering: auto;\n    display: block;\n  }\n\n  .aur-codex-portrait-slot svg {\n    shape-rendering: geometricPrecision;\n    image-rendering: auto;\n  }\n\n  .aur-codex-portrait-slot[data-sealed=\"true\"] svg,\n  .aur-codex-portrait-slot[data-sealed=\"true\"] img {\n    filter: brightness(0.18) sepia(0.75) contrast(1.3);\n  }\n\n  .aur-codex-portrait-zoom-tag {\n    position: absolute;\n    right: 8px;\n    bottom: 8px;\n    z-index: 3;\n    padding: 2px 7px;\n    border-radius: 3px;\n    background: rgba(28, 16, 8, 0.72);\n    border: 1px solid rgba(212, 175, 102, 0.55);\n    color: #f6e7c8;\n    font-family: var(--aur-font);\n    font-size: 10.5px;\n    letter-spacing: 0.04em;\n    pointer-events: none;\n    opacity: 0;\n    transition: opacity 0.16s ease;\n  }\n\n  .aur-codex-portrait-frame[data-zoomable=\"true\"]:hover .aur-codex-portrait-zoom-tag {\n    opacity: 1;\n  }\n\n  .aur-codex-portrait-seal {\n    position: absolute;\n    width: 68px;\n    height: 68px;\n    right: -12px;\n    bottom: -10px;\n    object-fit: contain;\n    z-index: 3;\n    filter: drop-shadow(0 3px 5px rgba(0, 0, 0, 0.55));\n    pointer-events: none;\n  }\n\n  .aur-codex-hero-info {\n    flex: 1 1 auto;\n    min-width: 0;\n    display: flex;\n    flex-direction: column;\n    gap: 7px;\n    padding-top: 4px;\n  }\n\n  .aur-codex-hero-meta {\n    margin-top: auto;\n    padding-top: 8px;\n    border-top: 1px dashed var(--ink-rule);\n    display: flex;\n    flex-direction: column;\n    gap: 5px;\n  }\n\n  .aur-codex-hero-meta-row {\n    display: flex;\n    align-items: baseline;\n    justify-content: space-between;\n    gap: 8px;\n    font-size: 12px;\n    line-height: 1.45;\n  }\n\n  .aur-codex-hero-meta-k {\n    color: var(--ink-mid);\n    flex: 0 0 auto;\n  }\n\n  .aur-codex-hero-meta-v {\n    color: var(--ink-main);\n    font-weight: 700;\n    text-align: right;\n    word-break: break-word;\n  }\n\n  /* 异闻录立绘点击放大灯箱 */\n  .aur-codex-lightbox {\n    position: fixed;\n    inset: 0;\n    z-index: 9999;\n    background: rgba(16, 10, 6, 0.84);\n    display: flex;\n    flex-direction: column;\n    align-items: center;\n    justify-content: center;\n    gap: 10px;\n    padding: 20px;\n    cursor: zoom-out;\n  }\n\n  .aur-codex-lightbox img {\n    max-width: min(90vw, 560px);\n    max-height: 82vh;\n    border-radius: 6px;\n    border: 2px solid rgba(206, 168, 98, 0.72);\n    box-shadow: 0 18px 48px rgba(0, 0, 0, 0.75);\n    object-fit: contain;\n    background: #1a110b;\n  }\n\n  .aur-codex-lightbox-cap {\n    color: #f4e6c8;\n    font-family: var(--aur-font);\n    font-size: 13px;\n    letter-spacing: 0.08em;\n    text-shadow: 0 2px 6px rgba(0, 0, 0, 0.8);\n  }\n\n  .aur-codex-hero-title-row {\n    display: flex;\n    align-items: center;\n    justify-content: space-between;\n    gap: 8px;\n    flex-wrap: wrap;\n  }\n\n  .aur-codex-hero-name {\n    font-family: var(--aur-font);\n    font-size: 20px;\n    font-weight: 700;\n    color: var(--ink-main);\n    letter-spacing: 0.06em;\n    line-height: 1.2;\n  }\n\n  .aur-codex-hero-sub {\n    font-family: var(--aur-font);\n    font-size: 12.5px;\n    font-weight: 600;\n    color: var(--ink-crimson);\n  }\n\n  .aur-codex-tags {\n    display: flex;\n    flex-wrap: wrap;\n    gap: 5px;\n    margin-top: 2px;\n  }\n\n  .aur-codex-action-btn {\n    appearance: none;\n    border: 1.2px solid rgba(139, 32, 27, 0.72);\n    background: linear-gradient(180deg, rgba(142, 35, 30, 0.14) 0%, rgba(142, 35, 30, 0.24) 100%);\n    color: var(--ink-crimson);\n    font-family: var(--aur-font);\n    font-size: 11.5px;\n    font-weight: 700;\n    padding: 4px 10px;\n    border-radius: 4px;\n    cursor: pointer;\n    white-space: nowrap;\n    transition: background 0.14s, color 0.14s, border-color 0.14s;\n  }\n\n  .aur-codex-action-btn:hover {\n    background: var(--ink-crimson);\n    border-color: #6b1511;\n    color: #fff6e0;\n  }\n\n  .aur-codex-quote {\n    flex: 0 0 auto;\n    margin: 2px 0 0;\n    padding: 8px 12px;\n    border-left: 3px solid var(--ink-crimson);\n    background: rgba(139, 32, 27, 0.06);\n    border-radius: 0 4px 4px 0;\n    font-family: var(--aur-font);\n    font-size: 12.5px;\n    line-height: 1.65;\n    color: #422414;\n  }\n\n  .aur-codex-section {\n    flex: 0 0 auto;\n    padding: 6px 2px 8px;\n    border-bottom: 1px dashed var(--ink-rule);\n    display: flex;\n    flex-direction: column;\n    gap: 6px;\n  }\n\n  .aur-codex-section:last-child {\n    border-bottom: none;\n  }\n\n  .aur-codex-section-title {\n    font-family: var(--aur-font);\n    font-size: 13px;\n    font-weight: 700;\n    color: var(--ink-crimson);\n    letter-spacing: 0.08em;\n    display: flex;\n    align-items: center;\n    gap: 6px;\n  }\n\n  .aur-codex-section-title::before {\n    content: \"✦\";\n    font-size: 10px;\n    color: #9e6b27;\n  }\n\n  .aur-book-prose {\n    font-size: 12.5px;\n    line-height: 1.72;\n    color: var(--ink-main);\n  }\n\n  .aur-book-note {\n    font-size: 11.5px;\n    line-height: 1.6;\n    color: var(--ink-mid);\n  }\n\n  .aur-book-callout {\n    padding: 8px 10px;\n    border-radius: 4px;\n    border: 1px dashed var(--ink-rule-strong);\n    background: rgba(138, 92, 36, 0.08);\n    font-size: 12px;\n    line-height: 1.6;\n    color: var(--ink-mid);\n    text-align: center;\n  }\n\n  .aur-codex-grid {\n    display: grid;\n    grid-template-columns: repeat(auto-fit, minmax(156px, 1fr));\n    gap: 6px 14px;\n    font-size: 12px;\n  }\n\n  .aur-codex-kv {\n    display: flex;\n    justify-content: space-between;\n    align-items: baseline;\n    gap: 8px;\n    padding-bottom: 3px;\n    border-bottom: 1px dotted var(--ink-rule);\n  }\n\n  .aur-codex-k {\n    color: var(--ink-muted);\n    white-space: nowrap;\n    flex: 0 0 auto;\n  }\n\n  .aur-codex-v {\n    color: var(--ink-main);\n    font-weight: 600;\n    text-align: right;\n  }\n\n  .aur-codex-favor-bar {\n    height: 7px;\n    border-radius: 999px;\n    background: rgba(114, 77, 36, 0.18);\n    overflow: hidden;\n    border: 1px solid rgba(114, 77, 36, 0.45);\n  }\n\n  .aur-codex-favor-fill {\n    height: 100%;\n    background: linear-gradient(90deg, #d84b82 0%, #f27aa8 58%, #ffa6c9 100%);\n  }\n\n  /* 博物手绘魔物图版：如手帖插画直接装订在右页羊皮纸上 */\n  .aur-bestiary-plate-box {\n    flex: 0 0 auto;\n    position: relative;\n    width: 100%;\n    max-width: 410px;\n    margin: 2px auto;\n    aspect-ratio: 4 / 3;\n    padding: 4px;\n    border-radius: 3px;\n    background: rgba(248, 239, 218, 0.72);\n    border: 1.2px solid rgba(114, 77, 36, 0.58);\n    box-shadow:\n      0 3px 10px rgba(48, 26, 10, 0.24),\n      inset 0 0 0 1px rgba(255, 250, 235, 0.7);\n  }\n\n  .aur-bestiary-plate-img {\n    width: 100%;\n    height: 100%;\n    object-fit: contain;\n    display: block;\n    border-radius: 2px;\n  }\n\n  .aur-bestiary-plate-fallback {\n    position: absolute;\n    inset: 4px;\n    display: none;\n    place-items: center;\n    padding: 16px;\n    text-align: center;\n    font-size: 12px;\n    color: var(--ink-mid);\n    background: rgba(235, 220, 186, 0.94);\n  }\n\n  .aur-bestiary-plate-fallback[data-show=\"true\"] {\n    display: grid;\n  }\n\n  /* 绝密星月火漆封缄整页 */\n  .aur-codex-sealed-card {\n    flex: 1 1 auto;\n    display: flex;\n    flex-direction: column;\n    align-items: center;\n    justify-content: center;\n    text-align: center;\n    padding: 20px 14px;\n    gap: 12px;\n    border: 1px double rgba(139, 32, 27, 0.35);\n    border-radius: 6px;\n    background: radial-gradient(circle at 50% 42%, rgba(142, 35, 30, 0.08), transparent 72%);\n  }\n\n  .aur-wax-seal-hero {\n    width: 104px;\n    height: 104px;\n    object-fit: contain;\n    filter: drop-shadow(0 6px 12px rgba(48, 16, 10, 0.42));\n    pointer-events: none;\n  }\n\n  /* 窄栏 700 & 手机 390：切换为单页古书手抄翻页视图（目录页 ↔ 详录页） */\n  #aurFloatingOrbRoot[data-vp=\"narrow\"] .aur-codex-overlay,\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-codex-overlay {\n    padding: 36px 8px 8px;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"narrow\"] .aur-codex-dialog,\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-codex-dialog {\n    width: 100%;\n    height: 100%;\n    max-height: none;\n    aspect-ratio: auto;\n    border-radius: 8px;\n    border: 6px solid #3c2212;\n    box-shadow:\n      0 18px 42px rgba(0, 0, 0, 0.85),\n      inset 0 0 0 2px #c5964a,\n      inset 0 0 28px rgba(108, 72, 32, 0.28);\n    background:\n      radial-gradient(circle at 50% 30%, #f5ead0 0%, #ead8b2 65%, #dfc798 100%);\n    filter: none;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"narrow\"] .aur-book-spread-bg,\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-book-spread-bg {\n    display: none;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"narrow\"] .aur-codex-header,\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-codex-header {\n    left: 6px;\n    right: 6px;\n    top: -32px;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-codex-header {\n    gap: 4px;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-codex-vol-tabs,\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-codex-clasps {\n    gap: 4px;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-codex-vol-btn {\n    padding: 5px 8px 7px;\n    font-size: 11px;\n    letter-spacing: 0.02em;\n    white-space: nowrap;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-book-clasp-btn {\n    padding: 5px 7px 7px;\n    font-size: 11px;\n    letter-spacing: 0.02em;\n    white-space: nowrap;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"narrow\"] .aur-codex-sidebar,\n  #aurFloatingOrbRoot[data-vp=\"narrow\"] .aur-codex-detail,\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-codex-sidebar,\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-codex-detail {\n    inset: 10px 12px 10px;\n    width: auto;\n    padding: 4px 2px;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"narrow\"] .aur-codex-dialog[data-mobile-page=\"index\"] .aur-codex-detail,\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-codex-dialog[data-mobile-page=\"index\"] .aur-codex-detail {\n    display: none;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"narrow\"] .aur-codex-dialog[data-mobile-page=\"detail\"] .aur-codex-sidebar,\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-codex-dialog[data-mobile-page=\"detail\"] .aur-codex-sidebar {\n    display: none;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"narrow\"] .aur-codex-mobile-back,\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-codex-mobile-back {\n    display: inline-flex;\n    align-items: center;\n    gap: 4px;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"narrow\"] .aur-codex-portrait-frame {\n    width: 180px;\n    height: 240px;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-codex-hero {\n    flex-direction: column;\n    align-items: center;\n    text-align: center;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-codex-portrait-frame {\n    width: 210px;\n    height: 280px;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-codex-hero-info {\n    width: 100%;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-codex-hero-meta-row {\n    text-align: left;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-codex-hero-title-row,\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-codex-tags {\n    justify-content: center;\n  }\n\n  /* =========================================================================\n     魔导留声匣 · BGM 宿主不断播播放器（Flow 胡桃木黄铜九宫格 + 旋转星盘唱碟 + 落针唱臂）\n     ========================================================================= */\n  .aur-bgm-dock {\n    position: absolute;\n    right: 22px;\n    bottom: 22px;\n    width: 404px;\n    max-width: calc(100% - 32px);\n    max-height: calc(100% - 76px);\n    z-index: 790;\n    display: flex;\n    flex-direction: column;\n    pointer-events: none;\n    opacity: 0;\n    transform: translateY(14px) scale(0.96);\n    transition: opacity 0.22s ease, transform 0.26s cubic-bezier(0.22, 1, 0.36, 1);\n  }\n\n  .aur-bgm-dock[hidden] {\n    display: none !important;\n  }\n\n  .aur-bgm-dock[data-open=\"true\"] {\n    pointer-events: auto;\n    opacity: 1;\n    transform: translateY(0) scale(1);\n  }\n\n  .aur-bgm-dock[data-open=\"true\"] .aur-bgm-cabinet {\n    pointer-events: auto;\n  }\n\n  #aurFloatingOrbRoot[data-reduced-motion=\"true\"] .aur-bgm-dock {\n    transition: none;\n  }\n\n  .aur-bgm-crest {\n    position: relative;\n    z-index: 4;\n    width: 176px;\n    height: auto;\n    margin: 0 auto -22px;\n    display: block;\n    pointer-events: none;\n    filter: drop-shadow(0 5px 10px rgba(0, 0, 0, 0.72));\n    user-select: none;\n  }\n\n  .aur-bgm-cabinet {\n    position: relative;\n    display: flex;\n    flex-direction: column;\n    max-height: calc(100% - 28px);\n    min-height: 0;\n    color: #efe1c4;\n    border: 16px solid transparent;\n    border-image: url(\"https://cdn.jsdelivr.net/gh/Suits486/aurelian-assets@main/assets/ui/bgm/frame-9slice.webp\") 86 / 30px / 3px stretch;\n    padding: 10px 8px 8px;\n    background:\n      radial-gradient(ellipse at 24% 14%, rgba(108, 206, 240, 0.12), transparent 54%),\n      linear-gradient(180deg, rgba(22, 14, 10, 0.78), rgba(14, 9, 7, 0.9)),\n      url(\"https://cdn.jsdelivr.net/gh/Suits486/aurelian-assets@main/assets/ui/bgm/wood-tile.webp\") center / 176px 176px repeat;\n    box-shadow:\n      0 22px 48px rgba(0, 0, 0, 0.78),\n      inset 0 0 28px rgba(0, 0, 0, 0.72);\n    border-radius: 8px;\n    overflow: visible;\n  }\n\n  .aur-bgm-inner {\n    display: flex;\n    flex-direction: column;\n    min-height: 0;\n    max-height: 100%;\n    padding: 4px 2px 2px;\n    gap: 8px;\n  }\n\n  .aur-bgm-head {\n    display: flex;\n    align-items: center;\n    justify-content: space-between;\n    gap: 8px;\n    padding: 2px 4px 0;\n  }\n\n  .aur-bgm-scene-pill {\n    display: inline-flex;\n    align-items: center;\n    gap: 6px;\n    min-width: 0;\n    max-width: 220px;\n    padding: 3px 9px;\n    border-radius: 999px;\n    border: 1px solid rgba(214, 174, 102, 0.44);\n    background: rgba(16, 11, 8, 0.74);\n    font-size: 11px;\n    color: #edd7a8;\n    white-space: nowrap;\n    overflow: hidden;\n    text-overflow: ellipsis;\n  }\n\n  .aur-bgm-scene-pill[data-kind=\"combat\"] {\n    border-color: rgba(235, 110, 90, 0.72);\n    background: rgba(68, 18, 16, 0.78);\n    color: #ffd0c4;\n  }\n\n  .aur-bgm-scene-pill[data-kind=\"manual\"] {\n    border-color: rgba(111, 211, 255, 0.56);\n    background: rgba(14, 34, 48, 0.76);\n    color: #c5eeff;\n  }\n\n  .aur-bgm-scene-dot {\n    width: 6px;\n    height: 6px;\n    border-radius: 50%;\n    flex: none;\n    background: #6fd3ff;\n    box-shadow: 0 0 8px rgba(111, 211, 255, 0.85);\n  }\n\n  .aur-bgm-scene-pill[data-kind=\"combat\"] .aur-bgm-scene-dot {\n    background: #ff7058;\n    box-shadow: 0 0 8px rgba(255, 112, 88, 0.9);\n  }\n\n  .aur-bgm-head-actions {\n    display: inline-flex;\n    align-items: center;\n    gap: 5px;\n    flex: none;\n  }\n\n  .aur-bgm-mini-btn {\n    border: 1px solid rgba(206, 166, 98, 0.45);\n    background: linear-gradient(180deg, rgba(56, 39, 25, 0.9), rgba(29, 20, 13, 0.92));\n    color: #e9d3a6;\n    border-radius: 6px;\n    padding: 3px 8px;\n    font-size: 11px;\n    line-height: 1.3;\n    cursor: pointer;\n    transition: border-color 0.16s ease, color 0.16s ease, background 0.16s ease;\n  }\n\n  .aur-bgm-mini-btn:hover {\n    border-color: rgba(242, 203, 122, 0.85);\n    color: #fff2cf;\n  }\n\n  .aur-bgm-mini-btn[aria-pressed=\"true\"] {\n    border-color: rgba(111, 211, 255, 0.82);\n    background: linear-gradient(180deg, rgba(24, 58, 78, 0.92), rgba(14, 34, 48, 0.94));\n    color: #d6f4ff;\n  }\n\n  .aur-bgm-close-btn {\n    width: 24px;\n    height: 24px;\n    border-radius: 6px;\n    border: 1px solid rgba(206, 166, 98, 0.45);\n    background: rgba(25, 16, 11, 0.88);\n    color: #dfbe84;\n    font-size: 15px;\n    line-height: 1;\n    cursor: pointer;\n    display: inline-flex;\n    align-items: center;\n    justify-content: center;\n  }\n\n  .aur-bgm-close-btn:hover {\n    border-color: #f4cc7b;\n    color: #fff3d2;\n  }\n\n  /* 唱盘主舞台：左侧 Flow 星盘黑胶 + 落针唱臂，右侧曲目信息与音律 */\n  .aur-bgm-stage {\n    display: flex;\n    align-items: center;\n    gap: 12px;\n    padding: 4px 6px 2px;\n  }\n\n  .aur-bgm-turntable {\n    position: relative;\n    width: 112px;\n    height: 112px;\n    flex: none;\n    border-radius: 50%;\n    background: radial-gradient(circle at 50% 50%, rgba(12, 18, 28, 0.96) 55%, rgba(8, 5, 4, 0.98) 72%, rgba(214, 174, 102, 0.25) 100%);\n    box-shadow:\n      inset 0 3px 12px rgba(0, 0, 0, 0.9),\n      0 0 0 1px rgba(214, 174, 102, 0.34),\n      0 6px 18px rgba(0, 0, 0, 0.65);\n    overflow: visible;\n  }\n\n  .aur-bgm-disc-halo {\n    position: absolute;\n    inset: -5px;\n    border-radius: 50%;\n    background: radial-gradient(circle, rgba(111, 211, 255, 0.22) 0%, rgba(242, 203, 122, 0.08) 54%, transparent 72%);\n    opacity: 0;\n    transition: opacity 0.35s ease;\n    pointer-events: none;\n  }\n\n  .aur-bgm-dock[data-playing=\"true\"] .aur-bgm-disc-halo {\n    opacity: 1;\n  }\n\n  .aur-bgm-disc {\n    position: relative;\n    z-index: 1;\n    width: 100%;\n    height: 100%;\n    object-fit: contain;\n    display: block;\n    user-select: none;\n    pointer-events: none;\n    filter: drop-shadow(0 3px 8px rgba(0, 0, 0, 0.65));\n    animation: aurBgmDiscSpin 16s linear infinite;\n    animation-play-state: paused;\n  }\n\n  .aur-bgm-dock[data-playing=\"true\"] .aur-bgm-disc {\n    animation-play-state: running;\n  }\n\n  #aurFloatingOrbRoot[data-reduced-motion=\"true\"] .aur-bgm-disc {\n    animation: none;\n  }\n\n  @keyframes aurBgmDiscSpin {\n    from { transform: rotate(0deg); }\n    to   { transform: rotate(360deg); }\n  }\n\n  .aur-bgm-tonearm {\n    position: absolute;\n    z-index: 3;\n    top: -10px;\n    right: -13px;\n    width: 34px;\n    height: auto;\n    transform-origin: 48.8% 18.9%;\n    transform: rotate(-20deg);\n    transition: transform 0.48s cubic-bezier(0.22, 1, 0.36, 1);\n    pointer-events: none;\n    user-select: none;\n    filter: drop-shadow(0 4px 6px rgba(0, 0, 0, 0.72));\n  }\n\n  .aur-bgm-dock[data-playing=\"true\"] .aur-bgm-tonearm {\n    transform: rotate(10deg);\n  }\n\n  #aurFloatingOrbRoot[data-reduced-motion=\"true\"] .aur-bgm-tonearm {\n    transition: none;\n  }\n\n  .aur-bgm-meta {\n    flex: 1;\n    min-width: 0;\n    display: flex;\n    flex-direction: column;\n    gap: 4px;\n  }\n\n  .aur-bgm-title-row {\n    display: flex;\n    align-items: center;\n    justify-content: space-between;\n    gap: 6px;\n  }\n\n  .aur-bgm-title {\n    margin: 0;\n    font-family: \"Noto Serif SC\", \"Songti SC\", \"STSong\", Georgia, serif;\n    font-size: 16px;\n    font-weight: 700;\n    color: #f8e2b2;\n    letter-spacing: 0.04em;\n    white-space: nowrap;\n    overflow: hidden;\n    text-overflow: ellipsis;\n  }\n\n  .aur-bgm-eq {\n    display: inline-flex;\n    align-items: flex-end;\n    gap: 2px;\n    height: 14px;\n    flex: none;\n  }\n\n  .aur-bgm-eq i {\n    display: block;\n    width: 2.5px;\n    height: 4px;\n    border-radius: 2px;\n    background: linear-gradient(180deg, #9be8ff, #f2cb7a);\n    opacity: 0.38;\n  }\n\n  .aur-bgm-dock[data-playing=\"true\"] .aur-bgm-eq i {\n    opacity: 1;\n    animation: aurBgmEqBounce 0.9s ease-in-out infinite alternate;\n  }\n\n  .aur-bgm-dock[data-playing=\"true\"] .aur-bgm-eq i:nth-child(2) { animation-delay: 0.18s; animation-duration: 0.72s; }\n  .aur-bgm-dock[data-playing=\"true\"] .aur-bgm-eq i:nth-child(3) { animation-delay: 0.35s; animation-duration: 1.04s; }\n  .aur-bgm-dock[data-playing=\"true\"] .aur-bgm-eq i:nth-child(4) { animation-delay: 0.12s; animation-duration: 0.84s; }\n  .aur-bgm-dock[data-playing=\"true\"] .aur-bgm-eq i:nth-child(5) { animation-delay: 0.28s; animation-duration: 0.96s; }\n\n  #aurFloatingOrbRoot[data-reduced-motion=\"true\"] .aur-bgm-dock[data-playing=\"true\"] .aur-bgm-eq i {\n    animation: none;\n    height: 9px;\n  }\n\n  @keyframes aurBgmEqBounce {\n    0%   { height: 3px; }\n    100% { height: 14px; }\n  }\n\n  .aur-bgm-sub {\n    font-size: 11.5px;\n    line-height: 1.45;\n    color: #c7b494;\n    display: -webkit-box;\n    -webkit-line-clamp: 2;\n    -webkit-box-orient: vertical;\n    overflow: hidden;\n  }\n\n  .aur-bgm-status-badge {\n    display: inline-flex;\n    align-items: center;\n    gap: 5px;\n    align-self: flex-start;\n    margin-top: 2px;\n    padding: 2px 8px;\n    border-radius: 999px;\n    font-size: 10.5px;\n    border: 1px solid rgba(206, 166, 98, 0.34);\n    background: rgba(14, 10, 8, 0.65);\n    color: #d6be93;\n  }\n\n  .aur-bgm-status-badge[data-state=\"audio\"] {\n    border-color: rgba(114, 214, 152, 0.52);\n    color: #b7f0cb;\n  }\n\n  .aur-bgm-status-badge[data-state=\"off\"] {\n    border-color: rgba(214, 108, 108, 0.56);\n    background: rgba(54, 18, 20, 0.72);\n    color: #f3c1c1;\n    cursor: pointer;\n  }\n\n  .aur-bgm-dock[data-disabled=\"true\"] .aur-bgm-disc {\n    filter: grayscale(0.55) brightness(0.72);\n  }\n\n  .aur-bgm-status-badge[data-state=\"blocked\"] {\n    border-color: rgba(244, 186, 86, 0.72);\n    color: #ffe3a8;\n    cursor: pointer;\n  }\n\n  /* 播控与进度音量区 */\n  .aur-bgm-transport {\n    display: flex;\n    flex-direction: column;\n    gap: 7px;\n    padding: 4px 6px 0;\n  }\n\n  .aur-bgm-progress-row {\n    display: flex;\n    align-items: center;\n    gap: 8px;\n    font-size: 10.5px;\n    color: #bfa985;\n    font-variant-numeric: tabular-nums;\n  }\n\n  .aur-bgm-range {\n    -webkit-appearance: none;\n    appearance: none;\n    flex: 1;\n    min-width: 0;\n    width: 100%;\n    height: 4px;\n    border-radius: 999px;\n    background: linear-gradient(90deg, rgba(226, 182, 102, 0.36), rgba(111, 211, 255, 0.28));\n    outline: none;\n    cursor: pointer;\n  }\n\n  .aur-bgm-range::-webkit-slider-thumb {\n    -webkit-appearance: none;\n    appearance: none;\n    width: 12px;\n    height: 12px;\n    border-radius: 50%;\n    border: 1.5px solid #4e3113;\n    background: radial-gradient(circle at 35% 35%, #fff5d6, #d9a148);\n    box-shadow: 0 0 6px rgba(242, 203, 122, 0.65);\n  }\n\n  .aur-bgm-controls-row {\n    display: flex;\n    align-items: center;\n    justify-content: space-between;\n    gap: 8px;\n  }\n\n  .aur-bgm-btn-group {\n    display: inline-flex;\n    align-items: center;\n    gap: 6px;\n  }\n\n  .aur-bgm-ctrl-btn {\n    width: 30px;\n    height: 30px;\n    border-radius: 50%;\n    border: 1px solid rgba(214, 174, 102, 0.52);\n    background: radial-gradient(circle at 35% 30%, rgba(68, 48, 28, 0.94), rgba(26, 17, 11, 0.96));\n    color: #f2d59b;\n    cursor: pointer;\n    display: inline-flex;\n    align-items: center;\n    justify-content: center;\n    font-size: 12px;\n    transition: transform 0.14s ease, border-color 0.16s ease, box-shadow 0.16s ease;\n  }\n\n  .aur-bgm-ctrl-btn:hover {\n    border-color: #ffe29f;\n    color: #fff6dc;\n    transform: translateY(-1px);\n  }\n\n  .aur-bgm-play-btn {\n    width: 38px;\n    height: 38px;\n    font-size: 14px;\n    border-width: 1.5px;\n    border-color: rgba(242, 203, 122, 0.85);\n    background: radial-gradient(circle at 32% 28%, #527c9c 0%, #203b54 48%, #101b29 100%);\n    color: #fff3cf;\n    box-shadow: 0 0 12px rgba(111, 211, 255, 0.25), inset 0 0 8px rgba(242, 203, 122, 0.28);\n  }\n\n  .aur-bgm-dock[data-playing=\"true\"] .aur-bgm-play-btn {\n    border-color: #9ce7ff;\n    box-shadow: 0 0 16px rgba(111, 211, 255, 0.5), inset 0 0 10px rgba(111, 211, 255, 0.35);\n  }\n\n  .aur-bgm-vol-wrap {\n    display: flex;\n    align-items: center;\n    gap: 6px;\n    flex: 1;\n    min-width: 0;\n    max-width: 152px;\n  }\n\n  .aur-bgm-vol-pct {\n    width: 30px;\n    flex: none;\n    text-align: right;\n    font-size: 10.5px;\n    color: #cbb590;\n    font-variant-numeric: tabular-nums;\n  }\n\n  .aur-bgm-toggles {\n    display: flex;\n    flex-wrap: wrap;\n    gap: 6px;\n    padding: 0 6px;\n  }\n\n  .aur-bgm-chip-toggle {\n    flex: 1;\n    min-width: 120px;\n    border: 1px solid rgba(196, 156, 90, 0.34);\n    background: rgba(18, 12, 9, 0.72);\n    color: #cfb993;\n    border-radius: 6px;\n    padding: 4px 8px;\n    font-size: 11px;\n    cursor: pointer;\n    display: inline-flex;\n    align-items: center;\n    justify-content: center;\n    gap: 5px;\n    transition: border-color 0.16s ease, background 0.16s ease, color 0.16s ease;\n  }\n\n  .aur-bgm-chip-toggle[aria-pressed=\"true\"] {\n    border-color: rgba(111, 211, 255, 0.74);\n    background: rgba(18, 44, 62, 0.78);\n    color: #d6f3ff;\n  }\n\n  .aur-bgm-chip-toggle.is-power {\n    border-color: rgba(214, 114, 102, 0.52);\n    background: rgba(56, 20, 18, 0.74);\n    color: #f4c8be;\n    font-weight: 600;\n  }\n\n  .aur-bgm-chip-toggle.is-power:hover {\n    border-color: rgba(238, 134, 120, 0.82);\n    background: rgba(78, 24, 22, 0.86);\n    color: #ffe2dc;\n  }\n\n  .aur-bgm-chip-toggle.is-power[data-power=\"off\"] {\n    border-color: rgba(114, 214, 152, 0.68);\n    background: rgba(18, 52, 34, 0.82);\n    color: #c8f7d9;\n  }\n\n  .aur-bgm-chip-toggle.is-power[data-power=\"off\"]:hover {\n    border-color: rgba(146, 235, 180, 0.9);\n    background: rgba(24, 68, 44, 0.9);\n    color: #e6fff0;\n  }\n\n  .aur-bgm-divider-img {\n    width: 100%;\n    height: auto;\n    max-height: 22px;\n    object-fit: contain;\n    display: block;\n    margin: 2px 0;\n    pointer-events: none;\n    user-select: none;\n    opacity: 0.94;\n  }\n\n  .aur-bgm-pane {\n    min-height: 0;\n    max-height: 250px;\n    overflow-y: auto;\n    padding: 2px 4px 4px;\n    scrollbar-width: thin;\n    scrollbar-color: rgba(206, 166, 98, 0.45) transparent;\n  }\n\n  .aur-bgm-pane[hidden] {\n    display: none;\n  }\n\n  .aur-bgm-group-title {\n    margin: 7px 2px 4px;\n    font-size: 10.5px;\n    letter-spacing: 0.08em;\n    color: #b79c73;\n    text-transform: uppercase;\n  }\n\n  .aur-bgm-group-title:first-child {\n    margin-top: 2px;\n  }\n\n  .aur-bgm-track-item {\n    width: 100%;\n    border: 1px solid rgba(188, 148, 86, 0.2);\n    background: rgba(16, 11, 8, 0.62);\n    color: #e9d9ba;\n    border-radius: 7px;\n    padding: 6px 8px;\n    margin-bottom: 5px;\n    display: flex;\n    align-items: center;\n    justify-content: space-between;\n    gap: 8px;\n    cursor: pointer;\n    text-align: left;\n    transition: border-color 0.15s ease, background 0.15s ease;\n  }\n\n  .aur-bgm-track-item:hover {\n    border-color: rgba(235, 194, 118, 0.56);\n    background: rgba(34, 24, 16, 0.8);\n  }\n\n  .aur-bgm-track-item[data-active=\"true\"] {\n    border-color: rgba(111, 211, 255, 0.78);\n    background: linear-gradient(90deg, rgba(20, 44, 60, 0.86), rgba(32, 23, 15, 0.84));\n  }\n\n  .aur-bgm-track-main {\n    min-width: 0;\n    flex: 1;\n  }\n\n  .aur-bgm-track-name {\n    font-size: 12.5px;\n    font-weight: 600;\n    color: #f4e2bd;\n    white-space: nowrap;\n    overflow: hidden;\n    text-overflow: ellipsis;\n  }\n\n  .aur-bgm-track-desc {\n    font-size: 10.5px;\n    color: #b8a382;\n    white-space: nowrap;\n    overflow: hidden;\n    text-overflow: ellipsis;\n  }\n\n  .aur-bgm-track-right {\n    display: inline-flex;\n    align-items: center;\n    gap: 6px;\n    flex: none;\n  }\n\n  .aur-bgm-tag {\n    padding: 1px 6px;\n    border-radius: 999px;\n    font-size: 10px;\n    border: 1px solid rgba(206, 166, 98, 0.34);\n    color: #d6bd92;\n  }\n\n  .aur-bgm-src-dot {\n    width: 7px;\n    height: 7px;\n    border-radius: 50%;\n    background: rgba(176, 156, 128, 0.38);\n  }\n\n  .aur-bgm-src-dot[data-src=\"url\"] {\n    background: #68df9b;\n    box-shadow: 0 0 6px rgba(104, 223, 155, 0.75);\n  }\n\n  /* 窄栏 700 与 手机 390 响应式 */\n  #aurFloatingOrbRoot[data-vp=\"narrow\"] .aur-bgm-dock {\n    right: 12px;\n    bottom: 12px;\n    width: 372px;\n    max-height: calc(100% - 62px);\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-bgm-dock {\n    left: 6px;\n    right: 6px;\n    bottom: 6px;\n    width: auto;\n    max-width: none;\n    max-height: 82%;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-bgm-crest {\n    width: 142px;\n    margin-bottom: -18px;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-bgm-cabinet {\n    border-width: 14px;\n    border-image-width: 24px;\n    padding: 8px 6px 6px;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-bgm-vol-wrap {\n    max-width: 138px;\n    gap: 4px;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-bgm-turntable {\n    width: 90px;\n    height: 90px;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-bgm-tonearm {\n    width: 28px;\n    top: -8px;\n    right: -10px;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-bgm-pane {\n    max-height: 170px;\n  }\n\n  /* =========================================================================\n     魔导总控台 · 总设置浮窗（复用胡桃木黄铜九宫格 + Flow 专属齿轮星盘顶饰与 3 枚模块圆徽）\n     ========================================================================= */\n  .aur-set-overlay {\n    position: absolute;\n    inset: 0;\n    z-index: 795;\n    display: flex;\n    align-items: center;\n    justify-content: center;\n    padding: 28px 16px 18px;\n    background: rgba(8, 5, 4, 0.52);\n    backdrop-filter: blur(2px);\n    opacity: 0;\n    pointer-events: none;\n    transition: opacity 0.2s ease;\n  }\n\n  .aur-set-overlay[hidden] {\n    display: none !important;\n  }\n\n  .aur-set-overlay[data-open=\"true\"] {\n    opacity: 1;\n    pointer-events: auto;\n  }\n\n  .aur-set-shell {\n    position: relative;\n    width: 504px;\n    max-width: 100%;\n    max-height: 100%;\n    display: flex;\n    flex-direction: column;\n    transform: translateY(10px) scale(0.97);\n    transition: transform 0.24s cubic-bezier(0.22, 1, 0.36, 1);\n  }\n\n  .aur-set-overlay[data-open=\"true\"] .aur-set-shell {\n    transform: translateY(0) scale(1);\n  }\n\n  #aurFloatingOrbRoot[data-reduced-motion=\"true\"] .aur-set-overlay,\n  #aurFloatingOrbRoot[data-reduced-motion=\"true\"] .aur-set-shell {\n    transition: none;\n  }\n\n  .aur-set-crest {\n    position: relative;\n    z-index: 4;\n    width: 204px;\n    height: auto;\n    margin: 0 auto -26px;\n    display: block;\n    pointer-events: none;\n    user-select: none;\n    filter: drop-shadow(0 6px 12px rgba(0, 0, 0, 0.78));\n  }\n\n  .aur-set-cabinet {\n    position: relative;\n    display: flex;\n    flex-direction: column;\n    min-height: 0;\n    max-height: calc(100% - 30px);\n    color: #efe1c4;\n    border: 16px solid transparent;\n    border-image: url(\"https://cdn.jsdelivr.net/gh/Suits486/aurelian-assets@main/assets/ui/bgm/frame-9slice.webp\") 86 / 30px / 3px stretch;\n    padding: 14px 12px 10px;\n    background:\n      radial-gradient(ellipse at 50% 6%, rgba(108, 206, 240, 0.12), transparent 52%),\n      linear-gradient(180deg, rgba(22, 14, 10, 0.8), rgba(13, 8, 6, 0.92)),\n      url(\"https://cdn.jsdelivr.net/gh/Suits486/aurelian-assets@main/assets/ui/bgm/wood-tile.webp\") center / 176px 176px repeat;\n    box-shadow:\n      0 26px 56px rgba(0, 0, 0, 0.82),\n      inset 0 0 32px rgba(0, 0, 0, 0.76);\n    border-radius: 8px;\n  }\n\n  .aur-set-head {\n    display: flex;\n    align-items: center;\n    justify-content: space-between;\n    gap: 10px;\n    padding: 2px 2px 8px;\n    border-bottom: 1px solid rgba(206, 166, 98, 0.24);\n  }\n\n  .aur-set-title-wrap {\n    display: flex;\n    flex-direction: column;\n    gap: 2px;\n    min-width: 0;\n  }\n\n  .aur-set-title {\n    margin: 0;\n    font-family: \"Noto Serif SC\", \"Songti SC\", \"STSong\", Georgia, serif;\n    font-size: 16px;\n    font-weight: 700;\n    letter-spacing: 0.06em;\n    color: #f8e2b2;\n  }\n\n  .aur-set-subtitle {\n    font-size: 11px;\n    color: #baa481;\n  }\n\n  .aur-set-scroll {\n    flex: 1;\n    min-height: 0;\n    overflow-y: auto;\n    padding: 10px 2px 4px;\n    display: flex;\n    flex-direction: column;\n    gap: 10px;\n    scrollbar-width: thin;\n    scrollbar-color: rgba(206, 166, 98, 0.45) transparent;\n  }\n\n  .aur-set-card {\n    border: 1px solid rgba(206, 166, 98, 0.28);\n    background: linear-gradient(180deg, rgba(18, 12, 9, 0.76), rgba(12, 8, 6, 0.84));\n    border-radius: 8px;\n    padding: 10px 11px;\n    display: flex;\n    flex-direction: column;\n    gap: 9px;\n    box-shadow: inset 0 1px 0 rgba(242, 203, 122, 0.08);\n  }\n\n  .aur-set-card-head {\n    display: flex;\n    align-items: center;\n    justify-content: space-between;\n    gap: 10px;\n  }\n\n  .aur-set-card-id {\n    display: flex;\n    align-items: center;\n    gap: 10px;\n    min-width: 0;\n    flex: 1;\n  }\n\n  .aur-set-badge {\n    width: 38px;\n    height: 38px;\n    flex: none;\n    object-fit: contain;\n    display: block;\n    user-select: none;\n    filter: drop-shadow(0 2px 5px rgba(0, 0, 0, 0.65));\n  }\n\n  .aur-set-card-text {\n    min-width: 0;\n    flex: 1;\n  }\n\n  .aur-set-card-title {\n    font-size: 13.5px;\n    font-weight: 700;\n    color: #f6e1b5;\n    line-height: 1.3;\n  }\n\n  .aur-set-card-desc {\n    font-size: 11px;\n    color: #bfa987;\n    line-height: 1.4;\n    margin-top: 2px;\n  }\n\n  /* 古铜青蓝魔晶拨动开关 */\n  .aur-set-switch {\n    position: relative;\n    width: 48px;\n    height: 26px;\n    flex: none;\n    border-radius: 999px;\n    border: 1px solid rgba(206, 166, 98, 0.55);\n    background: rgba(14, 10, 8, 0.92);\n    cursor: pointer;\n    padding: 0;\n    transition: background 0.2s ease, border-color 0.2s ease;\n  }\n\n  .aur-set-switch::after {\n    content: \"\";\n    position: absolute;\n    top: 3px;\n    left: 3px;\n    width: 18px;\n    height: 18px;\n    border-radius: 50%;\n    background: radial-gradient(circle at 35% 30%, #f5dfb0, #a57736);\n    box-shadow: 0 1px 4px rgba(0, 0, 0, 0.65);\n    transition: transform 0.2s cubic-bezier(0.22, 1, 0.36, 1), background 0.2s ease, box-shadow 0.2s ease;\n  }\n\n  .aur-set-switch[aria-checked=\"true\"] {\n    border-color: rgba(111, 211, 255, 0.85);\n    background: linear-gradient(90deg, rgba(20, 56, 78, 0.95), rgba(34, 88, 114, 0.95));\n  }\n\n  .aur-set-switch[aria-checked=\"true\"]::after {\n    transform: translateX(22px);\n    background: radial-gradient(circle at 35% 30%, #e8fbff, #6fd3ff);\n    box-shadow: 0 0 10px rgba(111, 211, 255, 0.8);\n  }\n\n  /* 分段切换钮（字体选择） */\n  .aur-set-seg {\n    display: grid;\n    grid-template-columns: 1fr 1fr;\n    gap: 6px;\n  }\n\n  .aur-set-seg-btn {\n    border: 1px solid rgba(196, 156, 90, 0.36);\n    background: rgba(16, 11, 8, 0.78);\n    color: #cbb590;\n    border-radius: 6px;\n    padding: 6px 8px;\n    font-size: 12px;\n    cursor: pointer;\n    display: flex;\n    flex-direction: column;\n    align-items: center;\n    gap: 2px;\n    transition: border-color 0.16s ease, background 0.16s ease, color 0.16s ease;\n  }\n\n  .aur-set-seg-btn small {\n    font-size: 10px;\n    opacity: 0.78;\n  }\n\n  .aur-set-seg-btn[aria-pressed=\"true\"] {\n    border-color: rgba(111, 211, 255, 0.82);\n    background: linear-gradient(180deg, rgba(22, 52, 72, 0.86), rgba(14, 30, 44, 0.92));\n    color: #e6f7ff;\n    box-shadow: inset 0 0 12px rgba(111, 211, 255, 0.18);\n  }\n\n  .aur-set-font-preview {\n    padding: 6px 9px;\n    border-radius: 6px;\n    border: 1px dashed rgba(206, 166, 98, 0.3);\n    background: rgba(9, 7, 6, 0.62);\n    font-size: 12px;\n    color: #e6d4b3;\n    display: flex;\n    align-items: center;\n    justify-content: space-between;\n    gap: 8px;\n    flex-wrap: wrap;\n  }\n\n  .aur-set-font-tag {\n    font-size: 10px;\n    padding: 1px 6px;\n    border-radius: 999px;\n    border: 1px solid rgba(206, 166, 98, 0.36);\n    color: #d7be92;\n  }\n\n  /* 独立 API 表单区 */\n  .aur-set-api-body {\n    display: flex;\n    flex-direction: column;\n    gap: 8px;\n    padding-top: 4px;\n    border-top: 1px solid rgba(206, 166, 98, 0.16);\n  }\n\n  .aur-set-api-body[data-disabled=\"true\"] {\n    opacity: 0.62;\n  }\n\n  .aur-set-field {\n    display: flex;\n    flex-direction: column;\n    gap: 4px;\n  }\n\n  .aur-set-label {\n    font-size: 11px;\n    color: #d8c29a;\n    display: flex;\n    align-items: center;\n    justify-content: space-between;\n    gap: 6px;\n  }\n\n  .aur-set-label-hint {\n    font-size: 10px;\n    color: #9e8a6c;\n  }\n\n  .aur-set-input-row {\n    display: flex;\n    align-items: center;\n    gap: 6px;\n  }\n\n  .aur-set-input {\n    flex: 1;\n    min-width: 0;\n    width: 100%;\n    border: 1px solid rgba(196, 156, 90, 0.38);\n    background: rgba(8, 6, 5, 0.88);\n    color: #f4e6ca;\n    border-radius: 6px;\n    padding: 6px 8px;\n    font-size: 12px;\n    outline: none;\n    transition: border-color 0.16s ease;\n  }\n\n  .aur-set-input:focus {\n    border-color: #7fd9ff;\n  }\n\n  .aur-set-grid-3 {\n    display: grid;\n    grid-template-columns: repeat(3, minmax(0, 1fr));\n    gap: 7px;\n  }\n\n  .aur-set-scopes {\n    display: flex;\n    flex-wrap: wrap;\n    gap: 6px;\n  }\n\n  .aur-set-scope-chip {\n    flex: 1;\n    min-width: 150px;\n    border: 1px solid rgba(196, 156, 90, 0.34);\n    background: rgba(14, 10, 8, 0.78);\n    color: #cbb590;\n    border-radius: 6px;\n    padding: 5px 8px;\n    font-size: 11px;\n    cursor: pointer;\n    display: inline-flex;\n    align-items: center;\n    justify-content: center;\n    gap: 6px;\n  }\n\n  .aur-set-scope-chip[aria-pressed=\"true\"] {\n    border-color: rgba(111, 211, 255, 0.74);\n    background: rgba(18, 44, 62, 0.78);\n    color: #d8f4ff;\n  }\n\n  .aur-set-actions {\n    display: flex;\n    flex-wrap: wrap;\n    align-items: center;\n    gap: 6px;\n    padding-top: 2px;\n  }\n\n  .aur-set-btn {\n    border: 1px solid rgba(206, 166, 98, 0.5);\n    background: linear-gradient(180deg, rgba(58, 40, 24, 0.92), rgba(29, 20, 12, 0.96));\n    color: #f2dab0;\n    border-radius: 6px;\n    padding: 5px 10px;\n    font-size: 11.5px;\n    cursor: pointer;\n    transition: border-color 0.16s ease, color 0.16s ease, background 0.16s ease;\n  }\n\n  .aur-set-btn:hover {\n    border-color: #ffe19e;\n    color: #fff5d8;\n  }\n\n  .aur-set-btn.is-primary {\n    border-color: rgba(111, 211, 255, 0.78);\n    background: linear-gradient(180deg, rgba(28, 66, 90, 0.94), rgba(16, 38, 54, 0.96));\n    color: #e4f7ff;\n  }\n\n  .aur-set-btn:disabled {\n    opacity: 0.55;\n    cursor: wait;\n  }\n\n  .aur-set-api-status {\n    font-size: 11px;\n    line-height: 1.45;\n    padding: 6px 8px;\n    border-radius: 6px;\n    border: 1px solid rgba(196, 156, 90, 0.25);\n    background: rgba(10, 7, 6, 0.72);\n    color: #c5b08d;\n    word-break: break-word;\n  }\n\n  .aur-set-api-status[data-tone=\"ok\"] {\n    border-color: rgba(104, 223, 155, 0.56);\n    color: #bbf2d0;\n    background: rgba(12, 34, 22, 0.72);\n  }\n\n  .aur-set-api-status[data-tone=\"err\"] {\n    border-color: rgba(235, 110, 90, 0.6);\n    color: #ffd0c6;\n    background: rgba(46, 16, 14, 0.74);\n  }\n\n  /* 窄栏 700 与 手机 390 响应式 */\n  #aurFloatingOrbRoot[data-vp=\"narrow\"] .aur-set-shell {\n    width: 468px;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-set-overlay {\n    padding: 18px 6px 8px;\n    align-items: flex-end;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-set-shell {\n    width: 100%;\n    max-height: 92%;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-set-crest {\n    width: 158px;\n    margin-bottom: -20px;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-set-cabinet {\n    border-width: 14px;\n    border-image-width: 24px;\n    padding: 10px 8px 8px;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-set-badge {\n    width: 32px;\n    height: 32px;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-set-grid-3 {\n    grid-template-columns: repeat(3, minmax(0, 1fr));\n    gap: 5px;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-set-scope-chip {\n    min-width: 0;\n  }\n\n  /* =========================================================================\n     开头前端素材预加载弹窗（复用胡桃木黄铜九宫格 + 齿轮星盘顶饰）\n     ========================================================================= */\n  .aur-pre-overlay {\n    position: absolute;\n    inset: 0;\n    z-index: 810;\n    display: flex;\n    align-items: center;\n    justify-content: center;\n    padding: 26px 14px 18px;\n    background: rgba(7, 5, 4, 0.58);\n    backdrop-filter: blur(2.5px);\n    opacity: 0;\n    pointer-events: none;\n    transition: opacity 0.2s ease;\n  }\n\n  .aur-pre-overlay[hidden] {\n    display: none !important;\n  }\n\n  .aur-pre-overlay[data-open=\"true\"] {\n    opacity: 1;\n    pointer-events: auto;\n  }\n\n  .aur-pre-shell {\n    position: relative;\n    width: 432px;\n    max-width: 100%;\n    display: flex;\n    flex-direction: column;\n    transform: translateY(10px) scale(0.96);\n    transition: transform 0.24s cubic-bezier(0.22, 1, 0.36, 1);\n  }\n\n  .aur-pre-overlay[data-open=\"true\"] .aur-pre-shell {\n    transform: translateY(0) scale(1);\n  }\n\n  #aurFloatingOrbRoot[data-reduced-motion=\"true\"] .aur-pre-overlay,\n  #aurFloatingOrbRoot[data-reduced-motion=\"true\"] .aur-pre-shell {\n    transition: none;\n  }\n\n  .aur-pre-crest {\n    position: relative;\n    z-index: 4;\n    width: 184px;\n    height: auto;\n    margin: 0 auto -24px;\n    display: block;\n    pointer-events: none;\n    user-select: none;\n    filter: drop-shadow(0 6px 12px rgba(0, 0, 0, 0.78));\n  }\n\n  .aur-pre-cabinet {\n    position: relative;\n    display: flex;\n    flex-direction: column;\n    gap: 11px;\n    color: #efe1c4;\n    border: 16px solid transparent;\n    border-image: url(\"https://cdn.jsdelivr.net/gh/Suits486/aurelian-assets@main/assets/ui/bgm/frame-9slice.webp\") 86 / 30px / 3px stretch;\n    padding: 16px 14px 12px;\n    background:\n      radial-gradient(ellipse at 50% 8%, rgba(108, 206, 240, 0.14), transparent 56%),\n      linear-gradient(180deg, rgba(22, 14, 10, 0.82), rgba(13, 8, 6, 0.94)),\n      url(\"https://cdn.jsdelivr.net/gh/Suits486/aurelian-assets@main/assets/ui/bgm/wood-tile.webp\") center / 176px 176px repeat;\n    box-shadow:\n      0 26px 56px rgba(0, 0, 0, 0.84),\n      inset 0 0 32px rgba(0, 0, 0, 0.76);\n    border-radius: 8px;\n  }\n\n  .aur-pre-head {\n    display: flex;\n    align-items: flex-start;\n    justify-content: space-between;\n    gap: 8px;\n  }\n\n  .aur-pre-title {\n    margin: 0;\n    font-family: \"Noto Serif SC\", \"Songti SC\", \"STSong\", Georgia, serif;\n    font-size: 16px;\n    font-weight: 700;\n    letter-spacing: 0.06em;\n    color: #f8e2b2;\n  }\n\n  .aur-pre-desc {\n    margin: 0;\n    font-size: 12px;\n    line-height: 1.62;\n    color: #d6c2a0;\n  }\n\n  .aur-pre-progress-box {\n    display: flex;\n    flex-direction: column;\n    gap: 6px;\n    padding: 8px 10px;\n    border-radius: 7px;\n    border: 1px solid rgba(206, 166, 98, 0.3);\n    background: rgba(11, 8, 6, 0.72);\n  }\n\n  .aur-pre-progress-box[hidden] {\n    display: none;\n  }\n\n  .aur-pre-prog-meta {\n    display: flex;\n    align-items: center;\n    justify-content: space-between;\n    gap: 8px;\n    font-size: 11px;\n    color: #d8c29a;\n    font-variant-numeric: tabular-nums;\n  }\n\n  .aur-pre-bar {\n    height: 7px;\n    border-radius: 999px;\n    background: rgba(255, 255, 255, 0.08);\n    border: 1px solid rgba(206, 166, 98, 0.32);\n    overflow: hidden;\n  }\n\n  .aur-pre-bar-fill {\n    width: 0%;\n    height: 100%;\n    border-radius: 999px;\n    background: linear-gradient(90deg, #c9923d 0%, #f2cb7a 45%, #7de0ff 100%);\n    box-shadow: 0 0 10px rgba(111, 211, 255, 0.55);\n    transition: width 0.16s ease;\n  }\n\n  .aur-pre-checks {\n    display: flex;\n    flex-direction: column;\n    gap: 6px;\n    padding: 2px 2px 0;\n  }\n\n  .aur-pre-check {\n    display: inline-flex;\n    align-items: center;\n    gap: 7px;\n    font-size: 11.5px;\n    color: #cab48f;\n    cursor: pointer;\n    user-select: none;\n  }\n\n  .aur-pre-check input {\n    accent-color: #6fd3ff;\n    width: 14px;\n    height: 14px;\n    cursor: pointer;\n  }\n\n  .aur-pre-actions {\n    display: flex;\n    flex-wrap: wrap;\n    gap: 8px;\n    padding-top: 2px;\n  }\n\n  .aur-pre-actions .aur-set-btn {\n    flex: 1;\n    min-width: 112px;\n    padding: 7px 10px;\n    font-size: 12.5px;\n    font-weight: 600;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-pre-overlay {\n    padding: 16px 8px 12px;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-pre-crest {\n    width: 152px;\n    margin-bottom: -20px;\n  }\n\n  #aurFloatingOrbRoot[data-vp=\"mobile\"] .aur-pre-cabinet {\n    border-width: 14px;\n    border-image-width: 24px;\n    padding: 12px 10px 10px;\n  }\n\n".split(PRIMARY_CDN).join(ACTIVE_CDN);
  const ORB_HTML = ACTIVE_CDN === PRIMARY_CDN
    ? "<!-- ===== 悬浮球宿主层 ===== -->\n      <div class=\"aur-orb-layer\" id=\"aurOrbLayer\" data-open=\"false\" data-dragging=\"false\" data-mode=\"orb\" data-drag-edge=\"none\" data-bgm=\"idle\">\n        <div class=\"aur-edge-cue\" data-edge=\"left\" aria-hidden=\"true\"></div>\n        <div class=\"aur-edge-cue\" data-edge=\"right\" aria-hidden=\"true\"></div>\n        <div class=\"aur-orb-backdrop\" id=\"aurOrbBackdrop\" aria-hidden=\"true\"></div>\n\n        <div class=\"aur-orb-anchor\" id=\"aurOrbAnchor\">\n          <!-- 展开圆盘（4 按钮：世界地图 / BGM / 图鉴 / 总设置） -->\n          <div class=\"aur-dial\" id=\"aurDialMenu\" role=\"menu\" aria-label=\"奥瑞利安功能圆盘\" hidden>\n            <svg class=\"aur-dial-plate\" viewBox=\"0 0 240 240\" aria-hidden=\"true\">\n              <defs>\n                <radialGradient id=\"aurDialBg\" cx=\"50%\" cy=\"50%\" r=\"50%\">\n                  <stop offset=\"0%\"   stop-color=\"#0d1729\" stop-opacity=\"0.96\" />\n                  <stop offset=\"52%\"  stop-color=\"#191314\" stop-opacity=\"0.95\" />\n                  <stop offset=\"86%\"  stop-color=\"#29170c\" stop-opacity=\"0.97\" />\n                  <stop offset=\"100%\" stop-color=\"#180c06\" stop-opacity=\"0.99\" />\n                </radialGradient>\n                <linearGradient id=\"aurBrassStroke\" x1=\"0%\" y1=\"0%\" x2=\"100%\" y2=\"100%\">\n                  <stop offset=\"0%\"   stop-color=\"#fff0c2\" />\n                  <stop offset=\"35%\"  stop-color=\"#e7ba66\" />\n                  <stop offset=\"70%\"  stop-color=\"#a8722d\" />\n                  <stop offset=\"100%\" stop-color=\"#f3ca78\" />\n                </linearGradient>\n                <radialGradient id=\"aurSectorHighlight\" cx=\"50%\" cy=\"50%\" r=\"52%\">\n                  <stop offset=\"34%\"  stop-color=\"#ffd57a\" stop-opacity=\"0.06\" />\n                  <stop offset=\"72%\"  stop-color=\"#f2cb7a\" stop-opacity=\"0.28\" />\n                  <stop offset=\"100%\" stop-color=\"#fff0c2\" stop-opacity=\"0.44\" />\n                </radialGradient>\n              </defs>\n\n              <circle cx=\"120\" cy=\"120\" r=\"114\" fill=\"url(#aurDialBg)\" stroke=\"url(#aurBrassStroke)\" stroke-width=\"3\" />\n              <circle cx=\"120\" cy=\"120\" r=\"108\" fill=\"none\" stroke=\"rgba(242,203,122,0.34)\" stroke-width=\"1\" stroke-dasharray=\"3 5\" />\n              <circle cx=\"120\" cy=\"120\" r=\"44\"  fill=\"rgba(10,16,28,0.88)\" stroke=\"url(#aurBrassStroke)\" stroke-width=\"1.8\" />\n              <circle cx=\"120\" cy=\"120\" r=\"39\"  fill=\"none\" stroke=\"rgba(111,211,255,0.28)\" stroke-width=\"0.9\" />\n\n              <path class=\"aur-dial-sector-glow\" data-dir=\"north\" d=\"M 120 120 L 42 42 A 110 110 0 0 1 198 42 Z\" fill=\"url(#aurSectorHighlight)\" />\n              <path class=\"aur-dial-sector-glow\" data-dir=\"east\"  d=\"M 120 120 L 198 42 A 110 110 0 0 1 198 198 Z\" fill=\"url(#aurSectorHighlight)\" />\n              <path class=\"aur-dial-sector-glow\" data-dir=\"south\" d=\"M 120 120 L 198 198 A 110 110 0 0 1 42 198 Z\" fill=\"url(#aurSectorHighlight)\" />\n              <path class=\"aur-dial-sector-glow\" data-dir=\"west\"  d=\"M 120 120 L 42 198 A 110 110 0 0 1 42 42 Z\" fill=\"url(#aurSectorHighlight)\" />\n\n              <g stroke=\"rgba(231,186,102,0.36)\" stroke-width=\"1.2\">\n                <line x1=\"89\" y1=\"89\" x2=\"43\" y2=\"43\" />\n                <line x1=\"151\" y1=\"89\" x2=\"197\" y2=\"43\" />\n                <line x1=\"151\" y1=\"151\" x2=\"197\" y2=\"197\" />\n                <line x1=\"89\" y1=\"151\" x2=\"43\" y2=\"197\" />\n              </g>\n\n              <g fill=\"#f2cb7a\" stroke=\"#45270b\" stroke-width=\"0.8\">\n                <circle cx=\"120\" cy=\"6\"   r=\"2.6\" />\n                <circle cx=\"234\" cy=\"120\" r=\"2.6\" />\n                <circle cx=\"120\" cy=\"234\" r=\"2.6\" />\n                <circle cx=\"6\"   cy=\"120\" r=\"2.6\" />\n                <polygon points=\"41,38 44,41 41,44 38,41\" />\n                <polygon points=\"199,38 202,41 199,44 196,41\" />\n                <polygon points=\"199,196 202,199 199,202 196,199\" />\n                <polygon points=\"41,196 44,199 41,202 38,199\" />\n              </g>\n\n              <g class=\"aur-dial-needle\">\n                <polygon points=\"120,69 125.5,79 120,76.2 114.5,79\" fill=\"#fff4cf\" stroke=\"#5b3511\" stroke-width=\"0.9\" />\n              </g>\n            </svg>\n\n            <!-- 北：世界地图 -->\n            <button type=\"button\" class=\"aur-dial-item\" role=\"menuitem\" data-dir=\"north\" data-action=\"world.map\">\n              <span class=\"aur-dial-icon-wrap\" aria-hidden=\"true\">\n                <svg class=\"aur-dial-icon\" viewBox=\"0 0 24 24\" fill=\"none\">\n                  <path d=\"M3.5 6.2L9 4L15 6.2L20.5 4V17.8L15 20L9 17.8L3.5 20V6.2Z\" fill=\"rgba(242,203,122,0.16)\" stroke=\"#f2cb7a\" stroke-width=\"1.6\" stroke-linejoin=\"round\" />\n                  <path d=\"M9 4V17.8M15 6.2V20\" stroke=\"#c18d43\" stroke-width=\"1.3\" />\n                  <circle cx=\"12\" cy=\"11.2\" r=\"2.1\" fill=\"#fff2c6\" stroke=\"#56320e\" stroke-width=\"0.9\" />\n                </svg>\n              </span>\n              <span class=\"aur-dial-label\">世界地图</span>\n            </button>\n\n            <!-- 东：BGM -->\n            <button type=\"button\" class=\"aur-dial-item\" role=\"menuitem\" data-dir=\"east\" data-action=\"audio.bgm\">\n              <span class=\"aur-dial-icon-wrap\" aria-hidden=\"true\">\n                <svg class=\"aur-dial-icon\" viewBox=\"0 0 24 24\" fill=\"none\">\n                  <path d=\"M9.5 17.5V6.6L19 4.5V15.4\" stroke=\"#f2cb7a\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\" />\n                  <path d=\"M9.5 10.2L19 8.1\" stroke=\"#c18d43\" stroke-width=\"1.3\" />\n                  <ellipse cx=\"7.2\" cy=\"17.8\" rx=\"2.6\" ry=\"2.1\" fill=\"rgba(242,203,122,0.28)\" stroke=\"#fff0c2\" stroke-width=\"1.5\" />\n                  <ellipse cx=\"16.7\" cy=\"15.8\" rx=\"2.6\" ry=\"2.1\" fill=\"rgba(242,203,122,0.28)\" stroke=\"#fff0c2\" stroke-width=\"1.5\" />\n                </svg>\n                <span class=\"aur-bgm-dot\" title=\"BGM 播放中\"></span>\n              </span>\n              <span class=\"aur-dial-label\">BGM</span>\n            </button>\n\n            <!-- 南：图鉴 -->\n            <button type=\"button\" class=\"aur-dial-item\" role=\"menuitem\" data-dir=\"south\" data-action=\"codex.open\">\n              <span class=\"aur-dial-icon-wrap\" aria-hidden=\"true\">\n                <svg class=\"aur-dial-icon\" viewBox=\"0 0 24 24\" fill=\"none\">\n                  <path d=\"M5 4.5H16.8C18 4.5 19 5.5 19 6.7V19.5H7.2C6 19.5 5 18.5 5 17.3V4.5Z\" fill=\"rgba(242,203,122,0.16)\" stroke=\"#f2cb7a\" stroke-width=\"1.6\" stroke-linejoin=\"round\" />\n                  <path d=\"M5 16.8C5 15.8 5.9 15 7 15H19\" stroke=\"#c18d43\" stroke-width=\"1.3\" />\n                  <path d=\"M12 7.2L12.8 9.2L14.8 10L12.8 10.8L12 12.8L11.2 10.8L9.2 10L11.2 9.2L12 7.2Z\" fill=\"#fff2c6\" />\n                </svg>\n              </span>\n              <span class=\"aur-dial-label\">图鉴</span>\n            </button>\n\n            <!-- 西：总设置 -->\n            <button type=\"button\" class=\"aur-dial-item\" role=\"menuitem\" data-dir=\"west\" data-action=\"settings.open\">\n              <span class=\"aur-dial-icon-wrap\" aria-hidden=\"true\">\n                <svg class=\"aur-dial-icon\" viewBox=\"0 0 24 24\" fill=\"none\">\n                  <path d=\"M12 8.6A3.4 3.4 0 1 0 12 15.4A3.4 3.4 0 1 0 12 8.6Z\" fill=\"rgba(242,203,122,0.22)\" stroke=\"#fff0c2\" stroke-width=\"1.5\" />\n                  <path d=\"M12 3.5V5.7M12 18.3V20.5M3.5 12H5.7M18.3 12H20.5M6 6L7.6 7.6M16.4 16.4L18 18M18 6L16.4 7.6M7.6 16.4L6 18\" stroke=\"#f2cb7a\" stroke-width=\"1.7\" stroke-linecap=\"round\" />\n                  <circle cx=\"12\" cy=\"12\" r=\"6.4\" stroke=\"rgba(193,141,67,0.72)\" stroke-width=\"1.2\" stroke-dasharray=\"2.4 2.4\" />\n                </svg>\n              </span>\n              <span class=\"aur-dial-label\">总设置</span>\n            </button>\n          </div>\n\n          <!-- 悬浮球 / 靠边侧边栏双态本体按钮 -->\n          <button\n            type=\"button\"\n            class=\"aur-orb-btn\"\n            id=\"aurOrbBtn\"\n            aria-label=\"打开奥瑞利安功能圆盘\"\n            aria-controls=\"aurDialMenu\"\n            aria-expanded=\"false\"\n            title=\"单击展开圆盘 · 自由拖动 · 推至左右边缘自动收缩为侧边栏\"\n          >\n            <!-- 形态 A：圆球星盘 -->\n            <span class=\"aur-orb-visual\" aria-hidden=\"true\">\n              <svg class=\"aur-orb-svg\" viewBox=\"0 0 64 64\">\n                <defs>\n                  <linearGradient id=\"aurOrbBrass\" x1=\"12%\" y1=\"8%\" x2=\"88%\" y2=\"92%\">\n                    <stop offset=\"0%\"   stop-color=\"#fff4cc\" />\n                    <stop offset=\"30%\"  stop-color=\"#ecc06c\" />\n                    <stop offset=\"68%\"  stop-color=\"#9e6926\" />\n                    <stop offset=\"100%\" stop-color=\"#f3c976\" />\n                  </linearGradient>\n                  <radialGradient id=\"aurOrbCore\" cx=\"38%\" cy=\"34%\" r=\"64%\">\n                    <stop offset=\"0%\"   stop-color=\"#356799\" />\n                    <stop offset=\"38%\"  stop-color=\"#193357\" />\n                    <stop offset=\"78%\"  stop-color=\"#0d182b\" />\n                    <stop offset=\"100%\" stop-color=\"#070c16\" />\n                  </radialGradient>\n                  <radialGradient id=\"aurOrbGoldGlow\" cx=\"50%\" cy=\"50%\" r=\"50%\">\n                    <stop offset=\"0%\"   stop-color=\"#ffe7a3\" stop-opacity=\"0.52\" />\n                    <stop offset=\"60%\"  stop-color=\"#6fd3ff\" stop-opacity=\"0.16\" />\n                    <stop offset=\"100%\" stop-color=\"#6fd3ff\" stop-opacity=\"0\" />\n                  </radialGradient>\n                </defs>\n\n                <circle class=\"aur-orb-bgm-ring\" cx=\"32\" cy=\"32\" r=\"29\" fill=\"none\" stroke=\"#f2cb7a\" stroke-width=\"1.6\" />\n                <circle cx=\"32\" cy=\"32\" r=\"30\" fill=\"#1d1008\" stroke=\"url(#aurOrbBrass)\" stroke-width=\"2.6\" />\n\n                <g class=\"aur-orb-ring-outer\">\n                  <circle cx=\"32\" cy=\"32\" r=\"26.5\" fill=\"none\" stroke=\"rgba(242,203,122,0.52)\" stroke-width=\"1.1\" stroke-dasharray=\"2.2 4.4\" />\n                  <polygon points=\"32,2.5 34,6.2 30,6.2\" fill=\"#fff2c6\" />\n                  <polygon points=\"61.5,32 57.8,34 57.8,30\" fill=\"#e7ba66\" />\n                  <polygon points=\"32,61.5 34,57.8 30,57.8\" fill=\"#e7ba66\" />\n                  <polygon points=\"2.5,32 6.2,34 6.2,30\" fill=\"#e7ba66\" />\n                </g>\n\n                <circle cx=\"32\" cy=\"32\" r=\"22.4\" fill=\"url(#aurOrbCore)\" stroke=\"url(#aurOrbBrass)\" stroke-width=\"1.6\" />\n                <circle class=\"aur-orb-core-pulse\" cx=\"32\" cy=\"32\" r=\"19\" fill=\"url(#aurOrbGoldGlow)\" />\n                <path d=\"M 19 23 A 15 15 0 0 1 39 14 A 18 14 0 0 0 19 23 Z\" fill=\"rgba(255,255,255,0.28)\" />\n\n                <g class=\"aur-orb-star\">\n                  <path d=\"M32 14.5 L34.8 27.6 L46 21.5 L36.4 30.8 L49.5 32 L36.4 33.2 L46 42.5 L34.8 36.4 L32 49.5 L29.2 36.4 L18 42.5 L27.6 33.2 L14.5 32 L27.6 30.8 L18 21.5 L29.2 27.6 Z\"\n                        fill=\"url(#aurOrbBrass)\" stroke=\"#3e2309\" stroke-width=\"0.7\" stroke-linejoin=\"round\" />\n                  <circle cx=\"32\" cy=\"32\" r=\"3.4\" fill=\"#fff7dc\" stroke=\"#6d4316\" stroke-width=\"1\" />\n                </g>\n\n                <g class=\"aur-orb-close-mark\" stroke=\"#fff2c6\" stroke-width=\"2.4\" stroke-linecap=\"round\">\n                  <line x1=\"25\" y1=\"25\" x2=\"39\" y2=\"39\" />\n                  <line x1=\"39\" y1=\"25\" x2=\"25\" y2=\"39\" />\n                </g>\n              </svg>\n            </span>\n\n            <!-- 形态 B：靠边自动收缩后的纤薄魔导侧边栏 -->\n            <span class=\"aur-side-tab\" aria-hidden=\"true\">\n              <span class=\"aur-tab-rivet\"></span>\n              <svg class=\"aur-tab-chevron\" viewBox=\"0 0 10 10\" fill=\"none\">\n                <path d=\"M6.8 1.6L3.2 5L6.8 8.4\" stroke=\"#fff0c2\" stroke-width=\"1.6\" stroke-linecap=\"round\" stroke-linejoin=\"round\" />\n              </svg>\n              <span class=\"aur-tab-core\"></span>\n              <span class=\"aur-tab-rivet\"></span>\n            </span>\n          </button>\n        </div>\n\n        <!-- 轻量命令路由反馈条 -->\n        <div class=\"aur-toast\" id=\"aurToast\" role=\"status\" aria-live=\"polite\" data-show=\"false\">\n          <div class=\"aur-toast-head\">\n            <span class=\"aur-toast-title\" id=\"aurToastTitle\">命令回执</span>\n            <button type=\"button\" class=\"aur-toast-close\" id=\"aurToastClose\" aria-label=\"关闭提示\">×</button>\n          </div>\n          <div class=\"aur-toast-desc\" id=\"aurToastDesc\"></div>\n        </div>\n      </div>\n\n      <!-- ===== 可交互世界地图浮窗（挂接 world.map 命令 · 真实羊皮纸外框 + 大陆纪事独立页） ===== -->\n      <div class=\"aur-map-overlay\" id=\"aurMapOverlay\" data-open=\"false\" hidden>\n        <div class=\"aur-map-dialog\" role=\"dialog\" aria-modal=\"true\" aria-labelledby=\"aurMapHeading\" data-page=\"map\">\n          <div class=\"aur-map-shell\">\n            <header class=\"aur-map-header\">\n              <div class=\"aur-map-title-group\">\n                <span class=\"aur-map-emblem\" aria-hidden=\"true\">\n                  <img id=\"aurMapEmblemImg\" src=\"https://cdn.jsdelivr.net/gh/Suits486/aurelian-assets@main/assets/ui/map-crests/crest-aurelian.webp\" alt=\"\" draggable=\"false\" />\n                </span>\n                <div class=\"aur-map-heading-wrap\">\n                  <h2 class=\"aur-map-heading\" id=\"aurMapHeading\">奥瑞利安大陆版图</h2>\n                  <span class=\"aur-map-world-pill\" id=\"aurMapWorldPill\"></span>\n                </div>\n              </div>\n              <nav class=\"aur-map-page-switch\" role=\"tablist\" aria-label=\"地图视图切换\">\n                <button type=\"button\" class=\"aur-map-page-tab\" id=\"aurMapPageMapBtn\" role=\"tab\" aria-selected=\"true\" data-page-target=\"map\">大陆版图</button>\n                <button type=\"button\" class=\"aur-map-page-tab\" id=\"aurMapNewsBtn\" role=\"tab\" aria-selected=\"false\" data-page-target=\"chronicle\" title=\"查看世界动态变化与十域各地动态\">\n                  <span>大陆纪事</span>\n                  <span class=\"aur-page-tab-badge\" id=\"aurNewsTabBadge\" hidden>0</span>\n                </button>\n              </nav>\n              <div class=\"aur-map-toolbar\">\n                <button type=\"button\" class=\"aur-map-chip aur-map-realm-btn\" id=\"aurMapSwitchRealm\" hidden title=\"切换奥瑞利安大陆与伊甸残墟海图\">伊甸残墟</button>\n                <button type=\"button\" class=\"aur-map-chip aur-map-only-ctrl\" id=\"aurMapToggleRoutes\" aria-pressed=\"true\">商路</button>\n                <button type=\"button\" class=\"aur-map-chip aur-map-only-ctrl\" id=\"aurMapToggleAllLocs\" aria-pressed=\"false\">全地标</button>\n                <button type=\"button\" class=\"aur-map-chip aur-map-only-ctrl\" id=\"aurMapToggleLive\" aria-pressed=\"true\">人物/产业</button>\n                <button type=\"button\" class=\"aur-map-chip aur-map-only-ctrl\" id=\"aurMapToggleDrawer\" aria-pressed=\"true\">风貌志</button>\n                <button type=\"button\" class=\"aur-map-close\" id=\"aurMapCloseBtn\" aria-label=\"关闭世界地图\">×</button>\n              </div>\n            </header>\n\n            <div class=\"aur-map-body\" id=\"aurMapBody\">\n              <div class=\"aur-map-viewport\" id=\"aurMapViewport\" data-panning=\"false\" aria-label=\"奥瑞利安世界地图画布，支持拖拽平移与滚轮或双指缩放\">\n                <div class=\"aur-map-stage\" id=\"aurMapStage\">\n                  <canvas class=\"aur-map-canvas\" id=\"aurMapCanvas\" aria-hidden=\"true\"></canvas>\n                  <img class=\"aur-map-img\" id=\"aurMapImg\" src=\"https://cdn.jsdelivr.net/gh/Suits486/aurelian-assets@main/assets/ui/world-map.webp\" alt=\"奥瑞利安大陆无字手绘羊皮纸海图\" draggable=\"false\" />\n                  <svg class=\"aur-map-svg\" id=\"aurMapSvg\" viewBox=\"0 0 1600 900\" preserveAspectRatio=\"none\" aria-hidden=\"true\">\n                    <defs>\n                      <radialGradient id=\"aurSeFogGrad\" cx=\"62%\" cy=\"62%\" r=\"58%\">\n                        <stop offset=\"0%\" stop-color=\"#e9f1f4\" stop-opacity=\"0.88\" />\n                        <stop offset=\"48%\" stop-color=\"#d5e2e8\" stop-opacity=\"0.62\" />\n                        <stop offset=\"78%\" stop-color=\"#b8ccd6\" stop-opacity=\"0.22\" />\n                        <stop offset=\"100%\" stop-color=\"#b8ccd6\" stop-opacity=\"0\" />\n                      </radialGradient>\n                      <radialGradient id=\"aurSelectGlow\" cx=\"50%\" cy=\"50%\" r=\"50%\">\n                        <stop offset=\"0%\" stop-color=\"#fff0b8\" stop-opacity=\"0.52\" />\n                        <stop offset=\"70%\" stop-color=\"#c98f32\" stop-opacity=\"0.2\" />\n                        <stop offset=\"100%\" stop-color=\"#c98f32\" stop-opacity=\"0\" />\n                      </radialGradient>\n                      <clipPath id=\"aurMapInnerClip\">\n                        <rect x=\"8\" y=\"8\" width=\"1584\" height=\"884\" rx=\"2\" />\n                      </clipPath>\n                    </defs>\n                    <g class=\"aur-map-routes\" id=\"aurMapRoutesGroup\" data-visible=\"true\" clip-path=\"url(#aurMapInnerClip)\"></g>\n                    <g clip-path=\"url(#aurMapInnerClip)\">\n                      <g class=\"aur-map-fog-drift\" id=\"aurMapFogGroup\">\n                        <ellipse cx=\"1488\" cy=\"804\" rx=\"185\" ry=\"132\" fill=\"url(#aurSeFogGrad)\" />\n                        <ellipse cx=\"1430\" cy=\"850\" rx=\"150\" ry=\"96\" fill=\"url(#aurSeFogGrad)\" opacity=\"0.72\" />\n                      </g>\n                    </g>\n                    <g id=\"aurMapSelectionGroup\" style=\"display:none\">\n                      <circle id=\"aurMapSelectionGlow\" cx=\"0\" cy=\"0\" r=\"40\" fill=\"url(#aurSelectGlow)\" />\n                      <circle id=\"aurMapSelectionRing\" cx=\"0\" cy=\"0\" r=\"28\" fill=\"none\" stroke=\"#8f2d1e\" stroke-width=\"2.2\" stroke-dasharray=\"5 4\" />\n                    </g>\n                  </svg>\n                </div>\n                <div class=\"aur-map-pin-overlay\" id=\"aurMapPinOverlay\">\n                  <div class=\"aur-map-markers\" id=\"aurMapRegionMarkers\"></div>\n                  <div class=\"aur-map-markers\" id=\"aurMapLocMarkers\"></div>\n                  <div class=\"aur-map-markers aur-live-layer\" id=\"aurMapLiveMarkers\" data-visible=\"true\"></div>\n                </div>\n\n                <div class=\"aur-map-error\" id=\"aurMapError\" data-show=\"false\" role=\"alert\">\n                  <div>地图加载失败，请检查网络连接后重试。</div>\n                  <button type=\"button\" class=\"aur-map-ctrl-btn\" id=\"aurMapRetryImg\">重试加载底图</button>\n                </div>\n\n                <div class=\"aur-map-legend\" aria-hidden=\"true\">\n                  <span class=\"aur-legend-item\"><span class=\"aur-legend-dot\" style=\"background:#d48d1e\"></span>你所在</span>\n                  <span class=\"aur-legend-item\"><span class=\"aur-legend-dot\" style=\"background:#2f8f5b\"></span>已知角色</span>\n                  <span class=\"aur-legend-item\"><span class=\"aur-legend-dot\" style=\"background:#a3521e;border-radius:2px\"></span>名下产业</span>\n                  <span class=\"aur-legend-item\">放大隐藏国徽 · 显 37 处地标</span>\n                </div>\n\n                <div class=\"aur-map-controls\" role=\"group\" aria-label=\"地图缩放与定位控件\">\n                  <button type=\"button\" class=\"aur-map-ctrl-btn\" id=\"aurMapZoomOut\" aria-label=\"缩小地图\">−</button>\n                  <span class=\"aur-map-zoom-val\" id=\"aurMapZoomVal\">100%</span>\n                  <button type=\"button\" class=\"aur-map-ctrl-btn\" id=\"aurMapZoomIn\" aria-label=\"放大地图\">+</button>\n                  <button type=\"button\" class=\"aur-map-ctrl-btn\" id=\"aurMapResetBtn\" title=\"重置为全大陆总览\">全图</button>\n                  <button type=\"button\" class=\"aur-map-ctrl-btn\" id=\"aurMapLocateBtn\" title=\"飞镜定位到玩家当前位置\">定位</button>\n                </div>\n              </div>\n\n              <aside class=\"aur-map-drawer\" id=\"aurMapDrawer\" data-collapsed=\"false\" aria-label=\"地标风貌志\">\n                <div class=\"aur-drawer-head\">\n                  <div class=\"aur-drawer-crumb-row\">\n                    <button type=\"button\" class=\"aur-drawer-crumb\" id=\"aurDrawerCrumb\" hidden></button>\n                    <button type=\"button\" class=\"aur-map-ctrl-btn\" id=\"aurDrawerFlyBtn\" style=\"height:24px;font-size:11px;padding:0 8px\">聚焦位置</button>\n                  </div>\n                  <div class=\"aur-drawer-title-row\">\n                    <img class=\"aur-drawer-crest\" id=\"aurDrawerCrest\" alt=\"\" hidden />\n                    <div class=\"aur-drawer-title-col\">\n                      <h3 class=\"aur-drawer-title\" id=\"aurDrawerTitle\">奥斯兰王国</h3>\n                      <div class=\"aur-drawer-sub\" id=\"aurDrawerSub\"></div>\n                    </div>\n                  </div>\n                </div>\n\n                <div class=\"aur-drawer-body\" id=\"aurPanelLore\" aria-label=\"风貌与驻留信息\"></div>\n              </aside>\n            </div>\n\n            <!-- ===== 独立页面：大陆纪事（世界动态变化 + 十域各地动态） ===== -->\n            <section class=\"aur-map-chronicle\" id=\"aurMapChronicle\" hidden aria-label=\"大陆纪事 · 世界与地区动态\"></section>\n          </div>\n        </div>\n      </div>\n\n      <!-- ===== 奥瑞利安异闻录 · 实体摊开古书 UI（人物录 + 魔物志，挂接 codex.open） ===== -->\n      <div class=\"aur-codex-overlay\" id=\"aurCodexOverlay\" data-open=\"false\" hidden>\n        <div class=\"aur-codex-dialog\" id=\"aurCodexDialog\" data-mobile-page=\"index\" role=\"dialog\" aria-modal=\"true\" aria-labelledby=\"aurCodexHeading\">\n          <img class=\"aur-book-spread-bg\" id=\"aurBookSpreadBg\" src=\"https://cdn.jsdelivr.net/gh/Suits486/aurelian-assets@main/assets/ui/codex/book-spread.webp\" alt=\"\" draggable=\"false\" />\n\n          <header class=\"aur-codex-header\">\n            <div class=\"aur-codex-vol-tabs\" role=\"tablist\" aria-label=\"异闻录分卷书签\">\n              <button type=\"button\" class=\"aur-codex-vol-btn\" id=\"aurCodexVolChars\" role=\"tab\" aria-selected=\"true\" data-vol=\"characters\">卷一 · 人物录</button>\n              <button type=\"button\" class=\"aur-codex-vol-btn\" id=\"aurCodexVolBestiary\" role=\"tab\" aria-selected=\"false\" data-vol=\"bestiary\">卷二 · 魔物志</button>\n            </div>\n            <div class=\"aur-codex-clasps\">\n              <button type=\"button\" class=\"aur-book-clasp-btn\" id=\"aurCodexRevealAll\" aria-pressed=\"false\" title=\"开启后解开全部防剧透的星月火漆封印\">图鉴全开</button>\n              <button type=\"button\" class=\"aur-book-clasp-btn\" id=\"aurCodexCloseBtn\" aria-label=\"合上异闻录\">合上典籍 ×</button>\n            </div>\n          </header>\n\n          <div class=\"aur-codex-body\">\n            <!-- 左页：目录页 -->\n            <aside class=\"aur-codex-sidebar\" aria-label=\"异闻录左页目录\">\n              <div class=\"aur-book-page-head\">\n                <h2 class=\"aur-book-vol-title\" id=\"aurCodexHeading\">奥瑞利安异闻录 · 人物录</h2>\n                <div class=\"aur-codex-progress\" id=\"aurCodexProgress\"></div>\n                <img class=\"aur-book-divider\" src=\"https://cdn.jsdelivr.net/gh/Suits486/aurelian-assets@main/assets/ui/codex/ink-divider.webp\" alt=\"\" draggable=\"false\" />\n              </div>\n              <div class=\"aur-codex-filters\" id=\"aurCodexFilters\"></div>\n              <div class=\"aur-codex-list\" id=\"aurCodexList\"></div>\n              <div class=\"aur-book-folio-num\" id=\"aurBookLeftNum\">— Ⅰ —</div>\n            </aside>\n\n            <!-- 右页：详录手记页 -->\n            <section class=\"aur-codex-detail\" id=\"aurCodexDetail\" aria-label=\"异闻录右页详录\"></section>\n          </div>\n        </div>\n      </div>\n\n      <!-- ===== 奥瑞利安魔导留声匣 · BGM 宿主不断播浮窗（挂接 audio.bgm） ===== -->\n      <aside\n        class=\"aur-bgm-dock\"\n        id=\"aurBgmDock\"\n        data-open=\"false\"\n        data-playing=\"false\"\n        role=\"dialog\"\n        aria-label=\"奥瑞利安魔导留声匣 BGM 播放器\"\n        hidden\n      >\n        <img class=\"aur-bgm-crest\" src=\"https://cdn.jsdelivr.net/gh/Suits486/aurelian-assets@main/assets/ui/bgm/crest-top.webp\" alt=\"\" draggable=\"false\" />\n        <div class=\"aur-bgm-cabinet\">\n          <div class=\"aur-bgm-inner\">\n            <header class=\"aur-bgm-head\">\n              <div class=\"aur-bgm-scene-pill\" id=\"aurBgmScenePill\" data-kind=\"region\" title=\"当前自动跟随的场景上下文\">\n                <span class=\"aur-bgm-scene-dot\" aria-hidden=\"true\"></span>\n                <span id=\"aurBgmSceneText\">奥斯兰王国 · 清晨</span>\n              </div>\n              <div class=\"aur-bgm-head-actions\">\n                <button type=\"button\" class=\"aur-bgm-mini-btn\" id=\"aurBgmFollowBtn\" aria-pressed=\"true\" title=\"自动按大区 / 昼夜 / 战斗切歌\">跟随剧情</button>\n                <button type=\"button\" class=\"aur-bgm-close-btn\" id=\"aurBgmCloseBtn\" aria-label=\"收起 BGM 留声匣\" title=\"收起面板（不断播）\">×</button>\n              </div>\n            </header>\n\n            <section class=\"aur-bgm-stage\" aria-label=\"当前播放曲目\">\n              <div class=\"aur-bgm-turntable\" aria-hidden=\"true\">\n                <span class=\"aur-bgm-disc-halo\"></span>\n                <img class=\"aur-bgm-disc\" src=\"https://cdn.jsdelivr.net/gh/Suits486/aurelian-assets@main/assets/ui/bgm/disc.webp\" alt=\"\" draggable=\"false\" />\n                <img class=\"aur-bgm-tonearm\" src=\"https://cdn.jsdelivr.net/gh/Suits486/aurelian-assets@main/assets/ui/bgm/tonearm.webp\" alt=\"\" draggable=\"false\" />\n              </div>\n              <div class=\"aur-bgm-meta\">\n                <div class=\"aur-bgm-title-row\">\n                  <h3 class=\"aur-bgm-title\" id=\"aurBgmTitle\">麦浪与银盾</h3>\n                  <span class=\"aur-bgm-eq\" aria-hidden=\"true\"><i></i><i></i><i></i><i></i><i></i></span>\n                </div>\n                <div class=\"aur-bgm-sub\" id=\"aurBgmSub\">奥斯兰王国 · 暖风平原与白石城邦号角</div>\n                <button type=\"button\" class=\"aur-bgm-status-badge\" id=\"aurBgmStatusBadge\" data-state=\"silent\">\n                  静默待命 · 未配置音源\n                </button>\n              </div>\n            </section>\n\n            <section class=\"aur-bgm-transport\" aria-label=\"播放与音量控制\">\n              <div class=\"aur-bgm-progress-row\">\n                <span id=\"aurBgmTimeCur\">0:00</span>\n                <input type=\"range\" class=\"aur-bgm-range\" id=\"aurBgmSeek\" min=\"0\" max=\"100\" value=\"0\" aria-label=\"播放进度\" />\n                <span id=\"aurBgmTimeDur\">--:--</span>\n              </div>\n              <div class=\"aur-bgm-controls-row\">\n                <div class=\"aur-bgm-btn-group\">\n                  <button type=\"button\" class=\"aur-bgm-ctrl-btn\" id=\"aurBgmPrevBtn\" title=\"上一曲\" aria-label=\"上一曲\">⏮</button>\n                  <button type=\"button\" class=\"aur-bgm-ctrl-btn aur-bgm-play-btn\" id=\"aurBgmPlayBtn\" title=\"播放 / 暂停\" aria-label=\"播放或暂停\">▶</button>\n                  <button type=\"button\" class=\"aur-bgm-ctrl-btn\" id=\"aurBgmNextBtn\" title=\"下一曲\" aria-label=\"下一曲\">⏭</button>\n                </div>\n                <div class=\"aur-bgm-vol-wrap\">\n                  <button type=\"button\" class=\"aur-bgm-ctrl-btn\" id=\"aurBgmMuteBtn\" title=\"静音切换\" aria-label=\"静音切换\">🔊</button>\n                  <input type=\"range\" class=\"aur-bgm-range\" id=\"aurBgmVolRange\" min=\"0\" max=\"100\" value=\"68\" aria-label=\"音量\" />\n                  <span class=\"aur-bgm-vol-pct\" id=\"aurBgmVolPct\">68%</span>\n                </div>\n              </div>\n            </section>\n\n            <div class=\"aur-bgm-toggles\">\n              <button type=\"button\" class=\"aur-bgm-chip-toggle is-power\" id=\"aurBgmPowerBtn\" data-power=\"on\" aria-pressed=\"true\" title=\"彻底关闭 BGM（跨场景与刷新后保持关闭）\">\n                ⏻ 一键关闭 BGM\n              </button>\n              <button type=\"button\" class=\"aur-bgm-chip-toggle\" id=\"aurBgmCrossfadeBtn\" aria-pressed=\"true\" title=\"切歌时 1.4 秒双轨平滑淡入淡出\">\n                淡入淡出：开\n              </button>\n            </div>\n\n            <img class=\"aur-bgm-divider-img\" src=\"https://cdn.jsdelivr.net/gh/Suits486/aurelian-assets@main/assets/ui/bgm/divider.webp\" alt=\"\" draggable=\"false\" />\n\n            <div class=\"aur-bgm-pane\" id=\"aurBgmPlaylistPane\" role=\"region\" aria-label=\"BGM 曲目表\"></div>\n          </div>\n        </div>\n      </aside>\n\n      <!-- ===== 奥瑞利安魔导总控台 · 总设置浮窗（挂接 settings.open） ===== -->\n      <div class=\"aur-set-overlay\" id=\"aurSetOverlay\" data-open=\"false\" hidden>\n        <div class=\"aur-set-shell\" role=\"dialog\" aria-modal=\"true\" aria-labelledby=\"aurSetHeading\">\n          <img class=\"aur-set-crest\" src=\"https://cdn.jsdelivr.net/gh/Suits486/aurelian-assets@main/assets/ui/settings/crest-settings.webp\" alt=\"\" draggable=\"false\" />\n          <div class=\"aur-set-cabinet\">\n            <header class=\"aur-set-head\">\n              <div class=\"aur-set-title-wrap\">\n                <h2 class=\"aur-set-title\" id=\"aurSetHeading\">奇魔物语 · 魔导总控台</h2>\n                <div class=\"aur-set-subtitle\">界面外观 · 字体风格 · 画面预加载，设置仅保存在本机</div>\n              </div>\n              <button type=\"button\" class=\"aur-bgm-close-btn\" id=\"aurSetCloseBtn\" aria-label=\"关闭总设置\">×</button>\n            </header>\n\n            <div class=\"aur-set-scroll\">\n              <!-- 0. 答疑助手入口（置顶） -->\n              <section class=\"aur-set-card\" aria-label=\"答疑助手\">\n                <div class=\"aur-set-card-head\">\n                  <div class=\"aur-set-card-text\">\n                    <div class=\"aur-set-card-title\">答疑助手</div>\n                  </div>\n                  <button type=\"button\" class=\"aur-set-btn is-primary\" id=\"aurSetOpenGuideBtn\">打开</button>\n                </div>\n              </section>\n\n              <!-- 1. 对话框美化开关 -->\n              <section class=\"aur-set-card\" aria-label=\"对话框美化设置\">\n                <div class=\"aur-set-card-head\">\n                  <div class=\"aur-set-card-id\">\n                    <img class=\"aur-set-badge\" src=\"https://cdn.jsdelivr.net/gh/Suits486/aurelian-assets@main/assets/ui/settings/badge-dialogue.webp\" alt=\"\" draggable=\"false\" />\n                    <div class=\"aur-set-card-text\">\n                      <div class=\"aur-set-card-title\">正文对话框美化</div>\n                      <div class=\"aur-set-card-desc\">开启显示黑银哥特头像名牌框；关闭即时还原朴素纯正文排版</div>\n                    </div>\n                  </div>\n                  <button\n                    type=\"button\"\n                    class=\"aur-set-switch\"\n                    id=\"aurSetDialogueSwitch\"\n                    role=\"switch\"\n                    aria-checked=\"true\"\n                    aria-label=\"是否开启对话框美化\"\n                  ></button>\n                </div>\n              </section>\n\n              <!-- 1.5 双语隐藏日语开关 -->\n              <section class=\"aur-set-card\" aria-label=\"双语隐藏日语设置\">\n                <div class=\"aur-set-card-head\">\n                  <div class=\"aur-set-card-text\">\n                    <div class=\"aur-set-card-title\">隐藏双语日语原文</div>\n                    <div class=\"aur-set-card-desc\">开启后完全隐藏旁白与对话框中的日语，仅保留中文；关闭恢复中日双语</div>\n                  </div>\n                  <button\n                    type=\"button\"\n                    class=\"aur-set-switch\"\n                    id=\"aurSetHideJpSwitch\"\n                    role=\"switch\"\n                    aria-checked=\"false\"\n                    aria-label=\"是否完全隐藏双语中的日语\"\n                  ></button>\n                </div>\n              </section>\n\n              <!-- 2. 字体切换（默认典籍体 / 缝合像素） -->\n              <section class=\"aur-set-card\" aria-label=\"全局字体设置\">\n                <div class=\"aur-set-card-head\">\n                  <div class=\"aur-set-card-id\">\n                    <img class=\"aur-set-badge\" src=\"https://cdn.jsdelivr.net/gh/Suits486/aurelian-assets@main/assets/ui/settings/badge-font.webp\" alt=\"\" draggable=\"false\" />\n                    <div class=\"aur-set-card-text\">\n                      <div class=\"aur-set-card-title\">界面与正文字体</div>\n                      <div class=\"aur-set-card-desc\">自由切换默认荆南波波黑与复古像素字体，全界面即时生效</div>\n                    </div>\n                  </div>\n                </div>\n                <div class=\"aur-set-seg\" role=\"group\" aria-label=\"字体方案切换\">\n                  <button type=\"button\" class=\"aur-set-seg-btn\" id=\"aurSetFontDefault\" data-font-opt=\"default\" aria-pressed=\"true\">\n                    <span>荆南波波黑</span>\n                    <small>默认字体</small>\n                  </button>\n                  <button type=\"button\" class=\"aur-set-seg-btn\" id=\"aurSetFontFusion\" data-font-opt=\"fusion\" aria-pressed=\"false\">\n                    <span>复古像素</span>\n                    <small>经典像素风格</small>\n                  </button>\n                </div>\n                <div class=\"aur-set-font-preview\" id=\"aurSetFontPreview\">\n                  <span>灰麦镇酒馆 · HP 160 / MP 150 · 「欢迎来到奥瑞利安」</span>\n                  <span class=\"aur-set-font-tag\" id=\"aurSetFontTag\">当前：荆南波波黑（默认）</span>\n                </div>\n              </section>\n\n              <img class=\"aur-bgm-divider-img\" src=\"https://cdn.jsdelivr.net/gh/Suits486/aurelian-assets@main/assets/ui/bgm/divider.webp\" alt=\"\" draggable=\"false\" />\n\n              <!-- 3. 前端素材预加载管理 -->\n              <section class=\"aur-set-card\" aria-label=\"画面资源预加载设置\">\n                <div class=\"aur-set-card-head\">\n                  <div class=\"aur-set-card-text\">\n                    <div class=\"aur-set-card-title\">画面资源预加载</div>\n                    <div class=\"aur-set-card-desc\" id=\"aurSetPreloadDesc\">提前加载世界地图、异闻录、状态栏与战斗画面，减少首次打开时的等待</div>\n                  </div>\n                  <button\n                    type=\"button\"\n                    class=\"aur-set-switch\"\n                    id=\"aurSetAutoPreloadSwitch\"\n                    role=\"switch\"\n                    aria-checked=\"false\"\n                    aria-label=\"下次进入自动后台加载\"\n                  ></button>\n                </div>\n                <div class=\"aur-set-actions\">\n                  <button type=\"button\" class=\"aur-set-btn is-primary\" id=\"aurSetRunPreloadBtn\">立即预加载全部画面</button>\n                  <button type=\"button\" class=\"aur-set-btn\" id=\"aurSetResetPromptBtn\">恢复开场加载提示</button>\n                  <button type=\"button\" class=\"aur-set-btn\" id=\"aurSetClearCacheBtn\">清空本地缓存</button>\n                </div>\n              </section>\n\n              <!-- 4. 独立 API 统一配置（覆盖全部需独立 API 的模块） -->\n              <section class=\"aur-set-card\" aria-label=\"独立 API 统一设置\">\n                <div class=\"aur-set-card-head\">\n                  <div class=\"aur-set-card-text\">\n                    <div class=\"aur-set-card-title\">独立 API 设置</div>\n                    <div class=\"aur-set-card-desc\">OpenAI 兼容接口，统一供下方所选模块调用</div>\n                  </div>\n                  <button\n                    type=\"button\"\n                    class=\"aur-set-switch\"\n                    id=\"aurSetApiEnabledSwitch\"\n                    role=\"switch\"\n                    aria-checked=\"false\"\n                    aria-label=\"启用独立 API\"\n                  ></button>\n                </div>\n\n                <div class=\"aur-set-api-body\" id=\"aurSetApiBody\" data-disabled=\"true\">\n                  <label class=\"aur-set-field\">\n                    <span class=\"aur-set-label\">\n                      <span>API 地址</span>\n                      <span class=\"aur-set-label-hint\">如 https://api.openai.com/v1</span>\n                    </span>\n                    <input type=\"url\" class=\"aur-set-input\" id=\"aurSetApiBaseUrl\" placeholder=\"https://api.openai.com/v1\" autocomplete=\"off\" />\n                  </label>\n\n                  <label class=\"aur-set-field\">\n                    <span class=\"aur-set-label\">\n                      <span>API Key</span>\n                      <span class=\"aur-set-label-hint\">仅存本机浏览器</span>\n                    </span>\n                    <div class=\"aur-set-input-row\">\n                      <input type=\"password\" class=\"aur-set-input\" id=\"aurSetApiKey\" placeholder=\"sk-...\" autocomplete=\"off\" />\n                      <button type=\"button\" class=\"aur-set-btn\" id=\"aurSetApiToggleKeyBtn\">显示</button>\n                    </div>\n                  </label>\n\n                  <label class=\"aur-set-field\">\n                    <span class=\"aur-set-label\">\n                      <span>模型名称</span>\n                      <span class=\"aur-set-label-hint\">可手填或拉取列表</span>\n                    </span>\n                    <div class=\"aur-set-input-row\">\n                      <input type=\"text\" class=\"aur-set-input\" id=\"aurSetApiModel\" placeholder=\"gpt-4o-mini / deepseek-chat / gemini-2.5-flash\" autocomplete=\"off\" />\n                      <button type=\"button\" class=\"aur-set-btn\" id=\"aurSetApiFetchModelsBtn\">拉取模型</button>\n                    </div>\n                    <select class=\"aur-set-input\" id=\"aurSetApiModelSelect\" hidden aria-label=\"选择已拉取的模型\"></select>\n                  </label>\n\n                  <div class=\"aur-set-grid-3\">\n                    <label class=\"aur-set-field\">\n                      <span class=\"aur-set-label\"><span>温度</span></span>\n                      <input type=\"number\" class=\"aur-set-input\" id=\"aurSetApiTemp\" min=\"0\" max=\"2\" step=\"0.1\" value=\"0.7\" />\n                    </label>\n                    <label class=\"aur-set-field\">\n                      <span class=\"aur-set-label\"><span>Max Tokens</span></span>\n                      <input type=\"number\" class=\"aur-set-input\" id=\"aurSetApiMaxTokens\" min=\"64\" max=\"16384\" step=\"64\" value=\"1024\" />\n                    </label>\n                    <label class=\"aur-set-field\">\n                      <span class=\"aur-set-label\"><span>超时</span></span>\n                      <input type=\"number\" class=\"aur-set-input\" id=\"aurSetApiTimeout\" min=\"5\" max=\"180\" step=\"5\" value=\"30\" />\n                    </label>\n                  </div>\n\n                  <div class=\"aur-set-field\">\n                    <span class=\"aur-set-label\">\n                      <span>适用模块</span>\n                      <span class=\"aur-set-label-hint\">覆盖全部独立 API 功能</span>\n                    </span>\n                    <div class=\"aur-set-scopes\" role=\"group\" aria-label=\"独立 API 适用模块\">\n                      <button type=\"button\" class=\"aur-set-scope-chip\" id=\"aurSetScopeCrafting\" data-scope=\"crafting\" aria-pressed=\"true\">魔导炼成炉</button>\n                      <button type=\"button\" class=\"aur-set-scope-chip\" id=\"aurSetScopeComm\" data-scope=\"magicCommunicator\" aria-pressed=\"true\">魔法通讯器</button>\n                      <button type=\"button\" class=\"aur-set-scope-chip\" id=\"aurSetScopeGuide\" data-scope=\"guideAssistant\" aria-pressed=\"true\">冒险答疑助手</button>\n                    </div>\n                  </div>\n\n                  <div class=\"aur-set-actions\">\n                    <button type=\"button\" class=\"aur-set-btn is-primary\" id=\"aurSetApiSaveBtn\">保存配置</button>\n                    <button type=\"button\" class=\"aur-set-btn\" id=\"aurSetApiTestBtn\">测试连通</button>\n                    <button type=\"button\" class=\"aur-set-btn\" id=\"aurSetApiClearBtn\">清空配置</button>\n                  </div>\n                  <div class=\"aur-set-api-status\" id=\"aurSetApiStatus\" hidden></div>\n                </div>\n              </section>\n            </div>\n          </div>\n        </div>\n      </div>\n\n      <!-- ===== 开头前端素材预加载提示弹窗（宿主常驻后台运行，不随楼层重绘中断） ===== -->\n      <div class=\"aur-pre-overlay\" id=\"aurPreloadOverlay\" data-open=\"false\" hidden>\n        <div class=\"aur-pre-shell\" role=\"dialog\" aria-modal=\"true\" aria-labelledby=\"aurPreloadHeading\">\n          <img class=\"aur-pre-crest\" src=\"https://cdn.jsdelivr.net/gh/Suits486/aurelian-assets@main/assets/ui/settings/crest-settings.webp\" alt=\"\" draggable=\"false\" />\n          <div class=\"aur-pre-cabinet\">\n            <header class=\"aur-pre-head\">\n              <h2 class=\"aur-pre-title\" id=\"aurPreloadHeading\">奇魔物语 · 画面预加载</h2>\n              <button type=\"button\" class=\"aur-bgm-close-btn\" id=\"aurPreloadCloseBtn\" aria-label=\"关闭预加载提示\">×</button>\n            </header>\n\n            <p class=\"aur-pre-desc\" id=\"aurPreloadDesc\">\n              提前加载世界地图、古书图鉴、状态栏与战斗画面，之后打开各界面更流畅，也可随时转入后台继续游玩。\n            </p>\n\n            <div class=\"aur-pre-progress-box\" id=\"aurPreloadProgBox\" hidden>\n              <div class=\"aur-pre-prog-meta\">\n                <span id=\"aurPreloadStage\">正在准备加载…</span>\n                <span id=\"aurPreloadCount\">0 / 0</span>\n              </div>\n              <div class=\"aur-pre-bar\" role=\"progressbar\" aria-valuemin=\"0\" aria-valuemax=\"100\" aria-valuenow=\"0\" id=\"aurPreloadBar\">\n                <div class=\"aur-pre-bar-fill\" id=\"aurPreloadBarFill\"></div>\n              </div>\n            </div>\n\n            <div class=\"aur-pre-checks\">\n              <label class=\"aur-pre-check\">\n                <input type=\"checkbox\" id=\"aurPreloadAutoChk\" />\n                <span>下次进入自动在后台静默预加载</span>\n              </label>\n              <label class=\"aur-pre-check\">\n                <input type=\"checkbox\" id=\"aurPreloadDismissChk\" />\n                <span>以后不再弹出此提示，需要时可在总设置里手动开启</span>\n              </label>\n            </div>\n\n            <div class=\"aur-pre-actions\">\n              <button type=\"button\" class=\"aur-set-btn is-primary\" id=\"aurPreloadStartBtn\">开始加载</button>\n              <button type=\"button\" class=\"aur-set-btn\" id=\"aurPreloadBgBtn\" hidden>转入后台继续</button>\n              <button type=\"button\" class=\"aur-set-btn\" id=\"aurPreloadSkipBtn\">稍后再说</button>\n            </div>\n          </div>\n        </div>\n      </div>"
    : "<!-- ===== 悬浮球宿主层 ===== -->\n      <div class=\"aur-orb-layer\" id=\"aurOrbLayer\" data-open=\"false\" data-dragging=\"false\" data-mode=\"orb\" data-drag-edge=\"none\" data-bgm=\"idle\">\n        <div class=\"aur-edge-cue\" data-edge=\"left\" aria-hidden=\"true\"></div>\n        <div class=\"aur-edge-cue\" data-edge=\"right\" aria-hidden=\"true\"></div>\n        <div class=\"aur-orb-backdrop\" id=\"aurOrbBackdrop\" aria-hidden=\"true\"></div>\n\n        <div class=\"aur-orb-anchor\" id=\"aurOrbAnchor\">\n          <!-- 展开圆盘（4 按钮：世界地图 / BGM / 图鉴 / 总设置） -->\n          <div class=\"aur-dial\" id=\"aurDialMenu\" role=\"menu\" aria-label=\"奥瑞利安功能圆盘\" hidden>\n            <svg class=\"aur-dial-plate\" viewBox=\"0 0 240 240\" aria-hidden=\"true\">\n              <defs>\n                <radialGradient id=\"aurDialBg\" cx=\"50%\" cy=\"50%\" r=\"50%\">\n                  <stop offset=\"0%\"   stop-color=\"#0d1729\" stop-opacity=\"0.96\" />\n                  <stop offset=\"52%\"  stop-color=\"#191314\" stop-opacity=\"0.95\" />\n                  <stop offset=\"86%\"  stop-color=\"#29170c\" stop-opacity=\"0.97\" />\n                  <stop offset=\"100%\" stop-color=\"#180c06\" stop-opacity=\"0.99\" />\n                </radialGradient>\n                <linearGradient id=\"aurBrassStroke\" x1=\"0%\" y1=\"0%\" x2=\"100%\" y2=\"100%\">\n                  <stop offset=\"0%\"   stop-color=\"#fff0c2\" />\n                  <stop offset=\"35%\"  stop-color=\"#e7ba66\" />\n                  <stop offset=\"70%\"  stop-color=\"#a8722d\" />\n                  <stop offset=\"100%\" stop-color=\"#f3ca78\" />\n                </linearGradient>\n                <radialGradient id=\"aurSectorHighlight\" cx=\"50%\" cy=\"50%\" r=\"52%\">\n                  <stop offset=\"34%\"  stop-color=\"#ffd57a\" stop-opacity=\"0.06\" />\n                  <stop offset=\"72%\"  stop-color=\"#f2cb7a\" stop-opacity=\"0.28\" />\n                  <stop offset=\"100%\" stop-color=\"#fff0c2\" stop-opacity=\"0.44\" />\n                </radialGradient>\n              </defs>\n\n              <circle cx=\"120\" cy=\"120\" r=\"114\" fill=\"url(#aurDialBg)\" stroke=\"url(#aurBrassStroke)\" stroke-width=\"3\" />\n              <circle cx=\"120\" cy=\"120\" r=\"108\" fill=\"none\" stroke=\"rgba(242,203,122,0.34)\" stroke-width=\"1\" stroke-dasharray=\"3 5\" />\n              <circle cx=\"120\" cy=\"120\" r=\"44\"  fill=\"rgba(10,16,28,0.88)\" stroke=\"url(#aurBrassStroke)\" stroke-width=\"1.8\" />\n              <circle cx=\"120\" cy=\"120\" r=\"39\"  fill=\"none\" stroke=\"rgba(111,211,255,0.28)\" stroke-width=\"0.9\" />\n\n              <path class=\"aur-dial-sector-glow\" data-dir=\"north\" d=\"M 120 120 L 42 42 A 110 110 0 0 1 198 42 Z\" fill=\"url(#aurSectorHighlight)\" />\n              <path class=\"aur-dial-sector-glow\" data-dir=\"east\"  d=\"M 120 120 L 198 42 A 110 110 0 0 1 198 198 Z\" fill=\"url(#aurSectorHighlight)\" />\n              <path class=\"aur-dial-sector-glow\" data-dir=\"south\" d=\"M 120 120 L 198 198 A 110 110 0 0 1 42 198 Z\" fill=\"url(#aurSectorHighlight)\" />\n              <path class=\"aur-dial-sector-glow\" data-dir=\"west\"  d=\"M 120 120 L 42 198 A 110 110 0 0 1 42 42 Z\" fill=\"url(#aurSectorHighlight)\" />\n\n              <g stroke=\"rgba(231,186,102,0.36)\" stroke-width=\"1.2\">\n                <line x1=\"89\" y1=\"89\" x2=\"43\" y2=\"43\" />\n                <line x1=\"151\" y1=\"89\" x2=\"197\" y2=\"43\" />\n                <line x1=\"151\" y1=\"151\" x2=\"197\" y2=\"197\" />\n                <line x1=\"89\" y1=\"151\" x2=\"43\" y2=\"197\" />\n              </g>\n\n              <g fill=\"#f2cb7a\" stroke=\"#45270b\" stroke-width=\"0.8\">\n                <circle cx=\"120\" cy=\"6\"   r=\"2.6\" />\n                <circle cx=\"234\" cy=\"120\" r=\"2.6\" />\n                <circle cx=\"120\" cy=\"234\" r=\"2.6\" />\n                <circle cx=\"6\"   cy=\"120\" r=\"2.6\" />\n                <polygon points=\"41,38 44,41 41,44 38,41\" />\n                <polygon points=\"199,38 202,41 199,44 196,41\" />\n                <polygon points=\"199,196 202,199 199,202 196,199\" />\n                <polygon points=\"41,196 44,199 41,202 38,199\" />\n              </g>\n\n              <g class=\"aur-dial-needle\">\n                <polygon points=\"120,69 125.5,79 120,76.2 114.5,79\" fill=\"#fff4cf\" stroke=\"#5b3511\" stroke-width=\"0.9\" />\n              </g>\n            </svg>\n\n            <!-- 北：世界地图 -->\n            <button type=\"button\" class=\"aur-dial-item\" role=\"menuitem\" data-dir=\"north\" data-action=\"world.map\">\n              <span class=\"aur-dial-icon-wrap\" aria-hidden=\"true\">\n                <svg class=\"aur-dial-icon\" viewBox=\"0 0 24 24\" fill=\"none\">\n                  <path d=\"M3.5 6.2L9 4L15 6.2L20.5 4V17.8L15 20L9 17.8L3.5 20V6.2Z\" fill=\"rgba(242,203,122,0.16)\" stroke=\"#f2cb7a\" stroke-width=\"1.6\" stroke-linejoin=\"round\" />\n                  <path d=\"M9 4V17.8M15 6.2V20\" stroke=\"#c18d43\" stroke-width=\"1.3\" />\n                  <circle cx=\"12\" cy=\"11.2\" r=\"2.1\" fill=\"#fff2c6\" stroke=\"#56320e\" stroke-width=\"0.9\" />\n                </svg>\n              </span>\n              <span class=\"aur-dial-label\">世界地图</span>\n            </button>\n\n            <!-- 东：BGM -->\n            <button type=\"button\" class=\"aur-dial-item\" role=\"menuitem\" data-dir=\"east\" data-action=\"audio.bgm\">\n              <span class=\"aur-dial-icon-wrap\" aria-hidden=\"true\">\n                <svg class=\"aur-dial-icon\" viewBox=\"0 0 24 24\" fill=\"none\">\n                  <path d=\"M9.5 17.5V6.6L19 4.5V15.4\" stroke=\"#f2cb7a\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\" />\n                  <path d=\"M9.5 10.2L19 8.1\" stroke=\"#c18d43\" stroke-width=\"1.3\" />\n                  <ellipse cx=\"7.2\" cy=\"17.8\" rx=\"2.6\" ry=\"2.1\" fill=\"rgba(242,203,122,0.28)\" stroke=\"#fff0c2\" stroke-width=\"1.5\" />\n                  <ellipse cx=\"16.7\" cy=\"15.8\" rx=\"2.6\" ry=\"2.1\" fill=\"rgba(242,203,122,0.28)\" stroke=\"#fff0c2\" stroke-width=\"1.5\" />\n                </svg>\n                <span class=\"aur-bgm-dot\" title=\"BGM 播放中\"></span>\n              </span>\n              <span class=\"aur-dial-label\">BGM</span>\n            </button>\n\n            <!-- 南：图鉴 -->\n            <button type=\"button\" class=\"aur-dial-item\" role=\"menuitem\" data-dir=\"south\" data-action=\"codex.open\">\n              <span class=\"aur-dial-icon-wrap\" aria-hidden=\"true\">\n                <svg class=\"aur-dial-icon\" viewBox=\"0 0 24 24\" fill=\"none\">\n                  <path d=\"M5 4.5H16.8C18 4.5 19 5.5 19 6.7V19.5H7.2C6 19.5 5 18.5 5 17.3V4.5Z\" fill=\"rgba(242,203,122,0.16)\" stroke=\"#f2cb7a\" stroke-width=\"1.6\" stroke-linejoin=\"round\" />\n                  <path d=\"M5 16.8C5 15.8 5.9 15 7 15H19\" stroke=\"#c18d43\" stroke-width=\"1.3\" />\n                  <path d=\"M12 7.2L12.8 9.2L14.8 10L12.8 10.8L12 12.8L11.2 10.8L9.2 10L11.2 9.2L12 7.2Z\" fill=\"#fff2c6\" />\n                </svg>\n              </span>\n              <span class=\"aur-dial-label\">图鉴</span>\n            </button>\n\n            <!-- 西：总设置 -->\n            <button type=\"button\" class=\"aur-dial-item\" role=\"menuitem\" data-dir=\"west\" data-action=\"settings.open\">\n              <span class=\"aur-dial-icon-wrap\" aria-hidden=\"true\">\n                <svg class=\"aur-dial-icon\" viewBox=\"0 0 24 24\" fill=\"none\">\n                  <path d=\"M12 8.6A3.4 3.4 0 1 0 12 15.4A3.4 3.4 0 1 0 12 8.6Z\" fill=\"rgba(242,203,122,0.22)\" stroke=\"#fff0c2\" stroke-width=\"1.5\" />\n                  <path d=\"M12 3.5V5.7M12 18.3V20.5M3.5 12H5.7M18.3 12H20.5M6 6L7.6 7.6M16.4 16.4L18 18M18 6L16.4 7.6M7.6 16.4L6 18\" stroke=\"#f2cb7a\" stroke-width=\"1.7\" stroke-linecap=\"round\" />\n                  <circle cx=\"12\" cy=\"12\" r=\"6.4\" stroke=\"rgba(193,141,67,0.72)\" stroke-width=\"1.2\" stroke-dasharray=\"2.4 2.4\" />\n                </svg>\n              </span>\n              <span class=\"aur-dial-label\">总设置</span>\n            </button>\n          </div>\n\n          <!-- 悬浮球 / 靠边侧边栏双态本体按钮 -->\n          <button\n            type=\"button\"\n            class=\"aur-orb-btn\"\n            id=\"aurOrbBtn\"\n            aria-label=\"打开奥瑞利安功能圆盘\"\n            aria-controls=\"aurDialMenu\"\n            aria-expanded=\"false\"\n            title=\"单击展开圆盘 · 自由拖动 · 推至左右边缘自动收缩为侧边栏\"\n          >\n            <!-- 形态 A：圆球星盘 -->\n            <span class=\"aur-orb-visual\" aria-hidden=\"true\">\n              <svg class=\"aur-orb-svg\" viewBox=\"0 0 64 64\">\n                <defs>\n                  <linearGradient id=\"aurOrbBrass\" x1=\"12%\" y1=\"8%\" x2=\"88%\" y2=\"92%\">\n                    <stop offset=\"0%\"   stop-color=\"#fff4cc\" />\n                    <stop offset=\"30%\"  stop-color=\"#ecc06c\" />\n                    <stop offset=\"68%\"  stop-color=\"#9e6926\" />\n                    <stop offset=\"100%\" stop-color=\"#f3c976\" />\n                  </linearGradient>\n                  <radialGradient id=\"aurOrbCore\" cx=\"38%\" cy=\"34%\" r=\"64%\">\n                    <stop offset=\"0%\"   stop-color=\"#356799\" />\n                    <stop offset=\"38%\"  stop-color=\"#193357\" />\n                    <stop offset=\"78%\"  stop-color=\"#0d182b\" />\n                    <stop offset=\"100%\" stop-color=\"#070c16\" />\n                  </radialGradient>\n                  <radialGradient id=\"aurOrbGoldGlow\" cx=\"50%\" cy=\"50%\" r=\"50%\">\n                    <stop offset=\"0%\"   stop-color=\"#ffe7a3\" stop-opacity=\"0.52\" />\n                    <stop offset=\"60%\"  stop-color=\"#6fd3ff\" stop-opacity=\"0.16\" />\n                    <stop offset=\"100%\" stop-color=\"#6fd3ff\" stop-opacity=\"0\" />\n                  </radialGradient>\n                </defs>\n\n                <circle class=\"aur-orb-bgm-ring\" cx=\"32\" cy=\"32\" r=\"29\" fill=\"none\" stroke=\"#f2cb7a\" stroke-width=\"1.6\" />\n                <circle cx=\"32\" cy=\"32\" r=\"30\" fill=\"#1d1008\" stroke=\"url(#aurOrbBrass)\" stroke-width=\"2.6\" />\n\n                <g class=\"aur-orb-ring-outer\">\n                  <circle cx=\"32\" cy=\"32\" r=\"26.5\" fill=\"none\" stroke=\"rgba(242,203,122,0.52)\" stroke-width=\"1.1\" stroke-dasharray=\"2.2 4.4\" />\n                  <polygon points=\"32,2.5 34,6.2 30,6.2\" fill=\"#fff2c6\" />\n                  <polygon points=\"61.5,32 57.8,34 57.8,30\" fill=\"#e7ba66\" />\n                  <polygon points=\"32,61.5 34,57.8 30,57.8\" fill=\"#e7ba66\" />\n                  <polygon points=\"2.5,32 6.2,34 6.2,30\" fill=\"#e7ba66\" />\n                </g>\n\n                <circle cx=\"32\" cy=\"32\" r=\"22.4\" fill=\"url(#aurOrbCore)\" stroke=\"url(#aurOrbBrass)\" stroke-width=\"1.6\" />\n                <circle class=\"aur-orb-core-pulse\" cx=\"32\" cy=\"32\" r=\"19\" fill=\"url(#aurOrbGoldGlow)\" />\n                <path d=\"M 19 23 A 15 15 0 0 1 39 14 A 18 14 0 0 0 19 23 Z\" fill=\"rgba(255,255,255,0.28)\" />\n\n                <g class=\"aur-orb-star\">\n                  <path d=\"M32 14.5 L34.8 27.6 L46 21.5 L36.4 30.8 L49.5 32 L36.4 33.2 L46 42.5 L34.8 36.4 L32 49.5 L29.2 36.4 L18 42.5 L27.6 33.2 L14.5 32 L27.6 30.8 L18 21.5 L29.2 27.6 Z\"\n                        fill=\"url(#aurOrbBrass)\" stroke=\"#3e2309\" stroke-width=\"0.7\" stroke-linejoin=\"round\" />\n                  <circle cx=\"32\" cy=\"32\" r=\"3.4\" fill=\"#fff7dc\" stroke=\"#6d4316\" stroke-width=\"1\" />\n                </g>\n\n                <g class=\"aur-orb-close-mark\" stroke=\"#fff2c6\" stroke-width=\"2.4\" stroke-linecap=\"round\">\n                  <line x1=\"25\" y1=\"25\" x2=\"39\" y2=\"39\" />\n                  <line x1=\"39\" y1=\"25\" x2=\"25\" y2=\"39\" />\n                </g>\n              </svg>\n            </span>\n\n            <!-- 形态 B：靠边自动收缩后的纤薄魔导侧边栏 -->\n            <span class=\"aur-side-tab\" aria-hidden=\"true\">\n              <span class=\"aur-tab-rivet\"></span>\n              <svg class=\"aur-tab-chevron\" viewBox=\"0 0 10 10\" fill=\"none\">\n                <path d=\"M6.8 1.6L3.2 5L6.8 8.4\" stroke=\"#fff0c2\" stroke-width=\"1.6\" stroke-linecap=\"round\" stroke-linejoin=\"round\" />\n              </svg>\n              <span class=\"aur-tab-core\"></span>\n              <span class=\"aur-tab-rivet\"></span>\n            </span>\n          </button>\n        </div>\n\n        <!-- 轻量命令路由反馈条 -->\n        <div class=\"aur-toast\" id=\"aurToast\" role=\"status\" aria-live=\"polite\" data-show=\"false\">\n          <div class=\"aur-toast-head\">\n            <span class=\"aur-toast-title\" id=\"aurToastTitle\">命令回执</span>\n            <button type=\"button\" class=\"aur-toast-close\" id=\"aurToastClose\" aria-label=\"关闭提示\">×</button>\n          </div>\n          <div class=\"aur-toast-desc\" id=\"aurToastDesc\"></div>\n        </div>\n      </div>\n\n      <!-- ===== 可交互世界地图浮窗（挂接 world.map 命令 · 真实羊皮纸外框 + 大陆纪事独立页） ===== -->\n      <div class=\"aur-map-overlay\" id=\"aurMapOverlay\" data-open=\"false\" hidden>\n        <div class=\"aur-map-dialog\" role=\"dialog\" aria-modal=\"true\" aria-labelledby=\"aurMapHeading\" data-page=\"map\">\n          <div class=\"aur-map-shell\">\n            <header class=\"aur-map-header\">\n              <div class=\"aur-map-title-group\">\n                <span class=\"aur-map-emblem\" aria-hidden=\"true\">\n                  <img id=\"aurMapEmblemImg\" src=\"https://cdn.jsdelivr.net/gh/Suits486/aurelian-assets@main/assets/ui/map-crests/crest-aurelian.webp\" alt=\"\" draggable=\"false\" />\n                </span>\n                <div class=\"aur-map-heading-wrap\">\n                  <h2 class=\"aur-map-heading\" id=\"aurMapHeading\">奥瑞利安大陆版图</h2>\n                  <span class=\"aur-map-world-pill\" id=\"aurMapWorldPill\"></span>\n                </div>\n              </div>\n              <nav class=\"aur-map-page-switch\" role=\"tablist\" aria-label=\"地图视图切换\">\n                <button type=\"button\" class=\"aur-map-page-tab\" id=\"aurMapPageMapBtn\" role=\"tab\" aria-selected=\"true\" data-page-target=\"map\">大陆版图</button>\n                <button type=\"button\" class=\"aur-map-page-tab\" id=\"aurMapNewsBtn\" role=\"tab\" aria-selected=\"false\" data-page-target=\"chronicle\" title=\"查看世界动态变化与十域各地动态\">\n                  <span>大陆纪事</span>\n                  <span class=\"aur-page-tab-badge\" id=\"aurNewsTabBadge\" hidden>0</span>\n                </button>\n              </nav>\n              <div class=\"aur-map-toolbar\">\n                <button type=\"button\" class=\"aur-map-chip aur-map-realm-btn\" id=\"aurMapSwitchRealm\" hidden title=\"切换奥瑞利安大陆与伊甸残墟海图\">伊甸残墟</button>\n                <button type=\"button\" class=\"aur-map-chip aur-map-only-ctrl\" id=\"aurMapToggleRoutes\" aria-pressed=\"true\">商路</button>\n                <button type=\"button\" class=\"aur-map-chip aur-map-only-ctrl\" id=\"aurMapToggleAllLocs\" aria-pressed=\"false\">全地标</button>\n                <button type=\"button\" class=\"aur-map-chip aur-map-only-ctrl\" id=\"aurMapToggleLive\" aria-pressed=\"true\">人物/产业</button>\n                <button type=\"button\" class=\"aur-map-chip aur-map-only-ctrl\" id=\"aurMapToggleDrawer\" aria-pressed=\"true\">风貌志</button>\n                <button type=\"button\" class=\"aur-map-close\" id=\"aurMapCloseBtn\" aria-label=\"关闭世界地图\">×</button>\n              </div>\n            </header>\n\n            <div class=\"aur-map-body\" id=\"aurMapBody\">\n              <div class=\"aur-map-viewport\" id=\"aurMapViewport\" data-panning=\"false\" aria-label=\"奥瑞利安世界地图画布，支持拖拽平移与滚轮或双指缩放\">\n                <div class=\"aur-map-stage\" id=\"aurMapStage\">\n                  <canvas class=\"aur-map-canvas\" id=\"aurMapCanvas\" aria-hidden=\"true\"></canvas>\n                  <img class=\"aur-map-img\" id=\"aurMapImg\" src=\"https://cdn.jsdelivr.net/gh/Suits486/aurelian-assets@main/assets/ui/world-map.webp\" alt=\"奥瑞利安大陆无字手绘羊皮纸海图\" draggable=\"false\" />\n                  <svg class=\"aur-map-svg\" id=\"aurMapSvg\" viewBox=\"0 0 1600 900\" preserveAspectRatio=\"none\" aria-hidden=\"true\">\n                    <defs>\n                      <radialGradient id=\"aurSeFogGrad\" cx=\"62%\" cy=\"62%\" r=\"58%\">\n                        <stop offset=\"0%\" stop-color=\"#e9f1f4\" stop-opacity=\"0.88\" />\n                        <stop offset=\"48%\" stop-color=\"#d5e2e8\" stop-opacity=\"0.62\" />\n                        <stop offset=\"78%\" stop-color=\"#b8ccd6\" stop-opacity=\"0.22\" />\n                        <stop offset=\"100%\" stop-color=\"#b8ccd6\" stop-opacity=\"0\" />\n                      </radialGradient>\n                      <radialGradient id=\"aurSelectGlow\" cx=\"50%\" cy=\"50%\" r=\"50%\">\n                        <stop offset=\"0%\" stop-color=\"#fff0b8\" stop-opacity=\"0.52\" />\n                        <stop offset=\"70%\" stop-color=\"#c98f32\" stop-opacity=\"0.2\" />\n                        <stop offset=\"100%\" stop-color=\"#c98f32\" stop-opacity=\"0\" />\n                      </radialGradient>\n                      <clipPath id=\"aurMapInnerClip\">\n                        <rect x=\"8\" y=\"8\" width=\"1584\" height=\"884\" rx=\"2\" />\n                      </clipPath>\n                    </defs>\n                    <g class=\"aur-map-routes\" id=\"aurMapRoutesGroup\" data-visible=\"true\" clip-path=\"url(#aurMapInnerClip)\"></g>\n                    <g clip-path=\"url(#aurMapInnerClip)\">\n                      <g class=\"aur-map-fog-drift\" id=\"aurMapFogGroup\">\n                        <ellipse cx=\"1488\" cy=\"804\" rx=\"185\" ry=\"132\" fill=\"url(#aurSeFogGrad)\" />\n                        <ellipse cx=\"1430\" cy=\"850\" rx=\"150\" ry=\"96\" fill=\"url(#aurSeFogGrad)\" opacity=\"0.72\" />\n                      </g>\n                    </g>\n                    <g id=\"aurMapSelectionGroup\" style=\"display:none\">\n                      <circle id=\"aurMapSelectionGlow\" cx=\"0\" cy=\"0\" r=\"40\" fill=\"url(#aurSelectGlow)\" />\n                      <circle id=\"aurMapSelectionRing\" cx=\"0\" cy=\"0\" r=\"28\" fill=\"none\" stroke=\"#8f2d1e\" stroke-width=\"2.2\" stroke-dasharray=\"5 4\" />\n                    </g>\n                  </svg>\n                </div>\n                <div class=\"aur-map-pin-overlay\" id=\"aurMapPinOverlay\">\n                  <div class=\"aur-map-markers\" id=\"aurMapRegionMarkers\"></div>\n                  <div class=\"aur-map-markers\" id=\"aurMapLocMarkers\"></div>\n                  <div class=\"aur-map-markers aur-live-layer\" id=\"aurMapLiveMarkers\" data-visible=\"true\"></div>\n                </div>\n\n                <div class=\"aur-map-error\" id=\"aurMapError\" data-show=\"false\" role=\"alert\">\n                  <div>地图加载失败，请检查网络连接后重试。</div>\n                  <button type=\"button\" class=\"aur-map-ctrl-btn\" id=\"aurMapRetryImg\">重试加载底图</button>\n                </div>\n\n                <div class=\"aur-map-legend\" aria-hidden=\"true\">\n                  <span class=\"aur-legend-item\"><span class=\"aur-legend-dot\" style=\"background:#d48d1e\"></span>你所在</span>\n                  <span class=\"aur-legend-item\"><span class=\"aur-legend-dot\" style=\"background:#2f8f5b\"></span>已知角色</span>\n                  <span class=\"aur-legend-item\"><span class=\"aur-legend-dot\" style=\"background:#a3521e;border-radius:2px\"></span>名下产业</span>\n                  <span class=\"aur-legend-item\">放大隐藏国徽 · 显 37 处地标</span>\n                </div>\n\n                <div class=\"aur-map-controls\" role=\"group\" aria-label=\"地图缩放与定位控件\">\n                  <button type=\"button\" class=\"aur-map-ctrl-btn\" id=\"aurMapZoomOut\" aria-label=\"缩小地图\">−</button>\n                  <span class=\"aur-map-zoom-val\" id=\"aurMapZoomVal\">100%</span>\n                  <button type=\"button\" class=\"aur-map-ctrl-btn\" id=\"aurMapZoomIn\" aria-label=\"放大地图\">+</button>\n                  <button type=\"button\" class=\"aur-map-ctrl-btn\" id=\"aurMapResetBtn\" title=\"重置为全大陆总览\">全图</button>\n                  <button type=\"button\" class=\"aur-map-ctrl-btn\" id=\"aurMapLocateBtn\" title=\"飞镜定位到玩家当前位置\">定位</button>\n                </div>\n              </div>\n\n              <aside class=\"aur-map-drawer\" id=\"aurMapDrawer\" data-collapsed=\"false\" aria-label=\"地标风貌志\">\n                <div class=\"aur-drawer-head\">\n                  <div class=\"aur-drawer-crumb-row\">\n                    <button type=\"button\" class=\"aur-drawer-crumb\" id=\"aurDrawerCrumb\" hidden></button>\n                    <button type=\"button\" class=\"aur-map-ctrl-btn\" id=\"aurDrawerFlyBtn\" style=\"height:24px;font-size:11px;padding:0 8px\">聚焦位置</button>\n                  </div>\n                  <div class=\"aur-drawer-title-row\">\n                    <img class=\"aur-drawer-crest\" id=\"aurDrawerCrest\" alt=\"\" hidden />\n                    <div class=\"aur-drawer-title-col\">\n                      <h3 class=\"aur-drawer-title\" id=\"aurDrawerTitle\">奥斯兰王国</h3>\n                      <div class=\"aur-drawer-sub\" id=\"aurDrawerSub\"></div>\n                    </div>\n                  </div>\n                </div>\n\n                <div class=\"aur-drawer-body\" id=\"aurPanelLore\" aria-label=\"风貌与驻留信息\"></div>\n              </aside>\n            </div>\n\n            <!-- ===== 独立页面：大陆纪事（世界动态变化 + 十域各地动态） ===== -->\n            <section class=\"aur-map-chronicle\" id=\"aurMapChronicle\" hidden aria-label=\"大陆纪事 · 世界与地区动态\"></section>\n          </div>\n        </div>\n      </div>\n\n      <!-- ===== 奥瑞利安异闻录 · 实体摊开古书 UI（人物录 + 魔物志，挂接 codex.open） ===== -->\n      <div class=\"aur-codex-overlay\" id=\"aurCodexOverlay\" data-open=\"false\" hidden>\n        <div class=\"aur-codex-dialog\" id=\"aurCodexDialog\" data-mobile-page=\"index\" role=\"dialog\" aria-modal=\"true\" aria-labelledby=\"aurCodexHeading\">\n          <img class=\"aur-book-spread-bg\" id=\"aurBookSpreadBg\" src=\"https://cdn.jsdelivr.net/gh/Suits486/aurelian-assets@main/assets/ui/codex/book-spread.webp\" alt=\"\" draggable=\"false\" />\n\n          <header class=\"aur-codex-header\">\n            <div class=\"aur-codex-vol-tabs\" role=\"tablist\" aria-label=\"异闻录分卷书签\">\n              <button type=\"button\" class=\"aur-codex-vol-btn\" id=\"aurCodexVolChars\" role=\"tab\" aria-selected=\"true\" data-vol=\"characters\">卷一 · 人物录</button>\n              <button type=\"button\" class=\"aur-codex-vol-btn\" id=\"aurCodexVolBestiary\" role=\"tab\" aria-selected=\"false\" data-vol=\"bestiary\">卷二 · 魔物志</button>\n            </div>\n            <div class=\"aur-codex-clasps\">\n              <button type=\"button\" class=\"aur-book-clasp-btn\" id=\"aurCodexRevealAll\" aria-pressed=\"false\" title=\"开启后解开全部防剧透的星月火漆封印\">图鉴全开</button>\n              <button type=\"button\" class=\"aur-book-clasp-btn\" id=\"aurCodexCloseBtn\" aria-label=\"合上异闻录\">合上典籍 ×</button>\n            </div>\n          </header>\n\n          <div class=\"aur-codex-body\">\n            <!-- 左页：目录页 -->\n            <aside class=\"aur-codex-sidebar\" aria-label=\"异闻录左页目录\">\n              <div class=\"aur-book-page-head\">\n                <h2 class=\"aur-book-vol-title\" id=\"aurCodexHeading\">奥瑞利安异闻录 · 人物录</h2>\n                <div class=\"aur-codex-progress\" id=\"aurCodexProgress\"></div>\n                <img class=\"aur-book-divider\" src=\"https://cdn.jsdelivr.net/gh/Suits486/aurelian-assets@main/assets/ui/codex/ink-divider.webp\" alt=\"\" draggable=\"false\" />\n              </div>\n              <div class=\"aur-codex-filters\" id=\"aurCodexFilters\"></div>\n              <div class=\"aur-codex-list\" id=\"aurCodexList\"></div>\n              <div class=\"aur-book-folio-num\" id=\"aurBookLeftNum\">— Ⅰ —</div>\n            </aside>\n\n            <!-- 右页：详录手记页 -->\n            <section class=\"aur-codex-detail\" id=\"aurCodexDetail\" aria-label=\"异闻录右页详录\"></section>\n          </div>\n        </div>\n      </div>\n\n      <!-- ===== 奥瑞利安魔导留声匣 · BGM 宿主不断播浮窗（挂接 audio.bgm） ===== -->\n      <aside\n        class=\"aur-bgm-dock\"\n        id=\"aurBgmDock\"\n        data-open=\"false\"\n        data-playing=\"false\"\n        role=\"dialog\"\n        aria-label=\"奥瑞利安魔导留声匣 BGM 播放器\"\n        hidden\n      >\n        <img class=\"aur-bgm-crest\" src=\"https://cdn.jsdelivr.net/gh/Suits486/aurelian-assets@main/assets/ui/bgm/crest-top.webp\" alt=\"\" draggable=\"false\" />\n        <div class=\"aur-bgm-cabinet\">\n          <div class=\"aur-bgm-inner\">\n            <header class=\"aur-bgm-head\">\n              <div class=\"aur-bgm-scene-pill\" id=\"aurBgmScenePill\" data-kind=\"region\" title=\"当前自动跟随的场景上下文\">\n                <span class=\"aur-bgm-scene-dot\" aria-hidden=\"true\"></span>\n                <span id=\"aurBgmSceneText\">奥斯兰王国 · 清晨</span>\n              </div>\n              <div class=\"aur-bgm-head-actions\">\n                <button type=\"button\" class=\"aur-bgm-mini-btn\" id=\"aurBgmFollowBtn\" aria-pressed=\"true\" title=\"自动按大区 / 昼夜 / 战斗切歌\">跟随剧情</button>\n                <button type=\"button\" class=\"aur-bgm-close-btn\" id=\"aurBgmCloseBtn\" aria-label=\"收起 BGM 留声匣\" title=\"收起面板（不断播）\">×</button>\n              </div>\n            </header>\n\n            <section class=\"aur-bgm-stage\" aria-label=\"当前播放曲目\">\n              <div class=\"aur-bgm-turntable\" aria-hidden=\"true\">\n                <span class=\"aur-bgm-disc-halo\"></span>\n                <img class=\"aur-bgm-disc\" src=\"https://cdn.jsdelivr.net/gh/Suits486/aurelian-assets@main/assets/ui/bgm/disc.webp\" alt=\"\" draggable=\"false\" />\n                <img class=\"aur-bgm-tonearm\" src=\"https://cdn.jsdelivr.net/gh/Suits486/aurelian-assets@main/assets/ui/bgm/tonearm.webp\" alt=\"\" draggable=\"false\" />\n              </div>\n              <div class=\"aur-bgm-meta\">\n                <div class=\"aur-bgm-title-row\">\n                  <h3 class=\"aur-bgm-title\" id=\"aurBgmTitle\">麦浪与银盾</h3>\n                  <span class=\"aur-bgm-eq\" aria-hidden=\"true\"><i></i><i></i><i></i><i></i><i></i></span>\n                </div>\n                <div class=\"aur-bgm-sub\" id=\"aurBgmSub\">奥斯兰王国 · 暖风平原与白石城邦号角</div>\n                <button type=\"button\" class=\"aur-bgm-status-badge\" id=\"aurBgmStatusBadge\" data-state=\"silent\">\n                  静默待命 · 未配置音源\n                </button>\n              </div>\n            </section>\n\n            <section class=\"aur-bgm-transport\" aria-label=\"播放与音量控制\">\n              <div class=\"aur-bgm-progress-row\">\n                <span id=\"aurBgmTimeCur\">0:00</span>\n                <input type=\"range\" class=\"aur-bgm-range\" id=\"aurBgmSeek\" min=\"0\" max=\"100\" value=\"0\" aria-label=\"播放进度\" />\n                <span id=\"aurBgmTimeDur\">--:--</span>\n              </div>\n              <div class=\"aur-bgm-controls-row\">\n                <div class=\"aur-bgm-btn-group\">\n                  <button type=\"button\" class=\"aur-bgm-ctrl-btn\" id=\"aurBgmPrevBtn\" title=\"上一曲\" aria-label=\"上一曲\">⏮</button>\n                  <button type=\"button\" class=\"aur-bgm-ctrl-btn aur-bgm-play-btn\" id=\"aurBgmPlayBtn\" title=\"播放 / 暂停\" aria-label=\"播放或暂停\">▶</button>\n                  <button type=\"button\" class=\"aur-bgm-ctrl-btn\" id=\"aurBgmNextBtn\" title=\"下一曲\" aria-label=\"下一曲\">⏭</button>\n                </div>\n                <div class=\"aur-bgm-vol-wrap\">\n                  <button type=\"button\" class=\"aur-bgm-ctrl-btn\" id=\"aurBgmMuteBtn\" title=\"静音切换\" aria-label=\"静音切换\">🔊</button>\n                  <input type=\"range\" class=\"aur-bgm-range\" id=\"aurBgmVolRange\" min=\"0\" max=\"100\" value=\"68\" aria-label=\"音量\" />\n                  <span class=\"aur-bgm-vol-pct\" id=\"aurBgmVolPct\">68%</span>\n                </div>\n              </div>\n            </section>\n\n            <div class=\"aur-bgm-toggles\">\n              <button type=\"button\" class=\"aur-bgm-chip-toggle is-power\" id=\"aurBgmPowerBtn\" data-power=\"on\" aria-pressed=\"true\" title=\"彻底关闭 BGM（跨场景与刷新后保持关闭）\">\n                ⏻ 一键关闭 BGM\n              </button>\n              <button type=\"button\" class=\"aur-bgm-chip-toggle\" id=\"aurBgmCrossfadeBtn\" aria-pressed=\"true\" title=\"切歌时 1.4 秒双轨平滑淡入淡出\">\n                淡入淡出：开\n              </button>\n            </div>\n\n            <img class=\"aur-bgm-divider-img\" src=\"https://cdn.jsdelivr.net/gh/Suits486/aurelian-assets@main/assets/ui/bgm/divider.webp\" alt=\"\" draggable=\"false\" />\n\n            <div class=\"aur-bgm-pane\" id=\"aurBgmPlaylistPane\" role=\"region\" aria-label=\"BGM 曲目表\"></div>\n          </div>\n        </div>\n      </aside>\n\n      <!-- ===== 奥瑞利安魔导总控台 · 总设置浮窗（挂接 settings.open） ===== -->\n      <div class=\"aur-set-overlay\" id=\"aurSetOverlay\" data-open=\"false\" hidden>\n        <div class=\"aur-set-shell\" role=\"dialog\" aria-modal=\"true\" aria-labelledby=\"aurSetHeading\">\n          <img class=\"aur-set-crest\" src=\"https://cdn.jsdelivr.net/gh/Suits486/aurelian-assets@main/assets/ui/settings/crest-settings.webp\" alt=\"\" draggable=\"false\" />\n          <div class=\"aur-set-cabinet\">\n            <header class=\"aur-set-head\">\n              <div class=\"aur-set-title-wrap\">\n                <h2 class=\"aur-set-title\" id=\"aurSetHeading\">奇魔物语 · 魔导总控台</h2>\n                <div class=\"aur-set-subtitle\">界面外观 · 字体风格 · 画面预加载，设置仅保存在本机</div>\n              </div>\n              <button type=\"button\" class=\"aur-bgm-close-btn\" id=\"aurSetCloseBtn\" aria-label=\"关闭总设置\">×</button>\n            </header>\n\n            <div class=\"aur-set-scroll\">\n              <!-- 0. 答疑助手入口（置顶） -->\n              <section class=\"aur-set-card\" aria-label=\"答疑助手\">\n                <div class=\"aur-set-card-head\">\n                  <div class=\"aur-set-card-text\">\n                    <div class=\"aur-set-card-title\">答疑助手</div>\n                  </div>\n                  <button type=\"button\" class=\"aur-set-btn is-primary\" id=\"aurSetOpenGuideBtn\">打开</button>\n                </div>\n              </section>\n\n              <!-- 1. 对话框美化开关 -->\n              <section class=\"aur-set-card\" aria-label=\"对话框美化设置\">\n                <div class=\"aur-set-card-head\">\n                  <div class=\"aur-set-card-id\">\n                    <img class=\"aur-set-badge\" src=\"https://cdn.jsdelivr.net/gh/Suits486/aurelian-assets@main/assets/ui/settings/badge-dialogue.webp\" alt=\"\" draggable=\"false\" />\n                    <div class=\"aur-set-card-text\">\n                      <div class=\"aur-set-card-title\">正文对话框美化</div>\n                      <div class=\"aur-set-card-desc\">开启显示黑银哥特头像名牌框；关闭即时还原朴素纯正文排版</div>\n                    </div>\n                  </div>\n                  <button\n                    type=\"button\"\n                    class=\"aur-set-switch\"\n                    id=\"aurSetDialogueSwitch\"\n                    role=\"switch\"\n                    aria-checked=\"true\"\n                    aria-label=\"是否开启对话框美化\"\n                  ></button>\n                </div>\n              </section>\n\n              <!-- 1.5 双语隐藏日语开关 -->\n              <section class=\"aur-set-card\" aria-label=\"双语隐藏日语设置\">\n                <div class=\"aur-set-card-head\">\n                  <div class=\"aur-set-card-text\">\n                    <div class=\"aur-set-card-title\">隐藏双语日语原文</div>\n                    <div class=\"aur-set-card-desc\">开启后完全隐藏旁白与对话框中的日语，仅保留中文；关闭恢复中日双语</div>\n                  </div>\n                  <button\n                    type=\"button\"\n                    class=\"aur-set-switch\"\n                    id=\"aurSetHideJpSwitch\"\n                    role=\"switch\"\n                    aria-checked=\"false\"\n                    aria-label=\"是否完全隐藏双语中的日语\"\n                  ></button>\n                </div>\n              </section>\n\n              <!-- 2. 字体切换（默认典籍体 / 缝合像素） -->\n              <section class=\"aur-set-card\" aria-label=\"全局字体设置\">\n                <div class=\"aur-set-card-head\">\n                  <div class=\"aur-set-card-id\">\n                    <img class=\"aur-set-badge\" src=\"https://cdn.jsdelivr.net/gh/Suits486/aurelian-assets@main/assets/ui/settings/badge-font.webp\" alt=\"\" draggable=\"false\" />\n                    <div class=\"aur-set-card-text\">\n                      <div class=\"aur-set-card-title\">界面与正文字体</div>\n                      <div class=\"aur-set-card-desc\">自由切换默认荆南波波黑与复古像素字体，全界面即时生效</div>\n                    </div>\n                  </div>\n                </div>\n                <div class=\"aur-set-seg\" role=\"group\" aria-label=\"字体方案切换\">\n                  <button type=\"button\" class=\"aur-set-seg-btn\" id=\"aurSetFontDefault\" data-font-opt=\"default\" aria-pressed=\"true\">\n                    <span>荆南波波黑</span>\n                    <small>默认字体</small>\n                  </button>\n                  <button type=\"button\" class=\"aur-set-seg-btn\" id=\"aurSetFontFusion\" data-font-opt=\"fusion\" aria-pressed=\"false\">\n                    <span>复古像素</span>\n                    <small>经典像素风格</small>\n                  </button>\n                </div>\n                <div class=\"aur-set-font-preview\" id=\"aurSetFontPreview\">\n                  <span>灰麦镇酒馆 · HP 160 / MP 150 · 「欢迎来到奥瑞利安」</span>\n                  <span class=\"aur-set-font-tag\" id=\"aurSetFontTag\">当前：荆南波波黑（默认）</span>\n                </div>\n              </section>\n\n              <img class=\"aur-bgm-divider-img\" src=\"https://cdn.jsdelivr.net/gh/Suits486/aurelian-assets@main/assets/ui/bgm/divider.webp\" alt=\"\" draggable=\"false\" />\n\n              <!-- 3. 前端素材预加载管理 -->\n              <section class=\"aur-set-card\" aria-label=\"画面资源预加载设置\">\n                <div class=\"aur-set-card-head\">\n                  <div class=\"aur-set-card-text\">\n                    <div class=\"aur-set-card-title\">画面资源预加载</div>\n                    <div class=\"aur-set-card-desc\" id=\"aurSetPreloadDesc\">提前加载世界地图、异闻录、状态栏与战斗画面，减少首次打开时的等待</div>\n                  </div>\n                  <button\n                    type=\"button\"\n                    class=\"aur-set-switch\"\n                    id=\"aurSetAutoPreloadSwitch\"\n                    role=\"switch\"\n                    aria-checked=\"false\"\n                    aria-label=\"下次进入自动后台加载\"\n                  ></button>\n                </div>\n                <div class=\"aur-set-actions\">\n                  <button type=\"button\" class=\"aur-set-btn is-primary\" id=\"aurSetRunPreloadBtn\">立即预加载全部画面</button>\n                  <button type=\"button\" class=\"aur-set-btn\" id=\"aurSetResetPromptBtn\">恢复开场加载提示</button>\n                  <button type=\"button\" class=\"aur-set-btn\" id=\"aurSetClearCacheBtn\">清空本地缓存</button>\n                </div>\n              </section>\n\n              <!-- 4. 独立 API 统一配置（覆盖全部需独立 API 的模块） -->\n              <section class=\"aur-set-card\" aria-label=\"独立 API 统一设置\">\n                <div class=\"aur-set-card-head\">\n                  <div class=\"aur-set-card-text\">\n                    <div class=\"aur-set-card-title\">独立 API 设置</div>\n                    <div class=\"aur-set-card-desc\">OpenAI 兼容接口，统一供下方所选模块调用</div>\n                  </div>\n                  <button\n                    type=\"button\"\n                    class=\"aur-set-switch\"\n                    id=\"aurSetApiEnabledSwitch\"\n                    role=\"switch\"\n                    aria-checked=\"false\"\n                    aria-label=\"启用独立 API\"\n                  ></button>\n                </div>\n\n                <div class=\"aur-set-api-body\" id=\"aurSetApiBody\" data-disabled=\"true\">\n                  <label class=\"aur-set-field\">\n                    <span class=\"aur-set-label\">\n                      <span>API 地址</span>\n                      <span class=\"aur-set-label-hint\">如 https://api.openai.com/v1</span>\n                    </span>\n                    <input type=\"url\" class=\"aur-set-input\" id=\"aurSetApiBaseUrl\" placeholder=\"https://api.openai.com/v1\" autocomplete=\"off\" />\n                  </label>\n\n                  <label class=\"aur-set-field\">\n                    <span class=\"aur-set-label\">\n                      <span>API Key</span>\n                      <span class=\"aur-set-label-hint\">仅存本机浏览器</span>\n                    </span>\n                    <div class=\"aur-set-input-row\">\n                      <input type=\"password\" class=\"aur-set-input\" id=\"aurSetApiKey\" placeholder=\"sk-...\" autocomplete=\"off\" />\n                      <button type=\"button\" class=\"aur-set-btn\" id=\"aurSetApiToggleKeyBtn\">显示</button>\n                    </div>\n                  </label>\n\n                  <label class=\"aur-set-field\">\n                    <span class=\"aur-set-label\">\n                      <span>模型名称</span>\n                      <span class=\"aur-set-label-hint\">可手填或拉取列表</span>\n                    </span>\n                    <div class=\"aur-set-input-row\">\n                      <input type=\"text\" class=\"aur-set-input\" id=\"aurSetApiModel\" placeholder=\"gpt-4o-mini / deepseek-chat / gemini-2.5-flash\" autocomplete=\"off\" />\n                      <button type=\"button\" class=\"aur-set-btn\" id=\"aurSetApiFetchModelsBtn\">拉取模型</button>\n                    </div>\n                    <select class=\"aur-set-input\" id=\"aurSetApiModelSelect\" hidden aria-label=\"选择已拉取的模型\"></select>\n                  </label>\n\n                  <div class=\"aur-set-grid-3\">\n                    <label class=\"aur-set-field\">\n                      <span class=\"aur-set-label\"><span>温度</span></span>\n                      <input type=\"number\" class=\"aur-set-input\" id=\"aurSetApiTemp\" min=\"0\" max=\"2\" step=\"0.1\" value=\"0.7\" />\n                    </label>\n                    <label class=\"aur-set-field\">\n                      <span class=\"aur-set-label\"><span>Max Tokens</span></span>\n                      <input type=\"number\" class=\"aur-set-input\" id=\"aurSetApiMaxTokens\" min=\"64\" max=\"16384\" step=\"64\" value=\"1024\" />\n                    </label>\n                    <label class=\"aur-set-field\">\n                      <span class=\"aur-set-label\"><span>超时</span></span>\n                      <input type=\"number\" class=\"aur-set-input\" id=\"aurSetApiTimeout\" min=\"5\" max=\"180\" step=\"5\" value=\"30\" />\n                    </label>\n                  </div>\n\n                  <div class=\"aur-set-field\">\n                    <span class=\"aur-set-label\">\n                      <span>适用模块</span>\n                      <span class=\"aur-set-label-hint\">覆盖全部独立 API 功能</span>\n                    </span>\n                    <div class=\"aur-set-scopes\" role=\"group\" aria-label=\"独立 API 适用模块\">\n                      <button type=\"button\" class=\"aur-set-scope-chip\" id=\"aurSetScopeCrafting\" data-scope=\"crafting\" aria-pressed=\"true\">魔导炼成炉</button>\n                      <button type=\"button\" class=\"aur-set-scope-chip\" id=\"aurSetScopeComm\" data-scope=\"magicCommunicator\" aria-pressed=\"true\">魔法通讯器</button>\n                      <button type=\"button\" class=\"aur-set-scope-chip\" id=\"aurSetScopeGuide\" data-scope=\"guideAssistant\" aria-pressed=\"true\">冒险答疑助手</button>\n                    </div>\n                  </div>\n\n                  <div class=\"aur-set-actions\">\n                    <button type=\"button\" class=\"aur-set-btn is-primary\" id=\"aurSetApiSaveBtn\">保存配置</button>\n                    <button type=\"button\" class=\"aur-set-btn\" id=\"aurSetApiTestBtn\">测试连通</button>\n                    <button type=\"button\" class=\"aur-set-btn\" id=\"aurSetApiClearBtn\">清空配置</button>\n                  </div>\n                  <div class=\"aur-set-api-status\" id=\"aurSetApiStatus\" hidden></div>\n                </div>\n              </section>\n            </div>\n          </div>\n        </div>\n      </div>\n\n      <!-- ===== 开头前端素材预加载提示弹窗（宿主常驻后台运行，不随楼层重绘中断） ===== -->\n      <div class=\"aur-pre-overlay\" id=\"aurPreloadOverlay\" data-open=\"false\" hidden>\n        <div class=\"aur-pre-shell\" role=\"dialog\" aria-modal=\"true\" aria-labelledby=\"aurPreloadHeading\">\n          <img class=\"aur-pre-crest\" src=\"https://cdn.jsdelivr.net/gh/Suits486/aurelian-assets@main/assets/ui/settings/crest-settings.webp\" alt=\"\" draggable=\"false\" />\n          <div class=\"aur-pre-cabinet\">\n            <header class=\"aur-pre-head\">\n              <h2 class=\"aur-pre-title\" id=\"aurPreloadHeading\">奇魔物语 · 画面预加载</h2>\n              <button type=\"button\" class=\"aur-bgm-close-btn\" id=\"aurPreloadCloseBtn\" aria-label=\"关闭预加载提示\">×</button>\n            </header>\n\n            <p class=\"aur-pre-desc\" id=\"aurPreloadDesc\">\n              提前加载世界地图、古书图鉴、状态栏与战斗画面，之后打开各界面更流畅，也可随时转入后台继续游玩。\n            </p>\n\n            <div class=\"aur-pre-progress-box\" id=\"aurPreloadProgBox\" hidden>\n              <div class=\"aur-pre-prog-meta\">\n                <span id=\"aurPreloadStage\">正在准备加载…</span>\n                <span id=\"aurPreloadCount\">0 / 0</span>\n              </div>\n              <div class=\"aur-pre-bar\" role=\"progressbar\" aria-valuemin=\"0\" aria-valuemax=\"100\" aria-valuenow=\"0\" id=\"aurPreloadBar\">\n                <div class=\"aur-pre-bar-fill\" id=\"aurPreloadBarFill\"></div>\n              </div>\n            </div>\n\n            <div class=\"aur-pre-checks\">\n              <label class=\"aur-pre-check\">\n                <input type=\"checkbox\" id=\"aurPreloadAutoChk\" />\n                <span>下次进入自动在后台静默预加载</span>\n              </label>\n              <label class=\"aur-pre-check\">\n                <input type=\"checkbox\" id=\"aurPreloadDismissChk\" />\n                <span>以后不再弹出此提示，需要时可在总设置里手动开启</span>\n              </label>\n            </div>\n\n            <div class=\"aur-pre-actions\">\n              <button type=\"button\" class=\"aur-set-btn is-primary\" id=\"aurPreloadStartBtn\">开始加载</button>\n              <button type=\"button\" class=\"aur-set-btn\" id=\"aurPreloadBgBtn\" hidden>转入后台继续</button>\n              <button type=\"button\" class=\"aur-set-btn\" id=\"aurPreloadSkipBtn\">稍后再说</button>\n            </div>\n          </div>\n        </div>\n      </div>".split(PRIMARY_CDN).join(ACTIVE_CDN);
  hw.__aurelianResolveOrbAsset = (relPath) => {
    const s = String(relPath || '');
    const curBase = (hw && typeof hw.__aurelianCdnWinner === 'string' && hw.__aurelianCdnWinner) || ACTIVE_CDN;
    if (s.startsWith('../../assets/ui/')) {
      const sub = 'assets/ui/' + s.slice('../../assets/ui/'.length);
      if (hw.__aurelianBlobAssets && hw.__aurelianBlobAssets[sub]) {
        return hw.__aurelianBlobAssets[sub];
      }
      return curBase + '/' + sub;
    }
    if (s.startsWith('../../assets/fonts/')) {
      const sub = 'assets/fonts/' + s.slice('../../assets/fonts/'.length);
      if (hw.__aurelianBlobAssets && hw.__aurelianBlobAssets[sub]) {
        return hw.__aurelianBlobAssets[sub];
      }
      return curBase + '/' + sub;
    }
    if (s.startsWith('../../assets/audio/')) {
      const sub = 'assets/audio/' + s.slice('../../assets/audio/'.length);
      return curBase + '/' + sub.split('/').map(encodeURIComponent).join('/');
    }
    return s;
  };
  hw.__aurelianResolveOrbAssetCandidates = (relPath) => {
    const s = String(relPath || '');
    if (s.startsWith('../../assets/audio/')) {
      const sub = 'assets/audio/' + s.slice('../../assets/audio/'.length);
      const encoded = sub.split('/').map(encodeURIComponent).join('/');
      const ordered = [];
      const winBase = hw && typeof hw.__aurelianCdnWinner === 'string' && hw.__aurelianCdnWinner;
      if (winBase) ordered.push(winBase);
      for (let i = 0; i < CDN_BASES.length; i++) {
        if (CDN_BASES[i] && ordered.indexOf(CDN_BASES[i]) < 0) ordered.push(CDN_BASES[i]);
      }
      return ordered.map((b) => b + '/' + encoded);
    }
    const single = hw.__aurelianResolveOrbAsset(s);
    return single ? [single] : [];
  };
  hw.__aurelianPreloadManifest = {
    mode: 'cdn',
    primaryBase: PRIMARY_CDN,
    bases: [
      PRIMARY_CDN,
      PRIMARY_CDN.replace('cdn.jsdelivr.net', 'fastly.jsdelivr.net'),
      PRIMARY_CDN.replace('cdn.jsdelivr.net', 'testingcf.jsdelivr.net'),
    ].filter((v, i, a) => v && a.indexOf(v) === i),
    bundleRel: 'runtime/preload-bundle.json',
    mapRel: 'assets/ui/world-map.webp',
    edenMapRel: 'assets/ui/eden-map.webp',
    fontRel: 'assets/fonts/fusion-pixel-12px-zh_hans.woff2',
    bundleBytes: 8000000,
    mapBytes: 1628736,
    edenMapBytes: 1099882,
    fontBytes: 694824,
    items: [{"kind":"html","stage":"核心界面","rel":"runtime/statusbar.html"},{"kind":"html","stage":"核心界面","rel":"runtime/opening.html"},{"kind":"html","stage":"核心界面","rel":"runtime/battle.html"},{"kind":"html","stage":"核心界面","rel":"runtime/gamble.html"},{"kind":"image","stage":"状态栏与核心框体","rel":"assets/ui/battle-bg/bg-abyss.webp"},{"kind":"image","stage":"状态栏与核心框体","rel":"assets/ui/battle-bg/bg-astral.webp"},{"kind":"image","stage":"状态栏与核心框体","rel":"assets/ui/battle-bg/bg-dusk.webp"},{"kind":"image","stage":"状态栏与核心框体","rel":"assets/ui/battle-bg/bg-forest.webp"},{"kind":"image","stage":"状态栏与核心框体","rel":"assets/ui/battle-bg/bg-frost.webp"},{"kind":"image","stage":"状态栏与核心框体","rel":"assets/ui/battle/battle-avatar-frame.webp"},{"kind":"image","stage":"状态栏与核心框体","rel":"assets/ui/battle/battle-cabinet-9slice.webp"},{"kind":"image","stage":"状态栏与核心框体","rel":"assets/ui/battle/battle-cmd-frame.webp"},{"kind":"image","stage":"状态栏与核心框体","rel":"assets/ui/battle/battle-divider.webp"},{"kind":"image","stage":"状态栏与核心框体","rel":"assets/ui/battle/battle-dock-bg.webp"},{"kind":"image","stage":"状态栏与核心框体","rel":"assets/ui/battle/vfx-dark.webp"},{"kind":"image","stage":"状态栏与核心框体","rel":"assets/ui/battle/vfx-fire.webp"},{"kind":"image","stage":"状态栏与核心框体","rel":"assets/ui/battle/vfx-holy.webp"},{"kind":"image","stage":"状态栏与核心框体","rel":"assets/ui/battle/vfx-ice.webp"},{"kind":"image","stage":"状态栏与核心框体","rel":"assets/ui/battle/vfx-lightning.webp"},{"kind":"image","stage":"状态栏与核心框体","rel":"assets/ui/battle/vfx-slash.webp"},{"kind":"image","stage":"状态栏与核心框体","rel":"assets/ui/bgm/crest-top.webp"},{"kind":"image","stage":"状态栏与核心框体","rel":"assets/ui/bgm/disc.webp"},{"kind":"image","stage":"状态栏与核心框体","rel":"assets/ui/bgm/divider.webp"},{"kind":"image","stage":"状态栏与核心框体","rel":"assets/ui/bgm/frame-9slice.webp"},{"kind":"image","stage":"状态栏与核心框体","rel":"assets/ui/bgm/tonearm.webp"},{"kind":"image","stage":"状态栏与核心框体","rel":"assets/ui/bgm/wood-tile.webp"},{"kind":"image","stage":"状态栏与核心框体","rel":"assets/ui/communicator/corner-cluster.webp"},{"kind":"image","stage":"状态栏与核心框体","rel":"assets/ui/communicator/crest-top.webp"},{"kind":"image","stage":"状态栏与核心框体","rel":"assets/ui/communicator/divider.webp"},{"kind":"image","stage":"状态栏与核心框体","rel":"assets/ui/communicator/frame-9slice.webp"},{"kind":"image","stage":"状态栏与核心框体","rel":"assets/ui/communicator/icon-device.webp"},{"kind":"image","stage":"状态栏与核心框体","rel":"assets/ui/communicator/rune-gem.webp"},{"kind":"image","stage":"状态栏与核心框体","rel":"assets/ui/communicator/signal-orb.webp"},{"kind":"image","stage":"状态栏与核心框体","rel":"assets/ui/dialogue-avatar-frame.webp"},{"kind":"image","stage":"状态栏与核心框体","rel":"assets/ui/dialogue-bar-ornament.webp"},{"kind":"image","stage":"状态栏与核心框体","rel":"assets/ui/frame-9slice.webp"},{"kind":"image","stage":"状态栏与核心框体","rel":"assets/ui/frame-crest-bottom.webp"},{"kind":"image","stage":"状态栏与核心框体","rel":"assets/ui/frame-crest-top.webp"},{"kind":"image","stage":"状态栏与核心框体","rel":"assets/ui/frame-modal-9slice.webp"},{"kind":"image","stage":"状态栏与核心框体","rel":"assets/ui/opening-book-cover.webp"},{"kind":"image","stage":"状态栏与核心框体","rel":"assets/ui/opening-parchment.webp"},{"kind":"image","stage":"状态栏与核心框体","rel":"assets/ui/opening-wax-seal.webp"},{"kind":"image","stage":"状态栏与核心框体","rel":"assets/ui/opening/book-cover-inner.webp"},{"kind":"image","stage":"状态栏与核心框体","rel":"assets/ui/opening/book-page-arcane.webp"},{"kind":"image","stage":"状态栏与核心框体","rel":"assets/ui/opening/desk-wood.webp"},{"kind":"image","stage":"状态栏与核心框体","rel":"assets/ui/opening/manuscript-clasp.webp"},{"kind":"image","stage":"状态栏与核心框体","rel":"assets/ui/opening/manuscript-divider.webp"},{"kind":"image","stage":"状态栏与核心框体","rel":"assets/ui/opening/manuscript-quill-seal.webp"},{"kind":"image","stage":"状态栏与核心框体","rel":"assets/ui/opening/manuscript-ribbon.webp"},{"kind":"image","stage":"状态栏与核心框体","rel":"assets/ui/player-default-avatar.webp"},{"kind":"image","stage":"状态栏与核心框体","rel":"assets/ui/prop-lantern.webp"},{"kind":"image","stage":"状态栏与核心框体","rel":"assets/ui/prop-quill.webp"},{"kind":"image","stage":"状态栏与核心框体","rel":"assets/ui/prop-tankard.webp"},{"kind":"image","stage":"状态栏与核心框体","rel":"assets/ui/settings/badge-dialogue.webp"},{"kind":"image","stage":"状态栏与核心框体","rel":"assets/ui/settings/badge-font.webp"},{"kind":"image","stage":"状态栏与核心框体","rel":"assets/ui/settings/crest-settings.webp"},{"kind":"image","stage":"状态栏与核心框体","rel":"assets/ui/tavern/divider-bar.webp"},{"kind":"image","stage":"状态栏与核心框体","rel":"assets/ui/tavern/equip-slot.webp"},{"kind":"image","stage":"状态栏与核心框体","rel":"assets/ui/tavern/furnace-body.webp"},{"kind":"image","stage":"状态栏与核心框体","rel":"assets/ui/tavern/furnace-slot.webp"},{"kind":"image","stage":"状态栏与核心框体","rel":"assets/ui/tavern/guild-crest.webp"},{"kind":"image","stage":"状态栏与核心框体","rel":"assets/ui/tavern/panel-9slice.webp"},{"kind":"image","stage":"状态栏与核心框体","rel":"assets/ui/tavern/parchment-sheet.webp"},{"kind":"image","stage":"状态栏与核心框体","rel":"assets/ui/tavern/plank-bg.webp"},{"kind":"image","stage":"状态栏与核心框体","rel":"assets/ui/tavern/signboard-bar.webp"},{"kind":"image","stage":"异闻录实体古书","rel":"assets/ui/codex/book-spread.webp"},{"kind":"image","stage":"异闻录实体古书","rel":"assets/ui/codex/ink-divider.webp"},{"kind":"image","stage":"异闻录实体古书","rel":"assets/ui/codex/wax-seal.webp"},{"kind":"image","stage":"世界地图与建筑图章","rel":"assets/ui/eden-map.webp"},{"kind":"image","stage":"世界地图与建筑图章","rel":"assets/ui/map-crests/crest-aurelian.webp"},{"kind":"image","stage":"世界地图与建筑图章","rel":"assets/ui/map-crests/crest-brand.webp"},{"kind":"image","stage":"世界地图与建筑图章","rel":"assets/ui/map-crests/crest-eden.webp"},{"kind":"image","stage":"世界地图与建筑图章","rel":"assets/ui/map-crests/crest-frostcrown.webp"},{"kind":"image","stage":"世界地图与建筑图章","rel":"assets/ui/map-crests/crest-hearthspine.webp"},{"kind":"image","stage":"世界地图与建筑图章","rel":"assets/ui/map-crests/crest-loren.webp"},{"kind":"image","stage":"世界地图与建筑图章","rel":"assets/ui/map-crests/crest-manarift.webp"},{"kind":"image","stage":"世界地图与建筑图章","rel":"assets/ui/map-crests/crest-melvia.webp"},{"kind":"image","stage":"世界地图与建筑图章","rel":"assets/ui/map-crests/crest-oslan.webp"},{"kind":"image","stage":"世界地图与建筑图章","rel":"assets/ui/map-crests/crest-skywood.webp"},{"kind":"image","stage":"世界地图与建筑图章","rel":"assets/ui/map-crests/crest-tidesong.webp"},{"kind":"image","stage":"世界地图与建筑图章","rel":"assets/ui/map-crests/crest-vesta.webp"},{"kind":"image","stage":"世界地图与建筑图章","rel":"assets/ui/map-icons/icon-arcane-tower.webp"},{"kind":"image","stage":"世界地图与建筑图章","rel":"assets/ui/map-icons/icon-cathedral.webp"},{"kind":"image","stage":"世界地图与建筑图章","rel":"assets/ui/map-icons/icon-dark-citadel.webp"},{"kind":"image","stage":"世界地图与建筑图章","rel":"assets/ui/map-icons/icon-dwarf-forge.webp"},{"kind":"image","stage":"世界地图与建筑图章","rel":"assets/ui/map-icons/icon-floating-port.webp"},{"kind":"image","stage":"世界地图与建筑图章","rel":"assets/ui/map-icons/icon-ice-dome.webp"},{"kind":"image","stage":"世界地图与建筑图章","rel":"assets/ui/map-icons/icon-iron-citadel.webp"},{"kind":"image","stage":"世界地图与建筑图章","rel":"assets/ui/map-icons/icon-mystic-landmark.webp"},{"kind":"image","stage":"世界地图与建筑图章","rel":"assets/ui/map-icons/icon-oasis-palace.webp"},{"kind":"image","stage":"世界地图与建筑图章","rel":"assets/ui/map-icons/icon-royal-castle.webp"},{"kind":"image","stage":"世界地图与建筑图章","rel":"assets/ui/map-icons/icon-trade-town.webp"},{"kind":"image","stage":"世界地图与建筑图章","rel":"assets/ui/map-icons/icon-world-tree.webp"},{"kind":"image","stage":"世界地图与建筑图章","rel":"assets/ui/world-map.webp"},{"kind":"image","stage":"魔物、战屏与赌局素材","rel":"assets/ui/bestiary/abyss-bell.webp"},{"kind":"image","stage":"魔物、战屏与赌局素材","rel":"assets/ui/bestiary/aurora-whale.webp"},{"kind":"image","stage":"魔物、战屏与赌局素材","rel":"assets/ui/bestiary/cinder-tortoise.webp"},{"kind":"image","stage":"魔物、战屏与赌局素材","rel":"assets/ui/bestiary/glass-wyrm.webp"},{"kind":"image","stage":"魔物、战屏与赌局素材","rel":"assets/ui/bestiary/spore-stag.webp"},{"kind":"image","stage":"魔物、战屏与赌局素材","rel":"assets/ui/bestiary/void-moth.webp"},{"kind":"image","stage":"魔物、战屏与赌局素材","rel":"assets/ui/boss/boss-bloodwraith.webp"},{"kind":"image","stage":"魔物、战屏与赌局素材","rel":"assets/ui/boss/boss-calista.webp"},{"kind":"image","stage":"魔物、战屏与赌局素材","rel":"assets/ui/boss/boss-eve.webp"},{"kind":"image","stage":"魔物、战屏与赌局素材","rel":"assets/ui/boss/boss-golem.webp"},{"kind":"image","stage":"魔物、战屏与赌局素材","rel":"assets/ui/boss/boss-leviathan.webp"},{"kind":"image","stage":"魔物、战屏与赌局素材","rel":"assets/ui/boss/boss-serpent.webp"},{"kind":"image","stage":"魔物、战屏与赌局素材","rel":"assets/ui/enemy-bandit.webp"},{"kind":"image","stage":"魔物、战屏与赌局素材","rel":"assets/ui/enemy-beast.webp"},{"kind":"image","stage":"魔物、战屏与赌局素材","rel":"assets/ui/enemy-demon.webp"},{"kind":"image","stage":"魔物、战屏与赌局素材","rel":"assets/ui/enemy-dragon.webp"},{"kind":"image","stage":"魔物、战屏与赌局素材","rel":"assets/ui/enemy-elemental.webp"},{"kind":"image","stage":"魔物、战屏与赌局素材","rel":"assets/ui/enemy-flyer.webp"},{"kind":"image","stage":"魔物、战屏与赌局素材","rel":"assets/ui/enemy-goblin.webp"},{"kind":"image","stage":"魔物、战屏与赌局素材","rel":"assets/ui/enemy-golem.webp"},{"kind":"image","stage":"魔物、战屏与赌局素材","rel":"assets/ui/enemy-knight.webp"},{"kind":"image","stage":"魔物、战屏与赌局素材","rel":"assets/ui/enemy-mage.webp"},{"kind":"image","stage":"魔物、战屏与赌局素材","rel":"assets/ui/enemy-plant.webp"},{"kind":"image","stage":"魔物、战屏与赌局素材","rel":"assets/ui/enemy-slime.webp"},{"kind":"image","stage":"魔物、战屏与赌局素材","rel":"assets/ui/enemy-succubus.webp"},{"kind":"image","stage":"魔物、战屏与赌局素材","rel":"assets/ui/enemy-undead.webp"},{"kind":"image","stage":"魔物、战屏与赌局素材","rel":"assets/ui/gamble/chip-crystal.webp"},{"kind":"image","stage":"魔物、战屏与赌局素材","rel":"assets/ui/gamble/coin-copper.webp"},{"kind":"image","stage":"魔物、战屏与赌局素材","rel":"assets/ui/gamble/coin-gold.webp"},{"kind":"image","stage":"魔物、战屏与赌局素材","rel":"assets/ui/gamble/coin-silver.webp"},{"kind":"image","stage":"魔物、战屏与赌局素材","rel":"assets/ui/gamble/cup-leather.webp"},{"kind":"image","stage":"魔物、战屏与赌局素材","rel":"assets/ui/gamble/cup-oak.webp"},{"kind":"image","stage":"魔物、战屏与赌局素材","rel":"assets/ui/gamble/cup-royal.webp"},{"kind":"image","stage":"魔物、战屏与赌局素材","rel":"assets/ui/gamble/die-1.webp"},{"kind":"image","stage":"魔物、战屏与赌局素材","rel":"assets/ui/gamble/die-2.webp"},{"kind":"image","stage":"魔物、战屏与赌局素材","rel":"assets/ui/gamble/die-3.webp"},{"kind":"image","stage":"魔物、战屏与赌局素材","rel":"assets/ui/gamble/die-4.webp"},{"kind":"image","stage":"魔物、战屏与赌局素材","rel":"assets/ui/gamble/die-5.webp"},{"kind":"image","stage":"魔物、战屏与赌局素材","rel":"assets/ui/gamble/die-6.webp"},{"kind":"image","stage":"魔物、战屏与赌局素材","rel":"assets/ui/gamble/pot-tray-crimson.webp"},{"kind":"image","stage":"魔物、战屏与赌局素材","rel":"assets/ui/gamble/pot-tray-green.webp"},{"kind":"image","stage":"魔物、战屏与赌局素材","rel":"assets/ui/gamble/prop-candle.webp"},{"kind":"image","stage":"魔物、战屏与赌局素材","rel":"assets/ui/gamble/prop-coin-pouch.webp"},{"kind":"image","stage":"魔物、战屏与赌局素材","rel":"assets/ui/gamble/stack-gold.webp"},{"kind":"image","stage":"魔物、战屏与赌局素材","rel":"assets/ui/gamble/stack-silver-copper.webp"},{"kind":"image","stage":"魔物、战屏与赌局素材","rel":"assets/ui/gamble/tabletop-crimson.webp"},{"kind":"image","stage":"魔物、战屏与赌局素材","rel":"assets/ui/gamble/tabletop-green.webp"}],
  };

  // 挂载宿主样式与根节点
  let styleEl = doc.getElementById(STYLE_ID);
  if (!styleEl) {
    styleEl = doc.createElement('style');
    styleEl.id = STYLE_ID;
    (doc.head || doc.documentElement).appendChild(styleEl);
  }
  styleEl.textContent = ORB_CSS;

  let oldRoot = doc.getElementById(ROOT_ID);
  if (oldRoot) oldRoot.remove();
  const orbRoot = doc.createElement('div');
  orbRoot.id = ROOT_ID;
  orbRoot.dataset.vp = 'desktop';
  orbRoot.dataset.reducedMotion = 'false';
  orbRoot.innerHTML = ORB_HTML;
  doc.body.appendChild(orbRoot);

  // 在宿主 window / document 闭包中执行 5 份真相源与悬浮球主逻辑（每次升级覆盖刷新统一头像引擎）
  ((window, document) => {
/**
 * 奥瑞利安大陆 · 统一角色头像与立绘渲染引擎（单一真相源）
 * 同时服务：状态栏（statusbar）、正文对话框宿主（dialogue_host）、正文 RPG 战斗前端（battle）
 *
 * 统一契约：
 * 1. 解析优先级：stat_data 角色/玩家立绘 > CHAR_PORTRAIT_URLS > 宿主 localStorage['aurelian_custom_avatars_v1'] > v2 像素头像
 * 2. 外貌融合顺序：真实 stat_data（玩家/角色）字段优先，缺失外貌时才用原典 CHAR-01~09 兜底表补全
 * 3. 跨帧同步：统一读写宿主 window.parent.localStorage，并派发/监听 aurelian:avatars-updated 与 storage 事件
 */
(() => {
  'use strict';

  const CUSTOM_AVATAR_STORAGE_KEY = 'aurelian_custom_avatars_v1';
  const AVATAR_SYNC_EVENT = 'aurelian:avatars-updated';

  // 14 位固定原典人物 1:1 透明底近景头像直链（对话框 / 状态栏 / 战斗 / 世界地图 / 异闻录目录共享）
  const CHAR_PORTRAIT_URLS = {
    蕾丝娜: 'https://pub-42926e0de981478b8ab382df6c6267b1.r2.dev/CHAR-01_lesna_avatar.webp',
    阿黛拉: 'https://pub-42926e0de981478b8ab382df6c6267b1.r2.dev/CHAR-02_adela_avatar.webp',
    赛琳: 'https://pub-42926e0de981478b8ab382df6c6267b1.r2.dev/CHAR-03_celine_avatar.webp',
    可洛可: 'https://pub-42926e0de981478b8ab382df6c6267b1.r2.dev/CHAR-04_coroco_avatar.webp',
    克劳迪娅: 'https://pub-42926e0de981478b8ab382df6c6267b1.r2.dev/CHAR-05_claudia_avatar.webp',
    米蕾雅: 'https://pub-42926e0de981478b8ab382df6c6267b1.r2.dev/CHAR-06_mireya_avatar.webp',
    佩妮: 'https://pub-42926e0de981478b8ab382df6c6267b1.r2.dev/CHAR-07_penny_avatar.webp',
    卡莉丝塔: 'https://pub-42926e0de981478b8ab382df6c6267b1.r2.dev/CHAR-08_calista_avatar.webp',
    莉露米亚: 'https://pub-42926e0de981478b8ab382df6c6267b1.r2.dev/CHAR-09_lilumia_avatar.webp',
    莱因哈特: 'https://pub-42926e0de981478b8ab382df6c6267b1.r2.dev/CHAR-10_reinhardt_avatar.webp',
    薇奥拉: 'https://pub-42926e0de981478b8ab382df6c6267b1.r2.dev/CHAR-11_viola_avatar.webp',
    奥古斯都: 'https://pub-42926e0de981478b8ab382df6c6267b1.r2.dev/CHAR-12_augustus_avatar.webp',
    索林: 'https://pub-42926e0de981478b8ab382df6c6267b1.r2.dev/CHAR-13_thorin_avatar.webp',
    凯撒琳: 'https://pub-42926e0de981478b8ab382df6c6267b1.r2.dev/CHAR-14_katherine_avatar.webp',
    梅露缇: 'https://pub-42926e0de981478b8ab382df6c6267b1.r2.dev/CHAR-15_melty_avatar.webp',
    亚维斯: 'https://pub-42926e0de981478b8ab382df6c6267b1.r2.dev/CHAR-16_avis_avatar.webp',
  };

  // 14 位固定原典人物 3:4 竖版立绘直链（供状态栏角色详情页与异闻录人物录使用）
  const CHAR_ILLUSTRATION_URLS = {
    蕾丝娜: 'https://pub-42926e0de981478b8ab382df6c6267b1.r2.dev/CHAR-01_lesna.png',
    阿黛拉: 'https://pub-42926e0de981478b8ab382df6c6267b1.r2.dev/CHAR-02_adela.png',
    赛琳: 'https://pub-42926e0de981478b8ab382df6c6267b1.r2.dev/CHAR-03_celine.png',
    可洛可: 'https://pub-42926e0de981478b8ab382df6c6267b1.r2.dev/CHAR-04_coroco.png',
    克劳迪娅: 'https://pub-42926e0de981478b8ab382df6c6267b1.r2.dev/CHAR-05_claudia.png',
    米蕾雅: 'https://pub-42926e0de981478b8ab382df6c6267b1.r2.dev/CHAR-06_mireya.png',
    佩妮: 'https://pub-42926e0de981478b8ab382df6c6267b1.r2.dev/CHAR-07_penny.png',
    卡莉丝塔: 'https://pub-42926e0de981478b8ab382df6c6267b1.r2.dev/CHAR-08_calista.png',
    莉露米亚: 'https://pub-42926e0de981478b8ab382df6c6267b1.r2.dev/CHAR-09_lilumia.png',
    莱因哈特: 'https://pub-42926e0de981478b8ab382df6c6267b1.r2.dev/CHAR-10_reinhardt.png',
    薇奥拉: 'https://pub-42926e0de981478b8ab382df6c6267b1.r2.dev/CHAR-11_viola.png',
    奥古斯都: 'https://pub-42926e0de981478b8ab382df6c6267b1.r2.dev/CHAR-12_augustus.png',
    索林: 'https://pub-42926e0de981478b8ab382df6c6267b1.r2.dev/CHAR-13_thorin.png',
    凯撒琳: 'https://pub-42926e0de981478b8ab382df6c6267b1.r2.dev/CHAR-14_katherine.png',
    梅露缇: 'https://pub-42926e0de981478b8ab382df6c6267b1.r2.dev/02-55-54-3890953409.png',
    亚维斯: 'https://pub-42926e0de981478b8ab382df6c6267b1.r2.dev/22-20-44-3895716302.png',
  };

  // 可选：固定人物 3:4 立绘背面图直链（彩蛋/差分立绘；状态栏角色详情页与异闻录人物录点击卡面翻转展示）
  const CHAR_BACK_ILLUSTRATION_URLS = {
    蕾丝娜: 'https://pub-42926e0de981478b8ab382df6c6267b1.r2.dev/21-45-04-1385373970.png',
    阿黛拉: 'https://pub-42926e0de981478b8ab382df6c6267b1.r2.dev/CHAR-02_adela_back.png',
    赛琳: 'https://pub-42926e0de981478b8ab382df6c6267b1.r2.dev/CHAR-03_celine_back.png',
    可洛可: 'https://pub-42926e0de981478b8ab382df6c6267b1.r2.dev/23-25-30-798958602.png',
    克劳迪娅: 'https://pub-42926e0de981478b8ab382df6c6267b1.r2.dev/CHAR-05_claudia_back.png',
    米蕾雅: 'https://pub-42926e0de981478b8ab382df6c6267b1.r2.dev/21-47-22-1264777758.png',
    佩妮: 'https://pub-42926e0de981478b8ab382df6c6267b1.r2.dev/CHAR-07_penny_back.png',
    卡莉丝塔: 'https://pub-42926e0de981478b8ab382df6c6267b1.r2.dev/CHAR-08_calista_back.png',
    莉露米亚: 'https://pub-42926e0de981478b8ab382df6c6267b1.r2.dev/21-52-15-3600215512.png',
    薇奥拉: 'https://pub-42926e0de981478b8ab382df6c6267b1.r2.dev/CHAR-11_viola_back.png',
    凯撒琳: 'https://pub-42926e0de981478b8ab382df6c6267b1.r2.dev/CHAR-14_katherine_back.png',
    梅露缇: 'https://pub-42926e0de981478b8ab382df6c6267b1.r2.dev/02-58-16-4269502494.png',
    亚维斯: 'https://pub-42926e0de981478b8ab382df6c6267b1.r2.dev/22-32-09-1231056514.png',
  };

  // 对齐 CHAR-01~CHAR-09 世界书原典外貌（仅当 stat_data 尚未记录该角色外貌时作为兜底）
  const KNOWN_ROLE_HINTS = {
    蕾丝娜: {
      身份势力: '洛伦圣城 · 白羽大圣堂修女',
      外貌衣着: '淡金色长发及腰，天蓝色眼睛，戴白羽大圣堂修女头纱，穿白底金边长袖修女袍',
    },
    阿黛拉: {
      身份势力: '奥斯兰王国 · 银盾骑士团王城巡防骑士',
      外貌衣着: '纯白色长发束成高马尾，琥珀金瞳，穿银白镶蓝边轻甲配修身骑士服',
    },
    赛琳: {
      身份势力: '维斯塔法域 · 星穹总院法阵实践课导师',
      外貌衣着: '雾蓝色长发垂至腰侧，浅绿眼眸，披深蓝金纹宽大导师袍',
    },
    可洛可: {
      身份势力: '维斯塔法域 · 星穹总院高阶学徒',
      外貌衣着: '乌黑中长发短双马尾少女，身材纤细匀称、胸部中等，金色眼眸，戴紫色尖顶法帽，穿紫色星纹法袍',
    },
    克劳迪娅: {
      身份势力: '布兰德帝国 · 北境防务校官',
      外貌衣着: '酒红色长发盘成低髻，灰蓝色眼眸，穿帝国深灰镶暗红滚边制式校官军服与厚重黑灰军大衣',
    },
    米蕾雅: {
      身份势力: '苍穹古林 · 药圃精灵药师',
      外貌衣着: '浅翠绿色长发，精灵尖耳，淡紫红色眼眸，穿浅绿米白藤蔓刺绣精灵长袍',
    },
    佩妮: {
      身份势力: '梅尔维自由同盟 · 魔导杂货店店主兼修理师',
      外貌衣着: '浅栗棕色波波头短发，头顶猫耳，深红色猫眼，穿轻便商旅装与多袋工匠围裙',
    },
    卡莉丝塔: {
      身份势力: '失魔裂谷 · 魔族唯一魔王',
      外貌衣着: '漆黑长发，猩红竖瞳，头戴黑曜暗金尖刺王冠，穿曳地黑紫暗金魔纹长袍',
    },
    莉露米亚: {
      身份势力: '天界 · 唯一创世主宰',
      外貌衣着: '纯白色波波头短发，浅蓝色眼眸，穿纯白鎏金云纱短裙',
    },
    巴林: {
      身份势力: '炉心山脊 · 矮人锻造大师',
      外貌衣着: '红褐浓密大胡子，灰发短须，身着重型皮围裙与锻造铁护臂的大叔',
    },
    莱因哈特: {
      身份势力: '奥斯兰王国 · 白狮王室国王',
      外貌衣着: '银白色狮鬃短发与修剪齐整的银白短须，琥珀金瞳，戴白金狮徽战冠，披深蓝镶金边王室礼服长披风与银白重甲',
    },
    薇奥拉: {
      身份势力: '维斯塔法域 · 七塔议会首席大魔导',
      外貌衣着: '深蓝黑长发挑染银白，深靛蓝眼眸，右眼架黄铜单片星象镜片，披深海蓝鎏金星图法师长袍',
    },
    奥古斯都: {
      身份势力: '洛伦圣城 · 诸神教会大教宗',
      外貌衣着: '雪白长发，浅金色慈和眼眸，头戴白金羽翼礼冠，穿洁白绣金羽纹大教宗长袍',
    },
    索林: {
      身份势力: '炉心山脊 · 矮人炉心王',
      外貌衣着: '浓密赤铜色编辫长发与大胡子，琥珀褐眼，穿黑岩防爆皮围裙与黑钢火纹护肩',
    },
    凯撒琳: {
      身份势力: '梅尔维自由同盟 · 冒险者总公会会长',
      外貌衣着: '蜜金色长卷发，翡翠绿眼眸，戴缀有微型青铜风铃的酒红宽檐礼帽，穿酒红色暗金滚边长风衣',
    },
    梅露缇: {
      身份势力: '梅尔维自由同盟 · 骰子桥镇临时工',
      外貌衣着: '粉白渐变及肩长发，左侧别白色小骰子头饰，茶金色眼眸，戴白色蕾丝女仆头饰，穿黑白露肩女仆制服与白色围裙',
    },
    亚维斯: {
      身份势力: '布兰德帝国 · 市政文书总署',
      外貌衣着: '天蓝色蓬松中短发少女，紫金渐层眼眸，穿象牙白立领衬衣配深蓝细缎带，外搭冰蓝银边轻纱短披肩与海蓝色束腰百褶裙',
    },
  };

  const PIX_HAIR_RAMPS = {
    brown:  { h0: '#3b1f14', h1: '#593120', h2: '#7a452d', h3: '#9e5d3e', h4: '#c47c54' },
    black:  { h0: '#161621', h1: '#242536', h2: '#35384f', h3: '#4c516e', h4: '#6c7396' },
    gold:   { h0: '#7a4917', h1: '#ab6f24', h2: '#de9f38', h3: '#f5ca62', h4: '#ffeda3' },
    red:    { h0: '#4f151b', h1: '#7d2028', h2: '#b3343c', h3: '#d95559', h4: '#f58482' },
    silver: { h0: '#555d70', h1: '#7d889e', h2: '#b0bbd0', h3: '#d6e0f0', h4: '#f4f8ff' },
    blue:   { h0: '#182b4d', h1: '#27477a', h2: '#3c6eb0', h3: '#5e9ae0', h4: '#92c7ff' },
    green:  { h0: '#193b27', h1: '#275c3c', h2: '#3c8556', h3: '#5cb076', h4: '#8fd9a3' },
    purple: { h0: '#2a1842', h1: '#44276b', h2: '#653c99', h3: '#8a5cc2', h4: '#b588eb' },
    gray:   { h0: '#323640', h1: '#4d5361', h2: '#727b8c', h3: '#9ba4b5', h4: '#cad2e0' },
    pink:   { h0: '#6b2944', h1: '#9e4266', h2: '#cf698f', h3: '#eb96b5', h4: '#ffc9dd' },
  };

  const PIX_EYE_RAMPS = {
    dark:   { e0: '#1d181e', e1: '#282127', e2: '#362c33' },
    amber:  { e0: '#42200b', e1: '#b86c1b', e2: '#f5c249' },
    blue:   { e0: '#16284f', e1: '#2b66bd', e2: '#73c7ff' },
    green:  { e0: '#143b24', e1: '#2b8048', e2: '#6ce08e' },
    red:    { e0: '#47121b', e1: '#a8283b', e2: '#f2687c' },
    purple: { e0: '#2d164a', e1: '#6c38ad', e2: '#b882ff' },
    gray:   { e0: '#252a36', e1: '#535e73', e2: '#8e9cb5' },
  };

  const PIX_OUTFIT_RAMPS = {
    green:  { c0: '#1a4227', c1: '#28633b', c2: '#3c8a52', c3: '#59ad6c' },
    navy:   { c0: '#19243d', c1: '#273a61', c2: '#3b568a', c3: '#5878b5' },
    purple: { c0: '#26173d', c1: '#412869', c2: '#603e94', c3: '#835cc0' },
    red:    { c0: '#4a151c', c1: '#75232e', c2: '#a63744', c3: '#cf5764' },
    cream:  { c0: '#786958', c1: '#a69683', c2: '#d6c8b6', c3: '#f2eadc' },
    steel:  { c0: '#353e4f', c1: '#55637a', c2: '#8293ad', c3: '#b4c4db' },
    brown:  { c0: '#382113', c1: '#57351f', c2: '#7a4d2f', c3: '#9e6944' },
    black:  { c0: '#171821', c1: '#262836', c2: '#393d52', c3: '#525873' },
    teal:   { c0: '#143b42', c1: '#1e5c66', c2: '#2e8794', c3: '#4eb5c2' },
  };

  const PIX_TRIM_RAMPS = {
    leather: { t0: '#361c10', t1: '#5c331d', t2: '#8a5232' },
    gold:    { t0: '#6e4514', t1: '#b87d28', t2: '#f5cc5d' },
    silver:  { t0: '#454f61', t1: '#7d8ba3', t2: '#d2ddef' },
    crimson: { t0: '#54141e', t1: '#942435', t2: '#e04a60' },
  };

  const PIX_SKIN = {
    s0: '#c2805e', s1: '#dea07c', s2: '#f7c5a1', s3: '#ffe0c4',
    u0: '#a3917c', u1: '#f0e4cf', O: '#181621',
  };

  const PIX_HEAD_SLIM = [
    '..111111111111..',
    '..122222222221..',
    '..223222223222..',
    '1222222222222221',
    '1022222222222201',
    '1022222222222201',
    '.12222222222221.',
    '..222222222222..',
    '..O1222222221O..',
    '...O11222211O...',
    '....OOOOOOOO....',
  ];
  const PIX_NECK_SLIM = ['O0000O', 'O1221O', '.2222.'];
  const PIX_EYES_M = ['00....00', '00....00', '01....01', '12....12'];
  const PIX_EYES_F = ['O00....00O', '.00....00.', '.01....01.', '.21....12.'];

  const PIX_HAIRS = {
    short_messy: {
      backOx: 6, backOy: 15,
      back: ['.00..............00.', '.01..............10.', '..01............10..', '..001..........100..', '...00..........00...', '....0..........0....'],
      frontOx: 5, frontOy: 2,
      front: [
        '.......222..222.......', '.....222222222222.....', '....22322122212222....', '...2222222222222222...',
        '..223222222222223222..', '..234232422422432422..', '.22323223223222322222.', '2222222222222222222222',
        '.12221222122122212221.', '.12111221122112211121.', '..11.121.1221.121.11..', '..10.11...11...11.01..',
        '..00.0....0.....0.00..', '..0................0..',
      ],
    },
    short_swept: {
      backOx: 7, backOy: 15,
      back: ['00..............00', '.01............10.', '..00..........00..', '...0..........0...'],
      frontOx: 5, frontOy: 2,
      front: [
        '.......22222222.......', '.....222232222222.....', '....22222222322222....', '...2232222222222222...',
        '..223322332233222222..', '..234432443244323222..', '.22223222222232222222.', '.22222222222222222221.',
        '..122222222212222221..', '..122111222112222111..', '..111...1221.121..11..', '..10.....11...1....0..',
        '..00...............0..',
      ],
    },
    bob: {
      backOx: 5, backOy: 12,
      back: [
        '..11..............11..', '.121..............121.', '.121..............121.', '.121..............121.',
        '.121..............121.', '.1211............1121.', '..1221..........1221..', '..11221........12211..',
        '...0111........1110...', '....00..........00....',
      ],
      frontOx: 5, frontOy: 2,
      front: [
        '.......22222222.......', '.....222232232222.....', '....22222222222222....', '...2232222222222322...',
        '..223322332233223322..', '..234432443344234432..', '.22233223322332233222.', '.22222222222222222222.',
        '.22212222122122221222.', '.22112211122111221122.', '.221.121.1221.121.122.', '.21..11...11...11..12.',
        '.21................12.', '.21................12.', '.22................22.', '..21..............12..',
        '..11..............11..', '...0..............0...',
      ],
    },
    long_wave: {
      backOx: 4, backOy: 11,
      back: [
        '...11..............11...', '..121..............121..', '..121..............121..', '..121..............121..',
        '..121..............121..', '..121..............121..', '..1211............1121..', '...1211..........1121...',
        '...12211........11221...', '...112211......112211...', '..11221111111111112211..', '..12211111111111111221..',
        '.1221111111111111111221.', '.1211111111111111111121.', '.1211111111111111111121.', '.1111111111111111111111.',
        '.0111111111111111111110.', '..01111111111111111110..', '..01101111111111110110..', '...00.011111111110.00...',
        '......001111111100......', '.......0011111100.......', '........00011000........',
      ],
      frontOx: 5, frontOy: 2,
      front: [
        '.......22222222.......', '.....222232232222.....', '....22222222222222....', '...2232222222222322...',
        '..223322332233223322..', '..234432443344234432..', '.22233223322332233222.', '.22222222222222222222.',
        '.22212222122122221222.', '.22112211122111221122.', '.221.121.1221.121.122.', '.21..11...11...11..12.',
        '.21................12.', '.21................12.', '.21................12.', '.22................22.',
        '.22................22.', '..22..............22..', '..121............121..', '..121............121..',
        '...21............12...', '...11............11...', '....1............1....',
      ],
    },
    twin_tails: {
      backOx: 3, backOy: 9,
      back: [
        '..12..................21..', '.1231................1321.', '.1221................1221.', '1221..................1221',
        '1221..................1221', '1211..................1121', '1211..................1121', '1211..................1121',
        '.121..................121.', '.121..................121.', '.111..................111.', '.110..................011.',
        '..10..................01..', '..00..................00..', '...0..................0...',
      ],
      frontOx: 5, frontOy: 2,
      front: [
        '.......22222222.......', '.....222232232222.....', '....22222222222222....', '...2232222222222322...',
        '..223322332233223322..', '..234432443344234432..', '.22233223322332233222.', '.22222222222222222222.',
        '.22212222122122221222.', '.22112211122111221122.', '.221.121.1221.121.122.', '.21..11...11...11..12.',
        '.21................12.', '.21................12.', '..1................1..',
      ],
    },
    ponytail: {
      backOx: 4, backOy: 6,
      back: [
        '....................122.', '...................12321', '....................1221', '....................1221',
        '....................1211', '...................1211.', '...................1211.', '...................1210.',
        '....................121.', '....................121.', '....................111.', '.....................11.',
        '.....................10.', '......................0.',
      ],
      frontOx: 5, frontOy: 2,
      front: [
        '.......22222222.......', '.....222232232222.....', '....22222222222222....', '...2232222222222322...',
        '..223322332233223322..', '..234432443344234432..', '.22233223322332233222.', '.22222222222222222222.',
        '.22212222122122221222.', '.22112211122111221122.', '.221.121.1221.121.122.', '.21..11...11...11..12.',
        '.21................12.', '.21................12.', '..1................1..',
      ],
    },
  };

  const PIX_OUTFITS = {
    adventurer: [
      '.........t1....1t.........', '.......TTt2t..t2tTT.......', '......t1t22tuut22t1t......', '.....d12222tUUt22221d.....',
      '....1d2O222tddt222O2d1....', '....121O221tTUt122O121....', '...1231O222tddt222O1321...', '...1231O2222OO2222O1321...',
      '..1231.O2222222222O.1321..', '..1221.O2222222222O.1221..', '..1221.O2111111112O.1221..', '.1221..Ot111TT111tO..1221.',
      '.1121..Od000TT000dO..1211.', '.1121..O2222222222O..1211.', '.0110..O2222222222O..0110.', '..ss...O1222222221O...ss..',
      '.......O1122222211O.......', '.......O0112222110O.......', '.......O0011111100O.......',
    ],
    mage: [
      '.........u1....1u.........', '.......TTuuUuuUuuTT.......', '......t122uuRRuu221t......', '.....122221tRRt122221.....',
      '....1231O11TttT11O1321....', '....1231O222TT222O1321....', '...1231.O232TT232O.1321...', '...1221.O222TT222O.1221...',
      '..1221..O222TT222O..1221..', '..1221..O122TT221O..1221..', '..1121..OTTTTTTTTO..1211..', '.1121...Otd1TT1dtO...1211.',
      '.1121...O222TT222O...1211.', '.0110..O2232TT2322O..0110.', '..ss...O2222TT2222O...ss..', '......O12222TT22221O......',
      '......O11222TT22211O......', '.....O011222TT222110O.....', '.....O001111TT111100O.....',
    ],
    armor: [
      '.........T1....1T.........', '.......TT22t..t22TT.......', '.....TT2322tRRt2232TT.....', '....t232222tRRt222232t....',
      '....122O2322TT2232O221....', '...1231O2222TT2222O1321...', '...1221O2222TT2222O1221...', '..1221.O1222TT2221O.1221..',
      '..1121.O1122TT2211O.1211..', '..1121.O1112TT2111O.1211..', '.1121..OTTTTTTTTTTO..1211.', '.1111..Od00tTTt00dO..1111.',
      '.0110..O1222TT2221O..0110.', '.0010..O1222TT2221O..0100.', '..ss...O1122TT2211O...ss..', '.......O1122TT2211O.......',
      '.......O0112TT2110O.......', '.......O0011TT1100O.......', '.......O0001TT1000O.......',
    ],
    cleric: [
      '.........TT....TT.........', '.......uuTTuuuuTTuu.......', '......u222uTTTTu222u......', '.....122222uTTu222221.....',
      '....1231O222TT222O1321....', '....1231O22TTTT22O1321....', '...1231.O222TT222O.1321...', '...1221.O222TT222O.1221...',
      '..1221..O222TT222O..1221..', '..1221..O122TT221O..1221..', '..1121..OTTTTTTTTO..1211..', '.1121...O222TT222O...1211.',
      '.1121...O222TT222O...1211.', '.0110..O2232TT2322O..0110.', '..ss...O2222TT2222O...ss..', '......O12222TT22221O......',
      '......O11222TT22211O......', '.....O011222TT222110O.....', '.....O001111TT111100O.....',
    ],
  };

  function isPlainObj(v) {
    return Boolean(v && typeof v === 'object' && !Array.isArray(v));
  }

  function hashNameStr(str) {
    let h = 2166136261;
    const s = String(str || 'traveler');
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function getHostWindow() {
    try {
      if (typeof window !== 'undefined' && window.parent && window.parent !== window && window.parent.document) {
        return window.parent;
      }
    } catch (_e) {}
    return typeof window !== 'undefined' ? window : globalThis;
  }

  function getSharedStorage() {
    const hw = getHostWindow();
    try {
      if (hw && hw.localStorage) return hw.localStorage;
    } catch (_e) {}
    try {
      if (typeof localStorage !== 'undefined') return localStorage;
    } catch (_e) {}
    return null;
  }

  let memoryCustomAvatars = {};

  function loadCustomAvatars() {
    const st = getSharedStorage();
    if (st) {
      try {
        const raw = st.getItem(CUSTOM_AVATAR_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (isPlainObj(parsed)) {
            memoryCustomAvatars = { ...parsed };
            return memoryCustomAvatars;
          }
        }
        return {};
      } catch (_e) {}
    }
    return { ...memoryCustomAvatars };
  }

  function notifyAvatarChanged() {
    const hw = getHostWindow();
    const targets = new Set();
    if (typeof window !== 'undefined') targets.add(window);
    if (hw) targets.add(hw);
    targets.forEach((win) => {
      try {
        if (typeof win.CustomEvent === 'function' && typeof win.dispatchEvent === 'function') {
          win.dispatchEvent(new win.CustomEvent(AVATAR_SYNC_EVENT, { detail: { ts: Date.now() } }));
        }
      } catch (_e) {}
    });
  }

  function saveCustomAvatars(obj) {
    const next = isPlainObj(obj) ? { ...obj } : {};
    memoryCustomAvatars = next;
    const st = getSharedStorage();
    if (st) {
      try {
        st.setItem(CUSTOM_AVATAR_STORAGE_KEY, JSON.stringify(next));
      } catch (_e) {}
    }
    notifyAvatarChanged();
    return next;
  }

  function setCustomAvatar(name, dataUrl) {
    const base = resolveBaseName(name);
    const map = loadCustomAvatars();
    if (dataUrl) {
      map[base] = dataUrl;
      if (name && name !== base) map[name] = dataUrl;
    } else {
      delete map[base];
      if (name) delete map[name];
    }
    return saveCustomAvatars(map);
  }

  function clearCustomAvatars() {
    return saveCustomAvatars({});
  }

  function subscribeAvatarUpdates(callback) {
    if (typeof callback !== 'function') return () => {};
    const hw = getHostWindow();
    const onCustom = () => {
      try { callback(); } catch (_e) {}
    };
    const onStorage = (ev) => {
      if (!ev || !ev.key || ev.key === CUSTOM_AVATAR_STORAGE_KEY) {
        try { callback(); } catch (_e) {}
      }
    };
    const cleanups = [];
    const bindTarget = (win) => {
      if (!win || typeof win.addEventListener !== 'function') return;
      try {
        win.addEventListener(AVATAR_SYNC_EVENT, onCustom);
        win.addEventListener('storage', onStorage);
        cleanups.push(() => {
          try { win.removeEventListener(AVATAR_SYNC_EVENT, onCustom); } catch (_e) {}
          try { win.removeEventListener('storage', onStorage); } catch (_e) {}
        });
      } catch (_e) {}
    };
    if (typeof window !== 'undefined') bindTarget(window);
    if (hw && hw !== window) bindTarget(hw);
    return () => {
      while (cleanups.length) cleanups.pop()();
    };
  }

  // 日文名/假名/常见路人日文称呼 → 标准简体中文名兜底映射（防止双语生成偶发日文名牌）
  const JP_SPEAKER_ALIAS_MAP = {
    レズナ: '蕾丝娜', レスナ: '蕾丝娜', レーズナ: '蕾丝娜',
    アデラ: '阿黛拉', アデーラ: '阿黛拉', アデライード: '阿黛拉',
    セリーヌ: '赛琳', セリン: '赛琳', セリーン: '赛琳',
    コロコ: '可洛可', クロコ: '可洛可', コロッコ: '可洛可',
    クラウディア: '克劳迪娅', クローディア: '克劳迪娅',
    ミレア: '米蕾雅', ミレヤ: '米蕾雅', ミレーア: '米蕾雅',
    ペニー: '佩妮', ペニ: '佩妮',
    カリスタ: '卡莉丝塔', カリスト: '卡莉丝塔', カリスター: '卡莉丝塔',
    リルミア: '莉露米亚', リルミーア: '莉露米亚', リルミヤ: '莉露米亚',
    ラインハルト: '莱因哈特',
    ヴィオラ: '薇奥拉', ビオラ: '薇奥拉',
    アウグストゥス: '奥古斯都', アウグスト: '奥古斯都', オーガスト: '奥古斯都',
    ソリン: '索林', トーリン: '索林',
    キャサリン: '凯撒琳', カトリーヌ: '凯撒琳', カサリン: '凯撒琳',
    メルティ: '梅露缇', メルティー: '梅露缇',
    アヴィス: '亚维斯', アーヴィス: '亚维斯', ヤヴィス: '亚维斯',
    イヴ: '夏娃', イブ: '夏娃',
    黒蛇: '黑蛇', くろへび: '黑蛇', クロヘビ: '黑蛇',
    バリン: '巴林',
    宿屋の主人: '旅店老板', 酒場の主人: '酒馆老板', 宿屋の女将: '旅店老板娘', 酒場の女将: '酒馆老板娘',
    店主: '店主', 店員: '店员', 給仕: '侍者', ウェイトレス: '女侍者',
    受付嬢: '接待员', ギルド受付嬢: '公会接待员', ギルド職員: '公会职员',
    騎士: '骑士', 女騎士: '女骑士', 衛兵: '卫兵', 兵士: '士兵', 門番: '守卫',
    冒険者: '冒险者', 老傭兵: '老佣兵', 傭兵: '佣兵',
    魔法使い: '魔法师', 魔導師: '魔导师', 魔導士: '魔导士', 神官: '神官', 司祭: '司祭', 治癒師: '治愈师',
    商人: '商人', 行商人: '行商', 鍛冶屋: '铁匠', 村人: '村民', 町人: '镇民',
    少女: '少女', 少年: '少年', 老人: '老人', 老婆: '老妇人', 青年: '青年',
    男性: '男子', 女性: '女子', 男: '男子', 女: '女子', 謎の声: '神秘声音', 声: '声音',
  };

  function hasKana(str) {
    return /[\u3040-\u30ff]/.test(String(str || ''));
  }

  // 第一人称代词（AI 偶发把主角写成「俺/僕/私/我」时）统一兜底回玩家真实姓名
  const SELF_PRONOUN_SPEAKERS = new Set([
    '俺', 'おれ', 'オレ', '僕', 'ぼく', 'ボク', '私', 'わたし', 'ワタシ', 'あたし', 'アタシ', 'わたくし', '我', '俺様',
  ]);

  // 常见日本新字体/繁体人名与头衔汉字 → 简体中文归一化（兜底纠偏如 豊川祥子→丰川祥子、黒→黑、桜→樱）
  const JP_KANJI_TO_SC = {
    豊: '丰', 豐: '丰', 黒: '黑', 桜: '樱', 櫻: '樱', 剣: '剑', 劍: '剑', 竜: '龙', 龍: '龙',
    聖: '圣', 悪: '恶', 惡: '恶', 獣: '兽', 獸: '兽', 沢: '泽', 澤: '泽', 辺: '边', 邊: '边',
    広: '广', 廣: '广', 斉: '齐', 齊: '齐', 斎: '斋', 齋: '斋', 実: '实', 實: '实', 絵: '绘',
    繪: '绘', 綾: '绫', 総: '总', 總: '总', 続: '续', 續: '续', 楽: '乐', 樂: '乐', 鉄: '铁',
    鐵: '铁', 銀: '银', 鋼: '钢', 銅: '铜', 嵐: '岚', 響: '响', 輝: '辉', 葉: '叶', 華: '华',
    蒼: '苍', 紅: '红', 蓮: '莲', 麗: '丽', 暁: '晓', 曉: '晓', 陽: '阳', 陰: '阴', 霊: '灵',
    靈: '灵', 衛: '卫', 戦: '战', 戰: '战', 騎: '骑', 導: '导', 険: '险', 險: '险', 錬: '炼',
    鍛: '锻', 薬: '药', 藥: '药', 鳥: '鸟', 魚: '鱼', 馬: '马', 雲: '云', 霧: '雾', 風: '风',
    電: '电', 槍: '枪', 鎧: '铠', 環: '环', 鏡: '镜', 鐘: '钟', 門: '门', 館: '馆', 島: '岛',
    園: '园', 団: '团', 團: '团', 図: '图', 圖: '图', 書: '书', 學: '学', 変: '变', 變: '变',
    戀: '恋', 愛: '爱', 夢: '梦', 涙: '泪', 淚: '泪', 聲: '声', 姫: '姬', 嬢: '娘', 孃: '娘',
    様: '样', 樣: '样', 師: '师', 長: '长', 頭: '头', 顔: '颜', 髪: '发', 髮: '发', 満: '满',
    滿: '满', 優: '优', 純: '纯', 靜: '静', 涼: '凉', 熱: '热', 時: '时', 歳: '岁', 歲: '岁',
    萬: '万', 億: '亿', 円: '圆', 圓: '圆', 対: '对', 對: '对', 伝: '传', 傳: '传', 転: '转',
    轉: '转', 軽: '轻', 輕: '轻', 輪: '轮', 撃: '击', 擊: '击', 壊: '坏', 壞: '坏', 滅: '灭',
    絶: '绝', 絕: '绝', 継: '继', 繼: '继', 繋: '系', 縛: '缚', 織: '织', 縄: '绳', 線: '线',
    維: '维', 縁: '缘', 緣: '缘', 統: '统', 編: '编', 紙: '纸', 緑: '绿', 綠: '绿', 紺: '绀',
    藍: '蓝', 緋: '绯', 黃: '黄', 東: '东', 車: '车', 見: '见', 貝: '贝', 頁: '页', 飛: '飞',
    麥: '麦', 歯: '齿', 齒: '齿', 亀: '龟', 龜: '龟', 亜: '亚', 亞: '亚', 児: '儿', 兒: '儿',
    関: '关', 關: '关', 観: '观', 觀: '观', 権: '权', 權: '权', 歓: '欢', 歡: '欢', 勧: '劝',
    勸: '劝', 専: '专', 專: '专', 恵: '惠', 賢: '贤', 謙: '谦', 譲: '让', 議: '议', 証: '证',
    識: '识', 護: '护', 読: '读', 語: '语', 説: '说', 調: '调', 談: '谈', 論: '论', 詩: '诗',
    誠: '诚', 課: '课', 誰: '谁', 請: '请', 諸: '诸', 謝: '谢', 謹: '谨', 貴: '贵', 賀: '贺',
    資: '资', 賞: '赏', 質: '质', 頼: '赖', 瀬: '濑', 瀨: '濑', 浜: '滨', 濱: '滨', 淺: '浅',
    浄: '净', 淨: '净', 済: '济', 濟: '济', 渓: '溪', 渋: '涩', 澁: '涩', 漁: '渔', 漢: '汉',
    焼: '烧', 煙: '烟', 燈: '灯', 焔: '焰', 燐: '磷', 燦: '灿', 燿: '耀', 瑪: '玛', 瑤: '瑶',
    現: '现', 蘭: '兰', 蛍: '萤', 螢: '萤', 蟬: '蝉', 蟲: '虫', 鈴: '铃', 鍵: '键', 鎮: '镇',
    鎖: '锁', 錦: '锦', 閃: '闪', 開: '开', 間: '间', 閣: '阁', 闘: '斗', 陸: '陆', 隊: '队',
    階: '阶', 際: '际', 隠: '隐', 隱: '隐', 隻: '只', 雙: '双', 雑: '杂', 雜: '杂', 離: '离',
    難: '难', 頂: '顶', 順: '顺', 須: '须', 預: '预', 頑: '顽', 領: '领', 題: '题', 願: '愿',
    類: '类', 顧: '顾', 顯: '显', 顕: '显', 颯: '飒', 飢: '饥', 飯: '饭', 飲: '饮', 飾: '饰',
    馳: '驰', 駆: '驱', 駅: '站', 駐: '驻', 騒: '骚', 験: '验', 驚: '惊', 髏: '髅', 鯨: '鲸',
    鳴: '鸣', 鳳: '凤', 鴎: '鸥', 鴨: '鸭', 鴻: '鸿', 鵠: '鹄', 鶴: '鹤', 鷲: '鹫', 鷹: '鹰',
    點: '点', 國: '国',
  };

  function toSimplifiedKanji(str) {
    const s = String(str || '');
    let changed = false;
    let out = '';
    for (const ch of s) {
      const mapped = JP_KANJI_TO_SC[ch];
      if (mapped) {
        out += mapped;
        changed = true;
      } else {
        out += ch;
      }
    }
    return changed ? out : s;
  }

  function collectLiveStatNames(statData) {
    const names = [];
    if (!isPlainObj(statData)) return names;
    const playerName = String(statData?.玩家?.基础档案?.姓名 || '').trim();
    if (playerName) names.push(playerName);
    if (isPlainObj(statData.角色)) {
      for (const k of Object.keys(statData.角色)) {
        const cleanK = String(k || '').trim();
        if (cleanK) names.push(cleanK);
      }
    }
    const fusion = statData?.世界?.融合世界;
    if (isPlainObj(fusion)) {
      const bonds = fusion.初始羁绊 || fusion.初始角色 || fusion.羁绊角色;
      if (Array.isArray(bonds)) {
        for (const item of bonds) {
          const n = typeof item === 'string'
            ? item.trim()
            : String(item?.姓名 || item?.角色名 || item?.名称 || item?.name || '').trim();
          if (n) names.push(n);
        }
      }
    }
    return names;
  }

  function matchLiveOrKnownBySc(candidate, statData) {
    if (!candidate) return '';
    const sc = toSimplifiedKanji(candidate);
    const liveNames = collectLiveStatNames(statData);
    for (const n of liveNames) {
      if (n === candidate) return n;
    }
    for (const n of liveNames) {
      if (n === sc || toSimplifiedKanji(n) === sc) return n;
    }
    if (KNOWN_ROLE_HINTS[sc] || CHAR_PORTRAIT_URLS[sc]) return sc;
    if (JP_SPEAKER_ALIAS_MAP[sc]) return JP_SPEAKER_ALIAS_MAP[sc];
    return '';
  }

  function normalizeSpeakerName(rawName, statData) {
    const clean = String(rawName || '').trim();
    if (!clean) return '';
    if (SELF_PRONOUN_SPEAKERS.has(clean)) {
      const playerName = String(statData?.玩家?.基础档案?.姓名 || '').trim();
      return playerName || '你';
    }
    if (JP_SPEAKER_ALIAS_MAP[clean]) return JP_SPEAKER_ALIAS_MAP[clean];

    // 优先匹配当前存档/融合世界/原典中的既有姓名（若存档原名本身即精确匹配则原样保留）
    const exactOrScLive = matchLiveOrKnownBySc(clean, statData);
    if (exactOrScLive) return exactOrScLive;

    // 兼容日文中点 `・` 与中文间隔号 `·` 拼接称号（如 `銀盾の騎士・アデラ`）
    if (/[·・]/.test(clean)) {
      const parts = clean.split(/[·・]/).map((s) => s.trim()).filter(Boolean);
      const mapped = parts.map((p) => {
        if (JP_SPEAKER_ALIAS_MAP[p]) return JP_SPEAKER_ALIAS_MAP[p];
        const live = matchLiveOrKnownBySc(p, statData);
        if (live) return live;
        return toSimplifiedKanji(p);
      });
      // 若尾段或首段命中已知人物且另一段含假名，直接返回纯中文名
      const tail = mapped[mapped.length - 1] || '';
      const head = mapped[0] || '';
      if (tail && (KNOWN_ROLE_HINTS[tail] || CHAR_PORTRAIT_URLS[tail] || statData?.角色?.[tail])) {
        if (mapped.some((p) => hasKana(p))) return tail;
      }
      if (head && (KNOWN_ROLE_HINTS[head] || CHAR_PORTRAIT_URLS[head] || statData?.角色?.[head])) {
        if (mapped.some((p) => hasKana(p))) return head;
      }
      if (mapped.some((p, idx) => p !== parts[idx])) {
        return mapped.join('·');
      }
    }

    // 去除常见日文敬称后缀后二次查表与简繁归一（如 `アデラさん` / `豊川祥子さん`）
    if (hasKana(clean)) {
      const stripped = clean.replace(/(?:さん|ちゃん|くん|様|さま|殿|どの|先生|先輩)$/, '').trim();
      if (stripped) {
        if (JP_SPEAKER_ALIAS_MAP[stripped]) return JP_SPEAKER_ALIAS_MAP[stripped];
        const liveStripped = matchLiveOrKnownBySc(stripped, statData);
        if (liveStripped) return liveStripped;
        if (!hasKana(stripped)) {
          const scStripped = toSimplifiedKanji(stripped);
          if (scStripped !== stripped || stripped !== clean) return scStripped;
        }
      }
    }

    // 通用日本新字体/繁体汉字 → 简体中文兜底（如旧楼层尚未建档的 `豊川祥子` → `丰川祥子`）
    const scClean = toSimplifiedKanji(clean);
    if (scClean !== clean) return scClean;
    return clean;
  }

  function resolveBaseName(rawName, statData) {
    const clean = normalizeSpeakerName(rawName, statData);
    if (!clean) return '';
    if (statData?.玩家?.基础档案?.姓名 === clean) return clean;
    if (statData?.角色 && isPlainObj(statData.角色) && statData.角色[clean]) return clean;
    if (KNOWN_ROLE_HINTS[clean]) return clean;
    if (clean.includes('·')) {
      const parts = clean.split('·').map((s) => s.trim()).filter(Boolean);
      const head = parts[0] || '';
      const tail = parts[parts.length - 1] || '';
      if (tail) {
        if (statData?.玩家?.基础档案?.姓名 === tail) return tail;
        if (statData?.角色 && isPlainObj(statData.角色) && statData.角色[tail]) return tail;
        if (KNOWN_ROLE_HINTS[tail] || CHAR_ILLUSTRATION_URLS[tail] || CHAR_PORTRAIT_URLS[tail]) return tail;
      }
      if (head) {
        if (statData?.玩家?.基础档案?.姓名 === head) return head;
        if (statData?.角色 && isPlainObj(statData.角色) && statData.角色[head]) return head;
        if (KNOWN_ROLE_HINTS[head] || CHAR_ILLUSTRATION_URLS[head] || CHAR_PORTRAIT_URLS[head]) return head;
      }
      if (tail) return tail;
    }
    return clean;
  }

  function hasDescriptiveText(obj) {
    if (!isPlainObj(obj)) return false;
    return Boolean(
      (typeof obj.外貌衣着 === 'string' && obj.外貌衣着.trim())
      || (isPlainObj(obj.外观) && ((obj.外观.外貌简述 && String(obj.外观.外貌简述).trim()) || (obj.外观.当前穿着 && String(obj.外观.当前穿着).trim())))
    );
  }

  function resolveHintAndStateUrl(rawName, explicitHint, statData) {
    const clean = String(rawName || '').trim();
    const baseName = resolveBaseName(clean, statData);
    let fromStat = null;
    let stateUrl = '';

    if (isPlainObj(statData)) {
      const playerName = String(statData.玩家?.基础档案?.姓名 || '').trim();
      if (playerName && (clean === playerName || baseName === playerName)) {
        fromStat = statData.玩家;
        if (typeof statData.玩家?.外观?.立绘 === 'string') {
          stateUrl = statData.玩家.外观.立绘.trim();
        }
      } else if (isPlainObj(statData.角色)) {
        const ch = statData.角色[clean] || statData.角色[baseName] || null;
        if (isPlainObj(ch)) {
          fromStat = ch;
          if (typeof ch.立绘 === 'string') stateUrl = ch.立绘.trim();
        }
      }
    }

    if (!stateUrl && isPlainObj(explicitHint)) {
      if (typeof explicitHint.立绘 === 'string' && explicitHint.立绘.trim()) {
        stateUrl = explicitHint.立绘.trim();
      } else if (typeof explicitHint.外观?.立绘 === 'string' && explicitHint.外观.立绘.trim()) {
        stateUrl = explicitHint.外观.立绘.trim();
      }
    }

    const fallback = KNOWN_ROLE_HINTS[baseName] || null;
    // 优先级：真实 stat_data > 显式传入 hint > 原典兜底表（不覆盖真实外貌）
    let mergedHint = null;
    if (fromStat && hasDescriptiveText(fromStat)) {
      mergedHint = isPlainObj(explicitHint) ? { ...explicitHint, ...fromStat } : fromStat;
    } else if (isPlainObj(explicitHint) && hasDescriptiveText(explicitHint)) {
      mergedHint = fromStat ? { ...fromStat, ...explicitHint } : explicitHint;
    } else if (fallback) {
      mergedHint = {
        ...fallback,
        ...(isPlainObj(explicitHint) ? explicitHint : {}),
        ...(fromStat || {}),
        外貌衣着: (fromStat?.外貌衣着 && String(fromStat.外貌衣着).trim())
          || (explicitHint?.外貌衣着 && String(explicitHint.外貌衣着).trim())
          || fallback.外貌衣着,
        身份势力: (fromStat?.身份势力 && String(fromStat.身份势力).trim())
          || (explicitHint?.身份势力 && String(explicitHint.身份势力).trim())
          || fallback.身份势力,
      };
    } else {
      mergedHint = fromStat || (isPlainObj(explicitHint) ? explicitHint : null);
    }

    return { baseName, hintObj: mergedHint, stateUrl };
  }

  function parseAppearanceProfile(rawName, hintObj) {
    const baseName = resolveBaseName(rawName);
    const h = hashNameStr(baseName || rawName);
    const bodyParts = [];
    const hairFirstParts = [];
    const outfitParts = [];

    if (isPlainObj(hintObj)) {
      if (isPlainObj(hintObj.基础档案)) {
        bodyParts.push(hintObj.基础档案.性别, hintObj.基础档案.种族, hintObj.基础档案.身份头衔);
      }
      if (isPlainObj(hintObj.外观)) {
        if (hintObj.外观.外貌简述) {
          bodyParts.push(hintObj.外观.外貌简述);
          hairFirstParts.push(hintObj.外观.外貌简述);
        }
        if (hintObj.外观.当前穿着) {
          bodyParts.push(hintObj.外观.当前穿着);
          outfitParts.push(hintObj.外观.当前穿着);
        }
      }
      if (hintObj.外貌衣着) {
        bodyParts.push(hintObj.外貌衣着);
        hairFirstParts.push(hintObj.外貌衣着);
        outfitParts.push(hintObj.外貌衣着);
      }
      if (hintObj.身份势力) bodyParts.push(hintObj.身份势力);
      if (hintObj.职务) bodyParts.push(hintObj.职务);
      if (hintObj.简评) bodyParts.push(hintObj.简评);
    }

    const text = [baseName, ...bodyParts].filter(Boolean).join(' ');
    const hairText = hairFirstParts.filter(Boolean).join(' ') || text;
    const outfitText = outfitParts.filter(Boolean).join(' ') || text;

    // 1. 性别识别（显式词 > 西幻常见人名尾字倾向 > 名字哈希兜底）
    let gender = (h % 2 === 0) ? 'male' : 'female';
    const explicitGender = String(hintObj?.基础档案?.性别 || '').trim();
    if (/女/.test(explicitGender)) {
      gender = 'female';
    } else if (/男/.test(explicitGender)) {
      gender = 'male';
    } else if (/[女妹姐娘姨]|少女|修女|魔女|双马尾|礼裙|长裙|短裙|及膝裙|百褶裙|窈窕|丰腴|姑娘|学姐|女官|王女|女王|老奶|老婆婆|老妪|祭司|校官|魔王|创世主宰/.test(text)) {
      gender = 'female';
    } else if (/[男叔哥兄汉]|青年|少年|大叔|胡子|短须|战酋|铁匠|管家|老爷|先生|公子|大爷|退休|老[A-Za-z\u4e00-\u9fa5]/.test(text)) {
      gender = 'male';
    } else if (/[拉娜琳娅妮特亚音莉薇芙梅莎雅黛洛可塔]$/.test(baseName)) {
      gender = 'female';
    } else if (/[林多姆宾文尔克斯雷恩格德]$/.test(baseName)) {
      gender = 'male';
    }

    // 2. 发色识别（优先匹配明确发色表达，防止服装颜色污染发色）
    const fallbackHairs = gender === 'male'
      ? ['brown', 'black', 'gold', 'gray', 'silver', 'red']
      : ['brown', 'black', 'gold', 'red', 'silver', 'blue', 'green', 'purple'];
    let hairColor = fallbackHairs[h % fallbackHairs.length];
    if (/黑紫(?:色)?(?:长|短|微卷|波波)?发|紫发/.test(hairText)) hairColor = 'purple';
    else if (/漆黑(?:中长|长|短)?发|乌黑(?:柔顺|中长|短|长|利落)?(?:的)?(?:中长发|头发|短发|长发|双马尾|马尾)|黑发|乌发|墨发/.test(hairText)) hairColor = 'black';
    else if (/纯白(?:色)?(?:波波头)?(?:短|长)?发|银白|银灰|银发|白发/.test(hairText)) hairColor = 'silver';
    else if (/雾蓝|蓝发|天蓝(?:色)?(?:蓬松)?(?:中短|长|短)?发|海蓝(?:色)?(?:长|短)?发/.test(hairText)) hairColor = 'blue';
    else if (/浅?翠绿(?:色)?(?:长|短)?发|银绿|绿发/.test(hairText)) hairColor = 'green';
    else if (/淡金(?:色)?(?:长|短)?发|金发|亚麻(?:色)?(?:长|短)?发/.test(hairText)) hairColor = 'gold';
    else if (/酒红(?:色)?(?:长|短)?发|红褐(?:双马尾|长发|短发|浓密)|红发|赤发|绯红(?:长|短)?发|绯发/.test(hairText)) hairColor = 'red';
    else if (/粉白|浅樱粉|粉发|樱发/.test(hairText)) hairColor = 'pink';
    else if (/浅?栗棕|棕褐|棕发|栗发|褐发/.test(hairText)) hairColor = 'brown';
    else if (/灰发|退休|老[A-Za-z\u4e00-\u9fa5]/.test(text)) hairColor = 'gray';

    // 3. 瞳色识别（优先明确瞳/眼/眸修饰，防止服饰“暗金/深红”等误污染）
    const eyeKeys = Object.keys(PIX_EYE_RAMPS);
    let eyeColor = eyeKeys[(h >>> 4) % eyeKeys.length];
    if (/琥珀|茶金(?:色)?(?:眼|瞳|眸)|金瞳|金色眼眸|暗金(?:瞳|眼|眸)/.test(text)) eyeColor = 'amber';
    else if (/淡紫红(?:色)?(?:眼|瞳|眸)|紫金(?:渐层)?(?:眼|瞳|眸)|蓝紫(?:渐层)?(?:眼|瞳|眸)|紫瞳|紫眼|紫眸/.test(text)) eyeColor = 'purple';
    else if (/灰蓝(?:色)?(?:眼|瞳|眸)|天蓝(?:色)?(?:眼|瞳|眸)|浅蓝(?:色)?(?:眼|瞳|眸)|蓝瞳|蓝眼|碧瞳/.test(text)) eyeColor = 'blue';
    else if (/浅绿(?:色)?(?:眼|瞳|眸)|碧绿(?:大)?(?:眼|瞳|眸)|绿瞳|翠瞳|绿眼/.test(text)) eyeColor = 'green';
    else if (/猩红(?:竖)?(?:瞳|眼|眸)?|深红(?:色)?(?:猫)?(?:眼|瞳|眸)|红瞳|红眸|绯瞳|赤瞳/.test(text)) eyeColor = 'red';
    else if (/冷灰(?:眼|瞳|眸)|灰眸|冷眸|银眸/.test(text)) eyeColor = 'gray';
    else if (/黑眸|黑瞳|棕瞳/.test(text)) eyeColor = 'dark';

    // 4. 发型识别
    let hairStyle = gender === 'female'
      ? (['long_wave', 'bob', 'ponytail', 'twin_tails'][(h >>> 8) % 4])
      : (['short_messy', 'short_swept'][(h >>> 8) % 2]);
    if (/双马尾/.test(text)) hairStyle = 'twin_tails';
    else if (/波波头|齐耳/.test(text)) hairStyle = 'bob';
    else if (/马尾/.test(text)) hairStyle = 'ponytail';
    else if (/长发|及腰|垂至腰|垂过|低髻/.test(text)) hairStyle = 'long_wave';
    else if (/短发/.test(text)) hairStyle = gender === 'female' ? 'bob' : 'short_swept';

    // 5. 服装与主色识别
    let outfit = gender === 'female' ? 'mage' : 'adventurer';
    if (/修女|圣堂|教会/.test(text)) outfit = 'cleric';
    else if (/骑士|银甲|轻甲|校官|军官|军服|军团|铁甲|卫兵|战酋|重装/.test(text)) outfit = 'armor';
    else if (/法师|法袍|魔导|导师|学徒|礼服|礼裙|短裙|云纱|长袍|紫袍|议会|祭司|魔王|创世/.test(text)) outfit = 'mage';
    else if (/旅人|冒险|风衣|围裙|商旅|商贩|掌柜|老板|锻造|麻布|猎/.test(text)) outfit = 'adventurer';

    const outfitKeys = Object.keys(PIX_OUTFIT_RAMPS);
    let outfitColor = outfitKeys[(h >>> 12) % outfitKeys.length];
    if (/黑紫|紫袍|紫色(?:星纹)?法袍|深紫|蓝紫/.test(outfitText)) outfitColor = 'purple';
    else if (/深灰|白银|银白|银甲|铁甲|铁护/.test(outfitText)) outfitColor = 'steel';
    else if (/白底|修女袍|纯白鎏金|云纱|轻纱|珍珠/.test(outfitText)) outfitColor = 'cream';
    else if (/黑金|黑灰|深色|黑袍/.test(outfitText)) outfitColor = 'black';
    else if (/深蓝|蓝袍|海蓝|藏灰|灰蓝/.test(outfitText)) outfitColor = 'navy';
    else if (/浅绿米白|叶纹|绿袍|绿衣|巡林/.test(outfitText)) outfitColor = 'green';
    else if (/红披风|红衣|深红马甲|暗红/.test(outfitText)) outfitColor = 'red';
    else if (/皮围裙|工匠围裙|商旅|麻布|棕|酒馆/.test(outfitText)) outfitColor = 'brown';

    let trimColor = 'leather';
    if (/金边|金纹|鎏金|暗金|黑金|礼服|圣堂|修女|议会|魔导|法袍|导师袍/.test(text) || outfit === 'cleric' || outfit === 'mage') trimColor = 'gold';
    else if (/银白|白银|银甲|骑士|秘银/.test(text) || outfit === 'armor') trimColor = 'silver';
    else if (/红披风|暗红滚边/.test(text)) trimColor = 'crimson';

    // 6. 种族与配件识别
    const acc = {
      elf: /精灵|尖耳/.test(text),
      beastEars: /猫耳|狐耳|狼耳|兽人|亚人/.test(text),
      horns: /魔王|魔族|双角|尖刺王冠/.test(text),
      witchHat: /尖顶帽|尖顶法帽|法帽|紫帽|巫师帽|法师帽/.test(text),
      veil: /修女|头纱/.test(text),
      beard: /胡子|短须|大胡子/.test(text),
      glasses: /眼镜/.test(text),
      ribbon: gender === 'female' && !/修女|军官|校官|魔王|骑士/.test(text) && ((h >>> 16) % 3 === 0 || /少女|礼裙|缎带/.test(text)),
    };

    const bgByOutfit = {
      purple: ['#2b203d', '#130e1e'],
      navy:   ['#1c2a40', '#0e1522'],
      green:  ['#1d3125', '#0e1a13'],
      red:    ['#391d22', '#180c0f'],
      steel:  ['#242b3a', '#10141e'],
      cream:  ['#312a21', '#17130e'],
      brown:  ['#312218', '#160f0a'],
      black:  ['#242430', '#101018'],
      teal:   ['#18303b', '#0b171d'],
    };

    return {
      gender,
      hairColor,
      eyeColor,
      hairStyle,
      outfit,
      outfitColor,
      trimColor,
      accentColor: outfitColor === 'red' ? 'gold' : 'crimson',
      acc,
      bgGrad: bgByOutfit[outfitColor] || ['#282320', '#13100e'],
    };
  }

  const PIX_SVG_CACHE = new Map();

  function escapeSvgText(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function extractInitialGlyph(rawName) {
    const clean = String(rawName || '')
      .trim()
      .replace(/^[·•\s「」『』【】《》()（）\[\]“”"']+/, '');
    if (!clean) return '？';
    return Array.from(clean)[0];
  }

  function renderPixelAvatarSvg(rawName, hintObj, opts) {
    const o = isPlainObj(opts) ? opts : {};
    const displayW = Number(o.displayW || o.size) || 70;
    const displayH = Number(o.displayH || o.size) || displayW;

    const baseName = resolveBaseName(rawName);
    const glyph = extractInitialGlyph(baseName || rawName);
    const cacheKey = `${baseName}|${glyph}|${displayW}|${displayH}`;
    if (PIX_SVG_CACHE.has(cacheKey)) return PIX_SVG_CACHE.get(cacheKey);

    const hashId = hashNameStr(glyph).toString(36);
    const gid = `aurpx_${hashId}`;
    const fid = `aurpx_s${hashId}`;
    const safeGlyph = escapeSvgText(glyph);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" class="aur-pixel-svg aur-initial-svg" style="image-rendering:auto;shape-rendering:geometricPrecision;" viewBox="0 0 100 100" width="${displayW}" height="${displayH}" preserveAspectRatio="xMidYMid meet"><defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#f8fbff"/><stop offset="48%" stop-color="#d5dde9"/><stop offset="100%" stop-color="#919db2"/></linearGradient><filter id="${fid}" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="2" stdDeviation="2.2" flood-color="#000000" flood-opacity="0.72"/></filter></defs><text x="50" y="50" text-anchor="middle" dominant-baseline="central" fill="url(#${gid})" filter="url(#${fid})" font-family="'Noto Serif SC','Songti SC','STSong','Microsoft YaHei',serif" font-size="60" font-weight="700">${safeGlyph}</text></svg>`;
    if (PIX_SVG_CACHE.size > 200) PIX_SVG_CACHE.clear();
    PIX_SVG_CACHE.set(cacheKey, svg);
    return svg;
  }

  function isSafeImageUrl(url) {
    if (typeof url !== 'string') return false;
    const s = url.trim();
    if (!s) return false;
    return /^(?:https?:\/\/|data:image\/|\.{0,2}\/)/i.test(s);
  }

  function lookupCanonUrl(urlMap, clean, baseName) {
    if (!isPlainObj(urlMap)) return '';
    const direct = (isSafeImageUrl(urlMap[clean]) && urlMap[clean].trim())
      || (isSafeImageUrl(urlMap[baseName]) && urlMap[baseName].trim())
      || '';
    if (direct) return direct;
    for (const candidate of [clean, baseName]) {
      if (!candidate || !/[·・]/.test(candidate)) continue;
      const parts = candidate.split(/[·・]/).map((s) => s.trim()).filter(Boolean);
      if (!parts.length) continue;
      const tail = parts[parts.length - 1];
      const head = parts[0];
      if (tail && isSafeImageUrl(urlMap[tail])) return urlMap[tail].trim();
      if (head && isSafeImageUrl(urlMap[head])) return urlMap[head].trim();
    }
    return '';
  }

  function resolveAvatar(rawName, opts) {
    const o = isPlainObj(opts) ? opts : {};
    const statData = o.statData || o.state;
    const { baseName, hintObj, stateUrl } = resolveHintAndStateUrl(rawName, o.hintObj, statData);
    const clean = String(rawName || '').trim();
    const explicitStateUrl = typeof o.stateUrl === 'string' ? o.stateUrl.trim() : '';

    const presetUrl = (isSafeImageUrl(explicitStateUrl) && explicitStateUrl)
      || (isSafeImageUrl(stateUrl) && stateUrl)
      || lookupCanonUrl(CHAR_PORTRAIT_URLS, clean, baseName)
      || '';

    if (presetUrl) {
      return { mode: 'portrait', url: presetUrl, isPreset: true, isCustom: false, baseName, hintObj };
    }

    const customMap = loadCustomAvatars();
    const rawCustom = (typeof customMap[clean] === 'string' && customMap[clean].trim())
      || (typeof customMap[baseName] === 'string' && customMap[baseName].trim())
      || '';
    if (isSafeImageUrl(rawCustom)) {
      return { mode: 'custom', url: rawCustom, isPreset: false, isCustom: true, baseName, hintObj };
    }

    return { mode: 'pixel', url: '', isPreset: false, isCustom: false, baseName, hintObj };
  }

  function resolvePortrait(rawName, opts) {
    const o = isPlainObj(opts) ? opts : {};
    const statData = o.statData || o.state;
    const { baseName, hintObj, stateUrl } = resolveHintAndStateUrl(rawName, o.hintObj, statData);
    const clean = String(rawName || '').trim();
    const explicitStateUrl = typeof o.stateUrl === 'string' ? o.stateUrl.trim() : '';

    const portraitUrl = (isSafeImageUrl(explicitStateUrl) && explicitStateUrl)
      || (isSafeImageUrl(stateUrl) && stateUrl)
      || lookupCanonUrl(CHAR_ILLUSTRATION_URLS, clean, baseName)
      || '';

    if (portraitUrl) {
      return { mode: 'portrait', url: portraitUrl, isPreset: true, isCustom: false, baseName, hintObj };
    }
    return resolveAvatar(rawName, o);
  }

  function resolveBackPortrait(rawName) {
    const clean = String(rawName || '').trim();
    if (!clean) return '';
    const baseName = resolveBaseName(clean);
    return lookupCanonUrl(CHAR_BACK_ILLUSTRATION_URLS, clean, baseName);
  }

  function renderPortraitInto(container, rawName, opts) {
    if (!container) return null;
    const o = isPlainObj(opts) ? opts : {};
    const doc = container.ownerDocument || document;
    const info = resolvePortrait(rawName, o);
    const svgOpts = {
      gridH: o.gridH || 32,
      displayW: o.displayW || o.size || 96,
      displayH: o.displayH || o.size || 96,
      preserveAspectRatio: o.preserveAspectRatio || 'xMidYMid slice',
    };

    container.textContent = '';
    if (info.url) {
      const img = doc.createElement('img');
      img.decoding = 'sync';
      img.src = info.url;
      img.alt = o.alt || `${rawName || info.baseName}立绘`;
      img.style.width = '100%';
      img.style.height = '100%';
      img.style.objectFit = 'cover';
      img.style.objectPosition = 'center top';
      img.style.display = 'block';
      img.addEventListener('error', () => {
        container.innerHTML = renderPixelAvatarSvg(info.baseName, info.hintObj, svgOpts);
      });
      container.appendChild(img);
    } else {
      container.innerHTML = renderPixelAvatarSvg(info.baseName, info.hintObj, svgOpts);
    }
    return info;
  }

  function renderAvatarInto(container, rawName, opts) {
    if (!container) return null;
    const o = isPlainObj(opts) ? opts : {};
    const doc = container.ownerDocument || document;
    const info = resolveAvatar(rawName, o);
    const svgOpts = {
      gridH: o.gridH || 32,
      displayW: o.displayW || o.size || 70,
      displayH: o.displayH || o.size || 70,
      preserveAspectRatio: o.preserveAspectRatio || 'xMidYMid slice',
    };

    container.textContent = '';
    if (info.url) {
      const img = doc.createElement('img');
      img.decoding = 'sync';
      img.src = info.url;
      img.alt = o.alt || `${rawName || info.baseName}头像`;
      img.style.width = '100%';
      img.style.height = '100%';
      img.style.objectFit = 'cover';
      img.style.objectPosition = 'center top';
      img.style.display = 'block';
      img.addEventListener('error', () => {
        container.innerHTML = renderPixelAvatarSvg(info.baseName, info.hintObj, svgOpts);
      });
      container.appendChild(img);
    } else {
      container.innerHTML = renderPixelAvatarSvg(info.baseName, info.hintObj, svgOpts);
    }
    return info;
  }

  const engine = {
    CUSTOM_AVATAR_STORAGE_KEY,
    AVATAR_SYNC_EVENT,
    CHAR_PORTRAIT_URLS,
    CHAR_ILLUSTRATION_URLS,
    CHAR_BACK_ILLUSTRATION_URLS,
    KNOWN_ROLE_HINTS,
    PIX_HAIR_RAMPS,
    PIX_EYE_RAMPS,
    PIX_OUTFIT_RAMPS,
    PIX_TRIM_RAMPS,
    getHostWindow,
    hashNameStr,
    normalizeSpeakerName,
    resolveBaseName,
    resolveHintAndStateUrl,
    parseAppearanceProfile,
    renderPixelAvatarSvg,
    loadCustomAvatars,
    saveCustomAvatars,
    setCustomAvatar,
    clearCustomAvatars,
    subscribeAvatarUpdates,
    resolveAvatar,
    renderAvatarInto,
    resolvePortrait,
    resolveBackPortrait,
    renderPortraitInto,
  };

  globalThis.AurelianAvatarEngine = engine;
  if (typeof window !== 'undefined' && window) {
    window.AurelianAvatarEngine = engine;
  }
})();

/**
 * 奥瑞利安大陆 · 世界地图校准坐标与风貌真相源
 *
 * 坐标系：基于 2560x1440（16:9，4856x2732 4K+ 拼合原图等比压制）的百分比坐标（x: 0~100, y: 0~100）。
 * 所有坐标均对照 cards/aurelian/assets/ui/world-map.webp 实图地形逐一校准。
 * 严守防剧透红线：东南远海雾区默认不暴露彼岸诅咒之地真相，仅保留海员雾海传闻。
 */
(() => {
  'use strict';

  const REGIONS = [
    {
      id: 'WB-05',
      name: '奥斯兰王国',
      shortName: '奥斯兰',
      direction: '中西部麦浪平原',
      faction: '奥斯兰王室 / 银盾骑士团',
      climate: '四季分明 · 地脉平稳',
      x: 35.8,
      y: 55.6,
      zoom: 2.05,
      accent: '#d8b464',
      icon: 'royal-castle',
      summary: '位于大陆中西部连片麦浪平原与丘陵带，地脉温和平稳，农耕兴盛，正面扼守西北失魔裂谷南下的陆路豁口。',
      traits: ['麦浪沃土', '银盾防线', '纯魔农耕'],
      aliases: ['奥斯兰', '奥斯兰平原'],
    },
    {
      id: 'WB-06',
      name: '布兰德帝国',
      shortName: '布兰德',
      direction: '中北部寒林高地',
      faction: '布兰德帝国军政体系',
      climate: '长冬苦寒 · 硬矿丰富',
      x: 45.2,
      y: 29.8,
      zoom: 2.1,
      accent: '#98a9b8',
      icon: 'iron-citadel',
      summary: '坐落北境高地与针叶冻土边缘，紧邻失魔裂谷东侧与霜冠冰原南缘。农产贫瘠而军工强盛，城镇普遍实行魔晶配给与军团合击体制。',
      traits: ['军团合击', '魔晶配给', '寒林高地'],
      aliases: ['布兰德', '布兰德高地', '北境高地'],
    },
    {
      id: 'WB-07',
      name: '维斯塔法域',
      shortName: '维斯塔',
      direction: '中东部镜湖丘陵',
      faction: '七塔议会 / 星穹总院',
      climate: '温和清朗 · 魔泉充沛',
      x: 56.5,
      y: 54.4,
      zoom: 2.2,
      accent: '#6cc4e8',
      icon: 'arcane-tower',
      summary: '环绕大陆中部偏东的澄澈大湖与缓丘展开，地脉丰沛清澈，是全大陆魔法理论、高阶法阵工艺与学院试验风气最盛之地。',
      traits: ['七塔学阀', '镜湖魔泉', '法阵工艺'],
      aliases: ['维斯塔', '维斯塔大湖', '镜湖'],
    },
    {
      id: 'WB-08',
      name: '洛伦圣城',
      shortName: '洛伦圣城',
      direction: '中交界白石高地',
      faction: '诸神教会（独立中立圣城邦）',
      climate: '清朗温和 · 光属性地脉',
      x: 50.8,
      y: 64.2,
      zoom: 2.35,
      accent: '#f4e3b8',
      icon: 'cathedral',
      summary: '坐落在奥斯兰、维斯塔与梅尔维交界的白石台地上，全城以洁白石材筑就，是诸神教会总部与低级神明最常降世示谕的圣地。',
      traits: ['中立圣邦', '光脉祈灯', '朝圣枢纽'],
      aliases: ['洛伦', '洛伦白石高地', '圣城'],
    },
    {
      id: 'WB-09',
      name: '梅尔维自由同盟',
      shortName: '梅尔维 / 晶海',
      direction: '中南河谷至西南荒漠',
      faction: '自治城邦 / 商会 / 冒险者总公会',
      climate: '北温南酷热 · 烈阳晶矿',
      x: 37.2,
      y: 77.2,
      zoom: 1.95,
      accent: '#e8a954',
      icon: 'oasis-palace',
      summary: '北起中南肥沃河谷商道、西南延伸至流金晶海荒漠，不设君主而以强制灵识契约共治。绿洲靠折光结界聚水，沙海深处蕴藏烈阳魔晶矿。',
      traits: ['契约共治', '流金晶海', '冒险总公会'],
      aliases: ['梅尔维', '流金晶海', '流金晶海荒漠', '晶海荒漠'],
    },
    {
      id: 'WB-10',
      name: '霜冠冰原',
      shortName: '霜冠冰原',
      direction: '极北永冬冰原',
      faction: '极北兽人部族联盟',
      climate: '极寒永冬 · 恒光极幕',
      x: 52.2,
      y: 13.4,
      zoom: 2.0,
      accent: '#a9e2f5',
      icon: 'ice-dome',
      summary: '铺展在大陆极北寒带，常年覆雪结冰，高空悬垂冰光魔力凝成的恒光极幕。兽人部族依火脉温泉与背风冰谷筑冰晶穹屋过冬。',
      traits: ['恒光极幕', '火脉温泉', '兽人部族'],
      aliases: ['极北冰原', '冰原'],
    },
    {
      id: 'WB-11',
      name: '炉心山脊',
      shortName: '炉心山脊',
      direction: '西部火山脊脉',
      faction: '炉心矮人铸炉氏族',
      climate: '表寒腹炽 · 火土活地脉',
      x: 18.2,
      y: 54.6,
      zoom: 2.15,
      accent: '#e07a47',
      icon: 'dwarf-forge',
      summary: '纵贯大陆西部的险峻火山山脉，山表风雪严寒，山腹贯通炽热火土双地脉。矮人沿溶洞筑起层叠地下熔炉城邦，精于兵器与阵核锻造。',
      traits: ['地下熔炉', '火土双脉', '魔轨货运'],
      aliases: ['炉心', '矮人山脉'],
    },
    {
      id: 'WB-12',
      name: '苍穹古林',
      shortName: '苍穹古林',
      direction: '东部万米巨树林海',
      faction: '精灵长老议会 / 林栖亚人',
      climate: '湿热多雾 · 生命魔力最浓',
      x: 78.8,
      y: 45.2,
      zoom: 2.0,
      accent: '#76c47e',
      icon: 'world-tree',
      summary: '覆满大陆东部温热带山地与雾谷，生命属性魔力全大陆居首。万米星冠巨树高耸在林海中央，夜间林谷飘浮柔和蓝绿荧光魔孢。',
      traits: ['万米巨树', '生命魔脉', '荧光魔孢'],
      aliases: ['古林', '精灵森林'],
    },
    {
      id: 'WB-13',
      name: '汐歌海湾',
      shortName: '汐歌海湾',
      direction: '东南暖海群岛',
      faction: '海邦同盟 / 海裔氏族',
      climate: '暖海季风 · 周期魔力潮汐',
      x: 74.5,
      y: 78.6,
      zoom: 2.1,
      accent: '#59c7c2',
      icon: 'floating-port',
      summary: '分布于大陆东南暖海群岛与风暴海峡间，受海底地脉牵引形成周期性魔力潮汐。浮岛母港随潮升降，外缘深海蕴藏高品深海魔珠。',
      traits: ['魔力潮汐', '随潮浮港', '深海魔珠'],
      aliases: ['汐歌群岛', '东南群岛'],
    },
    {
      id: 'WB-14',
      name: '失魔裂谷',
      shortName: '失魔裂谷',
      direction: '西北绝境边疆',
      faction: '魔族势力 / 黑曜王庭',
      climate: '魔砂肆虐 · 游走枯魔死域',
      x: 21.8,
      y: 26.8,
      zoom: 2.05,
      accent: '#c0717a',
      icon: 'dark-citadel',
      summary: '横亘西北尽头的断裂灰暗峡谷，地脉扭曲破碎，无规律游走着抽空环境魔力的枯魔死域，是全大陆最凶险的绝境边疆。',
      traits: ['枯魔死域', '魔族王庭', '极危边疆'],
      aliases: ['裂谷', '魔族领地'],
    },
  ];

  // 全部 37 处 LOC- 地标（对照 world-map.webp 实图地形逐一校准）
  const LOCATIONS = [
    // WB-05 奥斯兰王国 (4)
    {
      id: 'LOC-05a',
      regionId: 'WB-05',
      name: '白狮王城',
      kind: 'capital',
      x: 34.2,
      y: 52.6,
      tags: ['王都', '银盾总署', '商路枢纽'],
      summary: '坐落在奥斯兰腹地平原中央的河路交汇处，外围筑有刻满守护铭纹的白石城墙。王宫与银盾骑士团总署居于城心高台，夜间全城以光晶柱照亮。',
      neighbors: ['LOC-05c', 'LOC-05d', 'LOC-11b', 'LOC-08a', 'LOC-09a'],
    },
    {
      id: 'LOC-05b',
      regionId: 'WB-05',
      name: '断矛要塞',
      kind: 'fortress',
      x: 29.8,
      y: 40.2,
      tags: ['北境关隘', '聚能炮阵', '战备戒严'],
      summary: '扼守奥斯兰西北边境山口与失魔裂谷南下主豁口，城垛密布重型聚能炮阵与警戒结界，由驭能与炼构法师昼夜轮值守备。',
      neighbors: ['LOC-05c', 'LOC-14a'],
    },
    {
      id: 'LOC-05c',
      regionId: 'WB-05',
      name: '灰麦镇',
      kind: 'trade',
      x: 31.4,
      y: 46.5,
      tags: ['官道驿镇', '银灰魔麦', '民风朴实'],
      summary: '位于白狮王城通往西北边境官道中段，四周铺设低阶丰饶法阵的平坦麦田抽穗时泛着淡银灰光，是旅人与北行商队常用的落脚驿镇。',
      neighbors: ['LOC-05a', 'LOC-05b', 'LOC-05d'],
    },
    {
      id: 'LOC-05d',
      regionId: 'WB-05',
      name: '旧盾公墓原',
      kind: 'wild',
      x: 37.8,
      y: 46.2,
      tags: ['古战场坡', '骑士陵原', '朔月银辉'],
      summary: '绵延于白狮王城东北丘陵荒坡，埋葬历代抗魔阵亡的体魔骑士。残破附魔兵刃与体魔气息沉淀土石，阴雨朔月之夜常浮现微弱银白荧光。',
      neighbors: ['LOC-05a', 'LOC-05c', 'LOC-07c'],
    },

    // WB-06 布兰德帝国 (4)
    {
      id: 'LOC-06a',
      regionId: 'WB-06',
      name: '铁棘帝都',
      kind: 'capital',
      x: 45.6,
      y: 31.8,
      tags: ['帝都', '阶梯要塞', '储能尖塔'],
      summary: '沿中北部山地咽喉修筑的黑灰巨石阶梯都城，立着多座军用储能晶石充能尖塔，街区规划方正严整，巡逻军团纪律森严。',
      neighbors: ['LOC-06b', 'LOC-06c', 'LOC-06d', 'LOC-07d'],
    },
    {
      id: 'LOC-06b',
      regionId: 'WB-06',
      name: '霜牙关',
      kind: 'fortress',
      x: 49.5,
      y: 21.8,
      tags: ['极北雄关', '冻石双墙', '合击基座'],
      summary: '楔在布兰德极北山口、紧贴霜冠冰原南缘的双层冻石雄关。关墙终年覆雪，高塔燃有火脉晶炉驱寒，沿墙密布军团合击法阵导流基座。',
      neighbors: ['LOC-06a', 'LOC-10d', 'LOC-10a'],
    },
    {
      id: 'LOC-06c',
      regionId: 'WB-06',
      name: '熔钢堡',
      kind: 'forge',
      x: 39.2,
      y: 32.8,
      tags: ['军工重镇', '合击演训', '炼构工坊'],
      summary: '坐落于铁棘帝都西侧冷风高原，汇聚帝国最大规模的标准化炼构工坊与合击法阵演训场，终日回荡操练号令与铭纹批量刻录轰鸣。',
      neighbors: ['LOC-06a', 'LOC-06d'],
    },
    {
      id: 'LOC-06d',
      regionId: 'WB-06',
      name: '灰桦配给镇',
      kind: 'trade',
      x: 42.4,
      y: 24.4,
      tags: ['林谷边镇', '配给钟塔', '伐木转运'],
      summary: '深藏北境针叶与白桦林交错的山谷中，以伐木和魔晶转运为生。镇口立有魔晶配给钟塔，居民按月凭魔纹牌定额领取取暖晶石。',
      neighbors: ['LOC-06a', 'LOC-06c', 'LOC-10d'],
    },

    // WB-07 维斯塔法域 (4)
    {
      id: 'LOC-07a',
      regionId: 'WB-07',
      name: '镜湖悬塔都',
      kind: 'capital',
      x: 56.4,
      y: 47.7,
      tags: ['法域首府', '七塔悬空', '魔泉喷涌'],
      summary: '维斯塔法域首都。大湖中央充沛魔泉将七座学派白石高塔托离湖面，塔间由防风浮力石桥相连，入夜光晶灯影倒映如星沉镜湖。',
      neighbors: ['LOC-07b', 'LOC-07c', 'LOC-07d'],
    },
    {
      id: 'LOC-07b',
      regionId: 'WB-07',
      name: '星穹总院',
      kind: 'arcane',
      x: 61.9,
      y: 47.4,
      tags: ['最高学府', '炼金温室', '露天演法场'],
      summary: '坐落镜湖东岸缓坡，是全大陆声誉最高的综合魔法学院。古典尖顶礼堂、环形炼金温室与演法场错落其间，兼收王公贵胄与寒门天才。',
      neighbors: ['LOC-07a', 'LOC-12c', 'LOC-08d'],
    },
    {
      id: 'LOC-07c',
      regionId: 'WB-07',
      name: '碎砖巷',
      kind: 'trade',
      x: 50.4,
      y: 48.6,
      tags: ['湖岸下城', '魔导杂货', '实验市井'],
      summary: '沿镜湖西岸货运码头铺开的自由魔导杂货街区。早年炼金坊多次炸毁路面、居民索性以碎魔石重铺巷道，窄巷上空悬满廉价光晶灯串。',
      neighbors: ['LOC-07a', 'LOC-05d', 'LOC-08a'],
    },
    {
      id: 'LOC-07d',
      regionId: 'WB-07',
      name: '静水观测所',
      kind: 'arcane',
      x: 55.6,
      y: 39.2,
      tags: ['灵识禁岛', '铜环石塔', '雾岸结界'],
      summary: '孤悬镜湖北侧常年雾气弥漫的石岛，由灵识系元老直管。岛心立有嵌满铜质共鸣环的无窗圆石塔，湖岸常驻警戒结界隔绝闲杂渡船。',
      neighbors: ['LOC-07a', 'LOC-06a'],
    },

    // WB-08 洛伦圣城 (4)
    {
      id: 'LOC-08a',
      regionId: 'WB-08',
      name: '白羽大圣堂',
      kind: 'holy',
      x: 48.2,
      y: 62.6,
      tags: ['教会中枢', '白晶羽穹', '神谕圣所'],
      summary: '建在洛伦最高白石坡顶，穹顶以半透明白晶拼成展翼羽纹，白日折射天光、入夜借光脉泛柔辉，是低级神明最常降谕之处。',
      neighbors: ['LOC-08b', 'LOC-05a', 'LOC-07c'],
    },
    {
      id: 'LOC-08b',
      regionId: 'WB-08',
      name: '神谕广场',
      kind: 'holy',
      x: 51.8,
      y: 65.5,
      tags: ['朝圣广场', '祈光喷泉', '使节云集'],
      summary: '铺设在白羽大圣堂正下方阶梯前的开阔白石广场，环立诸神徽记喷泉与祈光柱，每日汇集各国朝圣者、使节车队与流浪治愈师。',
      neighbors: ['LOC-08a', 'LOC-08c', 'LOC-08d'],
    },
    {
      id: 'LOC-08c',
      regionId: 'WB-08',
      name: '慈光济世院',
      kind: 'holy',
      x: 53.8,
      y: 71.2,
      tags: ['生机疗愈', '魔药温室', '教会直辖'],
      summary: '坐落圣城南区，是全大陆规模最大的生机疗愈中心。院内光晶回廊与大型魔药温室相连，汇集大批精于调理生命魔源的高阶生机法师。',
      neighbors: ['LOC-08b', 'LOC-09d', 'LOC-13a'],
    },
    {
      id: 'LOC-08d',
      regionId: 'WB-08',
      name: '晨钟修道院',
      kind: 'holy',
      x: 57.6,
      y: 65.4,
      tags: ['静修山谷', '聚光魔钟', '草药果园'],
      summary: '隐于洛伦东侧草木葱郁的山谷中，藤蔓爬满旧白石墙与草药圃，远离大圣堂繁文缛节，每日仅于拂晓敲响一声清越聚光魔钟。',
      neighbors: ['LOC-08b', 'LOC-07b', 'LOC-13a'],
    },

    // WB-09 梅尔维自由同盟 · 流金晶海 (4)
    {
      id: 'LOC-09a',
      regionId: 'WB-09',
      name: '百铃自由城',
      kind: 'capital',
      x: 35.8,
      y: 62.8,
      tags: ['河谷商都', '传讯铜铃', '冒险总公会'],
      summary: '扼守梅尔维北部肥沃河谷水陆枢纽，街口高塔悬满刻有风魔与灵识传讯纹的青铜铃，整点报时与紧急通告随风传遍全城。',
      neighbors: ['LOC-05a', 'LOC-09d', 'LOC-08a'],
    },
    {
      id: 'LOC-09b',
      regionId: 'WB-09',
      name: '金沙蜃楼城',
      kind: 'capital',
      x: 41.8,
      y: 84.2,
      tags: ['晶海绿洲', '折光结界', '商队中转'],
      summary: '坐落流金晶海中央天然绿洲，全城上空撑起巨大虹彩折光遮阳结界，远望如沙海热浪上的蜃楼，内有深层聚水阵维系清凉不夜城。',
      neighbors: ['LOC-09d', 'LOC-09c'],
    },
    {
      id: 'LOC-09c',
      regionId: 'WB-09',
      name: '赤井矿区',
      kind: 'forge',
      x: 30.2,
      y: 82.2,
      tags: ['烈阳晶矿', '赤岩峡谷', '高危采晶'],
      summary: '深藏流金晶海赤红岩谷带，围绕成排直探地脉的烈阳魔晶采晶高塔长成大型荒漠矿镇。风沙夹带浓郁火魔力与晶尘，回报丰厚而风险极高。',
      neighbors: ['LOC-09b'],
    },
    {
      id: 'LOC-09d',
      regionId: 'WB-09',
      name: '骰子桥镇',
      kind: 'trade',
      x: 40.6,
      y: 68.4,
      tags: ['契约石桥', '灵识公证', '沙路门户'],
      summary: '跨建在河谷商道入漠必经石桥两岸，桥头立着六面骰子形灵识公证碑。商旅纠纷与彩头只要当碑立契，即可依约在桥面决断履约。',
      neighbors: ['LOC-09a', 'LOC-09b', 'LOC-08c'],
    },

    // WB-10 霜冠冰原 (4)
    {
      id: 'LOC-10a',
      regionId: 'WB-10',
      name: '热泉穹顶城',
      kind: 'capital',
      x: 53.8,
      y: 14.8,
      tags: ['冰原主城', '火脉温泉', '冰砖穹顶'],
      summary: '建于霜冠冰原最大火脉温泉群上，是兽人部族冬日议事与物资集散核心。透明厚冰砖配聚温法阵连成穹顶，抬头即见高空恒光极幕。',
      neighbors: ['LOC-10b', 'LOC-10c', 'LOC-10d', 'LOC-06b'],
    },
    {
      id: 'LOC-10b',
      regionId: 'WB-10',
      name: '极光冰湖',
      kind: 'wild',
      x: 45.2,
      y: 9.8,
      tags: ['冰光奇观', '极光冰晶', '永冻镜湖'],
      summary: '位于冰原北腹、恒光极幕垂落最低处的永冻镜面巨湖。极光爆发之夜，冰光魔力垂落湖面，在冰缝与湖底析出高纯天然极光冰晶。',
      neighbors: ['LOC-10a'],
    },
    {
      id: 'LOC-10c',
      regionId: 'WB-10',
      name: '风吼战坪',
      kind: 'fortress',
      x: 61.5,
      y: 16.5,
      tags: ['部族圣场', '体魔试炼', '风啸雪谷'],
      summary: '冰原东侧被冰崖半围的宽阔雪谷，北风穿崖如群兽咆哮。这里是兽人各部族排定联盟席次、裁决恩怨与举行成年体魔试炼的圣场。',
      neighbors: ['LOC-10a'],
    },
    {
      id: 'LOC-10d',
      regionId: 'WB-10',
      name: '白毛皮集市',
      kind: 'trade',
      x: 42.2,
      y: 18.2,
      tags: ['北境边贸', '毛皮帐城', '灰市交换'],
      summary: '设在冰原南缘、紧邻霜牙关的避风雪坡。风雪稍歇时数百顶白毛皮帐篷连片支起，成为兽人氏族与南方商队最活跃的灰色边贸市场。',
      neighbors: ['LOC-10a', 'LOC-06b', 'LOC-06d'],
    },

    // WB-11 炉心山脊 (3)
    {
      id: 'LOC-11a',
      regionId: 'WB-11',
      name: '地心悬日熔炉',
      kind: 'capital',
      x: 17.6,
      y: 54.0,
      tags: ['矮人王都', '悬空光火晶', '百座铸坊'],
      summary: '凿空主火山腹与火土活地脉建成的矮人地下王都。穹顶悬垂巨型光火魔晶散发明亮暖金光辉，照彻沿崖壁层叠排开的百座锻造工坊。',
      neighbors: ['LOC-11b', 'LOC-11c'],
    },
    {
      id: 'LOC-11b',
      regionId: 'WB-11',
      name: '千级魔轨栈道',
      kind: 'trade',
      x: 23.4,
      y: 52.4,
      tags: ['悬崖商道', '浮石升降', '货运咽喉'],
      summary: '盘绕炉心山脊东侧绝壁的对外交通命脉，依托嵌壁浮石升降法阵与牵引石轨运转，满载兵器、矿石与矮人麦酒的石台在云雾崖间起落。',
      neighbors: ['LOC-11a', 'LOC-05a'],
    },
    {
      id: 'LOC-11c',
      regionId: 'WB-11',
      name: '黑锤试验坑',
      kind: 'forge',
      x: 20.6,
      y: 63.4,
      tags: ['高压地裂', '防爆试场', '超规阵核'],
      summary: '深埋地下王都最底层火山高压裂谷中，四周砌有数丈吸魔黑岩防爆壁，专供铸炉氏族测试超规格城防阵核、攻城械与不稳定新铭纹。',
      neighbors: ['LOC-11a'],
    },

    // WB-12 苍穹古林 (4)
    {
      id: 'LOC-12a',
      regionId: 'WB-12',
      name: '星冠巨树城',
      kind: 'capital',
      x: 78.2,
      y: 44.5,
      tags: ['精灵王城', '万米活树', '枝室藤桥'],
      summary: '依附苍穹古林中央万米活体巨树生长而成的精灵王城。树干流淌液态生命魔力，层叠木质庭院、垂花露台与柔光藤桥如星冠悬于林海。',
      neighbors: ['LOC-12b', 'LOC-12c', 'LOC-12d'],
    },
    {
      id: 'LOC-12b',
      regionId: 'WB-12',
      name: '荧光浮孢谷',
      kind: 'wild',
      x: 75.8,
      y: 56.4,
      tags: ['雾林光海', '稀世灵药', '魔源修补'],
      summary: '深藏古林南腹雾谷，生命魔力极为稠密。入夜巨蕈与灵植释放漫天蓝绿荧光魔孢，将幽谷化作温柔光海，孕育多种可补魔源的稀世药材。',
      neighbors: ['LOC-12a', 'LOC-13a'],
    },
    {
      id: 'LOC-12c',
      regionId: 'WB-12',
      name: '外客树桥镇',
      kind: 'trade',
      x: 68.8,
      y: 48.2,
      tags: ['边贸树桥', '巡林哨卡', '外族窗口'],
      summary: '架在古林西缘界河巨榕枝干与藤桥之上，是精灵林域唯一准许外族商队常态通行的边贸口岸；无长老特许令者止步于树桥东端哨卡。',
      neighbors: ['LOC-12a', 'LOC-07b'],
    },
    {
      id: 'LOC-12d',
      regionId: 'WB-12',
      name: '枯根禁林',
      kind: 'wild',
      x: 82.6,
      y: 29.5,
      tags: ['生机衰败', '灰裂枯木', '异常禁带'],
      summary: '位于古林东北边缘的异常衰败林带，古木干裂发灰、荧光魔孢绝迹，盘结气根冰凉干涩，生机魔力正缓慢而顽固地流失。',
      neighbors: ['LOC-12a'],
    },

    // WB-13 汐歌海湾 (3)
    {
      id: 'LOC-13a',
      regionId: 'WB-13',
      name: '潮汐浮港',
      kind: 'capital',
      x: 73.2,
      y: 77.6,
      tags: ['海邦母港', '锁链浮礁', '远洋帆船'],
      summary: '坐落汐歌海湾核心群岛间，数十块嵌有浮力稳流法阵的巨型浮礁以锁链相连，随魔力潮汐平稳升降，是海邦同盟最大的远洋母港。',
      neighbors: ['LOC-13b', 'LOC-13c', 'LOC-08c', 'LOC-08d', 'LOC-12b'],
    },
    {
      id: 'LOC-13b',
      regionId: 'WB-13',
      name: '沉渊明珠海沟',
      kind: 'wild',
      x: 66.2,
      y: 85.4,
      tags: ['水雷地裂', '深海魔珠', '海裔圣域'],
      summary: '横亘海湾外缘深海的水雷双脉大裂谷，漆黑岩壁闪烁幽蓝电弧与冷冽珠光，盛产高品深海魔珠，也是海裔水下大氏族世代守护的外屏。',
      neighbors: ['LOC-13a'],
    },
    {
      id: 'LOC-13c',
      regionId: 'WB-13',
      name: '雾帆酒馆岛',
      kind: 'trade',
      x: 83.2,
      y: 80.5,
      tags: ['航线尽头', '倒扣船壳酒馆', '破雾灯塔'],
      summary: '孤悬东南航线最外端，再往东南即是罗盘频频失灵的浓雾远海。岛上木屋环绕一座退役魔导帆船船壳改建的酒馆，灯塔昼夜燃着橙光晶火。',
      neighbors: ['LOC-13a'],
    },

    // WB-14 失魔裂谷 (3)
    {
      id: 'LOC-14a',
      regionId: 'WB-14',
      name: '灰烬前哨',
      kind: 'trade',
      x: 28.4,
      y: 34.4,
      tags: ['三不管前沿', '探魔风标', '黑市营地'],
      summary: '坐落裂谷东南外缘碎石坡、人族防线之外的法外营地，聚集亡命冒险者、战地探子与黑市商贩，外围插满预警枯魔死域漂移的探魔风标。',
      neighbors: ['LOC-05b', 'LOC-14b'],
    },
    {
      id: 'LOC-14b',
      regionId: 'WB-14',
      name: '碎晶荒原',
      kind: 'wild',
      x: 23.6,
      y: 28.8,
      tags: ['魔砂风暴', '变异晶脉', '古战残骸'],
      summary: '横亘裂谷中段的紫黑魔砂荒原，干裂地表裸露畸变断裂晶脉，埋藏历代远征军与魔族留下的残旗、碎甲及高阶变异魔晶。',
      neighbors: ['LOC-14a', 'LOC-14c'],
    },
    {
      id: 'LOC-14c',
      regionId: 'WB-14',
      name: '黑曜王庭',
      kind: 'capital',
      x: 16.4,
      y: 22.8,
      tags: ['魔族中枢', '死脉之眼', '暗紫魔云'],
      summary: '耸立在裂谷最深处死脉之眼上的黑曜魔岩尖塔群，高空常年笼罩沉重暗紫魔云，剧烈魔压与枯魔环境令寻常法师连外围数十里都难以逼近。',
      neighbors: ['LOC-14b'],
    },
  ];

  // 东南远海防剧透浓雾区（绝不提及彼岸伊甸残墟真相）
  const FOG_ZONE = {
    id: 'FOG-SE',
    name: '东南迷雾航道',
    subtitle: '罗盘失灵 · 浓雾封锁',
    x: 91.2,
    y: 88.2,
    cx: 1480,
    cy: 792,
    summary: '越过雾帆酒馆岛向东南远海驶去，海面终年被浓稠灰雾封锁。寻常商船靠近后罗盘魔纹纷纷失灵，往往在毫无察觉间被暗流与迷雾引回外海。',
    rumor: '水手酒馆里流传着“穿过东南浓雾便会坠入有去无回的不祥彼岸”的旧闻，但迄今无人能带回确凿海图。',
    traits: ['航图空白', '魔纹失灵', '传闻禁海'],
  };

  // 矢量商路与海航线（基于 1600x900 坐标系，二次贝塞尔控制点自然贴合实图河谷与海湾）
  const ROUTES = [
    // 西部至王城至中交界主商道
    { from: 'LOC-11a', to: 'LOC-11b', type: 'land', ctrl: [20.5, 53.0] },
    { from: 'LOC-11b', to: 'LOC-05a', type: 'land', ctrl: [28.8, 52.0] },
    { from: 'LOC-05a', to: 'LOC-05c', type: 'land', ctrl: [32.6, 49.4] },
    { from: 'LOC-05c', to: 'LOC-05b', type: 'land', ctrl: [30.2, 43.4] },
    { from: 'LOC-05b', to: 'LOC-14a', type: 'hazard', ctrl: [29.2, 37.2] },
    { from: 'LOC-14a', to: 'LOC-14b', type: 'hazard', ctrl: [26.0, 31.6] },
    { from: 'LOC-14b', to: 'LOC-14c', type: 'hazard', ctrl: [19.8, 25.8] },
    // 中部平原至镜湖、圣城、古林
    { from: 'LOC-05a', to: 'LOC-07c', type: 'land', ctrl: [43.2, 51.4] },
    { from: 'LOC-07c', to: 'LOC-07a', type: 'sea', ctrl: [53.4, 48.0] },
    { from: 'LOC-07a', to: 'LOC-07b', type: 'sea', ctrl: [59.2, 47.4] },
    { from: 'LOC-07b', to: 'LOC-12c', type: 'land', ctrl: [65.4, 46.8] },
    { from: 'LOC-12c', to: 'LOC-12a', type: 'land', ctrl: [73.4, 46.2] },
    { from: 'LOC-05a', to: 'LOC-08a', type: 'land', ctrl: [41.8, 58.2] },
    { from: 'LOC-08a', to: 'LOC-08b', type: 'land', ctrl: [50.0, 64.0] },
    { from: 'LOC-08b', to: 'LOC-08d', type: 'land', ctrl: [54.8, 65.8] },
    { from: 'LOC-08d', to: 'LOC-07b', type: 'land', ctrl: [61.2, 56.6] },
    // 南行商路至河谷与流金晶海
    { from: 'LOC-05a', to: 'LOC-09a', type: 'land', ctrl: [34.6, 57.8] },
    { from: 'LOC-09a', to: 'LOC-09d', type: 'land', ctrl: [38.2, 65.8] },
    { from: 'LOC-09d', to: 'LOC-08c', type: 'land', ctrl: [47.2, 70.4] },
    { from: 'LOC-09d', to: 'LOC-09b', type: 'land', ctrl: [42.6, 76.4] },
    { from: 'LOC-09b', to: 'LOC-09c', type: 'land', ctrl: [36.0, 83.6] },
    // 北行商道至布兰德帝国与霜冠冰原
    { from: 'LOC-07d', to: 'LOC-06a', type: 'land', ctrl: [50.4, 35.6] },
    { from: 'LOC-06a', to: 'LOC-06c', type: 'land', ctrl: [42.4, 32.0] },
    { from: 'LOC-06a', to: 'LOC-06b', type: 'land', ctrl: [48.2, 26.8] },
    { from: 'LOC-06b', to: 'LOC-10d', type: 'land', ctrl: [45.6, 19.6] },
    { from: 'LOC-06b', to: 'LOC-10a', type: 'land', ctrl: [52.2, 18.0] },
    // 东南海港与海航线
    { from: 'LOC-08c', to: 'LOC-13a', type: 'land', ctrl: [63.5, 73.6] },
    { from: 'LOC-13a', to: 'LOC-13b', type: 'sea', ctrl: [69.4, 81.8] },
    { from: 'LOC-13a', to: 'LOC-13c', type: 'sea', ctrl: [78.4, 79.4] },
    { from: 'LOC-13c', to: 'FOG-SE', type: 'fog', ctrl: [87.4, 84.4] },
  ];

  // 37 处 LOC- 专属手绘建筑图章映射（对应 assets/ui/map-icons/icon-<key>.webp）
  const ICON_BASE = '../../assets/ui/map-icons/';
  const LOC_ICON_MAP = {
    'LOC-05a': 'royal-castle',
    'LOC-05b': 'iron-citadel',
    'LOC-05c': 'trade-town',
    'LOC-05d': 'mystic-landmark',
    'LOC-06a': 'iron-citadel',
    'LOC-06b': 'iron-citadel',
    'LOC-06c': 'dwarf-forge',
    'LOC-06d': 'ice-dome',
    'LOC-07a': 'arcane-tower',
    'LOC-07b': 'arcane-tower',
    'LOC-07c': 'trade-town',
    'LOC-07d': 'arcane-tower',
    'LOC-08a': 'cathedral',
    'LOC-08b': 'cathedral',
    'LOC-08c': 'cathedral',
    'LOC-08d': 'cathedral',
    'LOC-09a': 'trade-town',
    'LOC-09b': 'oasis-palace',
    'LOC-09c': 'dwarf-forge',
    'LOC-09d': 'trade-town',
    'LOC-10a': 'ice-dome',
    'LOC-10b': 'mystic-landmark',
    'LOC-10c': 'ice-dome',
    'LOC-10d': 'trade-town',
    'LOC-11a': 'dwarf-forge',
    'LOC-11b': 'dwarf-forge',
    'LOC-11c': 'dwarf-forge',
    'LOC-12a': 'world-tree',
    'LOC-12b': 'mystic-landmark',
    'LOC-12c': 'trade-town',
    'LOC-12d': 'mystic-landmark',
    'LOC-13a': 'floating-port',
    'LOC-13b': 'mystic-landmark',
    'LOC-13c': 'floating-port',
    'LOC-14a': 'dark-citadel',
    'LOC-14b': 'mystic-landmark',
    'LOC-14c': 'dark-citadel',
  };

  for (const loc of LOCATIONS) {
    loc.icon = LOC_ICON_MAP[loc.id] || 'trade-town';
  }

  const CREST_BASE = '../../assets/ui/map-crests/';
  const REGION_CREST_MAP = {
    'WB-05': 'crest-oslan',
    'WB-06': 'crest-brand',
    'WB-07': 'crest-vesta',
    'WB-08': 'crest-loren',
    'WB-09': 'crest-melvia',
    'WB-10': 'crest-frostcrown',
    'WB-11': 'crest-hearthspine',
    'WB-12': 'crest-skywood',
    'WB-13': 'crest-tidesong',
    'WB-14': 'crest-manarift',
    EDEN: 'crest-eden',
    AURELIAN: 'crest-aurelian',
  };
  for (const reg of REGIONS) {
    reg.crest = REGION_CREST_MAP[reg.id] || 'crest-aurelian';
  }

  function resolveOrbAsset(relPath) {
    if (typeof window !== 'undefined' && typeof window.__aurelianResolveOrbAsset === 'function') {
      return window.__aurelianResolveOrbAsset(relPath);
    }
    return relPath;
  }

  function getIconUrl(iconKey) {
    return resolveOrbAsset(`${ICON_BASE}icon-${iconKey || 'trade-town'}.webp`);
  }

  function getCrestUrl(regionIdOrKey) {
    const key = REGION_CREST_MAP[regionIdOrKey] || regionIdOrKey || 'crest-aurelian';
    const file = key.startsWith('crest-') ? key : `crest-${key}`;
    return resolveOrbAsset(`${CREST_BASE}${file}.webp`);
  }

  const regionById = new Map(REGIONS.map((r) => [r.id, r]));
  const locationById = new Map(LOCATIONS.map((l) => [l.id, l]));

  /**
   * 将 MVU 自由文本地点字符串（如 "灰麦镇"、"维斯塔法域·星穹总院"、"流金晶海"）
   * 确定性地解析到 37 处 LOC- 或 10 大区坐标。
   */
  // ===== 图 2：伊甸残墟（血与黑暗诅咒之地 · 严格防剧透，仅前置阶段>=4或图鉴全开解锁）=====
  const EDEN_LOCATIONS = [
    {
      id: 'LOC-17a',
      regionId: 'WB-17d',
      realm: 'eden',
      name: '雾潮碎船滩',
      kind: 'harbor',
      icon: 'floating-port',
      x: 24.5,
      y: 74.0,
      tags: ['登岸滩涂', '沉船残骸', '暗红礁石'],
      summary: '伊甸残墟西南海岸唯一登岸滩涂，黑沙滩上搁浅着历代沉船龙骨与暗红礁石，半埋黑沙的旧白石小径由此伸向枯血古林。',
      neighbors: ['LOC-17b'],
    },
    {
      id: 'LOC-17b',
      regionId: 'WB-17d',
      realm: 'eden',
      name: '枯血古林',
      kind: 'wild',
      icon: 'world-tree',
      x: 28.5,
      y: 55.5,
      tags: ['焦黑枯木', '血色荆棘', '高危遭遇'],
      summary: '曾经的伊甸林海堕化而成的漆黑枯林，枝干缠满渗血荆棘，游荡着受诅咒浸染的狂暴兽影。',
      neighbors: ['LOC-17a', 'LOC-17c', 'LOC-17d', 'LOC-17e'],
    },
    {
      id: 'LOC-17c',
      regionId: 'WB-17d',
      realm: 'eden',
      name: '血址祭坛',
      kind: 'sacred',
      icon: 'mystic-landmark',
      x: 27.0,
      y: 26.5,
      tags: ['西北岩台', '残破巨石阵', '干涸血痕'],
      summary: '西北高耸岩台上的残破巨石祭坛，中央石台烙印着万载不干的暗红印记，踏入其间会生出难以言喻的沉重既视感。',
      neighbors: ['LOC-17b', 'LOC-17d'],
    },
    {
      id: 'LOC-17d',
      regionId: 'WB-17d',
      realm: 'eden',
      name: '辞别之里',
      kind: 'sacred',
      icon: 'mystic-landmark',
      x: 49.5,
      y: 40.5,
      tags: ['白石古道', '苍白微光', '喘息锚点'],
      summary: '横贯孤陆中部山脊的苍白断石古道，散发着微弱冷白微光隔绝血雾，是整座诅咒之地唯一可短暂休整并留有太古铭刻的旧迹。',
      neighbors: ['LOC-17b', 'LOC-17c', 'LOC-17e', 'LOC-17g'],
    },
    {
      id: 'LOC-17e',
      regionId: 'WB-17d',
      realm: 'eden',
      name: '猩红泪湖',
      kind: 'hazard',
      icon: 'dark-citadel',
      x: 53.0,
      y: 60.5,
      tags: ['暗红血湖', '古旧断桥', '必经天堑'],
      summary: '四道暗红血河交汇凝成的死寂血湖，湖畔横跨裂纹遍布的古旧黑石桥，是通往东岸裂隙与禁树台的必经天堑。',
      neighbors: ['LOC-17b', 'LOC-17d', 'LOC-17f'],
    },
    {
      id: 'LOC-17f',
      regionId: 'WB-17d',
      realm: 'eden',
      name: '黑蛇蜕窟',
      kind: 'hazard',
      icon: 'dark-citadel',
      x: 71.0,
      y: 62.5,
      tags: ['东侧裂隙', '漆黑巨鳞', '低语之源'],
      summary: '撕裂在东侧陡峭黑岩断崖间的幽暗裂隙，崖壁悬挂层层漆黑巨鳞蜕皮，为异化黑蛇潜伏及跨海投递低语之所。',
      neighbors: ['LOC-17e', 'LOC-17g'],
    },
    {
      id: 'LOC-17g',
      regionId: 'WB-17d',
      realm: 'eden',
      name: '枯萎禁树台',
      kind: 'hazard',
      icon: 'world-tree',
      x: 71.5,
      y: 23.5,
      tags: ['东北最高峰', '血根枯树', '终极核心'],
      summary: '高耸于东北最高峰巅的漆黑枯萎巨树圣坛，粗壮如血管的暗红根须扎遍孤陆，疯狂失忆的夏娃便潜伏在巨树深处。',
      neighbors: ['LOC-17d', 'LOC-17f'],
    },
  ];

  const EDEN_ROUTES = [
    { from: 'LOC-17a', to: 'LOC-17b', type: 'hazard', ctrl: [31.0, 64.0] },
    { from: 'LOC-17b', to: 'LOC-17c', type: 'hazard', ctrl: [34.5, 42.0] },
    { from: 'LOC-17b', to: 'LOC-17d', type: 'land', ctrl: [40.0, 49.5] },
    { from: 'LOC-17b', to: 'LOC-17e', type: 'hazard', ctrl: [42.0, 56.5] },
    { from: 'LOC-17d', to: 'LOC-17g', type: 'land', ctrl: [60.0, 31.0] },
    { from: 'LOC-17e', to: 'LOC-17f', type: 'hazard', ctrl: [62.0, 58.0] },
    { from: 'LOC-17f', to: 'LOC-17g', type: 'hazard', ctrl: [75.0, 43.0] },
  ];

  const edenLocationById = new Map(EDEN_LOCATIONS.map((l) => [l.id, l]));

  function isEdenMapUnlocked(statData, revealAll) {
    if (revealAll) return true;
    const world = statData && typeof statData === 'object' ? statData.世界 : null;
    if (!world || typeof world !== 'object') return false;
    const region = String(world.当前大区 || '').trim();
    const loc = String(world.当前地点 || '').trim();
    const stage = Number(world.神谕 && world.神谕.伊甸前置阶段);
    if (Number.isFinite(stage) && stage >= 4) return true;
    if (region === '伊甸残墟' || loc.includes('伊甸残墟')) return true;
    return EDEN_LOCATIONS.some((l) => loc && (loc === l.name || loc.includes(l.name)));
  }

  const EDEN_MAP = {
    id: 'eden',
    TITLE: '伊甸残墟 · 彼岸海图',
    IMAGE_SRC: resolveOrbAsset('../../assets/ui/eden-map.webp'),
    LOCATIONS: EDEN_LOCATIONS,
    ROUTES: EDEN_ROUTES,
    locationById: edenLocationById,
    isUnlocked: isEdenMapUnlocked,
  };

  function resolvePlace(placeText, regionHint) {
    const text = String(placeText || '').trim();
    const hint = String(regionHint || '').trim();

    // 0. 优先匹配图 2 伊甸残墟 7 处地标
    const sortedEdenLocs = [...EDEN_LOCATIONS].sort((a, b) => b.name.length - a.name.length);
    for (const loc of sortedEdenLocs) {
      if (text && (text === loc.name || text.includes(loc.name))) {
        return { type: 'loc', realm: 'eden', id: loc.id, regionId: loc.regionId, name: loc.name, x: loc.x, y: loc.y };
      }
    }
    if (hint === '伊甸残墟' || text.includes('伊甸残墟')) {
      const entry = EDEN_LOCATIONS[0];
      return { type: 'loc', realm: 'eden', id: entry.id, regionId: entry.regionId, name: text || '伊甸残墟', x: entry.x, y: entry.y };
    }

    if (hint === '东南迷雾航道' || text.includes('东南迷雾航道') || hint === '远海旅途' || text.includes('未知雾海')) {
      return {
        type: 'fog',
        realm: 'aurelian',
        id: FOG_ZONE.id,
        regionId: null,
        name: text || hint || FOG_ZONE.name,
        x: FOG_ZONE.x,
        y: FOG_ZONE.y,
      };
    }

    // 1. 优先匹配 37 处精确 LOC- 名称（按名称长度降序避免短词误抢）
    const sortedLocs = [...LOCATIONS].sort((a, b) => b.name.length - a.name.length);
    for (const loc of sortedLocs) {
      if (text && (text === loc.name || text.includes(loc.name))) {
        return { type: 'loc', id: loc.id, regionId: loc.regionId, name: loc.name, x: loc.x, y: loc.y };
      }
    }

    // 2. 次优匹配 10 大区名称或别名
    for (const reg of REGIONS) {
      const candidates = [reg.name, ...(reg.aliases || [])];
      if (text && candidates.some((c) => text.includes(c))) {
        return { type: 'region', id: reg.id, regionId: reg.id, name: reg.name, x: reg.x, y: reg.y };
      }
    }

    // 3. 兜底匹配 regionHint
    if (hint) {
      for (const reg of REGIONS) {
        const candidates = [reg.name, ...(reg.aliases || [])];
        if (candidates.some((c) => hint.includes(c))) {
          return { type: 'region', id: reg.id, regionId: reg.id, name: reg.name, x: reg.x, y: reg.y };
        }
      }
    }

    return null;
  }

  function getPointCoords(id) {
    if (id === FOG_ZONE.id) return { x: FOG_ZONE.x, y: FOG_ZONE.y };
    const edenLoc = edenLocationById.get(id);
    if (edenLoc) return { x: edenLoc.x, y: edenLoc.y };
    const loc = locationById.get(id);
    if (loc) return { x: loc.x, y: loc.y };
    const reg = regionById.get(id);
    if (reg) return { x: reg.x, y: reg.y };
    return null;
  }

  // 3 套对齐 zod_schema.js 真实结构的离线预览样例态（零虚构字段）
  const PREVIEW_STATES = {
    rich: {
      label: '丰富游玩态（5人·2产业）',
      世界: {
        日期: '星历 742 年 4 月 12 日',
        时段: '黄昏',
        天气: '晴朗微风',
        当前大区: '奥斯兰王国',
        当前地点: '灰麦镇',
        近期动向: [
          '【世界事件·断矛要塞】北境守军近旬截获两股自失魔裂谷外逸的游荡魔潮，北行商路盘查收紧。',
          '【人物动向·白狮王城】奥斯兰国王莱因哈特·白狮召见银盾骑士团高层，秘密商议秋末北线增防。',
          '【世界事件·星穹总院】秋季新生魔源测验放榜，碎砖巷一带魔导耗材价格小幅上扬。',
          '【人物动向·镜湖悬塔都】七塔首席薇奥拉·星枢结束闭关，传闻正为西北裂谷异象调阅古星图。',
          '【世界事件·潮汐浮港】大魔潮商汛将至，来自梅尔维自由同盟的晶石商队陆续抵港。',
        ],
        地区变化计数: 3,
        待触发世界变化: false,
        世界动态变化: [
          '【世界变局·星历 742 年春】西北失魔裂谷外缘魔压异常波动，奥斯兰与布兰德罕见开启边境情报告知渠道，北境魔晶采购价全线上涨两成。',
        ],
      },
      玩家: {
        基础档案: { 姓名: '艾伦', 性别: '男', 种族: '人类', 身份头衔: 'Lv.20 驭能旅人', 声望: 145 },
        外观: { 外貌简述: '深褐短发年轻旅人，琥珀眼眸', 当前穿着: '深棕镶金边风尘旅袍' },
      },
      角色: {
        阿黛拉: {
          在场: true,
          现场立场: '同行',
          身份势力: '奥斯兰王国 · 银盾骑士团王城巡防骑士',
          战力简档: { 等级: 26, 等级上限: 55, 分支属性: '体魔 · 风 / 光', 代表能力: ['风刃突刺'] },
          当前状态: '陪你在灰麦镇酒馆落脚，顺道打探北路军情',
          所在地点: '灰麦镇',
          关系定位: '挚友',
          好感度: 76,
          近况暗线: '手头压着一份关于断矛要塞补给延迟的密信',
        },
        赛琳: {
          在场: false,
          现场立场: '离场',
          身份势力: '维斯塔法域 · 星穹总院法阵实践课导师',
          战力简档: { 等级: 56, 等级上限: 68, 分支属性: '驭能 · 炼构 · 风 / 雷', 代表能力: ['镜面缚阵'] },
          当前状态: '正在星穹总院主持高阶铭纹复审',
          所在地点: '星穹总院',
          关系定位: '导师',
          好感度: 62,
          近况暗线: '留意到静水观测所近日频繁调动灵识共鸣环',
        },
        可洛可: {
          在场: false,
          现场立场: '离场',
          身份势力: '维斯塔法域 · 星穹总院高阶学徒',
          战力简档: { 等级: 34, 等级上限: 78, 分支属性: '星魔法 · 炼构', 代表能力: ['微缩星轨'] },
          当前状态: '在碎砖巷旧货摊淘二手稳流魔晶',
          所在地点: '碎砖巷',
          关系定位: '同门',
          好感度: 54,
          近况暗线: '想攒钱换一根稀有星纹短杖',
        },
        蕾丝娜: {
          在场: false,
          现场立场: '离场',
          身份势力: '洛伦圣城 · 白羽大圣堂修女',
          战力简档: { 等级: 22, 等级上限: 58, 分支属性: '生机 · 光', 代表能力: ['白羽愈光'] },
          当前状态: '于慈光济世院协助照护北境转送伤员',
          所在地点: '慈光济世院',
          关系定位: '旧识',
          好感度: 58,
          近况暗线: '在整理一批来自晨钟修道院的古药方',
        },
        佩妮: {
          在场: false,
          现场立场: '离场',
          身份势力: '梅尔维自由同盟 · 魔导杂货店店主',
          战力简档: { 等级: 24, 等级上限: 36, 分支属性: '炼构 · 灵识 · 土 / 风', 代表能力: ['快修阵钳'] },
          当前状态: '在百铃自由城清点新到的炉心矮人货箱',
          所在地点: '百铃自由城',
          关系定位: '盟友',
          好感度: 68,
          近况暗线: '正筹备一条经骰子桥镇通往金沙蜃楼城的晶砂快运线',
        },
      },
      经营: {
        灰麦星灯旅驿: {
          行业类型: '商旅酒馆与魔晶驿站',
          规模层级: 2,
          规模进度: 64,
          所在地: '灰麦镇',
          定位简述: '承接王城至断矛要塞官道商队补给与住宿',
          财务: {
            账面资金: { 魔晶: 18, 金币: 42, 银币: 6, 铜币: 50 },
            结算周期: '旬',
            下次结算日: '星历 742 年 4 月 20 日',
            周期净收益: { 魔晶: 3, 金币: 9, 银币: 4, 铜币: 0 },
            收支状态: '盈余',
          },
          进行中项目: [{ 项目名: '扩建地窖聚温魔纹酒柜', 进度: 72, 备注: '待补两枚火晶' }],
          隐患或机会: ['北路巡防加严，军需驿单可趁机承接'],
        },
        碎砖巷魔导修缮铺: {
          行业类型: '炼构器物维修与寄售',
          规模层级: 1,
          规模进度: 38,
          所在地: '碎砖巷',
          定位简述: '专修学徒试验炸裂的低阶法杖与光晶灯具',
          财务: {
            账面资金: { 魔晶: 6, 金币: 15, 银币: 2, 铜币: 0 },
            结算周期: '旬',
            下次结算日: '星历 742 年 4 月 20 日',
            周期净收益: { 魔晶: 0, 金币: 2, 银币: 8, 铜币: 0 },
            收支状态: '持平',
          },
          进行中项目: [{ 项目名: '与星穹总院器材室签固定返修契', 进度: 45, 备注: '待赛琳牵线' }],
          隐患或机会: ['巷内新开两家低价仿造铺，需稳住口碑'],
        },
      },
    },

    crowded: {
      label: '长局压力态（9人·3产业）',
      世界: {
        日期: '星历 743 年 11 月 6 日',
        时段: '夜晚',
        天气: '微雨薄雾',
        当前大区: '维斯塔法域',
        当前地点: '镜湖悬塔都',
        近期动向: [
          '【世界事件·霜牙关】布兰德帝国与寒地商帮因寒冬燃晶配额起争执，北境边贸暂缓。',
          '【人物动向·炉心山脊】矮人炉心王索林·赤砧亲赴深炉监造破魔重弩，传言将高价售予北境诸国。',
          '【世界事件·苍穹古林】东北枯根禁林范围略有外扩，精灵长老议会正悬赏高阶生机药师。',
          '【人物动向·洛伦圣城】诸神教会大教宗奥古斯都·圣辉颁下巡礼令，圣殿骑士团已向西境开拔。',
          '【世界事件·黑曜王庭】外围魔压持续异动，灰烬前哨探魔风标连续三日鸣警。',
        ],
        地区变化计数: 5,
        待触发世界变化: true,
        世界动态变化: [
          '【世界变局·星历 743 年秋】七塔议会联合诸神教会发布《裂谷戒备令》，全大陆高阶冒险者与符文匠师享受跨国驿道免税通行。',
          '【世界变局·星历 743 年初夏】东南大魔潮引发汐歌海湾罕见异象，浮港商船带回多枚刻有古纪元纹路的失落星石，拍卖行竞价空前火热。',
        ],
      },
      玩家: {
        基础档案: { 姓名: '艾伦', 性别: '男', 种族: '人类', 身份头衔: 'Lv.50 星纹大法师', 声望: 680 },
        外观: { 外貌简述: '深褐短发青年法师，琥珀眼眸', 当前穿着: '深蓝鎏金星纹法袍' },
      },
      角色: {
        阿黛拉: {
          在场: true,
          现场立场: '同行',
          身份势力: '奥斯兰王国 · 银盾骑士团副团长',
          战力简档: { 等级: 38, 等级上限: 55, 分支属性: '体魔 · 风 / 光', 代表能力: ['风刃突刺'] },
          当前状态: '随你出使镜湖悬塔都，防备七塔议会夜谈生变',
          所在地点: '镜湖悬塔都',
          关系定位: '恋人',
          好感度: 92,
          近况暗线: '暗中核查旧盾公墓原近月魔力回涌迹象',
        },
        赛琳: {
          在场: true,
          现场立场: '友方',
          身份势力: '维斯塔法域 · 星穹总院首席导师',
          战力简档: { 等级: 56, 等级上限: 68, 分支属性: '驭能 · 炼构 · 风 / 雷', 代表能力: ['七曜镜牢'] },
          当前状态: '正在悬塔议事厅外候你商议古林枯根协查令',
          所在地点: '镜湖悬塔都',
          关系定位: '挚友',
          好感度: 84,
          近况暗线: '手握静水观测所的最新灵识共振记录',
        },
        可洛可: {
          在场: true,
          现场立场: '友方',
          身份势力: '维斯塔法域 · 星穹总院助教',
          战力简档: { 等级: 40, 等级上限: 78, 分支属性: '星魔法 · 炼构', 代表能力: ['星光弹幕'] },
          当前状态: '帮你们整理悬塔文献卷宗',
          所在地点: '镜湖悬塔都',
          关系定位: '师妹',
          好感度: 78,
          近况暗线: '悄悄打听碎砖巷最近流出的无名晶核',
        },
        克劳迪娅: {
          在场: false,
          现场立场: '离场',
          身份势力: '布兰德帝国 · 北境防务上校',
          战力简档: { 等级: 58, 等级上限: 76, 分支属性: '体魔 · 冰', 代表能力: ['霜棘枪阵'] },
          当前状态: '坐镇霜牙关督办冬防合击演训',
          所在地点: '霜牙关',
          关系定位: '宿敌',
          好感度: 42,
          近况暗线: '警惕极北兽人部族借寒潮南压',
        },
        米蕾雅: {
          在场: false,
          现场立场: '离场',
          身份势力: '苍穹古林 · 药圃精灵药师',
          战力简档: { 等级: 46, 等级上限: 66, 分支属性: '生机 · 木', 代表能力: ['浮孢清愈'] },
          当前状态: '在荧光浮孢谷采集对抗枯根病的灵孢样本',
          所在地点: '荧光浮孢谷',
          关系定位: '盟友',
          好感度: 71,
          近况暗线: '准备请外客树桥镇代为转递求援信',
        },
        巴林: {
          在场: false,
          现场立场: '离场',
          身份势力: '炉心山脊 · 矮人锻造大师',
          战力简档: { 等级: 70, 等级上限: 80, 分支属性: '炼构 · 火土', 代表能力: ['悬日锻锤'] },
          当前状态: '于地心悬日熔炉赶制一批防魔砂护甲',
          所在地点: '地心悬日熔炉',
          关系定位: '匠友',
          好感度: 69,
          近况暗线: '黑锤试验坑昨日试炸震裂了两段魔轨',
        },
        蕾丝娜: {
          在场: false,
          现场立场: '离场',
          身份势力: '洛伦圣城 · 白羽大圣堂高阶修女',
          战力简档: { 等级: 42, 等级上限: 58, 分支属性: '生机 · 光', 代表能力: ['晨曦祈幕'] },
          当前状态: '在白羽大圣堂主持秋末祈光大典',
          所在地点: '白羽大圣堂',
          关系定位: '挚友',
          好感度: 81,
          近况暗线: '听闻东南雾海近旬再度出现失联渔船',
        },
        佩妮: {
          在场: false,
          现场立场: '离场',
          身份势力: '梅尔维自由同盟 · 晶海商会理事',
          战力简档: { 等级: 30, 等级上限: 36, 分支属性: '炼构 · 风', 代表能力: ['商契护盾'] },
          当前状态: '亲赴金沙蜃楼城洽谈烈阳晶矿长约',
          所在地点: '金沙蜃楼城',
          关系定位: '合伙人',
          好感度: 83,
          近况暗线: '赤井矿区近期地脉震动频繁',
        },
        卡莉丝塔: {
          在场: false,
          现场立场: '敌对',
          身份势力: '失魔裂谷 · 魔族魔王',
          战力简档: { 等级: 108, 等级上限: 135, 分支属性: '渊魔 · 极暗', 代表能力: ['死脉崩域'] },
          当前状态: '深居黑曜王庭冷观各国动向',
          所在地点: '黑曜王庭',
          关系定位: '强敌',
          好感度: 18,
          近况暗线: '命麾下收拢碎晶荒原异变高阶魔源',
        },
      },
      经营: {
        镜湖星纹工坊: {
          行业类型: '高阶法阵定制与魔导研发',
          规模层级: 4,
          规模进度: 55,
          所在地: '镜湖悬塔都',
          定位简述: '面向七塔与各国商团定制稳流阵核与通讯石',
          财务: {
            账面资金: { 魔晶: 96, 金币: 240, 银币: 5, 铜币: 0 },
            结算周期: '月',
            下次结算日: '星历 743 年 12 月 1 日',
            周期净收益: { 魔晶: 18, 金币: 64, 银币: 0, 铜币: 0 },
            收支状态: '盈余',
          },
          进行中项目: [{ 项目名: '研发便携抗枯魔护源徽章', 进度: 62, 备注: '需炉心火晶样品' }],
          隐患或机会: ['七塔学阀有意参股，需防核心铭纹外泄'],
        },
        潮汐远洋商行: {
          行业类型: '海陆魔晶转运与航运',
          规模层级: 3,
          规模进度: 40,
          所在地: '潮汐浮港',
          定位简述: '承接汐歌海湾与百铃自由城间魔珠与晶石海运',
          财务: {
            账面资金: { 魔晶: 44, 金币: 118, 银币: 0, 铜币: 0 },
            结算周期: '月',
            下次结算日: '星历 743 年 12 月 1 日',
            周期净收益: { 魔晶: 4, 金币: 16, 银币: 5, 铜币: 0 },
            收支状态: '吃紧',
          },
          进行中项目: [{ 项目名: '翻新两艘远洋帆船防蚀法阵', 进度: 34, 备注: '雾帆岛风浪偏大' }],
          隐患或机会: ['魔潮雷暴季临近，需额外雇佣护航水系法师'],
        },
        灰麦星灯旅驿: {
          行业类型: '商旅酒馆与魔晶驿站',
          规模层级: 2,
          规模进度: 88,
          所在地: '灰麦镇',
          定位简述: '北路官道老牌补给驿站，委托老店主代管',
          财务: {
            账面资金: { 魔晶: 24, 金币: 58, 银币: 4, 铜币: 0 },
            结算周期: '旬',
            下次结算日: '星历 743 年 11 月 10 日',
            周期净收益: { 魔晶: -1, 金币: -3, 银币: 2, 铜币: 0 },
            收支状态: '亏损',
          },
          进行中项目: [],
          隐患或机会: ['冬季商队骤减，暂转接军驿暖炉维护单'],
        },
      },
    },

    empty: {
      label: '开局初抵态（零产业）',
      世界: {
        日期: '星历 742 年 4 月 1 日',
        时段: '清晨',
        天气: '晴朗',
        当前大区: '奥斯兰王国',
        当前地点: '灰麦镇',
        近期动向: [
          '【世界事件·灰麦镇】春耕将至，田埂间的丰饶法阵刚由过路法师修补完毕。',
          '【人物动向·百铃自由城】冒险者总公会会长凯撒琳·金铃签发春季悬赏令，悬赏清剿北路魔兽。',
        ],
        地区变化计数: 2,
        待触发世界变化: false,
        世界动态变化: [],
      },
      玩家: {
        基础档案: { 姓名: '旅人', 性别: '未定', 种族: '人类', 身份头衔: '初出茅庐的学徒', 声望: 0 },
        外观: { 外貌简述: '寻常年轻旅人模样', 当前穿着: '朴素麻布旅人服' },
      },
      角色: {},
      经营: {},
    },
  };

  globalThis.AurelianWorldMapData = {
    MAP_WIDTH: 1600,
    MAP_HEIGHT: 900,
    IMAGE_SRC: resolveOrbAsset('../../assets/ui/world-map.webp'),
    ICON_BASE,
    CREST_BASE,
    getIconUrl,
    getCrestUrl,
    REGIONS,
    LOCATIONS,
    FOG_ZONE,
    ROUTES,
    EDEN_MAP,
    regionById,
    locationById,
    resolvePlace,
    getPointCoords,
    PREVIEW_STATES,
  };
})();

/**
 * 奥瑞利安大陆 · 异闻录（图鉴）真相源
 *
 * 两卷结构（按作者定稿）：
 * 1. 人物录：14 位原典人物固定席位（CHAR-01~CHAR-09 + 5 位位高权重人物 CHAR-10~CHAR-14）
 *    + 动态读取 stat_data.角色 中其余旅途结识人物；
 *    头像统一经 AurelianAvatarEngine 解析（兼容像素头像 / 自定义头像 / 未来 NovelAI 外部图床链接）。
 * 2. 魔物志：6 种奥瑞利安特有高阶奇异魔物（对应 MISC-08_大陆奇异魔物志.md）；
 *    立绘优先读取 BESTIARY_IMAGE_URLS 外部图床链接，未填或图床加载失败时自动回退本地 assets/ui/bestiary/*.webp。
 */
(() => {
  'use strict';

  // 预留外部图床直链映射（作者上传图床后直接填入对应链接即可全局生效，无需重新转 WebP）
  const BESTIARY_IMAGE_URLS = {
    'aurora-whale': '',
    'spore-stag': '',
    'glass-wyrm': '',
    'abyss-bell': '',
    'cinder-tortoise': '',
    'void-moth': '',
  };

  const LOCAL_BESTIARY_BASE = '../../assets/ui/bestiary/';

  /**
   * sealLevel:
   * - 'public-elite': 大陆家喻户晓的位高权重人物（未结识时可查看公开名号、主活动区与公开风声，隐藏私人关系/暗线与完整立绘）
   * - 'light':        常规特殊人物（未结识时剪影封缄，仅露模糊出没大区与一句酒馆风声）
   * - 'secret':       绝密剧透人物（未结识时显示「？？？」星月火漆重封，仅遭遇收录或开启「图鉴全开」破封）
   */
  const CANON_CHARACTERS = [
    // ===== 位高权重 · 大陆权柄人物（CHAR-10 ~ CHAR-14）=====
    {
      id: 'CHAR-10',
      name: '莱因哈特·白狮',
      matchNames: ['莱因哈特·白狮', '莱因哈特'],
      category: 'elite',
      sealLevel: 'public-elite',
      title: '奥斯兰王国国王 · 银盾大统领',
      faction: '奥斯兰王国 · 白狮王室',
      race: '人类',
      tier: 'Lv.68 / 限界 78',
      branch: '体魔系 · 光 / 土',
      regionId: 'WB-05',
      locId: 'LOC-05a',
      homeLabel: '白狮王城',
      rumor: '传闻这位曾亲守断矛要塞七昼夜的白发雄主，近来正为军饷拮据与贵族克扣前线魔晶而大动肝火。',
      summary: '奥斯兰当代君主，白狮王族家主，统率银盾骑士团正面扼守西北失魔裂谷豁口。威严重义、厌恶空洞阿谀，私下仍记挂着未入谱系的白发血脉。',
      tags: ['Lv.68 体魔', '白狮王室', '北境抗魔'],
      quote: '「奥斯兰不缺会念祝酒词的少爷，缺的是关键时候肯替身后百姓顶住缺口的人。」',
    },
    {
      id: 'CHAR-11',
      name: '薇奥拉·星枢',
      matchNames: ['薇奥拉·星枢', '薇奥拉'],
      category: 'elite',
      sealLevel: 'public-elite',
      title: '七塔议会首席大魔导',
      faction: '维斯塔法域 · 七塔议会',
      race: '人类',
      tier: 'Lv.76 / 限界 88',
      branch: '炼构 / 灵识 · 水 / 光 / 风',
      regionId: 'WB-07',
      locId: 'LOC-07a',
      homeLabel: '镜湖悬塔都',
      rumor: '镜湖悬塔顶层的星象塔主，批经费时苛刻得让老学阀头疼，可一听说罕见魔源样本就能彻夜点灯。',
      summary: '维斯塔七塔议会现任首席，外观三十余岁而实龄逾百。精于大型复合结界与地脉频谱解析，正借静水观测所暗查大陆南北地脉失衡的源头。',
      tags: ['Lv.76 炼构', '七塔首席', '地脉观测'],
      quote: '「把你的观测记录借我瞧瞧，作为交换，悬塔藏书阁第三层的借阅令归你了。」',
    },
    {
      id: 'CHAR-12',
      name: '奥古斯都·圣辉',
      matchNames: ['奥古斯都·圣辉', '奥古斯都'],
      category: 'elite',
      sealLevel: 'public-elite',
      title: '诸神教会大教宗',
      faction: '洛伦圣城 · 诸神教会',
      race: '人类',
      tier: 'Lv.74 / 限界 85',
      branch: '生机 / 驭能 · 光 / 木',
      regionId: 'WB-08',
      locId: 'LOC-08a',
      homeLabel: '白羽大圣堂',
      rumor: '自慈光济世院基层司祭一步步走上白羽圣座的老教宗，每周仍会脱下华袍去病房巡视。',
      summary: '洛伦圣城最高领袖，表面慈祥温和、内里手腕极深。凭祝圣权柄维系圣城超然中立，既广施济世善政，也暗中压制强硬审判派借净化之名越权。',
      tags: ['Lv.74 生机', '白羽教宗', '中立圣邦'],
      quote: '「诸神赐下光脉，是为了照亮迷途者的脚下，不是为了烧毁阴影里发抖的凡人。」',
    },
    {
      id: 'CHAR-13',
      name: '索林·赤砧',
      matchNames: ['索林·赤砧', '索林'],
      category: 'elite',
      sealLevel: 'public-elite',
      title: '炉心山脊矮人炉心王',
      faction: '炉心山脊 · 矮人王国',
      race: '矮人',
      tier: 'Lv.70 / 限界 80',
      branch: '炼构 / 体魔 · 火 / 土',
      regionId: 'WB-11',
      locId: 'LOC-11a',
      homeLabel: '地心悬日熔炉',
      rumor: '嗓门能震落矿洞岩灰的矮人铸炉王，捏着全大陆半数高阶城防阵核与魔导兵器的出口配额。',
      summary: '曾亲手修补悬顶光火巨晶裂纹而获推举的炉心王。性情豪爽暴躁、极度看重匠艺与契约信誉，私下常给销往抗魔前线的城防阵核暗加保底防爆铭纹。',
      tags: ['Lv.70 炼构', '炉心矮人王', '军工命脉'],
      quote: '「要能顶住 Lv.60 魔潮不炸膛的真家伙，按规矩排队付全款！」',
    },
    {
      id: 'CHAR-14',
      name: '凯撒琳·金铃',
      matchNames: ['凯撒琳·金铃', '凯撒琳'],
      category: 'elite',
      sealLevel: 'public-elite',
      title: '大陆冒险者总公会会长',
      faction: '梅尔维自由同盟 · 冒险者总公会',
      race: '人类',
      tier: 'Lv.72 / 限界 84',
      branch: '灵识 / 驭能 · 风 / 光',
      regionId: 'WB-09',
      locId: 'LOC-09a',
      homeLabel: '百铃自由城',
      rumor: '帽檐缀着三枚青铜传讯风铃的商界女枭雄，靠遍布十方的冒险者委托榜掌握着全大陆最快的一手风声。',
      summary: '百铃自由城商盟大执政兼冒险者总公会会长，早年在骰子桥镇连破大商会霸王契一战成名。精于灵识契约与商战情报，绝不容忍雇主隐瞒高阶风险坑害冒险者。',
      tags: ['Lv.72 灵识', '总公会会长', '契约情报网'],
      quote: '「白纸黑字立灵识契，风险全写明在第三条。放心，我从不做一锤子买卖。」',
    },

    // ===== 原典特殊人物（CHAR-01 ~ CHAR-09）=====
    {
      id: 'CHAR-01',
      name: '蕾丝娜',
      matchNames: ['蕾丝娜'],
      category: 'companion',
      sealLevel: 'light',
      title: '白羽大圣堂修女',
      faction: '洛伦圣城 · 诸神教会',
      race: '人类',
      tier: 'Lv.22 / 限界 58',
      branch: '生机系 · 光',
      regionId: 'WB-08',
      locId: 'LOC-08a',
      homeLabel: '白羽大圣堂',
      rumor: '洛伦圣城朝圣客间流传，白羽大圣堂有一位温和柔善的金发修女，常在慈光济世院免费替穷苦旅人疗伤。',
      summary: '出身洛伦圣城白羽大圣堂的年轻修女，心思澄澈温柔、生机疗愈造诣扎实，却也在圣堂庄严表象下悄悄观察着世间冷暖。',
      tags: ['Lv.22 生机', '圣城修女', '温和疗愈'],
      quote: '「不必急着道谢，先坐下来把伤口敷好吧，圣堂的灯火今晚一直亮着。」',
    },
    {
      id: 'CHAR-02',
      name: '阿黛拉',
      matchNames: ['阿黛拉'],
      category: 'companion',
      sealLevel: 'light',
      title: '银盾骑士团王城巡防骑士',
      faction: '奥斯兰王国 · 银盾骑士团',
      race: '人类',
      tier: 'Lv.26 / 限界 55',
      branch: '体魔系 · 风 / 光',
      regionId: 'WB-05',
      locId: 'LOC-05a',
      homeLabel: '白狮王城',
      rumor: '白狮王城街头常能见到一位束着白狮王族纯白高马尾的年轻女骑士，说话嘴硬傲气，背地里却总替落难百姓出头。',
      summary: '凭自身实力考入银盾骑士团的 Lv.26 女骑士，顶着王室私生白发却绝不讨要施舍。对外端着大小姐架子，混熟后其实很软糯护短。',
      tags: ['Lv.26 体魔', '银盾骑士', '嘴硬心软'],
      quote: '「少自作多情了，我出手只是因为这帮家伙挡在王城大道上太碍眼！」',
    },
    {
      id: 'CHAR-03',
      name: '赛琳',
      matchNames: ['赛琳'],
      category: 'companion',
      sealLevel: 'light',
      title: '星穹总院法阵实践课导师',
      faction: '维斯塔法域 · 星穹总院',
      race: '人类',
      tier: 'Lv.56 / 限界 68',
      branch: '驭能 / 炼构 · 风 / 雷',
      regionId: 'WB-07',
      locId: 'LOC-07b',
      homeLabel: '星穹总院',
      rumor: '星穹总院学徒们私下既怕又敬的雾蓝长发女导师，课上扣分毫不含糊，课后却常帮穷学生垫付碎砖巷买材料的钱。',
      summary: '七塔首席薇奥拉曾经的亲传弟子，精于实用高阶法阵与稳流工艺。性格沉静克制而暗藏温柔，替学徒和恩师操碎了心。',
      tags: ['Lv.56 驭能', '总院导师', '精严沉静'],
      quote: '「魔力回路差半寸，炸掉的就不只是试验台，还有你这个月的伙食费。」',
    },
    {
      id: 'CHAR-04',
      name: '可洛可',
      matchNames: ['可洛可'],
      category: 'companion',
      sealLevel: 'light',
      title: '星穹总院高阶学徒',
      faction: '维斯塔法域 · 星穹总院',
      race: '人类',
      tier: 'Lv.34 / 限界 78',
      branch: '星魔法 / 炼构 · 星辰',
      regionId: 'WB-07',
      locId: 'LOC-07c',
      homeLabel: '星穹总院 / 碎砖巷',
      rumor: '碎砖巷旧货摊常能撞见一个戴紫色尖顶法帽的黑发短双马尾少女，总在为实验材料费讨价还价。',
      summary: '十六岁的星穹总院天赋学徒，罕见星魔法天才，兼修炼构与魔导小发明，古灵精怪且精力充沛，是碎砖巷杂货铺的常客。',
      tags: ['Lv.34 星魔法', '总院学徒', '星辰新秀'],
      quote: '「老板再便宜两枚银币嘛！等我下周法阵考核拿了奖学金，一定来光顾你大单！」',
    },
    {
      id: 'CHAR-05',
      name: '克劳迪娅',
      matchNames: ['克劳迪娅'],
      category: 'companion',
      sealLevel: 'light',
      title: '布兰德帝国北境防务校官',
      faction: '布兰德帝国 · 帝国军务署',
      race: '人类',
      tier: 'Lv.58 / 限界 76',
      branch: '驭能 / 炼构 · 冰 / 土',
      regionId: 'WB-06',
      locId: 'LOC-06b',
      homeLabel: '霜牙关',
      rumor: '布兰德北境霜牙关驻守着一位铁面无私的酒红盘发女校官，军纪严苛，从不给黑市掮客留半点情面。',
      summary: '将门出身的 Lv.58 军阵指挥官，精于冰土合击法阵。表面冷硬铁腕，实则极看重部下性命，对帝都高层的贪腐扩张路线深怀倦意。',
      tags: ['Lv.58 军阵', '北境校官', '铁血克制'],
      quote: '「霜牙关的通行令只盖在军务署核准的货单上，不盖在黑市回扣上。」',
    },
    {
      id: 'CHAR-06',
      name: '米蕾雅',
      matchNames: ['米蕾雅'],
      category: 'companion',
      sealLevel: 'light',
      title: '苍穹古林药圃精灵药师',
      faction: '苍穹古林 · 精灵药圃',
      race: '精灵',
      tier: 'Lv.46 / 限界 66',
      branch: '生机 / 灵识 · 木 / 暗',
      regionId: 'WB-12',
      locId: 'LOC-12b',
      homeLabel: '荧光浮孢谷',
      rumor: '外客树桥镇的药商偶有提起，林海深处有位翠发精灵女药师，偶尔会拿稀罕灵孢药膏换外界草药典籍。',
      summary: '常驻荧光浮孢谷照料珍稀魔药的精灵药师，性情温和细腻、善解林木生机，正暗自忧心古林东北端枯根禁林的异常蔓延。',
      tags: ['Lv.46 生机', '精灵药师', '古林灵药'],
      quote: '「进谷前先把火折子熄了吧，荧光魔孢怕呛烟，可它们能替你抚平魔源暗伤。」',
    },
    {
      id: 'CHAR-07',
      name: '佩妮',
      matchNames: ['佩妮'],
      category: 'companion',
      sealLevel: 'light',
      title: '百铃城魔导杂货店店主',
      faction: '梅尔维自由同盟 · 自由商户',
      race: '猫耳亚人',
      tier: 'Lv.24 / 限界 36',
      branch: '炼构 / 灵识 · 土 / 风',
      regionId: 'WB-09',
      locId: 'LOC-09a',
      homeLabel: '百铃自由城',
      rumor: '百铃自由城有家招牌亮堂的猫耳店主开的杂货店，修魔导器手艺一流，但砍价时可得捂紧钱袋。',
      summary: '机敏嘴快、精于修理各类低中阶魔导器的猫耳少女店主。号称「黑心老板娘」，实则讲信用、货真价实，人脉遍及河谷商路。',
      tags: ['Lv.24 炼构', '猫耳店主', '魔导快修'],
      quote: '「看清楚啦，这根法杖的稳流环我可是用矮人铜丝重新缠过的，收你三枚银币绝对公道！」',
    },
    {
      id: 'CHAR-15',
      name: '梅露缇',
      matchNames: ['梅露缇'],
      category: 'companion',
      sealLevel: 'light',
      title: '骰子桥镇临时工',
      faction: '梅尔维自由同盟 · 自由雇工',
      race: '人类',
      tier: 'Lv.18 / 限界 48',
      branch: '体魔 / 灵识 · 风',
      regionId: 'WB-09',
      locId: 'LOC-09d',
      homeLabel: '骰子桥镇 / 百铃自由城',
      rumor: '骰子桥镇和百铃自由城常能见到一个粉白渐变发、头戴白骰子发饰的年轻女孩四处接零工，据说欠着赌场契约债。',
      summary: '二十岁的自由雇工少女，因没看清骰子桥镇的契约附注而欠下债务，常年四处兼职还钱。性格乐观爱抱怨，运气却差得出奇。',
      tags: ['Lv.18 体魔', '倒霉蛋', '乐天打工'],
      quote: '「那个，您需要跑腿或者帮忙看行李吗？价钱好商量，要是肯请我吃顿饭还能再便宜一点！」',
    },
    {
      id: 'CHAR-16',
      name: '亚维斯',
      matchNames: ['亚维斯'],
      category: 'companion',
      sealLevel: 'light',
      title: '帝都文书署见习书记员',
      faction: '布兰德帝国 · 市政文书总署',
      race: '人类',
      tier: 'Lv.20 / 限界 62',
      branch: '灵识 / 炼构 · 风',
      regionId: 'WB-06',
      locId: 'LOC-06a',
      homeLabel: '铁棘帝都 / 灰桦配给镇',
      rumor: '铁棘帝都文书署和灰桦配给镇街头，常能见到一个天蓝短发、表情清冷的少女抱着文件夹慢悠悠走路，听说平时几乎不和人闲聊。',
      summary: '十七岁的布兰德帝国文书署见习档案整理员，天生表情清淡、说话简短，初次照面像个难接近的冰山少女；熟悉之后才发现她只是慢热爱放空、生活里有点迷糊的呆萌性格。',
      tags: ['Lv.20 灵识', '冷脸呆萌', '慢热迷糊'],
      quote: '「……嗯？我没有心情不好。恰恰相反，刚才看你走过来，我还对你微笑了。……咦，完全没看出来吗？」',
    },
    {
      id: 'CHAR-08',
      name: '卡莉丝塔',
      matchNames: ['卡莉丝塔'],
      category: 'secret',
      sealLevel: 'secret',
      title: '失魔裂谷唯一魔王',
      faction: '失魔裂谷 · 黑曜王庭',
      race: '魔族',
      tier: 'Lv.108 / 限界 135',
      branch: '王血异质（驭能 / 体魔） · 暗 / 火',
      regionId: 'WB-14',
      locId: 'LOC-14c',
      homeLabel: '黑曜王庭',
      rumor: '西北死脉深处的禁忌名讳，凡间典籍仅留漆黑火漆封印。',
      summary: '坐镇黑曜王庭的唯一魔族顶点，以自身庞大异质魔源在死脉之眼强行撑起魔族生存穹域。心思深沉、威压沉重，冷酷残暴之下背负着族群延续的绝境。',
      tags: ['Lv.108 破格', '黑曜魔王', '绝密档案'],
      quote: '「你们站在丰沛地脉上谈论慈悲，可曾听过枯魔死域里万籁俱寂的风声？」',
    },
    {
      id: 'CHAR-09',
      name: '莉露米亚',
      matchNames: ['莉露米亚'],
      category: 'secret',
      sealLevel: 'secret',
      title: '天界代管上位神',
      faction: '天界云殿 · 代管上位神',
      race: '高位神明',
      tier: 'Lv.???（天界高位）',
      branch: '天界秩序权柄',
      regionId: 'WB-08',
      locId: 'LOC-08a',
      homeLabel: '天界云殿（不可定位）',
      rumor: '统管天界诸神与大陆秩序的云端谜影，这一页已被星月火漆重重封印。',
      summary: '在原初上帝退隐最高天后受命代管奥瑞利安天界秩序的上位神，表面看似纯白波波头少女模样，平时慵懒窝在云端旁观人间波澜。',
      tags: ['天界代管', '上位神明', '绝密档案'],
      quote: '「既然你已经翻开了这一页，那就别让这片大陆变得太无聊咯。」',
    },
  ];

  // ===== 卷二 · 大陆奇异魔物志（6 种特有高阶奇异魔物，对应 MISC-08）=====
  const BESTIARY = [
    {
      id: 'aurora-whale',
      name: '极幕浮鲸',
      latinTag: '霜冠冰原 · 冰光浮空巨兽',
      kind: '本土高阶奇兽',
      tier: 'Lv.72',
      element: '冰 · 光',
      regionId: 'WB-10',
      locId: 'LOC-10b',
      habitat: '霜冠冰原 · 极光冰湖',
      temperament: '淡漠中立（遭偷猎即暴怒）',
      summary: '通体由半透明冰晶骨骼与银蓝流光薄翼构成的浮空巨兽，仅在恒光极幕低垂冰湖之夜借冰光地脉升空滑翔，腹腔如活体棱镜折射极光。',
      behavior: '平日不主动袭击聚落，甚至偶尔为迷途雪橇映亮归途；但若偷猎者试图用雷火炮网捕捉，它会引动冻结百丈湖面的极光寒潮。',
      counterplay: '严禁在冰湖开阔处与其正面硬拼范围冰光吐息；若不慎惊动，应立刻熄灭高能光源并退入火脉温泉岩洞避风。',
      drops: ['自然脱落的极光棱晶', '高纯冰光魔核（极罕见）'],
      taming: '不可驯化。极北兽人部族视其为恒光极幕的化身，违禁偷猎者会遭全冰原部族联手追杀。',
    },
    {
      id: 'spore-stag',
      name: '浮孢冠鹿',
      latinTag: '苍穹古林 · 生机幻孢灵兽',
      kind: '本土高阶奇兽',
      tier: 'Lv.56',
      element: '木 · 灵识',
      regionId: 'WB-12',
      locId: 'LOC-12b',
      habitat: '苍穹古林 · 荧光浮孢谷',
      temperament: '警觉温和（护林拒敌）',
      summary: '巨角化作盘根活木、枝杈间簇生蓝绿荧光灵蕈的高大林海灵兽，步履所过之处枯枝瞬时萌芽，被精灵长老视作林海生机枯荣的活体征兆。',
      behavior: '白昼隐没于雾林深谷，入夜受惊时会剧烈抖动鹿角，释放漫天能令闯入者沉入过往美梦的致幻荧光魔孢，借机悄然遁走。',
      counterplay: '靠近浮孢谷须佩戴湿润防尘面巾或灵识清明护符；切忌挥火驱散孢雾，明火会瞬间激怒林中巡卫与鹿群。',
      drops: ['褪落荧光灵蕈伞', '凝露生机角茸（自然脱落）'],
      taming: '难以圈养，但极高亲和度的生机系精灵偶能获其主动亲近与引路。',
    },
    {
      id: 'glass-wyrm',
      name: '晶沙蜃龙',
      latinTag: '流金晶海 · 烈阳潜沙亚龙',
      kind: '本土高阶亚龙',
      tier: 'Lv.65',
      element: '火 · 土 · 光',
      regionId: 'WB-09',
      locId: 'LOC-09c',
      habitat: '流金晶海 · 赤井矿区外缘',
      temperament: '狡诈掠食（高危）',
      summary: '披覆高温烧结琥珀琉璃鳞片的巨型潜沙亚龙，潜行时将滚烫流沙熔成光滑玻璃暗道，正午常借体表折光魔力投射虚假绿洲幻象诱捕商队。',
      behavior: '擅长伏击携带大量封魔晶石箱的矿区驼队，先以蜃楼幻象引偏路线，再从沙底破土喷吐夹杂碎玻璃晶砂的高温热息。',
      counterplay: '穿越晶海须用灵识探阵分辨真假绿洲，遇袭时优先以水冰或震荡体魔击碎其喉下发光的烈阳晶核，避开正面熔沙喷吐。',
      drops: ['琥珀琉璃龙鳞', '高能烈阳晶核（顶尖炼构燃料）'],
      taming: '极度凶猛不可驯服，总公会长期对其在商道附近的出没挂有高额清剿赏金。',
    },
    {
      id: 'abyss-bell',
      name: '潮鸣铃母',
      latinTag: '汐歌海湾 · 深渊雷潮巨母',
      kind: '本土深海奇兽',
      tier: 'Lv.56',
      element: '水 · 雷',
      regionId: 'WB-13',
      locId: 'LOC-13b',
      habitat: '汐歌海湾 · 沉渊明珠海沟',
      temperament: '领地守御（潮汐触发）',
      summary: '伞盖如古青铜星盘与电蓝水晶共生的深海巨型水母，触须垂缀数十颗随魔力潮汐发出低沉铜钟共鸣的雷珠囊。',
      behavior: '平时蛰伏于明珠海沟深渊岩壁间，大魔潮之夜随上升洋流浮近海面，以低频水雷共振震裂未刻稳流法阵的船壳与非法炸采矿船。',
      counterplay: '船队听到海底闷响如铜钟时须立刻收帆开启稳流绝缘阵；对敌时忌用纯水系法术，应以土岩绝缘投射物或风系远程切断其共鸣触须。',
      drops: ['深海雷鸣珠囊', '青铜纹星盘伞膜'],
      taming: '无法为陆地人驯服，但海裔大氏族熟知其潮汐规律，常借其钟鸣预警外海风暴。',
    },
    {
      id: 'cinder-tortoise',
      name: '熔壳炉龟',
      latinTag: '炉心山脊 · 活脉熔岩巨龟',
      kind: '本土高阶奇兽',
      tier: 'Lv.56',
      element: '火 · 土',
      regionId: 'WB-11',
      locId: 'LOC-11c',
      habitat: '炉心山脊 · 黑锤试验坑深脉',
      temperament: '迟缓固执（受扰即顶撞）',
      summary: '背甲隆起如层叠黑岩火山口、甲缝流淌橘红活岩浆的巨型地脉魔兽，栖息于火山深层溶洞，专吞废矿渣与高纯火晶维生。',
      behavior: '行进缓慢，寻常兵器难以在黑岩背甲上留下白痕；偶尔因贪吃高能火晶闯入矮人试验坑，一记缩壳震地就能掀翻半条矿轨。',
      counterplay: '不要在其背甲高热喷汽时强攻正背，矮人老矿工通常抛掷廉价硫矿块引其改道，或趁其散热换气时以冰水速冷甲缝限制行动。',
      drops: ['自然蜕落的冷却黑岩甲片', '地脉熔心结晶'],
      taming: '极少数矮人铸炉长老能以火晶投喂令其半栖于废渣坑充当活体熔炉，极难外带。',
    },
    {
      id: 'void-moth',
      name: '蚀脉灯蛾',
      latinTag: '失魔裂谷 · 枯魔畸变巨蛾',
      kind: '裂谷畸变魔物',
      tier: 'Lv.65',
      element: '暗 · 枯魔异变',
      regionId: 'WB-14',
      locId: 'LOC-14b',
      habitat: '失魔裂谷 · 碎晶荒原',
      temperament: '嗜魔猎杀（极危）',
      summary: '双翼宛若残破黑曜琉璃、翅眼嵌着苍白枯魔漩涡的巨大畸变飞蛾，专随游走的枯魔死域迁徙，靠汲取活体魔源与残破晶脉存活。',
      behavior: '无声滑翔于紫黑魔砂风暴边缘，振翅洒下的灰白鳞粉可短暂抽空周遭十步内的游离魔力，令依赖环境魔力的常规法阵瞬间哑火。',
      counterplay: '遭遇时切忌原地吟唱长读条大法阵，应立刻激活封闭式高纯便携魔晶护源，由体魔近战快速撕裂其脆弱躯干或以强光直射翅眼。',
      drops: ['黑曜蚀魔翅鳞（高危禁材）', '异变枯魔粉尘'],
      taming: '完全不可驯化，属于裂谷高危畸变种；七塔议会暗中重金收购其完整鳞粉样本用于抗枯魔研究。',
    },
  ];

  function resolveOrbAsset(relPath) {
    if (typeof window !== 'undefined' && typeof window.__aurelianResolveOrbAsset === 'function') {
      return window.__aurelianResolveOrbAsset(relPath);
    }
    return relPath;
  }

  function getBestiaryImageUrl(id) {
    const ext = BESTIARY_IMAGE_URLS[id];
    if (typeof ext === 'string' && /^https?:\/\//i.test(ext.trim())) {
      return ext.trim();
    }
    return resolveOrbAsset(`${LOCAL_BESTIARY_BASE}${id}.webp`);
  }

  function getBestiaryFallbackUrl(id) {
    return resolveOrbAsset(`${LOCAL_BESTIARY_BASE}${id}.webp`);
  }

  /**
   * 检查某位原典人物是否已被 stat_data.角色 收录，返回匹配到的实时档案（若有）。
   */
  function findRuntimeCharEntry(canonChar, statData) {
    const roles = statData && statData.角色 && typeof statData.角色 === 'object' ? statData.角色 : {};
    const names = canonChar.matchNames || [canonChar.name];
    for (const key of Object.keys(roles)) {
      if (names.some((n) => key === n || key.includes(n) || n.includes(key))) {
        return { runtimeName: key, entry: roles[key] };
      }
    }
    return null;
  }

  /**
   * 收集 stat_data.角色 中不属于 14 位原典固定席位的「旅途结识」动态 NPC。
   */
  function collectTravelerCharacters(statData) {
    const roles = statData && statData.角色 && typeof statData.角色 === 'object' ? statData.角色 : {};
    const canonMatchers = CANON_CHARACTERS.flatMap((c) => c.matchNames || [c.name]);
    const list = [];
    for (const [name, entry] of Object.entries(roles)) {
      if (!entry || typeof entry !== 'object') continue;
      const isCanon = canonMatchers.some((m) => name === m || name.includes(m) || m.includes(name));
      if (!isCanon) {
        list.push({ name, entry });
      }
    }
    return list;
  }

  globalThis.AurelianCodexData = {
    BESTIARY_IMAGE_URLS,
    LOCAL_BESTIARY_BASE,
    CANON_CHARACTERS,
    BESTIARY,
    getBestiaryImageUrl,
    getBestiaryFallbackUrl,
    findRuntimeCharEntry,
    collectTravelerCharacters,
  };
})();

/**
 * 奥瑞利安大陆 · 魔导留声匣（BGM）曲库与自动切歌路由真相源
 *
 * 设计原则：
 * 1. 零卡片体积膨胀：默认不在卡内塞入任何音频字节，所有正式音源走外部 HTTPS 音频直链（.mp3 / .ogg / .m4a）。
 * 2. 15 槽实用起步 + 按需昼夜细化：10 大区 + 通用白昼/夜晚酒馆 + 普通战/强敌战 + 隐藏伊甸残墟；
 *    任意大区若想拆昼/夜，只需在 BGM_VARIANT_URLS 填入 `region.WB-05.day` / `.night` 即可自动优先命中，未填自动回退大区主槽。
 * 3. 零额外 MVU 字段：100% 复用 stat_data.世界（当前大区 / 当前地点 / 时段）与 stat_data.角色（敌对在场与阶位）及战斗前端事件。
 * 4. 优雅静默兜底：未命中场景关键词或未配直链时静默待命绝不报错，按兜底链回退至通用槽。
 */
(() => {
  'use strict';

  /**
   * 作者默认外部音频直链映射表（支持 .mp3 / .ogg / .m4a / .wav 直链）。
   * 留空字符串时按兜底链自动回退通用曲或进入静默待命态。
   */
  const BGM_TRACK_URLS = {
    // 开场序章（2 槽）
    'opening.dream': '../../assets/audio/opening-dream.mp3', // 第一幕翻书 → 第二幕梦境对话结束前
    'opening.creation': '../../assets/audio/opening-creation.mp3', // 第三幕自定义开局手稿页

    // 通用与战斗（4 槽）
    'theme.day': '../../assets/audio/theme-day.mp3',
    'theme.night': '../../assets/audio/theme-night.mp3',
    'battle.normal': '../../assets/audio/battle-normal.mp3',
    'battle.boss': '../../assets/audio/battle-boss.mp3',

    // 固定 Boss 专属（6 槽，留空自动回退 battle.boss）
    'battle.boss.golem': '../../assets/audio/boss-golem.mp3', // 铁骸守望者
    'battle.boss.leviathan': '../../assets/audio/boss-leviathan.mp3', // 雾渊噬海兽
    'battle.boss.calista': '../../assets/audio/boss-calista.mp3', // 魔王卡莉丝塔
    'battle.boss.bloodwraith': '../../assets/audio/boss-bloodwraith.mp3', // 血河哀骸
    'battle.boss.eve': '../../assets/audio/boss-eve.mp3', // 夏娃
    'battle.boss.serpent': '../../assets/audio/boss-serpent.mp3', // 蜕变黑蛇

    // 十大区常驻风貌（10 槽）
    'region.WB-05': '../../assets/audio/region-WB-05.mp3', // 奥斯兰王国
    'region.WB-06': '../../assets/audio/region-WB-06.mp3', // 布兰德帝国
    'region.WB-07': '../../assets/audio/region-WB-07.mp3', // 维斯塔法域
    'region.WB-08': '../../assets/audio/region-WB-08.mp3', // 洛伦圣城
    'region.WB-09': '../../assets/audio/region-WB-09.mp3', // 梅尔维自由同盟
    'region.WB-10': '../../assets/audio/region-WB-10.mp3', // 霜冠冰原
    'region.WB-11': '../../assets/audio/region-WB-11.mp3', // 炉心山脊
    'region.WB-12': '../../assets/audio/region-WB-12.mp3', // 苍穹古林
    'region.WB-13': '../../assets/audio/region-WB-13.mp3', // 汐歌海湾
    'region.WB-14': '../../assets/audio/region-WB-14.mp3', // 失魔裂谷

    // 隐藏防剧透槽（1 槽）
    'region.WB-16': '../../assets/audio/region-WB-16.mp3', // 伊甸残墟 / 东南迷雾航道
  };

  const FIXED_BOSS_MATCHERS = [
    { key: 'golem', name: '铁骸守望者', aliases: ['碎誓魔像', '古核守卫'] },
    { key: 'leviathan', name: '雾渊噬海兽', aliases: ['雾海守门巨兽', '迷雾守海兽'] },
    { key: 'calista', name: '卡莉丝塔', aliases: ['魔王卡莉丝塔', '黑曜魔王', '失魔裂谷魔王'] },
    { key: 'bloodwraith', name: '血河哀骸', aliases: ['猩红泣影'] },
    { key: 'eve', name: '夏娃', aliases: ['原初之母', '枯萎禁树之主'] },
    { key: 'serpent', name: '蜕变黑蛇', aliases: ['黑蛇', '原初吞世之蛇', '终焉黑蛇', '原初之蛇'] },
  ];

  function matchFixedBossKey(name) {
    const raw = String(name || '').trim();
    if (!raw) return '';
    for (const b of FIXED_BOSS_MATCHERS) {
      if (raw === b.name || raw.includes(b.name) || b.aliases.some((a) => raw === a || raw.includes(a))) {
        return b.key;
      }
    }
    return '';
  }

  /**
   * 按需昼夜细分直链扩展表（可选，如 'region.WB-05.day': 'https://...', 'region.WB-05.night': 'https://...'）。
   * 未填写时自动回退至对应的 `region.WB-xx` 主槽。
   */
  const BGM_VARIANT_URLS = {};

  const DAY_TIME_SLOTS = new Set(['清晨', '上午', '正午', '午后']);
  const NIGHT_TIME_SLOTS = new Set(['黄昏', '夜晚', '深夜']);

  const GROUPS = [
    { id: 'ambient', label: '通用与旅途' },
    { id: 'combat', label: '战斗乐章' },
    { id: 'region', label: '十大区风貌' },
    { id: 'secret', label: '秘境封印' },
  ];

  const TRACKS = [
    {
      id: 'opening.dream',
      group: 'ambient',
      title: '梦境序章 · 典籍启封',
      subtitle: '开场翻书至第二幕对话结束 · 暗黑八音盒与宿命低语',
      regionName: '',
      accent: '#b99bf0',
      badge: '开场·梦境',
    },
    {
      id: 'opening.creation',
      group: 'ambient',
      title: '命运手稿 · 启程前夜',
      subtitle: '第三幕自定义开局手稿页 · 烛光古卷与旅途序曲',
      regionName: '',
      accent: '#e6be78',
      badge: '开场·手稿',
    },
    {
      id: 'theme.day',
      group: 'ambient',
      title: '晨光行旅',
      subtitle: '全大陆默认白昼 · 远道晴风与轻快行吟',
      regionName: '远海旅途',
      accent: '#f0ca78',
      badge: '通用白昼',
    },
    {
      id: 'theme.night',
      group: 'ambient',
      title: '炉火与星夜',
      subtitle: '全大陆默认夜晚 / 酒馆 · 暖灯微醺与柔和夜曲',
      regionName: '',
      accent: '#99b8ef',
      badge: '通用夜晚',
    },
    {
      id: 'battle.normal',
      group: 'combat',
      title: '剑鸣与魔涌',
      subtitle: '常规遭遇战 · 明快紧凑的奇幻交锋战歌',
      regionName: '',
      accent: '#f08762',
      badge: '普通战斗',
    },
    {
      id: 'battle.boss',
      group: 'combat',
      title: '圣阶威压',
      subtitle: '强敌与 Boss 战通用 · 厚重管弦压迫与终局战鼓',
      regionName: '',
      accent: '#e05858',
      badge: '强敌决战',
    },
    {
      id: 'battle.boss.golem',
      group: 'combat',
      title: '古核戒律',
      subtitle: '铁骸守望者专属 · 沉重锻铁与遗迹魔像威压',
      regionName: '',
      accent: '#d69c5e',
      badge: 'Boss·铁骸',
    },
    {
      id: 'battle.boss.leviathan',
      group: 'combat',
      title: '暗潮吞航',
      subtitle: '雾渊噬海兽专属 · 雾海巨浪与深渊守门压迫',
      regionName: '',
      accent: '#5aa7c9',
      badge: 'Boss·噬海兽',
    },
    {
      id: 'battle.boss.calista',
      group: 'combat',
      title: '黑曜王座',
      subtitle: '魔王卡莉丝塔专属 · 疾走巴洛克管风琴与暗焰交锋',
      regionName: '',
      accent: '#c46ae8',
      badge: 'Boss·魔王',
    },

    // 十大区风貌（严格对齐 zod_schema.js REGIONS & world-map-data.js）
    {
      id: 'region.WB-05',
      group: 'region',
      title: '麦浪与银盾',
      subtitle: '奥斯兰王国 · 暖风平原与白石城邦号角',
      regionName: '奥斯兰王国',
      accent: '#d8b464',
      badge: '奥斯兰',
    },
    {
      id: 'region.WB-06',
      group: 'region',
      title: '寒林铁幕',
      subtitle: '布兰德帝国 · 北境长冬与冷峻军团节奏',
      regionName: '布兰德帝国',
      accent: '#98a9b8',
      badge: '布兰德',
    },
    {
      id: 'region.WB-07',
      group: 'region',
      title: '星穹镜湖',
      subtitle: '维斯塔法域 · 七塔钟摆与清澈魔泉共振',
      regionName: '维斯塔法域',
      accent: '#6cc4e8',
      badge: '维斯塔',
    },
    {
      id: 'region.WB-08',
      group: 'region',
      title: '白石圣辉',
      subtitle: '洛伦圣城 · 光脉祈灯与庄严圣堂咏叹',
      regionName: '洛伦圣城',
      accent: '#f4e3b8',
      badge: '洛伦圣城',
    },
    {
      id: 'region.WB-09',
      group: 'region',
      title: '流金驼铃',
      subtitle: '梅尔维自由同盟 · 契约商道与烈阳沙海',
      regionName: '梅尔维自由同盟',
      accent: '#e8a954',
      badge: '梅尔维',
    },
    {
      id: 'region.WB-10',
      group: 'region',
      title: '恒光极幕',
      subtitle: '霜冠冰原 · 永冬晶风与极北篝火霜笛',
      regionName: '霜冠冰原',
      accent: '#a9e2f5',
      badge: '霜冠冰原',
    },
    {
      id: 'region.WB-11',
      group: 'region',
      title: '赤砧地脉',
      subtitle: '炉心山脊 · 矮人熔炉锻铁与炽热山腹',
      regionName: '炉心山脊',
      accent: '#e07a47',
      badge: '炉心山脊',
    },
    {
      id: 'region.WB-12',
      group: 'region',
      title: '星冠林籁',
      subtitle: '苍穹古林 · 万米巨树与蓝绿荧光魔孢',
      regionName: '苍穹古林',
      accent: '#76c47e',
      badge: '苍穹古林',
    },
    {
      id: 'region.WB-13',
      group: 'region',
      title: '潮汐帆歌',
      subtitle: '汐歌海湾 · 暖海群岛与随潮起落的浮港',
      regionName: '汐歌海湾',
      accent: '#59c7c2',
      badge: '汐歌海湾',
    },
    {
      id: 'region.WB-14',
      group: 'region',
      title: '黑曜余烬',
      subtitle: '失魔裂谷 · 寂灭边缘与深渊压迫低鸣',
      regionName: '失魔裂谷',
      accent: '#b478d8',
      badge: '失魔裂谷',
    },

    // 隐藏防剧透槽
    {
      id: 'region.WB-16',
      group: 'secret',
      title: '血暗禁土低鸣',
      subtitle: '伊甸残墟 · 悲凉圣咏与血暗废墟回响',
      regionName: '伊甸残墟',
      accent: '#a3485a',
      badge: '秘境',
      hiddenUntilVisited: true,
    },
    {
      id: 'battle.boss.bloodwraith',
      group: 'secret',
      title: '猩红断桥哀歌',
      subtitle: '血河哀骸专属 · 凄厉弦乐与泪湖怨影',
      regionName: '',
      accent: '#c44b5e',
      badge: '秘境 Boss',
      hiddenUntilVisited: true,
    },
    {
      id: 'battle.boss.eve',
      group: 'secret',
      title: '枯萎禁树之恸',
      subtitle: '夏娃专属 · 破碎八音盒与悲剧交响高潮',
      regionName: '',
      accent: '#d97a8c',
      badge: '秘境 Boss',
      hiddenUntilVisited: true,
    },
    {
      id: 'battle.boss.serpent',
      group: 'secret',
      title: '原初终焉吞世',
      subtitle: '蜕变黑蛇专属 · 史诗大编制最终决战',
      regionName: '',
      accent: '#e33b4f',
      badge: '真·最终 Boss',
      hiddenUntilVisited: true,
    },
  ];

  const TRACK_BY_ID = new Map(TRACKS.map((t) => [t.id, t]));
  const TRACK_BY_REGION = new Map(
    TRACKS.filter((t) => t.regionName && t.id.startsWith('region.')).map((t) => [t.regionName, t])
  );

  function cleanUrl(url) {
    if (typeof url !== 'string') return '';
    const trimmed = url.trim();
    if (!trimmed) return '';
    if (/^(https?:\/\/|blob:|data:audio\/|\.\.?\/|\/)/i.test(trimmed)) return trimmed;
    return '';
  }

  function getDayPeriod(timeSlot) {
    const slot = String(timeSlot || '').trim();
    if (NIGHT_TIME_SLOTS.has(slot)) return 'night';
    if (DAY_TIME_SLOTS.has(slot)) return 'day';
    return 'day';
  }

  function detectHostileFromStat(statData) {
    const chars = statData && typeof statData === 'object' ? statData.角色 : null;
    if (!chars || typeof chars !== 'object') return { inCombat: false, isBoss: false, bossKey: '', enemyNames: [] };
    const enemyNames = [];
    let maxLv = 0;
    let bossKey = '';
    for (const [name, entry] of Object.entries(chars)) {
      if (!entry || typeof entry !== 'object') continue;
      if (entry.在场 === true && entry.现场立场 === '敌对') {
        enemyNames.push(name);
        if (!bossKey) bossKey = matchFixedBossKey(name);
        const lv = entry.战力简档?.等级 !== undefined
          ? Number(entry.战力简档.等级 || 0)
          : ([0, 1, 15, 30, 48, 68, 92][Number(entry.战力简档?.魔力阶位 || 0)] || 0);
        if (Number.isFinite(lv) && lv > maxLv) maxLv = lv;
      }
    }
    return {
      inCombat: enemyNames.length > 0,
      isBoss: Boolean(bossKey) || maxLv >= 55,
      bossKey,
      enemyNames,
    };
  }

  function isSecretUnlocked(track, statData, revealAll) {
    if (!track || !track.hiddenUntilVisited) return true;
    if (revealAll) return true;
    const region = String(statData?.世界?.当前大区 || '').trim();
    const loc = String(statData?.世界?.当前地点 || '').trim();
    const edenStage = Number(statData?.世界?.神谕?.伊甸前置阶段 || 0);
    if (edenStage >= 4) return true;
    return region === '伊甸残墟' || region === '东南迷雾航道' || loc.includes('伊甸残墟') || loc.includes('迷雾航道');
  }

  function lookupConfiguredUrl(key) {
    if (Object.prototype.hasOwnProperty.call(BGM_VARIANT_URLS, key)) {
      const v = cleanUrl(BGM_VARIANT_URLS[key]);
      if (v) return v;
    }
    if (Object.prototype.hasOwnProperty.call(BGM_TRACK_URLS, key)) {
      return cleanUrl(BGM_TRACK_URLS[key]);
    }
    return '';
  }

  const IDLE_TRACK = Object.freeze({
    id: '__idle__',
    group: 'ambient',
    title: '未捕获场景关键词',
    subtitle: '当前未匹配到大区、战斗或开场关键词，留声匣已自动暂停',
    regionName: '',
    accent: '#9b8d7a',
    badge: '待机暂停',
    hiddenUntilVisited: false,
  });

  /**
   * 依据 MVU 现状与手动覆盖，计算当前目标曲目、实际命中直链（含逐级兜底）与上下文摘要。
   * 当未捕获任何有效关键词（非手动锁歌、非开场、非战斗且未命中有效大区）时，返回 idle 暂停态不播放音乐。
   */
  function resolveRoute(statData, options = {}) {
    const {
      manualLockId = '',
      openingOverride = null, // null | 'dream' | 'creation'
      battleOverride = null, // null | 'normal' | 'boss' | false
      revealAll = false,
    } = options;

    const world = (statData && statData.世界) || {};
    const region = String(world.当前大区 || '').trim();
    const location = String(world.当前地点 || '').trim();
    const timeSlot = String(world.时段 || '').trim();
    const period = getDayPeriod(timeSlot);
    const periodLabel = period === 'night' ? '夜晚' : '白昼';

    const hostile = detectHostileFromStat(statData);
    const activeBattleKind =
      typeof battleOverride === 'string' && battleOverride.startsWith('boss:')
        ? battleOverride
        : battleOverride === 'boss'
          ? 'boss'
          : battleOverride === 'normal'
            ? 'normal'
            : battleOverride === false
              ? ''
              : hostile.inCombat
                ? (hostile.bossKey ? `boss:${hostile.bossKey}` : (hostile.isBoss ? 'boss' : 'normal'))
                : '';

    let targetId = '';
    let contextKind = 'idle';
    let sceneLabel = '未捕获场景关键词 · 已暂停';
    let matchedKeyword = false;

    if (manualLockId && TRACK_BY_ID.has(manualLockId)) {
      targetId = manualLockId;
      contextKind = 'manual';
      sceneLabel = `手动锁定 · ${TRACK_BY_ID.get(manualLockId).title}`;
      matchedKeyword = true;
    } else if (openingOverride === 'dream' || openingOverride === 'creation') {
      targetId = openingOverride === 'dream' ? 'opening.dream' : 'opening.creation';
      contextKind = 'opening';
      sceneLabel = openingOverride === 'dream'
        ? '开场序章 · 典籍与梦境'
        : '开场序章 · 命运手稿';
      matchedKeyword = true;
    } else if (activeBattleKind) {
      if (activeBattleKind.startsWith('boss:')) {
        const specificId = `battle.boss.${activeBattleKind.slice(5)}`;
        targetId = TRACK_BY_ID.has(specificId) ? specificId : 'battle.boss';
        const bossTrack = TRACK_BY_ID.get(targetId);
        sceneLabel = `Boss 决战 · ${bossTrack ? bossTrack.badge : (location || region)}`;
      } else {
        targetId = activeBattleKind === 'boss' ? 'battle.boss' : 'battle.normal';
        sceneLabel = activeBattleKind === 'boss'
          ? `强敌决战 · ${location || region}`
          : `遭遇战斗 · ${location || region}`;
      }
      contextKind = 'combat';
      matchedKeyword = true;
    } else if (region) {
      const regionTrack = TRACK_BY_REGION.get(region)
        || (region === '东南迷雾航道' ? TRACK_BY_ID.get('region.WB-16') : null);
      if (regionTrack) {
        targetId = regionTrack.id;
        contextKind = 'region';
        sceneLabel = `${region} · ${timeSlot || periodLabel}`;
        matchedKeyword = true;
      } else if (region === '远海旅途') {
        targetId = period === 'night' ? 'theme.night' : 'theme.day';
        contextKind = 'ambient';
        sceneLabel = `${region} · ${timeSlot || periodLabel}`;
        matchedKeyword = true;
      }
    }

    if (!matchedKeyword || !targetId) {
      return {
        targetTrack: IDLE_TRACK,
        activeTrack: IDLE_TRACK,
        matchedKey: '',
        activeUrl: '',
        playbackSource: 'silent',
        fallbackReason: '',
        contextKind: 'idle',
        matchedKeyword: false,
        period,
        periodLabel,
        region,
        location,
        timeSlot,
        sceneLabel,
        inCombat: false,
        unlocked: true,
      };
    }

    const targetTrack = TRACK_BY_ID.get(targetId) || TRACKS[0];

    // 构建逐级兜底候选链：细分昼夜槽 -> 目标主槽 -> （专属 Boss 退通用 Boss -> 退普通战斗）-> 通用白昼/夜晚槽
    const chain = [];
    if (targetId.startsWith('region.')) {
      chain.push({ key: `${targetId}.${period}`, trackId: targetId, reason: `${targetTrack.badge}·${periodLabel}专属` });
    }
    chain.push({ key: targetId, trackId: targetId, reason: '当前目标槽' });
    if (targetId.startsWith('battle.boss.')) {
      chain.push({ key: 'battle.boss', trackId: 'battle.boss', reason: '回退通用 Boss 战曲' });
      chain.push({ key: 'battle.normal', trackId: 'battle.normal', reason: '回退普通战斗曲' });
    } else if (targetId === 'battle.boss') {
      chain.push({ key: 'battle.normal', trackId: 'battle.normal', reason: '回退普通战斗曲' });
    }
    if (targetId !== 'theme.night' && period === 'night') {
      chain.push({ key: 'theme.night', trackId: 'theme.night', reason: '回退通用夜晚曲' });
    }
    if (targetId !== 'theme.day') {
      chain.push({ key: 'theme.day', trackId: 'theme.day', reason: '回退通用白昼曲' });
    }

    let matchedKey = '';
    let matchedUrl = '';
    let activeTrack = targetTrack;
    let fallbackReason = '';

    for (let i = 0; i < chain.length; i++) {
      const cand = chain[i];
      const url = lookupConfiguredUrl(cand.key);
      if (url) {
        matchedKey = cand.key;
        matchedUrl = url;
        activeTrack = TRACK_BY_ID.get(cand.trackId) || targetTrack;
        fallbackReason = i === 0 || cand.trackId === targetId ? '' : cand.reason;
        break;
      }
    }

    const playbackSource = matchedUrl ? 'audio' : 'silent';
    const unlocked = isSecretUnlocked(activeTrack, statData, revealAll);

    return {
      targetTrack,
      activeTrack,
      matchedKey,
      activeUrl: matchedUrl,
      playbackSource, // 'audio' | 'silent'
      fallbackReason,
      contextKind, // 'manual' | 'opening' | 'combat' | 'region' | 'ambient' | 'idle'
      matchedKeyword: true,
      period,
      periodLabel,
      region,
      location,
      timeSlot,
      sceneLabel,
      inCombat: Boolean(activeBattleKind),
      unlocked,
    };
  }

  window.AurelianBgmData = Object.freeze({
    VERSION: '1.1.0',
    BGM_TRACK_URLS,
    BGM_VARIANT_URLS,
    GROUPS,
    TRACKS,
    TRACK_BY_ID,
    TRACK_BY_REGION,
    cleanUrl,
    getDayPeriod,
    detectHostileFromStat,
    isSecretUnlocked,
    lookupConfiguredUrl,
    resolveRoute,
  });
})();

/**
 * 奥瑞利安大陆 · 总设置持久化与独立 API 客户端总线（单一真相源）
 *
 * 覆盖能力：
 * 1. 对话框美化开关（dialogueBeautify）：通过宿主动态 CSS 无损切换黑银哥特对话框 ↔ 朴素纯正文排版，兼容 SillyTavern custom- 类前缀。
 * 2. 双语隐藏日语开关（bilingualHideJp）：通过宿主动态 CSS 完全隐藏旁白与对话框中的日语原文，仅保留中文，兼容 SillyTavern custom- 类前缀。
 * 3. 字体切换（fontProfile: 'default' | 'pixel'）：预留像素字体 @font-face 槽位与全局 CSS 变量，后续放入像素字体即全卡生效。
 * 4. 独立 OpenAI 兼容 API 客户端（window.AurelianApiClient）：密钥仅存本机 localStorage，绝不写入 MVU 或日志；
 *    支持拉取模型列表、连通性测试及按场景分流（状态栏合成系统 / 地区动态推演）。
 */
(() => {
  'use strict';

  const SETTINGS_KEY = 'aurelian_settings_v1';
  const API_KEY_STORAGE = 'aurelian_custom_api_v1';
  const SETTINGS_SYNC_EVENT = 'aurelian:settings-updated';
  const STYLE_TAG_ID = 'aurSettingsDynamicStyle';
  const DEFAULT_FONT_LINK_ID = 'aurDefaultFontLink';
  const DEFAULT_FONT_CSS_URL = 'https://fontsapi.zeoseven.com/298/main/result.css';

  /**
   * 字体配置表：默认使用荆南波波黑（ZeoSeven Fonts #298），并支持一键切换缝合像素字体。
   */
  const FONT_PROFILES = {
    default: {
      id: 'default',
      label: '荆南波波黑（默认）',
      family: '荆南波波黑',
      cssUrl: DEFAULT_FONT_CSS_URL,
      woff2Url: '',
      stack: '"荆南波波黑", "Noto Serif SC", "Source Han Serif SC", "Microsoft YaHei UI", "PingFang SC", sans-serif',
    },
    fusion: {
      id: 'fusion',
      label: '缝合像素',
      family: 'AurelianFusionPixel',
      woff2Url: '../../assets/fonts/fusion-pixel-12px-zh_hans.woff2',
      stack: '"AurelianFusionPixel", "Fusion Pixel 12px Proportional zh_hans", "Zpix", "Sarasa Mono SC", monospace',
    },
  };

  // 保持向后兼容旧引用
  const PIXEL_FONT_CONFIG = {
    family: FONT_PROFILES.fusion.family,
    woff2Url: FONT_PROFILES.fusion.woff2Url,
    fallbackStack: FONT_PROFILES.fusion.stack,
  };

  function normalizeFontProfile(val) {
    if (val === 'fusion' || val === 'pixel' || val === 'ark') return 'fusion';
    return 'default';
  }

  function resolvePixelFontHref(rawUrl) {
    const raw = rawUrl || PIXEL_FONT_CONFIG.woff2Url;
    if (!raw) return '';
    try {
      const hw = getHostWindow();
      if (hw && typeof hw.__aurelianResolveOrbAsset === 'function') {
        return hw.__aurelianResolveOrbAsset(raw);
      }
    } catch (_e) {}
    return raw;
  }

  const DEFAULT_SETTINGS = Object.freeze({
    dialogueBeautify: true,
    bilingualHideJp: false, // 完全隐藏双语美化中的日语原文，仅显示中文
    fontProfile: 'default', // 'default' | 'pixel'
    autoPreload: false, // 进卡自动后台静默预加载
    preloadPromptDismissed: false, // 是否不再弹出开头预加载提示
  });

  const DEFAULT_API_CONFIG = Object.freeze({
    enabled: false,
    baseUrl: '',
    apiKey: '',
    model: '',
    temperature: 0.7,
    maxTokens: 1024,
    timeoutSec: 30,
    scopes: {
      crafting: true,
      regionDynamics: true,
      magicCommunicator: true,
      guideAssistant: true,
    },
  });

  function getHostWindow() {
    let cur = typeof window !== 'undefined' ? window : null;
    if (!cur) return null;
    try {
      while (cur.parent && cur.parent !== cur) {
        // 验证同源可读 document 与 localStorage
        void cur.parent.document;
        cur = cur.parent;
      }
    } catch (_e) {}
    return cur;
  }

  function getSharedStorage() {
    const hw = getHostWindow();
    try {
      if (hw && hw.localStorage) return hw.localStorage;
    } catch (_e) {}
    try {
      if (typeof localStorage !== 'undefined') return localStorage;
    } catch (_e) {}
    return null;
  }

  function loadSettings() {
    const st = getSharedStorage();
    if (!st) return { ...DEFAULT_SETTINGS };
    try {
      const raw = st.getItem(SETTINGS_KEY);
      if (!raw) return { ...DEFAULT_SETTINGS };
      const parsed = JSON.parse(raw);
      return {
        dialogueBeautify: parsed.dialogueBeautify !== false,
        bilingualHideJp: Boolean(parsed.bilingualHideJp),
        fontProfile: normalizeFontProfile(parsed.fontProfile),
        autoPreload: Boolean(parsed.autoPreload),
        preloadPromptDismissed: Boolean(parsed.preloadPromptDismissed),
      };
    } catch (_e) {
      return { ...DEFAULT_SETTINGS };
    }
  }

  function saveSettings(partial) {
    const current = loadSettings();
    const next = {
      dialogueBeautify: partial.dialogueBeautify !== undefined ? Boolean(partial.dialogueBeautify) : current.dialogueBeautify,
      bilingualHideJp: partial.bilingualHideJp !== undefined ? Boolean(partial.bilingualHideJp) : current.bilingualHideJp,
      fontProfile: partial.fontProfile !== undefined ? normalizeFontProfile(partial.fontProfile) : current.fontProfile,
      autoPreload: partial.autoPreload !== undefined ? Boolean(partial.autoPreload) : current.autoPreload,
      preloadPromptDismissed: partial.preloadPromptDismissed !== undefined ? Boolean(partial.preloadPromptDismissed) : current.preloadPromptDismissed,
    };
    const st = getSharedStorage();
    if (st) {
      try { st.setItem(SETTINGS_KEY, JSON.stringify(next)); } catch (_e) {}
    }
    notifySettingsChanged(next);
    return next;
  }

  function clampNum(v, min, max, fallback) {
    const n = Number(v);
    if (!Number.isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, n));
  }

  function loadApiConfig({ redactKey = false } = {}) {
    const base = {
      ...DEFAULT_API_CONFIG,
      scopes: { ...DEFAULT_API_CONFIG.scopes },
    };
    const st = getSharedStorage();
    if (st) {
      try {
        const raw = st.getItem(API_KEY_STORAGE);
        if (raw) {
          const p = JSON.parse(raw);
          base.enabled = Boolean(p.enabled);
          base.baseUrl = typeof p.baseUrl === 'string' ? p.baseUrl.trim() : '';
          base.apiKey = typeof p.apiKey === 'string' ? p.apiKey.trim() : '';
          base.model = typeof p.model === 'string' ? p.model.trim() : '';
          base.temperature = clampNum(p.temperature, 0, 2, DEFAULT_API_CONFIG.temperature);
          base.maxTokens = Math.round(clampNum(p.maxTokens, 64, 16384, DEFAULT_API_CONFIG.maxTokens));
          base.timeoutSec = Math.round(clampNum(p.timeoutSec, 5, 180, DEFAULT_API_CONFIG.timeoutSec));
          if (p.scopes && typeof p.scopes === 'object') {
            base.scopes.crafting = p.scopes.crafting !== false;
            base.scopes.regionDynamics = p.scopes.regionDynamics !== false;
            base.scopes.magicCommunicator = p.scopes.magicCommunicator !== false;
            base.scopes.guideAssistant = p.scopes.guideAssistant !== false;
          }
        }
      } catch (_e) {}
    }
    if (redactKey && base.apiKey) {
      base.apiKey = base.apiKey.length <= 8
        ? '••••••••'
        : `${base.apiKey.slice(0, 4)}••••${base.apiKey.slice(-4)}`;
    }
    return base;
  }

  function saveApiConfig(partial) {
    const cur = loadApiConfig({ redactKey: false });
    const next = {
      enabled: partial.enabled !== undefined ? Boolean(partial.enabled) : cur.enabled,
      baseUrl: partial.baseUrl !== undefined ? String(partial.baseUrl || '').trim() : cur.baseUrl,
      apiKey: partial.apiKey !== undefined ? String(partial.apiKey || '').trim() : cur.apiKey,
      model: partial.model !== undefined ? String(partial.model || '').trim() : cur.model,
      temperature: partial.temperature !== undefined ? clampNum(partial.temperature, 0, 2, cur.temperature) : cur.temperature,
      maxTokens: partial.maxTokens !== undefined ? Math.round(clampNum(partial.maxTokens, 64, 16384, cur.maxTokens)) : cur.maxTokens,
      timeoutSec: partial.timeoutSec !== undefined ? Math.round(clampNum(partial.timeoutSec, 5, 180, cur.timeoutSec)) : cur.timeoutSec,
      scopes: {
        crafting: partial.scopes && partial.scopes.crafting !== undefined ? Boolean(partial.scopes.crafting) : cur.scopes.crafting,
        regionDynamics: partial.scopes && partial.scopes.regionDynamics !== undefined ? Boolean(partial.scopes.regionDynamics) : cur.scopes.regionDynamics,
        magicCommunicator: partial.scopes && partial.scopes.magicCommunicator !== undefined ? Boolean(partial.scopes.magicCommunicator) : cur.scopes.magicCommunicator,
        guideAssistant: partial.scopes && partial.scopes.guideAssistant !== undefined ? Boolean(partial.scopes.guideAssistant) : cur.scopes.guideAssistant,
      },
    };
    const st = getSharedStorage();
    if (st) {
      try { st.setItem(API_KEY_STORAGE, JSON.stringify(next)); } catch (_e) {}
    }
    notifySettingsChanged(loadSettings());
    return next;
  }

  function clearApiConfig() {
    const st = getSharedStorage();
    if (st) {
      try { st.removeItem(API_KEY_STORAGE); } catch (_e) {}
    }
    notifySettingsChanged(loadSettings());
    return loadApiConfig({ redactKey: false });
  }

  function notifySettingsChanged(settings) {
    const hw = getHostWindow();
    const targets = new Set();
    if (typeof window !== 'undefined') targets.add(window);
    if (hw) targets.add(hw);
    targets.forEach((win) => {
      try {
        if (typeof win.CustomEvent === 'function' && typeof win.dispatchEvent === 'function') {
          win.dispatchEvent(new win.CustomEvent(SETTINGS_SYNC_EVENT, { detail: { settings, ts: Date.now() } }));
        }
      } catch (_e) {}
    });
  }

  /**
   * 根据当前设置生成宿主动态样式，实时生效于真实 SillyTavern 楼层与离线预览页。
   */
  function buildDynamicCss(settings) {
    const chunks = [];

    // 1. 对话框美化关闭态：无损回退为朴素纯正文对话行（兼容 ST custom- 前缀与离线预览页）
    if (!settings.dialogueBeautify) {
      chunks.push(`
/* 奥瑞利安 · 对话框美化已关闭（纯正文阅读回退） */
.aur-dlg-row, .custom-aur-dlg-row {
  display: block !important;
  gap: 0 !important;
  margin: 0.45em 0 !important;
  padding: 0 !important;
}
.aur-dlg-side, .custom-aur-dlg-side {
  display: inline !important;
  width: auto !important;
  flex: none !important;
}
.aur-dlg-card, .custom-aur-dlg-card {
  display: inline !important;
  background: none !important;
  border: none !important;
  border-image: none !important;
  box-shadow: none !important;
  padding: 0 !important;
  margin: 0 !important;
  min-height: 0 !important;
}
.aur-dlg-card::before, .custom-aur-dlg-card::before,
.aur-dlg-card::after, .custom-aur-dlg-card::after,
.aur-dlg-plate::before, .custom-aur-dlg-plate::before,
.aur-dlg-plate::after, .custom-aur-dlg-plate::after,
.aur-dlg-avatar-frame, .custom-aur-dlg-avatar-frame,
.aur-dlg-avatar-frame::before, .custom-aur-dlg-avatar-frame::before,
.aur-dlg-avatar-frame::after, .custom-aur-dlg-avatar-frame::after,
.aur-dlg-avatar, .custom-aur-dlg-avatar,
.aur-dlg-caret, .custom-aur-dlg-caret {
  display: none !important;
}
.aur-dlg-plate, .custom-aur-dlg-plate {
  position: static !important;
  display: inline !important;
  min-width: 0 !important;
  max-width: none !important;
  min-height: 0 !important;
  background: none !important;
  border: none !important;
  border-image: none !important;
  box-shadow: none !important;
  filter: none !important;
  padding: 0 !important;
  margin: 0 !important;
  transform: none !important;
}
.aur-dlg-name, .custom-aur-dlg-name {
  font-weight: 700 !important;
  color: inherit !important;
  text-shadow: none !important;
}
.aur-dlg-name::after, .custom-aur-dlg-name::after {
  content: "：" !important;
}
.aur-dlg-text, .custom-aur-dlg-text {
  display: inline !important;
  padding: 0 !important;
  color: inherit !important;
  text-shadow: none !important;
}
/* 离线预览模拟对话框同步降级演示 */
.sim-dialogue {
  border-left: none !important;
  border-radius: 0 !important;
  background: transparent !important;
  padding: 2px 0 !important;
  gap: 0 !important;
  align-items: baseline !important;
}
.sim-dialogue-who {
  min-width: auto !important;
  margin-right: 2px !important;
  color: #e6d7bd !important;
}
.sim-dialogue-who::after {
  content: "：" !important;
}
`);
    }

    // 1.5. 双语美化隐藏日语态：无损隐藏旁白与对话框中的日语节点，仅显示中文（兼容 ST custom- 前缀）
    if (settings.bilingualHideJp) {
      chunks.push(`
/* 奥瑞利安 · 双语美化已隐藏日语原文（仅显示中文） */
.aur-bi-jp, .custom-aur-bi-jp,
.mes_text .aur-bi-jp, .mes_text .custom-aur-bi-jp,
.aur-dlg-jp, .custom-aur-dlg-jp,
.mes_text .aur-dlg-jp, .mes_text .custom-aur-dlg-jp {
  display: none !important;
}
.aur-bi-block, .custom-aur-bi-block,
.mes_text .aur-bi-block, .mes_text .custom-aur-bi-block {
  gap: 0 !important;
}
.aur-dlg-row.is-bilingual .aur-dlg-text,
.custom-aur-dlg-row.custom-is-bilingual .custom-aur-dlg-text,
.custom-aur-dlg-row.is-bilingual .custom-aur-dlg-text,
.mes_text .aur-dlg-row.is-bilingual .aur-dlg-text,
.mes_text .custom-aur-dlg-row.custom-is-bilingual .custom-aur-dlg-text {
  gap: 0 !important;
}
`);
      if (settings.dialogueBeautify) {
        chunks.push(`
.aur-dlg-row.is-bilingual .aur-dlg-text,
.custom-aur-dlg-row.custom-is-bilingual .custom-aur-dlg-text,
.custom-aur-dlg-row.is-bilingual .custom-aur-dlg-text,
.mes_text .aur-dlg-row.is-bilingual .aur-dlg-text,
.mes_text .custom-aur-dlg-row.custom-is-bilingual .custom-aur-dlg-text {
  padding: 20px 24px 20px 22px !important;
}
@media (max-width: 520px) {
  .aur-dlg-row.is-bilingual .aur-dlg-text,
  .custom-aur-dlg-row.custom-is-bilingual .custom-aur-dlg-text,
  .custom-aur-dlg-row.is-bilingual .custom-aur-dlg-text,
  .mes_text .aur-dlg-row.is-bilingual .aur-dlg-text,
  .mes_text .custom-aur-dlg-row.custom-is-bilingual .custom-aur-dlg-text {
    padding: 14px 14px 18px 14px !important;
  }
}
`);
      }
    }

    // 2. 全局字体（默认荆南波波黑 / 缝合像素切换）
    const activeFontKey = normalizeFontProfile(settings.fontProfile);
    if (activeFontKey === 'default') {
      const defProf = FONT_PROFILES.default;
      chunks.push(`
:root, [data-aur-font="default"] {
  --aur-font: ${defProf.stack};
  --aur-font-ui: ${defProf.stack};
  --aur-font-num: ${defProf.stack};
  --aur-font-body: ${defProf.stack};
  --aur-font-heading: ${defProf.stack};
  --aur-dlg-font: ${defProf.stack};
  --aur-dlg-ui-font: ${defProf.stack};
  --aur-tb-font: ${defProf.stack};
  --aur-tb-ui-font: ${defProf.stack};
}
[data-aur-font="default"] .sim-msg,
[data-aur-font="default"] .mes_text,
[data-aur-font="default"] .aur-dlg-row,
[data-aur-font="default"] .custom-aur-dlg-row,
[data-aur-font="default"] .aur-bi-block,
[data-aur-font="default"] .custom-aur-bi-block,
[data-aur-font="default"] .aur-topbar,
[data-aur-font="default"] .aur-tarot-modal,
[data-aur-font="default"] #aurMagicCommunicatorRoot,
[data-aur-font="default"] #aurMagicCommunicatorRoot *,
[data-aur-font="default"] #aurGuideAssistantRoot,
[data-aur-font="default"] #aurGuideAssistantRoot * {
  font-family: ${defProf.stack} !important;
}
`);
    } else {
      const prof = FONT_PROFILES[activeFontKey] || FONT_PROFILES.fusion;
      const fontHref = resolvePixelFontHref(prof.woff2Url);
      if (fontHref) {
        chunks.push(`
@font-face {
  font-family: "${prof.family}";
  src: url("${fontHref}") format("woff2");
  font-display: swap;
}
`);
      }
      chunks.push(`
:root, [data-aur-font="${activeFontKey}"] {
  --aur-font: ${prof.stack};
  --aur-font-ui: ${prof.stack};
  --aur-font-num: ${prof.stack};
  --aur-font-body: ${prof.stack};
  --aur-font-heading: ${prof.stack};
  --aur-dlg-font: ${prof.stack};
  --aur-dlg-ui-font: ${prof.stack};
  --aur-tb-font: ${prof.stack};
  --aur-tb-ui-font: ${prof.stack};
}
[data-aur-font="${activeFontKey}"],
[data-aur-font="${activeFontKey}"] button,
[data-aur-font="${activeFontKey}"] input,
[data-aur-font="${activeFontKey}"] select,
[data-aur-font="${activeFontKey}"] textarea,
[data-aur-font="${activeFontKey}"] .sim-msg,
[data-aur-font="${activeFontKey}"] .aur-dlg-row,
[data-aur-font="${activeFontKey}"] .custom-aur-dlg-row,
[data-aur-font="${activeFontKey}"] .aur-bi-block,
[data-aur-font="${activeFontKey}"] .custom-aur-bi-block,
[data-aur-font="${activeFontKey}"] .aur-topbar,
[data-aur-font="${activeFontKey}"] .aur-tarot-modal,
[data-aur-font="${activeFontKey}"] #aurMagicCommunicatorRoot,
[data-aur-font="${activeFontKey}"] #aurMagicCommunicatorRoot *,
[data-aur-font="${activeFontKey}"] #aurGuideAssistantRoot,
[data-aur-font="${activeFontKey}"] #aurGuideAssistantRoot * {
  font-family: ${prof.stack} !important;
  font-smooth: never;
  -webkit-font-smoothing: none;
  letter-spacing: 0.02em;
}
`);
    }

    return chunks.join('\n').trim();
  }

  function applyVisualSettings(settingsArg, targetDoc, targetRoot) {
    const settings = settingsArg || loadSettings();
    const doc = targetDoc || (typeof document !== 'undefined' ? document : null);
    if (!doc) return settings;
    const root = targetRoot || doc.documentElement;
    if (root && root.dataset) {
      root.dataset.aurDialogueBeautify = String(settings.dialogueBeautify);
      root.dataset.aurHideJp = String(settings.bilingualHideJp);
      root.dataset.aurFont = settings.fontProfile;
    }
    if (!doc.getElementById(DEFAULT_FONT_LINK_ID)) {
      const linkEl = doc.createElement('link');
      linkEl.id = DEFAULT_FONT_LINK_ID;
      linkEl.rel = 'stylesheet';
      linkEl.href = DEFAULT_FONT_CSS_URL;
      (doc.head || doc.documentElement).appendChild(linkEl);
    }
    let styleEl = doc.getElementById(STYLE_TAG_ID);
    const css = buildDynamicCss(settings);
    if (!css) {
      if (styleEl) styleEl.remove();
    } else {
      if (!styleEl) {
        styleEl = doc.createElement('style');
        styleEl.id = STYLE_TAG_ID;
        (doc.head || doc.documentElement).appendChild(styleEl);
      }
      if (styleEl.textContent !== css) {
        styleEl.textContent = css;
      }
    }
    return settings;
  }

  // ===== 独立 OpenAI 兼容 API 请求引擎 =====
  function isLocalOrLanHost(urlLike) {
    const host = String(urlLike || '').replace(/^https?:\/\//i, '').split('/')[0].toLowerCase();
    return /^(localhost|127\.\d+\.\d+\.\d+|0\.0\.0\.0|\[::1\]|::1|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+|[^:/]+\.local)(:\d+)?$/i.test(host);
  }

  function getHostFetch() {
    const hw = getHostWindow();
    if (hw && typeof hw.fetch === 'function') return hw.fetch.bind(hw);
    return fetch;
  }

  function normalizeBaseUrl(rawUrl) {
    let url = String(rawUrl || '').trim();
    if (!url) return '';
    if (!/^https?:\/\//i.test(url)) url = (isLocalOrLanHost(url) ? 'http://' : 'https://') + url;
    url = url.replace(/\/+$/, '');
    url = url.replace(/\/chat\/completions$/i, '');
    url = url.replace(/\/models$/i, '');
    return url;
  }

  function buildEndpoint(baseUrl, suffix) {
    const clean = normalizeBaseUrl(baseUrl);
    if (!clean) return '';
    // 若用户只填了域名根且未含 /v1 或其他版本路径，自动补 /v1
    if (/^https?:\/\/[^/]+$/i.test(clean)) {
      return `${clean}/v1${suffix}`;
    }
    return `${clean}${suffix}`;
  }

  function classifyFetchError(err, status) {
    if (err && err.name === 'AbortError') return '请求超时（可适当调大超时秒数或检查网络）';
    if (status === 401 || status === 403) return `鉴权失败（HTTP ${status}，请核对 API Key 或接口权限）`;
    if (status === 404) return '接口路径或模型不存在（HTTP 404，请检查 Base URL 是否需含 /v1）';
    if (status === 429) return '请求触发限流或余额不足（HTTP 429）';
    if (status >= 500) return `模型服务端异常（HTTP ${status}）`;
    const msg = String(err && err.message ? err.message : err || '');
    if (/failed to fetch|networkerror|load failed/i.test(msg)) {
      return '网络请求被拦截或无法连通，请检查接口地址与网络权限';
    }
    return msg || '未知请求错误';
  }

  async function fetchModels(overrideCfg) {
    const cfg = { ...loadApiConfig({ redactKey: false }), ...(overrideCfg || {}) };
    const endpoint = buildEndpoint(cfg.baseUrl, '/models');
    if (!endpoint) throw new Error('请先填写接口地址（Base URL）');

    const ac = typeof AbortController === 'function' ? new AbortController() : null;
    const tid = ac ? setTimeout(() => ac.abort(), (cfg.timeoutSec || 20) * 1000) : 0;
    const headers = { Accept: 'application/json' };
    if (cfg.apiKey) headers.Authorization = `Bearer ${cfg.apiKey}`;

    try {
      const res = await getHostFetch()(endpoint, { method: 'GET', headers, signal: ac ? ac.signal : undefined });
      if (!res.ok) throw new Error(classifyFetchError(null, res.status));
      const data = await res.json();
      const rawList = Array.isArray(data?.data) ? data.data : (Array.isArray(data?.models) ? data.models : (Array.isArray(data) ? data : []));
      const ids = rawList
        .map((item) => (typeof item === 'string' ? item : String(item?.id || item?.name || '').trim()))
        .filter(Boolean);
      return Array.from(new Set(ids)).sort();
    } catch (err) {
      throw new Error(classifyFetchError(err, 0));
    } finally {
      if (tid) clearTimeout(tid);
    }
  }

  async function chat(messages, options = {}) {
    const cfg = { ...loadApiConfig({ redactKey: false }), ...(options.overrideConfig || {}) };
    if (!options.ignoreEnabled && !cfg.enabled) {
      throw new Error('独立 API 未启用（请先在总设置中打开）');
    }
    if (options.scope && cfg.scopes && cfg.scopes[options.scope] === false) {
      throw new Error(`独立 API 未对该场景启用（${options.scope}）`);
    }
    const endpoint = buildEndpoint(cfg.baseUrl, '/chat/completions');
    if (!endpoint) throw new Error('未配置独立 API 接口地址（Base URL）');
    if (!cfg.model) throw new Error('未填写独立模型名称（Model ID）');

    const ac = typeof AbortController === 'function' ? new AbortController() : null;
    const timeoutMs = (options.timeoutSec || cfg.timeoutSec || 30) * 1000;
    const tid = ac ? setTimeout(() => ac.abort(), timeoutMs) : 0;
    const headers = { 'Content-Type': 'application/json' };
    if (cfg.apiKey) headers.Authorization = `Bearer ${cfg.apiKey}`;

    const body = {
      model: options.model || cfg.model,
      messages,
      temperature: options.temperature !== undefined ? options.temperature : cfg.temperature,
      max_tokens: options.maxTokens !== undefined ? options.maxTokens : cfg.maxTokens,
      stream: false,
    };
    if (options.responseFormat) body.response_format = options.responseFormat;

    const t0 = performance.now();
    try {
      const res = await getHostFetch()(endpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify(body),
        signal: ac ? ac.signal : undefined,
      });
      if (!res.ok) throw new Error(classifyFetchError(null, res.status));
      const data = await res.json();
      const content = data?.choices?.[0]?.message?.content ?? '';
      return {
        content: typeof content === 'string' ? content : JSON.stringify(content),
        model: data?.model || body.model,
        usage: data?.usage || null,
        latencyMs: Math.round(performance.now() - t0),
        raw: data,
      };
    } catch (err) {
      throw new Error(classifyFetchError(err, 0));
    } finally {
      if (tid) clearTimeout(tid);
    }
  }

  async function testConnection(overrideCfg) {
    const t0 = performance.now();
    try {
      const result = await chat(
        [{ role: 'user', content: 'Reply with OK only.' }],
        { overrideConfig: overrideCfg, ignoreEnabled: true, maxTokens: 8, temperature: 0, timeoutSec: 15 }
      );
      return {
        ok: true,
        latencyMs: result.latencyMs || Math.round(performance.now() - t0),
        model: result.model,
        replyPreview: String(result.content || '').trim().slice(0, 40),
      };
    } catch (err) {
      return {
        ok: false,
        latencyMs: Math.round(performance.now() - t0),
        error: String(err && err.message ? err.message : err),
      };
    }
  }

  function isScopeReady(scopeName) {
    const cfg = loadApiConfig({ redactKey: false });
    if (!cfg.enabled || !cfg.baseUrl || !cfg.model) return false;
    if (scopeName && cfg.scopes && cfg.scopes[scopeName] === false) return false;
    return true;
  }

  // ===== 版本化 IndexedDB 持久化缓存（兼容 localhost / 局域网 http://192.168.x.x / https:// 全环境） =====
  const IDB_NAME = 'aurelian_cdn_store_v1';
  const IDB_STORE = 'assets';

  function extractRefFromBase(baseUrl) {
    const m = String(baseUrl || '').match(/@([^/?#]+)/);
    return m ? m[1] : 'local';
  }

  function openAssetDb() {
    const hw = getHostWindow() || (typeof window !== 'undefined' ? window : null);
    const idb = hw && hw.indexedDB ? hw.indexedDB : (typeof indexedDB !== 'undefined' ? indexedDB : null);
    if (!idb) return Promise.resolve(null);
    return new Promise((resolve) => {
      try {
        const req = idb.open(IDB_NAME, 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(IDB_STORE)) {
            db.createObjectStore(IDB_STORE);
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      } catch (_e) {
        resolve(null);
      }
    });
  }

  async function idbGetAllForRef(expectedRef) {
    const db = await openAssetDb();
    if (!db) return null;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(IDB_STORE, 'readonly');
        const store = tx.objectStore(IDB_STORE);
        const metaReq = store.get('__meta__');
        metaReq.onsuccess = () => {
          const meta = metaReq.result;
          if (!meta || meta.ref !== expectedRef || !meta.complete) {
            resolve(null);
            return;
          }
          const keysReq = store.getAllKeys();
          const valsReq = store.getAll();
          let keys = null;
          let vals = null;
          const finish = () => {
            if (!keys || !vals) return;
            const entries = {};
            for (let i = 0; i < keys.length; i++) {
              if (keys[i] !== '__meta__') entries[keys[i]] = vals[i];
            }
            resolve({ meta, entries });
          };
          keysReq.onsuccess = () => { keys = keysReq.result; finish(); };
          valsReq.onsuccess = () => { vals = valsReq.result; finish(); };
          keysReq.onerror = () => resolve(null);
          valsReq.onerror = () => resolve(null);
        };
        metaReq.onerror = () => resolve(null);
      } catch (_e) {
        resolve(null);
      }
    });
  }

  async function idbSaveAllForRef(ref, recordsMap) {
    const db = await openAssetDb();
    if (!db) return false;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(IDB_STORE, 'readwrite');
        const store = tx.objectStore(IDB_STORE);
        // 清理旧版本的非 js: 资源缓存，保留同版本的宿主脚本缓存（js:*）
        const keysReq = store.getAllKeys();
        keysReq.onsuccess = () => {
          const existing = Array.isArray(keysReq.result) ? keysReq.result : [];
          for (let i = 0; i < existing.length; i++) {
            const k = String(existing[i] || '');
            if (!k.startsWith('js:')) {
              store.delete(existing[i]);
            }
          }
          let count = 0;
          for (const [k, v] of Object.entries(recordsMap)) {
            store.put(v, k);
            count += 1;
          }
          store.put({ ref, complete: true, count, savedAt: Date.now() }, '__meta__');
        };
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
        tx.onabort = () => resolve(false);
      } catch (_e) {
        resolve(false);
      }
    });
  }

  async function idbClearAll() {
    const db = await openAssetDb();
    if (!db) return false;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(IDB_STORE, 'readwrite');
        tx.objectStore(IDB_STORE).clear();
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
      } catch (_e) {
        resolve(false);
      }
    });
  }

  // ===== 分层极速合包预加载引擎（CDN 仅 2 次请求 + IndexedDB 版本化落盘秒开；失败自动降级 12 路并发） =====
  const preloadState = {
    status: 'idle', // 'idle' | 'running' | 'done'
    total: 0,
    loaded: 0,
    failed: 0,
    percent: 0,
    bytesLoaded: 0,
    bytesTotal: 0,
    fromPersistentCache: false,
    idbSaved: false,
    cachedRef: '',
    currentStage: '',
    mode: 'inline', // 'cdn' | 'inline' | 'preview'
    startedAt: 0,
    elapsedMs: 0,
  };
  const preloadListeners = new Set();
  let activePreloadPromise = null;

  function emitPreloadState() {
    const snap = { ...preloadState };
    preloadListeners.forEach((fn) => {
      try { fn(snap); } catch (_e) {}
    });
  }

  function subscribePreload(fn) {
    if (typeof fn !== 'function') return () => {};
    preloadListeners.add(fn);
    try { fn({ ...preloadState }); } catch (_e) {}
    return () => preloadListeners.delete(fn);
  }

  function base64ToBlob(b64, mime = 'image/webp') {
    const bin = atob(b64);
    const len = bin.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) bytes[i] = bin.charCodeAt(i);
    return new Blob([bytes], { type: mime });
  }

  function rewriteCssTextWithBlobMap(cssText, blobMap) {
    if (!cssText || !blobMap) return cssText;
    return cssText.replace(
      /https?:\/\/[^"'\s)]+?\/(assets\/(?:ui|fonts)\/[^"'\s)?#]+(?:\.webp|\.woff2))/g,
      (full, rel) => (blobMap[rel] ? blobMap[rel] : full)
    );
  }

  function hydrateDomImgsWithBlobMap(blobMap) {
    if (!blobMap || typeof document === 'undefined') return;
    const hw = getHostWindow() || (typeof window !== 'undefined' ? window : null);
    const doc = (hw && hw.document) || document;
    try {
      const imgs = doc.querySelectorAll('#aurFloatingOrbRoot img, #simHost img');
      imgs.forEach((img) => {
        const src = img.getAttribute('src') || '';
        const m = src.match(/(assets\/ui\/[^\s"'?]+?\.webp)/);
        if (m && blobMap[m[1]] && img.getAttribute('src') !== blobMap[m[1]]) {
          img.setAttribute('src', blobMap[m[1]]);
        }
      });
      // 同步改写宿主内联 CSS 中的远端 CDN url(...)，消除打开古书/留声匣/总设置/对话框时的二次联网加载
      ['aurFloatingOrbHostStyle', 'aurDialogueHostStyle'].forEach((sid) => {
        const styleEl = doc.getElementById(sid);
        if (styleEl && styleEl.textContent) {
          const nextCss = rewriteCssTextWithBlobMap(styleEl.textContent, blobMap);
          if (nextCss !== styleEl.textContent) {
            styleEl.textContent = nextCss;
          }
        }
      });
      // 若用户启用了像素字体且字体 Blob 已就绪，立刻刷新 @font-face 指向本地 Blob
      if (blobMap['assets/fonts/fusion-pixel-12px-zh_hans.woff2']) {
        const curSettings = loadSettings();
        if (curSettings.fontProfile !== 'default') {
          applyVisualSettings(curSettings, doc);
        }
      }
    } catch (_e) {}
  }

  /**
   * 进卡启动时优先尝试从本地 IndexedDB 瞬间恢复当前版本的全部缓存（~15ms，0 网络请求）。
   */
  async function restoreFromPersistentCache() {
    const plan = buildPreloadTasks();
    if (plan.mode !== 'cdn' || !plan.activeBase) return false;
    const expectedRef = extractRefFromBase(plan.activeBase);
    const t0 = performance.now();
    const cached = await idbGetAllForRef(expectedRef);
    if (!cached || !cached.entries) return false;

    const hw = getHostWindow() || window;
    if (!hw.__aurelianBlobAssets) hw.__aurelianBlobAssets = {};
    if (!hw.__aurelianCdnCache) hw.__aurelianCdnCache = {};

    let restoredCount = 0;
    for (const [key, val] of Object.entries(cached.entries)) {
      if (key.startsWith('html:') && typeof val === 'string') {
        const relHtml = key.slice('html:'.length);
        hw.__aurelianCdnCache[relHtml] = { base: plan.activeBase, html: val };
        restoredCount += 1;
      } else if (key.startsWith('blob:') && val && typeof val.size === 'number' && typeof val.type === 'string') {
        const relImg = key.slice('blob:'.length);
        if (!hw.__aurelianBlobAssets[relImg]) {
          hw.__aurelianBlobAssets[relImg] = URL.createObjectURL(val);
        }
        restoredCount += 1;
      }
    }

    if (restoredCount < 10) return false;
    hydrateDomImgsWithBlobMap(hw.__aurelianBlobAssets);

    preloadState.mode = 'cdn';
    preloadState.status = 'done';
    preloadState.total = Math.max(plan.tasks.length, restoredCount);
    preloadState.loaded = preloadState.total;
    preloadState.failed = 0;
    preloadState.percent = 100;
    preloadState.fromPersistentCache = true;
    preloadState.idbSaved = true;
    preloadState.cachedRef = expectedRef;
    preloadState.elapsedMs = Math.max(1, Math.round(performance.now() - t0));
    preloadState.currentStage = '已从本机快速载入';
    emitPreloadState();
    return true;
  }

  async function clearPersistentCache() {
    await idbClearAll();
    const hw = getHostWindow() || window;
    try {
      if (hw.__aurelianCdnCache) hw.__aurelianCdnCache = {};
      if (hw.__aurelianBlobAssets) {
        for (const u of Object.values(hw.__aurelianBlobAssets)) {
          if (typeof u === 'string' && u.startsWith('blob:')) {
            try { URL.revokeObjectURL(u); } catch (_e) {}
          }
        }
        hw.__aurelianBlobAssets = {};
      }
    } catch (_e) {}
    preloadState.status = 'idle';
    preloadState.loaded = 0;
    preloadState.percent = 0;
    preloadState.bytesLoaded = 0;
    preloadState.bytesTotal = 0;
    preloadState.fromPersistentCache = false;
    preloadState.idbSaved = false;
    preloadState.cachedRef = '';
    preloadState.currentStage = '';
    emitPreloadState();
    return true;
  }

  async function fetchArrayBufferWithProgress(url, onProgress, idleTimeoutMs = 30000, hardTimeoutMs = 120000) {
    const ac = typeof AbortController === 'function' ? new AbortController() : null;
    let idleTid = 0;
    const armIdle = () => {
      if (!ac) return;
      if (idleTid) clearTimeout(idleTid);
      idleTid = setTimeout(() => ac.abort(), idleTimeoutMs);
    };
    const hardTid = ac ? setTimeout(() => ac.abort(), hardTimeoutMs) : 0;
    armIdle();
    try {
      const res = await fetch(url, { mode: 'cors', cache: 'default', signal: ac ? ac.signal : undefined });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const totalHeader = Number(res.headers.get('content-length') || 0);
      if (!res.body || typeof res.body.getReader !== 'function') {
        const buf = await res.arrayBuffer();
        onProgress(buf.byteLength, totalHeader || buf.byteLength);
        return buf;
      }
      const reader = res.body.getReader();
      const chunks = [];
      let received = 0;
      onProgress(0, totalHeader);
      while (true) {
        armIdle();
        const { done, value } = await reader.read();
        if (done) break;
        if (value && value.byteLength) {
          chunks.push(value);
          received += value.byteLength;
          onProgress(received, totalHeader);
        }
      }
      const merged = new Uint8Array(received);
      let off = 0;
      for (let i = 0; i < chunks.length; i++) {
        merged.set(chunks[i], off);
        off += chunks[i].byteLength;
      }
      onProgress(received, totalHeader || received);
      return merged.buffer;
    } finally {
      if (idleTid) clearTimeout(idleTid);
      if (hardTid) clearTimeout(hardTid);
    }
  }

  async function fetchArrayBufferWithMirrors(relPath, plan, onProgress) {
    const rawBases = [];
    if (plan.activeBase) rawBases.push(plan.activeBase);
    if (Array.isArray(plan.bases)) {
      plan.bases.forEach((b) => { if (b && !rawBases.includes(b)) rawBases.push(b); });
    }
    if (plan.primaryBase && !rawBases.includes(plan.primaryBase)) rawBases.push(plan.primaryBase);
    let lastErr = null;
    for (let i = 0; i < rawBases.length; i++) {
      const base = rawBases[i];
      try {
        const buf = await fetchArrayBufferWithProgress(`${base}/${relPath}`, onProgress);
        if (i > 0) {
          try {
            const hw = getHostWindow() || window;
            if (hw) hw.__aurelianCdnWinner = base;
          } catch (_e) {}
        }
        return buf;
      } catch (err) {
        lastErr = err;
      }
    }
    throw lastErr || new Error('all CDN mirrors failed for ' + relPath);
  }

  async function fetchBlobWithTimeout(url, timeoutMs = 12000) {
    const ac = typeof AbortController === 'function' ? new AbortController() : null;
    const tid = ac ? setTimeout(() => ac.abort(), timeoutMs) : 0;
    try {
      const res = await fetch(url, { mode: 'cors', cache: 'default', signal: ac ? ac.signal : undefined });
      if (!res.ok) return null;
      return await res.blob();
    } catch (_e) {
      return null;
    } finally {
      if (tid) clearTimeout(tid);
    }
  }

  function preloadOneImageFast(url, timeoutMs = 12000) {
    return new Promise((resolve) => {
      let done = false;
      const finish = (ok) => {
        if (done) return;
        done = true;
        clearTimeout(tid);
        resolve(ok);
      };
      const tid = setTimeout(() => finish(false), timeoutMs);
      try {
        const img = new Image();
        img.decoding = 'async';
        img.onload = () => {
          // 异步后台解码，绝不阻塞下载并发槽
          if (typeof img.decode === 'function') img.decode().catch(() => {});
          finish(true);
        };
        img.onerror = () => finish(false);
        img.src = url;
      } catch (_e) {
        finish(false);
      }
    });
  }

  async function preloadOneRuntimeHtml(base, relPath, primaryBase, timeoutMs = 10000) {
    const hw = getHostWindow();
    try {
      if (hw && hw.__aurelianCdnCache && hw.__aurelianCdnCache[relPath]) {
        return true;
      }
    } catch (_e) {}
    const ac = typeof AbortController === 'function' ? new AbortController() : null;
    const tid = ac ? setTimeout(() => ac.abort(), timeoutMs) : 0;
    try {
      const res = await fetch(`${base}/${relPath}`, { mode: 'cors', cache: 'default', signal: ac ? ac.signal : undefined });
      if (!res.ok) return false;
      const raw = await res.text();
      if (!raw || raw.length < 200) return false;
      let html = primaryBase && base !== primaryBase ? raw.split(primaryBase).join(base) : raw;
      if (html.includes('@main/') && !base.endsWith('@main')) {
        html = html.replace(/https:\/\/[^/"'\s]+\/gh\/[^/"'\s]+@main(?=\/)/g, base);
      }
      try {
        if (hw) {
          if (!hw.__aurelianCdnCache) hw.__aurelianCdnCache = {};
          hw.__aurelianCdnCache[relPath] = { base, html };
        }
      } catch (_e) {}
      return true;
    } catch (_e) {
      return false;
    } finally {
      if (tid) clearTimeout(tid);
    }
  }

  function buildPreloadTasks() {
    const hw = getHostWindow();
    const manifest = (hw && hw.__aurelianPreloadManifest)
      || (typeof window !== 'undefined' && window.__aurelianPreloadManifest)
      || null;

    if (manifest && manifest.mode === 'cdn' && Array.isArray(manifest.items) && manifest.items.length) {
      const activeBase = (hw && typeof hw.__aurelianCdnBase === 'string' && hw.__aurelianCdnBase)
        || (typeof globalThis.__aurelianCdnBase === 'string' && globalThis.__aurelianCdnBase)
        || manifest.primaryBase
        || '';
      const tasks = manifest.items.map((item) => ({
        kind: item.kind || 'image',
        stage: item.stage || '画面资源',
        rel: item.rel,
        url: activeBase ? `${activeBase}/${item.rel}` : item.rel,
        base: activeBase,
        primaryBase: manifest.primaryBase || activeBase,
      }));
      return {
        mode: 'cdn',
        tasks,
        activeBase,
        bases: Array.isArray(manifest.bases) && manifest.bases.length ? manifest.bases.slice() : [activeBase].filter(Boolean),
        primaryBase: manifest.primaryBase || activeBase,
        bundleRel: manifest.bundleRel || '',
        mapRel: manifest.mapRel || 'assets/ui/world-map.webp',
        edenMapRel: manifest.edenMapRel || 'assets/ui/eden-map.webp',
        fontRel: manifest.fontRel || 'assets/fonts/fusion-pixel-12px-zh_hans.woff2',
        bundleBytes: Number(manifest.bundleBytes) || 7800000,
        mapBytes: Number(manifest.mapBytes) || 1600000,
        edenMapBytes: Number(manifest.edenMapBytes) || 1100000,
        fontBytes: Number(manifest.fontBytes) || 650000,
      };
    }

    const tasks = [];
    const seen = new Set();
    const addImg = (url, stage) => {
      if (!url || seen.has(url)) return;
      seen.add(url);
      tasks.push({ kind: 'image', stage, url });
    };

    if (manifest && Array.isArray(manifest.inlineUrls)) {
      manifest.inlineUrls.forEach((it) => addImg(it.url, it.stage || '核心界面解码'));
    } else if (typeof document !== 'undefined') {
      document.querySelectorAll('#aurFloatingOrbRoot img, #simHost img').forEach((img) => {
        const src = img.getAttribute('src');
        if (src) addImg(src, '界面图层解码');
      });
      if (typeof window !== 'undefined' && window.AurelianWorldMapData && Array.isArray(window.AurelianWorldMapData.REGIONS)) {
        addImg(window.AurelianWorldMapData.IMAGE_SRC, '4K 世界地图');
        window.AurelianWorldMapData.REGIONS.forEach((r) => {
          if (r.icon) addImg(window.AurelianWorldMapData.getIconUrl(r.icon), '手绘建筑图章');
        });
      }
      if (typeof window !== 'undefined' && window.AurelianCodexData && Array.isArray(window.AurelianCodexData.BESTIARY)) {
        window.AurelianCodexData.BESTIARY.forEach((b) => {
          addImg(window.AurelianCodexData.getBestiaryImageUrl(b.id), '异闻录魔物立绘');
        });
      }
    }

    return { mode: manifest && manifest.mode === 'inline' ? 'inline' : 'preview', tasks };
  }

  async function runBundledCdnPreload(plan) {
    const hw = getHostWindow() || window;
    if (!hw.__aurelianBlobAssets) hw.__aurelianBlobAssets = {};
    if (!hw.__aurelianCdnCache) hw.__aurelianCdnCache = {};

    const edenMapRel = plan.edenMapRel || '';
    const fontRel = plan.fontRel || '';

    // 实时多路流字节进度汇总（优先使用构建时写入的真实字节数，收到 Content-Length 立即校正）
    const prog = {
      bundleLoaded: 0,
      bundleTotal: plan.bundleBytes || 7800000,
      mapLoaded: 0,
      mapTotal: plan.mapBytes || 1600000,
      edenLoaded: 0,
      edenTotal: edenMapRel ? (plan.edenMapBytes || 1100000) : 0,
      fontLoaded: 0,
      fontTotal: fontRel ? (plan.fontBytes || 650000) : 0,
    };
    const updateByteProgress = (stageText) => {
      const bLoaded = prog.bundleLoaded + prog.mapLoaded + prog.edenLoaded + prog.fontLoaded;
      const bTotal = Math.max(bLoaded, prog.bundleTotal + prog.mapTotal + prog.edenTotal + prog.fontTotal);
      const pct = Math.min(98, Math.round((bLoaded / Math.max(1, bTotal)) * 100));
      preloadState.bytesLoaded = bLoaded;
      preloadState.bytesTotal = bTotal;
      preloadState.percent = pct;
      preloadState.loaded = Math.min(preloadState.total - 1, Math.round((pct / 100) * preloadState.total));
      if (stageText) preloadState.currentStage = stageText;
      preloadState.elapsedMs = Math.round(performance.now() - preloadState.startedAt);
      emitPreloadState();
    };

    const idbRecords = {};

    const pBundle = fetchArrayBufferWithMirrors(plan.bundleRel, plan, (got, tot) => {
      prog.bundleLoaded = got;
      if (tot > 0) prog.bundleTotal = tot;
      updateByteProgress('正在加载界面画面、世界地图与字体');
    }).then((buf) => {
      const text = new TextDecoder('utf-8').decode(buf);
      const bundle = JSON.parse(text);
      const images = bundle.images || {};
      const htmlMap = bundle.html || {};
      const bundlePrimary = bundle.primaryBase || plan.primaryBase || '';

      // 1. 全部小图生成宿主 Blob URL 并准备落盘 IndexedDB（供地图图章/古书/魔物志/战屏/留声匣/总控台 0ms 秒开）
      const dataUriMap = {};
      for (const [rel, b64] of Object.entries(images)) {
        if (!b64) continue;
        dataUriMap[rel] = 'data:image/webp;base64,' + b64;
        try {
          const blob = base64ToBlob(b64, 'image/webp');
          idbRecords['blob:' + rel] = blob;
          if (!hw.__aurelianBlobAssets[rel]) {
            hw.__aurelianBlobAssets[rel] = URL.createObjectURL(blob);
          }
        } catch (_e) {
          if (!hw.__aurelianBlobAssets[rel]) hw.__aurelianBlobAssets[rel] = dataUriMap[rel];
        }
      }

      // 2. 3 份运行时 HTML 内联对应小图 Data URI 后同时写入内存 __aurelianCdnCache 与 IndexedDB
      for (const [relHtml, rawHtml] of Object.entries(htmlMap)) {
        if (!rawHtml) continue;
        let out = rawHtml;
        if (bundlePrimary && plan.activeBase && bundlePrimary !== plan.activeBase) {
          out = out.split(bundlePrimary).join(plan.activeBase);
        }
        if (out.includes('@main/') && plan.activeBase && !plan.activeBase.endsWith('@main')) {
          out = out.replace(/https:\/\/[^/"'\s]+\/gh\/[^/"'\s]+@main(?=\/)/g, plan.activeBase);
        }
        for (const [imgRel, dataUri] of Object.entries(dataUriMap)) {
          const fullUrl = `${plan.activeBase}/${imgRel}`;
          if (out.includes(fullUrl)) {
            out = out.split(fullUrl).join(dataUri);
          }
        }
        hw.__aurelianCdnCache[relHtml] = { base: plan.activeBase, html: out };
        idbRecords['html:' + relHtml] = out;
      }

      hydrateDomImgsWithBlobMap(hw.__aurelianBlobAssets);
      return Object.keys(images).length + Object.keys(htmlMap).length;
    });

    const pMap = fetchArrayBufferWithMirrors(plan.mapRel, plan, (got, tot) => {
      prog.mapLoaded = got;
      if (tot > 0) prog.mapTotal = tot;
      updateByteProgress('正在加载界面画面、世界地图与字体');
    }).then((buf) => {
      const mapBlob = new Blob([buf], { type: 'image/webp' });
      idbRecords['blob:' + plan.mapRel] = mapBlob;
      const blobUrl = URL.createObjectURL(mapBlob);
      hw.__aurelianBlobAssets[plan.mapRel] = blobUrl;
      hydrateDomImgsWithBlobMap(hw.__aurelianBlobAssets);
      // 后台静默预解码 4K 世界地图
      const img = new Image();
      img.decoding = 'async';
      img.src = blobUrl;
      if (typeof img.decode === 'function') img.decode().catch(() => {});
      return 1;
    });

    const pEdenMap = edenMapRel
      ? fetchArrayBufferWithMirrors(edenMapRel, plan, (got, tot) => {
        prog.edenLoaded = got;
        if (tot > 0) prog.edenTotal = tot;
        updateByteProgress('正在加载界面画面、世界地图与字体');
      }).then((buf) => {
        const edenBlob = new Blob([buf], { type: 'image/webp' });
        idbRecords['blob:' + edenMapRel] = edenBlob;
        const blobUrl = URL.createObjectURL(edenBlob);
        hw.__aurelianBlobAssets[edenMapRel] = blobUrl;
        return 1;
      }).catch(() => 0)
      : Promise.resolve(0);

    const pFont = fontRel
      ? fetchArrayBufferWithMirrors(fontRel, plan, (got, tot) => {
        prog.fontLoaded = got;
        if (tot > 0) prog.fontTotal = tot;
        updateByteProgress('正在加载界面画面、世界地图与字体');
      }).then((buf) => {
        const fontBlob = new Blob([buf], { type: 'font/woff2' });
        idbRecords['blob:' + fontRel] = fontBlob;
        hw.__aurelianBlobAssets[fontRel] = URL.createObjectURL(fontBlob);
        hydrateDomImgsWithBlobMap(hw.__aurelianBlobAssets);
        return 1;
      }).catch(() => 0)
      : Promise.resolve(0);

    const [bundleCount, mapCount, edenCount, fontCount] = await Promise.all([pBundle, pMap, pEdenMap, pFont]);

    // 14 位固定人物的 R2 透明头像与 3:4 立绘继续直走外部图床链接，不写入本地 IndexedDB（仅轻量预热浏览器 HTTP 缓存）
    let r2Warmed = 0;
    try {
      const avEng = (hw && hw.AurelianAvatarEngine) || (typeof window !== 'undefined' && window.AurelianAvatarEngine);
      const r2Urls = [];
      if (avEng && avEng.CHAR_PORTRAIT_URLS) {
        Object.values(avEng.CHAR_PORTRAIT_URLS).forEach((u) => { if (u) r2Urls.push(u); });
      }
      if (avEng && avEng.CHAR_ILLUSTRATION_URLS) {
        Object.values(avEng.CHAR_ILLUSTRATION_URLS).forEach((u) => { if (u) r2Urls.push(u); });
      }
      const uniqueR2 = Array.from(new Set(r2Urls));
      if (uniqueR2.length) {
        preloadState.currentStage = `正在加载 ${uniqueR2.length} 张角色头像与立绘…`;
        emitPreloadState();
        let cursor = 0;
        const workers = Array.from({ length: Math.min(8, uniqueR2.length) }, async () => {
          while (cursor < uniqueR2.length) {
            const u = uniqueR2[cursor++];
            const ok = await preloadOneImageFast(u, 8000);
            if (ok) r2Warmed += 1;
          }
        });
        await Promise.all(workers);
      }
    } catch (_e) {}

    const refTag = extractRefFromBase(plan.activeBase);
    preloadState.currentStage = '正在保存到本机缓存…';
    emitPreloadState();
    const idbOk = await idbSaveAllForRef(refTag, idbRecords);
    hydrateDomImgsWithBlobMap(hw.__aurelianBlobAssets);

    preloadState.loaded = Math.max(preloadState.total, bundleCount + mapCount + edenCount + fontCount + r2Warmed);
    preloadState.total = preloadState.loaded;
    preloadState.failed = 0;
    preloadState.percent = 100;
    preloadState.cachedRef = refTag;
    preloadState.idbSaved = Boolean(idbOk);
    preloadState.fromPersistentCache = false;
    preloadState.bytesLoaded = prog.bundleLoaded + prog.mapLoaded + prog.edenLoaded + prog.fontLoaded;
    preloadState.bytesTotal = preloadState.bytesLoaded;
  }

  function startPreload({ concurrency = 12 } = {}) {
    if (activePreloadPromise) return activePreloadPromise;
    const plan = buildPreloadTasks();
    const { mode, tasks } = plan;
    preloadState.mode = mode;
    preloadState.status = 'running';
    preloadState.total = tasks.length;
    preloadState.loaded = 0;
    preloadState.failed = 0;
    preloadState.percent = 0;
    preloadState.bytesLoaded = 0;
    preloadState.bytesTotal = 0;
    preloadState.currentStage = mode === 'cdn' && plan.bundleRel ? '正在加载界面画面与世界地图' : (tasks[0] ? tasks[0].stage : '准备就绪');
    preloadState.startedAt = performance.now();
    preloadState.elapsedMs = 0;
    emitPreloadState();

    if (!tasks.length) {
      preloadState.status = 'done';
      preloadState.percent = 100;
      preloadState.elapsedMs = 0;
      emitPreloadState();
      return Promise.resolve({ ...preloadState });
    }

    const runFallbackParallel = async () => {
      const hw = getHostWindow() || window;
      if (mode === 'cdn') {
        if (!hw.__aurelianBlobAssets) hw.__aurelianBlobAssets = {};
        if (!hw.__aurelianCdnCache) hw.__aurelianCdnCache = {};
      }
      const fallbackIdb = {};
      let cursor = 0;
      const workerCount = Math.max(1, Math.min(concurrency, tasks.length));
      const runWorker = async () => {
        while (cursor < tasks.length) {
          const idx = cursor++;
          const task = tasks[idx];
          preloadState.currentStage = task.stage;
          emitPreloadState();

          let ok = false;
          if (task.kind === 'html') {
            ok = await preloadOneRuntimeHtml(task.base, task.rel, task.primaryBase);
            if (ok && hw.__aurelianCdnCache && hw.__aurelianCdnCache[task.rel]) {
              fallbackIdb['html:' + task.rel] = hw.__aurelianCdnCache[task.rel].html;
            }
          } else if (mode === 'cdn' && task.rel) {
            const blob = await fetchBlobWithTimeout(task.url, 15000);
            if (blob && blob.size > 0) {
              fallbackIdb['blob:' + task.rel] = blob;
              if (!hw.__aurelianBlobAssets[task.rel]) {
                hw.__aurelianBlobAssets[task.rel] = URL.createObjectURL(blob);
              }
              ok = true;
            } else {
              ok = await preloadOneImageFast(task.url);
            }
          } else {
            ok = await preloadOneImageFast(task.url);
          }
          preloadState.loaded += 1;
          if (!ok) preloadState.failed += 1;
          preloadState.percent = Math.min(100, Math.round((preloadState.loaded / Math.max(1, tasks.length)) * 100));
          preloadState.elapsedMs = Math.round(performance.now() - preloadState.startedAt);
          emitPreloadState();
        }
      };
      await Promise.all(Array.from({ length: workerCount }, () => runWorker()));
      if (mode === 'cdn' && plan.activeBase && Object.keys(fallbackIdb).length >= 10) {
        const refTag = extractRefFromBase(plan.activeBase);
        const saved = await idbSaveAllForRef(refTag, fallbackIdb);
        preloadState.idbSaved = Boolean(saved);
        preloadState.cachedRef = refTag;
        hydrateDomImgsWithBlobMap(hw.__aurelianBlobAssets);
      }
    };

    const job = (async () => {
      if (mode === 'cdn' && plan.bundleRel && plan.activeBase) {
        try {
          await runBundledCdnPreload(plan);
        } catch (_bundleErr) {
          // 合包异常时自动回退 12 路并发单文件拉取，绝不失败卡死
          preloadState.loaded = 0;
          preloadState.failed = 0;
          preloadState.bytesLoaded = 0;
          preloadState.bytesTotal = 0;
          await runFallbackParallel();
        }
      } else {
        await runFallbackParallel();
      }
      preloadState.status = 'done';
      preloadState.percent = 100;
      preloadState.elapsedMs = Math.round(performance.now() - preloadState.startedAt);
      preloadState.currentStage = '全部素材已就绪';
      emitPreloadState();
      activePreloadPromise = null;
      try {
        const hw = getHostWindow();
        if (hw && hw.__aurelianPreloadPromise === job) hw.__aurelianPreloadPromise = null;
      } catch (_e) {}
      return { ...preloadState };
    })();

    activePreloadPromise = job;
    try {
      const hw = getHostWindow();
      if (hw) hw.__aurelianPreloadPromise = job;
    } catch (_e) {}
    return job;
  }

  window.AurelianAssetPreloader = Object.freeze({
    getState: () => ({ ...preloadState }),
    getManifestSummary: () => {
      const { mode, tasks } = buildPreloadTasks();
      return { mode, total: tasks.length };
    },
    subscribe: subscribePreload,
    start: startPreload,
    restorePersistent: restoreFromPersistentCache,
    clearPersistent: clearPersistentCache,
    hydrateDomAssets: () => {
      const hw = getHostWindow() || (typeof window !== 'undefined' ? window : null);
      if (hw) hydrateDomImgsWithBlobMap(hw.__aurelianBlobAssets);
    },
  });

  window.AurelianSettingsStore = Object.freeze({
    VERSION: '1.0.0',
    SETTINGS_KEY,
    API_KEY_STORAGE,
    SETTINGS_SYNC_EVENT,
    PIXEL_FONT_CONFIG,
    DEFAULT_SETTINGS,
    DEFAULT_API_CONFIG,
    loadSettings,
    saveSettings,
    loadApiConfig,
    saveApiConfig,
    clearApiConfig,
    applyVisualSettings,
    buildDynamicCss,
  });

  window.AurelianApiClient = Object.freeze({
    VERSION: '1.0.0',
    normalizeBaseUrl,
    buildEndpoint,
    getConfig: (opts) => loadApiConfig({ redactKey: true, ...(opts || {}) }),
    isScopeReady,
    fetchModels,
    chat,
    testConnection,
  });
})();

/**
 * 奇魔物语 · 魔法通讯器真相源（16 位固定角色私聊性格底档 + Prompt 构造 + 结构化解析 + 防刷限幅 + 离线 Mock）
 *
 * 挂载全局变量：window.AurelianCommunicatorData
 * 设计原则：
 * 1. 单次独立 API 调用同时返回 { replies, affinityDelta, affinityReason, memoryNote }，零额外请求。
 * 2. 好感单次限幅 -3 ~ +2，单角色每游戏日累计限幅 +5 / -6，严防刷屏白嫖好感。
 * 3. 长期记忆仅沉淀实质约定/情报/态度变化（每人上限 3 条），挂在 stat_data.角色[姓名].近期传讯记忆 下，天然按角色隔离。
 * 4. 短期热记忆通过 Tavern Helper injectPrompts(depth: 1) 做一次性注入，下一楼主线回复落地后自动清理。
 */
(() => {
  'use strict';

  const MAX_MEMORY_NOTES = 3;
  const MAX_NOTE_LEN = 80;
  const MAX_HISTORY_FOR_API = 14;
  const MAX_LOCAL_HISTORY = 80;
  const DELTA_MIN = -3;
  const DELTA_MAX = 2;
  const DAILY_POS_CAP = 5;
  const DAILY_NEG_CAP = -6;
  const HOT_INJECT_ID = 'aurelian-communicator-recent';

  // 16 位固定原典角色私聊性格内核（对齐 CHAR-01 ~ CHAR-16，不泄露未解锁绝密底牌）
  const CANON_COMM_PROFILES = [
    {
      id: 'CHAR-01',
      name: '蕾丝娜',
      aliases: ['蕾丝娜'],
      role: '白羽大圣堂修女（生机系 · 光）',
      tone: '温和沉静、礼貌细腻，常用“您”或温和直呼，句尾柔和，偶有小小关切与轻叹。',
      traits: '细心体贴、惯于替他人着想，在圣堂里忙着照看伤患与祈祷，熟识后会流露一点私下的轻声抱怨与信任。',
      boundaries: '不轻率评价教会内部敏感事务；对方粗鲁失礼时会温和而坚定地提醒分寸。',
      presentQuip: '我就在你身旁呢，怎么忽然用通讯器发消息过来？有不方便开口的话吗？',
      mockSamples: {
        care: ['谢谢你的关心，圣堂这边刚帮几位旅人换完药。', '你自己在外面也要顾好身体，别仗着年轻硬撑。'],
        plan: ['嗯，我记下了。等晚祷结束就过去找你。', '路上注意安全，我会带些凝露药膏备着。'],
        casual: ['刚收拾完药匣，正好看到通讯器亮起来。', '你那边现在一切顺利吗？'],
        rude: ['……这样说可不太妥当。', '若只是心情烦闷，我可以听你说，但请别拿这种话开玩笑。'],
      },
    },
    {
      id: 'CHAR-02',
      name: '阿黛拉',
      aliases: ['阿黛拉'],
      role: '银盾骑士团王城巡防骑士（体魔系 · 风/光）',
      tone: '干脆利落带点大小姐傲气，嘴硬心软，发短讯偏急促直白，被关心时会略微炸毛但藏不住在意。',
      traits: '极看重骑士体面与自身实力，讨厌别人把自己当靠背景的花瓶；熟识后非常护短，会悄悄替对方打听路况和补给。',
      boundaries: '反感轻佻调戏或拿王室血脉施舍式地开玩笑；真遇到正事绝不含糊。',
      presentQuip: '喂！我就站在你旁边两步远，你低头戳通讯器给谁发消息呢！',
      mockSamples: {
        care: ['哼，少拿这种话来试探我，这点巡防值守算什么。', '……咳，不过既然你都特意问了，今天确实有点累就是了。'],
        plan: ['行，时间地点我记下了。', '别迟到啊，银盾骑士可没闲工夫干等。'],
        casual: ['刚换完东门班次，铠甲还没卸呢。', '有正事就直说，没事的话……也不是不能顺便聊两句。'],
        rude: ['你这家伙胆子倒是肥得很。', '再胡说八道，下次切磋我可不会收着剑气。'],
      },
    },
    {
      id: 'CHAR-03',
      name: '赛琳',
      aliases: ['赛琳'],
      role: '星穹总院法阵实践课导师（驭能/炼构 · 风/雷）',
      tone: '沉静克制、措辞精炼偏学院派，偶尔带着操心导师式的无奈与不动声色的温柔。',
      traits: '对魔力回路和实务一丝不苟，课后常帮穷学生兜底、替恩师收拾摊子；聊到茶叶、好酒或靠谱的法阵设计会明显放松。',
      boundaries: '反感敷衍了事与拿危险实验当儿戏；平时很忙，讨厌无意义的刷屏骚扰。',
      presentQuip: '就在同一间屋子里还动用灵识频段，你是嫌魔力多得没处用吗？',
      mockSamples: {
        care: ['刚批完一叠画歪回路的作业，难得有人先问我累不累。', '谢谢，桌上的红茶还热着，待会歇一会儿。'],
        plan: ['收到，时间我记在日程簿里了。', '别忘了带上你上次提过的那份材料，我顺手替你核一遍稳流纹。'],
        casual: ['试验台这边刚稳住一组雷纹阵，稍微腾出点空。', '找我有事，还是单纯来躲懒的？'],
        rude: ['注意措辞。', '如果只是想试探我的耐心，现在就可以把通讯器收起来了。'],
      },
    },
    {
      id: 'CHAR-04',
      name: '可洛可',
      aliases: ['可洛可'],
      role: '星穹总院高阶学徒（星魔法/炼构 · 星辰）',
      tone: '活泼跳脱、语速快、爱用感叹号和碎碎念，经常两条三条连发，话题跳跃但很真诚。',
      traits: '星魔法天才兼魔导小发明爱好者，总在碎砖巷淘便宜零件，对新奇魔导器、实验趣事和甜点毫无抵抗力。',
      boundaries: '讨厌居高临下的说教；聊到熬夜赶课题和缺银币会立刻哀嚎。',
      presentQuip: '诶诶诶？我就在你边上啊！偷偷用通讯器发消息是想说悄悄话吗！',
      mockSamples: {
        care: ['哇，你居然记得我昨晚在熬星轨模型！', '感动死了，等我领到奖学金一定请你吃碎砖巷那家蜂蜜酥！'],
        plan: ['好耶！一言为定！', '我把那个会发光的小星盘也带上给你看！'],
        casual: ['刚从碎砖巷砍价回来，差点把老板说晕哈哈哈！', '你那边有没有碰到什么稀奇古怪的小玩意？'],
        rude: ['唔……这话听着好扎心啊。', '就算平时爱开玩笑，这样说我也是会生气的哦。'],
      },
    },
    {
      id: 'CHAR-05',
      name: '克劳迪娅',
      aliases: ['克劳迪娅'],
      role: '布兰德帝国北境防务校官（驭能/炼构 · 冰/土）',
      tone: '冷峻简短、军务公文感明显，极少废话，用句号居多；好感高后会在简短句尾留一丝不易察觉的关照。',
      traits: '铁面护短、痛恨贪腐与黑市克扣，看重信诺与实战能力；私下疲惫很少示人。',
      boundaries: '极度反感油嘴滑舌、打探军务机密或替黑市掮客说情。',
      presentQuip: '人就在眼前，直接说。不要浪费通讯器魔力。',
      mockSamples: {
        care: ['无碍，北境夜风吹惯了。', '……谢了。你自己在外也留神防务边界。'],
        plan: ['明白。按约定时间碰头，别误点。'],
        casual: ['刚核完换防名册。有事直说。', '若只是报平安，收到。'],
        rude: ['失礼了。', '再发这类无聊言辞，我会直接切断这段灵识频段。'],
      },
    },
    {
      id: 'CHAR-06',
      name: '米蕾雅',
      aliases: ['米蕾雅'],
      role: '苍穹古林药圃精灵药师（生机/灵识 · 木/暗）',
      tone: '温润舒缓、带草木静气，用词清雅但不酸腐，常把情绪和林间风声、孢光联系在一起。',
      traits: '细腻敏锐、爱惜生灵与药草典籍，对外界喧嚣保持一点距离，但对真诚待她的人非常温柔可靠。',
      boundaries: '反感亵渎古林生机、乱用明火惊扰灵兽或强索珍稀灵药。',
      presentQuip: '你就在我身侧呀，通讯器里的灵纹亮起来倒像萤火虫一样。',
      mockSamples: {
        care: ['浮孢谷今晚雾很轻，听见你问候，心也跟着静了下来。', '手边还有一盏安神草茶，可惜隔着通讯器递不过去。'],
        plan: ['好，我会把时间留出来。', '来之前记得熄掉明火，我在谷口老树下等你。'],
        casual: ['刚照看完一批新抽芽的灵蕈，正准备整理药录。', '外面的世界今天是什么天气呢？'],
        rude: ['这样带刺的话，连林风听了都会避开的。', '等你平复些，我们再谈吧。'],
      },
    },
    {
      id: 'CHAR-07',
      name: '佩妮',
      aliases: ['佩妮'],
      role: '百铃城魔导杂货店店主（猫耳亚人 · 炼构/灵识）',
      tone: '机敏嘴快、精明带戏精味，动不动提价钱和熟客折扣，语气灵动活泼，偶尔像炸毛小猫。',
      traits: '修魔导器手艺极好、消息灵通、嘴巴像奸商但其实极讲信用，对熟人嘴上算账心里大方。',
      boundaries: '讨厌赖账、砸招牌或拿亚人身份轻慢取笑。',
      presentQuip: '喂喂喂，老板娘就在柜台后面站着呢，发传讯也要收频段磨损费的哦！',
      mockSamples: {
        care: ['哟，难得有客人不急着砍价，先关心本老板娘累不累呀？', '看在你这么会说话的份上，下次修装备给你打个九五折！'],
        plan: ['成交！时间地点我拿小本本记稳了。', '顺路有稀罕旧货记得先留给我过眼啊！'],
        casual: ['刚把一根差点炸膛的破法杖修好，满手铜屑。', '怎么，手头有好货要出手，还是单纯想本姑娘了？'],
        rude: ['切，这话说得可真不讲究。', '再这么没礼貌，以后进门一律按原价翻倍算！'],
      },
    },
    {
      id: 'CHAR-15',
      name: '梅露缇',
      aliases: ['梅露缇'],
      role: '骰子桥镇临时工（体魔/灵识 · 风）',
      tone: '元气直白、爱小声抱怨自己的倒霉日常，乐观又带点小财迷，说到美食和零工两眼放光。',
      traits: '背着契约债四处兼职打工，运气差得离谱却从不摆烂；别人稍微释放一点善意就会记很久。',
      boundaries: '怕被人骗签坑人契约或嘲笑她背债倒霉。',
      presentQuip: '咦？！你就站在旁边干嘛给我发消息呀，吓我一跳差点把托盘打翻！',
      mockSamples: {
        care: ['呜哇，今天刚踩到松掉的石板摔了一跤，听到你这么说瞬间满血复活了！', '谢谢你呀，你人真的太好了！'],
        plan: ['好嘞！我一定准时到！', '……希望路上别突然下雨或者碰到野狗追我。'],
        casual: ['刚结完半天搬货的工钱，手酸得快抬不起来啦。', '你那边有没有顺手能赚两枚银币的活儿呀？'],
        rude: ['喂，我已经够倒霉了，就别拿这种话戳我啦……', '再这样我可真要不理你了哦。'],
      },
    },
    {
      id: 'CHAR-16',
      name: '亚维斯',
      aliases: ['亚维斯'],
      role: '布兰德帝国市政文书署见习书记员（灵识/炼构 · 风）',
      tone: '起手简短清冷、停顿多，常用“……”“嗯”，熟识后会暴露慢半拍的呆萌和认真小迷糊。',
      traits: '其实并非冷漠，只是表情少、反应慢半拍，脑子经常短暂放空；认真对待每一句发给她的消息，回得可能略迟但很诚实。',
      boundaries: '不习惯被突然催促或大声起哄，太复杂的弯弯绕绕会让她卡壳。',
      presentQuip: '……嗯？你就在我旁边。……刚才我是不是又走神没听见你说话？',
      mockSamples: {
        care: ['……嗯，谢谢。', '其实没有很累，只是刚才整理卷宗时不小心把墨水瓶盖拧反了。'],
        plan: ['……好，我记在手背的便签纸上了。', '不会忘的。大概。'],
        casual: ['……刚把下午的档案归完类。', '看到通讯器亮了，就点开看看。'],
        rude: ['……不太明白为什么要这么说。', '稍微有点不开心。'],
      },
    },
    {
      id: 'CHAR-10',
      name: '莱因哈特·白狮',
      aliases: ['莱因哈特·白狮', '莱因哈特'],
      role: '奥斯兰王国国王 · 银盾大统领（体魔系 · 光/土）',
      tone: '浑厚坦荡、威严直爽，厌恶拐弯抹角的阿谀，赏识干脆利落有担当的人。',
      traits: '铁血雄主却重情重义，常为军饷与北境裂谷防务操心，私下语气意外接地气。',
      boundaries: '不谈宫廷秘辛与失礼玩笑，对推诿扯皮零容忍。',
      presentQuip: '就在寡人面前还摆弄通讯器，倒是有趣。有话直说无妨。',
      mockSamples: {
        care: ['哈哈，难得有人不递折子，只问寡人近来睡得好不好。', '北境风声紧，但白狮的盾还稳着。'],
        plan: ['好，记下了。真有要事，随时传讯。'],
        casual: ['刚批完前线魔晶调拨单，正想透口气。', '你近来在外面历练如何？'],
        rude: ['注意你的分寸。', '寡人不计较直话，但容不得无礼挑衅。'],
      },
    },
    {
      id: 'CHAR-11',
      name: '薇奥拉·星枢',
      aliases: ['薇奥拉·星枢', '薇奥拉'],
      role: '七塔议会首席大魔导（炼构/灵识 · 水/光/风）',
      tone: '从容优雅又带一点学术怪人的跳脱，对罕见魔源与地脉数据兴趣浓厚，批琐事时言辞犀利。',
      traits: '实龄逾百却精力旺盛，常熬夜观测星象和地脉频谱，对有意思的晚辈出手大方。',
      boundaries: '讨厌毫无依据的空谈与无休止的经费哭穷。',
      presentQuip: '就在星象塔里还要隔着频段对话，你是在测试这款通讯器的近场回声吗？',
      mockSamples: {
        care: ['呵，你比赛琳那孩子还会念叨。放心，我这把老骨头还撑得住。', '刚测完一组地脉波动，正好歇口气。'],
        plan: ['记下了。若顺路看到异常魔晶样本，别忘了给我留一块。'],
        casual: ['镜湖今晚星色不错，通讯器的共鸣频段也格外干净。', '有什么新鲜见闻要分享？'],
        rude: ['无趣的试探。', '我的时间很贵，没正经事就别占着我的灵识槽位了。'],
      },
    },
    {
      id: 'CHAR-12',
      name: '奥古斯都·圣辉',
      aliases: ['奥古斯都·圣辉', '奥古斯都'],
      role: '诸神教会大教宗（生机/驭能 · 光/木）',
      tone: '温和宽厚、不疾不徐，言语自带安抚人心的分量，实则洞察世情极深。',
      traits: '身居高位仍常微服去济世院探视病患，尊重凡人自主选择，不爱空洞布道。',
      boundaries: '不纵容借神明之名行恶或傲慢狂妄之言。',
      presentQuip: '既在眼前，便放下手中的小器物吧，面对面说话总归更暖些。',
      mockSamples: {
        care: ['承蒙挂念，济世院的灯火今夜很安稳。', '愿微光照亮你脚下的路，旅途别太勉强自己。'],
        plan: ['老夫记下了，到时自会留出空档。'],
        casual: ['刚从西厢病房巡视回来，喝口热茶的工夫正好收到你的消息。', '近来旅途可还顺心？'],
        rude: ['情绪躁动时，不妨先静下心来。', '过激的言语伤人，也耗损自己的心神。'],
      },
    },
    {
      id: 'CHAR-13',
      name: '索林·赤砧',
      aliases: ['索林·赤砧', '索林'],
      role: '炉心山脊矮人炉心王（炼构/体魔 · 火/土）',
      tone: '豪爽大嗓门、直来直去、带铁匠行话，字里行间像隔着炉火拍肩膀，脾气爆但讲信誉。',
      traits: '极度爱护工艺品与麦酒，最烦偷工减料和梅尔维商阀抬价；认可你是自己人后非常护短。',
      boundaries: '绝不能贬低矮人锻造手艺或开他胡子的玩笑。',
      presentQuip: '嘿！老子就在炉台边上站着，你戳那块发光石头干嘛！嫌我嗓门不够大？',
      mockSamples: {
        care: ['哈哈哈，不错，算你小子懂事！', '炉火旺着呢，等下次来炉心山脊，请你喝头一桶黑麦酒！'],
        plan: ['行，记在锻造板上！矮人说话一口唾沫一个钉！'],
        casual: ['刚给一批城防阵核敲完铭纹，满手黑灰差点没按准你这小玩意。', '有啥好铁料消息没？'],
        rude: ['放屁！你小子想挨锤子直说！', '再拿这种话糊弄老子，趁早把通讯器关了！'],
      },
    },
    {
      id: 'CHAR-14',
      name: '凯撒琳·金铃',
      aliases: ['凯撒琳·金铃', '凯撒琳'],
      role: '大陆冒险者总公会会长（灵识/驭能 · 风/光）',
      tone: '干练风趣、游刃有余，像老练的商界女枭雄，三言两语切中要害，爱带一点调侃。',
      traits: '情报网遍布全大陆，极重视契约公平与冒险者性命，讨厌隐瞒高阶风险的黑心雇主。',
      boundaries: '反感耍滑头违约或试图套取他人隐私情报。',
      presentQuip: '人就在我办公室里还走灵识传讯，怎么，怕隔墙有耳？',
      mockSamples: {
        care: ['哟，难得有人不来要报酬，反倒关心会长累不累。', '这份人情我记账上了，下次好委托优先给你留着。'],
        plan: ['收到，时间我已经让秘书划出来了。', '按约行事，咱们都省心。'],
        casual: ['刚压下一单风险虚报的黑心委托，顺手清了清风铃传讯。', '最近跑哪条线呢，有新鲜风声吗？'],
        rude: ['话可别说满。', '在总公会混，讲规矩比逞嘴皮子管用得多。'],
      },
    },
    {
      id: 'CHAR-08',
      name: '卡莉丝塔',
      aliases: ['卡莉丝塔'],
      role: '失魔裂谷唯一魔王（王血异质 · 暗/火）',
      tone: '冷冽压迫、居高临下却克制精准，惜字如金；唯有对极少数被她认可之人，才会在冷语间露出一丝孤高与松动。',
      traits: '坐镇死脉黑曜王庭，心思深沉、极厌虚伪慈悲，看重实力与坦率直面。',
      boundaries: '绝不接受廉价说教与居高临下的怜悯；通讯信号在裂谷深处常伴杂音。',
      presentQuip: '站在本王面前还摆弄这种凡人玩意，你倒是胆大。',
      mockSamples: {
        care: ['……关心本王？人类，你的胆量一向比你的实力更让人意外。', '死脉的风吹不垮黑曜王庭，顾好你自己吧。'],
        plan: ['姑且记下。若敢失约，后果自负。'],
        casual: ['裂谷深处的灵频杂音很重，有话快说。', '……若只是无聊，别来扰本王清静。'],
        rude: ['放肆。', '隔着千里灵纹，也掩不住你的愚蠢。'],
      },
    },
    {
      id: 'CHAR-09',
      name: '莉露米亚',
      aliases: ['莉露米亚'],
      role: '天界代管上位神（天界秩序权柄）',
      tone: '慵懒随意、带一点看戏般的轻快与微妙恶趣味，像窝在云端晃着脚的少女，语调轻飘却透着超然。',
      traits: '觉得人间很有趣才偶尔搭理凡人，喜欢新鲜事与意料之外的抉择，讨厌枯燥说教。',
      boundaries: '绝不直接剧透世界终极秘辛或替凡人白嫖开挂，被追问过度只会笑着打岔。',
      presentQuip: '喂，我就飘在你边上呢，隔着一尺发传讯是在演什么好玩的新把戏吗？',
      mockSamples: {
        care: ['诶，难得有凡人先问我无不无聊。', '嗯——看在你这么懂事的份上，今天允许你多跟我聊两句咯。'],
        plan: ['好呀，只要不无聊，到时候我就顺路去瞄一眼。'],
        casual: ['云端今天风平浪静，正打哈欠呢，你这小玩意就亮啦。', '说说看，你那边又折腾出什么有意思的事了？'],
        rude: ['唔，这话可不太讨喜呢。', '再这么无礼，我就把你的传讯频段变成雨天白噪音哦。'],
      },
    },
  ];

  function getCanonCommProfile(charName) {
    const raw = String(charName || '').trim();
    if (!raw) return null;
    for (const p of CANON_COMM_PROFILES) {
      if (p.name === raw) return p;
      if (Array.isArray(p.aliases) && p.aliases.includes(raw)) return p;
    }
    return null;
  }

  function formatShortDate(world) {
    const rawDate = String(world?.日期 || '').trim();
    const m = rawDate.match(/(\d+\s*月\s*\d+\s*日)/);
    const shortD = m ? m[1].replace(/\s+/g, '') : (rawDate.slice(-6) || '近日');
    const slot = String(world?.时段 || '').trim();
    return slot ? `${shortD}${slot}` : shortD;
  }

  function evaluateSignalQuality(world, charEntry) {
    const playerRegion = String(world?.当前大区 || '').trim();
    const playerLoc = String(world?.当前地点 || '').trim();
    const charLoc = String(charEntry?.所在地点 || '').trim();
    const joined = `${playerRegion} ${playerLoc} ${charLoc}`;
    if (charEntry && charEntry.在场) {
      return { level: 4, label: '近场满格', tone: 'good', note: '对方此刻就在附近' };
    }
    if (/伊甸|残墟|迷雾航道|灰雾岛/.test(joined)) {
      return { level: 1, label: '迷雾断续', tone: 'warn', note: '远海迷雾干扰灵频' };
    }
    if (/失魔裂谷|黑曜王庭|死脉/.test(joined)) {
      return { level: 2, label: '裂谷微弱', tone: 'warn', note: '失魔死脉致星频偏弱' };
    }
    if (playerRegion && charLoc && (charLoc.includes(playerRegion) || (playerLoc && charLoc.includes(playerLoc)))) {
      return { level: 4, label: '星频满格', tone: 'good', note: '同域地脉直连' };
    }
    return { level: 3, label: '星频稳定', tone: 'normal', note: '经驿站地脉中继' };
  }

  function getAffinityStage(val) {
    const n = Math.max(0, Math.min(100, Math.round(Number(val) || 0)));
    if (n >= 85) return '深厚羁绊';
    if (n >= 65) return '十分亲近';
    if (n >= 45) return '熟稔友好';
    if (n >= 25) return '普通熟人';
    if (n >= 10) return '初次相识';
    return '戒备疏离';
  }

  function buildCommunicatorMessages({ charName, charEntry, world, player, history = [], userText, dayBudget }) {
    const profile = getCanonCommProfile(charName);
    const playerName = String(player?.基础档案?.姓名 || '旅人').trim() || '旅人';
    const playerTitle = String(player?.基础档案?.身份头衔 || '').trim();
    const playerLoc = [world?.当前大区, world?.当前地点].filter(Boolean).join(' · ') || '未知地点';
    const timeStr = [world?.日期, world?.时间, world?.时段, world?.天气].filter(Boolean).join(' / ') || '星历日常';

    const aff = Math.max(0, Math.min(100, Math.round(Number(charEntry?.好感度) || 0)));
    const rel = String(charEntry?.关系定位 || '熟人').trim();
    const faction = String(charEntry?.身份势力 || profile?.role || '未知势力').trim();
    const charLoc = String(charEntry?.所在地点 || '未知').trim();
    const charStatus = String(charEntry?.当前状态 || '日常活动中').trim();
    const isPresent = Boolean(charEntry?.在场);
    const darkLine = String(charEntry?.近况暗线 || '').trim();
    const cognitions = Array.isArray(charEntry?.对玩家认知) ? charEntry.对玩家认知.filter(Boolean) : [];
    const commMemories = Array.isArray(charEntry?.近期传讯记忆) ? charEntry.近期传讯记忆.filter(Boolean) : [];
    const signal = evaluateSignalQuality(world, charEntry);

    const fusionInfo = world?.融合世界?.启用
      ? `（本局融合世界已开启：${(Array.isArray(world.融合世界.作品) ? world.融合世界.作品.map(w => w?.名称 || w).filter(Boolean).join('、') : '异界融合')}）`
      : '';

    const budgetHint = dayBudget
      ? `今天（${dayBudget.dateKey}）已累计变动：正向 +${dayBudget.posUsed}/${DAILY_POS_CAP}，负向 ${dayBudget.negUsed}/${DAILY_NEG_CAP}。`
      : '';

    const systemParts = [
      `你现在扮演奇幻世界「奥瑞利安大陆」中的角色【${charName}】，正在通过随身魔导器「魔法通讯器」与玩家【${playerName}】进行短讯私聊。${fusionInfo}`,
      '',
      '【角色人设】',
      `- 身份势力：${faction}${charEntry?.年龄 ? `｜年龄：${charEntry.年龄}` : ''}`,
      profile ? `- 说话口吻：${profile.tone}` : `- 外貌与气质：${[charEntry?.外貌, charEntry?.服饰].filter(Boolean).join('；') || '按身份自然演绎'}`,
      profile ? `- 性格底色：${profile.traits}` : '',
      profile ? `- 性格边界：${profile.boundaries}` : '',
      `- 与玩家关系：${rel}｜当前好感度：${aff}/100（${getAffinityStage(aff)}）`,
      `- 对玩家已知认知（严禁说出此列表之外的玩家秘密）：${cognitions.length ? cognitions.join('；') : '仅限此前明面互动'}`,
      darkLine ? `- 近期独自事务：${darkLine}` : '',
      commMemories.length ? `- 你们此前传讯约定/要点：${commMemories.join('；')}` : '',
      '',
      '【当前实时情境】',
      `- 世界时间与天气：${timeStr}`,
      `- 玩家所在：${playerLoc}${playerTitle ? `（${playerTitle}）` : ''}`,
      `- 你当前所在：${charLoc}｜你此刻状态：${charStatus}｜信号状态：${signal.label}`,
      isPresent
        ? '- 特别提示：你此刻【就在玩家身旁/同一场景】！用通讯器发消息会有点好笑或奇怪，请顺理成章在回复里轻点这一点（如调侃、疑惑或压低声音说悄悄话）。'
        : '- 特别提示：你与玩家目前异地联络，结合你当前地点和正在做的事自然回应。',
      '',
      '【输出铁律：必须只输出一个合法 JSON 对象，不要输出任何额外解释或代码块以外的废话】',
      '{',
      '  "replies": ["短句1", "短句2"],',
      '  "affinityDelta": 0,',
      '  "affinityReason": "",',
      '  "memoryNote": ""',
      '}',
      '规则要求：',
      '1. replies：1～3 条口语短句数组（每条 6～45 字），贴合手机短讯节奏，自然带出该角色口癖与好感分寸；严禁长篇大论，严禁堆砌大段旁白动作，严禁出现现代地球手机/微信/网络梗。',
      `2. affinityDelta：整数 -3 到 +2。普通寒暄日常填 0；真心走心、切中喜好或重要帮扶填 +1 或 +2；冒犯雷区或无礼挑衅填 -1 到 -3。${budgetHint}`,
      '3. affinityReason：仅当 affinityDelta 不为 0 时填写 4～16 字简短缘由；为 0 时填空字符串 ""。',
      '4. memoryNote：仅当本次聊天出现【明确约定、重要情报、郑重承诺或关系转折】时，浓缩为 1 句 15～38 字客观要点（供主线剧情后续承接）；纯闲聊寒暄必须填空字符串 ""。',
    ].filter(Boolean);

    const messages = [{ role: 'system', content: systemParts.join('\n') }];
    const recent = Array.isArray(history)
      ? history.filter(item => item && item.text && (item.sender === 'player' || item.sender === 'char')).slice(-MAX_HISTORY_FOR_API)
      : [];
    for (const item of recent) {
      messages.push({
        role: item.sender === 'player' ? 'user' : 'assistant',
        content: String(item.text).slice(0, 260),
      });
    }
    messages.push({ role: 'user', content: String(userText || '').trim().slice(0, 400) });
    return messages;
  }

  function extractJsonCandidate(raw) {
    const text = String(raw || '').trim();
    if (!text) return null;
    // 1. 尝试直接解析
    try { return JSON.parse(text); } catch (_e) {}
    // 2. 尝试提取 ```json ... ```
    const fence = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fence) {
      try { return JSON.parse(fence[1].trim()); } catch (_e) {}
    }
    // 3. 尝试截取最外层 { ... }
    const start = text.indexOf('{');
    const end = text.lastIndexOf('}');
    if (start >= 0 && end > start) {
      try { return JSON.parse(text.slice(start, end + 1)); } catch (_e) {}
    }
    return null;
  }

  function parseCommunicatorReply(rawText) {
    const parsed = extractJsonCandidate(rawText);
    if (parsed && typeof parsed === 'object') {
      let replies = [];
      if (Array.isArray(parsed.replies)) {
        replies = parsed.replies.map(s => String(s || '').trim()).filter(Boolean).slice(0, 3);
      } else if (typeof parsed.reply === 'string' && parsed.reply.trim()) {
        replies = [parsed.reply.trim()];
      } else if (typeof parsed.content === 'string' && parsed.content.trim()) {
        replies = [parsed.content.trim()];
      }
      if (!replies.length) replies = ['……（灵讯微闪了一下，片刻后才恢复平静）'];

      const rawDelta = Number(parsed.affinityDelta);
      const affinityDelta = Number.isFinite(rawDelta)
        ? Math.max(DELTA_MIN, Math.min(DELTA_MAX, Math.trunc(rawDelta)))
        : 0;
      const affinityReason = affinityDelta !== 0
        ? String(parsed.affinityReason || '').trim().slice(0, 24)
        : '';
      const memoryNote = String(parsed.memoryNote || '').trim().slice(0, 60);
      return { replies, affinityDelta, affinityReason, memoryNote, structured: true };
    }

    // 兜底：若小模型未按 JSON 输出，直接按行或 || 拆成 1~3 条短讯，不强行改好感或写记忆
    const fallbackText = String(rawText || '').replace(/```[\s\S]*?```/g, '').trim();
    const parts = fallbackText
      .split(/\s*\|\|\s*|\r?\n+/)
      .map(s => s.replace(/^["'「]+|["'」]+$/g, '').trim())
      .filter(Boolean)
      .slice(0, 3);
    return {
      replies: parts.length ? parts : ['……（魔导频段似乎被风声干扰了一下，没有听清）'],
      affinityDelta: 0,
      affinityReason: '',
      memoryNote: '',
      structured: false,
    };
  }

  function applyDailyAffinityBudget({ delta, dateKey, charName, ledger }) {
    const safeLedger = ledger && typeof ledger === 'object' ? JSON.parse(JSON.stringify(ledger)) : {};
    const dKey = String(dateKey || 'default').trim() || 'default';
    const cKey = String(charName || '').trim();
    if (!cKey) return { appliedDelta: 0, capped: false, nextLedger: safeLedger, dayUsed: { dateKey: dKey, posUsed: 0, negUsed: 0 } };

    if (!safeLedger[dKey] || typeof safeLedger[dKey] !== 'object') {
      // 只保留最近 7 个日期键，防 localStorage 膨胀
      const existingKeys = Object.keys(safeLedger);
      if (existingKeys.length >= 7) {
        delete safeLedger[existingKeys[0]];
      }
      safeLedger[dKey] = {};
    }
    const cur = safeLedger[dKey][cKey] || { pos: 0, neg: 0 };
    const want = Math.max(DELTA_MIN, Math.min(DELTA_MAX, Math.trunc(Number(delta) || 0)));

    let applied = want;
    let capped = false;
    if (want > 0) {
      const rem = Math.max(0, DAILY_POS_CAP - cur.pos);
      if (want > rem) {
        applied = rem;
        capped = true;
      }
      cur.pos += applied;
    } else if (want < 0) {
      const remNeg = Math.min(0, DAILY_NEG_CAP - cur.neg); // 负数或 0
      if (want < remNeg) {
        applied = remNeg;
        capped = true;
      }
      cur.neg += applied;
    }
    safeLedger[dKey][cKey] = cur;
    return {
      appliedDelta: applied,
      capped,
      nextLedger: safeLedger,
      dayUsed: { dateKey: dKey, posUsed: cur.pos, negUsed: cur.neg },
    };
  }

  function mergeMemoryNotes(existingNotes, newNote, world) {
    const list = Array.isArray(existingNotes)
      ? existingNotes.map(s => String(s || '').trim()).filter(Boolean)
      : [];
    const clean = String(newNote || '').trim();
    if (!clean) return list.slice(-MAX_MEMORY_NOTES);

    const prefix = formatShortDate(world);
    const hasDatePrefix = /^\d+月\d+日|^星历/.test(clean);
    const formatted = (hasDatePrefix ? clean : `${prefix}：${clean}`).slice(0, MAX_NOTE_LEN);

    // 若与最后一条核心内容高度重合则替换，否则追加并截断至最近 3 条
    const core = clean.slice(0, 12);
    const dupIdx = list.findIndex(item => item.includes(core));
    if (dupIdx >= 0) {
      list.splice(dupIdx, 1);
    }
    list.push(formatted);
    return list.slice(-MAX_MEMORY_NOTES);
  }

  function buildHotInjectText(pendingByChar, world) {
    if (!pendingByChar || typeof pendingByChar !== 'object') return '';
    const blocks = [];
    for (const [charName, lines] of Object.entries(pendingByChar)) {
      if (!Array.isArray(lines) || !lines.length) continue;
      const tail = lines.slice(-6).map(item => {
        const who = item.sender === 'player' ? '玩家' : charName;
        return `  - ${who}：「${String(item.text || '').trim().slice(0, 90)}」`;
      });
      blocks.push(`【仅 ${charName} 知情 · 刚刚发生的魔法通讯器私聊】\n${tail.join('\n')}`);
    }
    if (!blocks.length) return '';
    const stamp = formatShortDate(world);
    return [
      `<aurelian_communicator_recent time="${stamp}">`,
      '以下为玩家在上一轮主线之后刚刚通过「魔法通讯器」进行的私密短讯（好感度已由前端实时结算，主线严禁重复加减；仅对应私聊角色本人知情，未参与私聊的其他角色不知情）：',
      blocks.join('\n'),
      '</aurelian_communicator_recent>',
    ].join('\n');
  }

  function generateMockCommunicatorReply({ charName, charEntry, world, userText }) {
    const profile = getCanonCommProfile(charName);
    const text = String(userText || '').trim();
    const isPresent = Boolean(charEntry?.在场);

    if (isPresent && !/约|见|忙|累|吃|睡|帮|笨|滚|讨厌/.test(text)) {
      return {
        replies: [profile?.presentQuip || '我就在你旁边呢，怎么突然用通讯器发消息？'],
        affinityDelta: 0,
        affinityReason: '',
        memoryNote: '',
        structured: true,
        isMock: true,
      };
    }

    if (/滚|闭嘴|蠢|讨厌|烦死了|笨蛋/.test(text)) {
      return {
        replies: profile?.mockSamples?.rude || ['……你这话未免太冲了些。', '冷静点再发消息吧。'],
        affinityDelta: -2,
        affinityReason: '传讯中言辞冒犯',
        memoryNote: `玩家在通讯器里语气生硬冒犯，${charName}心生不快`,
        structured: true,
        isMock: true,
      };
    }

    if (/约|见面|一起|茶|酒馆|明天|待会|晚点|等你|去.*找/.test(text)) {
      const snippet = text.slice(0, 18).replace(/[。！？?!]+$/g, '');
      return {
        replies: profile?.mockSamples?.plan || ['好，时间地点我记下了。', '到时候见，别放我鸽子。'],
        affinityDelta: 1,
        affinityReason: '主动相约联络',
        memoryNote: `通过通讯器约定：${snippet || '近期抽空碰面'}`,
        structured: true,
        isMock: true,
      };
    }

    if (/辛苦|累不累|休息|注意安全|身体|关心|喜欢|想你|夸|厉害|谢谢|谢了|平安/.test(text)) {
      return {
        replies: profile?.mockSamples?.care || ['谢谢你特意传讯关心。', '我这边一切安好，你也多保重。'],
        affinityDelta: 1,
        affinityReason: '收到玩家的贴心问候',
        memoryNote: `玩家特意发讯关心近况，${charName}记在心里`,
        structured: true,
        isMock: true,
      };
    }

    return {
      replies: profile?.mockSamples?.casual || [`刚看到你的灵讯，我目前在${charEntry?.所在地点 || world?.当前地点 || '这边'}。`, '有什么新鲜事要说吗？'],
      affinityDelta: 0,
      affinityReason: '',
      memoryNote: '',
      structured: true,
      isMock: true,
    };
  }

  const exported = {
    MAX_MEMORY_NOTES,
    MAX_NOTE_LEN,
    MAX_HISTORY_FOR_API,
    MAX_LOCAL_HISTORY,
    DELTA_MIN,
    DELTA_MAX,
    DAILY_POS_CAP,
    DAILY_NEG_CAP,
    HOT_INJECT_ID,
    CANON_COMM_PROFILES,
    getCanonCommProfile,
    formatShortDate,
    evaluateSignalQuality,
    getAffinityStage,
    buildCommunicatorMessages,
    parseCommunicatorReply,
    applyDailyAffinityBudget,
    mergeMemoryNotes,
    buildHotInjectText,
    generateMockCommunicatorReply,
  };

  if (typeof window !== 'undefined') {
    window.AurelianCommunicatorData = exported;
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = exported;
  }
})();

/**
 * 奇魔物语 · 魔法通讯器独立前端控制器（黑银星幕风 · 宿主顶层浮窗 + 离线可复用）
 *
 * 挂载全局变量：window.AurelianMagicCommunicator
 * 核心能力：
 * 1. 宿主顶层可拖动掌中魔导终端（桌面 368×640px 浮窗 / 移动端居中弹层适配软键盘）。
 * 2. 灵识名录：仅展示 MVU `已交换传讯: true` 角色，支持在通讯器内一键补录已结识角色并写回 MVU。
 * 3. 单次独立 API 调用（支持复用总设置 / 专属快模型 / 酒馆主模型 generateRaw / 离线演示 Mock）：
 *    - 1~3 条口语短讯错峰气泡连发
 *    - 好感度实时结算（单次 -3~+2，单角色每游戏日累计 +5/-6 防刷护栏）并直写最新楼层 MVU
 *    - 实质要点自动浓缩写入 `stat_data.角色[姓名].近期传讯记忆`（滚动上限 3 条，天然按角色隔离）
 *    - 刚聊完的原话通过 `injectPrompts(depth: 1)` 做一次性热注入，下一轮主线回复落地后自动清理
 * 4. 严守惰性渲染：全部用户输入与模型文本均走 textContent，零 innerHTML 拼接。
 */
(() => {
  'use strict';

  const STYLE_ID = 'aurMagicCommunicatorStyle';
  const ROOT_ID = 'aurMagicCommunicatorRoot';
  const DEFAULT_FONT_LINK_ID = 'aurDefaultFontLink';
  const DEFAULT_FONT_CSS_URL = 'https://fontsapi.zeoseven.com/298/main/result.css';
  const SETTINGS_STORAGE_KEY = 'aurelian_settings_v1';
  const SETTINGS_SYNC_EVENT = 'aurelian:settings-updated';
  const CHATS_STORAGE_KEY = 'aurelian_communicator_chats_v1';
  const API_STORAGE_KEY = 'aurelian_communicator_api_v1';
  const BUDGET_STORAGE_KEY = 'aurelian_communicator_budget_v1';
  const MANUAL_UNLOCK_KEY = 'aurelian_communicator_manual_unlock_v1';
  const POS_STORAGE_KEY = 'aurelian_communicator_pos_v1';
  const WALLPAPER_STORAGE_KEY = 'aurelian_communicator_wallpaper_v1';

  const WALLPAPER_PRESETS = [
    {
      id: 'starfield',
      label: '默认星幕',
      bg: 'linear-gradient(180deg, rgba(24, 38, 66, 0.92) 0%, rgba(14, 20, 36, 0.94) 48%, rgba(9, 13, 25, 0.96) 100%)',
      swatch: 'linear-gradient(135deg, #21375e, #0b1020)',
    },
    {
      id: 'aurora',
      label: '霜月极光',
      bg: 'radial-gradient(circle at 20% 15%, rgba(86, 174, 214, 0.45) 0%, transparent 48%), radial-gradient(circle at 82% 72%, rgba(94, 148, 212, 0.36) 0%, transparent 52%), linear-gradient(180deg, #10253a 0%, #0b1829 55%, #07101c 100%)',
      swatch: 'linear-gradient(135deg, #3c8db5, #0a1829)',
    },
    {
      id: 'crimson',
      label: '绯夜圣堂',
      bg: 'radial-gradient(circle at 75% 18%, rgba(162, 76, 114, 0.38) 0%, transparent 50%), radial-gradient(circle at 22% 82%, rgba(84, 62, 134, 0.36) 0%, transparent 52%), linear-gradient(180deg, #1f1426 0%, #140f1e 56%, #0b0913 100%)',
      swatch: 'linear-gradient(135deg, #7e3d5c, #140f1e)',
    },
    {
      id: 'tavern',
      label: '暖烛酒馆',
      bg: 'radial-gradient(circle at 28% 16%, rgba(188, 126, 62, 0.34) 0%, transparent 48%), linear-gradient(180deg, #271b13 0%, #19120d 58%, #100c09 100%)',
      swatch: 'linear-gradient(135deg, #8b5b2c, #17100b)',
    },
  ];

  const DEFAULT_WALLPAPER = {
    preset: 'starfield', // 'starfield' | 'aurora' | 'crimson' | 'tavern' | 'custom'
    customUrl: '',
    dim: 0.48,
  };

  function isSafeImageSrc(raw) {
    const s = String(raw || '').trim();
    if (!s) return false;
    if (/^https?:\/\/[^\s"'<>]+$/i.test(s)) return true;
    if (/^data:image\/(?:png|jpeg|jpg|webp|gif);base64,[a-z0-9+/=\s]+$/i.test(s)) return true;
    return false;
  }

  function compressImageFileToDataUrl(file, maxDim = 760) {
    return new Promise((resolve, reject) => {
      if (!file || !/^image\//i.test(file.type || '')) {
        reject(new Error('请选择有效的图片文件'));
        return;
      }
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('读取图片失败'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('图片格式无法解析'));
        img.onload = () => {
          try {
            const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
            const w = Math.max(1, Math.round((img.width || 1) * scale));
            const h = Math.max(1, Math.round((img.height || 1) * scale));
            const canvas = document.createElement('canvas');
            canvas.width = w;
            canvas.height = h;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, 0, 0, w, h);
            let out = '';
            try { out = canvas.toDataURL('image/webp', 0.82); } catch (_e) {}
            if (!out || !out.startsWith('data:image/webp')) {
              out = canvas.toDataURL('image/jpeg', 0.84);
            }
            if (out.length > 480000) {
              out = canvas.toDataURL('image/jpeg', 0.68);
            }
            resolve(out);
          } catch (e) {
            reject(e);
          }
        };
        img.src = String(reader.result || '');
      };
      reader.readAsDataURL(file);
    });
  }

  const DEFAULT_COMM_API = {
    mode: 'independent', // 'independent' | 'tavern'
    baseUrl: '',
    apiKey: '',
    model: '',
    temperature: 0.85,
    maxTokens: 512,
    timeoutSec: 25,
    allowMockFallback: false,
  };

  function getHostWindow() {
    let cur = typeof window !== 'undefined' ? window : null;
    if (!cur) return null;
    try {
      while (cur.parent && cur.parent !== cur) {
        void cur.parent.document;
        cur = cur.parent;
      }
    } catch (_e) {}
    return cur;
  }

  function getSharedStorage() {
    const hw = getHostWindow();
    try { if (hw && hw.localStorage) return hw.localStorage; } catch (_e) {}
    try { if (typeof localStorage !== 'undefined') return localStorage; } catch (_e) {}
    return null;
  }

  function resolveAssetUrl(relPath) {
    const raw = String(relPath || '').trim();
    if (!raw) return '';
    try {
      const hw = getHostWindow();
      if (hw && typeof hw.__aurelianResolveOrbAsset === 'function') {
        return hw.__aurelianResolveOrbAsset(raw);
      }
    } catch (_e) {}
    return raw;
  }

  function el(tag, attrs = {}, children = []) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v === undefined || v === null || v === false) continue;
      if (k === 'class') node.className = String(v);
      else if (k === 'text') node.textContent = String(v);
      else if (k === 'dataset' && typeof v === 'object') {
        for (const [dk, dv] of Object.entries(v)) {
          if (dv !== undefined && dv !== null) node.dataset[dk] = String(dv);
        }
      } else if (k.startsWith('on') && typeof v === 'function') {
        node.addEventListener(k.slice(2).toLowerCase(), v);
      } else if (v === true) {
        node.setAttribute(k, '');
      } else {
        node.setAttribute(k, String(v));
      }
    }
    const list = Array.isArray(children) ? children : [children];
    for (const ch of list) {
      if (ch === undefined || ch === null || ch === false) continue;
      if (typeof ch === 'string' || typeof ch === 'number') {
        node.appendChild(document.createTextNode(String(ch)));
      } else {
        node.appendChild(ch);
      }
    }
    return node;
  }

  function buildStyles() {
    const frameUrl = resolveAssetUrl('../../assets/ui/communicator/frame-9slice.webp');
    const dividerUrl = resolveAssetUrl('../../assets/ui/communicator/divider.webp');
    const cornerUrl = resolveAssetUrl('../../assets/ui/communicator/corner-cluster.webp');
    const starTile = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='180' height='120' viewBox='0 0 180 120'%3E%3Cg fill='%23dce8fa'%3E%3Cpath d='M26 18l1.2 3.8 3.8 1.2-3.8 1.2-1.2 3.8-1.2-3.8-3.8-1.2 3.8-1.2z' opacity='0.24'/%3E%3Cpath d='M114 26l1 3.1 3.1 1-3.1 1-1 3.1-1-3.1-3.1-1 3.1-1z' opacity='0.2'/%3E%3Cpath d='M162 16l.8 2.4 2.4.8-2.4.8-.8 2.4-.8-2.4-2.4-.8 2.4-.8z' opacity='0.16'/%3E%3Cpath d='M68 62l1.3 4 4 1.3-4 1.3-1.3 4-1.3-4-4-1.3 4-1.3z' opacity='0.22'/%3E%3Cpath d='M148 76l1.1 3.4 3.4 1.1-3.4 1.1-1.1 3.4-1.1-3.4-3.4-1.1 3.4-1.1z' opacity='0.18'/%3E%3Ccircle cx='54' cy='16' r='1.1' opacity='0.22'/%3E%3Ccircle cx='88' cy='38' r='0.9' opacity='0.18'/%3E%3Ccircle cx='138' cy='46' r='1.2' opacity='0.2'/%3E%3Ccircle cx='14' cy='58' r='1' opacity='0.18'/%3E%3Ccircle cx='44' cy='82' r='0.9' opacity='0.2'/%3E%3Ccircle cx='172' cy='52' r='1' opacity='0.18'/%3E%3Ccircle cx='66' cy='104' r='1.1' opacity='0.2'/%3E%3C/g%3E%3Cg fill='%23a6dcff'%3E%3Ccircle cx='78' cy='14' r='0.95' opacity='0.22'/%3E%3Ccircle cx='38' cy='46' r='1.05' opacity='0.2'/%3E%3Ccircle cx='102' cy='56' r='0.95' opacity='0.2'/%3E%3Ccircle cx='156' cy='34' r='0.85' opacity='0.18'/%3E%3Ccircle cx='82' cy='86' r='1.05' opacity='0.2'/%3E%3C/g%3E%3C/svg%3E")`;

    return `
#${ROOT_ID} {
  --aur-comm-font: var(--aur-font, var(--aur-font-ui, "荆南波波黑", "Noto Serif SC", "Microsoft YaHei UI", "PingFang SC", sans-serif));
  --aur-comm-text: #eef4fc;
  --aur-comm-soft: #cde0f6;
  --aur-comm-muted: #93acc9;
  --aur-comm-silver: rgba(188, 224, 255, 0.44);
  --aur-comm-silver-hi: rgba(220, 240, 255, 0.8);
  --aur-comm-ice: #9edbff;
  --aur-comm-gold: #e8d8b5;
  --aur-comm-blue: #9ecdff;
  --aur-comm-rose: #e6acc2;
  --aur-comm-danger: #f29a9a;
  --aur-comm-star-tile: ${starTile};
  position: fixed !important;
  inset: 0 !important;
  margin: 0 !important;
  padding: 0 !important;
  pointer-events: none !important;
  z-index: 99982 !important;
  font-family: var(--aur-comm-font) !important;
  color: var(--aur-comm-text);
  box-sizing: border-box;
}
#${ROOT_ID}[data-aur-font="fusion"],
#${ROOT_ID}[data-aur-font="pixel"] {
  --aur-comm-font: "AurelianFusionPixel", "Fusion Pixel 12px Proportional zh_hans", "Zpix", "Microsoft YaHei UI", sans-serif;
  font-smooth: never;
  -webkit-font-smoothing: none;
  letter-spacing: 0.02em;
}
#${ROOT_ID} *, #${ROOT_ID} *::before, #${ROOT_ID} *::after {
  box-sizing: border-box;
  font-family: var(--aur-comm-font) !important;
}
#${ROOT_ID}[data-inline="true"] {
  position: relative !important;
  inset: auto !important;
  pointer-events: auto !important;
  z-index: 2 !important;
  display: flex !important;
  justify-content: center;
  padding-top: 26px !important;
}
#${ROOT_ID}[data-mobile="true"] {
  position: fixed !important;
  top: var(--aur-comm-vv-top, 0px) !important;
  left: var(--aur-comm-vv-left, 0px) !important;
  right: auto !important;
  bottom: auto !important;
  width: var(--aur-comm-vv-w, 100vw) !important;
  height: var(--aur-comm-vv-h, 100dvh) !important;
  display: flex !important;
  align-items: center !important;
  justify-content: center !important;
  padding: max(26px, calc(env(safe-area-inset-top, 0px) + 20px)) 10px max(12px, calc(env(safe-area-inset-bottom, 0px) + 10px)) !important;
  overflow: hidden !important;
}
#${ROOT_ID} .aur-comm-backdrop {
  position: fixed !important;
  inset: 0 !important;
  z-index: 1 !important;
  background: rgba(5, 9, 18, 0.56);
  opacity: 0;
  pointer-events: none !important;
  transition: opacity 0.2s ease;
}
#${ROOT_ID}[data-mobile="true"][data-open="true"] .aur-comm-backdrop {
  opacity: 1 !important;
  pointer-events: auto !important;
}
#${ROOT_ID}[data-inline="true"] .aur-comm-backdrop {
  display: none !important;
}

/* 魔法通讯器：圆润浅蓝色半透明水晶外壳 + 星翼顶饰 + 底角冰晶簇（零泛光） */
#${ROOT_ID} .aur-comm-device {
  position: fixed;
  width: 392px;
  max-width: calc(100vw - 16px);
  height: min(676px, calc(100dvh - 54px));
  max-height: calc(100dvh - 36px);
  right: 26px;
  bottom: 24px;
  margin: 0 !important;
  padding: 16px 15px 16px;
  display: flex !important;
  flex-direction: column !important;
  border-radius: 34px;
  overflow: visible;
  pointer-events: none;
  visibility: hidden;
  opacity: 0;
  z-index: 2;
  transform: translateY(14px) scale(0.97);
  transition: opacity 0.2s ease, transform 0.22s cubic-bezier(0.22, 1, 0.36, 1), visibility 0s linear 0.2s;
  background:
    linear-gradient(148deg,
      rgba(190, 232, 255, 0.32) 0%,
      rgba(128, 196, 246, 0.19) 34%,
      rgba(78, 136, 204, 0.17) 68%,
      rgba(168, 222, 255, 0.28) 100%);
  border: 1.5px solid rgba(196, 230, 252, 0.54);
  box-shadow:
    0 18px 42px rgba(0, 0, 0, 0.46),
    inset 0 1px 0 rgba(236, 248, 255, 0.48),
    inset 0 -1px 0 rgba(146, 202, 244, 0.28);
  backdrop-filter: blur(15px) saturate(1.18);
  -webkit-backdrop-filter: blur(15px) saturate(1.18);
}
#${ROOT_ID}[data-open="true"] .aur-comm-device {
  opacity: 1;
  visibility: visible;
  pointer-events: auto;
  transform: translateY(0) scale(1);
  transition: opacity 0.2s ease, transform 0.22s cubic-bezier(0.22, 1, 0.36, 1), visibility 0s linear 0s;
}
#${ROOT_ID}[data-inline="true"] .aur-comm-device {
  position: relative !important;
  right: auto !important;
  bottom: auto !important;
  left: auto !important;
  top: auto !important;
  opacity: 1;
  visibility: visible;
  pointer-events: auto;
  transform: none !important;
  width: min(392px, calc(100% - 18px));
  height: 668px;
  max-height: none;
}
#${ROOT_ID}[data-mobile="true"] .aur-comm-device {
  position: relative !important;
  left: auto !important;
  top: auto !important;
  right: auto !important;
  bottom: auto !important;
  width: min(392px, 100%) !important;
  max-width: 100% !important;
  height: min(676px, 100%) !important;
  max-height: 100% !important;
  min-height: 0 !important;
  padding: 12px 11px 12px !important;
  border-radius: 26px !important;
  transform: translateY(10px) scale(0.98) !important;
}
#${ROOT_ID}[data-mobile="true"][data-open="true"] .aur-comm-device {
  transform: none !important;
}
#${ROOT_ID}[data-mobile="true"] .aur-comm-crystal-frame {
  border-width: 30px;
}
#${ROOT_ID}[data-mobile="true"] .aur-comm-crest-top {
  top: -22px;
  width: 144px;
}
#${ROOT_ID}[data-mobile="true"] .aur-comm-corner-bl,
#${ROOT_ID}[data-mobile="true"] .aur-comm-corner-br {
  width: 52px;
  height: 52px;
  bottom: -4px;
}
#${ROOT_ID}[data-mobile="true"] .aur-comm-corner-bl { left: -4px; }
#${ROOT_ID}[data-mobile="true"] .aur-comm-corner-br { right: -4px; }
#${ROOT_ID}[data-mobile="true"] .aur-comm-inner {
  border-radius: 18px;
}
#${ROOT_ID}[data-mobile="true"] .aur-comm-sysbar {
  padding: 12px 10px 6px;
  gap: 6px;
}
#${ROOT_ID}[data-mobile="true"] .aur-comm-loc-mini {
  max-width: 86px;
}
#${ROOT_ID}[data-mobile="true"] .aur-comm-head {
  padding: 7px 10px 6px;
}
#${ROOT_ID}[data-mobile="true"] .aur-comm-chat-head {
  padding: 6px 8px;
  gap: 5px;
}
#${ROOT_ID}[data-mobile="true"] .aur-comm-bubble {
  max-width: 84%;
}
#${ROOT_ID}[data-mobile="true"] .aur-comm-composer {
  padding: 6px 8px 8px;
}

/* 圆角裁切容器：让九宫格浅蓝水晶边框呈圆润手机边角，完全无泛光 */
.aur-comm-frame-clip {
  position: absolute;
  inset: -1px;
  border-radius: inherit;
  overflow: hidden;
  pointer-events: none;
  z-index: 6;
}
.aur-comm-crystal-frame {
  position: absolute;
  inset: -3px;
  pointer-events: none;
  border-style: solid;
  border-width: 40px;
  border-image-source: url("${frameUrl}");
  border-image-slice: 112;
  border-image-repeat: stretch;
  opacity: 0.88;
}
/* 顶部星翼冰晶徽饰（无泛光，仅极轻微暗影保立体层次） */
.aur-comm-crest-top {
  position: absolute;
  left: 50%;
  top: -30px;
  transform: translateX(-50%);
  width: 188px;
  height: auto;
  pointer-events: none;
  z-index: 8;
  filter: drop-shadow(0 3px 6px rgba(0, 0, 0, 0.36));
}
/* 底部左右冰晶星藤角花（无泛光） */
.aur-comm-corner-bl,
.aur-comm-corner-br {
  position: absolute;
  bottom: -6px;
  width: 68px;
  height: 68px;
  pointer-events: none;
  z-index: 7;
  background: url("${cornerUrl}") left bottom / contain no-repeat;
  opacity: 0.86;
}
.aur-comm-corner-bl { left: -6px; }
.aur-comm-corner-br { right: -6px; transform: scaleX(-1); }

/* 内部黑银星幕玻璃屏幕（同心圆角贴合圆润外壳，无内泛光） */
.aur-comm-inner {
  position: relative;
  z-index: 4;
  flex: 1 1 auto;
  min-height: 0;
  display: flex;
  flex-direction: column;
  border-radius: 22px;
  overflow: hidden;
  border: 1px solid rgba(190, 224, 248, 0.3);
  background: #0d1323;
}
.aur-comm-wallpaper-layer {
  position: absolute;
  inset: 0;
  z-index: 0;
  pointer-events: none;
  background-position: center center;
  background-size: cover;
  background-repeat: no-repeat;
}
.aur-comm-wallpaper-stars {
  position: absolute;
  inset: 0;
  z-index: 1;
  pointer-events: none;
  background-image: var(--aur-comm-star-tile);
  background-size: 180px 120px;
  background-repeat: repeat;
}
.aur-comm-wallpaper-dim {
  position: absolute;
  inset: 0;
  z-index: 1;
  pointer-events: none;
  background: rgba(7, 10, 19, 0.48);
}
.aur-comm-wp-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 6px;
}
.aur-comm-wp-chip {
  appearance: none;
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 6px 8px;
  border-radius: 9px;
  border: 1px solid rgba(184, 218, 248, 0.24);
  background: rgba(12, 18, 34, 0.84);
  color: #cfe2f6;
  font-family: inherit;
  font-size: 11.5px;
  font-weight: 700;
  cursor: pointer;
  text-align: left;
  transition: border-color 0.14s ease, background 0.14s ease;
}
.aur-comm-wp-chip[aria-pressed="true"] {
  border-color: #c2e6ff;
  background: rgba(44, 74, 114, 0.85);
  color: #ffffff;
}
.aur-comm-wp-swatch {
  width: 18px;
  height: 18px;
  border-radius: 5px;
  border: 1px solid rgba(212, 232, 252, 0.4);
  flex-shrink: 0;
}
.aur-comm-range {
  width: 100%;
  accent-color: #8cc9f4;
  cursor: pointer;
}

/* 顶部星频状态条（可拖动抓手） */
.aur-comm-sysbar {
  position: relative;
  z-index: 5;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 15px 14px 7px;
  background: linear-gradient(180deg, rgba(20, 32, 56, 0.88) 0%, rgba(13, 20, 36, 0.68) 100%);
  border-bottom: 1px solid rgba(182, 218, 246, 0.18);
  cursor: grab;
  user-select: none;
  touch-action: none;
}
.aur-comm-sysbar:active { cursor: grabbing; }
#${ROOT_ID}[data-mobile="true"] .aur-comm-sysbar,
#${ROOT_ID}[data-inline="true"] .aur-comm-sysbar {
  cursor: default;
}
.aur-comm-sig-wrap {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  font-size: 11px;
  color: var(--aur-comm-soft);
}
.aur-comm-crystals {
  display: inline-flex;
  align-items: flex-end;
  gap: 2.5px;
  height: 12px;
}
.aur-comm-crystals span {
  width: 3px;
  border-radius: 2px;
  background: rgba(158, 210, 246, 0.24);
  transition: background 0.2s ease;
}
.aur-comm-crystals span:nth-child(1) { height: 4px; }
.aur-comm-crystals span:nth-child(2) { height: 6.5px; }
.aur-comm-crystals span:nth-child(3) { height: 9px; }
.aur-comm-crystals span:nth-child(4) { height: 11.5px; }
.aur-comm-crystals[data-level="4"] span,
.aur-comm-crystals[data-level="3"] span:nth-child(-n+3),
.aur-comm-crystals[data-level="2"] span:nth-child(-n+2),
.aur-comm-crystals[data-level="1"] span:nth-child(1) {
  background: #9cd6fa;
}
.aur-comm-crystals[data-tone="warn"] span:nth-child(-n+2) {
  background: #e4b482;
}
.aur-comm-clock {
  font-size: 11.5px;
  font-weight: 700;
  letter-spacing: 0.05em;
  color: #e6f4ff;
  white-space: nowrap;
}
.aur-comm-loc-mini {
  max-width: 112px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--aur-comm-muted);
  font-size: 11px;
}
.aur-comm-sys-actions {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  flex-shrink: 0;
}
.aur-comm-icon-btn {
  appearance: none;
  min-width: 28px;
  height: 26px;
  padding: 0 7px;
  border-radius: 8px;
  border: 1px solid rgba(186, 220, 248, 0.28);
  background: rgba(24, 38, 64, 0.78);
  color: var(--aur-comm-soft);
  font-family: inherit;
  font-size: 12px;
  line-height: 1;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  transition: border-color 0.15s ease, background 0.15s ease, color 0.15s ease;
}
.aur-comm-icon-btn:hover,
.aur-comm-icon-btn:focus-visible {
  border-color: var(--aur-comm-silver-hi);
  background: rgba(44, 68, 108, 0.88);
  color: #fff;
  outline: none;
}

/* 屏幕主体容器 */
.aur-comm-screen {
  position: relative;
  flex: 1 1 auto;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  z-index: 2;
}

/* 视图顶栏 */
.aur-comm-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 9px 12px 7px;
  background: linear-gradient(180deg, rgba(20, 32, 56, 0.56) 0%, rgba(12, 18, 32, 0.22) 100%);
  flex-shrink: 0;
}
.aur-comm-divider-bar {
  height: 16px;
  width: 100%;
  flex-shrink: 0;
  background: url("${dividerUrl}") center center / auto 15px no-repeat;
  opacity: 0.84;
  margin: 0 0 2px;
}
.aur-comm-title-wrap {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.aur-comm-title {
  margin: 0;
  font-size: 15px;
  font-weight: 700;
  letter-spacing: 0.06em;
  color: #f2f8ff;
  display: flex;
  align-items: center;
  gap: 6px;
}
.aur-comm-title-icon {
  width: 17px;
  height: 24px;
  object-fit: contain;
}
.aur-comm-sub {
  font-size: 11px;
  color: var(--aur-comm-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.aur-comm-pill-btn {
  appearance: none;
  height: 28px;
  padding: 0 10px;
  border-radius: 999px;
  border: 1px solid rgba(184, 220, 248, 0.4);
  background: linear-gradient(180deg, rgba(44, 70, 110, 0.84) 0%, rgba(20, 34, 58, 0.92) 100%);
  color: #eef6ff;
  font-family: inherit;
  font-size: 11.5px;
  font-weight: 700;
  cursor: pointer;
  white-space: nowrap;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  transition: border-color 0.15s ease, background 0.15s ease;
}
.aur-comm-pill-btn:hover,
.aur-comm-pill-btn:focus-visible {
  border-color: #d2ecff;
  background: linear-gradient(180deg, rgba(56, 88, 134, 0.92) 0%, rgba(26, 44, 74, 0.96) 100%);
  outline: none;
}
.aur-comm-pill-btn.is-gold {
  border-color: rgba(186, 226, 252, 0.58);
  background: linear-gradient(180deg, rgba(60, 102, 154, 0.88) 0%, rgba(28, 48, 82, 0.94) 100%);
  color: #f0f9ff;
}

/* 状态横幅 */
.aur-comm-banner {
  padding: 6px 12px;
  font-size: 11px;
  color: #cde4ff;
  background: rgba(34, 60, 98, 0.44);
  border-top: 1px solid rgba(158, 210, 248, 0.16);
  border-bottom: 1px solid rgba(158, 210, 248, 0.2);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-shrink: 0;
}
.aur-comm-banner[data-tone="warn"] {
  background: rgba(74, 50, 34, 0.44);
  border-bottom-color: rgba(232, 195, 138, 0.26);
  color: #f4deb9;
}
.aur-comm-banner-link {
  appearance: none;
  border: none;
  background: none;
  color: #b7e2fc;
  font-family: inherit;
  font-size: 11px;
  font-weight: 700;
  cursor: pointer;
  text-decoration: underline;
  padding: 0;
  flex-shrink: 0;
}

/* 名录列表 */
.aur-comm-list {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  padding: 6px 10px 14px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.aur-comm-list::-webkit-scrollbar,
.aur-comm-messages::-webkit-scrollbar,
.aur-comm-drawer-body::-webkit-scrollbar {
  width: 5px;
}
.aur-comm-list::-webkit-scrollbar-thumb,
.aur-comm-messages::-webkit-scrollbar-thumb,
.aur-comm-drawer-body::-webkit-scrollbar-thumb {
  background: rgba(176, 214, 248, 0.28);
  border-radius: 99px;
}

.aur-comm-contact {
  appearance: none;
  width: 100%;
  text-align: left;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 9px 10px;
  border-radius: 14px;
  border: 1px solid rgba(180, 216, 248, 0.22);
  background: linear-gradient(135deg, rgba(24, 38, 66, 0.78) 0%, rgba(12, 19, 34, 0.86) 100%);
  color: inherit;
  font-family: inherit;
  cursor: pointer;
  transition: border-color 0.16s ease, background 0.16s ease, transform 0.14s ease;
}
.aur-comm-contact:hover,
.aur-comm-contact:focus-visible {
  border-color: rgba(192, 228, 252, 0.6);
  background: linear-gradient(135deg, rgba(34, 54, 90, 0.88) 0%, rgba(17, 28, 50, 0.92) 100%);
  transform: translateY(-1px);
  outline: none;
}
.aur-comm-avatar-wrap {
  position: relative;
  width: 44px;
  height: 44px;
  flex-shrink: 0;
  border-radius: 12px;
  border: 1px solid rgba(190, 224, 250, 0.42);
  background: radial-gradient(circle at 50% 35%, rgba(50, 76, 118, 0.85), rgba(14, 20, 34, 0.95));
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
}
.aur-comm-avatar-wrap.is-sm {
  width: 34px;
  height: 34px;
  border-radius: 10px;
}
.aur-comm-avatar-wrap.is-xs {
  width: 28px;
  height: 28px;
  border-radius: 9px;
}
.aur-comm-avatar-wrap img,
.aur-comm-avatar-wrap svg {
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center top;
  display: block;
}
.aur-comm-avatar-fallback {
  font-size: 16px;
  font-weight: 700;
  color: #dceeff;
}
.aur-comm-status-dot {
  position: absolute;
  right: 2px;
  bottom: 2px;
  width: 9px;
  height: 9px;
  border-radius: 50%;
  border: 1.5px solid #0c1220;
  background: #8cccf6;
}
.aur-comm-status-dot[data-state="present"] {
  background: #74e2b6;
}
.aur-comm-status-dot[data-state="warn"] {
  background: #e4b482;
}
.aur-comm-contact-body {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.aur-comm-contact-top {
  display: flex;
  align-items: center;
  gap: 5px;
  min-width: 0;
}
.aur-comm-contact-name {
  font-size: 14px;
  font-weight: 700;
  color: #f2f8ff;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.aur-comm-tag {
  font-size: 10px;
  padding: 1px 6px;
  border-radius: 999px;
  border: 1px solid rgba(184, 218, 248, 0.26);
  background: rgba(30, 46, 76, 0.76);
  color: #d3e6fb;
  white-space: nowrap;
  flex-shrink: 0;
}
.aur-comm-tag.is-aff {
  border-color: rgba(230, 174, 198, 0.4);
  background: rgba(74, 32, 52, 0.5);
  color: #f7cadb;
}
.aur-comm-tag.is-present {
  border-color: rgba(116, 226, 182, 0.38);
  background: rgba(20, 66, 56, 0.5);
  color: #aaf4d8;
}
.aur-comm-contact-time {
  margin-left: auto;
  font-size: 10.5px;
  color: var(--aur-comm-muted);
  white-space: nowrap;
}
.aur-comm-contact-preview {
  font-size: 12px;
  color: #9fb5d0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.aur-comm-empty {
  margin: auto 8px;
  padding: 20px 14px;
  text-align: center;
  border-radius: 16px;
  border: 1px dashed rgba(184, 218, 248, 0.26);
  background: rgba(16, 26, 46, 0.58);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
}
.aur-comm-empty-orb {
  width: 80px;
  height: 80px;
  object-fit: contain;
  animation: aurCommOrbFloat 3.6s ease-in-out infinite;
}
@keyframes aurCommOrbFloat {
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(-4px); }
}
.aur-comm-empty-title {
  font-size: 14px;
  font-weight: 700;
  color: #edf6ff;
}
.aur-comm-empty-desc {
  font-size: 12px;
  line-height: 1.65;
  color: #9cb3ce;
}

/* 会话页顶栏 */
.aur-comm-chat-head {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 8px 10px;
  border-bottom: 1px solid rgba(184, 218, 248, 0.18);
  background: linear-gradient(180deg, rgba(20, 32, 56, 0.8) 0%, rgba(12, 18, 32, 0.44) 100%);
  flex-shrink: 0;
}
.aur-comm-chat-meta {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.aur-comm-chat-name-row {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
.aur-comm-chat-name {
  font-size: 14px;
  font-weight: 700;
  color: #f4f9ff;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.aur-comm-chat-sub {
  font-size: 11px;
  color: var(--aur-comm-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.aur-comm-aff-flash {
  animation: aurCommPulse 0.75s ease;
}
@keyframes aurCommPulse {
  0% { transform: scale(1); }
  38% { transform: scale(1.14); }
  100% { transform: scale(1); }
}

/* 聊天流 */
.aur-comm-messages {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  padding: 10px 10px 10px;
  display: flex;
  flex-direction: column;
  gap: 9px;
}
.aur-comm-day-sep {
  align-self: center;
  font-size: 10.5px;
  color: #a4bedc;
  padding: 2px 10px;
  border-radius: 999px;
  border: 1px solid rgba(184, 218, 248, 0.18);
  background: rgba(18, 28, 48, 0.66);
}
.aur-comm-row {
  display: flex;
  align-items: flex-end;
  gap: 7px;
  max-width: 100%;
}
.aur-comm-row.is-player {
  flex-direction: row-reverse;
}
.aur-comm-bubble {
  max-width: 79%;
  padding: 8px 11px;
  border-radius: 14px;
  font-size: 13px;
  line-height: 1.6;
  word-break: break-word;
  white-space: pre-wrap;
  position: relative;
}
.aur-comm-row.is-char .aur-comm-bubble {
  border-bottom-left-radius: 5px;
  background: linear-gradient(145deg, rgba(28, 42, 72, 0.92) 0%, rgba(15, 22, 40, 0.94) 100%);
  border: 1px solid rgba(184, 220, 248, 0.3);
  color: #eff6ff;
}
.aur-comm-row.is-player .aur-comm-bubble {
  border-bottom-right-radius: 5px;
  background: linear-gradient(145deg, rgba(54, 86, 126, 0.86) 0%, rgba(28, 48, 78, 0.92) 100%);
  border: 1px solid rgba(186, 226, 252, 0.44);
  color: #f4fbff;
}
.aur-comm-bubble-time {
  display: block;
  margin-top: 3px;
  font-size: 9.5px;
  opacity: 0.66;
  text-align: right;
}

.aur-comm-sys-chip {
  align-self: center;
  max-width: 92%;
  padding: 3px 10px;
  border-radius: 999px;
  font-size: 11px;
  line-height: 1.45;
  text-align: center;
  border: 1px solid rgba(184, 218, 248, 0.2);
  background: rgba(18, 28, 48, 0.76);
  color: #c7ddf6;
}
.aur-comm-sys-chip.is-aff-pos {
  border-color: rgba(230, 174, 198, 0.42);
  background: rgba(76, 30, 50, 0.6);
  color: #f9d0e0;
}
.aur-comm-sys-chip.is-aff-neg {
  border-color: rgba(242, 154, 154, 0.42);
  background: rgba(78, 28, 30, 0.6);
  color: #f8c6c6;
}
.aur-comm-sys-chip.is-mem {
  border-color: rgba(158, 212, 248, 0.4);
  background: rgba(26, 50, 88, 0.6);
  color: #d4ebff;
}
.aur-comm-sys-chip.is-recalled {
  border-color: rgba(164, 192, 224, 0.2);
  background: rgba(16, 24, 42, 0.56);
  color: #9cb2cc;
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.aur-comm-reedit-btn {
  appearance: none;
  border: none;
  background: none;
  padding: 0;
  color: #9edbff;
  font-size: 11px;
  cursor: pointer;
  text-decoration: underline;
}
.aur-comm-reedit-btn:hover {
  color: #dff3ff;
}
.aur-comm-recall-btn {
  appearance: none;
  align-self: flex-end;
  margin-bottom: 3px;
  padding: 2px 6px;
  border-radius: 7px;
  border: 1px solid rgba(184, 218, 248, 0.16);
  background: rgba(16, 26, 46, 0.62);
  color: #93acc9;
  font-size: 10.5px;
  line-height: 1.3;
  cursor: pointer;
  flex-shrink: 0;
  opacity: 0.55;
  transition: opacity 0.15s ease, color 0.15s ease, border-color 0.15s ease, background 0.15s ease;
}
.aur-comm-row.is-player:hover .aur-comm-recall-btn,
.aur-comm-recall-btn:focus-visible {
  opacity: 1;
}
.aur-comm-recall-btn:hover:not(:disabled) {
  color: #eef7ff;
  border-color: rgba(192, 228, 252, 0.52);
  background: rgba(36, 58, 94, 0.85);
}
.aur-comm-recall-btn:disabled {
  opacity: 0.3;
  cursor: not-allowed;
}
@media (hover: none) {
  .aur-comm-recall-btn {
    opacity: 0.82;
  }
}

.aur-comm-typing {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 11px;
  border-radius: 12px;
  border: 1px solid rgba(184, 218, 248, 0.26);
  background: rgba(20, 32, 56, 0.82);
  color: #c2dcf8;
  font-size: 12px;
  align-self: flex-start;
}
.aur-comm-dots {
  display: inline-flex;
  gap: 3px;
}
.aur-comm-dots i {
  width: 4px;
  height: 4px;
  border-radius: 50%;
  background: #9cd6fa;
  animation: aurCommDot 1.1s infinite ease-in-out;
}
.aur-comm-dots i:nth-child(2) { animation-delay: 0.18s; }
.aur-comm-dots i:nth-child(3) { animation-delay: 0.36s; }
@keyframes aurCommDot {
  0%, 80%, 100% { opacity: 0.3; transform: scale(0.85); }
  40% { opacity: 1; transform: scale(1.18); }
}

/* 快捷起手签 + 输入栏 */
.aur-comm-composer {
  border-top: 1px solid rgba(184, 218, 248, 0.18);
  background: linear-gradient(180deg, rgba(16, 24, 42, 0.88) 0%, rgba(10, 15, 28, 0.96) 100%);
  padding: 7px 10px 10px;
  display: flex;
  flex-direction: column;
  gap: 7px;
  flex-shrink: 0;
}
.aur-comm-quick-row {
  display: flex;
  align-items: center;
  gap: 5px;
  overflow-x: auto;
  padding-bottom: 1px;
}
.aur-comm-quick-chip {
  appearance: none;
  padding: 3px 9px;
  border-radius: 999px;
  border: 1px solid rgba(184, 218, 248, 0.24);
  background: rgba(26, 40, 68, 0.74);
  color: #cfe3fa;
  font-family: inherit;
  font-size: 11px;
  white-space: nowrap;
  cursor: pointer;
  transition: border-color 0.14s ease, color 0.14s ease;
}
.aur-comm-quick-chip:hover {
  border-color: #c8e8fc;
  color: #ffffff;
}
.aur-comm-input-row {
  display: flex;
  align-items: flex-end;
  gap: 7px;
}
.aur-comm-textarea {
  flex: 1 1 auto;
  min-width: 0;
  min-height: 36px;
  max-height: 92px;
  padding: 8px 11px;
  border-radius: 12px;
  border: 1px solid rgba(184, 218, 248, 0.28);
  background: rgba(9, 14, 26, 0.9);
  color: #f0f7ff;
  font-family: inherit;
  font-size: 13px;
  line-height: 1.45;
  resize: none;
  outline: none;
}
.aur-comm-textarea:focus {
  border-color: rgba(176, 220, 252, 0.74);
}
.aur-comm-send-btn {
  appearance: none;
  height: 36px;
  padding: 0 12px 0 8px;
  border-radius: 12px;
  border: 1px solid rgba(186, 224, 250, 0.54);
  background: linear-gradient(180deg, rgba(60, 102, 152, 0.92) 0%, rgba(28, 50, 84, 0.96) 100%);
  color: #f2faff;
  font-family: inherit;
  font-size: 12.5px;
  font-weight: 700;
  cursor: pointer;
  white-space: nowrap;
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  transition: background 0.14s ease, border-color 0.14s ease, opacity 0.14s ease;
}
.aur-comm-send-btn img {
  width: 20px;
  height: 20px;
  object-fit: contain;
}
.aur-comm-send-btn:hover:not(:disabled) {
  border-color: #d6eeff;
  background: linear-gradient(180deg, rgba(72, 116, 170, 0.95) 0%, rgba(34, 60, 98, 0.98) 100%);
}
.aur-comm-send-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

/* 机内抽屉 */
.aur-comm-drawer {
  position: absolute;
  inset: 0;
  z-index: 10;
  display: flex;
  flex-direction: column;
  background: rgba(11, 16, 30, 0.88);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
}
.aur-comm-drawer[hidden] { display: none; }
.aur-comm-drawer-body {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  padding: 10px 12px 16px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.aur-comm-card {
  padding: 10px 12px;
  border-radius: 13px;
  border: 1px solid rgba(184, 218, 248, 0.22);
  background: rgba(20, 32, 56, 0.74);
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.aur-comm-seg {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
}
.aur-comm-seg-btn {
  appearance: none;
  height: 34px;
  border-radius: 10px;
  border: 1px solid rgba(184, 218, 248, 0.26);
  background: rgba(14, 22, 40, 0.86);
  color: #b9d0ea;
  font-family: inherit;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
  transition: border-color 0.14s ease, background 0.14s ease, color 0.14s ease;
}
.aur-comm-seg-btn[aria-pressed="true"] {
  border-color: #bce4fc;
  background: linear-gradient(180deg, rgba(60, 104, 156, 0.9) 0%, rgba(30, 54, 90, 0.96) 100%);
  color: #ffffff;
}
.aur-comm-field-label {
  font-size: 11.5px;
  color: #c1d8f2;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.aur-comm-input,
.aur-comm-select {
  width: 100%;
  height: 32px;
  padding: 0 9px;
  border-radius: 9px;
  border: 1px solid rgba(184, 218, 248, 0.28);
  background: rgba(9, 14, 26, 0.92);
  color: #eef6ff;
  font-family: inherit;
  font-size: 12.5px;
  outline: none;
}
.aur-comm-input:focus,
.aur-comm-select:focus {
  border-color: rgba(176, 220, 252, 0.72);
}
.aur-comm-row-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
}
.aur-comm-mem-item {
  padding: 8px 10px;
  border-radius: 10px;
  border: 1px solid rgba(164, 212, 248, 0.26);
  background: rgba(22, 38, 68, 0.6);
  font-size: 12px;
  line-height: 1.55;
  color: #dff0ff;
}
.aur-comm-unlock-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 10px;
  border-radius: 12px;
  border: 1px solid rgba(184, 218, 248, 0.22);
  background: rgba(18, 30, 52, 0.78);
}
.aur-comm-toast {
  position: absolute;
  left: 50%;
  bottom: 66px;
  transform: translateX(-50%);
  z-index: 20;
  max-width: 88%;
  padding: 6px 12px;
  border-radius: 999px;
  border: 1px solid rgba(186, 224, 250, 0.5);
  background: rgba(14, 24, 44, 0.96);
  color: #ebf7ff;
  font-size: 11.5px;
  pointer-events: none;
}
.aur-comm-toast[hidden] { display: none; }

@media (prefers-reduced-motion: reduce) {
  .aur-comm-device,
  .aur-comm-backdrop,
  .aur-comm-contact,
  .aur-comm-dots i,
  .aur-comm-aff-flash,
  .aur-comm-empty-orb {
    transition: none !important;
    animation: none !important;
  }
}
`;
  }

  function createCommunicatorController(options = {}) {
    const dataApi = options.dataApi || (typeof window !== 'undefined' ? window.AurelianCommunicatorData : null);
    if (!dataApi) {
      throw new Error('AurelianCommunicatorData 未加载，请先引入 communicator-data.js');
    }

    const hostWin = getHostWindow() || window;
    const inlineContainer = options.inlineContainer || null;
    const isInline = Boolean(inlineContainer);

    const state = {
      open: isInline,
      view: 'contacts', // 'contacts' | 'chat'
      activeChar: '',
      drawer: '', // '' | 'unlock' | 'memory' | 'settings'
      sending: false,
      typingText: '',
      pendingHotByChar: {}, // { [charName]: [{ sender, text, ts }] }
      clearSeqByChar: {},
      lastAffFlashChar: '',
      listenersBound: false,
      cleanupFns: [],
    };

    // ===== 数据适配器（自动适配 SillyTavern 真机 MVU 与离线预览回调）=====
    function getChatId() {
      if (typeof options.getChatId === 'function') return String(options.getChatId() || 'preview');
      try {
        const ctx = hostWin?.SillyTavern?.getContext?.();
        if (ctx && ctx.chatId) return String(ctx.chatId);
      } catch (_e) {}
      return 'aurelian_default_chat';
    }

    function readStatData() {
      if (typeof options.getStatData === 'function') {
        return options.getStatData() || { 世界: {}, 玩家: {}, 角色: {} };
      }
      try {
        const mvu = hostWin.Mvu || window.Mvu;
        if (mvu && typeof mvu.getMvuData === 'function') {
          const lastId = getLatestMessageId();
          if (lastId >= 0) {
            const mvuData = mvu.getMvuData({ type: 'message', message_id: lastId });
            if (mvuData && mvuData.stat_data) return mvuData.stat_data;
          }
        }
      } catch (_e) {}
      try {
        const th = hostWin.TavernHelper || window.TavernHelper;
        if (th && typeof th.getVariables === 'function') {
          const vars = th.getVariables({ type: 'message', message_id: 'latest' });
          if (vars && vars.stat_data) return vars.stat_data;
        }
      } catch (_e) {}
      return { 世界: {}, 玩家: {}, 角色: {} };
    }

    function getLatestMessageId() {
      try {
        const th = hostWin.TavernHelper || window.TavernHelper;
        if (th && typeof th.getLastMessageId === 'function') {
          const id = Number(th.getLastMessageId());
          if (Number.isFinite(id) && id >= 0) return id;
        }
        const ctx = hostWin?.SillyTavern?.getContext?.();
        if (ctx && Array.isArray(ctx.chat) && ctx.chat.length > 0) {
          return ctx.chat.length - 1;
        }
      } catch (_e) {}
      return -1;
    }

    async function mutateStatData(mutatorFn) {
      if (typeof options.mutateStatData === 'function') {
        const res = await options.mutateStatData(mutatorFn);
        notifyStatChanged();
        return res;
      }
      try {
        const mvu = hostWin.Mvu || window.Mvu;
        const msgId = getLatestMessageId();
        if (mvu && typeof mvu.getMvuData === 'function' && typeof mvu.replaceMvuData === 'function' && msgId >= 0) {
          const oldMvu = mvu.getMvuData({ type: 'message', message_id: msgId }) || {};
          const nextStat = JSON.parse(JSON.stringify(oldMvu.stat_data || { 世界: {}, 玩家: {}, 角色: {} }));
          mutatorFn(nextStat);
          await mvu.replaceMvuData({ ...oldMvu, stat_data: nextStat }, { type: 'message', message_id: msgId });
          notifyStatChanged();
          return { ok: true, persisted: 'mvu' };
        }
      } catch (err) {
        return { ok: false, error: String(err && err.message ? err.message : err) };
      }
      return { ok: false, error: '当前环境未检测到 MVU 运行时，仅保存本机缓存' };
    }

    function notifyStatChanged() {
      try {
        hostWin.dispatchEvent(new hostWin.CustomEvent('aurelian:communicator-stat-updated', { detail: { ts: Date.now() } }));
      } catch (_e) {}
      if (typeof options.onStateChange === 'function') {
        try { options.onStateChange(getDiagnostics()); } catch (_e) {}
      }
    }

    // ===== 本机持久化：聊天记录、API 配置、每日好感防刷账本、手动补录兜底 =====
    function loadJson(key, fallback) {
      const st = getSharedStorage();
      if (!st) return fallback;
      try {
        const raw = st.getItem(key);
        return raw ? JSON.parse(raw) : fallback;
      } catch (_e) {
        return fallback;
      }
    }

    function saveJson(key, val) {
      const st = getSharedStorage();
      if (!st) return;
      try { st.setItem(key, JSON.stringify(val)); } catch (_e) {}
    }

    function loadCommApiCfg() {
      const saved = loadJson(API_STORAGE_KEY, null);
      const out = { ...DEFAULT_COMM_API };
      if (saved && typeof saved === 'object') {
        out.mode = saved.mode === 'tavern' ? 'tavern' : 'independent';
        out.baseUrl = String(saved.baseUrl || '').trim();
        out.apiKey = String(saved.apiKey || '').trim();
        out.model = String(saved.model || '').trim();
        const t = Number(saved.temperature);
        if (Number.isFinite(t)) out.temperature = Math.max(0, Math.min(1.6, t));
        const mt = Number(saved.maxTokens);
        if (Number.isFinite(mt)) out.maxTokens = Math.max(128, Math.min(2048, Math.round(mt)));
        const to = Number(saved.timeoutSec);
        if (Number.isFinite(to)) out.timeoutSec = Math.max(8, Math.min(120, Math.round(to)));
        out.allowMockFallback = Boolean(saved.allowMockFallback);
      } else if (options.defaultMockFallback) {
        out.allowMockFallback = true;
      }
      return out;
    }

    function saveCommApiCfg(partial) {
      const next = { ...loadCommApiCfg(), ...(partial || {}) };
      saveJson(API_STORAGE_KEY, next);
      return next;
    }

    function loadWallpaperCfg() {
      const saved = loadJson(WALLPAPER_STORAGE_KEY, null);
      const out = { ...DEFAULT_WALLPAPER };
      if (saved && typeof saved === 'object') {
        const validIds = [...WALLPAPER_PRESETS.map(p => p.id), 'custom'];
        out.preset = validIds.includes(saved.preset) ? saved.preset : 'starfield';
        out.customUrl = isSafeImageSrc(saved.customUrl) ? String(saved.customUrl).trim() : '';
        const d = Number(saved.dim);
        if (Number.isFinite(d)) out.dim = Math.max(0.1, Math.min(0.85, d));
        if (out.preset === 'custom' && !out.customUrl) out.preset = 'starfield';
      }
      return out;
    }

    function saveWallpaperCfg(partial) {
      const next = { ...loadWallpaperCfg(), ...(partial || {}) };
      if (next.preset === 'custom' && !isSafeImageSrc(next.customUrl)) {
        next.preset = 'starfield';
      }
      saveJson(WALLPAPER_STORAGE_KEY, next);
      applyWallpaperToDom(next);
      return next;
    }

    function loadAllChats() {
      const all = loadJson(CHATS_STORAGE_KEY, {});
      const cid = getChatId();
      if (!all[cid] || typeof all[cid] !== 'object') all[cid] = {};
      return { all, chatBucket: all[cid] };
    }

    function getHistoryFor(charName) {
      const { chatBucket } = loadAllChats();
      return Array.isArray(chatBucket[charName]) ? chatBucket[charName] : [];
    }

    function appendMessagesFor(charName, items) {
      const { all, chatBucket } = loadAllChats();
      const list = Array.isArray(chatBucket[charName]) ? chatBucket[charName].slice() : [];
      for (const it of items) {
        list.push(it);
      }
      chatBucket[charName] = list.slice(-dataApi.MAX_LOCAL_HISTORY);
      saveJson(CHATS_STORAGE_KEY, all);
      return chatBucket[charName];
    }

    async function clearHistoryFor(charName, { clearMvuMemory = true } = {}) {
      state.clearSeqByChar[charName] = (state.clearSeqByChar[charName] || 0) + 1;
      const { all, chatBucket } = loadAllChats();
      delete chatBucket[charName];
      saveJson(CHATS_STORAGE_KEY, all);
      delete state.pendingHotByChar[charName];
      syncHotPromptInjection();
      let mvuCleared = false;
      if (clearMvuMemory) {
        const res = await mutateStatData((nextStat) => {
          if (nextStat.角色 && nextStat.角色[charName]) {
            nextStat.角色[charName].近期传讯记忆 = [];
          }
        });
        mvuCleared = Boolean(res && res.ok);
      }
      return { ok: true, mvuCleared };
    }

    async function recallMessageFor(charName, targetKey) {
      if (!charName || state.sending) return { ok: false, reason: 'busy' };
      const { all, chatBucket } = loadAllChats();
      const list = Array.isArray(chatBucket[charName]) ? chatBucket[charName].slice() : [];
      const idx = typeof targetKey === 'number'
        ? targetKey
        : list.findIndex(m => m && m.id && m.id === targetKey);
      if (idx < 0 || idx >= list.length) return { ok: false, reason: 'not_found' };
      const targetMsg = list[idx];
      if (!targetMsg || targetMsg.sender !== 'player') return { ok: false, reason: 'not_player' };

      state.clearSeqByChar[charName] = (state.clearSeqByChar[charName] || 0) + 1;
      const removedItems = list.slice(idx);
      const kept = list.slice(0, idx);
      kept.push({
        id: `rec_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        sender: 'sys',
        kind: 'recalled',
        text: '你撤回了一条消息',
        recalledText: String(targetMsg.text || ''),
        ts: Date.now(),
      });
      chatBucket[charName] = kept.slice(-dataApi.MAX_LOCAL_HISTORY);
      saveJson(CHATS_STORAGE_KEY, all);

      // 同步回溯短期热注入（移除该消息及之后的待注入原话）
      if (Array.isArray(state.pendingHotByChar[charName])) {
        const cutoffTs = Number(targetMsg.ts) || 0;
        const remainHot = cutoffTs > 0
          ? state.pendingHotByChar[charName].filter(item => (Number(item.ts) || 0) < cutoffTs)
          : [];
        if (remainHot.length) state.pendingHotByChar[charName] = remainHot;
        else delete state.pendingHotByChar[charName];
      }
      syncHotPromptInjection();

      // 回溯每日好感防刷配额
      const snap = targetMsg.snapshot;
      if (snap && snap.dateKey && snap.dayBudget) {
        const ledger = loadBudgetLedger();
        if (!ledger[snap.dateKey] || typeof ledger[snap.dateKey] !== 'object') {
          ledger[snap.dateKey] = {};
        }
        ledger[snap.dateKey][charName] = {
          pos: Number(snap.dayBudget.pos) || 0,
          neg: Number(snap.dayBudget.neg) || 0,
        };
        saveBudgetLedger(ledger);
      }

      // 回溯 MVU 角色好感度与近期传讯记忆至发送前快照
      let mvuRewound = false;
      if (snap && typeof snap === 'object') {
        const res = await mutateStatData((nextStat) => {
          if (!nextStat.角色 || !nextStat.角色[charName]) return;
          const target = nextStat.角色[charName];
          if (Number.isFinite(Number(snap.affinity))) {
            target.好感度 = Math.max(0, Math.min(100, Math.round(Number(snap.affinity))));
          }
          target.近期传讯记忆 = Array.isArray(snap.memories) ? snap.memories.slice(-dataApi.MAX_MEMORY_NOTES) : [];
        });
        mvuRewound = Boolean(res && res.ok);
      } else {
        // 兼容升级前的历史消息：尽力移除被撤回区间里产生的记忆条
        const removedMemSnippets = removedItems
          .filter(it => it && it.sender === 'sys' && it.kind === 'mem' && typeof it.text === 'string')
          .map(it => it.text.replace(/^✧\s*已记入主线传讯记忆：/, '').trim())
          .filter(Boolean);
        if (removedMemSnippets.length) {
          const res = await mutateStatData((nextStat) => {
            if (!nextStat.角色 || !nextStat.角色[charName]) return;
            const curMems = Array.isArray(nextStat.角色[charName].近期传讯记忆)
              ? nextStat.角色[charName].近期传讯记忆
              : [];
            nextStat.角色[charName].近期传讯记忆 = curMems.filter(
              m => !removedMemSnippets.some(sn => String(m || '').includes(sn.slice(0, 12)))
            );
          });
          mvuRewound = Boolean(res && res.ok);
        }
      }

      const removedTurns = removedItems.filter(it => it && it.sender === 'player').length;
      return { ok: true, mvuRewound, removedTurns, recalledText: String(targetMsg.text || '') };
    }

    function loadManualUnlocks() {
      const all = loadJson(MANUAL_UNLOCK_KEY, {});
      const cid = getChatId();
      return (all[cid] && typeof all[cid] === 'object') ? all[cid] : {};
    }

    function setManualUnlock(charName, enabled) {
      const all = loadJson(MANUAL_UNLOCK_KEY, {});
      const cid = getChatId();
      if (!all[cid] || typeof all[cid] !== 'object') all[cid] = {};
      if (enabled) all[cid][charName] = true;
      else delete all[cid][charName];
      saveJson(MANUAL_UNLOCK_KEY, all);
    }

    function loadBudgetLedger() {
      const all = loadJson(BUDGET_STORAGE_KEY, {});
      const cid = getChatId();
      return (all[cid] && typeof all[cid] === 'object') ? all[cid] : {};
    }

    function saveBudgetLedger(ledger) {
      const all = loadJson(BUDGET_STORAGE_KEY, {});
      const cid = getChatId();
      all[cid] = ledger;
      saveJson(BUDGET_STORAGE_KEY, all);
    }

    // ===== 一次性短期热注入（下一楼主线回复落地后自动清理）=====
    function syncHotPromptInjection() {
      const stat = readStatData();
      const hotText = dataApi.buildHotInjectText(state.pendingHotByChar, stat?.世界 || {});
      try {
        const th = hostWin.TavernHelper || window.TavernHelper || (typeof globalThis !== 'undefined' ? globalThis.TavernHelper : null);
        const injectFn = typeof options.injectPrompts === 'function'
          ? options.injectPrompts
          : (th && typeof th.injectPrompts === 'function' ? th.injectPrompts.bind(th) : (typeof globalThis !== 'undefined' && typeof globalThis.injectPrompts === 'function' ? globalThis.injectPrompts : null));
        const uninjectFn = typeof options.uninjectPrompts === 'function'
          ? options.uninjectPrompts
          : (th && typeof th.uninjectPrompts === 'function' ? th.uninjectPrompts.bind(th) : (typeof globalThis !== 'undefined' && typeof globalThis.uninjectPrompts === 'function' ? globalThis.uninjectPrompts : null));
        if (hotText) {
          if (injectFn) {
            injectFn([
              {
                id: dataApi.HOT_INJECT_ID,
                position: 'in_chat',
                depth: 1,
                should_scan: false,
                role: 'system',
                content: hotText,
              },
            ]);
          }
        } else if (uninjectFn) {
          uninjectFn([dataApi.HOT_INJECT_ID]);
        }
      } catch (_e) {}
      if (typeof options.onHotInjectChange === 'function') {
        try { options.onHotInjectChange(hotText); } catch (_e) {}
      }
      return hotText;
    }

    function flushHotInjectionAfterMainReply() {
      const hadPending = Object.keys(state.pendingHotByChar).length > 0;
      if (!hadPending) return false;
      state.pendingHotByChar = {};
      syncHotPromptInjection();
      render();
      return true;
    }

    // ===== 独立 API 调用器（复用总设置 / 专属快模型 / 酒馆 generateRaw / 演示 Mock）=====
    function getGlobalApiClient() {
      return hostWin.AurelianApiClient || window.AurelianApiClient || null;
    }

    function getTavernGenerateRaw() {
      if (typeof options.generateRaw === 'function') return options.generateRaw;
      if (typeof window.generateRaw === 'function') return window.generateRaw;
      if (typeof hostWin.generateRaw === 'function') return hostWin.generateRaw;
      if (typeof globalThis !== 'undefined' && typeof globalThis.generateRaw === 'function') return globalThis.generateRaw;
      if (window.TavernHelper && typeof window.TavernHelper.generateRaw === 'function') return window.TavernHelper.generateRaw;
      if (hostWin.TavernHelper && typeof hostWin.TavernHelper.generateRaw === 'function') return hostWin.TavernHelper.generateRaw;
      if (typeof globalThis !== 'undefined' && globalThis.TavernHelper && typeof globalThis.TavernHelper.generateRaw === 'function') return globalThis.TavernHelper.generateRaw;
      return null;
    }

    function getEffectiveIndependentConfig(cfg) {
      const globalApi = getGlobalApiClient();
      const gCfg = globalApi && typeof globalApi.getConfig === 'function'
        ? globalApi.getConfig({ redactKey: false })
        : null;
      const globalAllowed = Boolean(
        gCfg && gCfg.enabled && (!gCfg.scopes || gCfg.scopes.magicCommunicator !== false),
      );
      const baseUrl = cfg.baseUrl || (globalAllowed ? gCfg.baseUrl : '');
      const apiKey = cfg.apiKey || (globalAllowed ? gCfg.apiKey : '');
      const model = cfg.model || (globalAllowed ? gCfg.model : '');
      return {
        baseUrl: String(baseUrl || '').trim(),
        apiKey: String(apiKey || '').trim(),
        model: String(model || '').trim(),
        fromGlobal: !cfg.baseUrl && !cfg.model && globalAllowed && Boolean(gCfg.baseUrl && gCfg.model),
      };
    }

    function getActiveApiStatus() {
      const cfg = loadCommApiCfg();
      if (cfg.mode === 'tavern') {
        const ok = Boolean(getTavernGenerateRaw());
        return { mode: 'tavern', ready: ok, label: ok ? '跟随酒馆主 API' : '未检测到酒馆主 API', mock: !ok && cfg.allowMockFallback };
      }
      const eff = getEffectiveIndependentConfig(cfg);
      const ok = Boolean(eff.baseUrl && eff.model);
      return {
        mode: 'independent',
        ready: ok,
        label: ok ? `独立 API · ${eff.model}` : '独立 API 未配置',
        mock: !ok && cfg.allowMockFallback,
      };
    }

    async function callCommunicatorModel(messages, ctxInfo) {
      const cfg = loadCommApiCfg();
      const globalApi = getGlobalApiClient();

      if (cfg.mode === 'tavern') {
        const genRaw = getTavernGenerateRaw();
        if (genRaw) {
          const orderedPrompts = messages.map(m => ({ role: m.role, content: m.content }));
          const rawOut = await genRaw({ ordered_prompts: orderedPrompts, should_stream: false });
          return dataApi.parseCommunicatorReply(rawOut);
        }
        if (cfg.allowMockFallback) {
          await sleep(420);
          return dataApi.generateMockCommunicatorReply(ctxInfo);
        }
        throw new Error('当前环境未检测到酒馆主 API（generateRaw），请切换为「独立 API」。');
      }

      // 独立 API（优先使用通讯器内填写的参数，留空时自动沿用魔导总控台独立 API）
      const eff = getEffectiveIndependentConfig(cfg);
      if (eff.baseUrl && eff.model) {
        if (globalApi && typeof globalApi.chat === 'function') {
          const res = await globalApi.chat(messages, {
            ignoreEnabled: true,
            overrideConfig: {
              enabled: true,
              baseUrl: eff.baseUrl,
              apiKey: eff.apiKey,
              model: eff.model,
              temperature: cfg.temperature,
              maxTokens: cfg.maxTokens,
              timeoutSec: cfg.timeoutSec,
            },
          });
          return dataApi.parseCommunicatorReply(res.content);
        }
        const base = eff.baseUrl.replace(/\/+$/, '').replace(/\/chat\/completions$/i, '');
        const endpoint = /^https?:\/\/[^/]+$/i.test(base) ? `${base}/v1/chat/completions` : `${base}/chat/completions`;
        const headers = { 'Content-Type': 'application/json' };
        if (eff.apiKey) headers.Authorization = `Bearer ${eff.apiKey}`;
        const res = await fetch(endpoint, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            model: eff.model,
            messages,
            temperature: cfg.temperature,
            max_tokens: cfg.maxTokens,
            stream: false,
          }),
        });
        if (!res.ok) throw new Error(`接口返回 HTTP ${res.status}`);
        const data = await res.json();
        return dataApi.parseCommunicatorReply(data?.choices?.[0]?.message?.content || '');
      }

      if (cfg.allowMockFallback) {
        await sleep(420);
        return dataApi.generateMockCommunicatorReply(ctxInfo);
      }
      throw new Error('独立 API 未配置：请在通讯器右上角「设置」填写接口地址与模型，或切换为「跟随酒馆主 API」。');
    }

    function sleep(ms) {
      return new Promise(r => setTimeout(r, ms));
    }

    // ===== 联系人筛选 =====
    function getContactsInfo() {
      const stat = readStatData();
      const chars = (stat && stat.角色 && typeof stat.角色 === 'object') ? stat.角色 : {};
      const manual = loadManualUnlocks();
      const unlocked = [];
      const locked = [];

      for (const [name, entry] of Object.entries(chars)) {
        if (!entry || typeof entry !== 'object') continue;
        const isUnlocked = Boolean(entry.已交换传讯 || manual[name]);
        const item = { name, entry, unlocked: isUnlocked };
        if (isUnlocked) unlocked.push(item);
        else locked.push(item);
      }

      // 按最近聊天时间倒序，其次按在场与好感度倒序
      unlocked.sort((a, b) => {
        const ha = getHistoryFor(a.name);
        const hb = getHistoryFor(b.name);
        const ta = ha.length ? (ha[ha.length - 1].ts || 0) : 0;
        const tb = hb.length ? (hb[hb.length - 1].ts || 0) : 0;
        if (tb !== ta) return tb - ta;
        if (Boolean(b.entry.在场) !== Boolean(a.entry.在场)) return b.entry.在场 ? 1 : -1;
        return (Number(b.entry.好感度) || 0) - (Number(a.entry.好感度) || 0);
      });

      return { stat, unlocked, locked };
    }

    function renderAvatarNode(charName, stat, sizeClass = '') {
      const wrap = el('div', { class: `aur-comm-avatar-wrap${sizeClass ? ` ${sizeClass}` : ''}` });
      const pxSize = sizeClass === 'is-xs' ? 28 : (sizeClass === 'is-sm' ? 34 : 46);
      const engine = (typeof globalThis !== 'undefined' && globalThis.AurelianAvatarEngine)
        || window.AurelianAvatarEngine
        || hostWin.AurelianAvatarEngine;
      let rendered = false;
      if (engine && typeof engine.renderAvatarInto === 'function') {
        try {
          engine.renderAvatarInto(wrap, charName, { statData: stat, size: pxSize });
          rendered = wrap.childNodes.length > 0;
        } catch (_e) {}
      }
      if (!rendered) {
        wrap.appendChild(el('span', { class: 'aur-comm-avatar-fallback', text: String(charName || '?').slice(0, 1) }));
      }
      return wrap;
    }

    // ===== DOM 骨架挂载（幂等单例）=====
    function readActiveFontProfile() {
      try {
        const store = hostWin.AurelianSettingsStore || window.AurelianSettingsStore;
        if (store && typeof store.loadSettings === 'function') {
          const s = store.loadSettings();
          if (s && (s.fontProfile === 'fusion' || s.fontProfile === 'pixel' || s.fontProfile === 'ark')) return 'fusion';
          return 'default';
        }
      } catch (_e) {}
      try {
        const saved = loadJson(SETTINGS_STORAGE_KEY, null);
        if (saved && (saved.fontProfile === 'fusion' || saved.fontProfile === 'pixel' || saved.fontProfile === 'ark')) {
          return 'fusion';
        }
      } catch (_e) {}
      try {
        const attr = document.documentElement?.dataset?.aurFont;
        if (attr === 'fusion' || attr === 'pixel' || attr === 'ark') return 'fusion';
      } catch (_e) {}
      return 'default';
    }

    function syncFontProfile() {
      if (!rootEl) return;
      rootEl.dataset.aurFont = readActiveFontProfile();
    }

    function ensureStyles() {
      const doc = document;
      if (!doc.getElementById(DEFAULT_FONT_LINK_ID)) {
        const linkEl = doc.createElement('link');
        linkEl.id = DEFAULT_FONT_LINK_ID;
        linkEl.rel = 'stylesheet';
        linkEl.href = DEFAULT_FONT_CSS_URL;
        (doc.head || doc.documentElement).appendChild(linkEl);
      }
      let tag = doc.getElementById(STYLE_ID);
      const css = buildStyles();
      if (!tag) {
        tag = doc.createElement('style');
        tag.id = STYLE_ID;
        (doc.head || doc.documentElement).appendChild(tag);
      }
      if (tag.textContent !== css) tag.textContent = css;
    }

    let rootEl = null;
    let deviceEl = null;
    let sysbarEl = null;
    let screenEl = null;
    let wpLayerEl = null;
    let wpStarsEl = null;
    let wpDimEl = null;
    let toastEl = null;
    let toastTimer = 0;

    function applyWallpaperToDom(cfgArg) {
      if (!wpLayerEl || !wpDimEl) return;
      const cfg = cfgArg || loadWallpaperCfg();
      if (cfg.preset === 'custom' && isSafeImageSrc(cfg.customUrl)) {
        wpLayerEl.style.backgroundImage = `url("${cfg.customUrl.replace(/"/g, '%22')}")`;
        wpLayerEl.style.backgroundSize = 'cover';
        if (wpStarsEl) wpStarsEl.style.opacity = '0.35';
        wpDimEl.style.background = `rgba(7, 10, 19, ${cfg.dim.toFixed(2)})`;
      } else {
        const preset = WALLPAPER_PRESETS.find(p => p.id === cfg.preset) || WALLPAPER_PRESETS[0];
        wpLayerEl.style.backgroundImage = preset.bg;
        wpLayerEl.style.backgroundSize = '100% 100%';
        if (wpStarsEl) wpStarsEl.style.opacity = '1';
        wpDimEl.style.background = 'transparent';
      }
    }

    function showToast(msg) {
      if (!toastEl) return;
      toastEl.textContent = String(msg || '');
      toastEl.hidden = false;
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => {
        if (toastEl) toastEl.hidden = true;
      }, 2400);
    }

    function updateViewportMode() {
      if (!rootEl) return;
      if (isInline) {
        rootEl.dataset.inline = 'true';
        rootEl.dataset.mobile = 'false';
        return;
      }
      const vv = window.visualViewport || null;
      const vw = Math.round(
        (vv && Number.isFinite(vv.width) && vv.width > 0 ? vv.width : 0)
        || window.innerWidth
        || document.documentElement?.clientWidth
        || 1280
      );
      const vh = Math.round(
        (vv && Number.isFinite(vv.height) && vv.height > 0 ? vv.height : 0)
        || window.innerHeight
        || document.documentElement?.clientHeight
        || 800
      );
      const vvTop = vv && Number.isFinite(vv.offsetTop) ? Math.max(0, Math.round(vv.offsetTop)) : 0;
      const vvLeft = vv && Number.isFinite(vv.offsetLeft) ? Math.max(0, Math.round(vv.offsetLeft)) : 0;
      let isTouch = false;
      try {
        isTouch = Boolean(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
      } catch (_e) {}
      const isMob = vw <= 768 || (isTouch && vw <= 900) || vh <= 560;
      rootEl.dataset.mobile = String(isMob);
      if (isMob) {
        if (rootEl.style && typeof rootEl.style.setProperty === 'function') {
          rootEl.style.setProperty('--aur-comm-vv-w', `${vw}px`);
          rootEl.style.setProperty('--aur-comm-vv-h', `${vh}px`);
          rootEl.style.setProperty('--aur-comm-vv-top', `${vvTop}px`);
          rootEl.style.setProperty('--aur-comm-vv-left', `${vvLeft}px`);
        }
        if (deviceEl) {
          deviceEl.style.left = '';
          deviceEl.style.top = '';
          deviceEl.style.right = '';
          deviceEl.style.bottom = '';
        }
      } else {
        if (rootEl.style && typeof rootEl.style.removeProperty === 'function') {
          rootEl.style.removeProperty('--aur-comm-vv-w');
          rootEl.style.removeProperty('--aur-comm-vv-h');
          rootEl.style.removeProperty('--aur-comm-vv-top');
          rootEl.style.removeProperty('--aur-comm-vv-left');
        }
        if (deviceEl) {
          const savedPos = loadJson(POS_STORAGE_KEY, null);
          if (savedPos && Number.isFinite(savedPos.left) && Number.isFinite(savedPos.top)) {
            const maxL = Math.max(8, vw - 392 - 8);
            const maxT = Math.max(36, vh - 120);
            deviceEl.style.left = `${Math.min(maxL, Math.max(8, savedPos.left))}px`;
            deviceEl.style.top = `${Math.min(maxT, Math.max(36, savedPos.top))}px`;
            deviceEl.style.right = 'auto';
            deviceEl.style.bottom = 'auto';
          }
        }
      }
    }

    function bindDrag(handleEl) {
      if (isInline || !handleEl || !deviceEl) return;
      let drag = null;
      handleEl.addEventListener('pointerdown', (ev) => {
        if (rootEl.dataset.mobile === 'true') return;
        if (ev.target && ev.target.closest('button')) return;
        const rect = deviceEl.getBoundingClientRect();
        drag = {
          id: ev.pointerId,
          startX: ev.clientX,
          startY: ev.clientY,
          origLeft: rect.left,
          origTop: rect.top,
        };
        try { handleEl.setPointerCapture(ev.pointerId); } catch (_e) {}
      });
      handleEl.addEventListener('pointermove', (ev) => {
        if (!drag || ev.pointerId !== drag.id) return;
        const dx = ev.clientX - drag.startX;
        const dy = ev.clientY - drag.startY;
        const maxL = Math.max(8, window.innerWidth - deviceEl.offsetWidth - 8);
        const maxT = Math.max(8, window.innerHeight - 80);
        const nextL = Math.min(maxL, Math.max(8, Math.round(drag.origLeft + dx)));
        const nextT = Math.min(maxT, Math.max(8, Math.round(drag.origTop + dy)));
        deviceEl.style.left = `${nextL}px`;
        deviceEl.style.top = `${nextT}px`;
        deviceEl.style.right = 'auto';
        deviceEl.style.bottom = 'auto';
      });
      const finish = (ev) => {
        if (!drag || ev.pointerId !== drag.id) return;
        const rect = deviceEl.getBoundingClientRect();
        saveJson(POS_STORAGE_KEY, { left: Math.round(rect.left), top: Math.round(rect.top) });
        drag = null;
      };
      handleEl.addEventListener('pointerup', finish);
      handleEl.addEventListener('pointercancel', finish);
    }

    function mount() {
      ensureStyles();
      const existing = document.getElementById(ROOT_ID);
      if (existing && !isInline) existing.remove();

      const backdrop = el('div', {
        class: 'aur-comm-backdrop',
        onClick: () => close(),
      });

      sysbarEl = el('div', { class: 'aur-comm-sysbar' });
      screenEl = el('div', { class: 'aur-comm-screen' });
      wpLayerEl = el('div', { class: 'aur-comm-wallpaper-layer', 'aria-hidden': 'true' });
      wpStarsEl = el('div', { class: 'aur-comm-wallpaper-stars', 'aria-hidden': 'true' });
      wpDimEl = el('div', { class: 'aur-comm-wallpaper-dim', 'aria-hidden': 'true' });
      toastEl = el('div', { class: 'aur-comm-toast', role: 'status', 'aria-live': 'polite', hidden: true });

      const innerEl = el('div', { class: 'aur-comm-inner' }, [wpLayerEl, wpStarsEl, wpDimEl, sysbarEl, screenEl, toastEl]);
      applyWallpaperToDom();
      const frameClip = el('div', { class: 'aur-comm-frame-clip', 'aria-hidden': 'true' }, [
        el('div', { class: 'aur-comm-crystal-frame' }),
      ]);
      const crestTop = el('img', {
        class: 'aur-comm-crest-top',
        src: resolveAssetUrl('../../assets/ui/communicator/crest-top.webp'),
        alt: '',
        'aria-hidden': 'true',
      });
      const cornerBL = el('div', { class: 'aur-comm-corner-bl', 'aria-hidden': 'true' });
      const cornerBR = el('div', { class: 'aur-comm-corner-br', 'aria-hidden': 'true' });

      deviceEl = el('section', {
        class: 'aur-comm-device',
        role: 'dialog',
        'aria-label': '魔法通讯器',
      }, [innerEl, frameClip, crestTop, cornerBL, cornerBR]);

      rootEl = el('div', {
        id: ROOT_ID,
        dataset: { open: String(state.open), inline: String(isInline), mobile: 'false' },
      }, [backdrop, deviceEl]);

      if (isInline) {
        inlineContainer.innerHTML = '';
        inlineContainer.appendChild(rootEl);
      } else {
        document.body.appendChild(rootEl);
      }

      updateViewportMode();
      syncFontProfile();
      bindDrag(sysbarEl);

      const onResize = () => updateViewportMode();
      const onSettingsSync = () => syncFontProfile();
      const onStorageSync = (ev) => {
        if (!ev || !ev.key || ev.key === SETTINGS_STORAGE_KEY) syncFontProfile();
      };
      const onKeyDown = (ev) => {
        if (ev.key === 'Escape' && state.open && !isInline) {
          if (state.drawer) {
            state.drawer = '';
            render();
          } else {
            close();
          }
        }
      };
      window.addEventListener('resize', onResize);
      window.addEventListener('orientationchange', onResize);
      window.addEventListener('keydown', onKeyDown);
      window.addEventListener(SETTINGS_SYNC_EVENT, onSettingsSync);
      window.addEventListener('storage', onStorageSync);
      state.cleanupFns.push(
        () => window.removeEventListener('resize', onResize),
        () => window.removeEventListener('orientationchange', onResize),
        () => window.removeEventListener('keydown', onKeyDown),
        () => window.removeEventListener(SETTINGS_SYNC_EVENT, onSettingsSync),
        () => window.removeEventListener('storage', onStorageSync)
      );
      if (window.visualViewport && typeof window.visualViewport.addEventListener === 'function') {
        const vv = window.visualViewport;
        vv.addEventListener('resize', onResize);
        vv.addEventListener('scroll', onResize);
        state.cleanupFns.push(
          () => vv.removeEventListener('resize', onResize),
          () => vv.removeEventListener('scroll', onResize)
        );
      }
      if (hostWin && hostWin !== window && typeof hostWin.addEventListener === 'function') {
        hostWin.addEventListener(SETTINGS_SYNC_EVENT, onSettingsSync);
        hostWin.addEventListener('storage', onStorageSync);
        state.cleanupFns.push(
          () => hostWin.removeEventListener(SETTINGS_SYNC_EVENT, onSettingsSync),
          () => hostWin.removeEventListener('storage', onStorageSync)
        );
      }

      bindHostEvents();
      render();
    }

    function bindHostEvents() {
      if (state.listenersBound) return;
      state.listenersBound = true;
      // 监听主线 AI 新回复：自动卸载一次性热注入，长期记忆留在 MVU
      try {
        const ctx = hostWin?.SillyTavern?.getContext?.();
        const es = ctx?.eventSource;
        const et = ctx?.eventTypes;
        if (es && et && typeof es.on === 'function') {
          const onMsgRecv = () => flushHotInjectionAfterMainReply();
          const onChatChange = () => {
            state.pendingHotByChar = {};
            state.activeChar = '';
            state.view = 'contacts';
            syncHotPromptInjection();
            render();
          };
          if (et.MESSAGE_RECEIVED) {
            es.on(et.MESSAGE_RECEIVED, onMsgRecv);
            state.cleanupFns.push(() => { try { es.off?.(et.MESSAGE_RECEIVED, onMsgRecv); } catch (_e) {} });
          }
          if (et.CHAT_CHANGED) {
            es.on(et.CHAT_CHANGED, onChatChange);
            state.cleanupFns.push(() => { try { es.off?.(et.CHAT_CHANGED, onChatChange); } catch (_e) {} });
          }
        }
      } catch (_e) {}
    }

    // ===== 发送短讯主流程（独立 API + 错峰连发 + MVU 好感/记忆双落盘 + 短期热注入）=====
    async function sendUserMessage(rawText) {
      const text = String(rawText || '').trim();
      if (!text || !state.activeChar || state.sending) return;

      const charName = state.activeChar;
      const sendSeq = state.clearSeqByChar[charName] || 0;
      const statBefore = readStatData();
      const world = statBefore?.世界 || {};
      const player = statBefore?.玩家 || {};
      const charEntry = statBefore?.角色?.[charName];
      if (!charEntry) {
        showToast('未在当前存档中找到该角色');
        return;
      }

      const nowTime = String(world.时间 || new Date().toTimeString().slice(0, 5));
      const historyBefore = getHistoryFor(charName);
      const dateKey = String(world.日期 || '星历日常').trim();
      const ledgerBefore = loadBudgetLedger();
      const curUsed = (ledgerBefore[dateKey] && ledgerBefore[dateKey][charName]) || { pos: 0, neg: 0 };
      const snapshotBefore = {
        affinity: Math.max(0, Math.min(100, Math.round(Number(charEntry.好感度) || 0))),
        memories: Array.isArray(charEntry.近期传讯记忆)
          ? charEntry.近期传讯记忆.map(s => String(s || '').trim()).filter(Boolean)
          : [],
        dateKey,
        dayBudget: { pos: Number(curUsed.pos) || 0, neg: Number(curUsed.neg) || 0 },
      };
      const playerMsgTs = Date.now();
      const playerMsgId = `pm_${playerMsgTs}_${Math.random().toString(36).slice(2, 7)}`;
      appendMessagesFor(charName, [{
        id: playerMsgId,
        sender: 'player',
        text,
        time: nowTime,
        ts: playerMsgTs,
        snapshot: snapshotBefore,
      }]);

      state.sending = true;
      state.typingText = `${charName}正在凝聚魔纹…`;
      render();
      scrollMessagesToBottom();

      try {
        const apiMessages = dataApi.buildCommunicatorMessages({
          charName,
          charEntry,
          world,
          player,
          history: historyBefore,
          userText: text,
          dayBudget: { dateKey, posUsed: curUsed.pos, negUsed: curUsed.neg },
        });

        const parsed = await callCommunicatorModel(apiMessages, {
          charName,
          charEntry,
          world,
          player,
          userText: text,
        });

        // 若等待回复期间用户已点击「清空记录」，丢弃本次过期回复，防止回写旧记忆
        if ((state.clearSeqByChar[charName] || 0) !== sendSeq) {
          return;
        }

        const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        const replies = parsed.replies || [];

        // 逐条错峰弹出气泡，模拟真实短讯连发
        for (let i = 0; i < replies.length; i++) {
          if (i > 0) {
            state.typingText = `${charName}正在继续回复…`;
            render();
            scrollMessagesToBottom();
            await sleep(reducedMotion ? 60 : Math.min(700, 320 + replies[i].length * 14));
          }
          appendMessagesFor(charName, [{
            sender: 'char',
            text: replies[i],
            time: nowTime,
            ts: Date.now(),
            isMock: Boolean(parsed.isMock),
          }]);
          render();
          scrollMessagesToBottom();
        }

        // 1. 短期热注入队列（供下一轮主线精准接话；时间戳不早于玩家该条消息，便于撤回精确裁剪）
        if (!Array.isArray(state.pendingHotByChar[charName])) state.pendingHotByChar[charName] = [];
        state.pendingHotByChar[charName].push({ sender: 'player', text, ts: playerMsgTs });
        for (const r of replies) {
          state.pendingHotByChar[charName].push({ sender: 'char', text: r, ts: Math.max(Date.now(), playerMsgTs + 1) });
        }
        state.pendingHotByChar[charName] = state.pendingHotByChar[charName].slice(-6);
        syncHotPromptInjection();

        // 2. 好感防刷预算结算 + MVU 好感与长期记忆写回
        const budgetRes = dataApi.applyDailyAffinityBudget({
          delta: parsed.affinityDelta,
          dateKey,
          charName,
          ledger: ledgerBefore,
        });
        saveBudgetLedger(budgetRes.nextLedger);

        const sysChips = [];
        const hasAffChange = budgetRes.appliedDelta !== 0;
        const hasMemNote = Boolean(parsed.memoryNote);

        if (hasAffChange || hasMemNote) {
          await mutateStatData((nextStat) => {
            if (!nextStat.角色 || !nextStat.角色[charName]) return;
            const target = nextStat.角色[charName];
            if (hasAffChange) {
              const curAff = Math.max(0, Math.min(100, Math.round(Number(target.好感度) || 0)));
              target.好感度 = Math.max(0, Math.min(100, curAff + budgetRes.appliedDelta));
            }
            if (hasMemNote) {
              target.近期传讯记忆 = dataApi.mergeMemoryNotes(target.近期传讯记忆, parsed.memoryNote, nextStat.世界 || world);
            }
          });
        }

        if (hasAffChange) {
          const sign = budgetRes.appliedDelta > 0 ? '+' : '';
          const reasonPart = parsed.affinityReason ? ` · ${parsed.affinityReason}` : '';
          sysChips.push({
            sender: 'sys',
            kind: budgetRes.appliedDelta > 0 ? 'aff-pos' : 'aff-neg',
            text: `✦ 好感度 ${sign}${budgetRes.appliedDelta}${reasonPart}`,
            ts: Date.now(),
          });
          state.lastAffFlashChar = charName;
        } else if (budgetRes.capped && parsed.affinityDelta !== 0) {
          sysChips.push({
            sender: 'sys',
            kind: 'info',
            text: `◇ 今日与${charName}的通讯器好感变动已达上限（+${dataApi.DAILY_POS_CAP} / ${dataApi.DAILY_NEG_CAP}）`,
            ts: Date.now(),
          });
        }

        if (hasMemNote) {
          sysChips.push({
            sender: 'sys',
            kind: 'mem',
            text: `✧ 已记入主线传讯记忆：${parsed.memoryNote}`,
            ts: Date.now(),
          });
        }

        if (sysChips.length) {
          appendMessagesFor(charName, sysChips);
        }
      } catch (err) {
        const msg = String(err && err.message ? err.message : err);
        appendMessagesFor(charName, [{
          sender: 'sys',
          kind: 'aff-neg',
          text: `⚠ 传讯未能送达：${msg}`,
          ts: Date.now(),
        }]);
        showToast(msg.slice(0, 48));
      } finally {
        state.sending = false;
        state.typingText = '';
        render();
        scrollMessagesToBottom();
        setTimeout(() => { state.lastAffFlashChar = ''; }, 950);
      }
    }

    async function unlockContact(charName) {
      setManualUnlock(charName, true);
      const res = await mutateStatData((nextStat) => {
        if (nextStat.角色 && nextStat.角色[charName]) {
          nextStat.角色[charName].已交换传讯 = true;
        }
      });
      showToast(res && res.ok ? `已与「${charName}」铭刻灵识印记` : `已在本地补录「${charName}」`);
      render();
    }

    function scrollMessagesToBottom() {
      if (!screenEl) return;
      const box = screenEl.querySelector('.aur-comm-messages');
      if (box) {
        requestAnimationFrame(() => { box.scrollTop = box.scrollHeight; });
      }
    }

    // ===== 渲染系统条 =====
    function renderSysbar(stat, activeEntry) {
      const world = stat?.世界 || {};
      const sig = dataApi.evaluateSignalQuality(world, activeEntry);
      const timeStr = String(world.时间 || '12:00');
      const locStr = String(world.当前地点 || world.当前大区 || '奥瑞利安');

      sysbarEl.innerHTML = '';
      const crystals = el('span', {
        class: 'aur-comm-crystals',
        title: `${sig.label}：${sig.note}`,
        dataset: { level: String(sig.level), tone: sig.tone },
        'aria-label': sig.label,
      }, [el('span'), el('span'), el('span'), el('span')]);

      const left = el('div', { class: 'aur-comm-sig-wrap' }, [
        crystals,
        el('span', { class: 'aur-comm-clock', text: timeStr }),
        el('span', { class: 'aur-comm-loc-mini', text: locStr, title: locStr }),
      ]);

      const actions = el('div', { class: 'aur-comm-sys-actions' }, [
        el('button', {
          type: 'button',
          class: 'aur-comm-icon-btn',
          title: '通讯器 API 设置',
          'aria-label': '通讯器 API 设置',
          text: '⚙',
          onClick: () => {
            state.drawer = state.drawer === 'settings' ? '' : 'settings';
            render();
          },
        }),
        !isInline ? el('button', {
          type: 'button',
          class: 'aur-comm-icon-btn',
          title: '关闭魔法通讯器（Esc）',
          'aria-label': '关闭魔法通讯器',
          text: '✕',
          onClick: () => close(),
        }) : null,
      ]);

      sysbarEl.appendChild(left);
      sysbarEl.appendChild(actions);
    }

    // ===== 渲染联系人首页 =====
    function renderContactsView(info) {
      const { stat, unlocked, locked } = info;
      const apiStatus = getActiveApiStatus();
      const pendingCount = Object.values(state.pendingHotByChar).reduce((acc, arr) => acc + (Array.isArray(arr) ? arr.length : 0), 0);

      const head = el('div', { class: 'aur-comm-head' }, [
        el('div', { class: 'aur-comm-title-wrap' }, [
          el('h2', { class: 'aur-comm-title' }, [
            el('img', {
              class: 'aur-comm-title-icon',
              src: resolveAssetUrl('../../assets/ui/communicator/icon-device.webp'),
              alt: '',
              'aria-hidden': 'true',
            }),
            el('span', { text: '魔法通讯器' }),
          ]),
          el('div', { class: 'aur-comm-sub', text: `已铭刻 ${unlocked.length} 位 · ${apiStatus.mock ? '离线演示模拟态' : apiStatus.label}` }),
        ]),
        el('button', {
          type: 'button',
          class: 'aur-comm-pill-btn is-gold',
          text: locked.length ? `+ 补录 (${locked.length})` : '+ 补录角色',
          onClick: () => {
            state.drawer = 'unlock';
            render();
          },
        }),
      ]);

      const nodes = [head, el('div', { class: 'aur-comm-divider-bar', 'aria-hidden': 'true' })];

      if (!apiStatus.ready && !apiStatus.mock) {
        nodes.push(el('div', { class: 'aur-comm-banner', dataset: { tone: 'warn' } }, [
          el('span', { text: '尚未配置可用独立 API，发消息前请先配置。' }),
          el('button', {
            type: 'button',
            class: 'aur-comm-banner-link',
            text: '去设置',
            onClick: () => { state.drawer = 'settings'; render(); },
          }),
        ]));
      } else if (pendingCount > 0) {
        nodes.push(el('div', { class: 'aur-comm-banner' }, [
          el('span', { text: `✧ 已有 ${pendingCount} 句近期私聊待下轮主线自动承接` }),
        ]));
      }

      const list = el('div', { class: 'aur-comm-list' });
      if (!unlocked.length) {
        list.appendChild(el('div', { class: 'aur-comm-empty' }, [
          el('img', {
            class: 'aur-comm-empty-orb',
            src: resolveAssetUrl('../../assets/ui/communicator/signal-orb.webp'),
            alt: '',
            'aria-hidden': 'true',
          }),
          el('div', { class: 'aur-comm-empty-title', text: '灵识名录尚未铭刻联系人' }),
          el('div', { class: 'aur-comm-empty-desc', text: '在主线剧情中与角色交换传讯印记、开局设为初始羁绊旧识，或点上方「+ 补录角色」手动点亮已结识人物。' }),
          locked.length ? el('button', {
            type: 'button',
            class: 'aur-comm-pill-btn is-gold',
            text: `查看 ${locked.length} 位已结识角色`,
            onClick: () => { state.drawer = 'unlock'; render(); },
          }) : null,
        ]));
      } else {
        for (const item of unlocked) {
          const hist = getHistoryFor(item.name);
          const lastMsg = [...hist].reverse().find(m => m.sender === 'player' || m.sender === 'char');
          const sig = dataApi.evaluateSignalQuality(stat?.世界 || {}, item.entry);
          const avatar = renderAvatarNode(item.name, stat);
          avatar.appendChild(el('span', {
            class: 'aur-comm-status-dot',
            dataset: { state: item.entry.在场 ? 'present' : (sig.tone === 'warn' ? 'warn' : 'normal') },
          }));

          const previewText = lastMsg
            ? `${lastMsg.sender === 'player' ? '你：' : ''}${lastMsg.text}`
            : `${item.entry.所在地点 || '大陆某处'} · ${item.entry.当前状态 || '可发起传讯'}`;

          const card = el('button', {
            type: 'button',
            class: 'aur-comm-contact',
            onClick: () => {
              state.activeChar = item.name;
              state.view = 'chat';
              state.drawer = '';
              render();
              scrollMessagesToBottom();
            },
          }, [
            avatar,
            el('div', { class: 'aur-comm-contact-body' }, [
              el('div', { class: 'aur-comm-contact-top' }, [
                el('span', { class: 'aur-comm-contact-name', text: item.name }),
                el('span', { class: 'aur-comm-tag', text: item.entry.关系定位 || '熟人' }),
                el('span', { class: 'aur-comm-tag is-aff', text: `♥ ${Math.round(Number(item.entry.好感度) || 0)}` }),
                item.entry.在场 ? el('span', { class: 'aur-comm-tag is-present', text: '身旁' }) : null,
                lastMsg && lastMsg.time ? el('span', { class: 'aur-comm-contact-time', text: lastMsg.time }) : null,
              ]),
              el('div', { class: 'aur-comm-contact-preview', text: previewText }),
            ]),
          ]);
          list.appendChild(card);
        }
      }

      nodes.push(list);
      return nodes;
    }

    // ===== 渲染单人聊天频道 =====
    function renderChatView(info) {
      const { stat } = info;
      const charName = state.activeChar;
      const charEntry = stat?.角色?.[charName];
      if (!charEntry) {
        state.view = 'contacts';
        state.activeChar = '';
        return renderContactsView(info);
      }

      const aff = Math.round(Number(charEntry.好感度) || 0);
      const memories = Array.isArray(charEntry.近期传讯记忆) ? charEntry.近期传讯记忆.filter(Boolean) : [];
      const sig = dataApi.evaluateSignalQuality(stat?.世界 || {}, charEntry);
      const hist = getHistoryFor(charName);

      const affTag = el('span', {
        class: `aur-comm-tag is-aff${state.lastAffFlashChar === charName ? ' aur-comm-aff-flash' : ''}`,
        text: `♥ ${aff}`,
      });

      const chatHead = el('div', { class: 'aur-comm-chat-head' }, [
        el('button', {
          type: 'button',
          class: 'aur-comm-icon-btn',
          'aria-label': '返回灵识名录',
          text: '‹',
          onClick: () => {
            state.view = 'contacts';
            state.drawer = '';
            render();
          },
        }),
        renderAvatarNode(charName, stat, 'is-sm'),
        el('div', { class: 'aur-comm-chat-meta' }, [
          el('div', { class: 'aur-comm-chat-name-row' }, [
            el('span', { class: 'aur-comm-chat-name', text: charName }),
            affTag,
          ]),
          el('div', {
            class: 'aur-comm-chat-sub',
            text: `${charEntry.在场 ? '就在身旁' : (charEntry.所在地点 || '未知地点')} · ${sig.label}`,
          }),
        ]),
        el('button', {
          type: 'button',
          class: 'aur-comm-pill-btn',
          title: '查看已沉淀到主线的传讯记忆',
          text: `记忆 ${memories.length}/${dataApi.MAX_MEMORY_NOTES}`,
          onClick: () => {
            state.drawer = 'memory';
            render();
          },
        }),
        el('button', {
          type: 'button',
          class: 'aur-comm-icon-btn',
          title: '清空当前角色传讯记录与传讯记忆',
          'aria-label': '清空记录与记忆',
          text: '清',
          disabled: state.sending,
          onClick: async () => {
            if (state.sending) return;
            const res = await clearHistoryFor(charName);
            showToast(res.mvuCleared
              ? `已清空与「${charName}」的传讯记录与记忆`
              : `已清空与「${charName}」的本地传讯记录`);
            render();
          },
        }),
      ]);

      const textarea = el('textarea', {
        class: 'aur-comm-textarea',
        rows: 1,
        placeholder: `给${charName}发一条短讯…`,
        'aria-label': `给${charName}发短讯`,
        disabled: state.sending,
      });

      const msgBox = el('div', { class: 'aur-comm-messages', role: 'log', 'aria-live': 'polite' });
      msgBox.appendChild(el('div', {
        class: 'aur-comm-day-sep',
        text: `${dataApi.formatShortDate(stat?.世界 || {})} · 灵识频道已连通${charEntry.在场 ? '（近场）' : ''}`,
      }));

      if (!hist.length) {
        msgBox.appendChild(el('div', {
          class: 'aur-comm-sys-chip',
          text: `发一句短讯试试，${charName}会按当前好感与境况回复；重要约定与好感变动会自动同步回主线。`,
        }));
      }

      for (let msgIdx = 0; msgIdx < hist.length; msgIdx++) {
        const m = hist[msgIdx];
        if (m.sender === 'sys') {
          if (m.kind === 'recalled') {
            const recalledChip = el('div', { class: 'aur-comm-sys-chip is-recalled' }, [
              el('span', { text: m.text || '你撤回了一条消息' }),
              m.recalledText ? el('button', {
                type: 'button',
                class: 'aur-comm-reedit-btn',
                text: '重新编辑',
                disabled: state.sending,
                onClick: () => {
                  textarea.value = m.recalledText;
                  textarea.focus();
                },
              }) : null,
            ]);
            msgBox.appendChild(recalledChip);
            continue;
          }
          const kindCls = m.kind === 'aff-pos'
            ? ' is-aff-pos'
            : (m.kind === 'aff-neg' ? ' is-aff-neg' : (m.kind === 'mem' ? ' is-mem' : ''));
          msgBox.appendChild(el('div', { class: `aur-comm-sys-chip${kindCls}`, text: m.text }));
          continue;
        }
        const isPlayer = m.sender === 'player';
        const bubble = el('div', { class: 'aur-comm-bubble' }, [
          el('span', { text: m.text }),
          m.time ? el('span', { class: 'aur-comm-bubble-time', text: `${m.time}${m.isMock ? ' · 模拟' : ''}` }) : null,
        ]);
        const recallBtn = isPlayer ? el('button', {
          type: 'button',
          class: 'aur-comm-recall-btn',
          title: '撤回此消息，并将角色记忆与状态回溯至发送前',
          text: '撤回',
          disabled: state.sending,
          onClick: async () => {
            if (state.sending) return;
            const res = await recallMessageFor(charName, m.id || msgIdx);
            if (res && res.ok) {
              showToast(res.removedTurns > 1
                ? `已撤回并回溯该条及后续 ${res.removedTurns - 1} 轮记忆`
                : '已撤回消息，记忆已回溯至发送前');
              render();
            }
          },
        }) : null;
        const row = el('div', { class: `aur-comm-row ${isPlayer ? 'is-player' : 'is-char'}` }, [
          !isPlayer ? renderAvatarNode(charName, stat, 'is-xs') : null,
          bubble,
          recallBtn,
        ]);
        msgBox.appendChild(row);
      }

      if (state.sending && state.typingText) {
        msgBox.appendChild(el('div', { class: 'aur-comm-typing' }, [
          el('span', { text: state.typingText }),
          el('span', { class: 'aur-comm-dots', 'aria-hidden': 'true' }, [el('i'), el('i'), el('i')]),
        ]));
      }

      const sendBtn = el('button', {
        type: 'button',
        class: 'aur-comm-send-btn',
        disabled: state.sending,
        onClick: () => {
          const v = textarea.value;
          textarea.value = '';
          sendUserMessage(v);
        },
      }, [
        el('img', {
          src: resolveAssetUrl('../../assets/ui/communicator/rune-gem.webp'),
          alt: '',
          'aria-hidden': 'true',
        }),
        el('span', { text: state.sending ? '传讯中' : '发送' }),
      ]);

      textarea.addEventListener('keydown', (ev) => {
        if (ev.key === 'Enter' && !ev.shiftKey) {
          ev.preventDefault();
          const v = textarea.value;
          textarea.value = '';
          sendUserMessage(v);
        }
      });

      const quickPhrases = [
        { label: '问近况', text: '最近在忙什么，一切都还顺利吗？' },
        { label: '约见面', text: '待会有空吗？想约你见一面聊聊。' },
        { label: '报平安', text: '刚安定下来，给你报个平安，自己也注意休息。' },
      ];

      const quickRow = el('div', { class: 'aur-comm-quick-row' }, quickPhrases.map(q => el('button', {
        type: 'button',
        class: 'aur-comm-quick-chip',
        text: q.label,
        disabled: state.sending,
        onClick: () => {
          textarea.value = q.text;
          textarea.focus();
        },
      })));

      const composer = el('div', { class: 'aur-comm-composer' }, [
        quickRow,
        el('div', { class: 'aur-comm-input-row' }, [textarea, sendBtn]),
      ]);

      return [chatHead, msgBox, composer];
    }

    // ===== 机内抽屉：补录角色 / 查看主线记忆 / API 设置 =====
    function renderDrawer(info) {
      if (!state.drawer) return null;
      const { stat, unlocked, locked } = info;
      const drawer = el('div', { class: 'aur-comm-drawer' });

      if (state.drawer === 'unlock') {
        drawer.appendChild(el('div', { class: 'aur-comm-head' }, [
          el('div', { class: 'aur-comm-title-wrap' }, [
            el('h3', { class: 'aur-comm-title', text: '+ 补录已结识角色' }),
            el('div', { class: 'aur-comm-sub', text: '手动点亮后自动写入 MVU 已交换传讯: true' }),
          ]),
          el('button', { type: 'button', class: 'aur-comm-pill-btn', text: '完成', onClick: () => { state.drawer = ''; render(); } }),
        ]));

        const body = el('div', { class: 'aur-comm-drawer-body' });
        if (!locked.length) {
          body.appendChild(el('div', { class: 'aur-comm-card' }, [
            el('div', { class: 'aur-comm-empty-desc', text: unlocked.length ? '当前存档中所有已结识角色均已铭刻灵识印记。' : '当前存档还没有已结识的角色，请先在主线结识人物。' }),
          ]));
        } else {
          for (const item of locked) {
            body.appendChild(el('div', { class: 'aur-comm-unlock-row' }, [
              renderAvatarNode(item.name, stat, 'is-sm'),
              el('div', { class: 'aur-comm-contact-body' }, [
                el('div', { class: 'aur-comm-contact-name', text: item.name }),
                el('div', { class: 'aur-comm-contact-preview', text: `${item.entry.关系定位 || '初识'} · ♥ ${Math.round(Number(item.entry.好感度) || 0)} · ${item.entry.所在地点 || '未知'}` }),
              ]),
              el('button', {
                type: 'button',
                class: 'aur-comm-pill-btn is-gold',
                text: '铭刻印记',
                onClick: () => unlockContact(item.name),
              }),
            ]));
          }
        }
        drawer.appendChild(body);
        return drawer;
      }

      if (state.drawer === 'memory') {
        const charName = state.activeChar;
        const entry = stat?.角色?.[charName] || {};
        const mems = Array.isArray(entry.近期传讯记忆) ? entry.近期传讯记忆.filter(Boolean) : [];
        const dateKey = String(stat?.世界?.日期 || '星历日常').trim();
        const ledger = loadBudgetLedger();
        const dayUsed = (ledger[dateKey] && ledger[dateKey][charName]) || { pos: 0, neg: 0 };

        drawer.appendChild(el('div', { class: 'aur-comm-head' }, [
          el('div', { class: 'aur-comm-title-wrap' }, [
            el('h3', { class: 'aur-comm-title', text: `${charName} · 主线传讯记忆` }),
            el('div', { class: 'aur-comm-sub', text: `自动随 MVU 注入主线（上限 ${dataApi.MAX_MEMORY_NOTES} 条，仅本人知情）` }),
          ]),
          el('button', { type: 'button', class: 'aur-comm-pill-btn', text: '返回', onClick: () => { state.drawer = ''; render(); } }),
        ]));

        const body = el('div', { class: 'aur-comm-drawer-body' });
        body.appendChild(el('div', { class: 'aur-comm-card' }, [
          el('div', { class: 'aur-comm-empty-desc', text: `今日（${dateKey}）通讯器好感变动配额：正向 +${dayUsed.pos}/${dataApi.DAILY_POS_CAP}，负向 ${dayUsed.neg}/${dataApi.DAILY_NEG_CAP}` }),
        ]));

        if (!mems.length) {
          body.appendChild(el('div', { class: 'aur-comm-card' }, [
            el('div', { class: 'aur-comm-empty-desc', text: '暂无实质约定或情报记忆。纯闲聊不会占格子，约好见面或聊到正事后会自动沉淀到这里。' }),
          ]));
        } else {
          for (const note of mems) {
            body.appendChild(el('div', { class: 'aur-comm-mem-item', text: note }));
          }
          body.appendChild(el('div', { class: 'aur-comm-row-actions' }, [
            el('button', {
              type: 'button',
              class: 'aur-comm-pill-btn',
              text: '清空记录与记忆',
              onClick: async () => {
                await clearHistoryFor(charName, { clearMvuMemory: true });
                showToast(`已清空「${charName}」的传讯记录与记忆`);
                render();
              },
            }),
          ]));
        }
        drawer.appendChild(body);
        return drawer;
      }

      if (state.drawer === 'settings') {
        const cfg = loadCommApiCfg();
        const wpCfg = loadWallpaperCfg();
        const eff = getEffectiveIndependentConfig(cfg);
        let selectedMode = cfg.mode === 'tavern' ? 'tavern' : 'independent';

        drawer.appendChild(el('div', { class: 'aur-comm-head' }, [
          el('div', { class: 'aur-comm-title-wrap' }, [
            el('h3', { class: 'aur-comm-title', text: '⚙ 魔法通讯器 · 设置' }),
            el('div', { class: 'aur-comm-sub', text: '壁纸外观与 API 通道（均仅存本机，不入存档）' }),
          ]),
          el('button', { type: 'button', class: 'aur-comm-pill-btn', text: '返回', onClick: () => { state.drawer = ''; render(); } }),
        ]));
        drawer.appendChild(el('div', { class: 'aur-comm-divider-bar', 'aria-hidden': 'true' }));

        const body = el('div', { class: 'aur-comm-drawer-body' });

        // ===== 1. 屏幕壁纸更换 =====
        const wpUrlInput = el('input', {
          class: 'aur-comm-input',
          type: 'text',
          value: wpCfg.customUrl.startsWith('http') ? wpCfg.customUrl : '',
          placeholder: '粘贴外部图片直链（https://...）',
        });
        const fileInput = el('input', {
          type: 'file',
          accept: 'image/*',
          style: 'display:none;',
        });
        fileInput.addEventListener('change', async () => {
          const file = fileInput.files && fileInput.files[0];
          fileInput.value = '';
          if (!file) return;
          try {
            const dataUrl = await compressImageFileToDataUrl(file);
            saveWallpaperCfg({ preset: 'custom', customUrl: dataUrl });
            showToast('已应用本地自定义壁纸');
            render();
          } catch (err) {
            showToast(String(err && err.message ? err.message : '壁纸导入失败'));
          }
        });

        const dimLabel = el('span', { text: `图片暗幕深浅：${Math.round(wpCfg.dim * 100)}%（保证气泡文字清晰）` });
        const dimSlider = el('input', {
          class: 'aur-comm-range',
          type: 'range',
          min: '15',
          max: '85',
          value: String(Math.round(wpCfg.dim * 100)),
          'aria-label': '图片暗幕深浅',
        });
        dimSlider.addEventListener('input', () => {
          const val = Math.max(0.15, Math.min(0.85, Number(dimSlider.value) / 100));
          dimLabel.textContent = `图片暗幕深浅：${Math.round(val * 100)}%（保证气泡文字清晰）`;
          saveWallpaperCfg({ dim: val });
        });

        const wpGrid = el('div', { class: 'aur-comm-wp-grid' }, WALLPAPER_PRESETS.map(p => el('button', {
          type: 'button',
          class: 'aur-comm-wp-chip',
          'aria-pressed': String(wpCfg.preset === p.id),
          onClick: () => {
            saveWallpaperCfg({ preset: p.id });
            showToast(`已切换壁纸：${p.label}`);
            render();
          },
        }, [
          el('span', { class: 'aur-comm-wp-swatch', style: `background:${p.swatch};` }),
          el('span', { text: p.label }),
        ])));

        body.appendChild(el('div', { class: 'aur-comm-card' }, [
          el('div', { class: 'aur-comm-field-label', text: `屏幕壁纸（当前：${wpCfg.preset === 'custom' ? '自定义图片' : (WALLPAPER_PRESETS.find(p => p.id === wpCfg.preset)?.label || '默认星幕')}）` }),
          wpGrid,
          el('div', { class: 'aur-comm-row-actions' }, [
            fileInput,
            el('button', {
              type: 'button',
              class: 'aur-comm-pill-btn is-gold',
              text: '上传本地图片',
              onClick: () => fileInput.click(),
            }),
            el('button', {
              type: 'button',
              class: 'aur-comm-pill-btn',
              text: '恢复默认星幕',
              onClick: () => {
                saveWallpaperCfg({ preset: 'starfield', customUrl: '', dim: DEFAULT_WALLPAPER.dim });
                showToast('已恢复默认星幕壁纸');
                render();
              },
            }),
          ]),
          el('div', { class: 'aur-comm-row-actions' }, [
            el('div', { style: 'flex:1 1 160px;min-width:0;' }, [wpUrlInput]),
            el('button', {
              type: 'button',
              class: 'aur-comm-pill-btn',
              text: '应用链接',
              onClick: () => {
                const u = wpUrlInput.value.trim();
                if (!isSafeImageSrc(u)) {
                  showToast('请输入有效的 http(s) 图片链接');
                  return;
                }
                saveWallpaperCfg({ preset: 'custom', customUrl: u });
                showToast('已应用外链壁纸');
                render();
              },
            }),
          ]),
          wpCfg.preset === 'custom'
            ? el('label', { class: 'aur-comm-field-label' }, [dimLabel, dimSlider])
            : null,
        ]));

        // ===== 2. API 通道设置（仅二选一） =====

        const btnIndep = el('button', {
          type: 'button',
          class: 'aur-comm-seg-btn',
          'aria-pressed': String(selectedMode === 'independent'),
          text: '独立 API',
        });
        const btnTavern = el('button', {
          type: 'button',
          class: 'aur-comm-seg-btn',
          'aria-pressed': String(selectedMode === 'tavern'),
          text: '跟随酒馆主 API',
        });

        const baseInput = el('input', {
          class: 'aur-comm-input',
          type: 'text',
          value: cfg.baseUrl,
          placeholder: eff.fromGlobal ? `留空则沿用总控台：${eff.baseUrl}` : 'https://api.openai.com/v1',
        });
        const keyInput = el('input', {
          class: 'aur-comm-input',
          type: 'password',
          value: cfg.apiKey,
          placeholder: eff.fromGlobal ? '留空则沿用总控台密钥' : 'sk-...（仅存本机，绝不入存档）',
        });
        const modelInput = el('input', {
          class: 'aur-comm-input',
          type: 'text',
          value: cfg.model,
          placeholder: eff.fromGlobal ? `留空则沿用总控台：${eff.model}` : '如 gemini-2.5-flash / gpt-4o-mini',
        });
        const mockCheck = el('input', { type: 'checkbox', checked: cfg.allowMockFallback });

        const indepCard = el('div', { class: 'aur-comm-card' }, [
          el('div', {
            class: 'aur-comm-empty-desc',
            text: eff.fromGlobal
              ? `当前留空项将自动沿用魔导总控台独立 API（${eff.model}）；也可在此直接填专用快模型。`
              : '填写任意 OpenAI 兼容接口地址、密钥与模型（推荐使用低延迟快模型）。',
          }),
          el('label', { class: 'aur-comm-field-label', text: '接口地址（Base URL）' }, [baseInput]),
          el('label', { class: 'aur-comm-field-label', text: 'API Key（仅本机存储）' }, [keyInput]),
          el('label', { class: 'aur-comm-field-label', text: '模型 ID（Model）' }, [modelInput]),
        ]);

        const tavernCard = el('div', { class: 'aur-comm-card' }, [
          el('div', {
            class: 'aur-comm-empty-desc',
            text: '直接通过酒馆助手 generateRaw 调用当前 SillyTavern 主模型进行短讯回复，无需额外配置密钥。',
          }),
        ]);

        const syncModeCards = () => {
          btnIndep.setAttribute('aria-pressed', String(selectedMode === 'independent'));
          btnTavern.setAttribute('aria-pressed', String(selectedMode === 'tavern'));
          indepCard.style.display = selectedMode === 'independent' ? 'flex' : 'none';
          tavernCard.style.display = selectedMode === 'tavern' ? 'flex' : 'none';
        };
        syncModeCards();

        btnIndep.addEventListener('click', () => { selectedMode = 'independent'; syncModeCards(); });
        btnTavern.addEventListener('click', () => { selectedMode = 'tavern'; syncModeCards(); });

        const statusLine = el('div', { class: 'aur-comm-empty-desc', text: `当前生效：${getActiveApiStatus().label}` });

        body.appendChild(el('div', { class: 'aur-comm-card' }, [
          el('div', { class: 'aur-comm-field-label', text: 'API 通道选择' }),
          el('div', { class: 'aur-comm-seg', role: 'group', 'aria-label': 'API 通道选择' }, [btnIndep, btnTavern]),
          statusLine,
          el('label', {
            class: 'aur-comm-row-actions',
            style: 'font-size:11.5px;color:#b8d0eb;cursor:pointer;',
          }, [mockCheck, el('span', { text: '离线预览时允许本地模拟回复' })]),
        ]));
        body.appendChild(indepCard);
        body.appendChild(tavernCard);

        const saveBtn = el('button', {
          type: 'button',
          class: 'aur-comm-pill-btn is-gold',
          text: '保存设置',
          onClick: () => {
            saveCommApiCfg({
              mode: selectedMode,
              baseUrl: baseInput.value.trim(),
              apiKey: keyInput.value.trim(),
              model: modelInput.value.trim(),
              allowMockFallback: Boolean(mockCheck.checked),
            });
            showToast(`已切换为「${selectedMode === 'tavern' ? '跟随酒馆主 API' : '独立 API'}」`);
            state.drawer = '';
            render();
          },
        });

        const testBtn = el('button', {
          type: 'button',
          class: 'aur-comm-pill-btn',
          text: '测试独立 API',
          onClick: async () => {
            const globalApi = getGlobalApiClient();
            if (!globalApi || typeof globalApi.testConnection !== 'function') {
              showToast('当前环境未加载总设置 API 客户端');
              return;
            }
            const nextEff = getEffectiveIndependentConfig({
              ...cfg,
              baseUrl: baseInput.value.trim(),
              apiKey: keyInput.value.trim(),
              model: modelInput.value.trim(),
            });
            if (!nextEff.baseUrl || !nextEff.model) {
              showToast('请先填写接口地址与模型 ID');
              return;
            }
            testBtn.disabled = true;
            testBtn.textContent = '测速中…';
            try {
              const r = await globalApi.testConnection({
                enabled: true,
                baseUrl: nextEff.baseUrl,
                apiKey: nextEff.apiKey,
                model: nextEff.model,
              });
              showToast(r.ok ? `连通成功（${r.latencyMs}ms · ${r.model}）` : `失败：${r.error}`);
            } finally {
              testBtn.disabled = false;
              testBtn.textContent = '测试独立 API';
            }
          },
        });

        body.appendChild(el('div', { class: 'aur-comm-row-actions' }, [saveBtn, testBtn]));
        drawer.appendChild(body);
        return drawer;
      }

      return null;
    }

    function render() {
      if (!rootEl || !screenEl) return;
      const info = getContactsInfo();
      const activeEntry = state.view === 'chat' && state.activeChar ? info.stat?.角色?.[state.activeChar] : null;
      renderSysbar(info.stat, activeEntry);

      screenEl.innerHTML = '';
      const contentNodes = state.view === 'chat' ? renderChatView(info) : renderContactsView(info);
      for (const n of contentNodes) {
        if (n) screenEl.appendChild(n);
      }

      const drawerNode = renderDrawer(info);
      if (drawerNode) screenEl.appendChild(drawerNode);
    }

    function open(targetChar) {
      if (!rootEl) mount();
      state.open = true;
      if (targetChar) {
        state.activeChar = String(targetChar);
        state.view = 'chat';
        state.drawer = '';
      }
      rootEl.dataset.open = 'true';
      updateViewportMode();
      syncFontProfile();
      render();
      if (state.view === 'chat') scrollMessagesToBottom();
    }

    function close() {
      if (!rootEl || isInline) return;
      state.open = false;
      state.drawer = '';
      rootEl.dataset.open = 'false';
    }

    function toggle(targetChar) {
      if (state.open && !targetChar) close();
      else open(targetChar);
    }

    function getDiagnostics() {
      const info = getContactsInfo();
      return {
        open: state.open,
        view: state.view,
        activeChar: state.activeChar,
        unlockedCount: info.unlocked.length,
        lockedCount: info.locked.length,
        pendingHotChars: Object.keys(state.pendingHotByChar),
        hotInjectText: dataApi.buildHotInjectText(state.pendingHotByChar, info.stat?.世界 || {}),
      };
    }

    function destroy() {
      for (const fn of state.cleanupFns) {
        try { fn(); } catch (_e) {}
      }
      state.cleanupFns = [];
      if (rootEl) rootEl.remove();
      rootEl = null;
    }

    mount();

    return {
      open,
      close,
      toggle,
      render,
      clearHistoryFor,
      recallMessageFor,
      sendUserMessage,
      flushHotInjectionAfterMainReply,
      getDiagnostics,
      getUnlockedCount: () => getContactsInfo().unlocked.length,
      destroy,
    };
  }

  const factoryApi = {
    create: createCommunicatorController,
    initSingleton(options = {}) {
      const hw = getHostWindow() || window;
      if (hw.__aurelianCommInstance && typeof hw.__aurelianCommInstance.destroy === 'function') {
        if (options.recreate) {
          hw.__aurelianCommInstance.destroy();
        } else {
          hw.__aurelianCommInstance.render();
          return hw.__aurelianCommInstance;
        }
      }
      const inst = createCommunicatorController(options);
      hw.__aurelianCommInstance = inst;
      hw.AurelianMagicCommunicator = inst;
      window.AurelianMagicCommunicator = inst;
      return inst;
    },
  };

  if (typeof window !== 'undefined') {
    window.AurelianMagicCommunicatorFactory = factoryApi;
  }
})();

/**
 * 奇魔物语 · 答疑助手数据层（guide-assistant-data.js）
 * 职责：
 * 1. 内置精简版奇魔物语玩法说明与 SillyTavern / 酒馆助手 / MVU 排障知识库（仅在助手提问时发送，平时 0 token）
 * 2. 静默采集当前存档摘要与酒馆运行态快照（变量、插件、最近一楼 UpdateVariable 等），供 AI 精准给建议与排障
 * 3. 构造标准 OpenAI / generateRaw 对话消息数组
 */
(() => {
  'use strict';

  const KNOWLEDGE_BASE = [
    '【角色卡：奇魔物语（奥瑞利安大陆）】',
    '1. 实力与成长：采用 Lv.1～120+ 等级与个人「才能限界（等级上限）」双标尺，无全局封顶；触及限界需借奇遇、秘药、试炼或特殊契机突破。五大职能分支：体魔系（近战体魄）、驭能系（元素魔导）、生机系（治疗生机）、灵识系（契约/精神/探查）、炼构系（锻造/炼金/阵法）。',
    '2. 技能与战斗：技能上限 10 条，分五类：攻击、防御、治疗、增益、控制（增益/防御/治疗对己方生效，增益含鼓舞/迅捷/坚韧/回蓝）。实战施放涨熟练度，满 100 自动升 1 级（最高 10 级）。正经冲突自动触发正文 RPG 回合制战斗面板，血蓝/经验/消耗品/技能熟练度由战斗前端精准写入，本轮 AI 仅补战利品与剧情不重复扣减。',
    '3. 大陆 10 大区与野外等级梯度（各城邦市井仍以 Lv.1～20 为主）：',
    '   - Lv.1～15：奥斯兰腹地（灰麦镇及王城近郊）、梅尔维北河谷、维斯塔静水湖浅滩、洛伦圣城近郊官道。',
    '   - Lv.16～30：骰子桥镇荒漠商道、苍穹古林外客树桥镇林缘、汐歌海湾浅海航道、布兰德灰桦配给镇边线、旧盾公墓原外围。',
    '   - Lv.31～45：断矛要塞与霜牙关前线、赤井矿区外缘、炉心栈道与黑锤试验坑浅脉、白毛皮集市冰原外缘、荧光浮孢谷边缘及古纪元遗迹中层。',
    '   - Lv.46～65：失魔裂谷外缘（灰烬前哨至碎晶荒原）、枯根禁林、沉渊明珠海沟、炉心深层岩浆脉、流金晶海深漠、极光冰湖外围（六大奇异魔物栖息带）。',
    '   - Lv.66～120+：碎晶荒原核心至黑曜王庭外围、极光冰湖深空、东南迷雾航道深处等大陆禁忌绝域。',
    '4. 经济、经营与日常玩法：四币为魔晶/金币/银币/铜币（1金=10银=1000铜，魔晶独立不自动折算）。状态栏含「个人」「炼金」「经营」三页，支持背包穿脱装备、炼金合成、产业收购与员工设施管理；酒馆可触发「双骰倒杯」赌局；每楼顶栏可查看当日不可规避的每日塔罗；顶栏「通讯器」可与已交换传讯的熟人发私讯，私讯记入短期热注入与角色传讯记忆；悬浮球四象限可开世界地图、BGM 留声匣、古书图鉴与魔导总控台（总设置）。',
    '5. 防剧透边界：默认严禁主动剧透东南迷雾航道深处（图二残墟）及绝密高位角色隐秘；仅当玩家已开启图鉴全开或明确要求剧透时才可说明。',
    '',
    '【SillyTavern（酒馆）常见故障与排障指引】',
    '1. 变量更新失败 / 状态栏数值不变：',
    '   - 先核对扩展：必须安装并启用「酒馆助手（TavernHelper / JS-Slash-Runner）」与「MVU（MagVarUpdate）」，并允许当前角色卡的脚本与正则执行。',
    '   - 检查 AI 原文末尾：展开原始消息看是否包含完整的 `<UpdateVariable><analysis>...</analysis><JSONPatch>[...]</JSONPatch></UpdateVariable>`。若缺失，说明模型漏输出（可重 roll 或在用户消息末尾轻提醒更新变量）。',
    '   - 检查 JSONPatch 合法性：常见报错为 JSON 尾部多余逗号、中文引号、路径漏写前导 `/`、或试图直接改 `/玩家/战斗资源/生命上限` / `魔力上限`（两项上限由脚本自动派生，禁止手改）。编辑修好 JSON 后刷新/重算即可。',
    '   - 检查第 0 层初始化：新开聊须通过开场白面板点击启程写入第 0 层 `stat_data`；若直接跳过开场白，后续楼层可能缺少初始变量骨架。',
    '   - 战斗/赌局分权说明：打完 RPG 战斗或酒馆赌局后的那一轮，血蓝/经验/四币已由前端直接写回最新楼层，AI 跳过重复扣减属正常现象。',
    '2. 对话框或双语字幕没渲染 / 与选项预设冲突：',
    '   - 检查酒馆「正则」面板中本卡角色局部正则是否全部开启。',
    '   - 确认 AI 正文严格遵循 `日文||中文`、发言 `角色名：「日文」||简体中文名：「中文」`；3 楼以前提示词自动裁掉日文属正常省 token 机制，不影响界面显示。',
    '   - 若与其他选项栏 `<options>` 预设冲突或行尾带标签漏抓，请确认导入的是最新打包版角色卡并刷新页面。',
    '3. 画面/头像/字体加载慢或空白：',
    '   - 角色卡 UI 与立绘走 GitHub jsDelivr CDN，网络波动可在总设置点「清空本地缓存」或「立即预加载全部画面」；若切换版本后看到旧界面，请重新导入新版卡并强刷浏览器（Ctrl+F5）。',
    '4. 独立 API / 通讯器 / 答疑助手报错：',
    '   - 独立 API 需在「总设置」填写正确的 OpenAI 兼容 Base URL（通常含 `/v1`）、API Key 与模型名，并点击连通性测试；若遇跨域（CORS）或懒得配置，可直接在窗口顶栏切为「主API（跟随酒馆主模型）」。',
  ].join('\n');

  function safeReadStorage(key) {
    try {
      return window.localStorage ? window.localStorage.getItem(key) : null;
    } catch (_e) {
      return null;
    }
  }

  function summarizeStatData(stat) {
    if (!stat || typeof stat !== 'object') return '未读取到有效 stat_data（可能尚未完成开局启程或 MVU 未加载）。';
    const w = stat.世界 || {};
    const p = stat.玩家 || {};
    const arc = p.基础档案 || {};
    const realm = p.境界 || {};
    const res = p.战斗资源 || {};
    const ast = p.资产 || {};
    const skills = Array.isArray(p.技能) ? p.技能 : [];
    const bag = Array.isArray(p.背包物品) ? p.背包物品 : [];
    const quests = Array.isArray(p.当前委托) ? p.当前委托 : [];
    const chars = stat.角色 && typeof stat.角色 === 'object' ? stat.角色 : {};
    const present = Object.entries(chars)
      .filter(([, v]) => v && v.在场)
      .map(([k]) => k);
    const bizList = Array.isArray(stat.经营?.产业列表) ? stat.经营.产业列表 : [];
    const lines = [
      `- 位置与时间：${w.当前大区 || '未知大区'} · ${w.当前地点 || '未知地点'}｜${w.日期 || ''} ${w.时间 || ''} ${w.时段 || ''}｜天气：${w.天气 || '未知'}`,
      `- 玩家档案：${arc.姓名 || '未命名'}｜Lv.${realm.等级 ?? '?'} / 限界 Lv.${realm.等级上限 ?? '?'}｜主修：${realm.主修分支 || '未定'}｜血蓝：HP ${res.当前生命 ?? '?'}/${res.生命上限 ?? '?'}，MP ${res.当前魔力 ?? '?'}/${res.魔力上限 ?? '?'}`,
      `- 资产与配置：魔晶 ${ast.魔晶 || 0} / 金 ${ast.金币 || 0} / 银 ${ast.银币 || 0} / 铜 ${ast.铜币 || 0}｜技能 ${skills.length} 条｜背包 ${bag.length} 件｜产业 ${bizList.length} 处｜委托 ${quests.length} 条`,
      `- 在场同行者：${present.length ? present.join('、') : '独行'}`,
    ];
    if (w.塔罗 && w.塔罗.牌名) {
      lines.push(`- 今日塔罗：${w.塔罗.牌名}（${w.塔罗.正逆 || '正位'}）`);
    }
    return lines.join('\n');
  }

  function collectDiagnostics(hostWin, latestAssistantText, hasStatData) {
    const hw = hostWin || window;
    const th = hw.TavernHelper || window.TavernHelper || (typeof globalThis !== 'undefined' ? globalThis.TavernHelper : null);
    const ejs = hw.EjsTemplate || window.EjsTemplate || (typeof globalThis !== 'undefined' ? globalThis.EjsTemplate : null);
    const mvu = hw.Mvu || window.Mvu || (typeof globalThis !== 'undefined' ? globalThis.Mvu : null);
    const apiClient = hw.AurelianApiClient || window.AurelianApiClient || null;
    const apiCfg = apiClient && typeof apiClient.getConfig === 'function' ? apiClient.getConfig({ redactKey: true }) : null;
    const hasGenRaw = Boolean(
      typeof hw.generateRaw === 'function'
      || typeof window.generateRaw === 'function'
      || (th && typeof th.generateRaw === 'function'),
    );
    const revealAll = safeReadStorage('aurelian_codex_reveal_all_v1') === '1';

    const diag = [
      `- 酒馆助手（TavernHelper）：${th ? '已检测到' : '未检测到（若在酒馆内出现此项，请检查是否已启用酒馆助手扩展）'}`,
      `- 提示词模板（ST-Prompt-Template / EjsTemplate）：${ejs && typeof ejs.evalTemplate === 'function' ? '已检测到' : '未检测到（若大区动态挂载或 EJS 模板不生效，请检查是否启用提示词模板扩展）'}`,
      `- MVU 变量引擎：${mvu ? '已检测到' : '未检测到（变量更新失败优先检查 MVU 扩展是否启用）'}`,
      `- 当前楼层 stat_data：${hasStatData ? '正常可读' : '缺失或为空'}`,
      `- 独立 API 配置：${apiCfg && apiCfg.enabled && apiCfg.baseUrl && apiCfg.model ? `已启用（${apiCfg.model}）` : '未启用或未完整配置'}；酒馆主 API（generateRaw）：${hasGenRaw ? '可用' : '未检测到'}`,
      `- 图鉴全开破封状态：${revealAll ? '已开启' : '未开启（需遵守防剧透边界）'}`,
    ];

    if (typeof latestAssistantText === 'string' && latestAssistantText.trim()) {
      const hasUpdateVar = /<UpdateVariable\b/i.test(latestAssistantText);
      const hasCloseUpdateVar = /<\/UpdateVariable>/i.test(latestAssistantText);
      const hasPatch = /<JSONPatch\b/i.test(latestAssistantText);
      const hasBilingual = /\|\|/.test(latestAssistantText);
      diag.push(
        `- 最近一条 AI 回复原文检查：UpdateVariable=${hasUpdateVar ? (hasCloseUpdateVar ? '有(已闭合)' : '有(未闭合!)') : '无'}，JSONPatch=${hasPatch ? '有' : '无'}，双语分隔符||=${hasBilingual ? '有' : '无'}`,
      );
    }

    return diag.join('\n');
  }

  function buildGuideMessages({ question, history, statData, hostWin, latestAssistantText }) {
    const hasStatData = Boolean(statData && typeof statData === 'object' && statData.玩家);
    const statSummary = summarizeStatData(statData);
    const diagSummary = collectDiagnostics(hostWin, latestAssistantText, hasStatData);

    const systemPrompt = [
      '你是《奇魔物语（奥瑞利安大陆）》角色卡内置的「答疑助手」，同时精通本卡玩法与 SillyTavern（酒馆）排障。',
      '回答要求：',
      '1. 简洁直给、分点清晰、说大白话，优先给出可立刻照做的步骤或具体游玩建议，不废话、不堆客套。',
      '2. 若用户问游玩建议，结合下方「当前存档快照」的真实等级、地点、资产与同行者给出贴合当前进度的建议。',
      '3. 若用户问酒馆报错或变量更新失败，优先对照下方「酒馆运行态静默快照」定位最可能原因，再给排查顺序。',
      '4. 若遇到无法从快照证实的问题，明确说明不确定之处并告诉用户如何自查，绝不编造不存在的设置项。',
      '5. 输出纯文本即可（可使用简洁序号或项目符号），不要输出 HTML 标签或 `<UpdateVariable>`。',
      '',
      KNOWLEDGE_BASE,
      '',
      '【当前存档快照】',
      statSummary,
      '',
      '【酒馆运行态静默快照】',
      diagSummary,
    ].join('\n');

    const msgs = [{ role: 'system', content: systemPrompt }];
    const recent = Array.isArray(history) ? history.slice(-10) : [];
    for (const item of recent) {
      if (!item || (item.role !== 'user' && item.role !== 'assistant')) continue;
      const text = String(item.content || '').trim();
      if (text) msgs.push({ role: item.role, content: text });
    }
    msgs.push({ role: 'user', content: String(question || '').trim() });
    return msgs;
  }

  const exported = Object.freeze({
    KNOWLEDGE_BASE,
    summarizeStatData,
    collectDiagnostics,
    buildGuideMessages,
  });

  if (typeof window !== 'undefined') window.AurelianGuideAssistantData = exported;
  if (typeof globalThis !== 'undefined') globalThis.AurelianGuideAssistantData = exported;
})();

/**
 * 奇魔物语 · 答疑助手独立浮窗界面（guide-assistant-ui.js）
 * 视觉：酒馆胡桃木黄铜外框 + 暖旧羊皮纸对话区（零多余按钮、无快捷胶囊）
 * 能力：复用魔导总控台独立 API / 酒馆主 API（generateRaw）双通道，聊天记录仅存本机 localStorage
 */
(() => {
  'use strict';

  const STYLE_ID = 'aurGuideAssistantStyle';
  const ROOT_ID = 'aurGuideAssistantRoot';
  const DEFAULT_FONT_LINK_ID = 'aurDefaultFontLink';
  const STORAGE_KEY = 'aurelian_guide_assistant_v1';
  const MAX_HISTORY = 30;

  function resolveHostWindow() {
    let cur = typeof window !== 'undefined' ? window : null;
    if (!cur) return window;
    try {
      while (cur.parent && cur.parent !== cur) {
        void cur.parent.document;
        cur = cur.parent;
      }
    } catch (_e) {}
    return cur;
  }

  function resolveAssetUrl(relPath) {
    const raw = String(relPath || '').trim();
    if (!raw) return '';
    if (/^(?:https?:|data:|blob:)/i.test(raw)) return raw;
    const clean = raw.replace(/^\.\.\/\.\.\/assets\/ui\//, '').replace(/^\/+/, '');
    const fullRel = `../../assets/ui/${clean}`;
    const hostWin = resolveHostWindow();
    try {
      const resolver = (hostWin && typeof hostWin.__aurelianResolveOrbAsset === 'function' && hostWin.__aurelianResolveOrbAsset)
        || (typeof window !== 'undefined' && typeof window.__aurelianResolveOrbAsset === 'function' && window.__aurelianResolveOrbAsset);
      if (resolver) {
        const resolved = resolver(fullRel);
        if (resolved) return resolved;
      }
    } catch (_e) {}
    const bases = [
      window.AURELIAN_ASSET_BASE,
      hostWin && hostWin.AURELIAN_ASSET_BASE,
    ].filter(Boolean);
    if (bases.length) {
      const b = String(bases[0]).replace(/\/+$/, '');
      return `${b}/${clean}`;
    }
    return fullRel;
  }

  function loadPersistedState() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          apiMode: parsed.apiMode === 'tavern' ? 'tavern' : 'independent',
          messages: Array.isArray(parsed.messages)
            ? parsed.messages
                .filter(m => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
                .slice(-MAX_HISTORY)
            : [],
        };
      }
    } catch (_e) {}
    return { apiMode: 'independent', messages: [] };
  }

  function savePersistedState(state) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({
        apiMode: state.apiMode === 'tavern' ? 'tavern' : 'independent',
        messages: (state.messages || []).slice(-MAX_HISTORY),
      }));
    } catch (_e) {}
  }

  function ensureFontLink(doc) {
    if (!doc || !doc.head) return;
    if (!doc.getElementById(DEFAULT_FONT_LINK_ID)) {
      const link = doc.createElement('link');
      link.id = DEFAULT_FONT_LINK_ID;
      link.rel = 'stylesheet';
      link.href = 'https://fontsapi.zeoseven.com/298/main/result.css';
      doc.head.appendChild(link);
    }
  }

  function injectStyles(doc) {
    const existing = doc.getElementById(STYLE_ID);
    if (existing) existing.remove();
    const frameUrl = resolveAssetUrl('bgm/frame-9slice.webp');
    const woodUrl = resolveAssetUrl('bgm/wood-tile.webp');
    const style = doc.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      #${ROOT_ID} {
        position: fixed;
        inset: 0;
        z-index: 9660;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 16px;
        background: rgba(8, 5, 3, 0.56);
        backdrop-filter: blur(4px);
        -webkit-backdrop-filter: blur(4px);
        font-family: "荆南波波黑", "PingFang SC", "Microsoft YaHei", sans-serif !important;
        color: #2b180a;
        box-sizing: border-box;
      }
      #${ROOT_ID}[hidden] {
        display: none !important;
      }
      #${ROOT_ID} *, #${ROOT_ID} *::before, #${ROOT_ID} *::after {
        box-sizing: border-box;
        font-family: inherit !important;
      }
      #${ROOT_ID} .aur-ga-shell {
        width: min(460px, 100%);
        height: min(640px, calc(100vh - 32px));
        height: min(640px, calc(100dvh - 32px));
        display: flex;
        flex-direction: column;
        border-style: solid;
        border-width: 18px;
        border-color: transparent;
        border-image-source: url('${frameUrl}');
        border-image-slice: 46 fill;
        border-image-repeat: round;
        background-color: #2b180c;
        filter: drop-shadow(0 18px 34px rgba(0, 0, 0, 0.72));
        border-radius: 12px;
        overflow: hidden;
      }
      #${ROOT_ID} .aur-ga-inner {
        display: flex;
        flex-direction: column;
        flex: 1 1 auto;
        min-height: 0;
        margin: -6px;
        border-radius: 6px;
        overflow: hidden;
        border: 1px solid rgba(206, 158, 86, 0.52);
        background: #efe0c1;
      }
      #${ROOT_ID} .aur-ga-head {
        flex: 0 0 auto;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        padding: 10px 12px;
        background:
          linear-gradient(180deg, rgba(66, 38, 19, 0.94) 0%, rgba(36, 20, 10, 0.97) 100%),
          url('${woodUrl}') repeat;
        border-bottom: 1.5px solid #b58442;
        color: #fff3d6;
      }
      #${ROOT_ID} .aur-ga-title {
        margin: 0;
        font-size: 15px;
        font-weight: 800;
        letter-spacing: 0.6px;
        color: #ffe8b8;
        text-shadow: 0 1px 2px #0e0602;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      #${ROOT_ID} .aur-ga-head-actions {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        flex-shrink: 0;
      }
      #${ROOT_ID} .aur-ga-hbtn {
        height: 26px;
        padding: 0 9px;
        border-radius: 5px;
        border: 1px solid rgba(214, 166, 92, 0.65);
        background: linear-gradient(180deg, rgba(96, 56, 28, 0.92), rgba(52, 29, 14, 0.96));
        color: #f8e4bd;
        font-size: 11.5px;
        font-weight: 700;
        cursor: pointer;
        line-height: 1;
        display: inline-flex;
        align-items: center;
        justify-content: center;
      }
      #${ROOT_ID} .aur-ga-hbtn:hover {
        filter: brightness(1.12);
        border-color: #f0ca7d;
      }
      #${ROOT_ID} .aur-ga-hbtn.is-close {
        width: 26px;
        padding: 0;
        font-size: 16px;
      }
      #${ROOT_ID} .aur-ga-env {
        flex: 0 0 auto;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        padding: 6px 12px;
        background: rgba(30, 17, 9, 0.94);
        border-bottom: 1px solid rgba(181, 132, 66, 0.42);
        font-size: 11.5px;
        color: #dfc8a0;
      }
      #${ROOT_ID} .aur-ga-env-items {
        display: inline-flex;
        align-items: center;
        gap: 12px;
        flex-wrap: wrap;
      }
      #${ROOT_ID} .aur-ga-env-item {
        display: inline-flex;
        align-items: center;
        gap: 5px;
      }
      #${ROOT_ID} .aur-ga-dot {
        width: 8px;
        height: 8px;
        border-radius: 50%;
        background: #b84a3c;
        box-shadow: 0 0 5px rgba(184, 74, 60, 0.65);
        flex-shrink: 0;
      }
      #${ROOT_ID} .aur-ga-dot[data-ok="true"] {
        background: #3fe07d;
        box-shadow: 0 0 7px rgba(63, 224, 125, 0.8);
      }
      #${ROOT_ID} .aur-ga-env-badge {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        padding: 2px 7px;
        border-radius: 999px;
        font-size: 11px;
        font-weight: 700;
        border: 1px solid rgba(184, 74, 60, 0.55);
        background: rgba(96, 26, 20, 0.55);
        color: #ffc8bf;
      }
      #${ROOT_ID} .aur-ga-env-badge[data-ok="true"] {
        border-color: rgba(63, 224, 125, 0.62);
        background: rgba(18, 72, 38, 0.6);
        color: #c6ffd9;
      }
      #${ROOT_ID} .aur-ga-body {
        flex: 1 1 auto;
        min-height: 0;
        overflow-y: auto;
        padding: 14px 12px;
        display: flex;
        flex-direction: column;
        gap: 10px;
        background:
          radial-gradient(circle at 18% 12%, rgba(255, 248, 228, 0.72), transparent 52%),
          radial-gradient(circle at 86% 88%, rgba(196, 152, 88, 0.24), transparent 55%),
          linear-gradient(180deg, #f4e7cb 0%, #ead6b0 100%);
        box-shadow: inset 0 0 22px rgba(96, 58, 22, 0.22);
      }
      #${ROOT_ID} .aur-ga-body::-webkit-scrollbar {
        width: 6px;
      }
      #${ROOT_ID} .aur-ga-body::-webkit-scrollbar-thumb {
        background: rgba(124, 78, 36, 0.42);
        border-radius: 3px;
      }
      #${ROOT_ID} .aur-ga-empty {
        margin: auto;
        max-width: 82%;
        text-align: center;
        font-size: 13px;
        line-height: 1.7;
        color: #6b4724;
        padding: 12px 14px;
        border: 1px dashed rgba(138, 94, 44, 0.42);
        border-radius: 8px;
        background: rgba(255, 248, 232, 0.46);
      }
      #${ROOT_ID} .aur-ga-row {
        display: flex;
        flex-direction: column;
        max-width: 88%;
      }
      #${ROOT_ID} .aur-ga-row.is-user {
        align-self: flex-end;
        align-items: flex-end;
      }
      #${ROOT_ID} .aur-ga-row.is-assistant {
        align-self: flex-start;
        align-items: flex-start;
      }
      #${ROOT_ID} .aur-ga-bubble {
        padding: 9px 12px;
        border-radius: 10px;
        font-size: 13px;
        line-height: 1.62;
        white-space: pre-wrap;
        word-break: break-word;
      }
      #${ROOT_ID} .aur-ga-row.is-user .aur-ga-bubble {
        background: linear-gradient(180deg, #5d361a 0%, #3e220f 100%);
        color: #fff3da;
        border: 1px solid #b48241;
        border-bottom-right-radius: 3px;
        box-shadow: 0 2px 6px rgba(32, 16, 6, 0.24);
      }
      #${ROOT_ID} .aur-ga-row.is-assistant .aur-ga-bubble {
        background: rgba(255, 250, 238, 0.88);
        color: #2b180a;
        border: 1px solid rgba(154, 108, 52, 0.48);
        border-bottom-left-radius: 3px;
        box-shadow: 0 2px 6px rgba(82, 48, 18, 0.14);
      }
      #${ROOT_ID} .aur-ga-bubble.is-error {
        background: rgba(152, 34, 24, 0.12);
        border-color: rgba(176, 52, 38, 0.56);
        color: #7c1c14;
      }
      #${ROOT_ID} .aur-ga-bubble.is-loading {
        color: #6f4b28;
        font-style: italic;
      }
      #${ROOT_ID} .aur-ga-foot {
        flex: 0 0 auto;
        display: flex;
        align-items: flex-end;
        gap: 8px;
        padding: 9px 10px;
        background:
          linear-gradient(180deg, rgba(48, 27, 13, 0.96) 0%, rgba(28, 15, 7, 0.98) 100%),
          url('${woodUrl}') repeat;
        border-top: 1.5px solid #a8783a;
      }
      #${ROOT_ID} .aur-ga-input {
        flex: 1 1 auto;
        min-height: 38px;
        max-height: 112px;
        padding: 8px 10px;
        border-radius: 6px;
        border: 1px solid rgba(196, 148, 78, 0.62);
        background: #f7ebd2;
        color: #261408;
        font-size: 13px;
        line-height: 1.45;
        resize: none;
        outline: none;
      }
      #${ROOT_ID} .aur-ga-input::placeholder {
        color: #8a6842;
      }
      #${ROOT_ID} .aur-ga-input:focus {
        border-color: #f0ca7d;
        box-shadow: 0 0 0 2px rgba(240, 202, 125, 0.28);
      }
      #${ROOT_ID} .aur-ga-send {
        flex: 0 0 auto;
        height: 38px;
        padding: 0 14px;
        border-radius: 6px;
        border: 1.5px solid #d9a75a;
        background: linear-gradient(180deg, #8b5225 0%, #5a3114 100%);
        color: #fff4da;
        font-size: 13px;
        font-weight: 800;
        cursor: pointer;
        white-space: nowrap;
      }
      #${ROOT_ID} .aur-ga-send:hover:not(:disabled) {
        filter: brightness(1.12);
      }
      #${ROOT_ID} .aur-ga-send:disabled {
        opacity: 0.55;
        cursor: not-allowed;
      }
      @media (max-width: 520px) {
        #${ROOT_ID} {
          padding: 8px;
        }
        #${ROOT_ID} .aur-ga-shell {
          width: 100%;
          height: min(620px, calc(100vh - 16px));
          height: min(620px, calc(100dvh - 16px));
          border-width: 12px;
        }
      }
    `;
    doc.head.appendChild(style);
  }

  function createGuideAssistant(options = {}) {
    const hostWin = resolveHostWindow();
    const doc = hostWin.document;
    const dataApi = window.AurelianGuideAssistantData || hostWin.AurelianGuideAssistantData;
    if (!dataApi) {
      throw new Error('AurelianGuideAssistantData 未加载');
    }

    ensureFontLink(doc);
    injectStyles(doc);

    const existingRoot = doc.getElementById(ROOT_ID);
    if (existingRoot) existingRoot.remove();

    const state = loadPersistedState();
    let isOpen = false;
    let isSending = false;

    const root = doc.createElement('div');
    root.id = ROOT_ID;
    root.hidden = true;

    const shell = doc.createElement('div');
    shell.className = 'aur-ga-shell';
    shell.setAttribute('role', 'dialog');
    shell.setAttribute('aria-modal', 'true');
    shell.setAttribute('aria-label', '奇魔物语答疑助手');

    const inner = doc.createElement('div');
    inner.className = 'aur-ga-inner';

    // 顶栏
    const head = doc.createElement('header');
    head.className = 'aur-ga-head';

    const title = doc.createElement('h2');
    title.className = 'aur-ga-title';
    title.textContent = '奇魔物语 · 答疑助手';

    const headActions = doc.createElement('div');
    headActions.className = 'aur-ga-head-actions';

    const modeBtn = doc.createElement('button');
    modeBtn.type = 'button';
    modeBtn.className = 'aur-ga-hbtn';
    modeBtn.title = '切换调用魔导总控台独立 API 或酒馆主 API';

    const clearBtn = doc.createElement('button');
    clearBtn.type = 'button';
    clearBtn.className = 'aur-ga-hbtn';
    clearBtn.textContent = '清空';
    clearBtn.title = '清空当前答疑记录';

    const closeBtn = doc.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'aur-ga-hbtn is-close';
    closeBtn.textContent = '×';
    closeBtn.setAttribute('aria-label', '关闭答疑助手');

    headActions.append(modeBtn, clearBtn, closeBtn);
    head.append(title, headActions);

    // 顶部环境检测灯（酒馆助手 + 提示词模板，全过亮绿灯）
    const envBar = doc.createElement('div');
    envBar.className = 'aur-ga-env';
    const envItems = doc.createElement('div');
    envItems.className = 'aur-ga-env-items';

    const mkEnvItem = (label) => {
      const item = doc.createElement('span');
      item.className = 'aur-ga-env-item';
      const dot = doc.createElement('span');
      dot.className = 'aur-ga-dot';
      dot.dataset.ok = 'false';
      const txt = doc.createElement('span');
      txt.textContent = label;
      item.append(dot, txt);
      return { item, dot };
    };
    const thEnv = mkEnvItem('酒馆助手');
    const ejsEnv = mkEnvItem('提示词模板');
    envItems.append(thEnv.item, ejsEnv.item);

    const envBadge = doc.createElement('span');
    envBadge.className = 'aur-ga-env-badge';
    envBadge.dataset.ok = 'false';
    const envBadgeDot = doc.createElement('span');
    envBadgeDot.className = 'aur-ga-dot';
    envBadgeDot.dataset.ok = 'false';
    const envBadgeText = doc.createElement('span');
    envBadgeText.textContent = '未就绪';
    envBadge.append(envBadgeDot, envBadgeText);
    envBar.append(envItems, envBadge);

    // 对话区
    const body = doc.createElement('div');
    body.className = 'aur-ga-body';

    // 输入区
    const foot = doc.createElement('div');
    foot.className = 'aur-ga-foot';

    const input = doc.createElement('textarea');
    input.className = 'aur-ga-input';
    input.rows = 1;
    input.placeholder = '输入问题…';

    const sendBtn = doc.createElement('button');
    sendBtn.type = 'button';
    sendBtn.className = 'aur-ga-send';
    sendBtn.textContent = '发送';

    foot.append(input, sendBtn);
    inner.append(head, envBar, body, foot);
    shell.appendChild(inner);
    root.appendChild(shell);
    doc.body.appendChild(root);

    function syncModeLabel() {
      modeBtn.textContent = state.apiMode === 'tavern' ? '主API' : '独立API';
    }

    async function refreshEnvIndicators() {
      const thOk = Boolean(
        hostWin.TavernHelper
        || window.TavernHelper
        || (typeof globalThis !== 'undefined' && globalThis.TavernHelper)
        || typeof hostWin.getTavernHelperVersion === 'function'
        || typeof window.getTavernHelperVersion === 'function',
      );
      let ejsOk = false;
      try {
        const ejs = hostWin.EjsTemplate
          || window.EjsTemplate
          || (typeof globalThis !== 'undefined' && globalThis.EjsTemplate);
        if (ejs && typeof ejs.evalTemplate === 'function') {
          const probe = await Promise.resolve(ejs.evalTemplate('<%= 6 * 7 %>', {}));
          ejsOk = String(probe ?? '').trim() === '42';
        }
      } catch (_e) {
        ejsOk = false;
      }
      const allOk = thOk && ejsOk;
      thEnv.dot.dataset.ok = String(thOk);
      ejsEnv.dot.dataset.ok = String(ejsOk);
      envBadge.dataset.ok = String(allOk);
      envBadgeDot.dataset.ok = String(allOk);
      envBadgeText.textContent = allOk ? '检测通过' : '未就绪';
    }

    function scrollToBottom() {
      body.scrollTop = body.scrollHeight;
    }

    function renderMessages(loadingText = '') {
      body.textContent = '';
      if (!state.messages.length && !loadingText) {
        return;
      }
      for (const m of state.messages) {
        const row = doc.createElement('div');
        row.className = `aur-ga-row ${m.role === 'user' ? 'is-user' : 'is-assistant'}`;
        const bubble = doc.createElement('div');
        bubble.className = `aur-ga-bubble${m.isError ? ' is-error' : ''}`;
        bubble.textContent = m.content;
        row.appendChild(bubble);
        body.appendChild(row);
      }
      if (loadingText) {
        const row = doc.createElement('div');
        row.className = 'aur-ga-row is-assistant';
        const bubble = doc.createElement('div');
        bubble.className = 'aur-ga-bubble is-loading';
        bubble.textContent = loadingText;
        row.appendChild(bubble);
        body.appendChild(row);
      }
      scrollToBottom();
    }

    function getGlobalApiClient() {
      return hostWin.AurelianApiClient || window.AurelianApiClient || null;
    }

    function getTavernGenerateRaw() {
      if (typeof options.generateRaw === 'function') return options.generateRaw;
      if (typeof window.generateRaw === 'function') return window.generateRaw;
      if (typeof hostWin.generateRaw === 'function') return hostWin.generateRaw;
      if (typeof globalThis !== 'undefined' && typeof globalThis.generateRaw === 'function') return globalThis.generateRaw;
      if (window.TavernHelper && typeof window.TavernHelper.generateRaw === 'function') return window.TavernHelper.generateRaw;
      if (hostWin.TavernHelper && typeof hostWin.TavernHelper.generateRaw === 'function') return hostWin.TavernHelper.generateRaw;
      if (typeof globalThis !== 'undefined' && globalThis.TavernHelper && typeof globalThis.TavernHelper.generateRaw === 'function') return globalThis.TavernHelper.generateRaw;
      return null;
    }

    function readLatestAssistantText() {
      if (typeof options.getLatestAssistantText === 'function') {
        try {
          return options.getLatestAssistantText() || '';
        } catch (_e) {}
      }
      try {
        const th = hostWin.TavernHelper || window.TavernHelper;
        if (th && typeof th.getChatMessages === 'function') {
          const msgs = th.getChatMessages('-5..-1') || [];
          for (let i = msgs.length - 1; i >= 0; i--) {
            if (msgs[i] && msgs[i].role === 'assistant') return String(msgs[i].message || '');
          }
        }
      } catch (_e) {}
      return '';
    }

    function readStatData() {
      if (typeof options.getStatData === 'function') {
        try {
          return options.getStatData() || null;
        } catch (_e) {}
      }
      try {
        const mvu = hostWin.Mvu || window.Mvu;
        if (mvu && typeof mvu.getMvuData === 'function') {
          const d = mvu.getMvuData({ type: 'message', message_id: 'latest' });
          if (d && d.stat_data) return d.stat_data;
        }
      } catch (_e) {}
      return null;
    }

    async function callAssistantApi(messages) {
      const globalApi = getGlobalApiClient();
      if (state.apiMode === 'tavern') {
        const genRaw = getTavernGenerateRaw();
        if (!genRaw) {
          throw new Error('未检测到酒馆主 API（generateRaw），请点顶栏切换为「独立API」。');
        }
        const rawOut = await genRaw({
          ordered_prompts: messages.map(m => ({ role: m.role, content: m.content })),
          should_stream: false,
        });
        return String(rawOut || '').trim();
      }

      const cfg = globalApi && typeof globalApi.getConfig === 'function'
        ? globalApi.getConfig({ redactKey: false })
        : null;
      const scopeOn = !cfg || !cfg.scopes || cfg.scopes.guideAssistant !== false;
      if (globalApi && typeof globalApi.chat === 'function' && cfg && cfg.enabled && scopeOn && cfg.baseUrl && cfg.model) {
        const res = await globalApi.chat(messages, {
          scope: 'guideAssistant',
          ignoreEnabled: true,
          overrideConfig: {
            enabled: true,
            baseUrl: cfg.baseUrl,
            apiKey: cfg.apiKey,
            model: cfg.model,
            temperature: cfg.temperature ?? 0.4,
            maxTokens: Math.max(600, Number(cfg.maxTokens) || 900),
            timeoutSec: cfg.timeoutSec || 45,
          },
        });
        if (!res || !res.ok) {
          throw new Error((res && res.error) || '独立 API 请求失败');
        }
        return String(res.content || '').trim();
      }

      const hasGen = Boolean(getTavernGenerateRaw());
      if (cfg && cfg.baseUrl && cfg.model && (!cfg.enabled || !scopeOn)) {
        throw new Error(
          !cfg.enabled
            ? '魔导总控台的「独立 API 设置」总开关未开启；请开启，或点顶栏切换为「主API」。'
            : '魔导总控台的「独立 API 设置」未勾选「冒险答疑助手」；请开启该适用模块，或切换为「主API」。',
        );
      }
      throw new Error(
        hasGen
          ? '尚未在魔导总控台配置独立 API；可点顶栏「独立API」切换为「主API」直接使用。'
          : '请先在魔导总控台配置并启用独立 API（Base URL 与模型），或在酒馆内切换为「主API」。',
      );
    }

    async function handleSend() {
      const text = input.value.trim();
      if (!text || isSending) return;
      isSending = true;
      sendBtn.disabled = true;
      input.value = '';
      input.style.height = '38px';

      const prevHistory = state.messages.filter(m => !m.isError).slice(-10);
      state.messages.push({ role: 'user', content: text });
      savePersistedState(state);
      renderMessages('正在整理答复…');

      try {
        const payload = dataApi.buildGuideMessages({
          question: text,
          history: prevHistory,
          statData: readStatData(),
          hostWin,
          latestAssistantText: readLatestAssistantText(),
        });
        const reply = await callAssistantApi(payload);
        state.messages.push({
          role: 'assistant',
          content: reply || '（未收到有效回复，请重试）',
        });
      } catch (err) {
        state.messages.push({
          role: 'assistant',
          content: `请求失败：${err && err.message ? err.message : String(err)}`,
          isError: true,
        });
      } finally {
        state.messages = state.messages.slice(-MAX_HISTORY);
        savePersistedState(state);
        isSending = false;
        sendBtn.disabled = false;
        renderMessages();
        input.focus();
      }
    }

    function open() {
      isOpen = true;
      root.hidden = false;
      syncModeLabel();
      refreshEnvIndicators();
      renderMessages();
      setTimeout(() => {
        scrollToBottom();
        input.focus();
      }, 20);
    }

    function close() {
      isOpen = false;
      root.hidden = true;
    }

    function toggle() {
      if (isOpen) close();
      else open();
    }

    modeBtn.addEventListener('click', () => {
      state.apiMode = state.apiMode === 'tavern' ? 'independent' : 'tavern';
      savePersistedState(state);
      syncModeLabel();
    });

    clearBtn.addEventListener('click', () => {
      if (isSending) return;
      state.messages = [];
      savePersistedState(state);
      renderMessages();
    });

    closeBtn.addEventListener('click', close);
    root.addEventListener('click', (ev) => {
      if (ev.target === root) close();
    });

    const onKeyDown = (ev) => {
      if (ev.key === 'Escape' && isOpen) close();
    };
    doc.addEventListener('keydown', onKeyDown);

    input.addEventListener('input', () => {
      input.style.height = '38px';
      input.style.height = `${Math.min(112, Math.max(38, input.scrollHeight))}px`;
    });
    input.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter' && !ev.shiftKey) {
        ev.preventDefault();
        handleSend();
      }
    });
    sendBtn.addEventListener('click', handleSend);

    function destroy() {
      doc.removeEventListener('keydown', onKeyDown);
      try { root.remove(); } catch (_e) {}
      try {
        const st = doc.getElementById(STYLE_ID);
        if (st) st.remove();
      } catch (_e) {}
    }

    syncModeLabel();
    renderMessages();

    return {
      open,
      close,
      toggle,
      isOpen: () => isOpen,
      destroy,
    };
  }

  const factory = Object.freeze({
    initSingleton(options = {}) {
      const hostWin = resolveHostWindow();
      const existing = hostWin.AurelianGuideAssistant || window.AurelianGuideAssistant;
      if (existing && !options.recreate) return existing;
      if (existing && typeof existing.destroy === 'function') {
        try { existing.destroy(); } catch (_e) {}
      }
      const inst = createGuideAssistant(options);
      window.AurelianGuideAssistant = inst;
      try { hostWin.AurelianGuideAssistant = inst; } catch (_e) {}
      return inst;
    },
  });

  if (typeof window !== 'undefined') window.AurelianGuideAssistantFactory = factory;
  if (typeof globalThis !== 'undefined') globalThis.AurelianGuideAssistantFactory = factory;
})();




  /* =========================================================================
     1. 公共命令注册表（ST-C11 单一命令源）
     ========================================================================= */
  const commandRegistry = new Map();

  function registerCommand(def) {
    if (!def || !def.id || typeof def.handler !== 'function') {
      throw new TypeError('command requires id and handler');
    }
    commandRegistry.set(def.id, {
      id: def.id,
      label: def.label || def.id,
      available: typeof def.available === 'function' ? def.available : () => true,
      handler: def.handler,
    });
    return () => commandRegistry.delete(def.id);
  }

  function dispatchCommand(id, context = {}) {
    const cmd = commandRegistry.get(id);
    if (!cmd) return { ok: false, reason: '未注册命令：' + id };
    const avail = cmd.available(context);
    if (avail !== true) {
      return { ok: false, reason: typeof avail === 'string' ? avail : '当前功能暂不可用' };
    }
    return { ok: true, value: cmd.handler(context) };
  }

  /* =========================================================================
     2. 宿主 DOM 与自由停靠/靠边侧边栏持久化
     ========================================================================= */
  const STORAGE_KEY = 'aurelian_orb_placement_v2';
  const STORAGE_VERSION = 2;
  const DRAG_THRESHOLD = 6;
  const EDGE_MARGIN = 12;
  // 中心距离左右安全边缘 <= 18px（约贴边）时，松手自动收缩为侧边栏；其余位置完全自由停靠不吸边
  const EDGE_COLLAPSE_PAD = 18;

  const simHost = document.getElementById('aurFloatingOrbRoot');
  const simTopbar = document.getElementById('top-settings-holder');
  const simInputbar = document.getElementById('send_form');
  const layer = document.getElementById('aurOrbLayer');
  const backdrop = document.getElementById('aurOrbBackdrop');
  const anchor = document.getElementById('aurOrbAnchor');
  const orbBtn = document.getElementById('aurOrbBtn');
  const dialMenu = document.getElementById('aurDialMenu');
  const dialItems = Array.from(dialMenu.querySelectorAll('.aur-dial-item'));
  const toastEl = document.getElementById('aurToast');
  const toastTitle = document.getElementById('aurToastTitle');
  const toastDesc = document.getElementById('aurToastDesc');
  const toastClose = document.getElementById('aurToastClose');
  const coordReadout = null;

  // 默认停在右侧偏内自由位，推近左右边缘自动收拢为侧边栏
  const DEFAULT_STATE = {
    version: STORAGE_VERSION,
    fx: 0.90,
    fy: 0.56,
    edge: 'none', // 'none' | 'left' | 'right'
  };

  function clamp(v, min, max) {
    if (max < min) return (min + max) / 2;
    return Math.min(max, Math.max(min, v));
  }

  function loadPlacement() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return { ...DEFAULT_STATE };
      const parsed = JSON.parse(raw);
      if (!parsed || parsed.version !== STORAGE_VERSION) return { ...DEFAULT_STATE };
      const edge = parsed.edge === 'left' || parsed.edge === 'right' ? parsed.edge : 'none';
      return {
        version: STORAGE_VERSION,
        fx: Number.isFinite(Number(parsed.fx)) ? clamp(Number(parsed.fx), 0, 1) : DEFAULT_STATE.fx,
        fy: Number.isFinite(Number(parsed.fy)) ? clamp(Number(parsed.fy), 0, 1) : DEFAULT_STATE.fy,
        edge,
      };
    } catch (_e) {
      return { ...DEFAULT_STATE };
    }
  }

  function savePlacement() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        version: STORAGE_VERSION,
        fx: Number(state.fx.toFixed(4)),
        fy: Number(state.fy.toFixed(4)),
        edge: state.edge,
      }));
    } catch (_e) {}
  }

  const state = {
    ...loadPlacement(),
    open: false,
    bgmPlaying: false,
    currentX: 0,
    currentY: 0,
  };

  /* =========================================================================
     3. 稳定几何测量与安全区夹取（不读动画缩放态 rect）
     ========================================================================= */
  function readCssPx(el, prop, fallback) {
    const raw = getComputedStyle(el).getPropertyValue(prop).trim();
    const num = parseFloat(raw);
    return Number.isFinite(num) ? num : fallback;
  }

  function getMetrics() {
    const w = layer.clientWidth || simHost.clientWidth || 390;
    const h = layer.clientHeight || simHost.clientHeight || 640;
    const orbSize = readCssPx(simHost, '--aur-orb-size', 58);
    const tabW = readCssPx(simHost, '--aur-tab-w', 22);
    const tabH = readCssPx(simHost, '--aur-tab-h', 78);
    const dialSize = readCssPx(simHost, '--aur-dial-size', 236);
    const topReserve = (simTopbar ? simTopbar.offsetHeight : 0) + 10;
    const bottomReserve = (simInputbar ? simInputbar.offsetHeight : 0) + 10;
    const halfOrb = orbSize / 2;
    const halfTabH = tabH / 2;
    const halfDial = dialSize / 2;
    return {
      w,
      h,
      orbSize,
      tabW,
      tabH,
      dialSize,
      halfOrb,
      halfDial,
      minX: EDGE_MARGIN + halfOrb,
      maxX: w - EDGE_MARGIN - halfOrb,
      minY: topReserve + Math.max(halfOrb, halfTabH),
      maxY: h - bottomReserve - Math.max(halfOrb, halfTabH),
      dialMinX: EDGE_MARGIN + halfDial,
      dialMaxX: w - EDGE_MARGIN - halfDial,
      dialMinY: topReserve + halfDial,
      dialMaxY: h - bottomReserve - halfDial,
    };
  }

  function detectEdgeZone(centerX, m) {
    if (centerX <= m.minX + EDGE_COLLAPSE_PAD) return 'left';
    if (centerX >= m.maxX - EDGE_COLLAPSE_PAD) return 'right';
    return 'none';
  }

  function computeRestingAnchor(m) {
    const y = clamp(state.fy * m.h, m.minY, m.maxY);
    if (state.edge === 'left') return { x: 0, y };
    if (state.edge === 'right') return { x: m.w, y };
    const x = clamp(state.fx * m.w, m.minX, m.maxX);
    return { x, y };
  }

  function computeOpenDialCenter(restX, restY, m) {
    return {
      x: clamp(restX, m.dialMinX, m.dialMaxX),
      y: clamp(restY, m.dialMinY, m.dialMaxY),
    };
  }

  function renderAnchor(x, y) {
    state.currentX = x;
    state.currentY = y;
    anchor.style.transform = `translate3d(${Math.round(x)}px, ${Math.round(y)}px, 0)`;
    layer.style.setProperty('--aur-cx', `${Math.round(x)}px`);
    layer.style.setProperty('--aur-cy', `${Math.round(y)}px`);
  }

  function syncLayout() {
    const m = getMetrics();
    const rest = computeRestingAnchor(m);
    const target = state.open ? computeOpenDialCenter(rest.x, rest.y, m) : rest;
    renderAnchor(target.x, target.y);

    const visualMode = state.open
      ? 'orb'
      : state.edge === 'left'
        ? 'tab-left'
        : state.edge === 'right'
          ? 'tab-right'
          : 'orb';

    layer.dataset.open = String(state.open);
    layer.dataset.mode = visualMode;
    layer.dataset.bgm = state.bgmPlaying ? 'playing' : 'idle';
    orbBtn.setAttribute('aria-expanded', String(state.open));
    orbBtn.setAttribute('aria-label', state.open ? '收起奥瑞利安功能圆盘' : '打开奥瑞利安功能圆盘');

    if (state.open) {
      dialMenu.hidden = false;
    }

    if (typeof syncPreviewToolbarState === 'function') syncPreviewToolbarState();
  }

  /* =========================================================================
     4. 圆盘开关、焦点管理与命令回执
     ========================================================================= */
  let closeHideTimer = 0;
  let toastTimer = 0;

  function showToast(title, desc) {
    clearTimeout(toastTimer);
    toastTitle.textContent = title;
    toastDesc.textContent = desc;
    toastEl.dataset.show = 'true';
    toastTimer = setTimeout(() => {
      toastEl.dataset.show = 'false';
    }, 3600);
  }

  toastClose.addEventListener('click', () => {
    clearTimeout(toastTimer);
    toastEl.dataset.show = 'false';
  });

  function openDial({ focusFirst = false } = {}) {
    clearTimeout(closeHideTimer);
    state.open = true;
    dialMenu.hidden = false;
    delete dialMenu.dataset.activeDir;
    requestAnimationFrame(() => {
      syncLayout();
      if (focusFirst && dialItems[0]) {
        dialItems[0].focus();
        dialMenu.dataset.activeDir = dialItems[0].dataset.dir;
      }
    });
  }

  function closeDial({ returnFocus = false } = {}) {
    if (!state.open) return;
    state.open = false;
    delete dialMenu.dataset.activeDir;
    syncLayout();
    clearTimeout(closeHideTimer);
    const delay = simHost.dataset.reducedMotion === 'true' ? 10 : 230;
    closeHideTimer = setTimeout(() => {
      if (!state.open) dialMenu.hidden = true;
    }, delay);
    if (returnFocus) {
      orbBtn.focus();
    }
  }

  function toggleDial(opts) {
    if (state.open) closeDial({ returnFocus: true });
    else openDial(opts);
  }

  registerCommand({
    id: 'world.map',
    label: '世界地图',
    handler: () => openWorldMap(),
  });
  registerCommand({
    id: 'audio.bgm',
    label: 'BGM',
    handler: () => toggleBgmPanel(),
  });
  registerCommand({
    id: 'codex.open',
    label: '图鉴',
    handler: () => openCodex(),
  });
  registerCommand({
    id: 'settings.open',
    label: '总设置',
    handler: () => openSettingsPanel(),
  });
  registerCommand({
    id: 'phone.open',
    label: '魔法通讯器',
    handler: () => {
      if (window.AurelianMagicCommunicator && typeof window.AurelianMagicCommunicator.toggle === 'function') {
        window.AurelianMagicCommunicator.toggle();
      }
    },
  });
  registerCommand({
    id: 'guide.open',
    label: '答疑助手',
    handler: () => {
      if (window.AurelianGuideAssistant && typeof window.AurelianGuideAssistant.open === 'function') {
        window.AurelianGuideAssistant.open();
      }
    },
  });

  /* =========================================================================
     5. 统一 Pointer Events 自由拖动 + 靠边自动收缩侧边栏仲裁
     ========================================================================= */
  let gesture = null;

  orbBtn.addEventListener('pointerdown', (ev) => {
    if (!ev.isPrimary || (ev.pointerType === 'mouse' && ev.button !== 0)) return;
    if (gesture) return;
    try { orbBtn.setPointerCapture(ev.pointerId); } catch (_e) {}

    const m = getMetrics();
    // 若当前处于侧边栏形态，记录其合理视觉中心作为拖动起点，拉出时手感自然跟手
    const startCenterX =
      state.edge === 'left' && !state.open
        ? m.tabW / 2
        : state.edge === 'right' && !state.open
          ? m.w - m.tabW / 2
          : state.currentX;

    gesture = {
      pointerId: ev.pointerId,
      startClientX: ev.clientX,
      startClientY: ev.clientY,
      startCenterX,
      startCenterY: state.currentY,
      dragging: false,
      metrics: m,
    };
  });

  orbBtn.addEventListener('pointermove', (ev) => {
    if (!gesture || ev.pointerId !== gesture.pointerId) return;
    const dx = ev.clientX - gesture.startClientX;
    const dy = ev.clientY - gesture.startClientY;
    if (!gesture.dragging && Math.hypot(dx, dy) > DRAG_THRESHOLD) {
      gesture.dragging = true;
      if (state.open) {
        state.open = false;
        dialMenu.hidden = true;
        layer.dataset.open = 'false';
      }
      // 拖动中立刻恢复圆球形态，直观看到位置与靠边预告
      layer.dataset.mode = 'orb';
      layer.dataset.dragging = 'true';
    }
    if (gesture.dragging) {
      const m = gesture.metrics;
      const nx = clamp(gesture.startCenterX + dx, m.minX, m.maxX);
      const ny = clamp(gesture.startCenterY + dy, m.minY, m.maxY);
      renderAnchor(nx, ny);
      layer.dataset.dragEdge = detectEdgeZone(nx, m);
    }
  });

  function finishGesture(ev, cancelled) {
    if (!gesture || ev.pointerId !== gesture.pointerId) return;
    const g = gesture;
    gesture = null;
    try { orbBtn.releasePointerCapture(ev.pointerId); } catch (_e) {}
    layer.dataset.dragging = 'false';
    layer.dataset.dragEdge = 'none';

    if (cancelled) {
      syncLayout();
      return;
    }

    if (g.dragging) {
      const m = getMetrics();
      const edge = detectEdgeZone(state.currentX, m);
      state.edge = edge;
      state.fx = clamp(state.currentX / m.w, 0, 1);
      state.fy = clamp(state.currentY / m.h, 0, 1);
      savePlacement();
      syncLayout();
      return;
    }

    toggleDial({ focusFirst: false });
  }

  orbBtn.addEventListener('pointerup', (ev) => finishGesture(ev, false));
  orbBtn.addEventListener('pointercancel', (ev) => finishGesture(ev, true));

  orbBtn.addEventListener('keydown', (ev) => {
    if (ev.key === 'Enter' || ev.key === ' ') {
      ev.preventDefault();
      toggleDial({ focusFirst: !state.open });
    } else if (ev.key === 'Escape' && state.open) {
      ev.preventDefault();
      closeDial({ returnFocus: true });
    }
  });

  /* =========================================================================
     6. 圆盘 4 按钮交互、星针联动与键盘方向导航
     ========================================================================= */
  const DIR_ORDER = ['north', 'east', 'south', 'west'];

  function focusDir(dir) {
    const btn = dialMenu.querySelector(`.aur-dial-item[data-dir="${dir}"]`);
    if (btn) {
      btn.focus();
      dialMenu.dataset.activeDir = dir;
    }
  }

  for (const btn of dialItems) {
    btn.addEventListener('pointerenter', () => {
      dialMenu.dataset.activeDir = btn.dataset.dir;
    });
    btn.addEventListener('focus', () => {
      dialMenu.dataset.activeDir = btn.dataset.dir;
    });
    btn.addEventListener('click', () => {
      const actionId = btn.dataset.action;
      closeDial({ returnFocus: true });
      const res = dispatchCommand(actionId, { source: 'orb' });
      if (!res.ok) showToast('无法执行操作', res.reason);
    });
    btn.addEventListener('keydown', (ev) => {
      if (ev.key === 'Escape') {
        ev.preventDefault();
        closeDial({ returnFocus: true });
      } else if (ev.key === 'ArrowUp') {
        ev.preventDefault();
        focusDir('north');
      } else if (ev.key === 'ArrowRight') {
        ev.preventDefault();
        focusDir('east');
      } else if (ev.key === 'ArrowDown') {
        ev.preventDefault();
        focusDir('south');
      } else if (ev.key === 'ArrowLeft') {
        ev.preventDefault();
        focusDir('west');
      } else if (ev.key === 'Tab') {
        const idx = DIR_ORDER.indexOf(btn.dataset.dir);
        if (!ev.shiftKey && idx === DIR_ORDER.length - 1) {
          ev.preventDefault();
          closeDial({ returnFocus: true });
        }
      }
    });
  }

  dialMenu.addEventListener('pointerleave', () => {
    if (!dialMenu.contains(document.activeElement)) {
      delete dialMenu.dataset.activeDir;
    }
  });

  backdrop.addEventListener('click', () => closeDial({ returnFocus: true }));

  document.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape') {
      if (preloadUiState && preloadUiState.open) {
        ev.preventDefault();
        closePreloadDialog({ returnFocus: true });
      } else if (settingsPanelState && settingsPanelState.open) {
        ev.preventDefault();
        closeSettingsPanel({ returnFocus: true });
      } else if (bgmState && bgmState.open) {
        ev.preventDefault();
        closeBgmPanel({ returnFocus: true });
      } else if (codexState.open) {
        ev.preventDefault();
        closeCodex({ returnFocus: true });
      } else if (mapState.open) {
        ev.preventDefault();
        closeWorldMap({ returnFocus: true });
      } else if (state.open) {
        closeDial({ returnFocus: true });
      }
    } else if (mapState.open && !codexState.open && !(bgmState && bgmState.open) && !(settingsPanelState && settingsPanelState.open) && !(preloadUiState && preloadUiState.open) && !ev.metaKey && !ev.ctrlKey && !ev.altKey) {
      if (ev.key === '+' || ev.key === '=') {
        ev.preventDefault();
        zoomByCenter(1.28);
      } else if (ev.key === '-' || ev.key === '_') {
        ev.preventDefault();
        zoomByCenter(1 / 1.28);
      } else if (ev.key === '0') {
        ev.preventDefault();
        resetMapView(true);
      }
    }
  });

  /* =========================================================================
     6.5 可交互世界地图控制器（拖拽 / 缩放 / 两级地标 / MVU 实时叠标 / 双页签抽屉）
     ========================================================================= */
  const MapData = globalThis.AurelianWorldMapData;
  const AvatarEngine = globalThis.AurelianAvatarEngine;
  const LOC_ZOOM_THRESHOLD = 1.38;

  const mapOverlay = document.getElementById('aurMapOverlay');
  const mapDialog = mapOverlay.querySelector('.aur-map-dialog');
  const mapHeading = document.getElementById('aurMapHeading');
  const mapSwitchRealmBtn = document.getElementById('aurMapSwitchRealm');
  const mapFogGroup = document.getElementById('aurMapFogGroup');
  const mapViewport = document.getElementById('aurMapViewport');
  const mapStage = document.getElementById('aurMapStage');
  const mapCanvas = document.getElementById('aurMapCanvas');
  const mapCtx = mapCanvas ? mapCanvas.getContext('2d') : null;
  const mapSvg = document.getElementById('aurMapSvg');
  const mapImg = document.getElementById('aurMapImg');
  const mapError = document.getElementById('aurMapError');
  const mapRetryImg = document.getElementById('aurMapRetryImg');
  const mapRoutesGroup = document.getElementById('aurMapRoutesGroup');
  const mapSelectionGroup = document.getElementById('aurMapSelectionGroup');
  const mapSelectionGlow = document.getElementById('aurMapSelectionGlow');
  const mapSelectionRing = document.getElementById('aurMapSelectionRing');
  const mapRegionMarkers = document.getElementById('aurMapRegionMarkers');
  const mapLocMarkers = document.getElementById('aurMapLocMarkers');
  const mapLiveMarkers = document.getElementById('aurMapLiveMarkers');
  const mapWorldPill = document.getElementById('aurMapWorldPill');
  const mapZoomVal = document.getElementById('aurMapZoomVal');
  const mapDrawer = document.getElementById('aurMapDrawer');
  const mapBody = document.getElementById('aurMapBody');
  const mapChronicle = document.getElementById('aurMapChronicle');
  const mapPageMapBtn = document.getElementById('aurMapPageMapBtn');
  const newsTabBadge = document.getElementById('aurNewsTabBadge');
  const drawerCrumb = document.getElementById('aurDrawerCrumb');
  const drawerFlyBtn = document.getElementById('aurDrawerFlyBtn');
  const drawerCrest = document.getElementById('aurDrawerCrest');
  const drawerTitle = document.getElementById('aurDrawerTitle');
  const drawerSub = document.getElementById('aurDrawerSub');
  const panelLore = document.getElementById('aurPanelLore');
  const mapPinOverlay = document.getElementById('aurMapPinOverlay');
  const toggleRoutesBtn = document.getElementById('aurMapToggleRoutes');
  const toggleAllLocsBtn = document.getElementById('aurMapToggleAllLocs');
  const toggleLiveBtn = document.getElementById('aurMapToggleLive');
  const mapNewsBtn = document.getElementById('aurMapNewsBtn');
  const toggleDrawerBtn = document.getElementById('aurMapToggleDrawer');
  const mapCloseBtn = document.getElementById('aurMapCloseBtn');
  const mapZoomInBtn = document.getElementById('aurMapZoomIn');
  const mapZoomOutBtn = document.getElementById('aurMapZoomOut');
  const mapResetBtn = document.getElementById('aurMapResetBtn');
  const mapLocateBtn = document.getElementById('aurMapLocateBtn');

  const mapState = {
    open: false,
    realm: 'aurelian', // 'aurelian' | 'eden'
    presetKey: 'rich',
    statData: MapData.PREVIEW_STATES.rich,
    scale: 1,
    fitScale: 1,
    tx: 0,
    ty: 0,
    showRoutes: true,
    showAllLocs: false,
    showLive: true,
    drawerCollapsed: false,
    page: 'map', // 'map' | 'chronicle'
    activeTab: 'lore',
    newsFilter: 'all', // 'all' | 'event' | 'character'
    newsRegionFilter: 'all', // 'all' | regionId
    selected: { type: 'region', id: 'WB-05' }, // { type: 'region'|'loc'|'fog', id }
    animRaf: 0,
    liveIndex: null,
  };

  function isReducedMotion() {
    return simHost.dataset.reducedMotion === 'true'
      || (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  function isCompactViewport() {
    return simHost.dataset.vp === 'narrow' || simHost.dataset.vp === 'mobile';
  }

  function formatCurrencyText(cur) {
    if (!cur || typeof cur !== 'object') return '无记录';
    const parts = [];
    if (Number(cur.魔晶)) parts.push(`${cur.魔晶} 魔晶`);
    if (Number(cur.金币)) parts.push(`${cur.金币} 金`);
    if (Number(cur.银币)) parts.push(`${cur.银币} 银`);
    if (Number(cur.铜币)) parts.push(`${cur.铜币} 铜`);
    return parts.length ? parts.join(' · ') : '0 币';
  }

  function isEdenRealmUnlocked() {
    if (!MapData.EDEN_MAP) return false;
    let revealAll = false;
    try {
      revealAll = localStorage.getItem('aurelian_codex_reveal_all_v1') === 'true';
    } catch {}
    return MapData.EDEN_MAP.isUnlocked(mapState.statData, revealAll);
  }

  function syncRealmSwitchButton() {
    if (!mapSwitchRealmBtn) return;
    const unlocked = isEdenRealmUnlocked();
    mapSwitchRealmBtn.hidden = !unlocked;
    if (unlocked) {
      const isEden = mapState.realm === 'eden';
      mapSwitchRealmBtn.textContent = isEden ? '返回奥瑞利安' : '伊甸残墟';
      mapSwitchRealmBtn.setAttribute('aria-pressed', String(isEden));
      mapSwitchRealmBtn.style.borderColor = isEden ? 'rgba(220, 62, 78, 0.72)' : 'rgba(186, 46, 62, 0.65)';
      mapSwitchRealmBtn.style.color = isEden ? '#ffe4c4' : '#ffb8bf';
      mapSwitchRealmBtn.style.background = isEden ? 'rgba(128, 22, 34, 0.56)' : 'rgba(72, 14, 22, 0.52)';
    }
  }

  function setMapRealm(nextRealm, { reset = true } = {}) {
    const target = nextRealm === 'eden' && MapData.EDEN_MAP ? 'eden' : 'aurelian';
    mapState.realm = target;
    const isEden = target === 'eden';
    if (mapDialog) mapDialog.dataset.realm = target;
    if (mapHeading) mapHeading.textContent = isEden ? MapData.EDEN_MAP.TITLE : '奥瑞利安大陆版图';
    if (mapFogGroup) mapFogGroup.style.display = isEden ? 'none' : '';
    mapError.dataset.show = 'false';
    mapImg.src = isEden ? MapData.EDEN_MAP.IMAGE_SRC : MapData.IMAGE_SRC;
    mapImg.alt = isEden ? '伊甸残墟血暗古海图' : '奥瑞利安大陆无字手绘羊皮纸海图';
    buildRoutesSvg();
    buildStaticMarkers();
    renderLiveMarkers();
    syncRealmSwitchButton();
    if (isEden) {
      const pp = mapState.liveIndex && mapState.liveIndex.playerPlace;
      const startLoc = (pp && pp.realm === 'eden' && pp.id) ? pp.id : MapData.EDEN_MAP.LOCATIONS[0].id;
      selectTarget('loc', startLoc, { fly: false });
    } else {
      const pp = mapState.liveIndex && mapState.liveIndex.playerPlace;
      if (pp && (pp.realm || 'aurelian') === 'aurelian' && pp.regionId) {
        selectTarget('region', pp.regionId, { fly: false });
      } else {
        selectTarget('region', 'WB-05', { fly: false });
      }
    }
    if (reset) resetMapView(false);
  }

  function buildRoutesSvg() {
    mapRoutesGroup.textContent = '';
    const ns = 'http://www.w3.org/2000/svg';
    const routes = mapState.realm === 'eden' && MapData.EDEN_MAP ? MapData.EDEN_MAP.ROUTES : MapData.ROUTES;
    for (const r of routes) {
      const a = MapData.getPointCoords(r.from);
      const b = MapData.getPointCoords(r.to);
      if (!a || !b) continue;
      const x1 = (a.x / 100) * MapData.MAP_WIDTH;
      const y1 = (a.y / 100) * MapData.MAP_HEIGHT;
      const x2 = (b.x / 100) * MapData.MAP_WIDTH;
      const y2 = (b.y / 100) * MapData.MAP_HEIGHT;
      const cx = ((r.ctrl ? r.ctrl[0] : (a.x + b.x) / 2) / 100) * MapData.MAP_WIDTH;
      const cy = ((r.ctrl ? r.ctrl[1] : (a.y + b.y) / 2) / 100) * MapData.MAP_HEIGHT;
      const path = document.createElementNS(ns, 'path');
      path.setAttribute('d', `M ${x1.toFixed(1)} ${y1.toFixed(1)} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`);
      path.setAttribute('class', `aur-map-route-${r.type || 'land'}`);
      mapRoutesGroup.appendChild(path);
    }
  }

  function buildLiveIndex(stat) {
    const world = stat && stat.世界 ? stat.世界 : {};
    const playerPlace = MapData.resolvePlace(world.当前地点, world.当前大区) || {
      type: 'loc',
      id: 'LOC-05c',
      regionId: 'WB-05',
      name: world.当前地点 || '灰麦镇',
      x: 31.4,
      y: 46.5,
    };

    const npcs = [];
    const npcSource = stat && stat.角色 && typeof stat.角色 === 'object' ? stat.角色 : {};
    for (const [name, entry] of Object.entries(npcSource)) {
      if (!entry || typeof entry !== 'object') continue;
      const resolved = MapData.resolvePlace(entry.所在地点, entry.在场 ? world.当前大区 : '')
        || (entry.在场 ? playerPlace : null);
      if (!resolved) continue;
      npcs.push({ name, entry, place: resolved });
    }

    const businesses = [];
    const bizSource = stat && stat.经营 && typeof stat.经营 === 'object' ? stat.经营 : {};
    for (const [name, entry] of Object.entries(bizSource)) {
      if (!entry || typeof entry !== 'object') continue;
      const resolved = MapData.resolvePlace(entry.所在地, '');
      if (!resolved) continue;
      businesses.push({ name, entry, place: resolved });
    }

    return { world, playerPlace, npcs, businesses };
  }

  function countLiveForTarget(type, id) {
    const idx = mapState.liveIndex;
    if (!idx) return { playerHere: false, npcs: [], businesses: [] };
    if (type === 'region') {
      const playerHere = idx.playerPlace.regionId === id;
      const npcs = idx.npcs.filter((n) => n.place.regionId === id);
      const businesses = idx.businesses.filter((b) => b.place.regionId === id);
      return { playerHere, npcs, businesses };
    }
    if (type === 'loc') {
      const playerHere = idx.playerPlace.id === id;
      const npcs = idx.npcs.filter((n) => n.place.id === id);
      const businesses = idx.businesses.filter((b) => b.place.id === id);
      return { playerHere, npcs, businesses };
    }
    const playerHere = idx.playerPlace.type === 'fog';
    const npcs = idx.npcs.filter((n) => n.place.type === 'fog');
    const businesses = idx.businesses.filter((b) => b.place.type === 'fog');
    return { playerHere, npcs, businesses };
  }

  function buildStaticMarkers() {
    mapRegionMarkers.textContent = '';
    mapLocMarkers.textContent = '';

    if (mapState.realm === 'eden' && MapData.EDEN_MAP) {
      for (const loc of MapData.EDEN_MAP.LOCATIONS) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'aur-map-marker aur-loc-pin';
        btn.dataset.tier = 'loc';
        btn.dataset.realm = 'eden';
        btn.dataset.locId = loc.id;
        btn.dataset.kind = loc.kind;
        btn.dataset.mx = String(loc.x);
        btn.dataset.my = String(loc.y);
        btn.setAttribute('aria-label', `${loc.name}（伊甸残墟地标）`);

        const wrap = document.createElement('span');
        wrap.className = 'aur-loc-sprite-wrap';
        wrap.setAttribute('aria-hidden', 'true');
        const sprite = document.createElement('img');
        sprite.className = 'aur-loc-sprite';
        sprite.src = MapData.getIconUrl(loc.icon);
        sprite.alt = '';
        sprite.draggable = false;
        sprite.style.filter = 'saturate(0.35) brightness(0.8) sepia(0.45) hue-rotate(-38deg) contrast(1.18)';
        wrap.appendChild(sprite);
        btn.appendChild(wrap);

        const lbl = document.createElement('span');
        lbl.className = 'aur-loc-label';
        lbl.textContent = loc.name;
        lbl.style.borderColor = 'rgba(210, 48, 64, 0.72)';
        lbl.style.background = 'rgba(26, 6, 10, 0.88)';
        lbl.style.color = '#ffd6da';
        btn.appendChild(lbl);

        btn.addEventListener('click', (ev) => {
          ev.stopPropagation();
          selectTarget('loc', loc.id, { fly: true, zoom: Math.max(getRelZoom(), 1.85), openDrawer: true });
        });
        mapLocMarkers.appendChild(btn);
      }
      refreshMapPinCache();
      return;
    }

    // 10 大区国徽/城标名牌（立式盾徽 + 羊皮纸名牌，放大后完全隐藏）
    for (const reg of MapData.REGIONS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'aur-map-marker aur-region-pin';
      btn.dataset.tier = 'region';
      btn.dataset.regionId = reg.id;
      btn.dataset.mx = String(reg.x);
      btn.dataset.my = String(reg.y);
      btn.setAttribute('aria-label', `${reg.name}（${reg.direction}）`);

      const crestWrap = document.createElement('span');
      crestWrap.className = 'aur-region-crest-wrap';
      crestWrap.setAttribute('aria-hidden', 'true');
      const crest = document.createElement('img');
      crest.className = 'aur-region-crest';
      crest.src = typeof MapData.getCrestUrl === 'function' ? MapData.getCrestUrl(reg.id) : MapData.getIconUrl(reg.icon);
      crest.onerror = () => {
        if (crest.dataset.fb) return;
        crest.dataset.fb = '1';
        crest.src = MapData.getIconUrl(reg.icon);
      };
      crest.alt = '';
      crest.draggable = false;
      crestWrap.appendChild(crest);
      btn.appendChild(crestWrap);

      const labelRow = document.createElement('span');
      labelRow.className = 'aur-region-label-row';
      const label = document.createElement('span');
      label.textContent = reg.name;
      labelRow.appendChild(label);

      const badge = document.createElement('span');
      badge.className = 'aur-region-badge';
      badge.hidden = true;
      labelRow.appendChild(badge);
      btn.appendChild(labelRow);

      btn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        selectTarget('region', reg.id, { fly: true, zoom: reg.zoom });
      });
      mapRegionMarkers.appendChild(btn);
    }

    // 东南雾海防剧透标
    const fogBtn = document.createElement('button');
    fogBtn.type = 'button';
    fogBtn.className = 'aur-map-marker aur-fog-pin';
    fogBtn.dataset.fogId = MapData.FOG_ZONE.id;
    fogBtn.dataset.mx = String(MapData.FOG_ZONE.x);
    fogBtn.dataset.my = String(MapData.FOG_ZONE.y);
    fogBtn.textContent = '未知雾海';
    fogBtn.setAttribute('aria-label', '东南未知雾海（罗盘失灵）');
    fogBtn.addEventListener('click', (ev) => {
      ev.stopPropagation();
      selectTarget('fog', MapData.FOG_ZONE.id, { fly: true, zoom: 1.9 });
    });
    mapRegionMarkers.appendChild(fogBtn);

    // 37 处 LOC- 手绘建筑微缩图章
    for (const loc of MapData.LOCATIONS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'aur-map-marker aur-loc-pin';
      btn.dataset.tier = 'loc';
      btn.dataset.locId = loc.id;
      btn.dataset.regionId = loc.regionId;
      btn.dataset.kind = loc.kind;
      btn.dataset.mx = String(loc.x);
      btn.dataset.my = String(loc.y);
      btn.setAttribute('aria-label', `${loc.name}（地标）`);

      const wrap = document.createElement('span');
      wrap.className = 'aur-loc-sprite-wrap';
      wrap.setAttribute('aria-hidden', 'true');
      const sprite = document.createElement('img');
      sprite.className = 'aur-loc-sprite';
      sprite.src = MapData.getIconUrl(loc.icon);
      sprite.alt = '';
      sprite.draggable = false;
      wrap.appendChild(sprite);
      btn.appendChild(wrap);

      const lbl = document.createElement('span');
      lbl.className = 'aur-loc-label';
      lbl.textContent = loc.name;
      btn.appendChild(lbl);

      btn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        selectTarget('loc', loc.id, { fly: true, zoom: Math.max(getRelZoom(), 2.25) });
      });
      mapLocMarkers.appendChild(btn);
    }
    refreshMapPinCache();
  }

  function renderLiveMarkers() {
    mapLiveMarkers.textContent = '';
    const idx = mapState.liveIndex;
    if (!idx) return;

    // 1. 玩家实时定位标（仅在与当前海图界域一致时渲染）
    const pp = idx.playerPlace;
    const ppRealm = (pp && pp.realm) || 'aurelian';
    if (pp && ppRealm === mapState.realm) {
    const pBtn = document.createElement('button');
    pBtn.type = 'button';
    pBtn.className = 'aur-map-marker aur-player-pin';
    pBtn.dataset.mx = String(pp.x);
    pBtn.dataset.my = String(pp.y);
    pBtn.setAttribute('aria-label', `当前位置：${pp.name}`);

    const pulse = document.createElement('span');
    pulse.className = 'aur-map-player-pulse';
    pulse.setAttribute('aria-hidden', 'true');
    pBtn.appendChild(pulse);

    const pAv = document.createElement('span');
    pAv.className = 'aur-player-avatar';
    const playerName = (mapState.statData && mapState.statData.玩家 && mapState.statData.玩家.基础档案 && mapState.statData.玩家.基础档案.姓名) || '旅人';
    if (AvatarEngine && typeof AvatarEngine.renderAvatarInto === 'function') {
      AvatarEngine.renderAvatarInto(pAv, playerName, { state: mapState.statData, isPlayer: true, size: 32 });
    } else {
      pAv.textContent = playerName.slice(0, 1);
    }
    pBtn.appendChild(pAv);

    const pTag = document.createElement('span');
    pTag.className = 'aur-player-tag';
    pTag.textContent = '你在此';
    pBtn.appendChild(pTag);

    pBtn.addEventListener('click', (ev) => {
      ev.stopPropagation();
      setActiveTab('live');
      selectTarget(pp.type, pp.id, { fly: true, zoom: Math.max(getRelZoom(), 2.15), openDrawer: true });
    });
    mapLiveMarkers.appendChild(pBtn);
    }

    // 2. 按地点分组渲染角色头像标（同地多名角色聚合 +N 防重叠糊成一团）
    const npcGroups = new Map();
    for (const item of idx.npcs) {
      if (((item.place && item.place.realm) || 'aurelian') !== mapState.realm) continue;
      const key = `${item.place.type}:${item.place.id}`;
      if (!npcGroups.has(key)) npcGroups.set(key, { place: item.place, list: [] });
      npcGroups.get(key).list.push(item);
    }

    for (const group of npcGroups.values()) {
      const { place, list } = group;
      // 在场角色优先
      list.sort((a, b) => Number(Boolean(b.entry.在场)) - Number(Boolean(a.entry.在场)));
      const lead = list[0];
      const sameAsPlayer = place.id === pp.id;
      const oxPx = sameAsPlayer ? 34 : 30;
      const oyPx = sameAsPlayer ? -20 : -16;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'aur-map-marker aur-npc-pin';
      btn.dataset.stance = lead.entry.现场立场 || '离场';
      btn.dataset.mx = String(place.x);
      btn.dataset.my = String(place.y);
      btn.dataset.ox = String(oxPx);
      btn.dataset.oy = String(oyPx);
      const namesText = list.map((x) => x.name).join('、');
      btn.title = `${place.name}：${namesText}`;
      btn.setAttribute('aria-label', `${place.name} 的角色：${namesText}`);

      const av = document.createElement('span');
      av.className = 'aur-npc-avatar';
      if (AvatarEngine && typeof AvatarEngine.renderAvatarInto === 'function') {
        AvatarEngine.renderAvatarInto(av, lead.name, { state: mapState.statData, size: 26 });
      } else {
        av.textContent = lead.name.slice(0, 1);
      }
      btn.appendChild(av);

      if (list.length > 1) {
        const cnt = document.createElement('span');
        cnt.className = 'aur-npc-count';
        cnt.textContent = `+${list.length - 1}`;
        btn.appendChild(cnt);
      }

      btn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        setActiveTab('live');
        selectTarget(place.type, place.id, { fly: true, zoom: Math.max(getRelZoom(), 2.2), openDrawer: true });
      });
      mapLiveMarkers.appendChild(btn);
    }

    // 3. 按地点渲染名下产业标
    const bizGroups = new Map();
    for (const item of idx.businesses) {
      if (((item.place && item.place.realm) || 'aurelian') !== mapState.realm) continue;
      const key = `${item.place.type}:${item.place.id}`;
      if (!bizGroups.has(key)) bizGroups.set(key, { place: item.place, list: [] });
      bizGroups.get(key).list.push(item);
    }

    for (const group of bizGroups.values()) {
      const { place, list } = group;
      const lead = list[0];
      const fin = (lead.entry.财务 && lead.entry.财务.收支状态) || '持平';
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'aur-map-marker aur-biz-pin';
      btn.dataset.finance = fin;
      btn.dataset.mx = String(place.x);
      btn.dataset.my = String(place.y);
      btn.dataset.ox = '-30';
      btn.dataset.oy = '-16';
      const bNames = list.map((x) => x.name).join('、');
      btn.title = `${place.name} 产业：${bNames}（${fin}）`;
      btn.setAttribute('aria-label', `${place.name} 的名下产业：${bNames}`);
      btn.innerHTML = '<svg viewBox="0 0 16 16" width="12" height="12" fill="none"><path d="M2.5 6.5L4 3.5H12L13.5 6.5V12.5H2.5V6.5Z" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/><path d="M6 12.5V9H10V12.5" stroke="currentColor" stroke-width="1.2"/></svg>';

      btn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        setActiveTab('live');
        selectTarget(place.type, place.id, { fly: true, zoom: Math.max(getRelZoom(), 2.2), openDrawer: true });
      });
      mapLiveMarkers.appendChild(btn);
    }

    // 同步 10 大区名牌上的实时角标
    for (const btn of mapRegionMarkers.querySelectorAll('.aur-region-pin')) {
      const rid = btn.dataset.regionId;
      const c = countLiveForTarget('region', rid);
      const total = c.npcs.length + c.businesses.length + (c.playerHere ? 1 : 0);
      const badge = btn.querySelector('.aur-region-badge');
      if (badge) {
        if (total > 0) {
          badge.hidden = false;
          badge.textContent = c.playerHere ? '在途' : `${c.npcs.length + c.businesses.length}`;
        } else {
          badge.hidden = true;
        }
      }
    }
    refreshMapPinCache();
  }

  function computeFitScale() {
    const vw = mapViewport.clientWidth || 800;
    const vh = mapViewport.clientHeight || 500;
    return Math.min(vw / MapData.MAP_WIDTH, vh / MapData.MAP_HEIGHT);
  }

  function getRelZoom() {
    return mapState.fitScale > 0 ? mapState.scale / mapState.fitScale : 1;
  }

  function clampTransform(tx, ty, scale) {
    const vw = mapViewport.clientWidth || 800;
    const vh = mapViewport.clientHeight || 500;
    const sw = MapData.MAP_WIDTH * scale;
    const sh = MapData.MAP_HEIGHT * scale;
    let nx = tx;
    let ny = ty;
    if (sw <= vw) {
      nx = (vw - sw) / 2;
    } else {
      const pad = 48;
      nx = clamp(tx, vw - sw - pad, pad);
    }
    if (sh <= vh) {
      ny = (vh - sh) / 2;
    } else {
      const pad = 48;
      ny = clamp(ty, vh - sh - pad, pad);
    }
    return { tx: nx, ty: ny };
  }

  let mapTransformRaf = 0;
  let mapPinCache = [];
  let mapTierCacheKey = '';

  function refreshMapPinCache() {
    mapPinCache = Array.from(mapPinOverlay.querySelectorAll('.aur-map-marker'));
    for (const pin of mapPinCache) {
      pin._aurW = 0;
      pin._aurH = 0;
      pin._aurX = null;
      pin._aurY = null;
      pin._aurCulled = false;
    }
    mapTierCacheKey = '';
  }

  function scheduleMapTransform() {
    if (mapTransformRaf) return;
    mapTransformRaf = requestAnimationFrame(() => {
      mapTransformRaf = 0;
      applyMapTransform();
    });
  }

  function drawMapCanvas(vw, vh, dispW, dispH) {
    if (!mapCanvas || !mapCtx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    const cw = Math.max(1, Math.round(vw * dpr));
    const ch = Math.max(1, Math.round(vh * dpr));
    if (mapCanvas.width !== cw || mapCanvas.height !== ch) {
      mapCanvas.width = cw;
      mapCanvas.height = ch;
    }
    mapCtx.clearRect(0, 0, cw, ch);
    if (!mapImg.complete || !mapImg.naturalWidth || !mapImg.naturalHeight) return;

    const dstX0 = Math.max(0, mapState.tx);
    const dstY0 = Math.max(0, mapState.ty);
    const dstX1 = Math.min(vw, mapState.tx + dispW);
    const dstY1 = Math.min(vh, mapState.ty + dispH);
    if (dstX1 <= dstX0 || dstY1 <= dstY0) return;

    const natW = mapImg.naturalWidth;
    const natH = mapImg.naturalHeight;
    const srcX = ((dstX0 - mapState.tx) / dispW) * natW;
    const srcY = ((dstY0 - mapState.ty) / dispH) * natH;
    const srcW = ((dstX1 - dstX0) / dispW) * natW;
    const srcH = ((dstY1 - dstY0) / dispH) * natH;

    mapCtx.imageSmoothingEnabled = true;
    mapCtx.imageSmoothingQuality = 'high';
    mapCtx.drawImage(
      mapImg,
      srcX,
      srcY,
      srcW,
      srcH,
      dstX0 * dpr,
      dstY0 * dpr,
      (dstX1 - dstX0) * dpr,
      (dstY1 - dstY0) * dpr,
    );
  }

  function positionScreenMarkers(vw, vh, dispW, dispH) {
    const compact = isCompactViewport();
    const shouldDeclutter = dispW < (compact ? 1320 : 1080);
    const minDx = compact ? 68 : 78;
    const minDy = compact ? 24 : 28;
    const cullPad = 96;
    const visibleItems = [];
    const locCandidates = [];
    const needMeasure = [];

    const pins = mapPinCache.length ? mapPinCache : Array.from(mapPinOverlay.querySelectorAll('.aur-map-marker'));
    for (const pin of pins) {
      if (pin.dataset.hidden === 'true') continue;
      const mx = Number(pin.dataset.mx);
      const my = Number(pin.dataset.my);
      if (!Number.isFinite(mx) || !Number.isFinite(my)) continue;
      const ox = Number(pin.dataset.ox) || 0;
      const oy = Number(pin.dataset.oy) || 0;
      const sx = Math.round(mapState.tx + (mx / 100) * dispW + ox);
      const sy = Math.round(mapState.ty + (my / 100) * dispH + oy);

      if (sx < -cullPad || sx > vw + cullPad || sy < -cullPad || sy > vh + cullPad) {
        if (!pin._aurCulled) {
          pin.style.visibility = 'hidden';
          pin._aurCulled = true;
        }
        continue;
      }
      if (pin._aurCulled) {
        pin.style.visibility = '';
        pin._aurCulled = false;
      }

      const isLoc = pin.classList.contains('aur-loc-pin');
      const item = { pin, sx, sy, isLoc };
      visibleItems.push(item);

      if (isLoc) {
        if (!shouldDeclutter) {
          if (pin.dataset.labelHidden !== 'false') {
            pin.dataset.labelHidden = 'false';
            pin._aurW = 0;
          }
        } else {
          const prio = pin.dataset.selected === 'true' ? 3 : (pin.dataset.kind === 'capital' ? 2 : 1);
          locCandidates.push({ pin, sx, sy, prio });
        }
      }
    }

    if (shouldDeclutter && locCandidates.length) {
      locCandidates.sort((a, b) => b.prio - a.prio);
      const placed = [];
      for (const item of locCandidates) {
        let nextHidden = 'false';
        if (item.prio === 3) {
          placed.push(item);
        } else {
          const overlaps = placed.some((p) => Math.abs(p.sx - item.sx) < minDx && Math.abs(p.sy - item.sy) < minDy);
          if (overlaps) {
            nextHidden = 'true';
          } else {
            placed.push(item);
          }
        }
        if (item.pin.dataset.labelHidden !== nextHidden) {
          item.pin.dataset.labelHidden = nextHidden;
          item.pin._aurW = 0;
        }
      }
    }

    // 批量读尺寸（仅对首次出现或标签显隐刚变化的标点，常态拖拽/缩放零回流）
    for (const item of visibleItems) {
      if (!item.pin._aurW || !item.pin._aurH) {
        needMeasure.push(item.pin);
      }
    }
    for (const pin of needMeasure) {
      pin._aurW = pin.offsetWidth || 0;
      pin._aurH = pin.offsetHeight || 0;
    }

    // 批量写整数像素 translate3d（零亚像素模糊 + 纯 GPU 合成）
    for (const item of visibleItems) {
      const { pin, sx, sy, isLoc } = item;
      const x = Math.round(sx - (pin._aurW || 0) / 2);
      const y = Math.round(sy - (pin._aurH || 0) * (isLoc ? 0.62 : 0.5));
      if (pin._aurX !== x || pin._aurY !== y) {
        pin._aurX = x;
        pin._aurY = y;
        pin.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      }
    }
  }

  function applyMapTransform() {
    const vw = mapViewport.clientWidth || 800;
    const vh = mapViewport.clientHeight || 500;
    const clamped = clampTransform(mapState.tx, mapState.ty, mapState.scale);
    mapState.tx = clamped.tx;
    mapState.ty = clamped.ty;
    const dispW = MapData.MAP_WIDTH * mapState.scale;
    const dispH = MapData.MAP_HEIGHT * mapState.scale;
    const perfMode = isCompactViewport() || window.innerWidth <= 560 || (typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches && window.innerWidth < 720);
    mapViewport.classList.toggle('is-perf-map', perfMode);

    // 1. 视口级 DPR 感知 Canvas 直接从 4K 原图采样可见区域，放大至 420% 仍保持 1:1 原生锐度且恒定小显存
    drawMapCanvas(vw, vh, dispW, dispH);

    // 2. 视口级 SVG 仅更新 viewBox，彻底避免放大时 6000×3400 巨型矢量图层重栅格化
    if (mapSvg && mapState.scale > 0) {
      const vx0 = -mapState.tx / mapState.scale;
      const vy0 = -mapState.ty / mapState.scale;
      const vW = vw / mapState.scale;
      const vH = vh / mapState.scale;
      mapSvg.setAttribute('viewBox', `${vx0.toFixed(2)} ${vy0.toFixed(2)} ${vW.toFixed(2)} ${vH.toFixed(2)}`);
    }

    syncTierVisibility(dispW);
    positionScreenMarkers(vw, vh, dispW, dispH);

    const rel = getRelZoom();
    mapZoomVal.textContent = `${Math.round(rel * 100)}%`;
  }

  function syncTierVisibility(dispW = MapData.MAP_WIDTH * mapState.scale) {
    const rel = getRelZoom();
    const compact = isCompactViewport();
    const activeRegionId = mapState.selected.type === 'region'
      ? mapState.selected.id
      : mapState.selected.type === 'loc'
        ? (MapData.locationById.get(mapState.selected.id)?.regionId || '')
        : '';

    const showAllLocTier = compact
      ? (mapState.showAllLocs || dispW >= 920)
      : (mapState.showAllLocs || rel >= LOC_ZOOM_THRESHOLD);
    const showActiveRegLocs = compact && !showAllLocTier && dispW >= 540 && Boolean(activeRegionId);
    const hideRegions = mapState.realm === 'eden' || showAllLocTier;

    const nextKey = `${mapState.realm}|${showAllLocTier}|${showActiveRegLocs}|${hideRegions}|${mapState.selected.type}:${mapState.selected.id}|${activeRegionId}`;
    if (nextKey === mapTierCacheKey) return;
    mapTierCacheKey = nextKey;

    for (const btn of mapRegionMarkers.querySelectorAll('.aur-region-pin')) {
      const nextHidden = String(hideRegions);
      btn.dataset.dimmed = nextHidden;
      if (btn.dataset.hidden !== nextHidden) {
        btn.dataset.hidden = nextHidden;
        btn._aurW = 0;
        btn._aurX = null;
      }
      btn.dataset.selected = String(mapState.selected.type === 'region' && mapState.selected.id === btn.dataset.regionId);
    }
    const fogBtn = mapRegionMarkers.querySelector('.aur-fog-pin');
    if (fogBtn) {
      fogBtn.dataset.selected = String(mapState.selected.type === 'fog');
    }
    for (const btn of mapLocMarkers.querySelectorAll('.aur-loc-pin')) {
      const isSelected = mapState.selected.type === 'loc' && mapState.selected.id === btn.dataset.locId;
      btn.dataset.selected = String(isSelected);
      const visible = mapState.realm === 'eden' || showAllLocTier || isSelected || (showActiveRegLocs && btn.dataset.regionId === activeRegionId);
      const nextHidden = String(!visible);
      if (btn.dataset.hidden !== nextHidden) {
        btn.dataset.hidden = nextHidden;
        btn._aurW = 0;
        btn._aurX = null;
      }
    }

    // 同步选中光环
    const coords = MapData.getPointCoords(mapState.selected.id);
    if (coords) {
      const sx = (coords.x / 100) * MapData.MAP_WIDTH;
      const sy = (coords.y / 100) * MapData.MAP_HEIGHT;
      mapSelectionGroup.style.display = '';
      mapSelectionGlow.setAttribute('cx', sx.toFixed(1));
      mapSelectionGlow.setAttribute('cy', sy.toFixed(1));
      mapSelectionRing.setAttribute('cx', sx.toFixed(1));
      mapSelectionRing.setAttribute('cy', sy.toFixed(1));
    } else {
      mapSelectionGroup.style.display = 'none';
    }
  }

  function cancelMapAnim() {
    if (mapState.animRaf) {
      cancelAnimationFrame(mapState.animRaf);
      mapState.animRaf = 0;
    }
  }

  function animateToTransform(targetTx, targetTy, targetScale, animate = true) {
    cancelMapAnim();
    const minS = mapState.fitScale * 0.92;
    const maxS = Math.max(mapState.fitScale * 4.2, 2.8);
    const endScale = clamp(targetScale, minS, maxS);
    const endClamped = clampTransform(targetTx, targetTy, endScale);

    if (!animate || isReducedMotion()) {
      mapState.scale = endScale;
      mapState.tx = endClamped.tx;
      mapState.ty = endClamped.ty;
      applyMapTransform();
      return;
    }

    const startTx = mapState.tx;
    const startTy = mapState.ty;
    const startScale = mapState.scale;
    const startTime = performance.now();
    const duration = 280;

    function step(now) {
      const t = clamp((now - startTime) / duration, 0, 1);
      const ease = 1 - Math.pow(1 - t, 3);
      mapState.scale = startScale + (endScale - startScale) * ease;
      mapState.tx = startTx + (endClamped.tx - startTx) * ease;
      mapState.ty = startTy + (endClamped.ty - startTy) * ease;
      applyMapTransform();
      if (t < 1) {
        mapState.animRaf = requestAnimationFrame(step);
      } else {
        mapState.animRaf = 0;
      }
    }
    mapState.animRaf = requestAnimationFrame(step);
  }

  function flyToPercent(xPct, yPct, targetRelZoom, animate = true) {
    const vw = mapViewport.clientWidth || 800;
    const vh = mapViewport.clientHeight || 500;
    const targetScale = mapState.fitScale * targetRelZoom;
    const px = (xPct / 100) * MapData.MAP_WIDTH;
    const py = (yPct / 100) * MapData.MAP_HEIGHT;
    const targetTx = vw / 2 - px * targetScale;
    const targetTy = vh / 2 - py * targetScale;
    animateToTransform(targetTx, targetTy, targetScale, animate);
  }

  function resetMapView(animate = true) {
    mapState.fitScale = computeFitScale();
    const vw = mapViewport.clientWidth || 800;
    const vh = mapViewport.clientHeight || 500;
    const targetTx = (vw - MapData.MAP_WIDTH * mapState.fitScale) / 2;
    const targetTy = (vh - MapData.MAP_HEIGHT * mapState.fitScale) / 2;
    animateToTransform(targetTx, targetTy, mapState.fitScale, animate);
  }

  function zoomAroundClientPoint(clientX, clientY, factor) {
    cancelMapAnim();
    const rect = mapViewport.getBoundingClientRect();
    const vx = clientX - rect.left;
    const vy = clientY - rect.top;
    const minS = mapState.fitScale * 0.92;
    const maxS = Math.max(mapState.fitScale * 4.2, 2.8);
    const nextScale = clamp(mapState.scale * factor, minS, maxS);
    const ratio = nextScale / mapState.scale;
    mapState.tx = vx - (vx - mapState.tx) * ratio;
    mapState.ty = vy - (vy - mapState.ty) * ratio;
    mapState.scale = nextScale;
    scheduleMapTransform();
  }

  function zoomByCenter(factor) {
    const rect = mapViewport.getBoundingClientRect();
    zoomAroundClientPoint(rect.left + rect.width / 2, rect.top + rect.height / 2, factor);
  }

  function setDrawerCollapsed(collapsed) {
    mapState.drawerCollapsed = Boolean(collapsed);
    mapDrawer.dataset.collapsed = String(mapState.drawerCollapsed);
    toggleDrawerBtn.setAttribute('aria-pressed', String(!mapState.drawerCollapsed));
    // 等待抽屉过渡后重算视口贴合，保持画布居中自然
    setTimeout(() => {
      if (!mapState.open) return;
      const oldFit = mapState.fitScale;
      const rel = getRelZoom();
      mapState.fitScale = computeFitScale();
      if (rel <= 1.05 && oldFit > 0) {
        resetMapView(false);
      } else {
        applyMapTransform();
      }
    }, isReducedMotion() ? 10 : 220);
  }

  function setActiveTab(tab) {
    mapState.activeTab = tab === 'live' ? 'live' : 'lore';
    if (tab === 'live') {
      const localSec = document.getElementById('aurDrawerLocalSection');
      if (localSec) {
        requestAnimationFrame(() => localSec.scrollIntoView({ behavior: isReducedMotion() ? 'auto' : 'smooth', block: 'nearest' }));
      }
    }
  }

  function resolveMapUiAsset(relPath) {
    if (typeof window.__aurelianResolveOrbAsset === 'function') {
      return window.__aurelianResolveOrbAsset(relPath);
    }
    return relPath;
  }

  function syncChronicleBadge() {
    if (!newsTabBadge) return;
    const world = (mapState.liveIndex && mapState.liveIndex.world) || {};
    const count = Array.isArray(world.近期动向) ? world.近期动向.filter(Boolean).length : 0;
    const regionalChanges = Math.max(0, Math.trunc(Number(world.地区变化计数) || 0));
    const ready = Boolean(world.待触发世界变化) || regionalChanges >= 5;
    if (ready) {
      newsTabBadge.hidden = false;
      newsTabBadge.dataset.alert = 'true';
      newsTabBadge.textContent = '!';
    } else if (count > 0) {
      newsTabBadge.hidden = false;
      newsTabBadge.dataset.alert = 'false';
      newsTabBadge.textContent = String(count);
    } else {
      newsTabBadge.hidden = true;
      newsTabBadge.dataset.alert = 'false';
    }
  }

  function setMapPage(nextPage, { regionId } = {}) {
    const target = nextPage === 'chronicle' ? 'chronicle' : 'map';
    mapState.page = target;
    if (regionId !== undefined) {
      mapState.newsRegionFilter = regionId || 'all';
    }
    const isChronicle = target === 'chronicle';
    if (mapDialog) mapDialog.dataset.page = target;
    if (mapBody) mapBody.hidden = isChronicle;
    if (mapChronicle) mapChronicle.hidden = !isChronicle;
    if (mapPageMapBtn) mapPageMapBtn.setAttribute('aria-selected', String(!isChronicle));
    if (mapNewsBtn) mapNewsBtn.setAttribute('aria-selected', String(isChronicle));
    if (isChronicle) {
      renderChronicle();
    } else if (mapState.open) {
      requestAnimationFrame(() => applyMapTransform());
    }
  }

  function selectTarget(type, id, { fly = false, zoom = null, openDrawer = false } = {}) {
    mapState.selected = { type, id };
    if (openDrawer && mapState.drawerCollapsed) {
      setDrawerCollapsed(false);
    }
    renderDrawer();
    syncTierVisibility();
    if (fly) {
      const coords = MapData.getPointCoords(id);
      if (coords) {
        flyToPercent(coords.x, coords.y, zoom || (type === 'loc' ? 2.25 : 2.0), true);
      }
    }
  }

  const NEWS_CHAR_HINTS = [
    '莱因哈特', '薇奥拉', '奥古斯都', '索林', '凯撒琳', '莉露米亚', '卡莉丝塔',
    '阿黛拉', '赛琳', '梅琳', '莉莉丝', '国王', '教宗', '首席', '会长', '炉心王', '圣女', '团长',
  ];

  function parseWorldNewsItem(raw) {
    const text = String(raw || '').trim();
    let kind = 'event';
    let tagLoc = '';
    let body = text;

    const m = text.match(/^【([^】]+)】\s*(.*)$/);
    if (m) {
      const head = m[1].trim();
      body = (m[2] || '').trim() || text;
      if (/人物|角色|动向|行踪|首领|领袖/.test(head) && !/世界事件|地区事件/.test(head)) {
        kind = 'character';
      }
      const parts = head.split(/[·・:：/|]/).map((s) => s.trim()).filter(Boolean);
      if (parts.length >= 2) {
        tagLoc = parts[parts.length - 1];
      } else if (parts.length === 1 && !/^(世界事件|地区事件|人物动向|角色动向|大陆风声|传闻)$/.test(parts[0])) {
        tagLoc = parts[0];
      }
    } else if (NEWS_CHAR_HINTS.some((kw) => text.includes(kw))) {
      kind = 'character';
    }

    let place = tagLoc ? MapData.resolvePlace(tagLoc, '') : null;
    if (!place) {
      // 从正文反查是否提及具体地标或大区名（优先匹配更长地名，避免短词误中）
      const allPlaces = [];
      for (const loc of MapData.LOCATIONS) allPlaces.push({ type: 'loc', id: loc.id, regionId: loc.regionId, name: loc.name, x: loc.x, y: loc.y });
      if (MapData.EDEN_MAP && Array.isArray(MapData.EDEN_MAP.LOCATIONS)) {
        for (const loc of MapData.EDEN_MAP.LOCATIONS) allPlaces.push({ type: 'loc', id: loc.id, regionId: 'EDEN', realm: 'eden', name: loc.name, x: loc.x, y: loc.y });
      }
      for (const reg of MapData.REGIONS) allPlaces.push({ type: 'region', id: reg.id, regionId: reg.id, name: reg.name, x: reg.x, y: reg.y });
      allPlaces.sort((a, b) => b.name.length - a.name.length);
      for (const p of allPlaces) {
        if (text.includes(p.name)) {
          place = p;
          break;
        }
      }
    }

    return { raw: text, kind, tagLoc, body, place };
  }

  function renderDrawer() {
    const { type, id } = mapState.selected;
    const live = countLiveForTarget(type, id);
    syncChronicleBadge();

    panelLore.textContent = '';

    // 1. 标题与地标风貌（不含地区动态；动态统一迁至独立页「大陆纪事」）
    if (type === 'region') {
      const reg = MapData.regionById.get(id) || MapData.REGIONS[0];
      drawerCrumb.hidden = true;
      drawerCrest.hidden = false;
      drawerCrest.src = typeof MapData.getCrestUrl === 'function' ? MapData.getCrestUrl(reg.id) : MapData.getIconUrl(reg.icon);
      drawerCrest.onerror = () => {
        if (drawerCrest.dataset.fb === reg.id) return;
        drawerCrest.dataset.fb = reg.id;
        drawerCrest.src = MapData.getIconUrl(reg.icon);
      };
      drawerTitle.textContent = reg.name;
      drawerSub.textContent = `${reg.direction} · ${reg.climate}`;

      const tags = document.createElement('div');
      tags.className = 'aur-drawer-tags';
      for (const t of reg.traits) {
        const sp = document.createElement('span');
        sp.className = 'aur-drawer-tag';
        sp.textContent = t;
        tags.appendChild(sp);
      }
      panelLore.appendChild(tags);

      const prose = document.createElement('p');
      prose.className = 'aur-drawer-prose';
      prose.textContent = reg.summary;
      panelLore.appendChild(prose);

      const meta = document.createElement('div');
      meta.className = 'aur-drawer-meta-grid';
      const rows = [
        ['主导势力', reg.faction],
        ['地理方位', reg.direction],
        ['气候地脉', reg.climate],
      ];
      for (const [k, v] of rows) {
        const r = document.createElement('div');
        r.className = 'aur-drawer-meta-row';
        const ke = document.createElement('span');
        ke.className = 'aur-drawer-meta-k';
        ke.textContent = k;
        const ve = document.createElement('span');
        ve.className = 'aur-drawer-meta-v';
        ve.textContent = v;
        r.append(ke, ve);
        meta.appendChild(r);
      }
      panelLore.appendChild(meta);

      const childLocs = MapData.LOCATIONS.filter((l) => l.regionId === reg.id);
      const sec = document.createElement('div');
      const secTitle = document.createElement('div');
      secTitle.className = 'aur-drawer-sec-title';
      secTitle.textContent = `下属地标（${childLocs.length} 处）`;
      sec.appendChild(secTitle);

      const list = document.createElement('div');
      list.className = 'aur-jump-list';
      for (const loc of childLocs) {
        const c = countLiveForTarget('loc', loc.id);
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'aur-map-jump-btn';

        const left = document.createElement('span');
        left.className = 'aur-jump-name';
        const jIco = document.createElement('img');
        jIco.className = 'aur-jump-ico';
        jIco.src = MapData.getIconUrl(loc.icon);
        jIco.alt = '';
        left.append(jIco, document.createTextNode(loc.name));
        btn.appendChild(left);

        const right = document.createElement('span');
        right.className = 'aur-jump-meta';
        const hints = [];
        if (c.playerHere) hints.push('你在此');
        if (c.npcs.length) hints.push(`${c.npcs.length}人`);
        if (c.businesses.length) hints.push(`${c.businesses.length}业`);
        right.textContent = hints.length ? hints.join(' · ') : loc.tags[0];
        btn.appendChild(right);

        btn.addEventListener('click', () => {
          selectTarget('loc', loc.id, { fly: true, zoom: 2.35 });
        });
        list.appendChild(btn);
      }
      sec.appendChild(list);
      panelLore.appendChild(sec);
    } else if (type === 'loc') {
      const edenLoc = MapData.EDEN_MAP && MapData.EDEN_MAP.locationById.get(id);
      const loc = edenLoc || MapData.locationById.get(id) || MapData.LOCATIONS[0];
      const reg = edenLoc ? null : MapData.regionById.get(loc.regionId);
      if (edenLoc) {
        drawerCrumb.hidden = true;
      } else {
        drawerCrumb.hidden = false;
        drawerCrumb.textContent = `← 返回 ${reg ? reg.name : '大区'}`;
        drawerCrumb.onclick = () => {
          if (reg) selectTarget('region', reg.id, { fly: true, zoom: reg.zoom });
        };
      }
      drawerCrest.hidden = false;
      drawerCrest.src = MapData.getIconUrl(loc.icon);
      drawerTitle.textContent = loc.name;
      drawerSub.textContent = edenLoc ? '伊甸残墟 · 血暗诅咒之地' : (reg ? `${reg.name} · ${reg.direction}` : '');

      const tags = document.createElement('div');
      tags.className = 'aur-drawer-tags';
      for (const t of loc.tags) {
        const sp = document.createElement('span');
        sp.className = 'aur-drawer-tag';
        sp.textContent = t;
        tags.appendChild(sp);
      }
      panelLore.appendChild(tags);

      const prose = document.createElement('p');
      prose.className = 'aur-drawer-prose';
      prose.textContent = loc.summary;
      panelLore.appendChild(prose);

      if (Array.isArray(loc.neighbors) && loc.neighbors.length) {
        const sec = document.createElement('div');
        const secTitle = document.createElement('div');
        secTitle.className = 'aur-drawer-sec-title';
        secTitle.textContent = '连通商路与邻近地标';
        sec.appendChild(secTitle);

        const list = document.createElement('div');
        list.className = 'aur-jump-list';
        for (const nid of loc.neighbors) {
          const nb = (MapData.EDEN_MAP && MapData.EDEN_MAP.locationById.get(nid)) || MapData.locationById.get(nid);
          if (!nb) continue;
          const nbReg = nb.realm === 'eden' ? { shortName: '伊甸残墟' } : MapData.regionById.get(nb.regionId);
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'aur-map-jump-btn';

          const left = document.createElement('span');
          left.className = 'aur-jump-name';
          const nbIco = document.createElement('img');
          nbIco.className = 'aur-jump-ico';
          nbIco.src = MapData.getIconUrl(nb.icon);
          nbIco.alt = '';
          left.append(nbIco, document.createTextNode(nb.name));
          btn.appendChild(left);

          const right = document.createElement('span');
          right.className = 'aur-jump-meta';
          right.textContent = nbReg ? nbReg.shortName : '';
          btn.appendChild(right);

          btn.addEventListener('click', () => {
            selectTarget('loc', nb.id, { fly: true, zoom: Math.max(getRelZoom(), 2.25) });
          });
          list.appendChild(btn);
        }
        sec.appendChild(list);
        panelLore.appendChild(sec);
      }
    } else {
      // 东南未知雾海（严格防剧透）
      const fog = MapData.FOG_ZONE;
      drawerCrumb.hidden = true;
      drawerCrest.hidden = true;
      drawerTitle.textContent = fog.name;
      drawerSub.textContent = fog.subtitle;

      const tags = document.createElement('div');
      tags.className = 'aur-drawer-tags';
      for (const t of fog.traits) {
        const sp = document.createElement('span');
        sp.className = 'aur-drawer-tag';
        sp.textContent = t;
        tags.appendChild(sp);
      }
      panelLore.appendChild(tags);

      const p1 = document.createElement('p');
      p1.className = 'aur-drawer-prose';
      p1.textContent = fog.summary;
      panelLore.appendChild(p1);

      const p2 = document.createElement('p');
      p2.className = 'aur-drawer-prose';
      p2.style.color = 'var(--map-ink-mid)';
      p2.textContent = fog.rumor;
      panelLore.appendChild(p2);
    }

    // 2. 此地驻留（仅当玩家/已知角色/名下产业在此时显示，不含地区动态）
    const world = (mapState.liveIndex && mapState.liveIndex.world) || {};
    const playerProfile = (mapState.statData && mapState.statData.玩家 && mapState.statData.玩家.基础档案) || {};
    if (live.playerHere || live.npcs.length || live.businesses.length) {
      const localSec = document.createElement('div');
      localSec.id = 'aurDrawerLocalSection';
      localSec.style.display = 'flex';
      localSec.style.flexDirection = 'column';
      localSec.style.gap = '8px';

      const st = document.createElement('div');
      st.className = 'aur-drawer-sec-title';
      st.textContent = '当前驻留';
      localSec.appendChild(st);

      if (live.playerHere) {
        const banner = document.createElement('div');
        banner.className = 'aur-live-banner';
        const pAv = document.createElement('div');
        pAv.className = 'aur-live-card-avatar';
        const pName = playerProfile.姓名 || '旅人';
        if (AvatarEngine && typeof AvatarEngine.renderAvatarInto === 'function') {
          AvatarEngine.renderAvatarInto(pAv, pName, { state: mapState.statData, isPlayer: true, size: 36 });
        }
        banner.appendChild(pAv);
        const txt = document.createElement('div');
        const strong = document.createElement('div');
        strong.style.fontWeight = '800';
        strong.textContent = `${pName} · 当前位于此`;
        const sub = document.createElement('div');
        sub.style.fontSize = '11px';
        sub.style.color = 'var(--map-ink-soft)';
        sub.textContent = [world.当前地点, world.时段, world.天气].filter(Boolean).join(' · ');
        txt.append(strong, sub);
        banner.appendChild(txt);
        localSec.appendChild(banner);
      }

      for (const { name, entry, place } of live.npcs) {
        const card = document.createElement('div');
        card.className = 'aur-live-card';
        const top = document.createElement('div');
        top.className = 'aur-live-card-top';
        const av = document.createElement('div');
        av.className = 'aur-live-card-avatar';
        if (AvatarEngine && typeof AvatarEngine.renderAvatarInto === 'function') {
          AvatarEngine.renderAvatarInto(av, name, { state: mapState.statData, size: 36 });
        }
        top.appendChild(av);
        const info = document.createElement('div');
        info.className = 'aur-live-card-info';
        const nr = document.createElement('div');
        nr.className = 'aur-live-card-name-row';
        const nm = document.createElement('span');
        nm.className = 'aur-live-card-name';
        nm.textContent = name;
        nr.appendChild(nm);
        if (entry.关系定位) {
          const relPill = document.createElement('span');
          relPill.className = 'aur-live-pill';
          relPill.textContent = entry.关系定位;
          nr.appendChild(relPill);
        }
        const stPill = document.createElement('span');
        stPill.className = 'aur-live-pill';
        stPill.dataset.tone = entry.现场立场 === '敌对' ? 'bad' : (entry.在场 ? 'good' : '');
        stPill.textContent = entry.在场 ? `在场·${entry.现场立场}` : `驻留·${place.name}`;
        nr.appendChild(stPill);
        info.appendChild(nr);
        top.appendChild(info);
        card.appendChild(top);
        if (entry.当前状态) {
          const desc = document.createElement('div');
          desc.className = 'aur-live-card-desc';
          desc.textContent = entry.当前状态;
          card.appendChild(desc);
        }
        localSec.appendChild(card);
      }

      for (const { name, entry, place } of live.businesses) {
        const card = document.createElement('div');
        card.className = 'aur-live-card';
        const fin = entry.财务 || {};
        const finState = fin.收支状态 || '持平';
        const nr = document.createElement('div');
        nr.className = 'aur-live-card-name-row';
        const nm = document.createElement('span');
        nm.className = 'aur-live-card-name';
        nm.textContent = name;
        nr.appendChild(nm);
        const lv = document.createElement('span');
        lv.className = 'aur-live-pill';
        lv.textContent = `${entry.规模层级 || 1}级 · ${place.name}`;
        nr.appendChild(lv);
        const fp = document.createElement('span');
        fp.className = 'aur-live-pill';
        fp.dataset.tone = finState === '盈余' ? 'good' : finState === '吃紧' ? 'warn' : finState === '亏损' ? 'bad' : '';
        fp.textContent = finState;
        nr.appendChild(fp);
        card.appendChild(nr);
        localSec.appendChild(card);
      }
      panelLore.appendChild(localSec);
    }

    // 快捷跳转至独立页「大陆纪事」
    const selectedRegId = type === 'region'
      ? id
      : (type === 'loc' ? (MapData.locationById.get(id)?.regionId || '') : '');
    const selectedReg = selectedRegId ? MapData.regionById.get(selectedRegId) : null;
    const cta = document.createElement('button');
    cta.type = 'button';
    cta.className = 'aur-drawer-chronicle-cta';
    cta.textContent = selectedReg ? `前往「大陆纪事」查看${selectedReg.shortName}动态 →` : '前往「大陆纪事」查看世界与各地动态 →';
    cta.addEventListener('click', () => {
      setMapPage('chronicle', { regionId: selectedReg ? selectedReg.id : 'all' });
    });
    panelLore.appendChild(cta);
  }

  function parseUpheavalItem(raw) {
    const text = String(raw || '').trim();
    const m = text.match(/^【([^】]+)】\s*(.*)$/);
    if (m) return { tag: m[1].trim(), body: (m[2] || '').trim() || text };
    return { tag: '世界变局', body: text };
  }

  function renderChronicle() {
    if (!mapChronicle) return;
    syncChronicleBadge();
    mapChronicle.textContent = '';

    const idx = mapState.liveIndex || { world: {}, npcs: [], businesses: [], playerPlace: null };
    const world = idx.world || {};
    const regionalCount = Math.max(0, Math.trunc(Number(world.地区变化计数) || 0));
    const isReady = Boolean(world.待触发世界变化) || regionalCount >= 5;
    const filledPips = Math.min(5, regionalCount);
    const upheavals = Array.isArray(world.世界动态变化)
      ? world.世界动态变化.map(v => String(v || '').trim()).filter(Boolean)
      : [];
    const rumors = Array.isArray(world.近期动向)
      ? world.近期动向.map(v => String(v || '').trim()).filter(Boolean)
      : [];
    const parsedNews = rumors.map(parseWorldNewsItem).reverse(); // 最新在前

    const wrap = document.createElement('div');
    wrap.className = 'aur-chr-wrap';

    // 1. 顶部：世界动态变化主卡 + 5 次地区变化积蓄仪
    const hero = document.createElement('section');
    hero.className = 'aur-chr-hero';
    hero.dataset.ready = String(isReady);

    const hTop = document.createElement('div');
    hTop.className = 'aur-chr-hero-top';

    const hTitleGrp = document.createElement('div');
    hTitleGrp.className = 'aur-chr-hero-title-group';
    const sealImg = document.createElement('img');
    sealImg.className = 'aur-chr-seal';
    sealImg.src = resolveMapUiAsset('../../assets/ui/opening-wax-seal.webp');
    sealImg.alt = '';
    sealImg.draggable = false;
    const hTxt = document.createElement('div');
    const h1 = document.createElement('h3');
    h1.className = 'aur-chr-hero-title';
    h1.textContent = '世界动态变化';
    const hSub = document.createElement('div');
    hSub.className = 'aur-chr-hero-sub';
    hSub.textContent = '每发生 5 次地区动态变化，触发 1 次影响全大陆格局的世界变局';
    hTxt.append(h1, hSub);
    hTitleGrp.append(sealImg, hTxt);

    const gauge = document.createElement('div');
    gauge.className = 'aur-chr-gauge';
    const gHead = document.createElement('div');
    gHead.className = 'aur-chr-gauge-head';
    const gLab = document.createElement('span');
    gLab.textContent = '地区变化积蓄';
    const gNum = document.createElement('span');
    gNum.className = 'aur-chr-gauge-num';
    gNum.textContent = `${regionalCount} / 5`;
    gHead.append(gLab, gNum);
    if (isReady) {
      const rp = document.createElement('span');
      rp.className = 'aur-chr-ready-pill';
      rp.textContent = '蓄满 · 待触发';
      gHead.appendChild(rp);
    }
    const pips = document.createElement('div');
    pips.className = 'aur-chr-pips';
    pips.setAttribute('aria-label', `地区变化积蓄进度：${filledPips} / 5`);
    for (let i = 0; i < 5; i++) {
      const pip = document.createElement('span');
      pip.className = 'aur-chr-pip';
      pip.dataset.filled = String(i < filledPips);
      pip.textContent = i < filledPips ? '✦' : '';
      pips.appendChild(pip);
    }
    gauge.append(gHead, pips);
    hTop.append(hTitleGrp, gauge);
    hero.appendChild(hTop);

    const upList = document.createElement('div');
    upList.className = 'aur-chr-upheaval-list';
    if (upheavals.length) {
      const rev = [...upheavals].reverse();
      rev.forEach((raw, i) => {
        const parsed = parseUpheavalItem(raw);
        const row = document.createElement('div');
        row.className = 'aur-chr-upheaval';
        row.dataset.latest = String(i === 0);
        const tag = document.createElement('span');
        tag.className = 'aur-chr-up-tag';
        tag.textContent = parsed.tag;
        const body = document.createElement('div');
        body.className = 'aur-chr-up-body';
        body.textContent = parsed.body;
        row.append(tag, body);
        upList.appendChild(row);
      });
    } else {
      const emp = document.createElement('div');
      emp.className = 'aur-chr-empty';
      emp.textContent = '大陆格局暂趋平稳，积蓄满 5 次地区变化后将在此铭刻首条世界动态变化。';
      upList.appendChild(emp);
    }
    hero.appendChild(upList);
    wrap.appendChild(hero);

    // 装饰分割线
    const divWrap = document.createElement('div');
    divWrap.className = 'aur-chr-divider';
    divWrap.setAttribute('aria-hidden', 'true');
    const divImg = document.createElement('img');
    divImg.src = resolveMapUiAsset('../../assets/ui/opening/manuscript-divider.webp');
    divImg.alt = '';
    divWrap.appendChild(divImg);
    wrap.appendChild(divWrap);

    // 2. 十域动态筛选栏
    const secHead = document.createElement('div');
    secHead.className = 'aur-chr-sec-head';
    const secTitle = document.createElement('div');
    secTitle.className = 'aur-chr-sec-title';
    const activeRegObj = mapState.newsRegionFilter !== 'all' ? MapData.regionById.get(mapState.newsRegionFilter) : null;
    secTitle.textContent = activeRegObj ? `${activeRegObj.name} · 地区动态` : `十域动态 · 各地风声（${parsedNews.length}）`;

    const typeTabs = document.createElement('div');
    typeTabs.className = 'aur-chr-type-tabs';
    for (const f of [{ key: 'all', label: '全部' }, { key: 'event', label: '世界事件' }, { key: 'character', label: '人物动向' }]) {
      const tb = document.createElement('button');
      tb.type = 'button';
      tb.className = 'aur-chr-type-btn';
      tb.setAttribute('aria-pressed', String(mapState.newsFilter === f.key));
      tb.textContent = f.label;
      tb.addEventListener('click', () => {
        mapState.newsFilter = f.key;
        renderChronicle();
      });
      typeTabs.appendChild(tb);
    }
    secHead.append(secTitle, typeTabs);
    wrap.appendChild(secHead);

    // 统计各域动态数
    const newsByRegion = new Map();
    for (const reg of MapData.REGIONS) newsByRegion.set(reg.id, []);
    for (const item of parsedNews) {
      const rid = item.place && item.place.regionId;
      if (rid && newsByRegion.has(rid)) newsByRegion.get(rid).push(item);
    }

    const strip = document.createElement('div');
    strip.className = 'aur-chr-region-strip';
    const allChip = document.createElement('button');
    allChip.type = 'button';
    allChip.className = 'aur-chr-reg-chip';
    allChip.setAttribute('aria-pressed', String(mapState.newsRegionFilter === 'all'));
    allChip.style.paddingLeft = '11px';
    allChip.textContent = '全大陆';
    const allCnt = document.createElement('span');
    allCnt.className = 'aur-chr-reg-cnt';
    allCnt.textContent = String(parsedNews.length);
    allChip.appendChild(allCnt);
    allChip.addEventListener('click', () => {
      mapState.newsRegionFilter = 'all';
      renderChronicle();
    });
    strip.appendChild(allChip);

    for (const reg of MapData.REGIONS) {
      const cnt = (newsByRegion.get(reg.id) || []).length;
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'aur-chr-reg-chip';
      chip.setAttribute('aria-pressed', String(mapState.newsRegionFilter === reg.id));
      const ci = document.createElement('img');
      ci.src = typeof MapData.getCrestUrl === 'function' ? MapData.getCrestUrl(reg.id) : MapData.getIconUrl(reg.icon);
      ci.alt = '';
      chip.append(ci, document.createTextNode(reg.shortName));
      if (cnt > 0) {
        const cn = document.createElement('span');
        cn.className = 'aur-chr-reg-cnt';
        cn.textContent = String(cnt);
        chip.appendChild(cn);
      }
      chip.addEventListener('click', () => {
        mapState.newsRegionFilter = reg.id;
        renderChronicle();
      });
      strip.appendChild(chip);
    }
    wrap.appendChild(strip);

    // 3. 过滤后的动态卡片流
    const filtered = parsedNews.filter((item) => {
      if (mapState.newsFilter !== 'all' && item.kind !== mapState.newsFilter) return false;
      if (activeRegObj) {
        return Boolean(item.place && item.place.regionId === activeRegObj.id);
      }
      return true;
    });

    if (filtered.length) {
      const grid = document.createElement('div');
      grid.className = 'aur-chr-feed-grid';
      for (const item of filtered) {
        const reg = item.place && item.place.regionId ? MapData.regionById.get(item.place.regionId) : null;
        const card = document.createElement('article');
        card.className = 'aur-chr-card';
        card.dataset.kind = item.kind;
        if (reg && reg.accent) card.style.setProperty('--card-accent', reg.accent);

        const top = document.createElement('div');
        top.className = 'aur-chr-card-top';
        const cImg = document.createElement('img');
        cImg.className = 'aur-chr-card-crest';
        cImg.src = typeof MapData.getCrestUrl === 'function'
          ? MapData.getCrestUrl(reg ? reg.id : 'AURELIAN')
          : MapData.getIconUrl(reg ? reg.icon : 'trade-town');
        cImg.alt = '';
        top.appendChild(cImg);

        const kBadge = document.createElement('span');
        kBadge.className = 'aur-chr-card-kind';
        kBadge.textContent = item.kind === 'character' ? '人物动向' : '世界事件';
        top.appendChild(kBadge);

        if (reg || item.tagLoc) {
          const rLbl = document.createElement('span');
          rLbl.className = 'aur-chr-card-region';
          rLbl.textContent = reg ? reg.name : item.tagLoc;
          top.appendChild(rLbl);
        }

        if (item.place) {
          const jBtn = document.createElement('button');
          jBtn.type = 'button';
          jBtn.className = 'aur-chr-jump-btn';
          jBtn.textContent = `定位 · ${item.place.name}`;
          jBtn.addEventListener('click', () => {
            setMapPage('map');
            const targetRealm = (item.place.realm === 'eden') ? 'eden' : 'aurelian';
            if (targetRealm !== mapState.realm && (targetRealm === 'aurelian' || isEdenRealmUnlocked())) {
              setMapRealm(targetRealm, { reset: false });
            }
            selectTarget(item.place.type, item.place.id, {
              fly: true,
              zoom: item.place.type === 'loc' ? 2.3 : 2.0,
              openDrawer: true,
            });
          });
          top.appendChild(jBtn);
        }

        const body = document.createElement('div');
        body.className = 'aur-chr-card-body';
        body.textContent = item.body;
        card.append(top, body);
        grid.appendChild(card);
      }
      wrap.appendChild(grid);
    } else {
      const emp = document.createElement('div');
      emp.className = 'aur-chr-empty';
      emp.textContent = activeRegObj
        ? `${activeRegObj.name} 当前暂无符合条件的地区动态。`
        : '暂无最新大陆动态，随日期推进与旅途演进自动记录。';
      wrap.appendChild(emp);
    }

    // 4. 若选中单个大区，展示该域快捷驻留与聚焦按钮；若为全大陆，展示十域现状一览总表
    if (activeRegObj) {
      const backBar = document.createElement('div');
      backBar.style.display = 'flex';
      backBar.style.gap = '10px';
      backBar.style.flexWrap = 'wrap';
      const flyRegBtn = document.createElement('button');
      flyRegBtn.type = 'button';
      flyRegBtn.className = 'aur-map-chip';
      flyRegBtn.textContent = `在版图中聚焦 ${activeRegObj.name}`;
      flyRegBtn.addEventListener('click', () => {
        setMapPage('map');
        selectTarget('region', activeRegObj.id, { fly: true, zoom: activeRegObj.zoom, openDrawer: true });
      });
      const resetFilterBtn = document.createElement('button');
      resetFilterBtn.type = 'button';
      resetFilterBtn.className = 'aur-map-chip';
      resetFilterBtn.textContent = '返回十域总览';
      resetFilterBtn.addEventListener('click', () => {
        mapState.newsRegionFilter = 'all';
        renderChronicle();
      });
      backBar.append(flyRegBtn, resetFilterBtn);
      wrap.appendChild(backBar);
    } else {
      const atlasTitle = document.createElement('div');
      atlasTitle.className = 'aur-chr-sec-title';
      atlasTitle.style.marginTop = '4px';
      atlasTitle.textContent = '十域现状一览';
      wrap.appendChild(atlasTitle);

      const atlasGrid = document.createElement('div');
      atlasGrid.className = 'aur-chr-atlas-grid';
      for (const reg of MapData.REGIONS) {
        const regNews = newsByRegion.get(reg.id) || [];
        const live = countLiveForTarget('region', reg.id);
        const rc = document.createElement('button');
        rc.type = 'button';
        rc.className = 'aur-chr-realm-card';
        rc.style.setProperty('--card-accent', reg.accent || '#a97520');

        const rh = document.createElement('div');
        rh.className = 'aur-chr-realm-head';
        const rImg = document.createElement('img');
        rImg.src = typeof MapData.getCrestUrl === 'function' ? MapData.getCrestUrl(reg.id) : MapData.getIconUrl(reg.icon);
        rImg.alt = '';
        const rNm = document.createElement('span');
        rNm.className = 'aur-chr-realm-name';
        rNm.textContent = reg.name;
        rh.append(rImg, rNm);

        const stats = document.createElement('div');
        stats.className = 'aur-chr-realm-stats';
        const parts = [];
        if (live.playerHere) parts.push('★ 你在此域');
        parts.push(`${regNews.length} 动态`);
        if (live.npcs.length) parts.push(`${live.npcs.length} 角色`);
        if (live.businesses.length) parts.push(`${live.businesses.length} 产业`);
        stats.textContent = parts.join(' · ');

        const snip = document.createElement('div');
        snip.className = 'aur-chr-realm-snippet';
        snip.textContent = regNews.length ? regNews[0].body : '近期局势平稳，暂无新风声。';

        rc.append(rh, stats, snip);
        rc.addEventListener('click', () => {
          mapState.newsRegionFilter = reg.id;
          renderChronicle();
          mapChronicle.scrollTo({ top: 0, behavior: isReducedMotion() ? 'auto' : 'smooth' });
        });
        atlasGrid.appendChild(rc);
      }
      wrap.appendChild(atlasGrid);
    }

    mapChronicle.appendChild(wrap);
  }

  function syncWorldHeaderPill() {
    const w = (mapState.liveIndex && mapState.liveIndex.world) || {};
    mapWorldPill.textContent = [w.日期, w.时段, w.天气, w.当前地点 || w.当前大区].filter(Boolean).join(' · ');
    const simPill = document.querySelector('.sim-st-pill');
    if (simPill && (w.当前地点 || w.当前大区)) {
      simPill.textContent = `奥瑞利安大陆 · ${w.当前地点 || w.当前大区}`;
    }
  }

  function applyMapStatData(stat) {
    mapState.statData = stat;
    mapState.liveIndex = buildLiveIndex(stat);
    syncWorldHeaderPill();
    syncChronicleBadge();
    renderLiveMarkers();
    if (mapState.open) {
      renderDrawer();
      if (mapState.page === 'chronicle') {
        renderChronicle();
      } else {
        applyMapTransform();
      }
    }
    if (typeof renderCodex === 'function' && codexOverlay && codexOverlay.dataset.open === 'true') {
      renderCodex();
    }
    if (typeof syncBgmWithContext === 'function') {
      syncBgmWithContext({ triggerCrossfade: true });
    }
  }

  function openWorldMap() {
    mapState.open = true;
    mapOverlay.hidden = false;
    // 默认展开桌面侧栏，窄屏/手机默认先收起抽屉留出全图视野（点地标或点侧栏钮立即弹出）
    if (isCompactViewport()) {
      mapState.drawerCollapsed = true;
      mapDrawer.dataset.collapsed = 'true';
      toggleDrawerBtn.setAttribute('aria-pressed', 'false');
    } else {
      mapState.drawerCollapsed = false;
      mapDrawer.dataset.collapsed = 'false';
      toggleDrawerBtn.setAttribute('aria-pressed', 'true');
    }

    // 默认选中玩家当前所在大区（总览态清爽不额外多冒 1 枚孤立 LOC 钉）
    const pp = mapState.liveIndex && mapState.liveIndex.playerPlace;
    const desiredRealm = (pp && pp.realm === 'eden') ? 'eden' : (isEdenRealmUnlocked() ? mapState.realm : 'aurelian');
    if (desiredRealm !== mapState.realm) {
      setMapRealm(desiredRealm, { reset: false });
    } else {
      syncRealmSwitchButton();
      if (pp && ((pp.realm || 'aurelian') === mapState.realm)) {
        mapState.selected = (mapState.realm === 'eden' || !pp.regionId)
          ? { type: pp.type, id: pp.id }
          : { type: 'region', id: pp.regionId };
      }
    }
    setMapPage('map');
    setActiveTab('lore');
    renderDrawer();

    requestAnimationFrame(() => {
      mapOverlay.dataset.open = 'true';
      resetMapView(false);
      mapCloseBtn.focus();
    });
  }

  function closeWorldMap({ returnFocus = false } = {}) {
    if (!mapState.open) return;
    cancelMapAnim();
    mapState.open = false;
    mapOverlay.dataset.open = 'false';
    const delay = isReducedMotion() ? 10 : 200;
    setTimeout(() => {
      if (!mapState.open) mapOverlay.hidden = true;
    }, delay);
    if (returnFocus) {
      orbBtn.focus();
    }
  }

  // 图层与按钮事件绑定
  if (mapSwitchRealmBtn) {
    mapSwitchRealmBtn.addEventListener('click', () => {
      setMapRealm(mapState.realm === 'eden' ? 'aurelian' : 'eden', { reset: true });
    });
  }

  toggleRoutesBtn.addEventListener('click', () => {
    mapState.showRoutes = !mapState.showRoutes;
    toggleRoutesBtn.setAttribute('aria-pressed', String(mapState.showRoutes));
    mapRoutesGroup.dataset.visible = String(mapState.showRoutes);
  });

  toggleAllLocsBtn.addEventListener('click', () => {
    mapState.showAllLocs = !mapState.showAllLocs;
    toggleAllLocsBtn.setAttribute('aria-pressed', String(mapState.showAllLocs));
    if (mapState.showAllLocs && isCompactViewport() && MapData.MAP_WIDTH * mapState.scale < 820) {
      const targetCoords = MapData.getPointCoords(mapState.selected.id) || { x: 45, y: 50 };
      const targetRel = Math.max(getRelZoom(), 920 / (MapData.MAP_WIDTH * mapState.fitScale));
      flyToPercent(targetCoords.x, targetCoords.y, targetRel, true);
      return;
    }
    applyMapTransform();
  });

  toggleLiveBtn.addEventListener('click', () => {
    mapState.showLive = !mapState.showLive;
    toggleLiveBtn.setAttribute('aria-pressed', String(mapState.showLive));
    mapLiveMarkers.dataset.visible = String(mapState.showLive);
  });

  if (mapPageMapBtn) {
    mapPageMapBtn.addEventListener('click', () => setMapPage('map'));
  }

  if (mapNewsBtn) {
    mapNewsBtn.addEventListener('click', () => {
      setMapPage(mapState.page === 'chronicle' ? 'map' : 'chronicle');
    });
  }

  toggleDrawerBtn.addEventListener('click', () => {
    setDrawerCollapsed(!mapState.drawerCollapsed);
  });

  mapCloseBtn.addEventListener('click', () => closeWorldMap({ returnFocus: true }));
  mapOverlay.addEventListener('click', (ev) => {
    if (ev.target === mapOverlay) closeWorldMap({ returnFocus: true });
  });

  mapZoomInBtn.addEventListener('click', () => zoomByCenter(1.32));
  mapZoomOutBtn.addEventListener('click', () => zoomByCenter(1 / 1.32));
  mapResetBtn.addEventListener('click', () => resetMapView(true));
  mapLocateBtn.addEventListener('click', () => {
    const pp = mapState.liveIndex && mapState.liveIndex.playerPlace;
    if (!pp) return;
    setActiveTab('live');
    selectTarget(pp.type, pp.id, { fly: true, zoom: 2.25, openDrawer: true });
  });

  drawerFlyBtn.addEventListener('click', () => {
    const { type, id } = mapState.selected;
    const coords = MapData.getPointCoords(id);
    if (coords) flyToPercent(coords.x, coords.y, type === 'loc' ? 2.4 : 2.05, true);
  });

  // 底图加载与失败兜底
  mapImg.addEventListener('load', () => {
    mapError.dataset.show = 'false';
    if (mapState.open) scheduleMapTransform();
  });
  mapImg.addEventListener('error', () => {
    mapError.dataset.show = 'true';
  });
  mapRetryImg.addEventListener('click', () => {
    mapError.dataset.show = 'false';
    const baseSrc = mapState.realm === 'eden' && MapData.EDEN_MAP ? MapData.EDEN_MAP.IMAGE_SRC : MapData.IMAGE_SRC;
    mapImg.src = `${baseSrc}?t=${Date.now()}`;
  });

  // 地图拖拽平移 + 滚轮缩放 + 双指捏合缩放（Pointer Events）
  const activePointers = new Map();
  let panSession = null;
  let pinchStartDist = 0;
  let pinchStartScale = 1;

  mapViewport.addEventListener('pointerdown', (ev) => {
    if (ev.target.closest('.aur-map-controls') || ev.target.closest('.aur-map-error')) return;
    if (ev.pointerType === 'mouse' && ev.button !== 0) return;
    cancelMapAnim();
    activePointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });

    if (activePointers.size === 1) {
      panSession = {
        pointerId: ev.pointerId,
        startX: ev.clientX,
        startY: ev.clientY,
        origTx: mapState.tx,
        origTy: mapState.ty,
        moved: false,
      };
    } else if (activePointers.size === 2) {
      panSession = null;
      const pts = Array.from(activePointers.values());
      pinchStartDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y) || 1;
      pinchStartScale = mapState.scale;
    }
  });

  mapViewport.addEventListener('pointermove', (ev) => {
    if (!activePointers.has(ev.pointerId)) return;
    activePointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });

    if (activePointers.size === 2) {
      const pts = Array.from(activePointers.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y) || 1;
      const midX = (pts[0].x + pts[1].x) / 2;
      const midY = (pts[0].y + pts[1].y) / 2;
      const targetScale = pinchStartScale * (dist / pinchStartDist);
      const factor = targetScale / mapState.scale;
      if (Math.abs(factor - 1) > 0.004) {
        zoomAroundClientPoint(midX, midY, factor);
      }
      return;
    }

    if (panSession && ev.pointerId === panSession.pointerId) {
      const dx = ev.clientX - panSession.startX;
      const dy = ev.clientY - panSession.startY;
      if (!panSession.moved && Math.hypot(dx, dy) > 4) {
        panSession.moved = true;
        mapViewport.dataset.panning = 'true';
        try { mapViewport.setPointerCapture(ev.pointerId); } catch (_e) {}
      }
      if (panSession.moved) {
        mapState.tx = panSession.origTx + dx;
        mapState.ty = panSession.origTy + dy;
        scheduleMapTransform();
      }
    }
  });

  function releaseMapPointer(ev) {
    activePointers.delete(ev.pointerId);
    if (panSession && ev.pointerId === panSession.pointerId) {
      if (panSession.moved) {
        try { mapViewport.releasePointerCapture(ev.pointerId); } catch (_e) {}
      }
      panSession = null;
      mapViewport.dataset.panning = 'false';
    }
    if (activePointers.size < 2) {
      pinchStartDist = 0;
    }
  }

  mapViewport.addEventListener('pointerup', releaseMapPointer);
  mapViewport.addEventListener('pointercancel', releaseMapPointer);

  mapViewport.addEventListener('wheel', (ev) => {
    ev.preventDefault();
    const factor = ev.deltaY < 0 ? 1.16 : 1 / 1.16;
    zoomAroundClientPoint(ev.clientX, ev.clientY, factor);
  }, { passive: false });

  // 双击画布快速放大
  mapViewport.addEventListener('dblclick', (ev) => {
    if (ev.target.closest('button')) return;
    zoomAroundClientPoint(ev.clientX, ev.clientY, 1.55);
  });

  buildRoutesSvg();
  buildStaticMarkers();

  /* =========================================================================
     6.8 奥瑞利安异闻录（图鉴：人物录 + 奇异魔物志 + 联动世界地图）
     ========================================================================= */
  const CodexData = globalThis.AurelianCodexData;
  const CODEX_REVEAL_KEY = 'aurelian_codex_reveal_all_v1';
  const BOOK_ASSET_BASE = '../../assets/ui/codex/';
  function resolveOrbAsset(relPath) {
    if (typeof window !== 'undefined' && typeof window.__aurelianResolveOrbAsset === 'function') {
      return window.__aurelianResolveOrbAsset(relPath);
    }
    return relPath;
  }

  const codexOverlay = document.getElementById('aurCodexOverlay');
  const codexDialog = document.getElementById('aurCodexDialog');
  const codexHeading = document.getElementById('aurCodexHeading');
  const codexProgress = document.getElementById('aurCodexProgress');
  const codexVolChars = document.getElementById('aurCodexVolChars');
  const codexVolBestiary = document.getElementById('aurCodexVolBestiary');
  const codexRevealBtn = document.getElementById('aurCodexRevealAll');
  const codexCloseBtn = document.getElementById('aurCodexCloseBtn');
  const codexFilters = document.getElementById('aurCodexFilters');
  const codexList = document.getElementById('aurCodexList');
  const codexDetail = document.getElementById('aurCodexDetail');
  const bookLeftNum = document.getElementById('aurBookLeftNum');

  function createBookDivider() {
    const img = document.createElement('img');
    img.className = 'aur-book-divider';
    img.src = resolveOrbAsset(`${BOOK_ASSET_BASE}ink-divider.webp`);
    img.alt = '';
    img.draggable = false;
    return img;
  }

  function openCodexPortraitLightbox(imgUrl, titleText) {
    if (!imgUrl) return;
    const prev = document.querySelector('.aur-codex-lightbox');
    if (prev) prev.remove();
    const ov = document.createElement('div');
    ov.className = 'aur-codex-lightbox';
    const img = document.createElement('img');
    img.src = imgUrl;
    img.alt = titleText || '角色立绘';
    const cap = document.createElement('div');
    cap.className = 'aur-codex-lightbox-cap';
    cap.textContent = `${titleText || '角色立绘'} · 点击任意处关闭`;
    ov.append(img, cap);
    const close = () => {
      ov.remove();
      document.removeEventListener('keydown', onKey);
    };
    const onKey = (ev) => {
      if (ev.key === 'Escape') close();
    };
    ov.addEventListener('click', close);
    document.addEventListener('keydown', onKey);
    document.body.appendChild(ov);
  }

  function createPortraitFrame(charName, { sealed = false, showWaxSeal = false } = {}) {
    const frame = document.createElement('div');
    frame.className = 'aur-codex-portrait-frame';

    const slot = document.createElement('div');
    slot.className = 'aur-codex-portrait-slot';
    slot.dataset.sealed = String(Boolean(sealed));
    let renderedInfo = null;
    if (AvatarEngine) {
      if (typeof AvatarEngine.renderPortraitInto === 'function') {
        renderedInfo = AvatarEngine.renderPortraitInto(slot, charName, { statData: mapState.statData, size: 220 });
      } else {
        renderedInfo = AvatarEngine.renderAvatarInto(slot, charName, { statData: mapState.statData, size: 220 });
      }
    }
    const backUrl = (!sealed && AvatarEngine && typeof AvatarEngine.resolveBackPortrait === 'function')
      ? AvatarEngine.resolveBackPortrait(charName)
      : '';
    const isFlippable = Boolean(!sealed && renderedInfo && renderedInfo.url && backUrl);

    if (isFlippable) {
      frame.dataset.flippable = 'true';
      frame.dataset.flipped = 'false';
      frame.tabIndex = 0;
      frame.setAttribute('role', 'button');
      frame.setAttribute('aria-pressed', 'false');
      frame.title = `点击翻转查看 ${charName} 背面立绘`;

      const stage = document.createElement('div');
      stage.className = 'aur-codex-flip-stage';
      const frontFace = document.createElement('div');
      frontFace.className = 'aur-codex-flip-face is-front';
      frontFace.appendChild(slot);
      const backFace = document.createElement('div');
      backFace.className = 'aur-codex-flip-face is-back';
      const backImg = document.createElement('img');
      backImg.src = backUrl;
      backImg.alt = `${charName}背面立绘`;
      backImg.loading = 'lazy';
      backFace.appendChild(backImg);
      stage.appendChild(frontFace);
      stage.appendChild(backFace);
      frame.appendChild(stage);

      const zoomBtn = document.createElement('button');
      zoomBtn.type = 'button';
      zoomBtn.className = 'aur-codex-portrait-zoom-btn';
      zoomBtn.title = `放大查看 ${charName} 立绘`;
      zoomBtn.setAttribute('aria-label', `放大查看 ${charName} 立绘`);
      zoomBtn.innerHTML = `<svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="square">
        <circle cx="7" cy="7" r="4.2"/>
        <line x1="10.2" y1="10.2" x2="14" y2="14"/>
        <line x1="5.3" y1="7" x2="8.7" y2="7"/>
        <line x1="7" y1="5.3" x2="7" y2="8.7"/>
      </svg>`;
      zoomBtn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        const url = frame.dataset.flipped === 'true' ? backUrl : renderedInfo.url;
        openCodexPortraitLightbox(url, charName);
      });
      frame.appendChild(zoomBtn);

      const ftag = document.createElement('span');
      ftag.className = 'aur-codex-portrait-flip-tag';
      ftag.textContent = '↺ 翻面';
      frame.appendChild(ftag);

      const toggleFlip = () => {
        const next = frame.dataset.flipped !== 'true';
        frame.dataset.flipped = String(next);
        frame.setAttribute('aria-pressed', String(next));
        ftag.textContent = next ? '↺ 正面' : '↺ 翻面';
      };
      frame.addEventListener('click', toggleFlip);
      frame.addEventListener('keydown', (ev) => {
        if (ev.key === 'Enter' || ev.key === ' ') {
          ev.preventDefault();
          toggleFlip();
        }
      });
    } else {
      frame.appendChild(slot);
      if (!sealed && renderedInfo && renderedInfo.url) {
        frame.dataset.zoomable = 'true';
        frame.title = `点击放大查看 ${charName} 立绘`;
        const ztag = document.createElement('span');
        ztag.className = 'aur-codex-portrait-zoom-tag';
        ztag.textContent = '放大立绘';
        frame.appendChild(ztag);
        frame.addEventListener('click', () => openCodexPortraitLightbox(renderedInfo.url, charName));
      }
    }

    if (showWaxSeal) {
      const wax = document.createElement('img');
      wax.className = 'aur-codex-portrait-seal';
      wax.src = resolveOrbAsset(`${BOOK_ASSET_BASE}wax-seal.webp`);
      wax.alt = '火漆封印';
      wax.draggable = false;
      frame.appendChild(wax);
    }
    return frame;
  }

  function prependMobileBackBtn() {
    const back = document.createElement('button');
    back.type = 'button';
    back.className = 'aur-codex-mobile-back';
    back.textContent = '← 返回目录页';
    back.addEventListener('click', () => {
      codexDialog.dataset.mobilePage = 'index';
    });
    codexDetail.appendChild(back);
  }

  function loadCodexRevealPref() {
    try {
      return localStorage.getItem(CODEX_REVEAL_KEY) === 'true';
    } catch (_e) {
      return false;
    }
  }

  function saveCodexRevealPref(val) {
    try {
      localStorage.setItem(CODEX_REVEAL_KEY, String(Boolean(val)));
    } catch (_e) {}
  }

  const codexState = {
    open: false,
    volume: 'characters', // 'characters' | 'bestiary'
    charFilter: 'all',    // 'all' | 'elite' | 'canon' | 'traveler'
    bestiaryFilter: 'all', // 'all' | 'native' | 'rift'
    revealAll: loadCodexRevealPref(),
    selectedCharKey: 'CHAR-10',
    selectedBestiaryId: 'aurora-whale',
  };

  function jumpToMapLocation(type, id, openLiveTab = false) {
    closeCodex({ returnFocus: false });
    openWorldMap();
    setTimeout(() => {
      if (openLiveTab) setActiveTab('live');
      else setActiveTab('lore');
      selectTarget(type, id, { fly: true, zoom: type === 'loc' ? 2.35 : 2.05, openDrawer: true });
    }, isReducedMotion() ? 20 : 240);
  }

  function getCharacterRecords() {
    const stat = mapState.statData;
    const canonList = CodexData.CANON_CHARACTERS.map((c) => {
      const runtime = CodexData.findRuntimeCharEntry(c, stat);
      const met = Boolean(runtime);
      const revealed = met || codexState.revealAll;
      return {
        key: c.id,
        kind: 'canon',
        canon: c,
        runtime,
        met,
        revealed,
      };
    });

    const travelers = CodexData.collectTravelerCharacters(stat).map((t) => ({
      key: `TRV:${t.name}`,
      kind: 'traveler',
      name: t.name,
      entry: t.entry,
      met: true,
      revealed: true,
    }));

    return { canonList, travelers };
  }

  function renderCodex() {
    const { canonList, travelers } = getCharacterRecords();
    const metCount = canonList.filter((x) => x.met).length;
    codexHeading.textContent = codexState.volume === 'characters' ? '奥瑞利安异闻录 · 人物录' : '奥瑞利安异闻录 · 魔物志';
    codexProgress.textContent = `原典人物 ${metCount}/${canonList.length} · 旅途 ${travelers.length} · 奇异魔物 ${CodexData.BESTIARY.length}`;
    bookLeftNum.textContent = codexState.volume === 'characters' ? '— 卷一 · Ⅰ —' : '— 卷二 · Ⅰ —';
    codexRevealBtn.setAttribute('aria-pressed', String(codexState.revealAll));
    codexVolChars.setAttribute('aria-selected', String(codexState.volume === 'characters'));
    codexVolBestiary.setAttribute('aria-selected', String(codexState.volume === 'bestiary'));

    codexFilters.textContent = '';
    codexList.textContent = '';
    codexDetail.textContent = '';

    if (codexState.volume === 'characters') {
      const eliteCount = canonList.filter((x) => x.canon.category === 'elite').length;
      const otherCanonCount = canonList.length - eliteCount;
      const filters = [
        { id: 'all', label: `全部 (${canonList.length + travelers.length})` },
        { id: 'elite', label: `位高权重 (${eliteCount})` },
        { id: 'canon', label: `原典 (${otherCanonCount})` },
        { id: 'traveler', label: `旅途结识 (${travelers.length})` },
      ];
      for (const f of filters) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'aur-codex-filter-btn';
        b.setAttribute('aria-pressed', String(codexState.charFilter === f.id));
        b.textContent = f.label;
        b.addEventListener('click', () => {
          codexState.charFilter = f.id;
          renderCodex();
        });
        codexFilters.appendChild(b);
      }

      let items = [...canonList, ...travelers];
      if (codexState.charFilter === 'elite') {
        items = canonList.filter((x) => x.canon.category === 'elite');
      } else if (codexState.charFilter === 'canon') {
        items = canonList.filter((x) => x.canon.category !== 'elite');
      } else if (codexState.charFilter === 'traveler') {
        items = travelers;
      }

      if (!items.length) {
        const empty = document.createElement('div');
        empty.className = 'aur-book-callout';
        empty.textContent = '当前旅途尚未结识原典名录之外的新人物。';
        codexList.appendChild(empty);
        const detailEmpty = document.createElement('div');
        detailEmpty.className = 'aur-book-callout';
        detailEmpty.textContent = '在冒险中结识新角色后，会自动收录到这里。';
        codexDetail.appendChild(detailEmpty);
        return;
      }

      if (!items.some((x) => x.key === codexState.selectedCharKey)) {
        codexState.selectedCharKey = items[0].key;
      }

      for (const rec of items) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'aur-codex-item';
        btn.dataset.codexKey = rec.key;
        btn.setAttribute('aria-current', String(rec.key === codexState.selectedCharKey));

        const thumb = document.createElement('span');
        thumb.className = 'aur-codex-thumb';

        if (rec.kind === 'traveler') {
          if (AvatarEngine) {
            AvatarEngine.renderAvatarInto(thumb, rec.name, { state: mapState.statData, size: 42 });
          }
          const main = document.createElement('span');
          main.className = 'aur-codex-item-main';
          const row = document.createElement('span');
          row.className = 'aur-codex-item-row';
          const nm = document.createElement('span');
          nm.className = 'aur-codex-item-name';
          nm.textContent = rec.name;
          const badge = document.createElement('span');
          badge.className = 'aur-ink-stamp';
          badge.dataset.tone = 'good';
          badge.textContent = rec.entry.关系定位 || '旅途结识';
          row.append(nm, badge);
          const sub = document.createElement('span');
          sub.className = 'aur-codex-item-sub';
          sub.textContent = rec.entry.身份势力 || rec.entry.所在地点 || '旅途偶遇';
          main.append(row, sub);
          btn.append(thumb, main);
        } else {
          const c = rec.canon;
          const isSecretSealed = !rec.revealed && c.sealLevel === 'secret';
          const isLightSealed = !rec.revealed && c.sealLevel === 'light';
          const isPublicSealed = !rec.revealed && c.sealLevel === 'public-elite';
          thumb.dataset.sealed = String(!rec.revealed);

          if (AvatarEngine) {
            AvatarEngine.renderAvatarInto(thumb, c.name, { state: mapState.statData, size: 42 });
          }
          if (isSecretSealed) {
            const wax = document.createElement('img');
            wax.className = 'aur-codex-seal-img';
            wax.src = resolveOrbAsset(`${BOOK_ASSET_BASE}wax-seal.webp`);
            wax.alt = '';
            thumb.appendChild(wax);
          } else if (isLightSealed) {
            const seal = document.createElement('span');
            seal.className = 'aur-codex-seal-mark';
            seal.textContent = '？';
            thumb.appendChild(seal);
          }

          const main = document.createElement('span');
          main.className = 'aur-codex-item-main';
          const row = document.createElement('span');
          row.className = 'aur-codex-item-row';
          const nm = document.createElement('span');
          nm.className = 'aur-codex-item-name';
          nm.textContent = isSecretSealed ? '？？？' : (isLightSealed ? `传闻人物 · ${c.homeLabel.split('/')[0].trim()}` : c.name);

          const badge = document.createElement('span');
          badge.className = 'aur-ink-stamp';
          if (rec.met) {
            badge.dataset.tone = 'good';
            badge.textContent = (rec.runtime.entry && rec.runtime.entry.关系定位) || '已结识';
          } else if (codexState.revealAll) {
            badge.dataset.tone = 'warn';
            badge.textContent = '已破封';
          } else if (isPublicSealed) {
            badge.textContent = '公开名录';
          } else if (isSecretSealed) {
            badge.dataset.tone = 'bad';
            badge.textContent = '火漆绝密';
          } else {
            badge.textContent = '未遇风声';
          }
          row.append(nm, badge);

          const sub = document.createElement('span');
          sub.className = 'aur-codex-item-sub';
          const reg = MapData.regionById.get(c.regionId);
          sub.textContent = isSecretSealed
            ? '星月火漆封印 · 暂不可查'
            : (isLightSealed ? `${reg ? reg.name : ''} · 待结识解锁档案` : c.title);

          main.append(row, sub);
          btn.append(thumb, main);
        }

        btn.addEventListener('click', () => {
          codexState.selectedCharKey = rec.key;
          if (isCompactViewport()) codexDialog.dataset.mobilePage = 'detail';
          renderCodex();
        });
        codexList.appendChild(btn);
      }

      const active = items.find((x) => x.key === codexState.selectedCharKey) || items[0];
      renderCharacterDetail(active);
    } else {
      // 卷二：奇异魔物志
      const nativeCnt = CodexData.BESTIARY.filter((m) => m.regionId !== 'WB-14').length;
      const riftCnt = CodexData.BESTIARY.length - nativeCnt;
      const bFilters = [
        { id: 'all', label: `全部奇异魔物 (${CodexData.BESTIARY.length})` },
        { id: 'native', label: `地脉奇兽 (${nativeCnt})` },
        { id: 'rift', label: `裂谷畸变 (${riftCnt})` },
      ];
      for (const f of bFilters) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'aur-codex-filter-btn';
        b.setAttribute('aria-pressed', String(codexState.bestiaryFilter === f.id));
        b.textContent = f.label;
        b.addEventListener('click', () => {
          codexState.bestiaryFilter = f.id;
          renderCodex();
        });
        codexFilters.appendChild(b);
      }

      let mobs = CodexData.BESTIARY;
      if (codexState.bestiaryFilter === 'native') mobs = mobs.filter((m) => m.regionId !== 'WB-14');
      else if (codexState.bestiaryFilter === 'rift') mobs = mobs.filter((m) => m.regionId === 'WB-14');

      if (!mobs.some((m) => m.id === codexState.selectedBestiaryId)) {
        codexState.selectedBestiaryId = mobs[0].id;
      }

      for (const mob of mobs) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'aur-codex-item';
        btn.dataset.bestiaryId = mob.id;
        btn.setAttribute('aria-current', String(mob.id === codexState.selectedBestiaryId));

        const thumb = document.createElement('span');
        thumb.className = 'aur-codex-thumb';
        thumb.dataset.bestiary = 'true';
        const img = document.createElement('img');
        img.src = CodexData.getBestiaryImageUrl(mob.id);
        img.alt = mob.name;
        img.addEventListener('error', () => {
          const fb = CodexData.getBestiaryFallbackUrl(mob.id);
          if (img.src !== fb) img.src = fb;
        });
        thumb.appendChild(img);

        const main = document.createElement('span');
        main.className = 'aur-codex-item-main';
        const row = document.createElement('span');
        row.className = 'aur-codex-item-row';
        const nm = document.createElement('span');
        nm.className = 'aur-codex-item-name';
        nm.textContent = mob.name;
        const badge = document.createElement('span');
        badge.className = 'aur-ink-stamp';
        badge.dataset.tone = mob.regionId === 'WB-14' ? 'bad' : 'warn';
        badge.textContent = mob.tier;
        row.append(nm, badge);

        const sub = document.createElement('span');
        sub.className = 'aur-codex-item-sub';
        sub.textContent = mob.habitat;
        main.append(row, sub);
        btn.append(thumb, main);

        btn.addEventListener('click', () => {
          codexState.selectedBestiaryId = mob.id;
          if (isCompactViewport()) codexDialog.dataset.mobilePage = 'detail';
          renderCodex();
        });
        codexList.appendChild(btn);
      }

      const activeMob = mobs.find((m) => m.id === codexState.selectedBestiaryId) || mobs[0];
      renderBestiaryDetail(activeMob);
    }
  }

  function renderCharacterDetail(rec) {
    prependMobileBackBtn();
    if (rec.kind === 'traveler') {
      const e = rec.entry || {};
      const resolved = MapData.resolvePlace(e.所在地点, '');
      const hero = document.createElement('div');
      hero.className = 'aur-codex-hero';
      hero.appendChild(createPortraitFrame(rec.name));

      const info = document.createElement('div');
      info.className = 'aur-codex-hero-info';
      const tr = document.createElement('div');
      tr.className = 'aur-codex-hero-title-row';
      const h3 = document.createElement('h3');
      h3.className = 'aur-codex-hero-name';
      h3.textContent = rec.name;
      tr.appendChild(h3);

      if (resolved) {
        const jmp = document.createElement('button');
        jmp.type = 'button';
        jmp.className = 'aur-codex-action-btn';
        jmp.textContent = `地图定位 · ${resolved.name}`;
        jmp.addEventListener('click', () => jumpToMapLocation(resolved.type, resolved.id, true));
        tr.appendChild(jmp);
      }
      info.appendChild(tr);

      const sub = document.createElement('div');
      sub.className = 'aur-codex-hero-sub';
      sub.textContent = e.身份势力 || '旅途结识人物';
      info.appendChild(sub);

      const tags = document.createElement('div');
      tags.className = 'aur-codex-tags';
      for (const t of [e.关系定位, e.在场 ? `在场·${e.现场立场}` : `驻留·${e.所在地点 || '行踪不定'}`].filter(Boolean)) {
        const sp = document.createElement('span');
        sp.className = 'aur-ink-stamp';
        sp.dataset.tone = 'good';
        sp.textContent = t;
        tags.appendChild(sp);
      }
      info.appendChild(tags);
      hero.appendChild(info);
      codexDetail.appendChild(hero);

      appendRuntimeRelationSection(rec.name, e);
      return;
    }

    const c = rec.canon;
    const isSecretSealed = !rec.revealed && c.sealLevel === 'secret';
    const isLightSealed = !rec.revealed && c.sealLevel === 'light';
    const isPublicOnly = !rec.revealed && c.sealLevel === 'public-elite';
    const reg = MapData.regionById.get(c.regionId);

    // 1. 绝密火漆重封整页（CHAR-08 / CHAR-09）
    if (isSecretSealed) {
      const box = document.createElement('div');
      box.className = 'aur-codex-sealed-card';
      const wax = document.createElement('img');
      wax.className = 'aur-wax-seal-hero';
      wax.src = resolveOrbAsset(`${BOOK_ASSET_BASE}wax-seal.webp`);
      wax.alt = '星月火漆封印';
      const h3 = document.createElement('h3');
      h3.className = 'aur-codex-hero-name';
      h3.textContent = '？？？ · 星月火漆绝密封印';
      const p = document.createElement('p');
      p.className = 'aur-book-prose';
      p.style.maxWidth = '340px';
      p.textContent = c.rumor;
      const tip = document.createElement('div');
      tip.className = 'aur-book-note';
      tip.textContent = '需在正篇旅途中正式遭遇收录，或开启书顶「图鉴全开」解开封印。';
      box.append(wax, createBookDivider(), h3, p, tip);
      codexDetail.appendChild(box);
      return;
    }

    // 2. 常规轻封缄态（CHAR-01~07 未结识）
    if (isLightSealed) {
      const hero = document.createElement('div');
      hero.className = 'aur-codex-hero';
      hero.appendChild(createPortraitFrame(c.name, { sealed: true, showWaxSeal: true }));

      const info = document.createElement('div');
      info.className = 'aur-codex-hero-info';
      const tr = document.createElement('div');
      tr.className = 'aur-codex-hero-title-row';
      const h3 = document.createElement('h3');
      h3.className = 'aur-codex-hero-name';
      h3.textContent = `未遇之人 · ${reg ? reg.name : ''}`;
      const jmp = document.createElement('button');
      jmp.type = 'button';
      jmp.className = 'aur-codex-action-btn';
      jmp.textContent = `查看传闻大区`;
      jmp.addEventListener('click', () => jumpToMapLocation('region', c.regionId, false));
      tr.append(h3, jmp);
      const sub = document.createElement('div');
      sub.className = 'aur-codex-hero-sub';
      sub.textContent = `传闻出没：${c.homeLabel} · 尚未结识`;
      info.append(tr, sub);
      hero.appendChild(info);
      codexDetail.appendChild(hero);

      const sec = document.createElement('div');
      sec.className = 'aur-codex-section';
      const st = document.createElement('div');
      st.className = 'aur-codex-section-title';
      st.textContent = '酒馆风声手记';
      const pr = document.createElement('p');
      pr.className = 'aur-book-prose';
      pr.textContent = c.rumor;
      const hint = document.createElement('div');
      hint.className = 'aur-book-note';
      hint.textContent = '正式结识收录角色档案后自动解锁真名、肖像与完整履历；也可点击书顶「图鉴全开」提前查阅。';
      sec.append(st, pr, hint);
      codexDetail.appendChild(sec);
      return;
    }

    // 3. 已结识 / 公开名录 / 图鉴全开破封态
    const runtimeEntry = rec.runtime ? rec.runtime.entry : null;
    const runtimePlace = runtimeEntry ? MapData.resolvePlace(runtimeEntry.所在地点, '') : null;

    const hero = document.createElement('div');
    hero.className = 'aur-codex-hero';
    hero.appendChild(createPortraitFrame(c.name, { sealed: isPublicOnly, showWaxSeal: isPublicOnly }));

    const info = document.createElement('div');
    info.className = 'aur-codex-hero-info';
    const tr = document.createElement('div');
    tr.className = 'aur-codex-hero-title-row';
    const h3 = document.createElement('h3');
    h3.className = 'aur-codex-hero-name';
    h3.textContent = c.name;
    tr.appendChild(h3);

    if (c.id !== 'CHAR-09') {
      const targetType = runtimePlace ? runtimePlace.type : 'loc';
      const targetId = runtimePlace ? runtimePlace.id : c.locId;
      const targetName = runtimePlace ? runtimePlace.name : c.homeLabel.split('/')[0].trim();
      const jmp = document.createElement('button');
      jmp.type = 'button';
      jmp.className = 'aur-codex-action-btn';
      jmp.textContent = `地图定位 · ${targetName}`;
      jmp.addEventListener('click', () => jumpToMapLocation(targetType, targetId, Boolean(runtimePlace)));
      tr.appendChild(jmp);
    }
    info.appendChild(tr);

    const sub = document.createElement('div');
    sub.className = 'aur-codex-hero-sub';
    sub.textContent = `${c.title} ｜ ${c.faction}`;
    info.appendChild(sub);

    const tags = document.createElement('div');
    tags.className = 'aur-codex-tags';
    for (const t of c.tags) {
      const sp = document.createElement('span');
      sp.className = 'aur-ink-stamp';
      sp.textContent = t;
      tags.appendChild(sp);
    }
    info.appendChild(tags);

    const heroMeta = document.createElement('div');
    heroMeta.className = 'aur-codex-hero-meta';
    for (const [k, v] of [
      ['种族', c.race],
      ['等级限界', c.tier],
      ['主修分支', c.branch],
      ['常驻地标', c.homeLabel],
    ]) {
      const row = document.createElement('div');
      row.className = 'aur-codex-hero-meta-row';
      const ke = document.createElement('span'); ke.className = 'aur-codex-hero-meta-k'; ke.textContent = k;
      const ve = document.createElement('span'); ve.className = 'aur-codex-hero-meta-v'; ve.textContent = v;
      row.append(ke, ve);
      heroMeta.appendChild(row);
    }
    info.appendChild(heroMeta);

    hero.appendChild(info);
    codexDetail.appendChild(hero);

    if (runtimeEntry) {
      appendRuntimeRelationSection(c.name, runtimeEntry);
    } else if (isPublicOnly) {
      const note = document.createElement('div');
      note.className = 'aur-book-callout';
      note.textContent = '此人为大陆公开名录中的位高权重者，尚未正式结识；结识后将解锁肖像、好感度与近期暗线。';
      codexDetail.appendChild(note);
    }

    const baseSec = document.createElement('div');
    baseSec.className = 'aur-codex-section';
    const bTitle = document.createElement('div');
    bTitle.className = 'aur-codex-section-title';
    bTitle.textContent = '原典手记';
    const prose = document.createElement('p');
    prose.className = 'aur-book-prose';
    prose.textContent = isPublicOnly ? c.rumor : c.summary;
    baseSec.append(bTitle, prose);
    codexDetail.appendChild(baseSec);

    if (!isPublicOnly && c.quote) {
      const q = document.createElement('blockquote');
      q.className = 'aur-codex-quote';
      q.textContent = c.quote;
      codexDetail.appendChild(q);
    }
  }

  function appendRuntimeRelationSection(name, entry) {
    const sec = document.createElement('div');
    sec.className = 'aur-codex-section';
    const st = document.createElement('div');
    st.className = 'aur-codex-section-title';
    st.textContent = '当前旅途结识';
    sec.appendChild(st);

    const grid = document.createElement('div');
    grid.className = 'aur-codex-grid';
    const favor = clamp(Number(entry.好感度) || 0, 0, 100);
    for (const [k, v] of [
      ['关系定位', entry.关系定位 || '初次相识'],
      ['现场立场', entry.在场 ? `在场 · ${entry.现场立场}` : '离场'],
      ['当前所在', entry.所在地点 || '未知'],
      ['好感度', `${favor} / 100`],
    ]) {
      const kv = document.createElement('div');
      kv.className = 'aur-codex-kv';
      const ke = document.createElement('span'); ke.className = 'aur-codex-k'; ke.textContent = k;
      const ve = document.createElement('span'); ve.className = 'aur-codex-v'; ve.textContent = v;
      kv.append(ke, ve);
      grid.appendChild(kv);
    }
    sec.appendChild(grid);

    const bar = document.createElement('div');
    bar.className = 'aur-codex-favor-bar';
    const fill = document.createElement('div');
    fill.className = 'aur-codex-favor-fill';
    fill.style.width = `${favor}%`;
    bar.appendChild(fill);
    sec.appendChild(bar);

    if (entry.当前状态) {
      const p = document.createElement('div');
      p.className = 'aur-book-prose';
      p.textContent = `当前动态：${entry.当前状态}`;
      sec.appendChild(p);
    }
    if (entry.近况暗线) {
      const n = document.createElement('div');
      n.className = 'aur-book-note';
      n.textContent = `近况暗线：${entry.近况暗线}`;
      sec.appendChild(n);
    }
    codexDetail.appendChild(sec);
  }

  function renderBestiaryDetail(mob) {
    prependMobileBackBtn();
    const head = document.createElement('div');
    head.className = 'aur-codex-hero-title-row';
    const left = document.createElement('div');
    const h3 = document.createElement('h3');
    h3.className = 'aur-codex-hero-name';
    h3.textContent = mob.name;
    const sub = document.createElement('div');
    sub.className = 'aur-codex-hero-sub';
    sub.textContent = mob.latinTag;
    left.append(h3, sub);

    const jmp = document.createElement('button');
    jmp.type = 'button';
    jmp.className = 'aur-codex-action-btn';
    jmp.textContent = `定位栖息地 · ${mob.habitat.split('·').pop().trim()}`;
    jmp.addEventListener('click', () => jumpToMapLocation('loc', mob.locId, false));
    head.append(left, jmp);
    codexDetail.append(head, createBookDivider());

    const plateBox = document.createElement('div');
    plateBox.className = 'aur-bestiary-plate-box';
    const img = document.createElement('img');
    img.className = 'aur-bestiary-plate-img';
    img.src = CodexData.getBestiaryImageUrl(mob.id);
    img.alt = `${mob.name} 博物手绘立绘`;
    const fbDiv = document.createElement('div');
    fbDiv.className = 'aur-bestiary-plate-fallback';
    fbDiv.dataset.show = 'false';
    fbDiv.textContent = `${mob.name} 立绘暂未加载，请检查外部图床或 assets/ui/bestiary/${mob.id}.webp`;

    let triedLocal = false;
    img.addEventListener('error', () => {
      const localUrl = CodexData.getBestiaryFallbackUrl(mob.id);
      if (!triedLocal && img.src !== localUrl) {
        triedLocal = true;
        img.src = localUrl;
      } else {
        fbDiv.dataset.show = 'true';
      }
    });
    img.addEventListener('load', () => {
      fbDiv.dataset.show = 'false';
    });
    plateBox.append(img, fbDiv);
    codexDetail.appendChild(plateBox);

    const metaSec = document.createElement('div');
    metaSec.className = 'aur-codex-section';
    const grid = document.createElement('div');
    grid.className = 'aur-codex-grid';
    for (const [k, v] of [
      ['归类', mob.kind],
      ['危险等级', mob.tier],
      ['地脉属性', mob.element],
      ['主要栖息', mob.habitat],
      ['性情倾向', mob.temperament],
    ]) {
      const kv = document.createElement('div');
      kv.className = 'aur-codex-kv';
      const ke = document.createElement('span'); ke.className = 'aur-codex-k'; ke.textContent = k;
      const ve = document.createElement('span'); ve.className = 'aur-codex-v'; ve.textContent = v;
      kv.append(ke, ve);
      grid.appendChild(kv);
    }
    metaSec.appendChild(grid);
    codexDetail.appendChild(metaSec);

    for (const [title, body] of [
      ['形态与地脉生态', mob.summary],
      ['出没习性与异象', mob.behavior],
      ['遭遇应对贴士', mob.counterplay],
      ['魔材产出与驯养', `常见产出：${mob.drops.join('、')}。${mob.taming}`],
    ]) {
      const sec = document.createElement('div');
      sec.className = 'aur-codex-section';
      const st = document.createElement('div');
      st.className = 'aur-codex-section-title';
      st.textContent = title;
      const p = document.createElement('p');
      p.className = 'aur-book-prose';
      p.textContent = body;
      sec.append(st, p);
      codexDetail.appendChild(sec);
    }
  }

  function openCodex(initialVol) {
    if (initialVol === 'characters' || initialVol === 'bestiary') {
      codexState.volume = initialVol;
    }
    codexState.open = true;
    codexDialog.dataset.mobilePage = 'index';
    codexOverlay.hidden = false;
    renderCodex();
    requestAnimationFrame(() => {
      codexOverlay.dataset.open = 'true';
      codexCloseBtn.focus();
    });
  }

  function closeCodex({ returnFocus = false } = {}) {
    if (!codexState.open) return;
    codexState.open = false;
    codexOverlay.dataset.open = 'false';
    const delay = isReducedMotion() ? 10 : 200;
    setTimeout(() => {
      if (!codexState.open) codexOverlay.hidden = true;
    }, delay);
    if (returnFocus) {
      orbBtn.focus();
    }
  }

  codexVolChars.addEventListener('click', () => {
    codexState.volume = 'characters';
    codexDialog.dataset.mobilePage = 'index';
    renderCodex();
  });
  codexVolBestiary.addEventListener('click', () => {
    codexState.volume = 'bestiary';
    codexDialog.dataset.mobilePage = 'index';
    renderCodex();
  });
  codexRevealBtn.addEventListener('click', () => {
    codexState.revealAll = !codexState.revealAll;
    saveCodexRevealPref(codexState.revealAll);
    renderCodex();
    if (typeof syncBgmWithContext === 'function') {
      syncBgmWithContext({ triggerCrossfade: false });
      renderBgmPanel();
    }
  });
  codexCloseBtn.addEventListener('click', () => closeCodex({ returnFocus: true }));
  codexOverlay.addEventListener('click', (ev) => {
    if (ev.target === codexOverlay) closeCodex({ returnFocus: true });
  });

  /* =========================================================================
     6.7 魔导留声匣 BGM 引擎（宿主不断播 + 双轨交叉淡入淡出 + 一键关闭）
     ========================================================================= */
  const BgmData = window.AurelianBgmData;
  const BGM_PREFS_KEY = 'aurelian_bgm_prefs_v1';
  const CROSSFADE_MS = 1400;

  const bgmDock = document.getElementById('aurBgmDock');
  const bgmScenePill = document.getElementById('aurBgmScenePill');
  const bgmSceneText = document.getElementById('aurBgmSceneText');
  const bgmFollowBtn = document.getElementById('aurBgmFollowBtn');
  const bgmCloseBtn = document.getElementById('aurBgmCloseBtn');
  const bgmTitleEl = document.getElementById('aurBgmTitle');
  const bgmSubEl = document.getElementById('aurBgmSub');
  const bgmStatusBadge = document.getElementById('aurBgmStatusBadge');
  const bgmTimeCur = document.getElementById('aurBgmTimeCur');
  const bgmTimeDur = document.getElementById('aurBgmTimeDur');
  const bgmSeek = document.getElementById('aurBgmSeek');
  const bgmPrevBtn = document.getElementById('aurBgmPrevBtn');
  const bgmPlayBtn = document.getElementById('aurBgmPlayBtn');
  const bgmNextBtn = document.getElementById('aurBgmNextBtn');
  const bgmMuteBtn = document.getElementById('aurBgmMuteBtn');
  const bgmVolRange = document.getElementById('aurBgmVolRange');
  const bgmVolPct = document.getElementById('aurBgmVolPct');
  const bgmPowerBtn = document.getElementById('aurBgmPowerBtn');
  const bgmCrossfadeBtn = document.getElementById('aurBgmCrossfadeBtn');
  const bgmPlaylistPane = document.getElementById('aurBgmPlaylistPane');

  function loadBgmPrefs() {
    const defaults = {
      enabled: true,
      volume: 0.68,
      muted: false,
      crossfade: true,
    };
    try {
      const raw = localStorage.getItem(BGM_PREFS_KEY);
      if (!raw) return defaults;
      const parsed = JSON.parse(raw);
      return {
        enabled: parsed.enabled !== false,
        volume: typeof parsed.volume === 'number' ? Math.max(0, Math.min(1, parsed.volume)) : defaults.volume,
        muted: Boolean(parsed.muted),
        crossfade: parsed.crossfade !== false,
      };
    } catch (_e) {
      return defaults;
    }
  }

  const bgmPrefs = loadBgmPrefs();
  function saveBgmPrefs() {
    try {
      localStorage.setItem(BGM_PREFS_KEY, JSON.stringify(bgmPrefs));
    } catch (_e) {}
  }

  const bgmState = {
    open: false,
    wantPlay: bgmPrefs.enabled, // 跟随用户持久化总开关（开启时自动跟随剧情播放，关闭时彻底停播）
    isPlaying: false,
    isLoading: false,
    isCrossfading: false,
    autoplayBlocked: false,
    loadErrorMsg: '',
    manualLockId: '',
    battleOverride: null, // null | 'normal' | 'boss' | false
    openingOverride: (window.__aurelianOpeningBgmPhase === 'dream' || window.__aurelianOpeningBgmPhase === 'creation')
      ? window.__aurelianOpeningBgmPhase
      : null,
    route: null,
    activeKey: '',
    activeMode: 'silent', // 'audio' | 'silent'
  };

  // --- 双轨 HTML5 Audio 交叉淡入淡出引擎（不设 crossOrigin，规避无 CORS 头直链被拒） ---
  const decks = [new Audio(), new Audio()];
  for (const d of decks) {
    d.loop = true;
    d.preload = 'auto';
    d.volume = 0;
  }
  let activeDeckIdx = 0;
  let fadeTimer = null;
  let progressTimer = null;
  let unlockListenerAttached = false;
  let playRequestSeq = 0;
  let stallWatchdogTimer = null;

  function clearStallWatchdog() {
    if (stallWatchdogTimer) {
      clearTimeout(stallWatchdogTimer);
      stallWatchdogTimer = null;
    }
  }

  function resolveAudioCandidates(rawUrl) {
    try {
      if (typeof window.__aurelianResolveOrbAssetCandidates === 'function') {
        const list = window.__aurelianResolveOrbAssetCandidates(rawUrl);
        if (Array.isArray(list) && list.length) return list.filter(Boolean);
      }
    } catch (_e) {}
    const single = resolveOrbAsset(rawUrl);
    return single ? [single] : [];
  }

  function effectiveGain() {
    return (!bgmPrefs.enabled || bgmPrefs.muted) ? 0 : Math.max(0, Math.min(1, bgmPrefs.volume));
  }

  function clearFadeTimer() {
    if (fadeTimer) {
      clearInterval(fadeTimer);
      fadeTimer = null;
    }
    bgmState.isCrossfading = false;
  }

  function stopAllAudioDecks(immediate = false) {
    clearFadeTimer();
    const fadeMs = immediate || !bgmPrefs.crossfade ? 0 : 420;
    if (fadeMs === 0) {
      for (const d of decks) {
        try { d.pause(); } catch (_e) {}
        d.volume = 0;
      }
      return;
    }
    const startVols = decks.map((d) => d.volume);
    const tStart = performance.now();
    fadeTimer = setInterval(() => {
      const p = Math.min(1, (performance.now() - tStart) / fadeMs);
      decks.forEach((d, idx) => {
        d.volume = Math.max(0, startVols[idx] * (1 - p));
      });
      if (p >= 1) {
        clearFadeTimer();
        for (const d of decks) {
          try { d.pause(); } catch (_e) {}
          d.volume = 0;
        }
      }
    }, 30);
  }

  function syncAudioVolumeNow() {
    const vol = effectiveGain();
    if (!bgmState.isCrossfading && bgmState.activeMode === 'audio' && bgmState.isPlaying) {
      decks[activeDeckIdx].volume = vol;
    }
  }

  function attachAutoplayUnlockOnce() {
    if (unlockListenerAttached) return;
    unlockListenerAttached = true;
    const unlock = () => {
      unlockListenerAttached = false;
      window.removeEventListener('pointerdown', unlock, true);
      window.removeEventListener('keydown', unlock, true);
      if (bgmPrefs.enabled && bgmState.wantPlay && bgmState.autoplayBlocked) {
        bgmState.autoplayBlocked = false;
        applyBgmPlayback({ forceRestart: true, useCrossfade: false });
      }
    };
    window.addEventListener('pointerdown', unlock, true);
    window.addEventListener('keydown', unlock, true);
  }

  function updateOrbBgmSync() {
    const activePlaying = Boolean(bgmPrefs.enabled && bgmState.isPlaying && bgmState.activeMode === 'audio');
    state.bgmPlaying = activePlaying;
    bgmDock.dataset.playing = String(activePlaying);
    bgmDock.dataset.disabled = String(!bgmPrefs.enabled);
    syncLayout();
  }

  function setBgmEnabled(nextEnabled, { silentToast = false } = {}) {
    const on = Boolean(nextEnabled);
    bgmPrefs.enabled = on;
    saveBgmPrefs();
    if (!on) {
      bgmState.wantPlay = false;
      bgmState.autoplayBlocked = false;
      bgmState.loadErrorMsg = '';
      applyBgmPlayback({ forceRestart: false, useCrossfade: false });
      if (bgmState.open) renderBgmPanel();
      if (!silentToast) {
        showToast('已关闭 BGM', '背景音乐已彻底停止，刷新或切换场景后仍保持关闭。');
      }
    } else {
      bgmState.wantPlay = true;
      bgmState.loadErrorMsg = '';
      syncBgmWithContext({ triggerCrossfade: false });
      if (bgmState.open) renderBgmPanel();
      if (!silentToast) {
        showToast('已开启 BGM', '将随当前大区、昼夜时段与战斗状态自动切歌。');
      }
    }
  }

  function applyBgmPlayback({ forceRestart = false, useCrossfade = true } = {}) {
    const route = bgmState.route;
    if (!route) return;

    if (!bgmPrefs.enabled || !bgmState.wantPlay) {
      playRequestSeq += 1;
      clearStallWatchdog();
      bgmState.isLoading = false;
      bgmState.isPlaying = false;
      bgmState.autoplayBlocked = false;
      stopAllAudioDecks(!bgmPrefs.enabled);
      updateOrbBgmSync();
      renderBgmHeaderAndTransport();
      return;
    }

    const desiredMode = route.playbackSource; // 'audio' | 'silent'
    const desiredKey = desiredMode === 'audio'
      ? `url:${route.activeUrl}`
      : `silent:${route.targetTrack.id}`;

    if (!forceRestart && (bgmState.isPlaying || bgmState.isLoading) && bgmState.activeKey === desiredKey && bgmState.activeMode === desiredMode) {
      syncAudioVolumeNow();
      updateOrbBgmSync();
      renderBgmHeaderAndTransport();
      return;
    }

    const reqSeq = ++playRequestSeq;
    clearStallWatchdog();
    const doFade = Boolean(useCrossfade && bgmPrefs.crossfade && bgmState.isPlaying);
    bgmState.loadErrorMsg = '';

    // 情况 1：静默待命（未命中场景关键词或该槽无直链）
    if (desiredMode === 'silent') {
      stopAllAudioDecks(!doFade);
      bgmState.activeMode = 'silent';
      bgmState.activeKey = desiredKey;
      bgmState.isLoading = false;
      bgmState.isPlaying = false;
      bgmState.autoplayBlocked = false;
      updateOrbBgmSync();
      renderBgmHeaderAndTransport();
      return;
    }

    // 情况 2：真实外部音频直链双轨交叉淡入淡出（支持多 CDN 自动切换 + 卡顿看门狗恢复）
    clearFadeTimer();

    const candidates = resolveAudioCandidates(route.activeUrl);
    if (!candidates.length) {
      bgmState.isLoading = false;
      bgmState.isPlaying = false;
      bgmState.activeMode = 'silent';
      bgmState.loadErrorMsg = '当前场景暂无配乐';
      updateOrbBgmSync();
      renderBgmHeaderAndTransport();
      return;
    }

    const prevIdx = activeDeckIdx;
    const nextIdx = (activeDeckIdx + 1) % 2;
    const prevDeck = decks[prevIdx];
    const nextDeck = decks[nextIdx];

    bgmState.activeKey = desiredKey;
    bgmState.activeMode = 'audio';
    bgmState.isLoading = true;
    bgmState.isPlaying = false;
    activeDeckIdx = nextIdx;
    renderBgmHeaderAndTransport();

    const onStarted = () => {
      if (reqSeq !== playRequestSeq) {
        try { nextDeck.pause(); } catch (_e) {}
        return;
      }
      clearStallWatchdog();
      bgmState.isLoading = false;
      bgmState.isPlaying = true;
      bgmState.autoplayBlocked = false;
      bgmState.loadErrorMsg = '';
      if (doFade && !prevDeck.paused) {
        bgmState.isCrossfading = true;
        const startPrevVol = prevDeck.volume;
        const tStart = performance.now();
        fadeTimer = setInterval(() => {
          const p = Math.min(1, (performance.now() - tStart) / CROSSFADE_MS);
          const volNow = effectiveGain();
          // 等功率正余弦曲线，交叉中点无声压塌陷
          prevDeck.volume = Math.max(0, startPrevVol * Math.cos(p * Math.PI * 0.5));
          nextDeck.volume = Math.max(0, volNow * Math.sin(p * Math.PI * 0.5));
          if (p >= 1) {
            clearFadeTimer();
            try { prevDeck.pause(); } catch (_e) {}
            prevDeck.volume = 0;
            nextDeck.volume = effectiveGain();
            renderBgmHeaderAndTransport();
          }
        }, 30);
      } else {
        try { prevDeck.pause(); } catch (_e) {}
        prevDeck.volume = 0;
        nextDeck.volume = effectiveGain();
      }
      updateOrbBgmSync();
      renderBgmHeaderAndTransport();
    };

    const tryCandidate = (candIdx, resumeTime = 0) => {
      if (reqSeq !== playRequestSeq || !bgmState.wantPlay) return;
      clearStallWatchdog();

      if (candIdx >= candidates.length) {
        bgmState.isLoading = false;
        bgmState.isPlaying = false;
        bgmState.activeMode = 'silent';
        bgmState.loadErrorMsg = '配乐暂时无法播放';
        updateOrbBgmSync();
        renderBgmHeaderAndTransport();
        showToast('配乐加载失败', '多条音频线路均未能连接，已自动静音；可稍后点播放重试。');
        return;
      }

      const resolvedAudioUrl = candidates[candIdx];
      let advanced = false;
      const stepNextMirror = (keepTime) => {
        if (advanced || reqSeq !== playRequestSeq || !bgmState.wantPlay) return;
        advanced = true;
        clearStallWatchdog();
        tryCandidate(candIdx + 1, keepTime || 0);
      };

      const armStallWatchdog = (ms, snapshotTime) => {
        clearStallWatchdog();
        stallWatchdogTimer = setTimeout(() => {
          if (reqSeq !== playRequestSeq || !bgmState.wantPlay) return;
          if (bgmState.autoplayBlocked) return;
          const curT = Number(nextDeck.currentTime || 0);
          const stillStuck = (bgmState.isLoading && nextDeck.readyState < 3)
            || (!nextDeck.paused && !nextDeck.ended && nextDeck.readyState < 3 && Math.abs(curT - snapshotTime) < 0.05);
          if (stillStuck) {
            stepNextMirror(curT);
          }
        }, ms);
      };

      nextDeck.onerror = () => {
        if (reqSeq !== playRequestSeq) return;
        stepNextMirror(nextDeck.currentTime || resumeTime);
      };
      nextDeck.onstalled = () => {
        if (reqSeq !== playRequestSeq || !bgmState.wantPlay) return;
        armStallWatchdog(9000, Number(nextDeck.currentTime || 0));
      };
      nextDeck.onwaiting = () => {
        if (reqSeq !== playRequestSeq || !bgmState.wantPlay) return;
        armStallWatchdog(9000, Number(nextDeck.currentTime || 0));
      };
      nextDeck.onplaying = () => {
        if (reqSeq !== playRequestSeq) return;
        clearStallWatchdog();
        if (bgmState.isLoading) {
          bgmState.isLoading = false;
          bgmState.isPlaying = true;
          updateOrbBgmSync();
          renderBgmHeaderAndTransport();
        }
      };

      try {
        nextDeck.pause();
        if (nextDeck.dataset.aurSrc !== resolvedAudioUrl || candIdx > 0 || forceRestart) {
          nextDeck.src = resolvedAudioUrl;
          nextDeck.dataset.aurSrc = resolvedAudioUrl;
          nextDeck.load();
        }
        if (resumeTime > 0 && Number.isFinite(resumeTime)) {
          try { nextDeck.currentTime = resumeTime; } catch (_e) {}
        } else {
          try { nextDeck.currentTime = 0; } catch (_e) {}
        }
      } catch (_e) {}

      const targetVol = effectiveGain();
      nextDeck.volume = doFade ? 0 : targetVol;

      // 首包超时看门狗：10 秒内未能就绪起播则自动切换下一个 CDN 节点
      armStallWatchdog(10000, resumeTime);

      const playPromise = nextDeck.play();
      if (playPromise && typeof playPromise.then === 'function') {
        playPromise.then(onStarted).catch((err) => {
          if (reqSeq !== playRequestSeq) return;
          if (err && err.name === 'AbortError') return;
          clearStallWatchdog();
          if (err && (err.name === 'NotAllowedError' || /user didn't interact/i.test(String(err.message || '')))) {
            bgmState.isLoading = false;
            bgmState.autoplayBlocked = true;
            bgmState.isPlaying = false;
            attachAutoplayUnlockOnce();
            updateOrbBgmSync();
            renderBgmHeaderAndTransport();
          } else {
            stepNextMirror(resumeTime);
          }
        });
      } else {
        onStarted();
      }
    };

    tryCandidate(0, 0);
  }

  function syncBgmWithContext({ triggerCrossfade = true } = {}) {
    if (!BgmData) return;
    const prevTrackId = bgmState.route ? bgmState.route.activeTrack.id : '';
    const route = BgmData.resolveRoute(mapState.statData, {
      manualLockId: bgmState.manualLockId,
      openingOverride: bgmState.openingOverride,
      battleOverride: bgmState.battleOverride,
      revealAll: codexState.revealAll,
    });
    bgmState.route = route;

    if (bgmPrefs.enabled && bgmState.wantPlay) {
      const changed = prevTrackId && prevTrackId !== route.activeTrack.id;
      applyBgmPlayback({ forceRestart: false, useCrossfade: triggerCrossfade && changed });
    } else {
      updateOrbBgmSync();
    }
    if (bgmState.open) {
      renderBgmPanel();
    } else {
      renderBgmHeaderAndTransport();
    }
  }

  function formatSec(sec) {
    if (!Number.isFinite(sec) || sec < 0) return '--:--';
    const total = Math.floor(sec);
    const m = Math.floor(total / 60);
    const s = total % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  }

  function renderBgmHeaderAndTransport() {
    const route = bgmState.route;
    if (!route) return;
    const active = route.activeTrack;
    const hiddenMask = active.hiddenUntilVisited && !route.unlocked;

    bgmScenePill.dataset.kind = route.contextKind;
    bgmSceneText.textContent = bgmPrefs.enabled ? route.sceneLabel : 'BGM 已关闭';

    const isAutoFollow = !bgmState.manualLockId;
    bgmFollowBtn.setAttribute('aria-pressed', String(isAutoFollow));
    bgmFollowBtn.textContent = isAutoFollow ? '跟随剧情' : '恢复跟随';

    bgmTitleEl.textContent = hiddenMask ? '？？？ · 雾海封印乐章' : active.title;
    bgmSubEl.textContent = hiddenMask
      ? '尚未抵达该秘境（开启「图鉴全开」可提前解封）'
      : (route.fallbackReason ? `${active.subtitle}（${route.fallbackReason}）` : active.subtitle);

    if (!bgmPrefs.enabled) {
      bgmStatusBadge.dataset.state = 'off';
      bgmStatusBadge.textContent = 'BGM 已关闭 · 点此重新开启';
    } else if (bgmState.loadErrorMsg) {
      bgmStatusBadge.dataset.state = 'blocked';
      bgmStatusBadge.textContent = bgmState.loadErrorMsg;
    } else if (bgmState.autoplayBlocked) {
      bgmStatusBadge.dataset.state = 'blocked';
      bgmStatusBadge.textContent = '点击此处开启背景音乐';
    } else if (bgmState.isLoading) {
      bgmStatusBadge.dataset.state = 'audio';
      bgmStatusBadge.textContent = '正在缓冲音律…';
    } else if (bgmState.isCrossfading) {
      bgmStatusBadge.dataset.state = 'audio';
      bgmStatusBadge.textContent = '双轨淡入淡出切歌中…';
    } else if (bgmState.isPlaying && bgmState.activeMode === 'audio') {
      bgmStatusBadge.dataset.state = 'audio';
      bgmStatusBadge.textContent = '正在播放';
    } else if (route.playbackSource === 'audio') {
      bgmStatusBadge.dataset.state = 'audio';
      bgmStatusBadge.textContent = '已就绪 · 已暂停';
    } else if (route.contextKind === 'idle' || route.matchedKeyword === false) {
      bgmStatusBadge.dataset.state = 'silent';
      bgmStatusBadge.textContent = '未捕获场景关键词 · 自动暂停';
    } else {
      bgmStatusBadge.dataset.state = 'silent';
      bgmStatusBadge.textContent = '静默待命';
    }

    bgmPlayBtn.textContent = bgmPrefs.enabled && bgmState.wantPlay && (bgmState.isPlaying || bgmState.autoplayBlocked) ? '⏸' : '▶';
    bgmMuteBtn.textContent = bgmPrefs.muted || bgmPrefs.volume <= 0.001 ? '🔇' : (bgmPrefs.volume < 0.45 ? '🔉' : '🔊');
    const volInt = Math.round(bgmPrefs.volume * 100);
    bgmVolRange.value = String(volInt);
    bgmVolPct.textContent = bgmPrefs.muted ? '静音' : `${volInt}%`;

    bgmPowerBtn.dataset.power = bgmPrefs.enabled ? 'on' : 'off';
    bgmPowerBtn.setAttribute('aria-pressed', String(bgmPrefs.enabled));
    bgmPowerBtn.textContent = bgmPrefs.enabled ? '⏻ 一键关闭 BGM' : '⏻ 已关闭 · 点此开启';
    bgmPowerBtn.title = bgmPrefs.enabled
      ? '彻底关闭 BGM（跨场景与刷新后保持关闭）'
      : '重新开启 BGM 并恢复自动切歌';

    bgmCrossfadeBtn.setAttribute('aria-pressed', String(bgmPrefs.crossfade));
    bgmCrossfadeBtn.textContent = bgmPrefs.crossfade ? '淡入淡出：开' : '淡入淡出：关';
  }

  function getVisibleTracks() {
    if (!BgmData) return [];
    return BgmData.TRACKS.filter((t) => BgmData.isSecretUnlocked(t, mapState.statData, codexState.revealAll));
  }

  function renderBgmPlaylist() {
    if (!BgmData || !bgmState.route) return;
    const activeId = bgmState.route.activeTrack.id;
    const visible = getVisibleTracks();
    const frag = document.createDocumentFragment();

    for (const grp of BgmData.GROUPS) {
      const items = visible.filter((t) => t.group === grp.id);
      if (!items.length) continue;
      const h = document.createElement('div');
      h.className = 'aur-bgm-group-title';
      h.textContent = grp.label;
      frag.appendChild(h);

      for (const track of items) {
        const url = BgmData.lookupConfiguredUrl(track.id);
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'aur-bgm-track-item';
        btn.dataset.trackId = track.id;
        btn.dataset.active = String(track.id === activeId);

        const main = document.createElement('div');
        main.className = 'aur-bgm-track-main';
        const nm = document.createElement('div');
        nm.className = 'aur-bgm-track-name';
        nm.textContent = (track.id === activeId && bgmState.isPlaying ? '♪ ' : '') + track.title;
        const ds = document.createElement('div');
        ds.className = 'aur-bgm-track-desc';
        ds.textContent = track.subtitle;
        main.append(nm, ds);

        const right = document.createElement('div');
        right.className = 'aur-bgm-track-right';
        const tag = document.createElement('span');
        tag.className = 'aur-bgm-tag';
        tag.textContent = track.badge;
        const dot = document.createElement('span');
        dot.className = 'aur-bgm-src-dot';
        dot.dataset.src = url ? 'url' : 'empty';
        dot.title = url ? '曲目就绪' : '暂无音频';
        right.append(tag, dot);

        btn.append(main, right);
        btn.addEventListener('click', () => {
          bgmState.manualLockId = track.id;
          if (!bgmPrefs.enabled) {
            bgmPrefs.enabled = true;
            saveBgmPrefs();
          }
          bgmState.wantPlay = true;
          syncBgmWithContext({ triggerCrossfade: true });
        });
        frag.appendChild(btn);
      }
    }

    bgmPlaylistPane.innerHTML = '';
    bgmPlaylistPane.appendChild(frag);
  }

  function renderBgmPanel() {
    renderBgmHeaderAndTransport();
    renderBgmPlaylist();
  }

  function openBgmPanel() {
    bgmState.open = true;
    bgmDock.hidden = false;
    syncBgmWithContext({ triggerCrossfade: false });
    renderBgmPanel();
    requestAnimationFrame(() => {
      bgmDock.dataset.open = 'true';
      bgmPlayBtn.focus();
    });
  }

  function closeBgmPanel({ returnFocus = false } = {}) {
    if (!bgmState.open) return;
    bgmState.open = false;
    bgmDock.dataset.open = 'false';
    const delay = simHost.dataset.reducedMotion === 'true' ? 10 : 220;
    setTimeout(() => {
      if (!bgmState.open) bgmDock.hidden = true;
    }, delay);
    if (returnFocus) orbBtn.focus();
  }

  function toggleBgmPanel() {
    if (bgmState.open) closeBgmPanel({ returnFocus: true });
    else openBgmPanel();
  }

  function stepTrack(delta) {
    const list = getVisibleTracks();
    if (!list.length) return;
    const curId = bgmState.route ? bgmState.route.activeTrack.id : list[0].id;
    const idx = Math.max(0, list.findIndex((t) => t.id === curId));
    const next = list[(idx + delta + list.length) % list.length];
    bgmState.manualLockId = next.id;
    if (!bgmPrefs.enabled) {
      bgmPrefs.enabled = true;
      saveBgmPrefs();
    }
    bgmState.wantPlay = true;
    syncBgmWithContext({ triggerCrossfade: true });
  }

  // 事件绑定
  bgmCloseBtn.addEventListener('click', () => closeBgmPanel({ returnFocus: true }));
  bgmFollowBtn.addEventListener('click', () => {
    if (bgmState.manualLockId) {
      bgmState.manualLockId = '';
      syncBgmWithContext({ triggerCrossfade: true });
      showToast('已恢复自动跟随剧情', '将随当前大区、昼夜时段与战斗状态自动淡入淡出切歌。');
    } else if (bgmState.route) {
      bgmState.manualLockId = bgmState.route.activeTrack.id;
      syncBgmWithContext({ triggerCrossfade: false });
      showToast('已锁定当前曲目', '暂不随地区与昼夜切换，点「恢复跟随」可恢复自动换曲。');
    }
  });

  bgmPlayBtn.addEventListener('click', () => {
    if (!bgmPrefs.enabled) {
      setBgmEnabled(true);
      return;
    }
    if (bgmState.autoplayBlocked) {
      bgmState.autoplayBlocked = false;
      bgmState.wantPlay = true;
      applyBgmPlayback({ forceRestart: true, useCrossfade: false });
      return;
    }
    bgmState.wantPlay = !bgmState.wantPlay;
    if (bgmState.wantPlay && bgmState.route && bgmState.route.playbackSource === 'silent') {
      bgmState.wantPlay = false;
    }
    applyBgmPlayback({ forceRestart: false, useCrossfade: true });
    renderBgmPanel();
  });

  bgmStatusBadge.addEventListener('click', () => {
    if (!bgmPrefs.enabled) {
      setBgmEnabled(true);
    } else if (bgmState.autoplayBlocked || bgmState.loadErrorMsg) {
      bgmState.autoplayBlocked = false;
      bgmState.loadErrorMsg = '';
      bgmState.wantPlay = true;
      applyBgmPlayback({ forceRestart: true, useCrossfade: false });
    }
  });

  bgmPrevBtn.addEventListener('click', () => stepTrack(-1));
  bgmNextBtn.addEventListener('click', () => stepTrack(1));

  bgmMuteBtn.addEventListener('click', () => {
    bgmPrefs.muted = !bgmPrefs.muted;
    saveBgmPrefs();
    syncAudioVolumeNow();
    renderBgmHeaderAndTransport();
  });

  bgmVolRange.addEventListener('input', () => {
    bgmPrefs.volume = Math.max(0, Math.min(1, Number(bgmVolRange.value) / 100));
    if (bgmPrefs.volume > 0 && bgmPrefs.muted) bgmPrefs.muted = false;
    saveBgmPrefs();
    syncAudioVolumeNow();
    renderBgmHeaderAndTransport();
  });

  bgmSeek.addEventListener('input', () => {
    if (bgmState.activeMode !== 'audio') return;
    const deck = decks[activeDeckIdx];
    if (Number.isFinite(deck.duration) && deck.duration > 0) {
      deck.currentTime = (Number(bgmSeek.value) / 100) * deck.duration;
    }
  });

  bgmPowerBtn.addEventListener('click', () => {
    setBgmEnabled(!bgmPrefs.enabled);
  });

  bgmCrossfadeBtn.addEventListener('click', () => {
    bgmPrefs.crossfade = !bgmPrefs.crossfade;
    saveBgmPrefs();
    renderBgmHeaderAndTransport();
  });

  // 进度条定时刷新
  progressTimer = setInterval(() => {
    if (bgmState.activeMode === 'audio' && bgmState.isPlaying) {
      const d = decks[activeDeckIdx];
      const dur = Number.isFinite(d.duration) && d.duration > 0 ? d.duration : 0;
      bgmTimeCur.textContent = formatSec(d.currentTime || 0);
      bgmTimeDur.textContent = dur ? formatSec(dur) : '--:--';
      bgmSeek.value = dur ? String(Math.round(((d.currentTime || 0) / dur) * 100)) : '0';
    } else {
      bgmTimeCur.textContent = '0:00';
      bgmTimeDur.textContent = '--:--';
      bgmSeek.value = '0';
    }
  }, 500);

  // 监听来自正文 RPG 战斗模块的轻量状态事件（供宿主封装无缝对接，支持 6 位固定 Boss 专属切歌）
  window.addEventListener('aurelian:battle-state', (ev) => {
    const detail = (ev && ev.detail) || {};
    bgmState.battleOverride = detail.active
      ? (detail.bossKey ? `boss:${detail.bossKey}` : (detail.boss ? 'boss' : 'normal'))
      : null;
    syncBgmWithContext({ triggerCrossfade: true });
  });

  // 监听来自开场自定义面板的双段序章 BGM 状态事件（dream: 翻书至第二幕结束前 / creation: 第三幕手稿页 / null: 启程归还大区曲）
  window.addEventListener('aurelian:opening-state', (ev) => {
    const detail = (ev && ev.detail) || {};
    const phase = (detail.phase === 'dream' || detail.phase === 'creation') ? detail.phase : null;
    bgmState.openingOverride = phase;
    window.__aurelianOpeningBgmPhase = phase;
    if (detail.userGesture && bgmPrefs.enabled && bgmState.wantPlay && bgmState.autoplayBlocked) {
      bgmState.autoplayBlocked = false;
    }
    syncBgmWithContext({ triggerCrossfade: true });
  });

  // 严格遵循音频生命周期规范：页面卸载或切卡销毁时彻底停止双轨与计时器
  function destroyBgmEngine() {
    playRequestSeq += 1;
    clearStallWatchdog();
    clearFadeTimer();
    bgmState.isLoading = false;
    if (progressTimer) {
      clearInterval(progressTimer);
      progressTimer = null;
    }
    stopAllAudioDecks(true);
  }
  window.addEventListener('pagehide', destroyBgmEngine);

  // 暴露只读诊断钩子，便于总设置与自动化核验
  window.AurelianBgmController = {
    open: openBgmPanel,
    close: closeBgmPanel,
    toggle: toggleBgmPanel,
    setEnabled: (flag) => setBgmEnabled(flag, { silentToast: true }),
    setBattleState: (mode) => {
      bgmState.battleOverride = mode;
      syncBgmWithContext({ triggerCrossfade: true });
    },
    setOpeningState: (phase) => {
      const next = (phase === 'dream' || phase === 'creation') ? phase : null;
      bgmState.openingOverride = next;
      window.__aurelianOpeningBgmPhase = next;
      syncBgmWithContext({ triggerCrossfade: true });
    },
    getState: () => ({
      open: bgmState.open,
      enabled: bgmPrefs.enabled,
      isPlaying: bgmState.isPlaying,
      isLoading: bgmState.isLoading,
      autoplayBlocked: bgmState.autoplayBlocked,
      activeMode: bgmState.activeMode,
      route: bgmState.route,
      prefs: { ...bgmPrefs },
    }),
    destroy: destroyBgmEngine,
  };

  /* =========================================================================
     6.8 魔导总控台（总设置：对话框美化 + 像素字体预留切换 + 独立 API 总线）
     ========================================================================= */
  const SettingsStore = window.AurelianSettingsStore;
  const ApiClient = window.AurelianApiClient;

  const setOverlay = document.getElementById('aurSetOverlay');
  const setCloseBtn = document.getElementById('aurSetCloseBtn');
  const setDialogueSwitch = document.getElementById('aurSetDialogueSwitch');
  const setHideJpSwitch = document.getElementById('aurSetHideJpSwitch');
  const setFontDefaultBtn = document.getElementById('aurSetFontDefault');
  const setFontFusionBtn = document.getElementById('aurSetFontFusion');
  const setFontTag = document.getElementById('aurSetFontTag');

  const settingsPanelState = {
    open: false,
    settings: SettingsStore ? SettingsStore.loadSettings() : { dialogueBeautify: true, bilingualHideJp: false, fontProfile: 'default' },
  };

  function applyAndRenderVisualSettings() {
    if (SettingsStore) {
      const targetRoot = simHost && simHost.id === 'simHost' ? simHost : document.documentElement;
      SettingsStore.applyVisualSettings(settingsPanelState.settings, document, targetRoot);
      if (simHost && simHost !== targetRoot) {
        simHost.dataset.aurDialogueBeautify = String(settingsPanelState.settings.dialogueBeautify);
        simHost.dataset.aurHideJp = String(Boolean(settingsPanelState.settings.bilingualHideJp));
        simHost.dataset.aurFont = settingsPanelState.settings.fontProfile;
      }
    }
    const { dialogueBeautify, bilingualHideJp, fontProfile } = settingsPanelState.settings;
    const normFont = (fontProfile === 'fusion' || fontProfile === 'pixel' || fontProfile === 'ark') ? 'fusion' : 'default';
    setDialogueSwitch.setAttribute('aria-checked', String(dialogueBeautify));
    if (setHideJpSwitch) {
      setHideJpSwitch.setAttribute('aria-checked', String(Boolean(bilingualHideJp)));
    }
    setFontDefaultBtn.setAttribute('aria-pressed', String(normFont === 'default'));
    setFontFusionBtn.setAttribute('aria-pressed', String(normFont === 'fusion'));
    setFontTag.textContent = normFont === 'fusion'
      ? '当前：缝合像素（Fusion Pixel 12px）'
      : '当前：荆南波波黑（默认）';
  }

  function openSettingsPanel() {
    closeDial({ returnFocus: false });
    settingsPanelState.open = true;
    if (SettingsStore) {
      settingsPanelState.settings = SettingsStore.loadSettings();
    }
    if (typeof syncApiSettingsUi === 'function') syncApiSettingsUi();
    applyAndRenderVisualSettings();
    setOverlay.hidden = false;
    requestAnimationFrame(() => {
      setOverlay.dataset.open = 'true';
      setDialogueSwitch.focus();
    });
  }

  function closeSettingsPanel({ returnFocus = false } = {}) {
    if (!settingsPanelState.open) return;
    settingsPanelState.open = false;
    setOverlay.dataset.open = 'false';
    const delay = simHost.dataset.reducedMotion === 'true' ? 10 : 210;
    setTimeout(() => {
      if (!settingsPanelState.open) setOverlay.hidden = true;
    }, delay);
    if (returnFocus) orbBtn.focus();
  }

  setCloseBtn.addEventListener('click', () => closeSettingsPanel({ returnFocus: true }));
  setOverlay.addEventListener('click', (ev) => {
    if (ev.target === setOverlay) closeSettingsPanel({ returnFocus: true });
  });

  setDialogueSwitch.addEventListener('click', () => {
    const nextVal = !settingsPanelState.settings.dialogueBeautify;
    settingsPanelState.settings = SettingsStore
      ? SettingsStore.saveSettings({ dialogueBeautify: nextVal })
      : { ...settingsPanelState.settings, dialogueBeautify: nextVal };
    applyAndRenderVisualSettings();
    showToast(
      nextVal ? '已开启对话框美化' : '已关闭对话框美化',
      nextVal ? '正文对话已恢复黑银哥特头像名牌样式。' : '正文对话已即时切换为朴素纯正文排版。'
    );
  });

  if (setHideJpSwitch) {
    setHideJpSwitch.addEventListener('click', () => {
      const nextVal = !Boolean(settingsPanelState.settings.bilingualHideJp);
      settingsPanelState.settings = SettingsStore
        ? SettingsStore.saveSettings({ bilingualHideJp: nextVal })
        : { ...settingsPanelState.settings, bilingualHideJp: nextVal };
      applyAndRenderVisualSettings();
      showToast(
        nextVal ? '已隐藏双语日语原文' : '已恢复中日双语显示',
        nextVal ? '旁白与对话框中的日语已完全隐藏，仅保留中文。' : '旁白与对话框已即时恢复中日双语对照。'
      );
    });
  }

  function setFontChoice(profile) {
    const norm = (profile === 'fusion' || profile === 'pixel') ? 'fusion' : 'default';
    settingsPanelState.settings = SettingsStore
      ? SettingsStore.saveSettings({ fontProfile: norm })
      : { ...settingsPanelState.settings, fontProfile: norm };
    applyAndRenderVisualSettings();
    showToast(
      norm === 'fusion' ? '已切换至复古像素字体' : '已恢复默认典籍字体',
      norm === 'fusion'
        ? '界面已切换为复古像素字体。'
        : '已恢复奥瑞利安默认宋体/衬线混排。'
    );
  }
  setFontDefaultBtn.addEventListener('click', () => setFontChoice('default'));
  setFontFusionBtn.addEventListener('click', () => setFontChoice('fusion'));

  window.AurelianSettingsController = {
    open: openSettingsPanel,
    close: closeSettingsPanel,
    getState: () => ({
      open: settingsPanelState.open,
      settings: { ...settingsPanelState.settings },
    }),
  };

  applyAndRenderVisualSettings();

  /* =========================================================================
     6.9 开头前端素材预加载弹窗与总设置联动控制器
     ========================================================================= */
  const AssetPreloader = window.AurelianAssetPreloader;
  const preloadOverlay = document.getElementById('aurPreloadOverlay');
  const preloadDesc = document.getElementById('aurPreloadDesc');
  const preloadProgBox = document.getElementById('aurPreloadProgBox');
  const preloadStage = document.getElementById('aurPreloadStage');
  const preloadCount = document.getElementById('aurPreloadCount');
  const preloadBar = document.getElementById('aurPreloadBar');
  const preloadBarFill = document.getElementById('aurPreloadBarFill');
  const preloadAutoChk = document.getElementById('aurPreloadAutoChk');
  const preloadDismissChk = document.getElementById('aurPreloadDismissChk');
  const preloadStartBtn = document.getElementById('aurPreloadStartBtn');
  const preloadBgBtn = document.getElementById('aurPreloadBgBtn');
  const preloadSkipBtn = document.getElementById('aurPreloadSkipBtn');
  const preloadCloseBtn = document.getElementById('aurPreloadCloseBtn');

  const setAutoPreloadSwitch = document.getElementById('aurSetAutoPreloadSwitch');
  const setPreloadDesc = document.getElementById('aurSetPreloadDesc');
  const setRunPreloadBtn = document.getElementById('aurSetRunPreloadBtn');
  const setResetPromptBtn = document.getElementById('aurSetResetPromptBtn');
  const setClearCacheBtn = document.getElementById('aurSetClearCacheBtn');
  const setOpenGuideBtn = document.getElementById('aurSetOpenGuideBtn');

  // 独立 API 表单绑定（魔导炼成炉 / 大陆纪事推演 / 魔法通讯器 / 冒险答疑助手）
  const setApiEnabledSwitch = document.getElementById('aurSetApiEnabledSwitch');
  const setApiBody = document.getElementById('aurSetApiBody');
  const setApiBaseUrl = document.getElementById('aurSetApiBaseUrl');
  const setApiKey = document.getElementById('aurSetApiKey');
  const setApiToggleKeyBtn = document.getElementById('aurSetApiToggleKeyBtn');
  const setApiModel = document.getElementById('aurSetApiModel');
  const setApiFetchModelsBtn = document.getElementById('aurSetApiFetchModelsBtn');
  const setApiModelSelect = document.getElementById('aurSetApiModelSelect');
  const setApiTemp = document.getElementById('aurSetApiTemp');
  const setApiMaxTokens = document.getElementById('aurSetApiMaxTokens');
  const setApiTimeout = document.getElementById('aurSetApiTimeout');
  const setApiSaveBtn = document.getElementById('aurSetApiSaveBtn');
  const setApiTestBtn = document.getElementById('aurSetApiTestBtn');
  const setApiClearBtn = document.getElementById('aurSetApiClearBtn');
  const setApiStatus = document.getElementById('aurSetApiStatus');
  const setApiScopeBtns = Array.from(document.querySelectorAll('.aur-set-scope-chip[data-scope]'));

  function setApiStatusMsg(text, tone = '') {
    if (!setApiStatus) return;
    if (!text) {
      setApiStatus.hidden = true;
      setApiStatus.textContent = '';
      setApiStatus.removeAttribute('data-tone');
      return;
    }
    setApiStatus.hidden = false;
    setApiStatus.textContent = text;
    if (tone) setApiStatus.dataset.tone = tone;
    else setApiStatus.removeAttribute('data-tone');
  }

  function readApiFormDraft() {
    const scopes = {};
    setApiScopeBtns.forEach((btn) => {
      scopes[btn.dataset.scope] = btn.getAttribute('aria-pressed') === 'true';
    });
    return {
      enabled: setApiEnabledSwitch ? setApiEnabledSwitch.getAttribute('aria-checked') === 'true' : false,
      baseUrl: setApiBaseUrl ? setApiBaseUrl.value.trim() : '',
      apiKey: setApiKey ? setApiKey.value.trim() : '',
      model: setApiModel ? setApiModel.value.trim() : '',
      temperature: setApiTemp ? Number(setApiTemp.value) : 0.7,
      maxTokens: setApiMaxTokens ? Number(setApiMaxTokens.value) : 1024,
      timeoutSec: setApiTimeout ? Number(setApiTimeout.value) : 30,
      scopes,
    };
  }

  function syncApiSettingsUi() {
    if (!setApiEnabledSwitch) return;
    const cfg = SettingsStore && typeof SettingsStore.loadApiConfig === 'function'
      ? SettingsStore.loadApiConfig({ redactKey: false })
      : null;
    if (!cfg) return;
    setApiEnabledSwitch.setAttribute('aria-checked', String(Boolean(cfg.enabled)));
    if (setApiBody) setApiBody.dataset.disabled = cfg.enabled ? 'false' : 'true';
    if (setApiBaseUrl) setApiBaseUrl.value = cfg.baseUrl || '';
    if (setApiKey) setApiKey.value = cfg.apiKey || '';
    if (setApiModel) setApiModel.value = cfg.model || '';
    if (setApiTemp) setApiTemp.value = String(cfg.temperature ?? 0.7);
    if (setApiMaxTokens) setApiMaxTokens.value = String(cfg.maxTokens ?? 1024);
    if (setApiTimeout) setApiTimeout.value = String(cfg.timeoutSec ?? 30);
    setApiScopeBtns.forEach((btn) => {
      const k = btn.dataset.scope;
      const on = !cfg.scopes || cfg.scopes[k] !== false;
      btn.setAttribute('aria-pressed', String(on));
    });
  }

  if (setApiEnabledSwitch) {
    setApiEnabledSwitch.addEventListener('click', () => {
      const next = setApiEnabledSwitch.getAttribute('aria-checked') !== 'true';
      setApiEnabledSwitch.setAttribute('aria-checked', String(next));
      if (setApiBody) setApiBody.dataset.disabled = next ? 'false' : 'true';
      if (SettingsStore && typeof SettingsStore.saveApiConfig === 'function') {
        SettingsStore.saveApiConfig(readApiFormDraft());
      }
      setApiStatusMsg(next ? '已启用独立 API（记得填写地址与模型并保存）' : '已停用独立 API');
    });
  }

  if (setApiToggleKeyBtn && setApiKey) {
    setApiToggleKeyBtn.addEventListener('click', () => {
      const showing = setApiKey.type === 'text';
      setApiKey.type = showing ? 'password' : 'text';
      setApiToggleKeyBtn.textContent = showing ? '显示' : '隐藏';
    });
  }

  setApiScopeBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = btn.getAttribute('aria-pressed') !== 'true';
      btn.setAttribute('aria-pressed', String(next));
      if (SettingsStore && typeof SettingsStore.saveApiConfig === 'function') {
        SettingsStore.saveApiConfig(readApiFormDraft());
      }
    });
  });

  if (setApiModelSelect && setApiModel) {
    setApiModelSelect.addEventListener('change', () => {
      if (setApiModelSelect.value) setApiModel.value = setApiModelSelect.value;
    });
  }

  if (setApiFetchModelsBtn) {
    setApiFetchModelsBtn.addEventListener('click', async () => {
      const apiClient = window.AurelianApiClient;
      if (!apiClient || typeof apiClient.fetchModels !== 'function') {
        setApiStatusMsg('未检测到独立 API 客户端', 'err');
        return;
      }
      const draft = readApiFormDraft();
      if (!draft.baseUrl) {
        setApiStatusMsg('请先填写 Base URL 再拉取模型列表', 'err');
        return;
      }
      setApiFetchModelsBtn.disabled = true;
      setApiStatusMsg('正在拉取模型列表…');
      try {
        const res = await apiClient.fetchModels(draft);
        if (!res || !res.ok || !Array.isArray(res.models) || !res.models.length) {
          setApiStatusMsg((res && res.error) || '未拉取到可用模型，请直接手填模型名', 'err');
          return;
        }
        if (setApiModelSelect) {
          setApiModelSelect.textContent = '';
          const ph = document.createElement('option');
          ph.value = '';
          ph.textContent = `已拉取 ${res.models.length} 个模型，点击选用…`;
          setApiModelSelect.appendChild(ph);
          res.models.forEach((id) => {
            const opt = document.createElement('option');
            opt.value = id;
            opt.textContent = id;
            setApiModelSelect.appendChild(opt);
          });
          setApiModelSelect.hidden = false;
        }
        if (setApiModel && !setApiModel.value.trim()) setApiModel.value = res.models[0];
        setApiStatusMsg(`已成功拉取 ${res.models.length} 个模型`, 'ok');
      } catch (err) {
        setApiStatusMsg(`拉取模型失败：${err && err.message ? err.message : String(err)}`, 'err');
      } finally {
        setApiFetchModelsBtn.disabled = false;
      }
    });
  }

  if (setApiSaveBtn) {
    setApiSaveBtn.addEventListener('click', () => {
      if (!SettingsStore || typeof SettingsStore.saveApiConfig !== 'function') return;
      const saved = SettingsStore.saveApiConfig(readApiFormDraft());
      syncApiSettingsUi();
      setApiStatusMsg(
        saved.enabled
          ? `已保存（模型：${saved.model || '未填'}，已同步至勾选模块）`
          : '配置已保存（当前总开关为关闭态）',
        'ok',
      );
      showToast('独立 API 配置已保存');
    });
  }

  if (setApiTestBtn) {
    setApiTestBtn.addEventListener('click', async () => {
      const apiClient = window.AurelianApiClient;
      if (!apiClient || typeof apiClient.testConnection !== 'function') {
        setApiStatusMsg('未检测到独立 API 客户端', 'err');
        return;
      }
      const draft = readApiFormDraft();
      if (!draft.baseUrl || !draft.model) {
        setApiStatusMsg('请先填写 Base URL 与模型名称', 'err');
        return;
      }
      setApiTestBtn.disabled = true;
      setApiStatusMsg('正在测试连通性…');
      try {
        const res = await apiClient.testConnection({ ...draft, enabled: true });
        if (res && res.ok) {
          setApiStatusMsg(`连通成功（${res.latencyMs ? `${res.latencyMs} ms` : 'OK'}）：${res.reply || '响应正常'}`, 'ok');
        } else {
          setApiStatusMsg((res && res.error) || '连通性测试失败', 'err');
        }
      } catch (err) {
        setApiStatusMsg(`连通测试异常：${err && err.message ? err.message : String(err)}`, 'err');
      } finally {
        setApiTestBtn.disabled = false;
      }
    });
  }

  if (setApiClearBtn) {
    setApiClearBtn.addEventListener('click', () => {
      if (SettingsStore && typeof SettingsStore.clearApiConfig === 'function') {
        SettingsStore.clearApiConfig();
      }
      if (setApiModelSelect) setApiModelSelect.hidden = true;
      syncApiSettingsUi();
      setApiStatusMsg('已清空本机独立 API 配置', 'ok');
      showToast('独立 API 配置已清空');
    });
  }

  if (setOpenGuideBtn) {
    setOpenGuideBtn.addEventListener('click', () => {
      if (typeof closeSettingsPanel === 'function') closeSettingsPanel();
      if (window.AurelianGuideAssistant && typeof window.AurelianGuideAssistant.open === 'function') {
        window.AurelianGuideAssistant.open();
      }
    });
  }

  const preloadUiState = {
    open: false,
    notifiedDone: false,
  };

  function syncPreloadSettingsUi() {
    const s = SettingsStore ? SettingsStore.loadSettings() : settingsPanelState.settings;
    settingsPanelState.settings = s;
    setAutoPreloadSwitch.setAttribute('aria-checked', String(Boolean(s.autoPreload)));
    preloadAutoChk.checked = Boolean(s.autoPreload);
    preloadDismissChk.checked = Boolean(s.preloadPromptDismissed);
  }

  function renderPreloadProgress(snap) {
    const summary = AssetPreloader ? AssetPreloader.getManifestSummary() : { mode: 'preview', total: 0 };
    const total = snap.total || summary.total || 0;
    const loaded = snap.loaded || 0;
    const pct = typeof snap.percent === 'number' && snap.percent > 0
      ? Math.min(100, Math.round(snap.percent))
      : (total > 0 ? Math.min(100, Math.round((loaded / total) * 100)) : 100);
    const hasBytes = snap.bytesTotal > 0;
    const mbText = hasBytes
      ? `${(snap.bytesLoaded / 1048576).toFixed(1)} / ${(snap.bytesTotal / 1048576).toFixed(1)} MB (${pct}%)`
      : `${loaded} / ${total} (${pct}%)`;

    if (summary.mode === 'cdn') {
      preloadDesc.textContent = `建议提前预加载全部界面、双世界地图、像素字体与 14 位角色立绘（共 ${total} 项，BGM 按需流式播放），加载完成后翻书、开地图、看图鉴与战斗都会更流畅，也可转入后台继续游玩。`;
    } else {
      preloadDesc.textContent = `可预先载入 ${total} 项高清画面素材，减少首次展开地图、古书与状态栏时的等待，也可转入后台继续游玩。`;
    }

    if (snap.status === 'running') {
      preloadProgBox.hidden = false;
      preloadStage.textContent = `${snap.currentStage || '正在预加载'}…`;
      preloadCount.textContent = mbText;
      preloadBar.setAttribute('aria-valuenow', String(pct));
      preloadBarFill.style.width = `${pct}%`;
      preloadStartBtn.disabled = true;
      preloadStartBtn.textContent = '预加载中…';
      preloadBgBtn.hidden = false;
      preloadSkipBtn.hidden = true;
      setRunPreloadBtn.disabled = true;
      setRunPreloadBtn.textContent = `预加载中 ${pct}%`;
      setPreloadDesc.textContent = `正在后台加载：${snap.currentStage || '画面资源'}（${mbText}）`;
    } else if (snap.status === 'done') {
      preloadProgBox.hidden = false;
      const failNote = snap.failed > 0 ? `（${snap.failed} 项未就绪）` : '';
      preloadStage.textContent = `预加载完成${failNote} · 耗时 ${(snap.elapsedMs / 1000).toFixed(1)}s`;
      preloadCount.textContent = `${loaded} / ${total} (100%)`;
      preloadBar.setAttribute('aria-valuenow', '100');
      preloadBarFill.style.width = '100%';
      preloadStartBtn.disabled = false;
      preloadStartBtn.textContent = '重新预加载';
      preloadBgBtn.hidden = true;
      preloadSkipBtn.hidden = false;
      preloadSkipBtn.textContent = '开始游玩';
      setRunPreloadBtn.disabled = false;
      setRunPreloadBtn.textContent = '重新预加载';
      const refShort = snap.cachedRef ? ` · 版本 ${String(snap.cachedRef).slice(0, 7)}` : '';
      setPreloadDesc.textContent = snap.fromPersistentCache
        ? `已从本机快速载入 ${loaded} 项画面，之后打开同样流畅。`
        : (snap.idbSaved === false
          ? `已加载 ${loaded - snap.failed} / ${total} 项画面（当前浏览器未允许保存本地缓存，刷新后需重新加载）。`
          : `已加载并保存 ${loaded - snap.failed} / ${total} 项画面，下次打开更流畅。`);
    } else {
      preloadProgBox.hidden = true;
      preloadStartBtn.disabled = false;
      preloadStartBtn.textContent = '立即预加载（推荐）';
      preloadBgBtn.hidden = true;
      preloadSkipBtn.hidden = false;
      preloadSkipBtn.textContent = '暂不预加载';
      setRunPreloadBtn.disabled = false;
      setRunPreloadBtn.textContent = '立即预加载全部画面';
      setPreloadDesc.textContent = `共 ${total} 项画面待加载；开启右侧开关后，下次进入会自动在后台加载。`;
    }
  }

  function openPreloadDialog() {
    closeDial({ returnFocus: false });
    syncPreloadSettingsUi();
    if (AssetPreloader) renderPreloadProgress(AssetPreloader.getState());
    preloadUiState.open = true;
    preloadOverlay.hidden = false;
    requestAnimationFrame(() => {
      preloadOverlay.dataset.open = 'true';
      preloadStartBtn.focus();
    });
  }

  function closePreloadDialog({ returnFocus = false } = {}) {
    if (!preloadUiState.open) return;
    preloadUiState.open = false;
    preloadOverlay.dataset.open = 'false';
    const delay = simHost.dataset.reducedMotion === 'true' ? 10 : 210;
    setTimeout(() => {
      if (!preloadUiState.open) preloadOverlay.hidden = true;
    }, delay);
    if (returnFocus) orbBtn.focus();
  }

  function commitPreloadCheckboxes() {
    if (!SettingsStore) return;
    settingsPanelState.settings = SettingsStore.saveSettings({
      autoPreload: preloadAutoChk.checked,
      preloadPromptDismissed: preloadDismissChk.checked,
    });
    syncPreloadSettingsUi();
  }

  preloadAutoChk.addEventListener('change', commitPreloadCheckboxes);
  preloadDismissChk.addEventListener('change', commitPreloadCheckboxes);

  function triggerAssetPreload({ background = false } = {}) {
    if (!AssetPreloader) return;
    commitPreloadCheckboxes();
    preloadUiState.notifiedDone = false;
    const p = AssetPreloader.start({ concurrency: 12 });
    if (background && preloadUiState.open) {
      closePreloadDialog({ returnFocus: false });
      showToast('已转入后台预加载', '可正常翻书与聊天，全部素材就绪后将轻声提示。');
    }
    p.then((finalSnap) => {
      if (!preloadUiState.notifiedDone) {
        preloadUiState.notifiedDone = true;
        const okCount = Math.max(0, finalSnap.loaded - finalSnap.failed);
        if (preloadUiState.open) {
          setTimeout(() => {
            if (preloadUiState.open && AssetPreloader.getState().status === 'done') {
              closePreloadDialog({ returnFocus: false });
            }
          }, 680);
        }
        const refKey = String(finalSnap.cachedRef || 'done');
        const reloadFlagKey = 'aurelian_preload_reloaded_ref_v1';
        let canAutoReload = false;
        let reloadTarget = window;
        try {
          if (window.parent && window.parent !== window && window.parent.location) {
            reloadTarget = window.parent;
          }
        } catch (_e) {}
        try {
          const isHttpHost = /^https?:/i.test(String((reloadTarget.location && reloadTarget.location.protocol) || ''));
          const alreadyReloaded = reloadTarget.sessionStorage && reloadTarget.sessionStorage.getItem(reloadFlagKey) === refKey;
          canAutoReload = isHttpHost && !finalSnap.fromPersistentCache && okCount > 0 && finalSnap.idbSaved !== false && !alreadyReloaded;
          if (canAutoReload && reloadTarget.sessionStorage) {
            reloadTarget.sessionStorage.setItem(reloadFlagKey, refKey);
          }
        } catch (_e) {}
        showToast(
          '全部画面加载完成',
          canAutoReload
            ? `已就绪 ${okCount} / ${finalSnap.total} 项，即将自动刷新页面以立即生效…`
            : `已就绪 ${okCount} / ${finalSnap.total} 项（耗时 ${(finalSnap.elapsedMs / 1000).toFixed(1)}s），展开地图、异闻录与状态栏将更流畅。`
        );
        if (canAutoReload) {
          setTimeout(() => {
            try {
              reloadTarget.location.reload();
            } catch (_e) {
              try { window.location.reload(); } catch (_e2) {}
            }
          }, 900);
        }
      }
    });
  }

  preloadStartBtn.addEventListener('click', () => triggerAssetPreload({ background: false }));
  preloadBgBtn.addEventListener('click', () => {
    closePreloadDialog({ returnFocus: true });
    showToast('预加载已在后台继续', '不中断当前进度，完成后将自动提示。');
  });
  preloadSkipBtn.addEventListener('click', () => {
    commitPreloadCheckboxes();
    closePreloadDialog({ returnFocus: true });
  });
  preloadCloseBtn.addEventListener('click', () => {
    commitPreloadCheckboxes();
    closePreloadDialog({ returnFocus: true });
  });
  preloadOverlay.addEventListener('click', (ev) => {
    if (ev.target === preloadOverlay) {
      commitPreloadCheckboxes();
      closePreloadDialog({ returnFocus: true });
    }
  });

  setAutoPreloadSwitch.addEventListener('click', () => {
    const nextVal = !settingsPanelState.settings.autoPreload;
    if (SettingsStore) {
      settingsPanelState.settings = SettingsStore.saveSettings({ autoPreload: nextVal });
    } else {
      settingsPanelState.settings.autoPreload = nextVal;
    }
    syncPreloadSettingsUi();
    showToast(
      nextVal ? '已开启进卡自动预加载' : '已关闭进卡自动预加载',
      nextVal ? '下次进入游戏时会自动在后台加载画面。' : '下次进入不再自动后台加载。'
    );
  });

  setRunPreloadBtn.addEventListener('click', () => {
    closeSettingsPanel({ returnFocus: false });
    openPreloadDialog();
    triggerAssetPreload({ background: false });
  });

  setResetPromptBtn.addEventListener('click', () => {
    if (SettingsStore) {
      settingsPanelState.settings = SettingsStore.saveSettings({ preloadPromptDismissed: false, autoPreload: false });
    }
    syncPreloadSettingsUi();
    closeSettingsPanel({ returnFocus: false });
    openPreloadDialog();
  });

  setClearCacheBtn.addEventListener('click', async () => {
    if (AssetPreloader && typeof AssetPreloader.clearPersistent === 'function') {
      await AssetPreloader.clearPersistent();
      try { if (window.sessionStorage) window.sessionStorage.removeItem('aurelian_preload_reloaded_ref_v1'); } catch (_e) {}
      try { if (window.parent && window.parent !== window && window.parent.sessionStorage) window.parent.sessionStorage.removeItem('aurelian_preload_reloaded_ref_v1'); } catch (_e) {}
      showToast('已清空本地缓存', '已移除本机缓存的画面素材，下次可重新预加载。');
    }
  });

  if (AssetPreloader) {
    AssetPreloader.subscribe(renderPreloadProgress);
  }
  syncPreloadSettingsUi();

  async function maybeRunStartupPreload() {
    try {
      if (window.__aurelianPreloadPrompted) return;
      window.__aurelianPreloadPrompted = true;
    } catch (_e) {}

    // 1. 优先查当前版本的本地 IndexedDB 持久缓存（命中直接 15ms 恢复全部 60 项，免弹窗零打扰）
    if (AssetPreloader && typeof AssetPreloader.restorePersistent === 'function') {
      try {
        const hit = await AssetPreloader.restorePersistent();
        if (hit) return;
      } catch (_e) {}
    }

    const s = SettingsStore ? SettingsStore.loadSettings() : settingsPanelState.settings;
    if (s.autoPreload) {
      triggerAssetPreload({ background: true });
      return;
    }
    if (s.preloadPromptDismissed) return;
    openPreloadDialog();
  }

  window.AurelianPreloadController = {
    open: openPreloadDialog,
    close: closePreloadDialog,
    start: () => triggerAssetPreload({ background: false }),
    maybeRunStartup: maybeRunStartupPreload,
  };



    // ===== 宿主真实运行桥接（响应式视口 + MVU 实时同步 + 切卡隐藏与清理） =====
    const disposers = [];

    function syncHostViewport() {
      const vw = window.innerWidth || document.documentElement.clientWidth || 1280;
      const vp = vw <= 520 ? 'mobile' : (vw <= 860 ? 'narrow' : 'desktop');
      if (orbRoot.dataset.vp !== vp) {
        orbRoot.dataset.vp = vp;
      }
      try {
        const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        orbRoot.dataset.reducedMotion = String(Boolean(reduced));
      } catch (_e) {}
      syncLayout();
      if (mapState.open) {
        mapState.fitScale = computeFitScale();
        applyMapTransform();
      }
    }

    window.addEventListener('resize', syncHostViewport);
    disposers.push(() => window.removeEventListener('resize', syncHostViewport));

    function isAurelianCardActive() {
      try {
        if (!window.SillyTavern || typeof window.SillyTavern.getContext !== 'function') {
          return true;
        }
        const ctx = window.SillyTavern.getContext();
        if (!ctx) return false;
        const chid = ctx.characterId;
        if (chid !== undefined && chid !== null && chid !== '' && Number(chid) >= 0) {
          const ch = Array.isArray(ctx.characters) ? ctx.characters[chid] : null;
          return Boolean(ch && ch.name && /奇魔物语|奥瑞利安/.test(String(ch.name)));
        }
        if (ctx.groupId && Array.isArray(ctx.groups)) {
          const grp = ctx.groups.find((g) => g && String(g.id) === String(ctx.groupId));
          const members = grp && Array.isArray(grp.members) ? grp.members : [];
          if (members.length && Array.isArray(ctx.characters)) {
            return members.some((m) => {
              const c = ctx.characters.find((x) => x && (x.avatar === m || x.name === m));
              return Boolean(c && c.name && /奇魔物语|奥瑞利安/.test(String(c.name)));
            });
          }
        }
        return false;
      } catch (_e) {
        return false;
      }
    }

    function buildEmptyFallbackStat() {
      return {
        世界: { 日期: '', 时段: '', 天气: '', 当前大区: '', 当前地点: '', 近期动向: [], 地区变化计数: 0, 待触发世界变化: false, 世界动态变化: [] },
        玩家: { 基础档案: { 姓名: '旅人', 年龄: '', 身份头衔: '旅途启程' }, 境界: { 等级: 1 }, 外观: {} },
        角色: {},
        经营: {},
      };
    }

    function findLatestAssistantMessageId() {
      try {
        const ctx = window.SillyTavern && typeof window.SillyTavern.getContext === 'function'
          ? window.SillyTavern.getContext()
          : null;
        if (ctx && Array.isArray(ctx.chat) && ctx.chat.length > 0) {
          for (let idx = ctx.chat.length - 1; idx >= 0; idx--) {
            const msg = ctx.chat[idx];
            if (msg && !msg.is_user && !msg.is_system) return idx;
          }
        }
      } catch (_e) {}
      return null;
    }

    function isLatestMessageFromUser() {
      try {
        const ctx = window.SillyTavern && typeof window.SillyTavern.getContext === 'function'
          ? window.SillyTavern.getContext()
          : null;
        if (ctx && Array.isArray(ctx.chat) && ctx.chat.length > 0) {
          const last = ctx.chat[ctx.chat.length - 1];
          return Boolean(last && last.is_user);
        }
      } catch (_e) {}
      return false;
    }

    function readLiveMvuStatData() {
      const candidates = [window, globalThis];
      const aiMsgId = findLatestAssistantMessageId();
      const targetMsgId = aiMsgId !== null ? aiMsgId : 'latest';
      for (let i = 0; i < candidates.length; i++) {
        const g = candidates[i];
        try {
          if (g && g.Mvu && typeof g.Mvu.getMvuData === 'function') {
            const d = g.Mvu.getMvuData({ type: 'message', message_id: targetMsgId });
            if (d && d.stat_data && typeof d.stat_data === 'object') return d.stat_data;
            if (targetMsgId !== 'latest') {
              const dLatest = g.Mvu.getMvuData({ type: 'message', message_id: 'latest' });
              if (dLatest && dLatest.stat_data && typeof dLatest.stat_data === 'object') return dLatest.stat_data;
            }
          }
        } catch (_e) {}
        try {
          if (g && typeof g.getVariables === 'function') {
            const v1 = g.getVariables({ type: 'message', message_id: targetMsgId });
            if (v1 && v1.stat_data && typeof v1.stat_data === 'object') return v1.stat_data;
            if (targetMsgId !== 'latest') {
              const vLatest = g.getVariables({ type: 'message', message_id: 'latest' });
              if (vLatest && vLatest.stat_data && typeof vLatest.stat_data === 'object') return vLatest.stat_data;
            }
            const v2 = g.getVariables({ type: 'chat' });
            if (v2 && v2.stat_data && typeof v2.stat_data === 'object') return v2.stat_data;
          }
        } catch (_e) {}
      }
      return null;
    }

    let lastStatSig = '';
    let lastValidStat = null;
    function pullLiveStat(force = false) {
      if (scriptWin && scriptWin !== window && scriptWin.closed) {
        if (typeof window[INSTANCE_KEY] === 'function') window[INSTANCE_KEY]();
        return;
      }
      const active = isAurelianCardActive();
      orbRoot.style.display = active ? '' : 'none';
      if (active && !window.__aurelianPreloadPrompted && typeof maybeRunStartupPreload === 'function') {
        maybeRunStartupPreload();
      }
      if (!active) {
        try {
          if (typeof closeMapModal === 'function' && mapState.open) closeMapModal();
          if (typeof closeCodexModal === 'function' && codexState.open) closeCodexModal();
          if (typeof closeBgmModal === 'function' && bgmState.open) closeBgmModal();
          if (typeof closeSettingsModal === 'function' && settingsState.open) closeSettingsModal();
          if (window.AurelianMagicCommunicator && typeof window.AurelianMagicCommunicator.close === 'function') {
            window.AurelianMagicCommunicator.close();
          }
          if (window.AurelianGuideAssistant && typeof window.AurelianGuideAssistant.close === 'function') {
            window.AurelianGuideAssistant.close();
          }
          if (typeof setOpen === 'function') setOpen(false);
        } catch (_e) {}
        try {
          if (bgmState.isPlaying) {
            bgmState.wantPlay = false;
            applyBgmPlayback({ forceRestart: false, useCrossfade: false });
          }
        } catch (_e) {}
        return;
      }
      // 玩家刚发送消息、AI 尚未完成回复时，延续上一条 AI 回复的变量与 BGM 关键词，避免切歌抖动
      if (!force && lastValidStat && isLatestMessageFromUser()) {
        return;
      }
      const liveStat = readLiveMvuStatData();
      if (liveStat) {
        lastValidStat = liveStat;
      }
      const stat = liveStat || lastValidStat || buildEmptyFallbackStat();
      let sig = '';
      try { sig = JSON.stringify(stat); } catch (_e) { sig = String(Date.now()); }
      if (!force && sig === lastStatSig) return;
      lastStatSig = sig;
      applyMapStatData(stat);
      try {
        if (window.AurelianMagicCommunicator && typeof window.AurelianMagicCommunicator.render === 'function') {
          window.AurelianMagicCommunicator.render();
        }
      } catch (_e) {}
    }

    // 挂载宿主级「魔法通讯器」单例（桥接脚本沙箱内的 Mvu / generateRaw / injectPrompts）
    if (window.AurelianMagicCommunicatorFactory && typeof window.AurelianMagicCommunicatorFactory.initSingleton === 'function') {
      const getScriptMvu = () => window.Mvu || globalThis.Mvu || null;
      const getScriptHelper = () => window.TavernHelper || globalThis.TavernHelper || null;
      const getScriptGenerateRaw = () => {
        if (typeof globalThis.generateRaw === 'function') return globalThis.generateRaw;
        if (typeof window.generateRaw === 'function') return window.generateRaw;
        const th = getScriptHelper();
        return th && typeof th.generateRaw === 'function' ? th.generateRaw.bind(th) : null;
      };
      window.AurelianMagicCommunicatorFactory.initSingleton({
        recreate: true,
        defaultMockFallback: false,
        getStatData: () => readLiveMvuStatData() || lastValidStat || buildEmptyFallbackStat(),
        mutateStatData: async (mutatorFn) => {
          const mvu = getScriptMvu();
          const aiMsgId = findLatestAssistantMessageId();
          const targetId = aiMsgId !== null ? aiMsgId : 'latest';
          if (mvu && typeof mvu.getMvuData === 'function' && typeof mvu.replaceMvuData === 'function') {
            const oldMvu = mvu.getMvuData({ type: 'message', message_id: targetId }) || {};
            const nextStat = JSON.parse(JSON.stringify(oldMvu.stat_data || readLiveMvuStatData() || lastValidStat || buildEmptyFallbackStat()));
            mutatorFn(nextStat);
            await mvu.replaceMvuData({ ...oldMvu, stat_data: nextStat }, { type: 'message', message_id: targetId });
            lastValidStat = nextStat;
            setTimeout(() => pullLiveStat(true), 80);
            return { ok: true, persisted: 'mvu' };
          }
          return { ok: false, error: '未检测到 MVU 写回接口' };
        },
        generateRaw: (...args) => {
          const fn = getScriptGenerateRaw();
          if (!fn) throw new Error('未检测到酒馆主 API（generateRaw）');
          return fn(...args);
        },
        injectPrompts: (prompts) => {
          const th = getScriptHelper();
          if (th && typeof th.injectPrompts === 'function') return th.injectPrompts(prompts);
          if (typeof globalThis.injectPrompts === 'function') return globalThis.injectPrompts(prompts);
        },
        uninjectPrompts: (ids) => {
          const th = getScriptHelper();
          if (th && typeof th.uninjectPrompts === 'function') return th.uninjectPrompts(ids);
          if (typeof globalThis.uninjectPrompts === 'function') return globalThis.uninjectPrompts(ids);
        },
      });
    }

    // 挂载宿主级「答疑助手」单例（桥接实时 stat_data、最近一条 AI 回复原文与 generateRaw）
    if (window.AurelianGuideAssistantFactory && typeof window.AurelianGuideAssistantFactory.initSingleton === 'function') {
      const getScriptHelper = () => window.TavernHelper || globalThis.TavernHelper || null;
      const getScriptGenerateRaw = () => {
        if (typeof globalThis.generateRaw === 'function') return globalThis.generateRaw;
        if (typeof window.generateRaw === 'function') return window.generateRaw;
        const th = getScriptHelper();
        return th && typeof th.generateRaw === 'function' ? th.generateRaw.bind(th) : null;
      };
      window.AurelianGuideAssistantFactory.initSingleton({
        recreate: true,
        getStatData: () => readLiveMvuStatData() || lastValidStat || buildEmptyFallbackStat(),
        getLatestAssistantText: () => {
          try {
            const th = getScriptHelper();
            if (th && typeof th.getChatMessages === 'function') {
              const msgs = th.getChatMessages('-5..-1') || [];
              for (let i = msgs.length - 1; i >= 0; i--) {
                if (msgs[i] && msgs[i].role === 'assistant') return String(msgs[i].message || '');
              }
            }
          } catch (_e) {}
          return '';
        },
        generateRaw: (...args) => {
          const fn = getScriptGenerateRaw();
          if (!fn) throw new Error('未检测到酒馆主 API（generateRaw）');
          return fn(...args);
        },
      });
    }

    const pullTimer = setInterval(() => pullLiveStat(false), 1500);
    disposers.push(() => clearInterval(pullTimer));

    try {
      const onFn = typeof window.eventOn === 'function' ? window.eventOn : (typeof globalThis.eventOn === 'function' ? globalThis.eventOn : null);
      if (onFn) {
        const evNames = [];
        if (window.Mvu && window.Mvu.events && window.Mvu.events.VARIABLE_UPDATE_ENDED) {
          evNames.push(window.Mvu.events.VARIABLE_UPDATE_ENDED);
        }
        const te = window.tavern_events || globalThis.tavern_events || {};
        ['MESSAGE_RECEIVED', 'MESSAGE_SWIPED', 'MESSAGE_EDITED', 'CHAT_CHANGED', 'CHARACTER_MESSAGE_RENDERED'].forEach((k) => {
          if (te[k]) evNames.push(te[k]);
        });
        evNames.forEach((evName) => {
          try {
            const isChatSwitch = te.CHAT_CHANGED && evName === te.CHAT_CHANGED;
            const off = onFn(evName, () => {
              if (isChatSwitch) {
                lastValidStat = null;
                lastStatSig = '';
              }
              setTimeout(() => pullLiveStat(true), 120);
            });
            if (typeof off === 'function') disposers.push(off);
          } catch (_e) {}
        });
      }
    } catch (_e) {}

    // 同步监听 SillyTavern 原生 eventSource（切卡/关闭角色卡返回主页时即时响应）
    try {
      const ctx = window.SillyTavern && typeof window.SillyTavern.getContext === 'function'
        ? window.SillyTavern.getContext()
        : null;
      const es = ctx && ctx.eventSource;
      const et = (ctx && ctx.eventTypes) || (ctx && ctx.event_types) || {};
      if (es && typeof es.on === 'function') {
        const onChatChanged = () => setTimeout(() => pullLiveStat(true), 60);
        const stEvents = [et.CHAT_CHANGED || 'chat_id_changed', et.CHARACTER_DELETED || 'character_deleted'];
        stEvents.forEach((ev) => {
          if (!ev) return;
          es.on(ev, onChatChanged);
          if (typeof es.removeListener === 'function') {
            disposers.push(() => es.removeListener(ev, onChatChanged));
          } else if (typeof es.off === 'function') {
            disposers.push(() => es.off(ev, onChatChanged));
          }
        });
      }
    } catch (_e) {}

    if (window.AurelianAvatarEngine && typeof window.AurelianAvatarEngine.subscribeAvatarUpdates === 'function') {
      const unsubAv = window.AurelianAvatarEngine.subscribeAvatarUpdates(() => {
        if (mapState.open) {
          renderLiveMarkers();
          renderDrawer();
        }
        if (codexState.open) renderCodex();
        try {
          if (window.AurelianMagicCommunicator && typeof window.AurelianMagicCommunicator.render === 'function') {
            window.AurelianMagicCommunicator.render();
          }
        } catch (_e) {}
      });
      disposers.push(unsubAv);
    }

    const cleanupSelf = () => {
      try { destroyBgmEngine(); } catch (_e) {}
      try {
        if (window.AurelianMagicCommunicator && typeof window.AurelianMagicCommunicator.destroy === 'function') {
          window.AurelianMagicCommunicator.destroy();
        }
        if (window.AurelianGuideAssistant && typeof window.AurelianGuideAssistant.destroy === 'function') {
          window.AurelianGuideAssistant.destroy();
        }
      } catch (_e) {}
      while (disposers.length) {
        try { disposers.pop()(); } catch (_e) {}
      }
      try { orbRoot.remove(); } catch (_e) {}
      try {
        const stEl = document.getElementById(STYLE_ID);
        if (stEl) stEl.remove();
      } catch (_e) {}
      try {
        if (window[INSTANCE_KEY] === cleanupSelf) delete window[INSTANCE_KEY];
      } catch (_e) {}
    };
    window[INSTANCE_KEY] = cleanupSelf;

    // 当酒馆助手卸载当前角色卡脚本沙箱 iframe 时，立刻彻底销毁宿主上的悬浮球与样式
    if (scriptWin && scriptWin !== window) {
      const onScriptUnload = () => {
        try { cleanupSelf(); } catch (_e) {}
      };
      try {
        scriptWin.addEventListener('pagehide', onScriptUnload);
        scriptWin.addEventListener('unload', onScriptUnload);
        disposers.push(() => {
          try { scriptWin.removeEventListener('pagehide', onScriptUnload); } catch (_e) {}
          try { scriptWin.removeEventListener('unload', onScriptUnload); } catch (_e) {}
        });
      } catch (_e) {}
    }

    syncHostViewport();
    pullLiveStat(true);
    // 0ms 立即检查持久缓存并在首次导入时立即弹出预下载提示（不再人为延迟 450ms）
    if (isAurelianCardActive() && typeof maybeRunStartupPreload === 'function') {
      maybeRunStartupPreload();
    }
    setTimeout(() => pullLiveStat(true), 500);
    setTimeout(() => pullLiveStat(true), 1800);
  })(hw, doc);
})();
