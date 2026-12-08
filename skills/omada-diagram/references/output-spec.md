# Output specification

| Size | View box / canvas | Minimum label | Typical use |
|---|---:|---:|---|
| `doc-inline` | 720×480 | 12px | Notion/doc column |
| `doc-wide` | 1120×640 | 12px | wide document embed |
| `slide-16x9` | 1600×900 | 16px | deck/projector |
| `slide-4x3` | 1200×900 | 16px | legacy deck |
| `social-og` | 1200×630 | 18px | link preview |
| `social-square` | 1080×1080 | 18px | social card |
| `print-a4-landscape` | 1123×794 | 12px | A4 print |
| `print-letter-landscape` | 1056×816 | 12px | US Letter print |
| `fit` | content bounds + 32px | 12px | reusable SVG |

Outputs: `html`, `svg`, `png`, `html+png`. HTML and SVG are self-contained. PNG is rendered from the reviewed HTML/SVG at 2× scale. Never stretch one size into another; reflow the geometry and type ramp.

Detail levels:
- `simplified`: preserve the conclusion and primary path only.
- `balanced`: default; preserve all meaningful actors and labels.
- `faithful`: preserve source semantics, not source ugliness.
