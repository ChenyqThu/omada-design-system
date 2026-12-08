/* ============================================================================
   Omada Design System v4.1.0 · adapters/timeline/omada-timeline.js
   Zero-dependency 4-Track Cost-Based Best-Fit + Smart Axis-Break Timeline.
   Ported from radar-compare/src/components/versionTimeline/layoutUtils.ts
   and aligned 100% with Omada Editorial Tokens & WCAG 2.1 AA accessibility.
   ============================================================================ */
(function (global) {
  'use strict';
  var doc = global.document;
  var O = (global.Omada = global.Omada || {});

  // Layout & Axis-Break constants (ported from radar-compare layoutUtils.ts)
  var MIN_GAP_PIXELS = 400;
  var MIN_GAP_RATIO = 0.15;
  var BREAK_SPACING = 96;
  var MIN_DOT_DIST_PX = 12;
  var MIN_EVENT_SPACING = 28;
  var CARD_WIDTH_PX = 216;
  var CARD_TAIL_PADDING = 130;
  var EDGE_PADDING = 52;
  var START_OFFSET = 120;
  var END_OFFSET = 120;

  var COEFF_LAYER = 800;
  var COEFF_ZIGZAG = 50;
  var GAP_SAFE_PX = 10;
  var COST_CROWD = 200;
  var OVERLAP_BASE = 1000;
  var OVERLAP_COEFF = 30000;
  var CONNECTOR_OBSTRUCTION_THRESHOLD = 40;
  var CONNECTOR_OBSTRUCTION_PENALTY = 500;

  var PARALLEL_TRACKS = 2.5;
  var OVERLAP_TOLERANCE = 0.7;
  var BASE_MIN_ZOOM = 20;
  var BASE_MAX_ZOOM = 300;

  var CHART_TOKENS = ['--chart-1', '--chart-2', '--chart-3', '--chart-4', '--chart-6', '--chart-7', '--chart-5', '--chart-8'];
  var DEFAULT_TYPES = {
    major: { label: 'Major Release', colorToken: '--chart-1', order: 0 },
    architecture: { label: 'Architecture', colorToken: '--chart-2', order: 1 },
    hardware: { label: 'Hardware', colorToken: '--chart-3', order: 2 },
    ai: { label: 'AI / Automation', colorToken: '--chart-4', order: 3 },
    security: { label: 'Security', colorToken: '--chart-6', order: 4 },
    milestone: { label: 'Milestone', colorToken: '--chart-7', order: 5 },
    minor: { label: 'Minor Release', colorToken: '--chart-2', order: 6 },
    patch: { label: 'Patch', colorToken: '--chart-8', order: 7 },
  };
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var TRACKS = [
    { id: 0, position: 'top', layer: 0 },
    { id: 1, position: 'bottom', layer: 0 },
    { id: 2, position: 'top', layer: 1 },
    { id: 3, position: 'bottom', layer: 1 },
  ];

  function el(tag, cls, text) {
    var node = doc.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = String(text);
    return node;
  }

  function toDecimalYear(ev) {
    return ev.year + (ev.month ? (ev.month - 1) / 12 : 0.5);
  }

  function formatDate(year, month) {
    if (month && month >= 1 && month <= 12) return MONTHS[month - 1] + ' ' + year;
    return String(year);
  }

  function normalize(raw) {
    if (!raw || typeof raw !== 'object') throw new Error('Timeline seed must be a JSON object');
    var info = raw.info && typeof raw.info === 'object' ? raw.info : {};
    var rawTypes = info.eventTypes || raw.eventTypes || {};
    var eventTypes = {};

    var typeIdx = 0;
    Object.keys(rawTypes).forEach(function (key) {
      var cfg = rawTypes[key] || {};
      var tok = cfg.colorToken && /^--[\w-]+$/.test(cfg.colorToken)
        ? cfg.colorToken
        : (DEFAULT_TYPES[key] ? DEFAULT_TYPES[key].colorToken : CHART_TOKENS[typeIdx % CHART_TOKENS.length]);
      eventTypes[key] = {
        label: String(cfg.label || key),
        colorToken: tok,
        order: cfg.order != null ? Number(cfg.order) : typeIdx,
      };
      typeIdx += 1;
    });

    var events = (raw.events || []).map(function (ev, idx) {
      var t = String(ev.type || 'milestone');
      if (!eventTypes[t]) {
        eventTypes[t] = DEFAULT_TYPES[t]
          ? Object.assign({}, DEFAULT_TYPES[t])
          : { label: t, colorToken: CHART_TOKENS[typeIdx++ % CHART_TOKENS.length], order: typeIdx };
      }
      return {
        id: String(ev.id || 'ev-' + idx),
        year: Number(ev.year),
        month: ev.month != null ? Number(ev.month) : undefined,
        title: String(ev.title || ''),
        description: ev.description ? String(ev.description) : '',
        type: t,
        tags: Array.isArray(ev.tags) ? ev.tags.map(String) : [],
        highlight: Array.isArray(ev.highlight) ? ev.highlight.map(String) : [],
      };
    });

    return {
      schemaVersion: 1,
      info: {
        title: String(info.title || raw.name || 'Product Evolution Timeline'),
        company: info.company ? String(info.company) : '',
        subtitle: info.subtitle ? String(info.subtitle) : '',
      },
      eventTypes: eventTypes,
      events: events,
    };
  }

  function validate(raw) {
    var errors = [];
    try {
      var seed = normalize(raw);
      if (!seed.events.length) errors.push('Timeline requires at least 1 event');
      var seen = {};
      seed.events.forEach(function (ev) {
        if (seen[ev.id]) errors.push('Duplicate event id: ' + ev.id);
        seen[ev.id] = true;
        if (!Number.isFinite(ev.year) || ev.year < 1970 || ev.year > 2100) {
          errors.push('Event "' + ev.id + '" has invalid year: ' + ev.year);
        }
        if (ev.month != null && (!Number.isFinite(ev.month) || ev.month < 1 || ev.month > 12)) {
          errors.push('Event "' + ev.id + '" has invalid month: ' + ev.month);
        }
        if (!ev.title.trim()) errors.push('Event "' + ev.id + '" missing title');
      });
      return { ok: errors.length === 0, errors: errors, seed: seed };
    } catch (e) {
      return { ok: false, errors: [e.message] };
    }
  }

  function calculateZoomBounds(events, containerWidth) {
    var reserved = EDGE_PADDING * 2 + START_OFFSET + END_OFFSET;
    var availableWidth = Math.max(120, containerWidth - reserved);
    var count = Math.max(1, events.length);
    var naturalWidth = Math.max(CARD_WIDTH_PX, (count / PARALLEL_TRACKS) * CARD_WIDTH_PX);
    var minVisibleRatio = 1 - OVERLAP_TOLERANCE;
    var limitWidth = Math.max(CARD_WIDTH_PX * minVisibleRatio, (count / PARALLEL_TRACKS) * (CARD_WIDTH_PX * minVisibleRatio));
    var fitZoom = Math.round((availableWidth / naturalWidth) * 100);
    var limitZoom = Math.round((limitWidth / naturalWidth) * 100);
    var minZoom = Math.max(BASE_MIN_ZOOM, limitZoom);
    var maxZoom = BASE_MAX_ZOOM;
    var perfectZoom = Math.max(minZoom, fitZoom >= 100 ? Math.min(fitZoom, 140) : 100);
    return {
      minZoom: minZoom,
      maxZoom: maxZoom,
      perfectZoom: perfectZoom,
      fitZoom: Math.max(minZoom, Math.min(maxZoom, fitZoom)),
      naturalWidth: naturalWidth,
      availableWidth: availableWidth,
    };
  }

  function getActiveRanges(events, pixelsPerYear, containerWidth) {
    if (!events.length) return [];
    var times = events.map(toDecimalYear);
    var unique = Array.from(new Set(times)).sort(function (a, b) { return a - b; });
    var totalSpan = unique[unique.length - 1] - unique[0];
    if (totalSpan === 0) return [{ start: unique[0], end: unique[0] }];
    var estimatedWidth = totalSpan * pixelsPerYear;
    if (estimatedWidth <= containerWidth) return [{ start: unique[0], end: unique[unique.length - 1] }];

    var ranges = [];
    var curStart = unique[0];
    var curEnd = unique[0];
    for (var i = 1; i < unique.length; i += 1) {
      var t = unique[i];
      var diff = t - curEnd;
      var pxGap = diff * pixelsPerYear;
      var ratio = diff / totalSpan;
      if (pxGap >= MIN_GAP_PIXELS && ratio >= MIN_GAP_RATIO) {
        ranges.push({ start: curStart, end: curEnd });
        curStart = t;
        curEnd = t;
      } else {
        curEnd = t;
      }
    }
    ranges.push({ start: curStart, end: curEnd });
    return ranges;
  }

  function generateTimeSegments(events, pixelsPerYear, enableBreaks, containerWidth) {
    if (!events.length) return { segments: [], totalWidth: 0 };
    var times = events.map(toDecimalYear);
    var ranges = enableBreaks
      ? getActiveRanges(events, pixelsPerYear, containerWidth)
      : [{ start: Math.min.apply(null, times), end: Math.max.apply(null, times) }];

    var segments = [];
    var currentPixel = 0;
    ranges.forEach(function (range, idx) {
      if (idx > 0) {
        var prev = ranges[idx - 1];
        segments.push({
          startYear: prev.end,
          endYear: range.start,
          pixelStart: currentPixel,
          pixelWidth: BREAK_SPACING,
          scale: 0,
          type: 'break',
        });
        currentPixel += BREAK_SPACING;
      }
      var span = range.end - range.start;
      var inRange = events.filter(function (ev) {
        var t = toDecimalYear(ev);
        return t >= range.start - 1e-6 && t <= range.end + 1e-6;
      });
      var validSpan = Math.max(0.001, span);
      var naturalW = validSpan * pixelsPerYear;
      var requiredW = span > 0 && inRange.length > 1
        ? (inRange.length - 0.5) * MIN_EVENT_SPACING
        : (span > 0 ? MIN_EVENT_SPACING : 0);
      var finalW = Math.max(naturalW, requiredW);
      segments.push({
        startYear: range.start,
        endYear: range.end,
        pixelStart: currentPixel,
        pixelWidth: finalW,
        scale: finalW / validSpan,
        type: 'continuous',
      });
      currentPixel += finalW;
    });

    return { segments: segments, totalWidth: currentPixel };
  }

  function mapDateToPixel(year, month, config) {
    var t = year + (month ? (month - 1) / 12 : 0.5);
    var seg = config.segments.find(function (s) {
      return s.type === 'continuous' && t >= s.startYear - 1e-6 && t <= s.endYear + 1e-6;
    });
    if (!seg) {
      var br = config.segments.find(function (s) {
        return s.type === 'break' && t >= s.startYear && t <= s.endYear;
      });
      if (br) return br.pixelStart + BREAK_SPACING / 2;
      if (!config.segments.length || t < config.segments[0].startYear) return 0;
      var last = config.segments[config.segments.length - 1];
      return last.pixelStart + last.pixelWidth;
    }
    return seg.pixelStart + (t - seg.startYear) * seg.scale;
  }

  function computeLayout(events, pixelsPerYear, enableBreaks, containerWidth) {
    var timeScale = generateTimeSegments(events, pixelsPerYear, enableBreaks, containerWidth);
    var positioned = events.map(function (ev) {
      var px = mapDateToPixel(ev.year, ev.month, timeScale);
      return Object.assign({}, ev, { pixelOriginal: px, pixelAdjusted: px });
    });
    positioned.sort(function (a, b) { return a.pixelOriginal - b.pixelOriginal; });

    for (var i = 1; i < positioned.length; i += 1) {
      var prev = positioned[i - 1];
      var curr = positioned[i];
      var isDiff = Math.abs(toDecimalYear(curr) - toDecimalYear(prev)) > 0.001;
      if (isDiff && curr.pixelAdjusted - prev.pixelAdjusted < MIN_DOT_DIST_PX) {
        curr.pixelAdjusted = prev.pixelAdjusted + MIN_DOT_DIST_PX;
      }
    }

    var lastEv = positioned[positioned.length - 1];
    var finalEventsWidth = lastEv
      ? Math.max(timeScale.totalWidth, lastEv.pixelAdjusted + CARD_TAIL_PADDING)
      : timeScale.totalWidth;

    var occupancy = [[], [], [], []];
    var lastPos = null;
    var layoutEvents = [];
    var usesLayer1 = false;

    positioned.forEach(function (ev) {
      var center = ev.pixelAdjusted;
      var start = center - CARD_WIDTH_PX / 2;
      var end = center + CARD_WIDTH_PX / 2;
      var bestId = 0;
      var minCost = Infinity;

      TRACKS.forEach(function (track) {
        var occList = occupancy[track.id];
        var cost = track.layer * COEFF_LAYER;
        if (lastPos && track.position === lastPos) cost += COEFF_ZIGZAG;

        var maxOverlap = 0;
        var minGap = Infinity;
        occList.forEach(function (occ) {
          var ovStart = Math.max(start, occ.start);
          var ovEnd = Math.min(end, occ.end);
          if (ovEnd > ovStart) {
            var ratio = (ovEnd - ovStart) / CARD_WIDTH_PX;
            if (ratio > maxOverlap) maxOverlap = ratio;
          } else {
            var gap = start - occ.end;
            if (gap >= 0 && gap < minGap) minGap = gap;
          }
        });

        if (maxOverlap === 0 && minGap >= 0 && minGap <= GAP_SAFE_PX) cost += COST_CROWD;
        if (maxOverlap > 0) cost += OVERLAP_BASE + OVERLAP_COEFF * maxOverlap * maxOverlap;

        if (track.layer === 1) {
          var innerId = track.position === 'top' ? 0 : 1;
          var obstruct = occupancy[innerId].find(function (occ) { return center >= occ.start && center <= occ.end; });
          if (obstruct) {
            var obsCenter = (obstruct.start + obstruct.end) / 2;
            if (Math.abs(center - obsCenter) < CONNECTOR_OBSTRUCTION_THRESHOLD) {
              cost += CONNECTOR_OBSTRUCTION_PENALTY;
            }
          }
        }

        if (cost < minCost) {
          minCost = cost;
          bestId = track.id;
        }
      });

      var chosen = TRACKS[bestId];
      if (chosen.layer === 1) usesLayer1 = true;
      occupancy[bestId].push({ start: start, end: end });
      lastPos = chosen.position;
      layoutEvents.push(Object.assign({}, ev, {
        position: chosen.position,
        layer: chosen.layer,
        xPx: EDGE_PADDING + START_OFFSET + center,
      }));
    });

    var totalCanvasWidth = EDGE_PADDING * 2 + START_OFFSET + finalEventsWidth + END_OFFSET;
    return {
      layoutEvents: layoutEvents,
      segments: timeScale.segments,
      eventsWidth: finalEventsWidth,
      totalWidth: totalCanvasWidth,
      usesLayer1: usesLayer1,
      breakCount: timeScale.segments.filter(function (s) { return s.type === 'break'; }).length,
    };
  }

  function appendHighlightedText(parent, text, highlights) {
    if (!highlights || !highlights.length) {
      parent.appendChild(doc.createTextNode(text));
      return;
    }
    var escaped = highlights
      .filter(Boolean)
      .map(function (k) { return k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); });
    if (!escaped.length) {
      parent.appendChild(doc.createTextNode(text));
      return;
    }
    var re = new RegExp('(' + escaped.join('|') + ')', 'gi');
    var parts = text.split(re);
    parts.forEach(function (part) {
      if (!part) return;
      if (escaped.some(function (k) { return new RegExp('^' + k + '$', 'i').test(part); })) {
        parent.appendChild(el('mark', 'mark', part));
      } else {
        parent.appendChild(doc.createTextNode(part));
      }
    });
  }

  function mount(host, opts) {
    if (!host) return null;
    opts = opts || {};
    var rawSeed = opts.seed;
    if (!rawSeed && host.dataset.timelineSeed) {
      var scriptEl = doc.querySelector(host.dataset.timelineSeed);
      if (scriptEl) rawSeed = JSON.parse(scriptEl.textContent);
    }

    var check = validate(rawSeed);
    if (!check.ok) {
      host.dataset.timelineStatus = 'error';
      host.replaceChildren(el('div', 'omd-tl-err', 'Invalid timeline seed: ' + check.errors.join('; ')));
      return null;
    }

    var seed = check.seed;
    var allTags = Array.from(new Set(seed.events.reduce(function (acc, ev) { return acc.concat(ev.tags || []); }, []))).sort();
    var typeKeys = Object.keys(seed.eventTypes).sort(function (a, b) {
      return (seed.eventTypes[a].order || 0) - (seed.eventTypes[b].order || 0);
    });

    var containerW = Math.max(680, host.clientWidth || 1040);
    var initialBounds = calculateZoomBounds(seed.events, containerW);
    var state = {
      zoom: initialBounds.perfectZoom,
      enableBreaks: true,
      hiddenTypes: new Set(),
      activeTag: null,
      raisedId: null,
      expandedId: null,
    };

    var viewportEl = null;

    function computeEffectivePxPerYear(events, bounds) {
      var times = events.map(toDecimalYear);
      var span = Math.max(0.5, Math.max.apply(null, times) - Math.min.apply(null, times));
      var targetWidth = bounds.naturalWidth * (state.zoom / 100);
      return targetWidth / span;
    }

    function render() {
      var prevScroll = viewportEl ? viewportEl.scrollLeft : 0;
      host.replaceChildren();

      var visibleEvents = seed.events.filter(function (ev) {
        if (state.hiddenTypes.has(ev.type)) return false;
        if (state.activeTag && ev.tags.indexOf(state.activeTag) < 0) return false;
        return true;
      });

      var curW = Math.max(320, host.clientWidth || containerW);
      var bounds = calculateZoomBounds(visibleEvents.length ? visibleEvents : seed.events, Math.max(curW, 760));
      var pxPerYear = visibleEvents.length ? computeEffectivePxPerYear(visibleEvents, bounds) : 140;
      // Check if breaks are even possible at current zoom
      var breakProbe = visibleEvents.length ? generateTimeSegments(visibleEvents, pxPerYear, true, curW) : { segments: [] };
      var hasBreaksAvailable = breakProbe.segments.some(function (s) { return s.type === 'break'; });
      var layout = visibleEvents.length
        ? computeLayout(visibleEvents, pxPerYear, state.enableBreaks, curW)
        : { layoutEvents: [], segments: [], totalWidth: curW, usesLayer1: false, breakCount: 0 };

      // 1. Toolbar
      var toolbar = el('div', 'omd-tl-toolbar');
      var controls = el('div', 'omd-tl-controls');

      var zoomBox = el('div', 'omd-tl-zoom');
      var zOut = el('button', 'omd-tl-btn', '−');
      zOut.type = 'button';
      zOut.setAttribute('aria-label', 'Zoom out timeline');
      zOut.addEventListener('click', function () {
        state.zoom = Math.max(bounds.minZoom, state.zoom - 15);
        render();
      });

      var zSlider = el('input', 'omd-tl-slider');
      zSlider.type = 'range';
      zSlider.min = String(bounds.minZoom);
      zSlider.max = String(bounds.maxZoom);
      zSlider.step = '5';
      zSlider.value = String(Math.max(bounds.minZoom, Math.min(bounds.maxZoom, state.zoom)));
      zSlider.setAttribute('aria-label', 'Timeline zoom percentage');
      zSlider.addEventListener('input', function () {
        state.zoom = Number(zSlider.value);
        render();
      });

      var zIn = el('button', 'omd-tl-btn', '+');
      zIn.type = 'button';
      zIn.setAttribute('aria-label', 'Zoom in timeline');
      zIn.addEventListener('click', function () {
        state.zoom = Math.min(bounds.maxZoom, state.zoom + 15);
        render();
      });

      var zFit = el('button', 'omd-tl-btn', 'Fit (' + bounds.perfectZoom + '%)');
      zFit.type = 'button';
      zFit.addEventListener('click', function () {
        state.zoom = bounds.perfectZoom;
        render();
      });

      var zVal = el('span', 'omd-tl-zval', state.zoom + '%');
      zoomBox.append(zOut, zSlider, zIn, zVal, zFit);

      var brBtn = el('button', 'omd-tl-btn', state.enableBreaks ? 'Axis Break: On' : 'Axis Break: Off');
      brBtn.type = 'button';
      brBtn.setAttribute('aria-pressed', String(state.enableBreaks));
      brBtn.addEventListener('click', function () {
        state.enableBreaks = !state.enableBreaks;
        render();
      });
      zoomBox.appendChild(brBtn);

      controls.append(zoomBox, el('span', 'omd-tl-zval', visibleEvents.length + ' / ' + seed.events.length + ' events'));
      toolbar.appendChild(controls);

      // Legend: Event Types + Tags filter
      var legend = el('div', 'omd-tl-legend');
      typeKeys.forEach(function (tk) {
        var cfg = seed.eventTypes[tk];
        var active = !state.hiddenTypes.has(tk);
        var pill = el('button', 'omd-tl-pill');
        pill.type = 'button';
        pill.setAttribute('aria-pressed', String(active));
        var dot = el('span', 'omd-tl-dot');
        dot.style.setProperty('--tl-c', 'var(' + cfg.colorToken + ')');
        pill.append(dot, doc.createTextNode(cfg.label));
        pill.addEventListener('click', function () {
          if (state.hiddenTypes.has(tk)) state.hiddenTypes.delete(tk);
          else state.hiddenTypes.add(tk);
          render();
        });
        legend.appendChild(pill);
      });

      if (allTags.length > 0) {
        legend.appendChild(el('span', 'omd-tl-sep'));
        allTags.slice(0, 8).forEach(function (tag) {
          var isOn = state.activeTag === tag;
          var tp = el('button', 'omd-tl-pill is-tag', '#' + tag);
          tp.type = 'button';
          tp.setAttribute('aria-pressed', String(isOn));
          tp.addEventListener('click', function () {
            state.activeTag = state.activeTag === tag ? null : tag;
            render();
          });
          legend.appendChild(tp);
        });
      }

      if (state.hiddenTypes.size > 0 || state.activeTag) {
        var rst = el('button', 'omd-tl-btn', 'Reset Filters');
        rst.type = 'button';
        rst.addEventListener('click', function () {
          state.hiddenTypes.clear();
          state.activeTag = null;
          render();
        });
        legend.appendChild(rst);
      }

      toolbar.appendChild(legend);
      host.appendChild(toolbar);

      // 2. Scrollable 4-Track Timeline Viewport
      viewportEl = el('div', 'omd-tl-viewport');
      var canvas = el('div', 'omd-tl-canvas' + (layout.usesLayer1 ? '' : ' is-compact-layers'));
      canvas.style.width = Math.max(curW - 2, Math.round(layout.totalWidth)) + 'px';

      var axisY = layout.usesLayer1 ? 270 : 180;
      canvas.appendChild(el('div', 'omd-tl-axis'));

      // Render Axis Breaks & Year Ticks
      var renderedYears = new Set();
      layout.segments.forEach(function (seg) {
        if (seg.type === 'break') {
          var centerX = EDGE_PADDING + START_OFFSET + seg.pixelStart + seg.pixelWidth / 2;
          var br = el('div', 'omd-tl-break');
          br.style.left = centerX.toFixed(1) + 'px';
          var y1 = Math.floor(seg.startYear);
          var y2 = Math.floor(seg.endYear);
          br.append(el('b', null, '//'), doc.createTextNode(y1 + '–' + y2));
          canvas.appendChild(br);
        } else {
          var startY = Math.ceil(seg.startYear);
          var endY = Math.floor(seg.endYear);
          for (var y = startY; y <= endY; y += 1) {
            if (renderedYears.has(y)) continue;
            renderedYears.add(y);
            var tx = EDGE_PADDING + START_OFFSET + mapDateToPixel(y, 1, { segments: layout.segments });
            var tick = el('span', 'omd-tl-tick', String(y));
            tick.style.left = tx.toFixed(1) + 'px';
            canvas.appendChild(tick);
          }
        }
      });

      // Render Events across 4 Tracks (Top-L0, Bot-L0, Top-L1, Bot-L1)
      layout.layoutEvents.forEach(function (ev, idx) {
        var typeCfg = seed.eventTypes[ev.type] || { label: ev.type, colorToken: '--chart-1' };
        var accent = 'var(' + typeCfg.colorToken + ')';

        var dot = el('div', 'omd-tl-node');
        dot.style.left = ev.xPx.toFixed(1) + 'px';
        dot.style.setProperty('--tl-accent', accent);
        canvas.appendChild(dot);

        var cardH = 104;
        var gapL0 = 26;
        var gapL1 = 148;
        var dist = ev.layer === 1 ? gapL1 : gapL0;
        var cardTop = ev.position === 'top' ? axisY - dist - cardH : axisY + dist;
        var stemTop = ev.position === 'top' ? cardTop + cardH : axisY;
        var stemH = dist;

        var stem = el('div', 'omd-tl-stem');
        stem.style.left = ev.xPx.toFixed(1) + 'px';
        stem.style.top = stemTop.toFixed(1) + 'px';
        stem.style.height = Math.max(8, stemH).toFixed(1) + 'px';
        canvas.appendChild(stem);

        var card = el('button', 'omd-tl-card' + (state.raisedId === ev.id ? ' is-raised' : '') + (state.expandedId === ev.id ? ' is-expanded' : ''));
        card.type = 'button';
        card.style.left = Math.max(12, ev.xPx - CARD_WIDTH_PX / 2).toFixed(1) + 'px';
        card.style.top = Math.max(10, cardTop).toFixed(1) + 'px';
        card.style.setProperty('--tl-accent', accent);
        card.style.zIndex = String(10 + idx);
        card.setAttribute('aria-expanded', String(state.expandedId === ev.id));
        card.addEventListener('click', function () {
          state.raisedId = ev.id;
          state.expandedId = state.expandedId === ev.id ? null : ev.id;
          render();
        });

        var meta = el('div', 'omd-tl-meta');
        meta.append(el('span', 'omd-tl-date', formatDate(ev.year, ev.month)), el('span', 'omd-tl-type', typeCfg.label));
        var titleEl = el('span', 'omd-tl-title');
        appendHighlightedText(titleEl, ev.title, ev.highlight);
        card.append(meta, titleEl);

        if (ev.description) {
          var descEl = el('p', 'omd-tl-desc');
          appendHighlightedText(descEl, ev.description, ev.highlight);
          card.appendChild(descEl);
        }
        if (ev.tags && ev.tags.length > 0) {
          var tRow = el('div', 'omd-tl-tags');
          ev.tags.forEach(function (tg) { tRow.appendChild(el('span', 'omd-tl-tag', tg)); });
          card.appendChild(tRow);
        }
        canvas.appendChild(card);
      });

      viewportEl.appendChild(canvas);
      host.appendChild(viewportEl);
      if (prevScroll) viewportEl.scrollLeft = prevScroll;

      // 3. Footer status strip
      var st = el('div', 'omd-tl-status');
      st.append(
        el('span', null, '4-track Best-Fit · ' + (layout.breakCount > 0 ? layout.breakCount + ' axis break(s) active' : (hasBreaksAvailable ? 'axis breaks paused' : 'continuous scale'))),
        el('span', null, 'Keys: + / − zoom · F fit · B axis break · ← / → pan'),
      );
      host.appendChild(st);

      host.dataset.timelineStatus = 'ready';
    }

    if (O.keys && typeof O.keys.add === 'function') {
      O.keys.add([
        {
          section: 'Version Timeline',
          scope: host,
          label: 'Zoom in / out',
          keys: ['+', '=', '-'],
          hint: ['+', '−'],
          run: function (k) {
            state.zoom = k === '-' ? Math.max(BASE_MIN_ZOOM, state.zoom - 15) : Math.min(BASE_MAX_ZOOM, state.zoom + 15);
            render();
          },
        },
        {
          section: 'Version Timeline',
          scope: host,
          label: 'Fit to Perfect Zoom',
          keys: ['f', '0'],
          hint: ['F', '0'],
          run: function () {
            var b = calculateZoomBounds(seed.events, Math.max(host.clientWidth || 1000, 760));
            state.zoom = b.perfectZoom;
            render();
          },
        },
        {
          section: 'Version Timeline',
          scope: host,
          label: 'Toggle Smart Axis Breaks',
          keys: ['b'],
          hint: ['B'],
          run: function () {
            state.enableBreaks = !state.enableBreaks;
            render();
          },
        },
        {
          section: 'Version Timeline',
          scope: host,
          label: 'Pan timeline left / right',
          keys: ['ArrowLeft', 'ArrowRight'],
          hint: ['←', '→'],
          run: function (k) {
            if (viewportEl) viewportEl.scrollLeft += k === 'ArrowRight' ? 240 : -240;
          },
        },
      ]);
    }

    render();
    return {
      render: render,
      getState: function () { return state; },
      seed: seed,
    };
  }

  function mountAll(root) {
    (root || doc).querySelectorAll('.timeline-host[data-timeline-auto]').forEach(function (host) {
      if (host.__omadaTimeline) return;
      host.__omadaTimeline = mount(host);
    });
  }

  O.timeline = {
    mount: mount,
    mountAll: mountAll,
    normalize: normalize,
    validate: validate,
    calculateZoomBounds: calculateZoomBounds,
    generateTimeSegments: generateTimeSegments,
    computeLayout: computeLayout,
  };

  if (doc) {
    if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', function () { mountAll(doc); });
    else mountAll(doc);
  }
})(typeof window !== 'undefined' ? window : globalThis);
