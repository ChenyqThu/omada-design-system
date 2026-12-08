---
name: omada-diagram
description: >-
  Create or redraw editorial-quality TP-Link Omada diagrams (architecture, sequence,
  swimlane, matrix, roadmap, layered stack, ER, data flow, charts) in self-contained
  HTML/SVG/PNG using Omada Design System v4.2.1. Routes among 27 canonical types,
  extracts and redraws Mermaid/draw.io sources in pure Node.js, bridges official
  Omada hardware/topology SVGs from omada-ui-kit, and enforces WCAG AA verification.
  Triggers: 架构图, 叙事图, 时序图, 泳道图, 矩阵图, 重绘 Mermaid, 重绘 draw.io, editorial diagram.
---

# Omada Diagram (`omada-diagram` · v4.2.1)

Build static, editorial-grade narrative diagrams that communicate one crisp claim per visual using `omada-design-system` tokens and bridged official hardware/topology SVGs.

## Ecosystem Handoff Rules
- **Editable / drag-and-drop / step-playable business flow canvas** → switch to `omada-flow` (AntV X6).
- **Interactive multi-level drill-down capability radar or Smart Axis-Break version timeline** → switch to `omada-benchmark`.
- **Live Omada Controller v6.3 UI topology or PRD prototype** → switch to `omada-ui-kit` *(local sibling skill/repo — NOT exposed by `omada-design-system` Remote MCP; `omada_query_assets` only provides static bridged SVGs/PNGs)*.
- **Rendered MP4 promo videos** → switch to `omada-reel` (`omada-promo-director`) *(local sibling studio repo — NOT exposed by `omada-design-system` Remote MCP)*.
- **Factual product specs, SKUs, or version claims** → query `jarvis-kos` (`source_id: "omada"`) first; never invent metrics or hardware specs.

## CLI Entry
Every command below runs through `omada-ds`, the single CLI entry of `@chenyqthu/omada-design-system`. If `omada-ds` is not on `PATH`, invoke `<plugin-root>/bin/omada-ds.mjs` (two levels above `skills/omada-diagram/SKILL.md`) or `npx --yes github:ChenyqThu/omada-design-system`.

## Progressive Disclosure (Read On Demand)
All relative paths below resolve inside the package root (print it with `omada-ds root`):
1. Always read:
   - `core/rules.md`
   - `adapters/diagram/diagram-spec.md`
   - `skills/omada-diagram/references/style-guide.md`
   - `skills/omada-diagram/references/output-spec.md`
2. Route to **exactly one** canonical type in `adapters/diagram/type-map.json`, then read only its matching recipe in `skills/omada-diagram/references/types/`.
3. Read `references/semantic-patterns.md` only when system dynamics (fan-in queue, policy trace, compensating layers) drive the layout.

## Pure-Node CLI Workflow
```bash
# 1. Optional: extract semantics from draw.io (.drawio/.xml/.svg/.png) or Mermaid (.mmd/.md)
omada-ds drawio-extract input.drawio --out extracted.json
omada-ds mermaid-extract input.md --out extracted.json

# 2. Optional: look up verified Omada hardware/topology/icon SVG assets bridged from omada-ui-kit
omada-ds query-assets search ap --bundled
omada-ds query-assets snippet product/ap

# 3. Compile any HTML diagram anywhere on disk into a zero-network single-file HTML
omada-ds build-artifact my-diagram.html -o my-diagram.standalone.html

# 4. Mandatory verification gate (static AST + Headless Chrome @1440px/@390px + axe WCAG 2.1 AA)
omada-ds verify-artifact --render my-diagram.standalone.html
```

## Hard Rules
1. State the single core claim before drawing; target 4/10 density — delete nodes before decorating.
2. Reference tokens via `var(--...)` and `<html data-brand="omada|omada-pro|vigi|festa" data-theme="light|dark">`; reserve brand highlight for 1–2 focal elements.
3. No CSS/SVG gradients, `backdrop-filter`, decorative shadows, emoji, or remote URLs.
4. Every content `<svg>` MUST carry `role="img"`, local `<title id="...">`, `<desc id="...">`, and `aria-labelledby="..."`; decorative icons use `aria-hidden="true"`.
5. Mermaid and draw.io inputs are **redrawn semantically** — never embed source screenshots or raw tool exports.
