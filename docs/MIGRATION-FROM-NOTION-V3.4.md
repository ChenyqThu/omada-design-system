# Omada Design System Remote MCP (`v4.2.1`) — Legacy Notion Skill (`v3.4.0`) Migration & Capability Boundaries

This document is the authoritative routing and migration contract for remote agents (such as **Notion AI**, **Claude.ai**, and external MCP clients) upgrading from the legacy Notion **Omada Design System v3.4.0** skill attachment to the live **`omada-design-system` Remote MCP (`https://omada-ds.chenge.ink/mcp`)**.

> **Legacy Notion Skill Disposition**: The historical `v3.4.0` Notion Skill page may be retained strictly as a read-only archive; all active authoring, compilation, WCAG AA rendering checks, and `.pptx`/`.pdf` exports should route through `https://omada-ds.chenge.ink/mcp`.

---

## 1. Versioning Policy

`omada-design-system` uses **unified monorepo semantic versioning** (`v4.2.1`). The Remote MCP server, `omada-ds` CLI, `manifest.json`, `plugin.json`, `.claude-plugin/plugin.json`, adapter specs, and all 6 sub-skills (`omada-diagram`, `omada-flow`, `omada-deck`, `omada-flyer`, `omada-stage`, `omada-benchmark`) advance together on a single version tag enforced by automated tests (`tests/run-tests.mjs`).

> Note: Historical milestone subheadings inside `core/rules.md` (such as `v3.2.1 交付边界` or `v3.4.0 舞台边界`) mark the historical release that introduced each rule boundary, not independent sub-component versions.

---

## 2. Explicit Capability Boundaries (What This MCP Does vs. Does NOT Do)

Remote agents MUST NOT treat documentation references to sibling repositories (`omada-ui-kit`, `omada-reel`) as live connected MCP tools.

### A. Live & Executable via `omada-design-system` Remote MCP (`https://omada-ds.chenge.ink/mcp`)
1. **Specification & Template Discovery (`omada_get_spec`)**: Read `core/rules.md`, design tokens, all 6 `SKILL.md` guides, 27 editorial diagram recipes, `L01–L11` deck layouts, adapter specs, canonical samples, and this migration guide (`topic="migration"`).
2. **Bridged Static Visual Assets & Offline QR (`omada_query_assets`, `omada_generate_qr`)**:
   - Query 272 bundled official TP-Link Omada brand marks, hardware product images, topology SVGs, client icons, and UI icons synced read-only from `@chenyqthu/omada-ui-kit`.
   - **Boundary Warning**: These are **static SVG/PNG graphic assets only** for embedding inside decks, flyers, and editorial diagrams. They do **NOT** constitute the interactive React `omada-ui-kit` component library.
3. **Zero-Network HTML + Headless Chrome WCAG 2.1 AA Gate + Native Exports (`omada_build_artifact`)**:
   - Compiles editorial diagrams, narrative briefs, `1920×1080` slide decks, and A4 flyers/datasheets using `@omada-ds/*` aliases into zero-network standalone `.html` files hosted at `https://omada-ds.chenge.ink/artifacts/<id>.html`.
   - Exports native editable **16:9 PowerPoint (`.pptx`)** (with automatic `PingFang SC` fontFace on CJK runs and `Manrope` on Latin runs) and **borderless A4 `.pdf`** (with exact `--expect-pages` enforcement).
4. **AntV X6 Interactive Editable Flows (`omada_build_flow`)**: Compiles `schemaVersion: 1` JSON seeds into multi-scene editable, step-playable offline X6 flow HTMLs.
5. **Competitive Benchmarks & Version Timelines (`omada_build_radar`, `omada_build_timeline`)**:
   - Multi-level drill-down capability radar (`L1 → L2 → L3` weighted scoring + release time evolution).
   - 4-track Smart Axis-Break version timeline (`//` non-linear gap compression, Perfect Zoom, live type/tag filtering).
   - Both accept native `schemaVersion: 1` seeds and raw `tools.chenge.ink` (`radar-compare`) JSON exports.
6. **Prebuilt Stageshow Web Motion Samples (`omada_get_stage`)**:
   - Lists the 4 Omada gold stages + 72 upstream references and serves hosted standalone `.html` previews for the 4 Omada gold stages (`omada-licenses`, `omada-ztp-rollout`, `omada-ai-roaming`, `omada-guard-alert`).
   - **Boundary Warning**: Authoring brand-new custom JSX/TSX Stageshow animations requires a local repository checkout with Vite + React (`pnpm --dir adapters/stage dev`) and cannot be compiled from raw TSX over this MCP.

