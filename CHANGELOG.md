# Changelog

## 4.2.1 — 2026-12-08

Remote MCP clarity, unified versioning, migration documentation, and CJK PPTX polish (based on live Notion AI integration audit).

### Fixed & Added
- Unified monorepo version tag (`v4.2.1`) across all 6 `skills/*/SKILL.md`, adapter specs, core rules, manifests, and sample headers, with an automated version-drift guard in `tests/run-tests.mjs`.
- Added [docs/MIGRATION-FROM-NOTION-V3.4.md](./docs/MIGRATION-FROM-NOTION-V3.4.md) (exposed directly over MCP via `omada_get_spec(topic="migration")` and resource `omada://migration`), mapping legacy Notion Skill `v3.4.0` → Remote MCP `v4.2.1` and detailing integration plans for unconnected sibling tools `omada-ui-kit` and `omada-reel`.
- Hardened MCP `initialize` instructions, `omada_get_spec(topic="overview")` `capabilityBoundaries`, `omada_query_assets`, and `omada_get_stage` descriptions so remote agents clearly distinguish live MCP tools from static bridged assets and unconnected local sibling repos (`omada-ui-kit`, `omada-reel`).
- `scripts/export-pptx.mjs`: auto-selects `PingFang SC` fontFace for CJK text runs (keeping `Manrope` for Latin/numeric runs and `Menlo` for monospace), improving Chinese display in exported `.pptx` slides.
- Added `embedCjk` passthrough parameter to `omada_build_radar`, `omada_build_timeline`, and `omada_build_flow`.

## 4.2.0 — 2026-12-07

Full-power Remote MCP Server (`Streamable HTTP` + `OAuth 2.1` + `Static Bearer API Key`) for Notion AI, Claude.ai, Claude Code, Cursor, and Antigravity.

### Added
- `mcp/` (`oauth.mjs`, `tools.mjs`, `server.mjs`, `admin-cli.mjs`): zero-extra-dependency Streamable HTTP MCP server exposing 8 tools (`omada_get_spec`, `omada_query_assets`, `omada_generate_qr`, `omada_build_radar`, `omada_build_timeline`, `omada_build_flow`, `omada_build_artifact` with `.pptx`/`.pdf` export + Headless Chrome WCAG AA verification, and `omada_get_stage`) plus hosted capability artifact URLs (`/artifacts/*`).
- OAuth 2.1 discovery (`/.well-known/oauth-protected-resource`, `/.well-known/oauth-authorization-server`), RFC 7591 Dynamic Client Registration (`/register`), PKCE `S256` consent (`/authorize` gated by Owner API Key), and `/token` (`authorization_code`, `client_credentials`, `refresh_token`).
- `mcp/deploy/install-mac-mini.sh` & `mcp/README.md`: idempotent Mac mini `launchd` + dedicated Cloudflare Tunnel (`omada-ds.chenge.ink`) deployment kit.
- Programmatic exports `queryAssets` in `scripts/query-assets.mjs` and `verifyArtifact` in `scripts/verify-artifact.mjs`; `serve-mcp` and `mcp-auth` commands in `bin/omada-ds.mjs`.

## 4.1.0 — 2026-12-07

Standalone multi-agent plugin release adding competitive benchmark visualization, a portable single-entry CLI, and cross-agent plugin manifests.

### Added
- `skills/omada-benchmark/SKILL.md`: 6th orthogonal agent skill covering multi-level drill-down capability radars (`L1 → L2 → L3` + chronological `timeSnapshots`) and 4-track Smart Axis-Break version timelines (`//` non-linear gap compression, Perfect Zoom, live type/tag filtering).
- `adapters/radar/` & `adapters/timeline/`: zero-dependency native SVG/DOM adapters (`omada-radar.js`, `omada-timeline.js`) compatible with both Omada `schemaVersion: 1` seeds and raw `tools.chenge.ink` (`radar-compare`) JSON exports.
- `scripts/build-radar.mjs` & `scripts/build-timeline.mjs`: JSON-only offline HTML builders (`build:radar`, `build:timeline`) with `verify-artifact.mjs --render` readiness assertions (`data-radarStatus === 'ready'`, `data-timelineStatus === 'ready'`).
- `bin/omada-ds.mjs`: unified pure-Node CLI entry (`omada-ds`) removing all machine-specific paths from every `SKILL.md`.
- `plugin.json` & `.claude-plugin/plugin.json`: native plugin manifests for Antigravity / Gemini CLI and Claude Code.
- Canonical benchmark samples: `samples/radar-sdn-seed.json`, `samples/timeline-evolution-seed.json`, and `samples/benchmark-brief.html`.

## 4.0.0 — 2026-12-07

Decoupled from Notion into a standalone pure-Node.js multi-skill repository (~5.4 MB Git-tracked, down from 43.5 MB; zero Python `pip` dependencies).

