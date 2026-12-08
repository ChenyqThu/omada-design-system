# Omada Editorial Diagram Adapter · v3.2

## Positioning

This adapter packages the **editorial diagram capability** into Omada Design System without polluting `core/`.

- Use `adapters/diagram/` for static narrative diagrams, slide illustrations, system overviews, matrices and charts.
- Use `adapters/flow/` when the user needs live editing, drag/drop, step playback, graph layout or JSON round-trip.
- A Mermaid or draw.io source is **redrawn**, not embedded. Preserve meaning; replace layout and style.

## Generation pipeline

1. Choose a semantic pattern when behavior matters.
2. Route to the nearest of 27 canonical visual types in `type-map.json`.
3. Pick target: `html | svg | png | html+png`.
4. Pick size: `doc-inline | doc-wide | slide-16x9 | slide-4x3 | social-og | social-square | print-a4-landscape | print-letter-landscape | fit`.
5. Pick detail: `simplified | balanced | faithful`.
6. Pick variant: `light | dark | full-editorial`. Static light is the default.
7. Generate one self-contained HTML/SVG. Run the validator and visual QA.

## Editorial rules

- Density target is 4/10. Delete before decorating.
- One reading order. Every node earns its place.
- Reserve `var(--brand)` for one or two focal elements; use direct labels.
- No gradients, glass, decorative shadows, emoji, remote assets or generic rounded-box wallpaper.
- Use 4px geometry grid, orthogonal connectors and explicit arrowheads.
- Use tokens from `core/`; self-contained exports may inline the token definitions but all authored styles still reference `var(--...)`.
- SVG must have `role="img"`, `aria-labelledby`, and first-child `<title>` + `<desc>` with unique IDs.
- Static output is complete by default. Motion is opt-in (`reveal | step | loop`) and must have a complete reduced-motion frame.

## Type routing

`type-map.json` is the machine-readable source. `skills/diagram-design/references/types/` contains one compact recipe per type. The consultant 2×2 is a `quadrant` variant, not a 28th type.

## Handoff to the flow adapter

Escalate to `adapters/flow/` only when one of these is required: editable canvas, movable nodes, live edge routing, scenario switching, authoring controls, JSON write-back. Otherwise stay static and editorial.
