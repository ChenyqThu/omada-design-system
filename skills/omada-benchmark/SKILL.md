---
name: omada-benchmark
description: >-
  Build interactive, zero-network competitive benchmark reports and version evolution
  timelines in Omada Design System v4.2.1: multi-level drill-down radar charts
  (L1 Overview -> L2 Sub-Dimensions -> L3 Evidence Table + release time evolution)
  and 4-track Smart Axis-Break version timelines (Best-Fit anti-collision layout,
  non-linear // gap compression, Perfect Zoom, live type/tag filtering). Compatible
  with both native JSON seeds and raw tools.chenge.ink (radar-compare) JSON exports.
  Triggers: 多级雷达图, 穿透雷达图, 竞品对比雷达, 能力评估, 智能断轴时间轴, 版本演进时间轴,
  radar benchmark, drill-down radar, axis-break timeline, version timeline.
---

# Omada Benchmark & Evolution (`omada-benchmark` · v4.2.1)

Build interactive, publication-grade competitive evaluations and product history visuals with **zero external runtime dependencies** (pure native SVG + DOM adapters inside `omada-design-system`).

## Scope & Ecosystem Handoff Rules
- **Included**:
  1. **Multi-Level Drill-Down & Time-Evolution Radar** (`adapters/radar/` + `scripts/build-radar.mjs`): L1 weighted radar → click spoke or pill to drill down into L2 sub-dimension radar → L3 collapsible micro-leaf evidence table + chronological `timeSnapshots` slider/overlay.
  2. **4-Track Smart Axis-Break Version Timeline** (`adapters/timeline/` + `scripts/build-timeline.mjs`): Cost-based Best-Fit 4-track placement (`Top/Bottom × L0/L1`), automatic `//` Smart Axis Breaks for sparse multi-year gaps, Perfect Zoom (`+`/`−`/`F`/`B`), and live Event Type + Tag filtering.
- **Explicitly Excluded**: Do not generate product-matrix petal charts or manpower Sankey charts here.
- **Static editorial diagrams / 2x2 matrices / roadmaps** → use `omada-diagram`.
- **1920×1080 executive slides / editable `.pptx`** → use `omada-deck` (or embed `.radar-host` / `.timeline-host` inside a `data-format="web"` narrative brief).
- **Fact-grounding & Provenance**: Always query `jarvis-kos` (`source_id: "omada"`) or import verified `tools.chenge.ink` (`Omada-Compare`) JSON exports before assigning competitive scores or release dates. Any illustrative/unverified fixture MUST be explicitly labeled `DEMO`.

## CLI Entry
Every command below runs through `omada-ds`, the single CLI entry of `@chenyqthu/omada-design-system`. If `omada-ds` is not on `PATH`, invoke `<plugin-root>/bin/omada-ds.mjs` (two levels above `skills/omada-benchmark/SKILL.md`) or `npx --yes github:ChenyqThu/omada-design-system`.

## Progressive Disclosure (Read On Demand)
All relative paths below resolve inside the package root (print it with `omada-ds root`):
1. Always read:
   - `core/rules.md`
2. Read the adapter spec matching the requested visual:
   - Multi-level radar: `adapters/radar/radar-spec.md` + `samples/radar-sdn-seed.json`
   - Smart axis-break timeline: `adapters/timeline/timeline-spec.md` + `samples/timeline-evolution-seed.json`
   - Combined narrative brief: `samples/benchmark-brief.html`

## Mode A — JSON-Only Fast Build (Default)
Generate or accept a JSON seed (native `schemaVersion: 1` **or** raw `tools.chenge.ink` / `radar-compare` export) and compile directly to a single-file offline HTML:

```bash
# 1a. Multi-level drill-down radar benchmark
omada-ds build-radar \
  seed-radar.json -o dist/benchmark-radar.html \
  --title "Enterprise SDN Benchmark" \
  --brand omada --theme light

# 1b. 4-track Smart Axis-Break version timeline
omada-ds build-timeline \
  seed-timeline.json -o dist/product-timeline.html \
  --title "Omada SDN Evolution" \
  --brand omada --theme light

# 2. Mandatory verification gate (0 external reqs + @1440px/@390px + axe WCAG 2.1 AA + ready status)
omada-ds verify-artifact --render \
  dist/benchmark-radar.html dist/product-timeline.html
```

## Mode B — Embed Inside Narrative Briefs (`data-format="web"`)
Mount one or both widgets directly inside any `omada-design-system` HTML brief and compile with `omada-ds build-artifact`:
- Include `@omada-ds/adapters/radar/radar.css` + `@omada-ds/adapters/radar/omada-radar.js` and place `<div class="radar-host" data-radar-seed="#radarSeed" data-radar-auto></div>`.
- Include `@omada-ds/adapters/timeline/timeline.css` + `@omada-ds/adapters/timeline/omada-timeline.js` and place `<div class="timeline-host" data-timeline-seed="#timelineSeed" data-timeline-auto></div>`.
- Reference `samples/benchmark-brief.html` for a complete combined brief template.

## Hard Rules
1. **Flat Swiss Editorial Styling**: No CSS/SVG gradients, no card drop shadows, no `backdrop-filter`; vendors map deterministically onto `--chart-1..8` with distinct marker shapes (`circle`, `diamond`, `rect`, `triangle`) and flat `12%` polygon fill opacity.
2. **Accessible SVG & Controls**: Every chart `<svg>` has `role="img"`, `<title id>`, `<desc id>`, and `aria-labelledby` (no focusable children inside `role="img"`); range sliders carry `aria-label`.
3. **Mobile Overflow Discipline**: Wide timeline canvases remain inside `.omd-tl-viewport { overflow-x: auto }` so `documentElement.scrollWidth <= window.innerWidth` holds at `@390px`.
4. **Always Verify**: Never deliver an HTML artifact without passing `omada-ds verify-artifact --render` (`data-radarStatus === 'ready'` / `data-timelineStatus === 'ready'`, 0 `axe` WCAG 2.1 AA violations).