### Added & Changed
- Split into 5 orthogonal skills (`omada-diagram`, `omada-flow`, `omada-deck`, `omada-flyer`, `omada-stage`) with shared `core/` tokens, 4 WCAG AA sub-brands (`omada`, `omada-pro`, `vigi`, `festa`), and read-only `omada-ui-kit` SVG/token bridge (`scripts/sync-uikit-assets.mjs`, `scripts/check-token-bridge.mjs`).
- Replaced all Python build/subsetting/extraction scripts with pure Node.js (`build-artifact.mjs`, `build-flow.mjs`, `verify-artifact.mjs`, `export-pptx.mjs`, `export-pdf.mjs`, `generate-qr.mjs`, `drawio-extract.mjs`, `mermaid-extract.mjs`).
- Added 3 additional Omada Stageshow gold examples (`omada-ztp-rollout`, `omada-ai-roaming`, `omada-guard-alert`) alongside `omada-licenses`.
- Unified rendered MP4 promo video workflows into sibling `omada-reel` (`omada-promo-director`), archiving the `earshot` SFX role map at `docs/sfx-omada-kit.json`.

## 3.4.0 — 2026-11-04

Feature release on top of 3.3.0: a stage adapter for product motion on pages (faux UI, hero stages, feature cards, bento, cursor demos, system stories). Web, deck, flow, diagram, flyer and video behaviour is unchanged.

### Added
- `skills/stageshow/`: Stageshow vendored unmodified (MIT, Benji Taylor, `ccb6a38`, package 0.1.0 / SKILL 1.1.0): references, kit, all 71 example folders, teaching contrasts, playground and film / rehearse scripts. `UPSTREAM.md` records source, commit, licence notes and the refresh procedure.
- `skills/omada-stage/SKILL.md`: entry skill with progressive loading through the example map.
- `adapters/stage/stage-map.json` (generated by `scripts/build_stage_map.py`, `--check` in tests): every upstream example routed gold 30 / reference 27 / specimen 14 / teaching 1, with an Omada use, capture route, refs and file list; read-before lists for building and handover.
- `adapters/stage/look-omada.css`: `--ss-*` tokens mapped to Omada colour and type, light and dark; `.omd-stage-mark` logo.
- `adapters/stage/viewer/`: Vite viewer with `?capture=<id>`, `?capture=upstream:<id>[&look=omada]` and `&still=1` routes.
- `adapters/stage/scripts/film_stage.mjs` (upstream film.mjs + rehearsal gate against the viewer) and `build_stage.mjs` (single-file HTML, inlined JS / CSS / fonts, per-example Noto Sans SC subset, fails on any external reference).
- `adapters/stage/examples/omada-licenses/`: Omada gold sample derived from upstream `subscriptions`, with `REHEARSAL.md`.
- `dist/stage/omada-licenses.html` (566 KB, offline) and desktop / 390 contact sheets.
- `tests/test_stage.py`: 8 checks (snapshot and licence, map sync and resolution, look tokens, rules boundary, manifest, offline single file, no third-party identity in Omada examples).

### Changed
- `core/rules.md`: v3.4.0 stage boundary. Visual bans do not apply inside a stage; colour, type and logo still come from Omada tokens (decision by Lucien Chen, 2026-11-04).
- `manifest.json`: `outputs.stage`, `samples.stage`, `release.stage`, `whatsNewInV34`; version 3.4.0. `package.json`: version 3.4.0, `check:stage`, `stage:build`.
- `scripts/build.py`: version 3.4.0; stage sources excluded from the HTML font-subset scan. Visible version labels in sample pages read v3.4.0.

### Boundaries
- One Omada gold sample. The 72 upstream examples are indexed and previewable under the Omada look, not rewritten for Omada; their product names, app icons and brand marks are references only.
- Gate runs in the sandbox were marked inconclusive (sampling gaps over 40 ms); results were checked against the contact sheets and the upstream baseline.
- Needs Node 20+, Chromium and the adapter's npm install (React 18, Vite 6, playwright-core).

## 3.3.0 — 2026-10-30

Feature release on top of 3.2.1: a video / promo adapter. Web, deck, flow, diagram and flyer behaviour is unchanged.