### B. External Sibling Tools — NOT Connected via This Remote MCP
| Tool / Pillar | Responsibility | Status in Remote MCP / Notion | Agent Behavior Rule |
| :--- | :--- | :--- | :--- |
| **`omada-ui-kit`** (`@chenyqthu/omada-ui-kit`) | Authentic Controller v6.3+ interactive React `S*` component library (`SEmulatorShell`, `SFilterTableBlock`, `OmadaAgentProvider`) & PRD interactive prototypes | **LIVE as separate Remote MCP** (`https://omada-uikit.chenge.ink/mcp`; NOT executed inside `omada-ds.chenge.ink`) | Never claim `omada_query_assets` is full `omada-ui-kit`. Route interactive Controller UI prototype requests to the `omada-ui-kit` Remote MCP (`https://omada-uikit.chenge.ink/mcp`) if connected in the current host, or instruct the user to add it. |
| **`omada-reel`** (`omada-promo-director`) | Rendered MP4 launch/promo films (Remotion 4, ElevenLabs VO, `librosa` beat sync, Veo 3.1 AR plates, G0–G6 QA gates) | **NOT connected as Remote MCP** (local film studio repo only) | Never promise MP4 video generation through this MCP. State clearly that video production routes to `omada-reel` once connected or via local studio execution. |
| **`jarvis-kos`** (`source_id: "omada"`) | Verified product specs, SKUs, Controller User Guides, FAQs, and competitor facts | Separate MCP (`https://kos.chenge.ink/mcp`) | Query `jarvis-kos` if connected in the current host; otherwise explicitly label illustrative figures as `DEMO`. |

---

## 3. Legacy Notion Skill (`v3.4.0`) → Remote MCP (`v4.2.1`) Migration Matrix

| Legacy `v3.4.0` Capability | `v4.2.1` Status | Replacement / Upgrade Path | Known Limits |
| :--- | :--- | :--- | :--- |
| **1920×1080 Deck (`L01–L11` HTML)** | **Replaced & Upgraded** | `omada_build_artifact(..., exportFormat: "pptx", verifyRender: true)` | Now exports **native editable `.pptx`** (CJK uses `PingFang SC`, Latin uses `Manrope`) + Chrome `1920×1080` overflow & WCAG AA gate. |
| **A4 Flyer / Datasheet (`print`)** | **Replaced & Upgraded** | `omada_generate_qr` + `omada_build_artifact(..., exportFormat: "pdf", expectPages)` | Now exports **borderless A4 `.pdf`** with exact page-count enforcement, real inline SVG QR, and 2-page hardware datasheet templates. |
| **27-Type Editorial Diagrams** | **Replaced & Upgraded** | `omada_get_spec(topic="diagram-types")` + `omada_query_assets` + `omada_build_artifact` | Now backed by 272 bridged official `omada-ui-kit` SVG/PNG assets and pure-Node compilation (zero Python dependencies). |
| **AntV X6 Dynamic Flows** | **Replaced & Upgraded** | `omada_build_flow(seed, verifyRender: true)` | JSON-only fast mode with schema validation, scene tabs, and Chrome X6 `ready` handshake check. |
| **Stageshow Web Motion (`omada-stage`)** | **Partially Covered (Preview/Catalog)** | `omada_get_stage(action="list" \| "get")` | Expanded from 1 to **4 Omada gold stages**; custom TSX stage authoring still requires a local Vite/React checkout. |
| **Multi-Level Radar & Axis-Break Timeline** | **Brand-New (Not in v3.4.0)** | `omada_build_radar` & `omada_build_timeline` | Native + `tools.chenge.ink` JSON compatible, L1→L2→L3 drill-down, `timeSnapshots`, and 4-track `//` gap compression. |
| **Multi-Brand Themes (`data-brand`)** | **Brand-New (Not in v3.4.0)** | `omada`, `omada-pro`, `vigi`, `festa` (all 8/8 light×dark WCAG AA) | Auto-switches `.brand-logo` to `Omada Pro` when `data-brand="omada-pro"`. |
| **Draw.io / Mermaid Binary File Extraction** | **Local CLI Only** | `omada-ds drawio-extract` / `omada-ds mermaid-extract` | Remote MCP accepts authored HTML/SVG or JSON directly; binary `.drawio`/`.png` extraction is not yet exposed as an MCP upload tool. |
| **HTML Product UI Mockups** | **Handed Off (LIVE Separate MCP)** | `omada-ui-kit` Remote MCP (`https://omada-uikit.chenge.ink/mcp`) | Replaces generic HTML Controller mockups with authentic React `S*` Controller v6.3 prototypes + `verify-demo.mjs --render` + `OmadaAgentProvider`. |
| **Remotion Promo Videos (`adapters/video/`)** | **Handed Off (Not Connected)** | `omada-reel` (`omada-promo-director`) | Removed from `omada-design-system` to cut 38 MB payload; pending async Remote MCP integration (see Section 4). |

### Known Runtime Notes (CJK & Artifacts)
- **Offline HTML CJK Rendering**: Manrope Latin variable font (68 KB) is inlined into every standalone HTML; Chinese characters use the OS system stack (`PingFang SC` / `Microsoft YaHei` / `Noto Sans SC`) by default so deliverables stay ~230–280 KB. Passing `embedCjk: true` subsets `NotoSansSC-*.woff` only when cached under `~/.cache/omada-design-system/fonts/` on the server host.
- **PDF CJK Rendering**: Borderless A4 PDFs rendered by Mac mini Chrome embed macOS `PingFang SC` glyphs directly into the PDF file, ensuring crisp Chinese rendering across all OS viewers.
- **Artifact Retention & Security**: Hosted URLs under `/artifacts/<slug>-<16hex>.(html|pptx|pdf|svg)` use 128-bit random capability names, strict `connect-src 'none'` CSP on HTML, and 30-day automatic TTL pruning.

