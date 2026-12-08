/* ============================================================================
   Omada Deck Template · deck-tweaks.js  ·  v2（可切换层引擎）
   ----------------------------------------------------------------------------
   无状态、配置驱动。每份 deck 在页内提供默认值（用 EDITMODE 注释块包裹，见页面示例）+ 词典，然后：

     <script src="template-v2/deck-tweaks.js"></script>
     <script>
       // TWEAK_DEFAULTS 需用 EDITMODE-BEGIN / EDITMODE-END 注释包裹，宿主据此持久化到页内
       const TWEAK_DEFAULTS = { theme:"auto", accent:"green", density:"standard",
                                fontScale:"standard", lang:"zh", motion:true };
       DeckTweaks.init({
         defaults: TWEAK_DEFAULTS,
         i18n: { dict: { "交付 & 达成":"Delivery & Results" },          // 结构性文字词典
                 extra: [ ['section[data-layout="L11"] .h-title', "EN html"] ] }  // 带标记长句(可选)
       });
     </script>

   能力：亮暗(auto/light/dark) · 强调色 · 紧凑度 · 字号 · 语言(中/EN) · 入场动画。
   通过 <html data-*> 驱动 deck-tweaks.css；广播 tweakchange 供 deck-stage 缩略图同步；
   变更经宿主 __edit_mode_set_keys 持久化回页内 EDITMODE 块（故引擎本身无状态）。
   i18n：结构性文字走词典(textContent，叶子节点)；带标记长句用 [data-en] 或 extra(选择器→EN html)。
        词典未命中的文字优雅保留原文。语言控件仅当提供了 i18n 才出现。
   ========================================================================== */