### Added
- `adapters/video/`: Remotion adapter for promo films, feature shorts and launch openers. `video-spec.md` holds the shot routing, ten video rule increments, sound routing and delivery gates.
- Video token bridge: `core/scale.css` gains `data-format="video"`; `scripts/video_tokens.cjs` generates `adapters/video/tokens.video.json` and `fixtures/tokens.ts` (checked by `npm run check:tokens`).
- Omada skins for the upstream `_fixtures` (same names and signatures): hand-written `Polish`, `Look`, `Brand` (incl. `DemoBadge`, `dropShadow`); generated `Fixtures`, `Motion`, `PageCam2D` and the official logo split `logo.ts` (`sync_fixtures.py`). Copied shots only change their import path.
- `shot-map.json`: all 124 video-shotcraft cards routed as direct 3 / reskin 101 / avoid 20, with per-card reskin flags and eight narrative segments.
- `omada-kit.json`: earshot role kit based on the `minimal` preset; 49 / 49 takes clean, `suck` / `riser` / `swell` off with reasons. `storyboard.schema.json` and `requirements-sound.txt` (no torch).
- Scripts: `vendor_upstream`, `build_shot_map`, `sync_fixtures`, `add_shot` (writes source/licence/reskin header), `capture_pages`, `subset_fonts`, `mix_audio` (-18 LUFS, true peak ≤ -1 dBTP, peak first), `contact_sheet`, `video_release`.
- `skills/omada-video/` entry skill; vendored upstream `skills/video-shotcraft/` (Apache-2.0, 5a2e98d) and `skills/earshot/` (MIT, 0.4.0, 591fa3e), each with `UPSTREAM.md`.
- `samples/video-promo/`: four-shot sample (two reskinned cards, two native shots, 574 frames) with `src/storyboard.ts` as the single source for timing and sound beats.
- `dist/video/`: `omada-promo-sample.mp4` (1920×1080@30, H.264 yuv420p bt709, AAC 48 kHz, -19.1 LUFS / -1.0 dBTP), `contact-sheet.png`, `release.json`.
- `tests/test_video.py`: 22 checks covering generated-file sync, shot map, kit, storyboard, video rules, logo split, upstream licences and the release checksum.

### Changed
- `core/rules.md`: `video` format and a v3.3.0 video boundary section; Chinese quotation marks normalised.
- `package.json`: `tokens` / `check:tokens` include video tokens; new `check:video`, `video:sample`, `video:release`.
- `scripts/build.py`: video sources are excluded from the HTML font-subset character scan.
- Visible version labels in the sample pages now read v3.3.0. Runtime identifiers (`__uiVersion`, flow storage keys) stay at 3.2.1 because that code is unchanged.

### Boundaries
- Sample-level validation only: the 124 cards are routed, not individually reskinned. Portrait and square formats have tokens and rules but no sample.
- Remotion uses its own licence, not an OSI licence: free for individuals, for-profit organisations with up to 3 employees, non-profits and evaluation; other for-profit organisations need a Company License. Confirm before production use.
- earshot synthesises sound effects and critiques audio. It does not provide voice-over or TTS.
- Not vendored: shotcraft's Mixkit sound files, demo videos, gallery front end and workbench docs (see `UPSTREAM.md`).
- Rendering needs Node 20+, Chromium and Remotion 4.0.454; TypeScript 7 environments use the esbuild patch in `remotion.config.ts`.

## 3.2.1 — 2026-09-04

Reliability patch based on the original 3.2.0 package. The original archive is retained separately; no v4 redesign.

### Fixed
- Circular density custom properties; missing spacing and diagram heading tokens.
- White-text primary button contrast; readable secondary/status roles; logo color independent of accent.
- Hidden modal focusability, nested overlay stacking, focus return and top-only Escape.
- Keyboard scopes and deterministic conflict checks; lazily mounted modal canvases receive their own bindings; help lists visible contexts.
- Hidden-modal eager iframe mounting, premature ready states, fetch failure handling and missing/invalid seed fallback.
- External scene specs vs legacy internal cache format; arbitrary portable scene IDs, scene command routing, per-host/seed saved state and edit-mode data persistence.
- Host/renderer message sender/channel validation and safe script/label insertion.
- Uncompressed draw.io child XML, raw models, compressed XML, SVG content and PNG text metadata extraction.
- CSS resource/import/gradient lint and duplicate or cross-SVG accessibility references.
- Narrow-screen header/navigation, hero type/gutters and content-height flip cards; wide table details remain horizontally accessible.

### Added
- Deterministic standalone HTML build, generated CSS token metadata, file checksums and repeatable regression scripts.
- An isolated two-node/one-edge business-seed example, separate from the embedded service-flow demo.
- Licensed Manrope / Noto Sans SC WOFF fallbacks and included font notices. Restricted inherited PingFang/Cascadia files are not redistributed.

### Compatibility and boundaries
- `core + adapters` and existing `Omada.ui`, `Omada.keys`, `Omada.flow` entry points are retained.
- Source examples require HTTP when they fetch a renderer. Use `dist/` for a standalone attachment or offline file.
- Source CSS is authoritative. JSON metadata is generated; this patch does not introduce a full DTCG pipeline.
- Published standalone files are versioned snapshots: edit source, rebuild, then republish. Old files do not update automatically.
- The existing X6/React bundle is retained with localized data-entry hooks. Complete vendor source/SBOM, all-editor token migration, production UI coverage and complete accessibility/browser certification remain separate work.
- Exact exercised cases and remaining incomplete automated checks are recorded in `QA-REPORT.md`.

## 3.2.0 and earlier

See the retained original archives and their manifests. Historical review observations are not overwritten by this patch.
