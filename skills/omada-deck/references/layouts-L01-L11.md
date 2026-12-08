# Omada Deck Canonical Slide Layouts (`L01–L11`)

Reference master implementation: `samples/deck-layouts-l01-l11.html`.
Every slide is `<section class="pg">` (`1920×1080`) with `.chrome`, optional `.head`, `.body`, and `.foot` (`.brand-logo`, add `.on-ink` on `.pg-ink`).

| ID | Layout Name | Primary Classes | Best Use Case |
| :--- | :--- | :--- | :--- |
| **L01** | Cover / Hero Ink | `.pg.pg-ink`, `.dotfield`, `.body.body-center`, `.h-hero`, `.lead` | Opening title slide with 2-line light/bold headline |
| **L02** | Section Divider | `.pg.pg-alt`, `.body.body-center`, `.kicker`, `.h-hero`, `.sec-sub` | Chapter transition introducing a major pillar |
| **L03** | Executive KPI & Databars | `.stat-row`, `.stat`, `.grid-2`, `.databar` | Quantitative review, adoption, SLA & progress bars |
| **L04** | 3/4-Column Pillar Matrix | `.grid-3` or `.grid-4`, `.card`, `.c-num` | Architecture pillars, capability overview, product lineups |
| **L05** | Asymmetric 7:5 Split | `.grid-7-5`, `.sec-sub`, `.callout`, bridged `omada-ui-kit` visual | Narrative left + hardware graphic or diagram slot right |
| **L06** | Horizontal Roadmap Timeline | `.timeline-h`, `.tl-node`, `.pri.pri-0/1/2` | Quarterly milestones, release trains, delivery phasing |
| **L07** | Side-by-Side Comparison Duo | `.duo`, `.vrule`, `table.tbl` | Before vs. After, competitor comparison, option trade-offs |
| **L08** | Linear Process Flow | `.flow`, `.node` (`.is-brand`), `.conn` | 3–5 stage end-to-end pipelines and operational loops |
| **L09** | 6-Card Evidence / Bento Grid | `.grid-6`, `.v-card`, `.v-ver`, `.v-core` | Verification gates, feature checklists, 6-point evidence |
| **L10** | Full-Canvas Diagram / X6 Flow | `.arch-frame` + accessible `<svg>` or `.flow-host` (`720px`) | Architecture topology or live interactive X6 flow slide |
| **L11** | Closing Lockup / Next Steps | `.pg.pg-ink`, `.dotfield`, `.body.body-center`, `.dot-live` | Final decision summary, CTA, and brand lockup |

## Editable PPTX Export Tips
- Keep copy in semantic HTML tags (`h1`–`h4`, `p`, `.stat`, `table.tbl`) so `scripts/export-pptx.mjs` emits **native editable PowerPoint text boxes and tables**.
- Use inline `<svg role="img" aria-labelledby="...">` or bridged `<img>` assets for diagrams/hardware so `export-pptx.mjs` embeds crisp 2× PNG graphics cleanly beside editable text.
