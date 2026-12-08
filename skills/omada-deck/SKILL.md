---
name: omada-deck
description: >-
  Build 1920x1080 TP-Link Omada presentations (L01-L11 Swiss editorial layouts)
  and interactive narrative technical briefs (flip cards, steppers, parent-child
  fold tables, modals, Omada.keys shortcuts) in Omada Design System v4.2.1.
  Compiles to zero-network HTML and exports native editable PowerPoint (.pptx)
  via PptxGenJS + Headless Chrome geometry extraction.
  Triggers: PPT, Deck, 演示文稿, 汇报幻灯片, 方案简报, 技术汇报页, slide deck, pptx.
---

# Omada Deck & Narrative Brief (`omada-deck` · v4.2.1)

Create executive-ready `1920×1080` slide decks (`data-format="deck"`) with native editable `.pptx` export, plus interactive narrative briefing pages (`data-format="web"`).

## Ecosystem Handoff Rules
- **Controller v6.3 product UI demos / PRD interactive prototypes** → use `omada-ui-kit` *(local sibling skill/repo — NOT exposed by `omada-design-system` Remote MCP; never fake Controller UIs with generic deck cards)*.
- **Interactive multi-level capability radar or Smart Axis-Break version timeline** → use `omada-benchmark` (standalone or embedded via `.radar-host` / `.timeline-host` in `data-format="web"` briefs).
- **A4 print flyers, hardware datasheets, or PDF one-pagers** → use `omada-flyer`.
- **Rendered MP4 launch/promo videos** → use `omada-reel` (`omada-promo-director`) *(local sibling studio repo — NOT exposed by `omada-design-system` Remote MCP)*.
- **Real KPIs, roadmaps, or hardware specs** → query `jarvis-kos` (`source_id: "omada"`) first; never fabricate business metrics without labeling DEMO.

## CLI Entry
Every command below runs through `omada-ds`, the single CLI entry of `@chenyqthu/omada-design-system`. If `omada-ds` is not on `PATH`, invoke `<plugin-root>/bin/omada-ds.mjs` (two levels above `skills/omada-deck/SKILL.md`) or `npx --yes github:ChenyqThu/omada-design-system`.

## Progressive Disclosure (Read On Demand)
All paths resolve inside the package root (print it with `omada-ds root`):
1. Always read:
   - `core/rules.md`
   - `skills/omada-deck/references/layouts-L01-L11.md`
2. Reference templates:
   - Full 11-slide master catalog: `samples/deck-layouts-l01-l11.html`
   - Minimal 4-slide starter: `samples/deck-starter.html`
   - Interactive narrative brief (flip cards, stepper, fold table, modal, shortcuts): `samples/html-demo.html` & `samples/patterns.html`

## Multi-Brand & Theme Switches
Set attributes directly on `<html>`:
- `data-format="deck"` (1920×1080 slides) or `data-format="web"` (narrative technical brief)
- `data-brand="omada | omada-pro | vigi | festa"` (all verified `>= 4.5:1` WCAG AA)
- `data-theme="light | dark"` · `data-density="compact | standard | loose"`

## Pure-Node CLI Workflow
```bash
# 1. Optional: search official Omada hardware/topology SVG assets bridged from omada-ui-kit
omada-ds query-assets search eap --bundled

# 2. Bundle any deck or brief HTML into one zero-network standalone HTML (add --embed-cjk if needed)
omada-ds build-artifact my-deck.html -o my-deck.standalone.html

# 3. Export native editable 16:9 PowerPoint (.pptx)
omada-ds export-pptx my-deck.standalone.html -o my-deck.pptx

# 4. Mandatory verification gate (1920x1080 slide bounds + 0 external reqs + axe WCAG AA contrast)
omada-ds verify-artifact --render my-deck.standalone.html
```

## Hard Rules
1. **Brand Logo Rule**: Always render logos with `<span class="brand-logo" role="img" aria-label="Omada"></span>` (add `.on-ink` on `.pg-ink` dark slides). Never use `<img src="...omada-logo.svg">`.
2. **Subtitle Measure**: Full-width left-aligned titles; cap subtitles with `.sec-sub` (`62ch` / `46ch`).
3. **Zero Gradients / Zero Card Shadows**: Flat surfaces (`--paper`, `--paper-alt`, `--ink`) + `1px var(--line)` hairlines; shadows belong strictly to floating modals/overlays.
4. **Slide Bounds**: Every `<section class="pg">` MUST fit cleanly inside `1920×1080` with zero clipped content (`omada-ds verify-artifact --render` enforces this automatically).
5. **Narrative Brief Components**: Use `.flipcard` only for Claim ↔ Evidence pairs, `.omd-shell` only for sequential steps, `.omd-tree` for parent-child reconciliation tables, and register all page shortcuts in `Omada.keys`.
