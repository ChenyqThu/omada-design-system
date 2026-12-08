/**
 * Omada Design System — Full-Power MCP Tool Definitions & Handlers.
 * Exposes spec discovery, bridged omada-ui-kit asset search, QR generation,
 * multi-level radar, Smart Axis-Break timeline, AntV X6 flow, full HTML
 * compilation + Headless Chrome WCAG AA verification + PPTX/PDF export,
 * and Stageshow product motion stages.
 */
import { execFile } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';

import { ROOT, compileHtmlString } from '../scripts/build-artifact.mjs';
import { buildFlowHtml } from '../scripts/build-flow.mjs';
import { buildRadarHtml } from '../scripts/build-radar.mjs';
import { buildTimelineHtml } from '../scripts/build-timeline.mjs';
import { exportPdf } from '../scripts/export-pdf.mjs';
import { exportPptx } from '../scripts/export-pptx.mjs';
import { generateQrSvg } from '../scripts/generate-qr.mjs';
import { queryAssets } from '../scripts/query-assets.mjs';
import { verifyArtifact } from '../scripts/verify-artifact.mjs';

const execFileAsync = promisify(execFile);

const ARTIFACT_TTL_MS = Number(process.env.OMADA_DS_ARTIFACT_TTL_DAYS || 30) * 24 * 3600 * 1000;

// Concurrency limiter for Headless Chrome operations (verifyRender / exportPptx / exportPdf)
let activeChrome = 0;
const chromeQueue = [];
const MAX_CHROME = 2;

function withChromeSlot(fn) {
  return new Promise((resolve, reject) => {
    const run = async () => {
      activeChrome += 1;
      try {
        resolve(await fn());
      } catch (err) {
        reject(err);
      } finally {
        activeChrome -= 1;
        const next = chromeQueue.shift();
        if (next) next();
      }
    };
    if (activeChrome < MAX_CHROME) run();
    else chromeQueue.push(run);
  });
}

