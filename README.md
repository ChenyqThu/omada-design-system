# Omada Design System (`v4.2.1`)

Standalone, pure-Node.js **Brand Editorial & Visual Deliverable System** for TP-Link Omada, decoupled from Notion and engineered as a 6-skill plugin repository (~5.5 MB Git-tracked, zero Python `pip` dependencies).

## 1. Six Orthogonal Agent Skills

| Skill | Deliverables | Key CLI Commands |
| :--- | :--- | :--- |
| **`omada-diagram`** | 27 canonical static editorial diagrams, Mermaid/draw.io semantic redraw | `drawio-extract.mjs`, `mermaid-extract.mjs`, `build-artifact.mjs`, `verify-artifact.mjs --render` |
| **`omada-flow`** | AntV X6 interactive, editable, step-playable business/system flows | `build-flow.mjs <seed.json> -o out.html`, `verify-artifact.mjs --render` |
| **`omada-deck`** | 1920×1080 presentations (`L01–L11`), native editable `.pptx`, narrative briefs | `build-artifact.mjs`, `export-pptx.mjs`, `verify-artifact.mjs --render` |
| **`omada-flyer`** | A4 product flyers, 2-page hardware datasheets, comparison briefs, borderless PDFs | `generate-qr.mjs`, `build-artifact.mjs`, `export-pdf.mjs --expect-pages N`, `verify-artifact.mjs --render` |
| **`omada-stage`** | Stageshow looping product UI animations for web/launch pages (4 Omada gold + 72 upstream) | `adapters/stage/scripts/build_stage.mjs`, `build_stage_map.mjs`, `verify-artifact.mjs --render` |
| **`omada-benchmark`** | Multi-level drill-down capability radar (`L1 → L2 → L3` + time evolution) & 4-track Smart Axis-Break version timeline (native + `tools.chenge.ink` JSON compatible) | `build-radar.mjs`, `build-timeline.mjs`, `verify-artifact.mjs --render` |

> **Ecosystem Boundaries** (see [docs/ECOSYSTEM.md](./docs/ECOSYSTEM.md)):
> - Controller v6.3 interactive product UI & PRD prototypes → **`omada-ui-kit`**
> - Rendered MP4 promo films, VO & beat-synced launch videos → **`omada-reel`** (`omada-promo-director`; archived earshot UI SFX map saved in [docs/sfx-omada-kit.json](./docs/sfx-omada-kit.json))
> - Verified product specs, SKUs, FAQs & competitor intel → **`jarvis-kos`** (`source_id: "omada"` / Omada Brain)

## 2. Quick Start & Skill Installation

**Antigravity / Gemini Plugin (all 6 skills + CLI bundled)**:
```bash
agy plugin install https://github.com/ChenyqThu/omada-design-system
```

**Multi-Agent Skills CLI (Claude Code / Codex / Cursor / Windsurf / Alma)**:
```bash
npx skills add ChenyqThu/omada-design-system
```

**Local Checkout & Global CLI (`omada-ds`)**:
```bash
pnpm install
npm link                 # puts omada-ds on PATH
pnpm sync:local-skills   # installs all 6 skills into ~/.gemini/config/skills/
```

## 3. Unified Pure-Node CLI Reference

Every command is reachable through the single `omada-ds` entry (`bin/omada-ds.mjs`). The six `SKILL.md` files call only `omada-ds`, so they work from any directory and on any machine:

```bash
npm link                 # once per checkout: puts omada-ds on PATH
omada-ds help            # list commands
omada-ds root            # print the package root (core/, adapters/, samples/)
omada-ds build-radar samples/radar-sdn-seed.json -o dist/radar-sdn.html
```

Inside a checkout the same scripts are also exposed as `pnpm` scripts:

```bash
# Build any standalone HTML anywhere on disk (supports @omada-ds/* and @uikit/* aliases)
pnpm build:artifact path/to/deck.html -o path/to/deck.standalone.html
# Add --embed-cjk to subset & inline NotoSansSC from ~/.cache/omada-design-system/fonts/ via WASM subset-font

# JSON-only X6 interactive flow build
pnpm build:flow samples/flow-ztp-seed.json -o dist/flow-ztp.html --title "ZTP Flow"

# JSON-only multi-level drill-down radar & Smart Axis-Break version timeline (accepts native or tools.chenge.ink JSON)
pnpm build:radar samples/radar-sdn-seed.json -o dist/radar-sdn.html
pnpm build:timeline samples/timeline-evolution-seed.json -o dist/timeline-evolution.html

# Export native editable 16:9 PowerPoint (.pptx) from any deck HTML
pnpm export:pptx dist/deck-layouts-l01-l11.html -o dist/deck-layouts-l01-l11.pptx

# Export borderless A4 PDF with exact page-count enforcement
pnpm export:pdf dist/flyer-datasheet.html -o dist/flyer-datasheet.pdf --expect-pages 2

# Generate offline accessible SVG QR code
pnpm qr "https://omada.tp-link.com/pro" --id qr-pro --label "Omada Pro"

# Query bridged hardware & icon SVGs from @chenyqthu/omada-ui-kit
pnpm assets info
pnpm assets search eap --bundled
pnpm assets snippet product/ap

# Verify static rules + Headless Chrome file:// load + viewport overflow + axe WCAG 2.1 AA contrast
pnpm verify:render dist/*.html dist/stage/*.html
```

## 4. Multi-Brand Semantic Themes (`data-brand`)

All 4 sub-brand palettes are verified `>= 4.5:1` WCAG AA in both light and dark modes (`pnpm check:tokens`):
- `data-brand="omada"` — Standard Omada Green (`#00A870` / action `#008055`)
- `data-brand="omada-pro"` — Enterprise Deep Teal (`#0A7171` / auto-switches `.brand-logo` to `omada-logo-pro.svg`)
- `data-brand="vigi"` — Commercial Surveillance Blue (`#0069CB`)
- `data-brand="festa"` — Cloud Indigo (`#4F46E5`)

## 5. Development & Verification Scripts

- `pnpm mcp:serve` / `omada-ds serve-mcp` — Launch the full-power Remote MCP server (`Streamable HTTP` + `OAuth 2.1` + `Bearer API Key`, see [mcp/README.md](./mcp/README.md)).

- `pnpm build` — Sync tokens, build all `samples/*.html`, compile `flow-ztp`, `radar-sdn`, `timeline-evolution` JSON seeds, and build all 4 Omada Stageshow gold HTMLs into `dist/`.
- `pnpm check:tokens` — Verify `core/tokens.snapshot.json`, `omada-ui-kit` foundation alignment, and 8/8 `data-brand × data-theme` WCAG AA contrast ratios.
- `pnpm check:stage` — Verify `adapters/stage/stage-map.json` synchronization (`omada: 4`, `upstream: 72`).
- `pnpm sync:uikit` — Refresh bridged official SVGs and `core/uikit-assets.json` from sibling `../omada-ui-kit`.
- `pnpm test` — Run pure-Node `node --test` unit & integration suite (`tests/run-tests.mjs`).