---

## 4. Integration Blueprint & Effort Assessment for Unconnected Sibling Tools

### 1. Connecting `omada-ui-kit` (`@chenyqthu/omada-ui-kit@0.7.1`) — Estimated Effort: **0.5–1 Day (Low–Medium)**
- **Architecture**: Synchronous Streamable HTTP Remote MCP on Mac mini (e.g. `https://omada-uikit.chenge.ink/mcp`, reusing the exact `mcp/oauth.mjs` OAuth 2.1 + Cloudflare Tunnel + `launchd` blueprint).
- **Proposed Tools (4)**:
  1. `uikit_query_catalog`: Wraps `scripts/query-catalog.mjs` (`component <Name>`, `search-icons`, `search-assets`, `template <id> --html`) so agents never hallucinate `<S*>` props or icon slugs.
  2. `uikit_get_docs`: Progressive disclosure over `references/docs/{blocks,layout,input,data-display,charts,feedback,emulator-v6,agent,custom-component}.md`.
  3. `uikit_build_demo`: Accepts single-file JSX/HTML demo code, wraps it with pinned `@chenyqthu/omada-ui-kit@0.7.1` (`dist/standalone.js` + `dist/style.css` + `@babel/standalone@7.28.4`, optionally fully inlined offline), runs `scripts/verify-demo.mjs --render` on Mac mini Chrome, and returns a hosted interactive HTTPS preview URL + structured lint/WCAG report.
  4. `uikit_inspect_demo`: Loads a built demo in Headless Chrome and calls `window.__OMADA_AGENT__.snapshot()` / `actAsync()` to verify interactive flows programmatically.
- **Dependencies & Permissions**: Node 22+, Mac mini checkout of `ChenyqThu/omada-ui-kit` (`pnpm build`), local Chrome, OAuth 2.1 `read build` scope (zero production Controller credentials).
- **Acceptance Criteria**: Notion AI builds a multi-tab Controller v6.3 `SEmulatorShell` + `SFilterTableBlock` prototype end-to-end via MCP, passing `verify-demo.mjs --render` (`0` `<||` quick-drawer overlaps, `0` deprecated AntD props, `0` `axe` violations, valid `__OMADA_AGENT__.snapshot()`).

### 2. Connecting `omada-reel` (`omada-promo-director` v0.1.0) — Estimated Effort: **3–5 Days (Medium–High, Async Required)**
- **Why It Requires Async + HITL Architecture**: Rendering a 30–60s `1080p@60→30fps` (`tmix`) Remotion 4 MP4 with FFmpeg and Python QA (`qa_gates.py` G0–G4, `librosa` beat sync) takes **2–10 minutes** (cannot block a synchronous MCP HTTP request), and paid external generators (`riskLevel: "paid"` — ElevenLabs VO, Google Flow Veo 3.1) require an explicit human-in-the-loop (HITL) approval gate per `omada-reel/AGENTS.md` Redline #2.
- **Recommended Two-Phase Rollout** (aligned with `omada-reel`'s Milestone M2 `apps/api` + `apps/worker` + `@omada-reel/action-graph`):
  - **Phase 1 (~1–1.5 Days — Synchronous Storyboard, Lint & Keyframe Preview MCP)**:
    - Tools: `reel_get_sop`, `reel_validate_manifest` (`FilmManifestSchema` + `lint_film.mjs`), `reel_render_stills` (renders 3–5 1080p keyframe PNGs + `contact_sheet.jpg` in ~8–15s via Remotion `still`). Zero paid APIs, safe for Notion AI storyboard iteration.
  - **Phase 2 (~2–3.5 Days — Async Render Worker + Paid HITL Gate on Mac mini)**:
    - Tools: `reel_submit_render_job` → returns `jobId` (enqueues into `apps/worker`); `reel_get_job_status` → polls progress and returns hosted `.mp4`, `.srt`, `contact_sheet.jpg`, and `qa_gates.py` G0–G4 JSON report URLs; `reel_request_paid_generation` → creates a pending approval ticket requiring explicit owner confirmation before invoking ElevenLabs or Veo 3.1.
- **Dependencies & Permissions**: Node 22+, Remotion 4 + FFmpeg + Python 3 (`librosa`, `opencv`/`pillow`, `qa_gates.py`) on Mac mini, AES-256-GCM BYOK secret store (`[REDACTED]` in all MCP outputs), separate OAuth scopes (`reel:plan`, `reel:render`, `reel:paid_approve`).
- **Acceptance Criteria**: Phase 1 validates a `FilmManifest` JSON and returns a hosted `contact_sheet.jpg` over HTTPS; Phase 2 completes an async 15s dry-run MP4 render passing `qa_gates.py` G0–G4 with zero leaked secrets and blocks unapproved `riskLevel: "paid"` calls with an explicit confirmation prompt.
