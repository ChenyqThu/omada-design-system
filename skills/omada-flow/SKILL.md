---
name: omada-flow
description: >-
  Generate offline, self-contained interactive business and system flow diagrams
  powered by AntV X6 in Omada Design System v4.2.1. Supports JSON-only fast build,
  multi-scene switching, drag-and-drop editing, step-by-step keyboard playback
  with cross-iframe hostkey forwarding, bilingual zh/en toggle, and JSON round-trip.
  Triggers: 动态流程图, 可编辑流程图, 分步播放流程, X6 流程图, 业务链路图, interactive flow.
---

# Omada Flow (`omada-flow` · v4.2.1)

Create interactive, editable, step-playable business and system flows powered by the offline self-contained AntV X6 studio.

## Ecosystem Handoff Rules
- **Static architectural / narrative diagram (no drag/edit/playback needed)** → use `omada-diagram`.
- **Live Controller v6.3 network topology UI (`STopologyCanvas`)** → use `omada-ui-kit` *(local sibling skill/repo — NOT exposed by `omada-design-system` Remote MCP)*.
- **Factual product workflows or operational procedures** → query `jarvis-kos` (`source_id: "omada"`) first; mark illustrative samples explicitly as DEMO.

## CLI Entry
Every command below runs through `omada-ds`, the single CLI entry of `@chenyqthu/omada-design-system`. If `omada-ds` is not on `PATH`, invoke `<plugin-root>/bin/omada-ds.mjs` (two levels above `skills/omada-flow/SKILL.md`) or `npx --yes github:ChenyqThu/omada-design-system`.

## Progressive Disclosure (Read On Demand)
All paths resolve inside the package root (print it with `omada-ds root`):
- Always read: `core/rules.md` and `adapters/flow/flow-spec.md`.
- Reference multi-scene JSON seed: `samples/flow-ztp-seed.json`.
- Reference host integration with modal & controls: `samples/flow-and-components.html`.

## Mode A — JSON-Only Fast Mode (Recommended)
Author **only** a `schemaVersion: 1` JSON seed (`project.scenes[]`, node shape `"omada-card"`, `data.type` in `external | role | system | core | outcome | note | data-object | group`, edge `source.cell` / `target.cell`, and `data.step` for playback order), then let the CLI validate and bundle the complete offline HTML with scene tabs, zoom controls, and `?` shortcut sheet:

```bash
omada-ds build-flow my-flow.json \
  -o my-flow.html \
  --title "Order & Provisioning Flow" \
  --subtitle "Interactive two-scene workflow with step playback" \
  --brand omada \
  --theme light
```

## Mode B — Embedded Host Mode (Inside Deck or Narrative Brief)
Embed `<div class="flow-host" data-flow-src="@omada-ds/adapters/flow/x6-flow-studio.html" data-flow-seed="#seedId" data-flow-auto></div>` alongside `<script id="seedId" type="application/json">...</script>`, wire `Omada.flow.controls(host, { scenes })` and `Omada.flow.keys(host, { scenes })`, and bundle with:

```bash
omada-ds build-artifact my-page.html -o my-page.standalone.html
```

## Mandatory Verification Gate
```bash
omada-ds verify-artifact --render my-flow.html
```
Verify exit code `0`: confirms valid X6 `ready` handshake, 0 external network requests, 0 runtime errors, and 0 `axe` WCAG 2.1 AA violations.

## Hard Rules
1. Never invent broken edge endpoints or duplicate scene/cell IDs; use `"shape": "omada-card"` (never legacy `"flow-node"`).
2. Flows inside modals MUST stay lazy-mounted until modal open (`Omada.flow.mountAll` handles this automatically).
3. Never drop `Omada.keys` / `hostkey` integration — clicking the canvas must never break `→` / `←` / `Space` / `?` shortcuts.
4. Keep the bundled X6 renderer 100% offline with zero external CDN links.
