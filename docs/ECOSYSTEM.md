# Omada Agent Skill Matrix & Ecosystem Architecture

TP-Link Omada's AI-native engineering and product workflow is organized into **five orthogonal, independently maintained repositories/layers**. Each pillar owns a distinct domain, toolchain, and visual/operational rule set so agents load only what a task requires with zero rule bleed.

## 1. The Five-Pillar Omada Skill Matrix

| Pillar | Repository / Service | Primary Responsibility | Key Skills & Artifacts |
| :--- | :--- | :--- | :--- |
| **1. Knowledge & Truth Layer** | **Jarvis KOS (`omada` brain)** | Single source of truth for product specs, Controller User Guides (`ug/`), FAQs (`faq/`), Network Intel, terminology, and competitor evidence | `kos-knowledge` → planned dedicated **`omada-brain`** curation & retrieval skill |
| **2. Product UI Layer** | **`omada-ui-kit`** (`@chenyqthu/omada-ui-kit`) | Authentic Controller v6.3+ React/AntD 6 `S*` components, interactive PRD prototypes, Figma hardware/icon catalogs, and `OmadaAgentProvider` / WebMCP | `omada-ui-kit` |
| **3. Brand Editorial & Visual Layer** | **`omada-design-system`** (this repo) | Executive decks (`L01–L11` + editable `.pptx`), A4 flyers & datasheets (borderless PDF + offline QR), 27-type editorial diagrams, AntV X6 dynamic business flows, Stageshow web motion, and interactive multi-level radar + Smart Axis-Break version timelines | `omada-diagram`, `omada-flow`, `omada-deck`, `omada-flyer`, `omada-stage`, `omada-benchmark` |
| **4. Product Film Studio Layer** | **`omada-reel`** | Remotion 4 deterministic motion engine (`@omada-reel/motion-kit`), native `omada-ui-kit` macro UI shots, ElevenLabs VO + `librosa` beat sync, Veo 3.1 AR plates, 60→30fps `tmix` optical master, G0–G6 gates | `omada-promo-director` |
| **5. Live Controller Ops Layer** | **`omada-skill`** | Omada OpenAPI TypeScript SDK (2,269 ops), guarded two-phase commit MCP server, and network operations runbooks | `omada-alert-triage`, `omada-bulk-site-onboard`, `omada-guest-portal-wizard`, `omada-wifi-troubleshoot`, `omada-support-assist` |

## 2. Cross-Pillar Handoff Contracts

1. **Knowledge → All Execution Pillars**: Before generating KPI slides (`omada-deck`), hardware datasheets (`omada-flyer`), architecture diagrams (`omada-diagram`), PRD screens (`omada-ui-kit`), or launch video scripts (`omada-reel`), agents query `jarvis-kos` with `source_id: "omada"` to lock verified SKUs, firmware/Controller version scope, and terminology. Unverified placeholders must be explicitly marked `DEMO`.
2. **`omada-ui-kit` → `omada-design-system`**:
   - Official brand marks (`omada-logo-pro.svg`), device SVGs, and icon catalogs are synced read-only via `pnpm sync:uikit` into `core/uikit-assets.json` + `core/assets/uikit/`.
   - Shared foundation hex values (`#00A870`, semantic status colors, paper/text neutrals) are continuously checked via `pnpm check:tokens` (`scripts/check-token-bridge.mjs`), while intentional role differences (Controller topbar gradient & blue link vs. Editorial flat surfaces & high-contrast green link) remain cleanly isolated.
3. **`omada-design-system` → `omada-reel`**:
   - Rendered MP4 launch videos are unified into `omada-reel`.
   - The v3.3 `earshot` UI sound-effect role palette (`omada-kit.json`) is archived at [docs/sfx-omada-kit.json](./sfx-omada-kit.json) for optional adoption inside `omada-reel`'s `audio_pipeline.py`.
   - Stageshow web motion outputs (`dist/stage/*.html`) can still be captured as deterministic browser plates if needed.
4. **`tools.chenge.ink` (`radar-compare`) → `omada-benchmark`**:
   - Both `scripts/build-radar.mjs` and `scripts/build-timeline.mjs` (plus their runtime adapters) natively ingest raw JSON exports from `tools.chenge.ink` (`RadarChart` and `VersionTimeline` schemas) alongside Omada `schemaVersion: 1` seeds, rendering them into zero-network, WCAG 2.1 AA Omada editorial artifacts without touching the upstream web app.

## 3. Blueprint for the Next Pillar: Dedicated `omada-brain` Knowledge Skill

The existing `kos-knowledge` skill is a concise generic MCP reference. Building a dedicated **`omada-brain`** skill turns the `omada` KOS source into an active, self-maintaining product knowledge engine with three closed loops:

1. **Fact-Grounded Retrieval & Anti-Hallucination SOP**:
   - Standard query sequence: `search` (exact model SKU / error code) → `query(source_id="omada")` (semantic synthesis) → `get_page(slug)` (deep read) → version-fence check (e.g., Controller v5.15 vs v6.3 vs v6.4; Essentials vs Standard vs Omada Central Pro).
   - Output contract: every retrieved claim carries `[slug]` citation and version tag; missing specs return an explicit `GAP` list instead of guessed numbers.
2. **Canonical Taxonomy & Structured Ingestion Templates**:
   - `products/<series>/<sku>` — Hardware SKU cards (Wi-Fi gen, RF specs, ports/PoE budget, dimensions, target vertical, regional status)
   - `releases/controller-<ver>` — Release syntheses (headline features, UI paths, license tier matrix, breaking changes)
   - `playbooks/<vertical>` — Hospitality / MDU / Education / Retail reference architectures, BOMs, and deployment sizing rules
   - `competitors/<vendor>` — Evidence-backed comparisons (UniFi / Meraki / Aruba) with date stamps and caveats
   - `glossary/en-zh-terms` — Official bilingual UI & marketing term lock shared across `omada-ui-kit`, `omada-design-system`, and `omada-reel`
3. **Continuous Curation & Gap-Audit Loop**:
   - Periodically run KOS `wanted_pages`, `find_orphans`, `find_conflicts`, and `open_loops` to surface outdated version conflicts and missing SKU pages.
   - Normalize raw PRDs, release notes, PDFs, and Feishu briefs into atomic `[[slug]]`-linked Markdown pages with strict YAML frontmatter (staging via `put_page` or publishing directly to `--source omada` on the KOS host).
