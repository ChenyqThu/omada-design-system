/* ============================================================================
   Omada Deck Template · deck-interactions.js  ·  v2
   ----------------------------------------------------------------------------
   模板内置交互（自初始化，事件委托，静态标记不变）：
     · Tab 切换 + 底色滑块（.tab-bar / .tab / .tab-panel / 自动注入 .tab-slider）
     · 图表轮播（.carousel / .c-arrow / 自动生成 .pips / 方向性滑入滑出）
     · more/less 展开（.more-toggle[data-target][data-more][data-less] / .more-content）
     · 跳页（[data-goto]，1 起）
     · 悬浮提示 .tip 与下钻 .drill 升级到浏览器顶层 Popover（不被 overflow/transform 裁切）
     · 图片预览 lightbox（[data-lightbox-src] 或 已填充的 .cmp-imgs image-slot 点击放大）
   放在 deck-stage.js 之后引入即可。
   ========================================================================== */
(function () {
  'use strict';

  /* ---- Tab 切换 ---- */
  document.addEventListener('click', function (e) {
    var tab = e.target.closest('.tab'); if (!tab) return;
    var bar = tab.closest('.tab-bar'), section = tab.closest('section'); if (!bar || !section) return;
    var tabs = [].slice.call(bar.querySelectorAll('.tab'));
    var panels = [].slice.call(section.querySelectorAll('.tab-panel'));
    var i = tabs.indexOf(tab);
    tabs.forEach(function (t, k) { t.setAttribute('aria-selected', k === i ? 'true' : 'false'); });
    panels.forEach(function (p, k) { p.classList.toggle('is-active', k === i); });
    placeSlider(bar);
  });

  /* ---- Tab 底色滑块 ---- */
  function placeSlider(bar) {
    var slider = bar.querySelector('.tab-slider'), act = bar.querySelector('.tab[aria-selected="true"]');
    if (!slider || !act) return;
    slider.style.width = act.offsetWidth + 'px';
    slider.style.transform = 'translateX(' + act.offsetLeft + 'px)';
  }
  window.__placeTabSlider = placeSlider;
  function initSliders() {
    document.querySelectorAll('.tab-bar').forEach(function (bar) {
      if (!bar.querySelector('.tab-slider')) { var s = document.createElement('span'); s.className = 'tab-slider'; bar.insertBefore(s, bar.firstChild); }
      placeSlider(bar);
    });
  }
  function placeAll() { document.querySelectorAll('.tab-bar').forEach(placeSlider); }

  /* ---- 跳页 ---- */
  document.addEventListener('click', function (e) {
    var j = e.target.closest('[data-goto]'); if (!j) return;
    var stage = document.querySelector('deck-stage');
    if (stage && typeof stage.goTo === 'function') stage.goTo(parseInt(j.getAttribute('data-goto'), 10) - 1);
  });

  /* ---- 轮播：生成指示点 + ‹ › 循环 ---- */
  function initCarousels() {
    document.querySelectorAll('.carousel').forEach(function (car) {
      var box = car.querySelector('.pips'); if (!box || box.children.length) return;
      car.querySelectorAll('.c-item').forEach(function (it) {
        var s = document.createElement('span'); s.className = 'pip' + (it.classList.contains('is-on') ? ' is-on' : ''); box.appendChild(s);
      });
    });
  }
  document.addEventListener('click', function (e) {
    var btn = e.target.closest('.carousel .c-arrow'); if (!btn) return;
    var car = btn.closest('.carousel');
    var items = [].slice.call(car.querySelectorAll('.c-item')), pips = [].slice.call(car.querySelectorAll('.pip'));
    var cur = items.findIndex(function (el) { return el.classList.contains('is-on'); });
    var dir = parseInt(btn.getAttribute('data-dir'), 10) || 1;
    var next = (cur + dir + items.length) % items.length; if (next === cur) return;
    var enter = dir > 0 ? 'enter-next' : 'enter-prev', leave = dir > 0 ? 'leave-next' : 'leave-prev';
    items.forEach(function (el, k) {
      el.classList.remove('enter-next', 'enter-prev', 'leave-next', 'leave-prev');
      if (k === next) el.classList.add('is-on', enter);
      else if (k === cur) { el.classList.remove('is-on'); el.classList.add(leave); }
      else el.classList.remove('is-on');
    });
    pips.forEach(function (el, k) { el.classList.toggle('is-on', k === next); });
  });

  /* ---- more / less ---- */
  document.addEventListener('click', function (e) {
    var t = e.target.closest('.more-toggle'); if (!t) return;
    var tgt = document.getElementById(t.getAttribute('data-target'));
    var open = t.classList.toggle('is-open');
    if (tgt) tgt.classList.toggle('is-open', open);
    var lbl = t.querySelector('.mt-lbl');
    if (lbl) lbl.textContent = open ? (t.getAttribute('data-less') || '收起') : (t.getAttribute('data-more') || '展开');
  });

  /* ---- lightbox ---- */
  (function () {
    var lb = document.createElement('div'); lb.className = 'lightbox';
    lb.innerHTML = '<img alt="预览"><button class="lb-close" aria-label="关闭">\u00d7</button>';
    document.body.appendChild(lb);
    var lbImg = lb.querySelector('img');
    function close() { lb.classList.remove('is-open'); lbImg.removeAttribute('src'); }
    lb.addEventListener('click', close);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
    document.addEventListener('click', function (e) {
      var chip = e.target.closest && e.target.closest('[data-lightbox-src]'); if (!chip) return;
      e.preventDefault(); e.stopPropagation(); lbImg.src = chip.getAttribute('data-lightbox-src'); lb.classList.add('is-open');
    }, true);
    document.addEventListener('click', function (e) {
      var slot = e.target.closest && e.target.closest('.cmp-imgs image-slot'); if (!slot || !slot.hasAttribute('data-filled')) return;
      var img = slot.shadowRoot && slot.shadowRoot.querySelector('img[part="image"]'); var src = img && img.getAttribute('src'); if (!src) return;
      e.preventDefault(); e.stopPropagation(); lbImg.src = src; lb.classList.add('is-open');
    }, true);
  })();

  /* ---- 顶层 Popover 定位（tip / drill 共用） ---- */
  var POP_SUPPORTED = typeof HTMLElement !== 'undefined' && HTMLElement.prototype && typeof HTMLElement.prototype.showPopover === 'function';
  function place(pop, trig) {
    var r = trig.getBoundingClientRect(); if (!r.width) return;
    var k = trig.offsetWidth ? (r.width / trig.offsetWidth) : 1;
    pop.style.transform = 'none'; pop.style.left = '0px'; pop.style.top = '0px'; pop.style.bottom = 'auto';
    var sw = pop.offsetWidth * k, sh = pop.offsetHeight * k, gap = 10 * k;
    var top = (r.top - sh - gap) > 8 ? (r.top - sh - gap) : (r.bottom + gap);
    top = Math.max(8, Math.min(top, window.innerHeight - sh - 8));
    var left = r.left + r.width / 2 - sw / 2; left = Math.max(8, Math.min(left, window.innerWidth - sw - 8));
    pop.style.transformOrigin = 'top left'; pop.style.transform = 'scale(' + k + ')'; pop.style.left = left + 'px'; pop.style.top = top + 'px';
  }

  /* tip：hover / focus 顶层 */
  function initTips() {
    if (!POP_SUPPORTED) return; var uid = 0, open = [];
    function hideAll() { open.slice().forEach(function (p) { try { p.hidePopover(); } catch (e) {} }); open = []; }
    document.querySelectorAll('.tip').forEach(function (tip) {
      var pop = tip.querySelector('.tip-pop'), trig = tip.querySelector('.tip-i') || tip;
      if (!pop || typeof pop.showPopover !== 'function') return;
      pop.setAttribute('popover', 'manual'); if (!pop.id) pop.id = 'tip-pop-' + (++uid);
      function show() { open.forEach(function (p) { if (p !== pop) { try { p.hidePopover(); } catch (e) {} } }); open = []; try { pop.showPopover(); open.push(pop); } catch (e) {} place(pop, trig); }
      function hide() { try { pop.hidePopover(); } catch (e) {} open = open.filter(function (p) { return p !== pop; }); }
      tip.addEventListener('mouseenter', show); tip.addEventListener('mouseleave', hide);
      tip.addEventListener('focusin', show); tip.addEventListener('focusout', hide);
    });
    var stage = document.querySelector('deck-stage'); if (stage) stage.addEventListener('slidechange', hideAll);
    window.addEventListener('resize', hideAll);
  }

  /* drill：hover 顶层（带小延时）；不支持 popover 时回退点击 CSS 展开 */
  function initDrills() {
    if (POP_SUPPORTED) {
      var uid = 0, cur = null, timer = null;
      document.querySelectorAll('.drill').forEach(function (d) {
        var pop = d.querySelector('.drill-pop'), trig = d.querySelector('.drill-btn') || d;
        if (!pop || typeof pop.showPopover !== 'function') return;
        pop.setAttribute('popover', 'manual'); if (!pop.id) pop.id = 'drill-pop-' + (++uid);
        function show() { clearTimeout(timer); if (cur && cur !== pop) { try { cur.hidePopover(); } catch (e) {} } cur = pop; try { pop.showPopover(); } catch (e) {} place(pop, trig); }
        function hide() { clearTimeout(timer); timer = setTimeout(function () { try { pop.hidePopover(); } catch (e) {} if (cur === pop) cur = null; }, 140); }
        d.addEventListener('mouseenter', show); d.addEventListener('mouseleave', hide);
        d.addEventListener('focusin', show); d.addEventListener('focusout', hide);
        pop.addEventListener('mouseenter', function () { clearTimeout(timer); }); pop.addEventListener('mouseleave', hide);
      });
      var stage = document.querySelector('deck-stage'); function hc() { if (cur) { try { cur.hidePopover(); } catch (e) {} cur = null; } }
      if (stage) stage.addEventListener('slidechange', hc); window.addEventListener('resize', hc);
    } else {
      document.addEventListener('click', function (e) {
        var close = e.target.closest('.drill-close'); if (close) { close.closest('.drill').classList.remove('is-open'); return; }
        var btn = e.target.closest('.drill-btn');
        if (btn) { btn.closest('.drill').classList.toggle('is-open'); return; }
        if (!e.target.closest('.drill-pop')) document.querySelectorAll('.drill.is-open').forEach(function (o) { o.classList.remove('is-open'); });
      });
    }
  }

  /* ---- 启动 ---- */
  function boot() {
    initSliders(); initCarousels(); initTips(); initDrills();
    requestAnimationFrame(placeAll);
    var stage = document.querySelector('deck-stage');
    if (stage) stage.addEventListener('slidechange', function () { requestAnimationFrame(placeAll); });
    window.addEventListener('resize', placeAll);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