function sanitizeSlug(raw, fallback = 'artifact') {
  const s = String(raw || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return s || fallback;
}

function makeArtifactName(slug, ext) {
  const token = crypto.randomBytes(8).toString('hex');
  return `${sanitizeSlug(slug)}-${token}.${ext}`;
}

export function pruneOldArtifacts(artifactsDir) {
  if (!fs.existsSync(artifactsDir)) return 0;
  const cutoff = Date.now() - ARTIFACT_TTL_MS;
  let removed = 0;
  for (const name of fs.readdirSync(artifactsDir)) {
    const p = path.join(artifactsDir, name);
    try {
      const st = fs.statSync(p);
      if (st.isFile() && st.mtimeMs < cutoff) {
        fs.unlinkSync(p);
        removed += 1;
      }
    } catch {}
  }
  return removed;
}

function safeReadRepoFile(relPath, maxChars = 60000) {
  const abs = path.resolve(ROOT, relPath);
  if (!abs.startsWith(ROOT + path.sep) && abs !== ROOT) {
    throw new Error(`Path outside repository: ${relPath}`);
  }
  if (!fs.existsSync(abs) || !fs.statSync(abs).isFile()) {
    throw new Error(`File not found: ${relPath}`);
  }
  const content = fs.readFileSync(abs, 'utf8');
  return content.length > maxChars
    ? `${content.slice(0, maxChars)}\n\n... [truncated ${content.length - maxChars} chars]`
    : content;
}

export const TOOLS = [
  {
    name: 'omada_get_spec',
    description:
      'Read Omada Design System v4.2.1 specs, rules, tokens, skill guides, diagram recipes, deck L01-L11 layouts, v3.4.0 migration guide & capability boundaries (topic="migration"), or canonical sample templates on demand.',
    annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        topic: {
          type: 'string',
          enum: ['overview', 'rules', 'tokens', 'skill', 'diagram-types', 'deck-layouts', 'adapter-spec', 'sample', 'migration'],
          description: 'Which specification category to read. Use "migration" for legacy Notion Skill v3.4.0 -> v4.2.1 mapping and explicit omada-ui-kit / omada-reel boundaries.',
        },
        name: {
          type: 'string',
          description:
            'Optional sub-item: for skill (omada-diagram|omada-flow|omada-deck|omada-flyer|omada-stage|omada-benchmark), for diagram-types (optional type recipe name e.g. architecture), for adapter-spec (diagram|flow|radar|timeline|stage), for sample (filename inside samples/, e.g. radar-sdn-seed.json or deck-starter.html).',
        },
      },
      required: ['topic'],
    },
  },
  {
    name: 'omada_query_assets',
    description:
      'Search or retrieve 272 static official TP-Link Omada brand marks, hardware product photos, topology SVGs, client glyphs, and icons bridged from @chenyqthu/omada-ui-kit. Static visual assets ONLY — NOT the interactive React omada-ui-kit component library.',
    annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        mode: { type: 'string', enum: ['info', 'list', 'search', 'snippet'], default: 'search' },
        query: { type: 'string', description: 'Search keyword (mode=search) or exact asset slug (mode=snippet).' },
        category: { type: 'string', description: 'Optional category filter for mode=list (brand|products|hardware|icons|clients).' },
        bundledOnly: { type: 'boolean', default: true },
        inline: { type: 'boolean', default: false, description: 'Return inline SVG markup when mode=snippet.' },
      },
    },
  },
  {
    name: 'omada_generate_qr',
    description: 'Generate an offline, WCAG-accessible inline <svg role="img"> QR code for flyers, datasheets, and decks.',
    annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        url: { type: 'string', description: 'Target URL or text to encode.' },
        id: { type: 'string', default: 'qr-omada', description: 'Unique SVG ID prefix for title/desc aria-labelledby.' },
        label: { type: 'string', default: 'Omada Link', description: 'Accessible human label for the QR code.' },
      },
      required: ['url'],
    },
  },
  {
    name: 'omada_build_radar',
    description:
      'Compile a zero-network interactive Multi-Level Drill-Down Capability Radar (L1 -> L2 -> L3 evidence + release time evolution) from a native JSON seed or raw tools.chenge.ink (radar-compare) export. Runs Headless Chrome WCAG AA verification and returns a live HTTPS preview URL.',
    annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        seed: { type: 'object', description: 'Radar JSON seed (native schemaVersion:1 or raw tools.chenge.ink RadarChart export).' },
        title: { type: 'string' },
        subtitle: { type: 'string' },
        kicker: { type: 'string' },
        brand: { type: 'string', enum: ['omada', 'omada-pro', 'vigi', 'festa'], default: 'omada' },
        theme: { type: 'string', enum: ['light', 'dark'], default: 'light' },
        slug: { type: 'string', description: 'Optional filename prefix.' },
        embedCjk: { type: 'boolean', default: false, description: 'Subset cached NotoSansSC WOFF if present on server.' },
        verifyRender: { type: 'boolean', default: true, description: 'Run Headless Chrome + axe WCAG 2.1 AA check.' },
        includeHtml: { type: 'boolean', default: false, description: 'Include raw HTML in response (large).' },
      },
      required: ['seed'],
    },
  },
  {
    name: 'omada_build_timeline',
    description:
      'Compile a zero-network interactive 4-track Smart Axis-Break Version Timeline (non-linear // gap compression, Perfect Zoom, live type/tag filtering) from a native JSON seed or raw tools.chenge.ink export. Returns a live HTTPS preview URL.',
    annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        seed: { type: 'object', description: 'Timeline JSON seed (native schemaVersion:1 or raw tools.chenge.ink VersionTimeline export).' },
        title: { type: 'string' },
        subtitle: { type: 'string' },
        kicker: { type: 'string' },
        brand: { type: 'string', enum: ['omada', 'omada-pro', 'vigi', 'festa'], default: 'omada' },
        theme: { type: 'string', enum: ['light', 'dark'], default: 'light' },
        slug: { type: 'string' },
        embedCjk: { type: 'boolean', default: false },
        verifyRender: { type: 'boolean', default: true },
        includeHtml: { type: 'boolean', default: false },
      },
      required: ['seed'],
    },
  },
  {
    name: 'omada_build_flow',
    description:
      'Compile an interactive, editable, step-playable AntV X6 business/system flow diagram from a schemaVersion:1 JSON seed. Returns a live HTTPS preview URL.',
    annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        seed: { type: 'object', description: 'X6 flow JSON seed with project.scenes[].' },
        title: { type: 'string' },
        subtitle: { type: 'string' },
        brand: { type: 'string', enum: ['omada', 'omada-pro', 'vigi', 'festa'], default: 'omada' },
        theme: { type: 'string', enum: ['light', 'dark'], default: 'light' },
        slug: { type: 'string' },
        embedCjk: { type: 'boolean', default: false },
        verifyRender: { type: 'boolean', default: true },
        includeHtml: { type: 'boolean', default: false },
      },
      required: ['seed'],
    },
  },
  {
    name: 'omada_build_artifact',
    description:
      'Compile any Omada Design System HTML source (27-type editorial diagram, 1920x1080 deck, narrative brief, or A4 flyer/datasheet using @omada-ds/* aliases) into a zero-network standalone HTML, run WCAG 2.1 AA Headless Chrome verification, and optionally export editable .pptx or borderless A4 .pdf.',
    annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        html: { type: 'string', description: 'Full HTML source document using @omada-ds/core/* and @omada-ds/adapters/* stylesheet/script references.' },
        slug: { type: 'string', default: 'omada-artifact' },
        embedCjk: { type: 'boolean', default: false },
        verifyRender: { type: 'boolean', default: true, description: 'Run static + Headless Chrome + axe WCAG 2.1 AA gate.' },
        exportFormat: {
          type: 'string',
          enum: ['none', 'pptx', 'pdf'],
          default: 'none',
          description: 'Optional native export: pptx (for data-format="deck") or pdf (for data-format="print" A4).',
        },
        expectPages: { type: 'integer', description: 'Optional exact page-count assertion when exportFormat=pdf.' },
        includeHtml: { type: 'boolean', default: false },
      },
      required: ['html'],
    },
  },
  {
    name: 'omada_get_stage',
    description:
      'List Omada Stageshow looping product UI motion stages (4 Omada gold + 72 indexed upstream references) or serve a prebuilt standalone preview URL for one of the 4 Omada gold stages. Authoring custom JSX/TSX stages requires a local Vite/React checkout and cannot be compiled from raw TSX over this MCP. This tool does NOT render MP4 videos (use omada-reel when connected).',
    annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false },
    inputSchema: {
      type: 'object',
      properties: {
        action: { type: 'string', enum: ['list', 'get'], default: 'list' },
        exampleId: {
          type: 'string',
          description: 'For action=get: Omada gold stage ID (omada-licenses|omada-ztp-rollout|omada-ai-roaming|omada-guard-alert).',
        },
      },
    },
  },
];

