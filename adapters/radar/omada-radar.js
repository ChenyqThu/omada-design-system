/* ============================================================================
   Omada Design System v4.1.0 · adapters/radar/omada-radar.js
   Zero-dependency Multi-Level Drill-Down (L1 -> L2 -> L3) & Time-Evolution
   Radar Renderer. Compatible with `radar-compare` (tools.chenge.ink) exports.
   ============================================================================ */
(function (global) {
  'use strict';
  var doc = global.document;
  var O = (global.Omada = global.Omada || {});
  var SVG_NS = 'http://www.w3.org/2000/svg';
  var CHART_TOKENS = ['--chart-1', '--chart-2', '--chart-3', '--chart-4', '--chart-5', '--chart-6', '--chart-7', '--chart-8'];
  var MARKERS = ['circle', 'diamond', 'rect', 'triangle'];
  var uidSeq = 0;

  function uid(prefix) {
    uidSeq += 1;
    return prefix + '-' + uidSeq;
  }

  function el(tag, cls, text) {
    var node = doc.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = String(text);
    return node;
  }

  function svgEl(tag, attrs) {
    var node = doc.createElementNS(SVG_NS, tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        if (attrs[k] != null) node.setAttribute(k, String(attrs[k]));
      });
    }
    return node;
  }

  function normalize(raw) {
    if (!raw || typeof raw !== 'object') throw new Error('Radar seed must be a JSON object');
    var src = raw.radar && raw.radar.dimensions ? raw.radar : raw;
    var maxScore = Number(src.maxScore) > 0 ? Number(src.maxScore) : 10;

    var vendors = (src.vendors || []).map(function (v, idx) {
      var token = v.colorToken && /^--[\w-]+$/.test(v.colorToken)
        ? v.colorToken
        : CHART_TOKENS[idx % CHART_TOKENS.length];
      var marker = MARKERS.indexOf(v.markerType) >= 0 ? v.markerType : MARKERS[idx % MARKERS.length];
      return {
        id: String(v.id || 'v-' + idx),
        name: String(v.name || 'Vendor ' + (idx + 1)),
        colorToken: token,
        markerType: marker,
        visible: v.visible !== false,
      };
    });

    var dimensions = (src.dimensions || []).map(function (d, dIdx) {
      var subs = (d.subDimensions || []).map(function (s, sIdx) {
        var leaves = (s.leaves || []).map(function (lf, lIdx) {
          return {
            id: String(lf.id || d.id + '-l-' + lIdx),
            name: String(lf.name || 'Criterion ' + (lIdx + 1)),
            type: String(lf.type || 'LEAF'),
            scores: Object.assign({}, lf.scores || {}),
            evidence: lf.evidence ? String(lf.evidence) : '',
          };
        });
        return {
          id: String(s.id || 'sub-' + dIdx + '-' + sIdx),
          name: String(s.name || 'Sub ' + (sIdx + 1)),
          description: s.description ? String(s.description) : '',
          weight: Number(s.weight) >= 0 ? Number(s.weight) : 0,
          scores: Object.assign({}, s.scores || {}),
          leaves: leaves,
        };
      });
      return {
        id: String(d.id || 'dim-' + dIdx),
        name: String(d.name || 'Dimension ' + (dIdx + 1)),
        description: d.description ? String(d.description) : '',
        weight: Number(d.weight) >= 0 ? Number(d.weight) : 0,
        scores: Object.assign({}, d.scores || {}),
        subDimensions: subs,
      };
    });

    var timeSnapshots = Array.isArray(src.timeSnapshots)
      ? src.timeSnapshots.map(function (ts, tIdx) {
          return {
            id: String(ts.id || 'snap-' + tIdx),
            label: String(ts.label || (ts.year ? (ts.quarter ? ts.year + ' Q' + ts.quarter : String(ts.year)) : 'T' + (tIdx + 1))),
            year: ts.year,
            quarter: ts.quarter,
            scores: ts.scores || {},
          };
        })
      : [];

    return {
      schemaVersion: 1,
      title: String(src.title || src.name || 'Capability Benchmark'),
      subtitle: src.subtitle ? String(src.subtitle) : '',
      maxScore: maxScore,
      vendors: vendors,
      dimensions: dimensions,
      timeSnapshots: timeSnapshots,
    };
  }

  function validate(raw) {
    var errors = [];
    try {
      var seed = normalize(raw);
      if (seed.dimensions.length < 3) errors.push('Radar requires at least 3 L1 dimensions');
      if (seed.vendors.length < 1) errors.push('Radar requires at least 1 vendor');
      if (!seed.vendors.some(function (v) { return v.visible; })) errors.push('At least 1 vendor must be visible');
      var seenDims = {};
      seed.dimensions.forEach(function (d) {
        if (seenDims[d.id]) errors.push('Duplicate dimension id: ' + d.id);
        seenDims[d.id] = true;
      });
      return { ok: errors.length === 0, errors: errors, seed: seed };
    } catch (e) {
      return { ok: false, errors: [e.message] };
    }
  }

  function resolveSubScore(sub, vendorId, snapshotOverrides) {
    if (snapshotOverrides && snapshotOverrides[sub.id] && snapshotOverrides[sub.id][vendorId] != null) {
      return Number(snapshotOverrides[sub.id][vendorId]) || 0;
    }
    if (sub.scores && sub.scores[vendorId] != null) {
      return Number(sub.scores[vendorId]) || 0;
    }
    if (sub.leaves && sub.leaves.length > 0) {
      var sum = 0;
      var count = 0;
      sub.leaves.forEach(function (lf) {
        if (lf.scores && lf.scores[vendorId] != null) {
          sum += Number(lf.scores[vendorId]) || 0;
          count += 1;
        }
      });
      return count > 0 ? sum / count : 0;
    }
    return 0;
  }

  function getDimensionScore(dim, vendorId, snapshotOverrides) {
    if (snapshotOverrides && snapshotOverrides[dim.id] && snapshotOverrides[dim.id][vendorId] != null) {
      return Number(snapshotOverrides[dim.id][vendorId]) || 0;
    }
    if (!dim.subDimensions || dim.subDimensions.length === 0) {
      return Number((dim.scores && dim.scores[vendorId]) || 0);
    }
    var totalW = dim.subDimensions.reduce(function (acc, s) { return acc + (s.weight || 0); }, 0);
    if (totalW <= 0) {
      var avg = dim.subDimensions.reduce(function (acc, s) { return acc + resolveSubScore(s, vendorId, snapshotOverrides); }, 0);
      return avg / dim.subDimensions.length;
    }
    return dim.subDimensions.reduce(function (acc, s) {
      return acc + resolveSubScore(s, vendorId, snapshotOverrides) * ((s.weight || 0) / totalW);
    }, 0);
  }

  function calculateScores(seed, snapshotIndex) {
    var overrides = snapshotIndex != null && seed.timeSnapshots[snapshotIndex]
      ? seed.timeSnapshots[snapshotIndex].scores
      : null;

    var totalW = seed.dimensions.reduce(function (acc, d) { return acc + (d.weight || 0); }, 0);
    var dimWeights = seed.dimensions.map(function (d) {
      return totalW > 0 ? (d.weight || 0) / totalW : 1 / seed.dimensions.length;
    });

    var dimensionScores = seed.dimensions.map(function (d, idx) {
      var byVendor = {};
      seed.vendors.forEach(function (v) {
        byVendor[v.id] = getDimensionScore(d, v.id, overrides);
      });
      return { id: d.id, name: d.name, weightRatio: dimWeights[idx], scores: byVendor };
    });

    var vendorTotals = seed.vendors.map(function (v) {
      var total = 0;
      dimensionScores.forEach(function (ds) {
        total += (ds.scores[v.id] || 0) * ds.weightRatio;
      });
      return {
        vendorId: v.id,
        vendorName: v.name,
        colorToken: v.colorToken,
        markerType: v.markerType,
        visible: v.visible,
        totalScore: Math.round(total * 100) / 100,
        rank: 0,
      };
    });

    var ranked = vendorTotals.slice().sort(function (a, b) { return b.totalScore - a.totalScore; });
    ranked.forEach(function (item, idx) {
      var orig = vendorTotals.find(function (x) { return x.vendorId === item.vendorId; });
      if (orig) orig.rank = idx + 1;
    });

    return { dimensionScores: dimensionScores, vendorTotals: vendorTotals, overrides: overrides };
  }

  function buildMarkerNode(markerType, x, y, colorVar) {
    var r = 4.2;
    if (markerType === 'diamond') {
      return svgEl('polygon', {
        points: [x + ',' + (y - r - 1), (x + r + 1) + ',' + y, x + ',' + (y + r + 1), (x - r - 1) + ',' + y].join(' '),
        fill: colorVar,
        stroke: 'var(--paper)',
        'stroke-width': 1.2,
      });
    }
    if (markerType === 'rect') {
      return svgEl('rect', {
        x: (x - r + 0.5).toFixed(1),
        y: (y - r + 0.5).toFixed(1),
        width: ((r - 0.5) * 2).toFixed(1),
        height: ((r - 0.5) * 2).toFixed(1),
        rx: 1,
        fill: colorVar,
        stroke: 'var(--paper)',
        'stroke-width': 1.2,
      });
    }
    if (markerType === 'triangle') {
      return svgEl('polygon', {
        points: [x + ',' + (y - r - 1), (x + r + 1) + ',' + (y + r), (x - r - 1) + ',' + (y + r)].join(' '),
        fill: colorVar,
        stroke: 'var(--paper)',
        'stroke-width': 1.2,
      });
    }
    return svgEl('circle', {
      cx: x.toFixed(1),
      cy: y.toFixed(1),
      r: r,
      fill: colorVar,
      stroke: 'var(--paper)',
      'stroke-width': 1.2,
    });
  }

  function renderRadarSvg(opts) {
    var axes = opts.axes; // [{ id, name, weightPct }]
    var series = opts.series; // [{ name, colorVar, markerType, values, opacity }]
    var maxScore = opts.maxScore || 10;
    var activeAxisIndex = opts.activeAxisIndex;
    var onSelectAxis = opts.onSelectAxis;

    var W = 440;
    var H = 340;
    var cx = W / 2;
    var cy = H / 2 + 4;
    var R = 112;
    var N = axes.length;
    var rings = 5;

    var titleId = uid('radar-svg-title');
    var descId = uid('radar-svg-desc');
    var svg = svgEl('svg', {
      viewBox: '0 0 ' + W + ' ' + H,
      role: 'img',
      'aria-labelledby': titleId + ' ' + descId,
      class: onSelectAxis ? 'is-clickable' : '',
    });

    var titleNode = svgEl('title', { id: titleId });
    titleNode.textContent = opts.title || 'Radar capability chart';
    var descNode = svgEl('desc', { id: descId });
    descNode.textContent = opts.desc || ('Multi-axis comparison across ' + axes.map(function (a) { return a.name; }).join(', '));
    svg.appendChild(titleNode);
    svg.appendChild(descNode);

    function pt(index, ratio) {
      var angle = -Math.PI / 2 + (2 * Math.PI * index) / N;
      return {
        x: cx + Math.cos(angle) * R * ratio,
        y: cy + Math.sin(angle) * R * ratio,
        angle: angle,
      };
    }

    // Concentric polygon grid rings
    for (var ring = rings; ring >= 1; ring -= 1) {
      var ratio = ring / rings;
      var ringPts = [];
      for (var i = 0; i < N; i += 1) {
        var p = pt(i, ratio);
        ringPts.push(p.x.toFixed(1) + ',' + p.y.toFixed(1));
      }
      svg.appendChild(svgEl('polygon', {
        points: ringPts.join(' '),
        fill: ring % 2 === 0 ? 'var(--paper-alt)' : 'var(--paper)',
        'fill-opacity': 0.55,
        stroke: 'var(--line)',
        'stroke-width': ring === rings ? 1.2 : 0.9,
      }));
    }

    // Spokes & axis labels
    for (var a = 0; a < N; a += 1) {
      var outer = pt(a, 1);
      var isAct = activeAxisIndex === a;
      svg.appendChild(svgEl('line', {
        x1: cx,
        y1: cy,
        x2: outer.x.toFixed(1),
        y2: outer.y.toFixed(1),
        stroke: isAct ? 'var(--action-bg)' : 'var(--line-strong)',
        'stroke-width': isAct ? 1.8 : 1,
        'stroke-dasharray': isAct ? '' : '2 2',
      }));

      var lp = pt(a, 1.22);
      var anchor = Math.abs(Math.cos(lp.angle)) < 0.18 ? 'middle' : Math.cos(lp.angle) > 0 ? 'start' : 'end';
      var textEl = svgEl('text', {
        x: lp.x.toFixed(1),
        y: (lp.y + (Math.sin(lp.angle) > 0.65 ? 8 : Math.sin(lp.angle) < -0.65 ? -2 : 3)).toFixed(1),
        'text-anchor': anchor,
        fill: isAct ? 'var(--link)' : 'var(--text-1)',
        'font-size': isAct ? '11.5' : '11',
        'font-weight': isAct ? '700' : '500',
        'font-family': 'var(--font-sans)',
      });
      var labelStr = axes[a].name.length > 18 ? axes[a].name.slice(0, 17) + '…' : axes[a].name;
      textEl.textContent = labelStr;
      svg.appendChild(textEl);

      if (axes[a].weightPct != null) {
        var subT = svgEl('text', {
          x: lp.x.toFixed(1),
          y: (lp.y + (Math.sin(lp.angle) > 0.65 ? 21 : Math.sin(lp.angle) < -0.65 ? 11 : 16)).toFixed(1),
          'text-anchor': anchor,
          fill: 'var(--text-3)',
          'font-size': '9.5',
          'font-family': 'var(--font-mono)',
        });
        subT.textContent = Math.round(axes[a].weightPct) + '%';
        svg.appendChild(subT);
      }
    }

    // Scale tick labels on vertical top axis
    for (var tk = 1; tk <= rings; tk += 1) {
      var val = Math.round((maxScore * tk) / rings * 10) / 10;
      var ty = cy - (R * tk) / rings + 3;
      var tickText = svgEl('text', {
        x: (cx + 4).toFixed(1),
        y: ty.toFixed(1),
        fill: 'var(--text-3)',
        'font-size': '9',
        'font-family': 'var(--font-mono)',
      });
      tickText.textContent = String(val);
      svg.appendChild(tickText);
    }

    // Series polygons (flat fill-opacity, zero SVG gradients!)
    series.forEach(function (ser) {
      var pts = [];
      var coords = [];
      for (var k = 0; k < N; k += 1) {
        var norm = Math.max(0, Math.min(1, (ser.values[k] || 0) / maxScore));
        var p2 = pt(k, norm);
        pts.push(p2.x.toFixed(1) + ',' + p2.y.toFixed(1));
        coords.push(p2);
      }
      var strokeOpacity = ser.opacity != null ? ser.opacity : 1;
      svg.appendChild(svgEl('polygon', {
        points: pts.join(' '),
        fill: ser.colorVar,
        'fill-opacity': (0.12 * strokeOpacity).toFixed(2),
        stroke: ser.colorVar,
        'stroke-opacity': strokeOpacity,
        'stroke-width': 2.2,
        'stroke-linejoin': 'round',
      }));
      coords.forEach(function (c) {
        var mk = buildMarkerNode(ser.markerType, c.x, c.y, ser.colorVar);
        if (strokeOpacity < 1) mk.setAttribute('opacity', String(strokeOpacity));
        svg.appendChild(mk);
      });
    });

    // Pointer click on L1 radar picks nearest axis angle to drill down
    if (onSelectAxis) {
      svg.addEventListener('click', function (ev) {
        var rect = svg.getBoundingClientRect();
        var mx = ((ev.clientX - rect.left) / rect.width) * W - cx;
        var my = ((ev.clientY - rect.top) / rect.height) * H - cy;
        if (Math.hypot(mx, my) < 18) return;
        var ang = Math.atan2(my, mx) + Math.PI / 2;
        if (ang < 0) ang += Math.PI * 2;
        var sector = Math.round((ang / (Math.PI * 2)) * N) % N;
        onSelectAxis(sector);
      });
    }

    return svg;
  }

  function mount(host, opts) {
    if (!host) return null;
    opts = opts || {};
    var rawSeed = opts.seed;
    if (!rawSeed && host.dataset.radarSeed) {
      var scriptEl = doc.querySelector(host.dataset.radarSeed);
      if (scriptEl) rawSeed = JSON.parse(scriptEl.textContent);
    }

    var check = validate(rawSeed);
    if (!check.ok) {
      host.dataset.radarStatus = 'error';
      host.replaceChildren(el('div', 'omd-radar-err', 'Invalid radar seed: ' + check.errors.join('; ')));
      return null;
    }

    var seed = check.seed;
    var state = {
      activeDimIdx: 0,
      hiddenVendors: new Set(),
      snapshotMode: seed.timeSnapshots.length > 0 ? seed.timeSnapshots.length - 1 : null, // number index or 'overlay'
      overlayVendorIdx: 0,
      expandedSubs: new Set(),
    };

    // Expand first sub-dimension that has leaves by default
    seed.dimensions.forEach(function (d) {
      var withLeaves = d.subDimensions.find(function (s) { return s.leaves && s.leaves.length > 0; });
      if (withLeaves) state.expandedSubs.add(withLeaves.id);
    });

    function selectDim(idx) {
      state.activeDimIdx = (idx + seed.dimensions.length) % seed.dimensions.length;
      render();
    }

    function render() {
      host.replaceChildren();
      var snapIdx = typeof state.snapshotMode === 'number' ? state.snapshotMode : null;
      var calc = calculateScores(seed, snapIdx);
      var visibleVendors = seed.vendors.filter(function (v) { return !state.hiddenVendors.has(v.id); });
      if (visibleVendors.length === 0) visibleVendors = [seed.vendors[0]];

      // 1. Ranked Vendor Scoreboard (toggle visibility on click)
      var top = el('div', 'omd-radar-top');
      calc.vendorTotals.forEach(function (vt) {
        var isVisible = !state.hiddenVendors.has(vt.vendorId);
        var btn = el('button', 'omd-radar-vcard');
        btn.type = 'button';
        btn.style.setProperty('--vc', 'var(' + vt.colorToken + ')');
        btn.setAttribute('aria-pressed', String(isVisible));
        btn.title = 'Toggle ' + vt.vendorName + ' visibility';
        btn.addEventListener('click', function () {
          if (state.hiddenVendors.has(vt.vendorId)) state.hiddenVendors.delete(vt.vendorId);
          else if (seed.vendors.length - state.hiddenVendors.size > 1) state.hiddenVendors.add(vt.vendorId);
          render();
        });

        var vh = el('div', 'omd-radar-vhead');
        var vn = el('span', 'omd-radar-vname');
        var sw = el('span', 'omd-radar-swatch');
        sw.dataset.marker = vt.markerType;
        vn.append(sw, doc.createTextNode(vt.vendorName));
        vh.append(vn, el('span', 'omd-radar-rank', '#' + vt.rank));

        var vs = el('div', 'omd-radar-vscore');
        vs.append(el('b', null, vt.totalScore.toFixed(2)), el('small', null, '/ ' + seed.maxScore + ' weighted'));
        btn.append(vh, vs);
        top.appendChild(btn);
      });
      host.appendChild(top);

      // 2. Weight distribution & L1 dimension selector strip
      var totalW = seed.dimensions.reduce(function (s, d) { return s + (d.weight || 0); }, 0);
      var wBox = el('div', 'omd-radar-weights');
      var wHead = el('div', 'omd-radar-whead');
      wHead.append(
        el('span', 'kicker', 'L1 WEIGHT DISTRIBUTION & DRILL-DOWN'),
        el('span', 'mono', 'Click dimension pill or chart spoke · ← / → switch'),
      );
      wHead.lastChild.style.fontSize = 'var(--type-kicker)';
      wHead.lastChild.style.color = 'var(--text-3)';

      var wBar = el('div', 'omd-radar-wbar');
      var dimBtns = el('div', 'omd-radar-dims');
      seed.dimensions.forEach(function (d, i) {
        var pct = totalW > 0 ? ((d.weight || 0) / totalW) * 100 : 100 / seed.dimensions.length;
        var seg = el('div', 'omd-radar-wseg' + (i === state.activeDimIdx ? ' is-active' : ''));
        seg.style.width = pct.toFixed(2) + '%';
        seg.style.setProperty('--wseg-c', 'var(' + CHART_TOKENS[i % CHART_TOKENS.length] + ')');
        wBar.appendChild(seg);

        var dbtn = el('button', 'omd-radar-dimbtn' + (i === state.activeDimIdx ? ' is-active' : ''));
        dbtn.type = 'button';
        dbtn.setAttribute('aria-pressed', String(i === state.activeDimIdx));
        dbtn.append(
          doc.createTextNode(d.name),
          el('span', 'omd-radar-wchip', Math.round(pct) + '%'),
        );
        dbtn.addEventListener('click', function () { selectDim(i); });
        dimBtns.appendChild(dbtn);
      });
      wBox.append(wHead, wBar, dimBtns);
      host.appendChild(wBox);

      // 3. Optional Chronological Time-Snapshot Evolution Bar
      if (seed.timeSnapshots.length >= 2) {
        var tbar = el('div', 'omd-radar-timebar');
        tbar.appendChild(el('span', 'omd-radar-tlabel', 'RELEASE EVOLUTION'));

        var tbtns = el('div', 'omd-radar-tbtns');
        var overlayBtn = el('button', 'omd-radar-tbtn' + (state.snapshotMode === 'overlay' ? ' is-active' : ''), 'Overlay (' + seed.vendors[state.overlayVendorIdx].name + ')');
        overlayBtn.type = 'button';
        overlayBtn.setAttribute('aria-pressed', String(state.snapshotMode === 'overlay'));
        overlayBtn.addEventListener('click', function () {
          if (state.snapshotMode === 'overlay') {
            state.overlayVendorIdx = (state.overlayVendorIdx + 1) % seed.vendors.length;
          } else {
            state.snapshotMode = 'overlay';
          }
          render();
        });
        tbtns.appendChild(overlayBtn);

        seed.timeSnapshots.forEach(function (ts, tIdx) {
          var tb = el('button', 'omd-radar-tbtn' + (state.snapshotMode === tIdx ? ' is-active' : ''), ts.label);
          tb.type = 'button';
          tb.setAttribute('aria-pressed', String(state.snapshotMode === tIdx));
          tb.addEventListener('click', function () { state.snapshotMode = tIdx; render(); });
          tbtns.appendChild(tb);
        });
        tbar.appendChild(tbtns);

        var slider = el('input', 'omd-radar-trange');
        slider.type = 'range';
        slider.min = '0';
        slider.max = String(seed.timeSnapshots.length - 1);
        slider.step = '1';
        slider.value = String(typeof state.snapshotMode === 'number' ? state.snapshotMode : seed.timeSnapshots.length - 1);
        slider.setAttribute('aria-label', 'Release snapshot selector');
        slider.addEventListener('input', function () {
          state.snapshotMode = Number(slider.value);
          render();
        });
        tbar.appendChild(slider);
        host.appendChild(tbar);
      }

      // 4. Dual Radar Grid (L1 Overview + L2 Sub-Dimension Drill-Down)
      var activeDim = seed.dimensions[state.activeDimIdx];
      var hasAnySubs = seed.dimensions.some(function (d) { return d.subDimensions && d.subDimensions.length > 0; });
      var dual = el('div', 'omd-radar-dual' + (hasAnySubs ? '' : ' is-single'));

      // Left Panel: L1 Overview Radar
      var p1 = el('section', 'omd-radar-panel');
      var p1h = el('div', 'omd-radar-phead');
      var p1t = el('div', 'omd-radar-ptitle');
      var snapSuffix = state.snapshotMode === 'overlay'
        ? ' · Evolution Overlay (' + seed.vendors[state.overlayVendorIdx].name + ')'
        : (typeof state.snapshotMode === 'number' ? ' · ' + seed.timeSnapshots[state.snapshotMode].label : '');
      p1t.append(
        el('strong', null, 'L1 Overview Radar' + snapSuffix),
        el('span', null, seed.dimensions.length + ' weighted dimensions · max ' + seed.maxScore),
      );
      p1h.appendChild(p1t);
      p1.appendChild(p1h);

      var l1Axes = seed.dimensions.map(function (d, i) {
        return {
          id: d.id,
          name: d.name,
          weightPct: totalW > 0 ? ((d.weight || 0) / totalW) * 100 : 100 / seed.dimensions.length,
        };
      });

      var l1Series;
      if (state.snapshotMode === 'overlay' && seed.timeSnapshots.length >= 2) {
        var ovVendor = seed.vendors[state.overlayVendorIdx];
        l1Series = seed.timeSnapshots.map(function (ts, ti) {
          var cSnap = calculateScores(seed, ti);
          var op = 0.35 + (ti / (seed.timeSnapshots.length - 1)) * 0.65;
          return {
            name: ts.label,
            colorVar: 'var(' + ovVendor.colorToken + ')',
            markerType: ovVendor.markerType,
            opacity: Number(op.toFixed(2)),
            values: cSnap.dimensionScores.map(function (ds) { return ds.scores[ovVendor.id] || 0; }),
          };
        });
      } else {
        l1Series = visibleVendors.map(function (v) {
          return {
            name: v.name,
            colorVar: 'var(' + v.colorToken + ')',
            markerType: v.markerType,
            opacity: 1,
            values: calc.dimensionScores.map(function (ds) { return ds.scores[v.id] || 0; }),
          };
        });
      }

      var svgWrap1 = el('div', 'omd-radar-svgwrap');
      svgWrap1.appendChild(renderRadarSvg({
        axes: l1Axes,
        series: l1Series,
        maxScore: seed.maxScore,
        activeAxisIndex: state.activeDimIdx,
        title: seed.title + ' L1 Overview Radar',
        desc: 'Weighted capability polygon comparing ' + visibleVendors.map(function (v) { return v.name; }).join(', '),
        onSelectAxis: function (idx) { selectDim(idx); },
      }));
      p1.appendChild(svgWrap1);
      dual.appendChild(p1);

      // Right Panel: L2 Sub-Dimension Drill-Down
      if (hasAnySubs && activeDim) {
        var p2 = el('section', 'omd-radar-panel');
        var p2h = el('div', 'omd-radar-phead');
        var p2t = el('div', 'omd-radar-ptitle');
        var dimPct = totalW > 0 ? Math.round(((activeDim.weight || 0) / totalW) * 100) : Math.round(100 / seed.dimensions.length);
        p2t.append(
          el('strong', null, 'L2 · ' + activeDim.name),
          el('span', null, 'Weight ' + dimPct + '% · ' + activeDim.subDimensions.length + ' sub-dimensions (' + (state.activeDimIdx + 1) + ' / ' + seed.dimensions.length + ')'),
        );

        var nav = el('div', 'omd-radar-pnav');
        var prevBtn = el('button', 'omd-radar-navbtn', '‹');
        prevBtn.type = 'button';
        prevBtn.setAttribute('aria-label', 'Previous dimension');
        prevBtn.addEventListener('click', function () { selectDim(state.activeDimIdx - 1); });
        var nextBtn = el('button', 'omd-radar-navbtn', '›');
        nextBtn.type = 'button';
        nextBtn.setAttribute('aria-label', 'Next dimension');
        nextBtn.addEventListener('click', function () { selectDim(state.activeDimIdx + 1); });
        nav.append(prevBtn, nextBtn);

        p2h.append(p2t, nav);
        p2.appendChild(p2h);

        if (activeDim.subDimensions.length >= 3) {
          var subTotalW = activeDim.subDimensions.reduce(function (s, x) { return s + (x.weight || 0); }, 0);
          var l2Axes = activeDim.subDimensions.map(function (s) {
            return {
              id: s.id,
              name: s.name,
              weightPct: subTotalW > 0 ? ((s.weight || 0) / subTotalW) * 100 : 100 / activeDim.subDimensions.length,
            };
          });
          var l2Series;
          if (state.snapshotMode === 'overlay' && seed.timeSnapshots.length >= 2) {
            var ovV = seed.vendors[state.overlayVendorIdx];
            l2Series = seed.timeSnapshots.map(function (ts, ti) {
              var op = 0.35 + (ti / (seed.timeSnapshots.length - 1)) * 0.65;
              return {
                name: ts.label,
                colorVar: 'var(' + ovV.colorToken + ')',
                markerType: ovV.markerType,
                opacity: Number(op.toFixed(2)),
                values: activeDim.subDimensions.map(function (sub) { return resolveSubScore(sub, ovV.id, ts.scores); }),
              };
            });
          } else {
            l2Series = visibleVendors.map(function (v) {
              return {
                name: v.name,
                colorVar: 'var(' + v.colorToken + ')',
                markerType: v.markerType,
                opacity: 1,
                values: activeDim.subDimensions.map(function (sub) { return resolveSubScore(sub, v.id, calc.overrides); }),
              };
            });
          }
          var svgWrap2 = el('div', 'omd-radar-svgwrap');
          svgWrap2.appendChild(renderRadarSvg({
            axes: l2Axes,
            series: l2Series,
            maxScore: seed.maxScore,
            activeAxisIndex: -1,
            title: activeDim.name + ' L2 Sub-Dimension Radar',
            desc: 'Drill-down sub-dimensions for ' + activeDim.name,
          }));
          p2.appendChild(svgWrap2);
        } else {
          // Fallback horizontal comparative bars for <3 sub-dimensions
          var bars = el('div', 'omd-radar-bars');
          (activeDim.subDimensions.length ? activeDim.subDimensions : [{ id: activeDim.id, name: activeDim.name, scores: activeDim.scores }]).forEach(function (sub) {
            visibleVendors.forEach(function (v) {
              var sc = resolveSubScore(sub, v.id, calc.overrides);
              var row = el('div', 'databar');
              row.style.setProperty('--bar-label', '11em');
              row.style.setProperty('--bar-val', '3.5em');
              var track = el('span', 'track');
              var fill = el('i');
              fill.style.setProperty('--w', Math.min(100, (sc / seed.maxScore) * 100).toFixed(1) + '%');
              fill.style.background = 'var(' + v.colorToken + ')';
              track.appendChild(fill);
              row.append(el('span', null, sub.name + ' · ' + v.name), track, el('span', 'val', sc.toFixed(1)));
              bars.appendChild(row);
            });
          });
          p2.appendChild(bars);
        }
        dual.appendChild(p2);
      }

      host.appendChild(dual);

      // 5. L2 / L3 Evidence & Breakdown Table
      if (activeDim && activeDim.subDimensions.length > 0) {
        var l3 = el('section', 'omd-radar-l3');
        var l3Head = el('div', 'omd-radar-l3-head');
        var leafTotal = activeDim.subDimensions.reduce(function (n, s) { return n + (s.leaves ? s.leaves.length : 0); }, 0);
        l3Head.append(
          el('strong', null, 'L2 / L3 Breakdown · ' + activeDim.name),
          el('span', null, activeDim.subDimensions.length + ' sub-dimensions' + (leafTotal ? ' · ' + leafTotal + ' L3 evidence leaves' : '')),
        );
        l3.appendChild(l3Head);

        var tblWrap = el('div', 'omd-radar-tblwrap');
        var tbl = el('table', 'omd-radar-tbl');
        var thead = el('thead');
        var hr = el('tr');
        hr.append(el('th', null, ''), el('th', null, 'Sub-Dimension / L3 Leaf'), el('th', 'is-num', 'Weight'));
        visibleVendors.forEach(function (v) { hr.appendChild(el('th', 'is-num', v.name)); });
        thead.appendChild(hr);
        tbl.appendChild(thead);

        var tbody = el('tbody');
        var subWTotal = activeDim.subDimensions.reduce(function (s, x) { return s + (x.weight || 0); }, 0);

        activeDim.subDimensions.forEach(function (sub) {
          var hasLeaves = sub.leaves && sub.leaves.length > 0;
          var isExp = state.expandedSubs.has(sub.id);
          var tr = el('tr', 'is-subrow');

          var tdExp = el('td');
          if (hasLeaves) {
            var eb = el('button', 'omd-radar-expand', isExp ? '−' : '+');
            eb.type = 'button';
            eb.setAttribute('aria-expanded', String(isExp));
            eb.setAttribute('aria-label', (isExp ? 'Collapse ' : 'Expand ') + sub.name + ' L3 leaves');
            eb.addEventListener('click', function () {
              if (state.expandedSubs.has(sub.id)) state.expandedSubs.delete(sub.id);
              else state.expandedSubs.add(sub.id);
              render();
            });
            tdExp.appendChild(eb);
          }
          tr.appendChild(tdExp);

          var tdName = el('td');
          tdName.appendChild(el('strong', null, sub.name));
          if (sub.description) tdName.appendChild(el('span', 'omd-radar-ev', sub.description));
          tr.appendChild(tdName);

          var wPct = subWTotal > 0 ? Math.round(((sub.weight || 0) / subWTotal) * 100) : Math.round(100 / activeDim.subDimensions.length);
          tr.appendChild(el('td', 'is-num', wPct + '%'));

          var subScores = visibleVendors.map(function (v) { return resolveSubScore(sub, v.id, calc.overrides); });
          var maxSub = Math.max.apply(null, subScores);
          visibleVendors.forEach(function (v, vi) {
            var sc = subScores[vi];
            var tdS = el('td', 'is-num' + (sc === maxSub && visibleVendors.length > 1 ? ' is-winner' : ''), sc.toFixed(1));
            tr.appendChild(tdS);
          });
          tbody.appendChild(tr);

          if (hasLeaves) {
            sub.leaves.forEach(function (lf) {
              var ltr = el('tr', 'is-leafrow');
              ltr.hidden = !isExp;
              ltr.appendChild(el('td', null, ''));
              var ltd = el('td', 'omd-radar-leaf-indent');
              var chip = el('code', null, lf.type);
              chip.style.marginRight = '6px';
              ltd.append(chip, doc.createTextNode(lf.name));
              if (lf.evidence) ltd.appendChild(el('span', 'omd-radar-ev', lf.evidence));
              ltr.appendChild(ltd);
              ltr.appendChild(el('td', 'is-num', '—'));
              var lfScores = visibleVendors.map(function (v) { return Number((lf.scores && lf.scores[v.id]) || 0); });
              var maxLf = Math.max.apply(null, lfScores);
              visibleVendors.forEach(function (v, vi) {
                var sc = lfScores[vi];
                ltr.appendChild(el('td', 'is-num' + (sc === maxLf && visibleVendors.length > 1 ? ' is-winner' : ''), sc.toFixed(1)));
              });
              tbody.appendChild(ltr);
            });
          }
        });

        tbl.appendChild(tbody);
        tblWrap.appendChild(tbl);
        l3.appendChild(tblWrap);
        host.appendChild(l3);
      }

      host.dataset.radarStatus = 'ready';
    }

    // Register scoped Omada.keys shortcuts
    if (O.keys && typeof O.keys.add === 'function') {
      var shortcuts = [
        {
          section: 'Radar Benchmark',
          scope: host,
          label: 'Next / Previous L1 dimension',
          keys: ['ArrowRight', 'ArrowLeft'],
          hint: ['→', '←'],
          run: function (k) { selectDim(state.activeDimIdx + (k === 'ArrowRight' ? 1 : -1)); },
        },
      ];
      if (seed.timeSnapshots.length >= 2) {
        shortcuts.push({
          section: 'Radar Benchmark',
          scope: host,
          label: 'Cycle release snapshot / overlay',
          keys: ['t'],
          hint: ['T'],
          run: function () {
            if (state.snapshotMode === 'overlay') state.snapshotMode = 0;
            else if (state.snapshotMode >= seed.timeSnapshots.length - 1) state.snapshotMode = 'overlay';
            else state.snapshotMode += 1;
            render();
          },
        });
      }
      O.keys.add(shortcuts);
    }

    render();
    return {
      selectDimension: selectDim,
      getState: function () { return state; },
      seed: seed,
    };
  }

  function mountAll(root) {
    (root || doc).querySelectorAll('.radar-host[data-radar-auto]').forEach(function (host) {
      if (host.__omadaRadar) return;
      host.__omadaRadar = mount(host);
    });
  }

  O.radar = {
    mount: mount,
    mountAll: mountAll,
    normalize: normalize,
    calculateScores: calculateScores,
    validate: validate,
  };

  if (doc) {
    if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', function () { mountAll(doc); });
    else mountAll(doc);
  }
})(typeof window !== 'undefined' ? window : globalThis);
