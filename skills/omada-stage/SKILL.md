---
name: omada-stage
description: >-
  Build looping Omada product motion stages for websites, launch pages, and release
  notes using Stageshow (vendored MIT) under the Omada look (look-omada.css tokens,
  fonts, .omd-stage-mark). Routes across 4 Omada gold stages plus 72 indexed upstream
  examples via stage-map.json, films/gates desktop and 390px views, and compiles a
  ~500 KB zero-network single-file HTML in pure Node.js.
  Triggers: 产品动效, 官网动效, faux UI, hero 动画, 功能卡片, bento 动效, 光标演示, product stage.
---

# Omada Stage (`omada-stage` · v4.2.1)

Build lightweight (~500 KB), zero-network looping faux-UI animations for product websites, launch hero sections, feature cards, and release notes.

## Ecosystem Handoff Rules
- **Rendered MP4 launch/promo videos with VO & beat-synced music** → use `omada-reel` (`omada-promo-director`) *(local sibling studio repo — NOT exposed by `omada-design-system` Remote MCP)*.
- **Full interactive Controller v6.3 PRD prototypes** → use `omada-ui-kit` *(local sibling skill/repo — NOT exposed by `omada-design-system` Remote MCP)*.
- **Static architectural visuals** → use `omada-diagram`; **editable business flows** → use `omada-flow`.
- **Real feature behavior & product claims** → verify in `jarvis-kos` (`source_id: "omada"`) first; mark illustrative counts clearly as Demo.

## CLI Entry
Every command below runs through `omada-ds`, the single CLI entry of `@chenyqthu/omada-design-system`. If `omada-ds` is not on `PATH`, invoke `<plugin-root>/bin/omada-ds.mjs` (two levels above `skills/omada-stage/SKILL.md`) or `npx --yes github:ChenyqThu/omada-design-system`.
Stage preview and builds need a repo checkout with `pnpm install`: Vite and React are dev dependencies, so a copy fetched by `npx` cannot build stages.

## Progressive Disclosure (Read On Demand)
All paths resolve inside the package root (print it with `omada-ds root`):
1. Always read:
   - `adapters/stage/stage-spec.md`
   - `skills/stageshow/SKILL.md`
2. Before building, read `skills/stageshow/references/craft.md`, `framing.md`, and `motion.md`.
3. Select **1–3 starting examples** from `adapters/stage/stage-map.json` (never dump the entire `skills/stageshow/examples/` directory):
   - **Start from the 4 Omada Gold examples first**:
     - `omada-licenses` — Omada Central Pro License activation & rolling totals
     - `omada-ztp-rollout` — Zero-Touch Cloud Provisioning across two branch sites
     - `omada-ai-roaming` — AI RF Optimization (Ch 36 → 6 GHz 320 MHz, latency & health choreography)
     - `omada-guard-alert` — Dark-theme SG3428XMP Port Loop Auto-Isolation stacked stage
   - Otherwise match `route: "gold"` entries in `stage-map.json` by `omadaUse`, opening only that entry's `files` and `refs`.
4. Before handover, read `skills/stageshow/references/rehearse.md`, `verify.md`, and `review.md`.

## Craft Boundary Rules
- **Inside `.ss-stage`**: Stageshow craft governs shadows, glass, window chrome, and micro-motion (`core/rules.md` flat/no-shadow visual bans do NOT apply inside a stage).
- **Brand & Tokens**: Wrap every stage in `className="look-omada"` (`adapters/stage/look-omada.css`); use `.omd-stage-mark` for the Omada mark.
- **Zero Third-Party Identity**: Never ship upstream app icons (`app-icons`), `kit/brands`, or third-party product names.

## Pure-Node CLI Workflow
```bash
# 1. Preview locally in Vite
pnpm --dir "$(omada-ds root)/adapters/stage" dev

# 2. Typecheck & sync stage-map.json after adding a new Omada example
pnpm --dir "$(omada-ds root)/adapters/stage" typecheck
omada-ds build-stage-map

# 3. Build single-file offline HTML (zero Python fontTools required; pass --embed-cjk if needed)
omada-ds build-stage <example-id>

# 4. Mandatory verification gate (desktop + 390px overflow + 0 external requests + 0 runtime errors)
omada-ds verify-artifact --render \
  "$(omada-ds root)/dist/stage/<example-id>.html"
```