(function () {
  'use strict';

  var DEFAULT_ACCENTS = [
    { value: 'green', color: '#00A870', label: 'Omada 绿' },
    { value: 'teal',  color: '#0E8C8C', label: '青' },
    { value: 'blue',  color: '#2F6DE0', label: '蓝' },
    { value: 'indigo',color: '#6D5AE0', label: '靛' }
  ];
  var DEFAULT_I18N_SEL = [
    '.chrome > div:first-child', '.head > .kicker', '.body-center > .kicker',
    '.h-title', '.h-hero', '.head > .lead', '.body-center > .lead',
    '.tab', '.tag', '.pri', '.callout-lbl', '.hub-kick', '.hub-base .hb-lbl', '.badge'
  ].join(', ');

  var cfg, state, mq;
  var textEls = [], htmlEls = [], LOOKUP = {};
  var norm = function (s) { return (s || '').replace(/\s+/g, '').trim(); };

  // ---------- i18n ----------
  function initI18n() {
    if (!cfg.i18n) return;
    Object.keys(cfg.i18n.dict || {}).forEach(function (k) { LOOKUP[norm(k)] = cfg.i18n.dict[k]; });
    document.querySelectorAll('[data-en]').forEach(function (el) {
      htmlEls.push({ el: el, zh: el.innerHTML, en: el.getAttribute('data-en') });
    });
    (cfg.i18n.extra || []).forEach(function (pair) {
      var el = document.querySelector(pair[0]);
      if (el && !el.hasAttribute('data-en')) htmlEls.push({ el: el, zh: el.innerHTML, en: pair[1] });
    });
    document.querySelectorAll(cfg.i18n.selector || DEFAULT_I18N_SEL).forEach(function (el) {
      if (el.hasAttribute('data-en') || el.children.length) return;   // 只翻叶子
      textEls.push({ el: el, zh: el.textContent });
    });
  }
  function applyLang(lang) {
    if (!cfg.i18n) return;
    var en = lang === 'en';
    htmlEls.forEach(function (o) { o.el.innerHTML = en ? o.en : o.zh; });
    textEls.forEach(function (o) {
      if (en) { var t = LOOKUP[norm(o.zh)]; o.el.textContent = (t != null) ? t : o.zh; }
      else o.el.textContent = o.zh;
    });
    document.documentElement.setAttribute('lang', en ? 'en' : 'zh-CN');
    requestAnimationFrame(function () {
      if (window.__placeTabSlider) document.querySelectorAll('.tab-bar').forEach(function (b) { window.__placeTabSlider(b); });
    });
  }
  function applyLogos(theme) {
    if (cfg.logoSwap === false) return;
    var dark = theme === 'dark';
    document.querySelectorAll('.foot .wordmark img').forEach(function (img) {
      var onInk = !!img.closest('.pg-ink');
      var base = img.getAttribute('data-logo') || 'assets/omada-logo.svg';
      var darkLogo = img.getAttribute('data-logo-dark') || 'assets/omada-logo-dark.svg';
      img.setAttribute('src', (dark || onInk) ? darkLogo : base);
    });
  }

  // ---------- apply ----------
  function effectiveTheme() {
    if (state.theme === 'auto') return (mq && mq.matches) ? 'dark' : 'light';
    return state.theme;
  }
  function apply() {
    var de = document.documentElement, th = effectiveTheme();
    de.setAttribute('data-theme', th);
    de.setAttribute('data-density', state.density);
    de.setAttribute('data-accent', state.accent);
    de.setAttribute('data-fontscale', state.fontScale);
    de.setAttribute('data-motion', state.motion ? 'on' : 'off');
    applyLang(state.lang);
    applyLogos(th);
    try { window.dispatchEvent(new CustomEvent('tweakchange', { detail: {} })); } catch (e) {}
  }
  function setTweak(key, val) {
    state[key] = val;
    apply();
    var edits = {}; edits[key] = val;
    try { window.parent.postMessage({ type: '__edit_mode_set_keys', edits: edits }, '*'); } catch (e) {}
    renderControls();
  }

  // ---------- panel ----------
  var PANEL_CSS =
    ".twk-panel{position:fixed;right:16px;bottom:16px;z-index:2147483646;width:264px;max-height:calc(100vh - 32px);display:flex;flex-direction:column;transform:scale(var(--dc-inv-zoom,1));transform-origin:bottom right;background:rgba(250,249,247,.82);color:#29261b;-webkit-backdrop-filter:blur(24px) saturate(160%);backdrop-filter:blur(24px) saturate(160%);border:.5px solid rgba(255,255,255,.6);border-radius:14px;box-shadow:0 1px 0 rgba(255,255,255,.5) inset,0 12px 40px rgba(0,0,0,.22);font:11.5px/1.4 ui-sans-serif,system-ui,-apple-system,'PingFang SC',sans-serif;overflow:hidden}" +
    ".twk-hd{display:flex;align-items:center;justify-content:space-between;padding:10px 8px 10px 14px;cursor:move;user-select:none}.twk-hd b{font-size:12px;font-weight:600}" +
    ".twk-x{appearance:none;border:0;background:transparent;color:rgba(41,38,27,.5);width:22px;height:22px;border-radius:6px;cursor:pointer;font-size:13px}.twk-x:hover{background:rgba(0,0,0,.06);color:#29261b}" +
    ".twk-body{padding:2px 14px 14px;display:flex;flex-direction:column;gap:9px;overflow-y:auto;min-height:0;scrollbar-width:thin;scrollbar-color:rgba(0,0,0,.15) transparent}" +
    ".twk-sect{font-size:10px;font-weight:600;letter-spacing:.05em;text-transform:uppercase;color:rgba(41,38,27,.45);padding:8px 0 0}.twk-sect:first-child{padding-top:0}" +
    ".twk-row{display:flex;flex-direction:column;gap:5px}.twk-row-h{flex-direction:row;align-items:center;justify-content:space-between;gap:10px}" +
    ".twk-lbl{display:flex;justify-content:space-between;align-items:baseline;color:rgba(41,38,27,.72)}.twk-lbl>span:first-child{font-weight:500}" +
    ".twk-seg{position:relative;display:flex;padding:2px;border-radius:8px;background:rgba(0,0,0,.06);user-select:none}" +
    ".twk-seg-thumb{position:absolute;top:2px;bottom:2px;border-radius:6px;background:rgba(255,255,255,.95);box-shadow:0 1px 2px rgba(0,0,0,.14);transition:left .16s cubic-bezier(.3,.7,.4,1),width .16s}" +
    ".twk-seg button{appearance:none;position:relative;z-index:1;flex:1;border:0;background:transparent;color:inherit;font:inherit;font-weight:500;min-height:23px;border-radius:6px;cursor:pointer;padding:4px}.twk-seg button[aria-checked=true]{font-weight:600}" +
    ".twk-toggle{position:relative;width:32px;height:18px;border:0;border-radius:999px;background:rgba(0,0,0,.15);transition:background .15s;cursor:pointer;padding:0}.twk-toggle[data-on='1']{background:#34c759}" +
    ".twk-toggle i{position:absolute;top:2px;left:2px;width:14px;height:14px;border-radius:50%;background:#fff;box-shadow:0 1px 2px rgba(0,0,0,.25);transition:transform .15s}.twk-toggle[data-on='1'] i{transform:translateX(14px)}" +
    ".twk-chips{display:flex;gap:6px}.twk-chip{position:relative;appearance:none;flex:1;min-width:0;height:30px;padding:0;border:0;border-radius:7px;overflow:hidden;cursor:pointer;box-shadow:0 0 0 .5px rgba(0,0,0,.12),0 1px 2px rgba(0,0,0,.06);transition:transform .12s,box-shadow .12s}" +
    ".twk-chip:hover{transform:translateY(-1px)}.twk-chip[data-on='1']{box-shadow:0 0 0 1.5px rgba(0,0,0,.82),0 2px 6px rgba(0,0,0,.16)}.twk-chip svg{position:absolute;top:50%;left:50%;width:14px;height:14px;transform:translate(-50%,-50%);filter:drop-shadow(0 1px 1px rgba(0,0,0,.35))}";

  var panel = null, controls = [], pos = { x: 16, y: 16 };
  function el(t, c) { var e = document.createElement(t); if (c) e.className = c; return e; }

  function segmented(label, opts, getVal, onPick) {
    var row = el('div', 'twk-row'); var lbl = el('div', 'twk-lbl'); lbl.innerHTML = '<span>' + label + '</span>'; row.appendChild(lbl);
    var seg = el('div', 'twk-seg'); var thumb = el('div', 'twk-seg-thumb'); seg.appendChild(thumb);
    var btns = opts.map(function (o) { var b = el('button'); b.type = 'button'; b.textContent = o.label; b.addEventListener('click', function () { onPick(o.value); }); seg.appendChild(b); return b; });
    row.appendChild(seg);
    function update() {
      var v = getVal(), i = opts.map(function (o) { return o.value; }).indexOf(v); if (i < 0) i = 0; var n = opts.length;
      thumb.style.left = 'calc(2px + ' + i + ' * (100% - 4px) / ' + n + ')'; thumb.style.width = 'calc((100% - 4px) / ' + n + ')';
      btns.forEach(function (b, k) { b.setAttribute('aria-checked', opts[k].value === v ? 'true' : 'false'); });
    }
    return { root: row, update: update };
  }
  function toggle(label, getVal, onToggle) {
    var row = el('div', 'twk-row twk-row-h'); var lbl = el('div', 'twk-lbl'); lbl.innerHTML = '<span>' + label + '</span>'; row.appendChild(lbl);
    var btn = el('button', 'twk-toggle'); btn.type = 'button'; btn.setAttribute('role', 'switch'); btn.innerHTML = '<i></i>';
    btn.addEventListener('click', function () { onToggle(!getVal()); }); row.appendChild(btn);
    return { root: row, update: function () { btn.setAttribute('data-on', getVal() ? '1' : '0'); btn.setAttribute('aria-checked', getVal() ? 'true' : 'false'); } };
  }
  var CHECK = '<svg viewBox="0 0 14 14"><path d="M3 7.2 5.8 10 11 4.2" fill="none" stroke="#fff" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  function chips(label, opts, getVal, onPick) {
    var row = el('div', 'twk-row'); var lbl = el('div', 'twk-lbl'); lbl.innerHTML = '<span>' + label + '</span>'; row.appendChild(lbl);
    var wrap = el('div', 'twk-chips');
    var btns = opts.map(function (o) { var b = el('button', 'twk-chip'); b.type = 'button'; b.title = o.label; b.style.background = o.color; b.innerHTML = CHECK; b.addEventListener('click', function () { onPick(o.value); }); wrap.appendChild(b); return b; });
    row.appendChild(wrap);
    return { root: row, update: function () { var v = getVal(); btns.forEach(function (b, k) { var on = opts[k].value === v; b.setAttribute('data-on', on ? '1' : '0'); b.querySelector('svg').style.display = on ? 'block' : 'none'; }); } };
  }
  function renderControls() { controls.forEach(function (c) { c.update(); }); }

  function clampPanel() {
    if (!panel) return; var w = panel.offsetWidth, h = panel.offsetHeight;
    pos.x = Math.min(Math.max(16, pos.x), Math.max(16, window.innerWidth - w - 16));
    pos.y = Math.min(Math.max(16, pos.y), Math.max(16, window.innerHeight - h - 16));
    panel.style.right = pos.x + 'px'; panel.style.bottom = pos.y + 'px';
  }
  function startDrag(e) {
    if (e.target.closest('.twk-x')) return;
    var sx = e.clientX, sy = e.clientY, r = panel.getBoundingClientRect(), sr = window.innerWidth - r.right, sb = window.innerHeight - r.bottom;
    function mv(ev) { pos.x = sr - (ev.clientX - sx); pos.y = sb - (ev.clientY - sy); clampPanel(); }
    function up() { window.removeEventListener('mousemove', mv); window.removeEventListener('mouseup', up); }
    window.addEventListener('mousemove', mv); window.addEventListener('mouseup', up); e.preventDefault();
  }

  function buildPanel() {
    var st = el('style'); st.textContent = PANEL_CSS; document.head.appendChild(st);
    panel = el('div', 'twk-panel'); panel.setAttribute('data-omelette-chrome', ''); panel.style.display = 'none';
    var hd = el('div', 'twk-hd'); hd.innerHTML = '<b>' + (cfg.panelTitle || 'Tweaks') + '</b>';
    var x = el('button', 'twk-x'); x.type = 'button'; x.setAttribute('aria-label', '关闭'); x.textContent = '✕'; x.addEventListener('click', dismiss); hd.appendChild(x);
    hd.addEventListener('mousedown', startDrag); panel.appendChild(hd);
    var body = el('div', 'twk-body');
    function sect(t) { var s = el('div', 'twk-sect'); s.textContent = t; body.appendChild(s); }
    controls = [];
    sect('外观 · Appearance');
    var cTheme = segmented('主题 Theme', [{ value: 'auto', label: '跟随' }, { value: 'light', label: '浅色' }, { value: 'dark', label: '深色' }], function () { return state.theme; }, function (v) { setTweak('theme', v); });
    body.appendChild(cTheme.root); controls.push(cTheme);
    if (cfg.accents !== false) {
      var cAccent = chips('强调色 Accent', cfg.accents || DEFAULT_ACCENTS, function () { return state.accent; }, function (v) { setTweak('accent', v); });
      body.appendChild(cAccent.root); controls.push(cAccent);
    }
    sect('排版 · Layout');
    var cDensity = segmented('紧凑度 Density', [{ value: 'loose', label: '宽松' }, { value: 'standard', label: '标准' }, { value: 'compact', label: '紧凑' }], function () { return state.density; }, function (v) { setTweak('density', v); });
    var cFont = segmented('字号 Font', [{ value: 'small', label: '近看' }, { value: 'standard', label: '标准' }, { value: 'large', label: '投屏' }], function () { return state.fontScale; }, function (v) { setTweak('fontScale', v); });
    body.appendChild(cDensity.root); body.appendChild(cFont.root); controls.push(cDensity, cFont);
    sect('语言 · 动效');
    if (cfg.i18n) {
      var cLang = segmented('语言 Language', [{ value: 'zh', label: '中文' }, { value: 'en', label: 'EN' }], function () { return state.lang; }, function (v) { setTweak('lang', v); });
      body.appendChild(cLang.root); controls.push(cLang);
    }
    var cMotion = toggle('入场动画 Motion', function () { return state.motion; }, function (v) { setTweak('motion', v); });
    body.appendChild(cMotion.root); controls.push(cMotion);
    panel.appendChild(body); document.body.appendChild(panel); renderControls();
  }

  function openPanel() { if (!panel) return; panel.style.display = 'flex'; clampPanel(); renderControls(); requestAnimationFrame(renderControls); }
  function closePanel() { if (panel) panel.style.display = 'none'; }
  function dismiss() { closePanel(); try { window.parent.postMessage({ type: '__edit_mode_dismissed' }, '*'); } catch (e) {} }
  window.addEventListener('message', function (e) {
    var t = e && e.data && e.data.type;
    if (t === '__activate_edit_mode') openPanel(); else if (t === '__deactivate_edit_mode') closePanel();
  });

  function boot() {
    initI18n(); apply(); buildPanel();
    try { window.parent.postMessage({ type: '__edit_mode_available' }, '*'); } catch (e) {}
  }

  window.DeckTweaks = {
    init: function (options) {
      cfg = options || {};
      state = Object.assign({ theme: 'auto', accent: 'green', density: 'standard', fontScale: 'standard', lang: 'zh', motion: true }, cfg.defaults || {});
      mq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
      if (mq) { var onMq = function () { if (state.theme === 'auto') apply(); }; if (mq.addEventListener) mq.addEventListener('change', onMq); else if (mq.addListener) mq.addListener(onMq); }
      if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
    },
    set: setTweak,
    get: function () { return Object.assign({}, state); }
  };
})();