function jsonContent(obj, isError = false) {
  return {
    content: [{ type: 'text', text: JSON.stringify(obj, null, 2) }],
    isError,
  };
}

export async function callTool(name, rawArgs = {}, ctx) {
  const args = rawArgs && typeof rawArgs === 'object' ? rawArgs : {};
  const { publicUrl, artifactsDir } = ctx;
  fs.mkdirSync(artifactsDir, { recursive: true });

  try {
    if (name === 'omada_get_spec') {
      const topic = args.topic;
      const sub = String(args.name || '').trim();
      if (topic === 'overview') {
        const manifest = JSON.parse(safeReadRepoFile('manifest.json'));
        const samples = fs.readdirSync(path.join(ROOT, 'samples')).sort();
        return jsonContent({
          manifest,
          samples,
          tools: TOOLS.map((t) => t.name),
          capabilityBoundaries: {
            providedByThisMcp: [
              'Design rules, tokens, L01-L11 layouts, 27 diagram recipes, samples, and v3.4.0 migration guide (omada_get_spec)',
              'Static bridged SVG/PNG brand, hardware, topology, and icon assets + offline SVG QR codes (omada_query_assets, omada_generate_qr)',
              'Standalone HTML + Headless Chrome WCAG 2.1 AA gate + editable 16:9 .pptx & borderless A4 .pdf exports (omada_build_artifact)',
              'AntV X6 interactive editable flows (omada_build_flow)',
              'Multi-level drill-down capability radars & 4-track Smart Axis-Break version timelines (omada_build_radar, omada_build_timeline)',
              '4 prebuilt Omada gold Stageshow web motion previews + 72 indexed upstream references (omada_get_stage; custom TSX authoring requires local Vite/React checkout)',
            ],
            bridgedStaticAssetsNote:
              'omada_query_assets serves static SVG/PNG assets synced read-only from @chenyqthu/omada-ui-kit. It does NOT provide interactive React <S*> components or Controller UI prototypes.',
            notConnectedInThisMcp: {
              'omada-ui-kit':
                'Separate LIVE Remote MCP at https://omada-uikit.chenge.ink/mcp — use it for interactive Controller v6.3+ PRD prototypes & React S* UI demos (still NOT executed inside omada-ds.chenge.ink; connect Notion/Agent to https://omada-uikit.chenge.ink/mcp).',
              'omada-reel':
                'Recommended for rendered MP4 launch/promo videos, VO & beat-synced audio, but NOT connected as a Remote MCP yet (planned at https://omada-reel.chenge.ink/mcp). This MCP cannot generate MP4 videos.',
            },
            migrationDocTopic: 'Call omada_get_spec(topic="migration") for the full legacy Notion Skill v3.4.0 -> v4.2.1 mapping and future ui-kit / reel integration plans.',
          },
        });
      }
      if (topic === 'migration') {
        return { content: [{ type: 'text', text: safeReadRepoFile('docs/MIGRATION-FROM-NOTION-V3.4.md') }] };
      }
      if (topic === 'rules') {
        return { content: [{ type: 'text', text: safeReadRepoFile('core/rules.md') }] };
      }
      if (topic === 'tokens') {
        return jsonContent({
          snapshot: JSON.parse(safeReadRepoFile('core/tokens.snapshot.json')),
          bridge: JSON.parse(safeReadRepoFile('core/token-bridge.json')),
        });
      }
      if (topic === 'skill') {
        const valid = ['omada-diagram', 'omada-flow', 'omada-deck', 'omada-flyer', 'omada-stage', 'omada-benchmark'];
        if (!valid.includes(sub)) {
          return jsonContent({ error: `Unknown skill "${sub}". Choose one of: ${valid.join(', ')}` }, true);
        }
        return { content: [{ type: 'text', text: safeReadRepoFile(`skills/${sub}/SKILL.md`) }] };
      }
      if (topic === 'diagram-types') {
        if (!sub) {
          return { content: [{ type: 'text', text: safeReadRepoFile('adapters/diagram/type-map.json') }] };
        }
        const safeName = path.basename(sub).replace(/\.md$/i, '');
        return { content: [{ type: 'text', text: safeReadRepoFile(`skills/omada-diagram/references/types/${safeName}.md`) }] };
      }
      if (topic === 'deck-layouts') {
        return { content: [{ type: 'text', text: safeReadRepoFile('skills/omada-deck/references/layouts-L01-L11.md') }] };
      }
      if (topic === 'adapter-spec') {
        const map = {
          diagram: 'adapters/diagram/diagram-spec.md',
          flow: 'adapters/flow/flow-spec.md',
          radar: 'adapters/radar/radar-spec.md',
          timeline: 'adapters/timeline/timeline-spec.md',
          stage: 'adapters/stage/stage-spec.md',
        };
        if (!map[sub]) {
          return jsonContent({ error: `Unknown adapter-spec "${sub}". Choose: ${Object.keys(map).join(', ')}` }, true);
        }
        return { content: [{ type: 'text', text: safeReadRepoFile(map[sub]) }] };
      }
      if (topic === 'sample') {
        const safeSample = path.basename(sub);
        if (!safeSample) {
          return jsonContent({ availableSamples: fs.readdirSync(path.join(ROOT, 'samples')).sort() });
        }
        return { content: [{ type: 'text', text: safeReadRepoFile(`samples/${safeSample}`) }] };
      }
      return jsonContent({ error: `Unsupported topic: ${topic}` }, true);
    }

    if (name === 'omada_query_assets') {
      const res = queryAssets({
        mode: args.mode || 'search',
        query: args.query || '',
        category: args.category || '',
        bundledOnly: args.bundledOnly !== false,
        inline: Boolean(args.inline),
      });
      return jsonContent(res);
    }

    if (name === 'omada_generate_qr') {
      const svg = await generateQrSvg(args.url, { id: args.id || 'qr-omada', label: args.label || 'Omada Link' });
      return jsonContent({ ok: true, svg });
    }

    if (name === 'omada_build_radar') {
      const html = await buildRadarHtml(args.seed, {
        title: args.title,
        subtitle: args.subtitle,
        kicker: args.kicker,
        brand: args.brand || 'omada',
        theme: args.theme || 'light',
        embedCjk: Boolean(args.embedCjk),
      });
      const filename = makeArtifactName(args.slug || args.title || 'radar', 'html');
      const outPath = path.join(artifactsDir, filename);
      fs.writeFileSync(outPath, html, 'utf8');

      const verifyRender = args.verifyRender !== false;
      const verification = verifyRender
        ? await withChromeSlot(() => verifyArtifact(outPath, { render: true }))
        : await verifyArtifact(outPath, { render: false });

      const payload = {
        ok: verification.ok,
        artifactId: filename,
        previewUrl: `${publicUrl}/artifacts/${filename}`,
        bytes: Buffer.byteLength(html),
        verification,
      };
      if (args.includeHtml) payload.html = html;
      return jsonContent(payload, !verification.ok);
    }

    if (name === 'omada_build_timeline') {
      const html = await buildTimelineHtml(args.seed, {
        title: args.title,
        subtitle: args.subtitle,
        kicker: args.kicker,
        brand: args.brand || 'omada',
        theme: args.theme || 'light',
        embedCjk: Boolean(args.embedCjk),
      });
      const filename = makeArtifactName(args.slug || args.title || 'timeline', 'html');
      const outPath = path.join(artifactsDir, filename);
      fs.writeFileSync(outPath, html, 'utf8');

      const verifyRender = args.verifyRender !== false;
      const verification = verifyRender
        ? await withChromeSlot(() => verifyArtifact(outPath, { render: true }))
        : await verifyArtifact(outPath, { render: false });

      const payload = {
        ok: verification.ok,
        artifactId: filename,
        previewUrl: `${publicUrl}/artifacts/${filename}`,
        eventCount: Array.isArray(args.seed?.events) ? args.seed.events.length : 0,
        bytes: Buffer.byteLength(html),
        verification,
      };
      if (args.includeHtml) payload.html = html;
      return jsonContent(payload, !verification.ok);
    }

    if (name === 'omada_build_flow') {
      const html = await buildFlowHtml(args.seed, {
        title: args.title,
        subtitle: args.subtitle,
        brand: args.brand || 'omada',
        theme: args.theme || 'light',
        embedCjk: Boolean(args.embedCjk),
      });
      const filename = makeArtifactName(args.slug || args.title || 'flow', 'html');
      const outPath = path.join(artifactsDir, filename);
      fs.writeFileSync(outPath, html, 'utf8');

      const verifyRender = args.verifyRender !== false;
      const verification = verifyRender
        ? await withChromeSlot(() => verifyArtifact(outPath, { render: true }))
        : await verifyArtifact(outPath, { render: false });

      const payload = {
        ok: verification.ok,
        artifactId: filename,
        previewUrl: `${publicUrl}/artifacts/${filename}`,
        sceneCount: Array.isArray(args.seed?.project?.scenes) ? args.seed.project.scenes.length : 1,
        bytes: Buffer.byteLength(html),
        verification,
      };
      if (args.includeHtml) payload.html = html;
      return jsonContent(payload, !verification.ok);
    }

    if (name === 'omada_build_artifact') {
      const rawHtml = String(args.html || '');
      if (!rawHtml.trim()) {
        return jsonContent({ error: 'html parameter is required and must be non-empty' }, true);
      }
      const html = await compileHtmlString(rawHtml, ROOT, { embedCjk: Boolean(args.embedCjk) });
      const baseSlug = sanitizeSlug(args.slug || 'omada-artifact');
      const rand = crypto.randomBytes(8).toString('hex');
      const htmlFilename = `${baseSlug}-${rand}.html`;
      const htmlPath = path.join(artifactsDir, htmlFilename);
      fs.writeFileSync(htmlPath, html, 'utf8');

      const verifyRender = args.verifyRender !== false;
      const verification = verifyRender
        ? await withChromeSlot(() => verifyArtifact(htmlPath, { render: true }))
        : await verifyArtifact(htmlPath, { render: false });

      const payload = {
        ok: verification.ok,
        artifactId: htmlFilename,
        previewUrl: `${publicUrl}/artifacts/${htmlFilename}`,
        bytes: Buffer.byteLength(html),
        verification,
      };

      const exportFmt = args.exportFormat || 'none';
      if (exportFmt === 'pptx') {
        const pptxFilename = `${baseSlug}-${rand}.pptx`;
        const pptxPath = path.join(artifactsDir, pptxFilename);
        const exp = await withChromeSlot(() => exportPptx(htmlPath, pptxPath));
        payload.export = {
          format: 'pptx',
          downloadUrl: `${publicUrl}/artifacts/${pptxFilename}`,
          slides: exp.slides,
          bytes: exp.bytes,
        };
      } else if (exportFmt === 'pdf') {
        const pdfFilename = `${baseSlug}-${rand}.pdf`;
        const pdfPath = path.join(artifactsDir, pdfFilename);
        const exp = await withChromeSlot(() =>
          exportPdf(htmlPath, pdfPath, { expectPages: args.expectPages ? Number(args.expectPages) : undefined }),
        );
        payload.export = {
          format: 'pdf',
          downloadUrl: `${publicUrl}/artifacts/${pdfFilename}`,
          pages: exp.pages,
          bytes: exp.bytes,
        };
      }

      if (args.includeHtml) payload.html = html;
      return jsonContent(payload, !verification.ok);
    }

    if (name === 'omada_get_stage') {
      const action = args.action || 'list';
      const stageMap = JSON.parse(safeReadRepoFile('adapters/stage/stage-map.json'));
      if (action === 'list') {
        return jsonContent({
          counts: stageMap.counts,
          omadaGold: stageMap.omada.map((x) => ({ id: x.id, omadaUse: x.omadaUse, files: x.files })),
        });
      }
      const id = path.basename(String(args.exampleId || '').trim());
      const validIds = stageMap.omada.map((x) => x.id);
      if (!validIds.includes(id)) {
        return jsonContent({ error: `Unknown Omada stage "${id}". Available: ${validIds.join(', ')}` }, true);
      }
      const distPath = path.join(ROOT, 'dist/stage', `${id}.html`);
      if (!fs.existsSync(distPath)) {
        await execFileAsync(process.execPath, [path.join(ROOT, 'adapters/stage/scripts/build_stage.mjs'), id], {
          cwd: ROOT,
        });
      }
      const html = fs.readFileSync(distPath, 'utf8');
      const filename = makeArtifactName(id, 'html');
      fs.writeFileSync(path.join(artifactsDir, filename), html, 'utf8');
      return jsonContent({
        ok: true,
        exampleId: id,
        artifactId: filename,
        previewUrl: `${publicUrl}/artifacts/${filename}`,
        bytes: Buffer.byteLength(html),
      });
    }

    return jsonContent({ error: `Unknown tool: ${name}` }, true);
  } catch (err) {
    return jsonContent({ ok: false, error: err?.message || String(err) }, true);
  }
}
