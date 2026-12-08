#!/usr/bin/env node
/**
 * Omada Flow JSON-Only Fast Mode Builder.
 * Validates a schemaVersion:1 AntV X6 flow JSON seed and compiles it directly
 * into a zero-network single-file HTML artifact with scene tabs, zoom controls,
 * and Omada.keys shortcut sheet.
 *
 * Usage:
 *   node scripts/build-flow.mjs <seed.json> -o <output.html>
 *     [--title "..."] [--subtitle "..."] [--kicker "DYNAMIC FLOW"]
 *     [--brand omada|omada-pro|vigi|festa] [--theme light|dark] [--embed-cjk]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ROOT, compileHtmlString } from './build-artifact.mjs';

const VALID_NODE_TYPES = new Set([
  'external',
  'role',
  'system',
  'core',
  'outcome',
  'note',
  'data-object',
  'group',
]);

export function validateFlowSeed(seed) {
  const errors = [];
  if (!seed || typeof seed !== 'object') {
    return { ok: false, errors: ['Seed must be a JSON object'] };
  }
  if (seed.schemaVersion !== 1) {
    errors.push(`schemaVersion must be 1 (got ${seed.schemaVersion})`);
  }
  const project = seed.project;
  if (!project || typeof project !== 'object') {
    return { ok: false, errors: [...errors, 'Missing project object'] };
  }
  if (!Array.isArray(project.scenes) || project.scenes.length === 0) {
    return { ok: false, errors: [...errors, 'project.scenes must be a non-empty array'] };
  }

  const sceneIds = new Set();
  for (const scene of project.scenes) {
    if (!scene || typeof scene !== 'object') {
      errors.push('Invalid scene entry');
      continue;
    }
    if (!scene.id || !/^[A-Za-z0-9_-]+$/.test(scene.id)) {
      errors.push(`Invalid scene id "${scene.id}" (must match ^[A-Za-z0-9_-]+$)`);
    } else if (sceneIds.has(scene.id)) {
      errors.push(`Duplicate scene id "${scene.id}"`);
    } else {
      sceneIds.add(scene.id);
    }

    const cells = scene.graph?.cells;
    if (!Array.isArray(cells)) {
      errors.push(`Scene "${scene.id}" missing graph.cells array`);
      continue;
    }

    const cellIds = new Set();
    const nodeIds = new Set();
    const edges = [];

    for (const cell of cells) {
      if (!cell || typeof cell !== 'object' || !cell.id) {
        errors.push(`Scene "${scene.id}" contains cell without id`);
        continue;
      }
      if (cellIds.has(cell.id)) {
        errors.push(`Scene "${scene.id}" has duplicate cell id "${cell.id}"`);
      }
      cellIds.add(cell.id);

      if (cell.shape === 'edge') {
        edges.push(cell);
      } else {
        if (cell.shape === 'flow-node') cell.shape = 'omada-card';
        nodeIds.add(cell.id);
        const nType = cell.data?.type;
        if (nType && !VALID_NODE_TYPES.has(nType)) {
          errors.push(`Scene "${scene.id}" cell "${cell.id}" has unknown data.type "${nType}"`);
        }
      }
    }

    for (const edge of edges) {
      const src = typeof edge.source === 'string' ? edge.source : edge.source?.cell;
      const tgt = typeof edge.target === 'string' ? edge.target : edge.target?.cell;
      if (!src || !nodeIds.has(src)) {
        errors.push(`Scene "${scene.id}" edge "${edge.id}" references missing source "${src}"`);
      }
      if (!tgt || !nodeIds.has(tgt)) {
        errors.push(`Scene "${scene.id}" edge "${edge.id}" references missing target "${tgt}"`);
      }
    }
  }

  if (project.activeFlowId && !sceneIds.has(project.activeFlowId)) {
    errors.push(`project.activeFlowId "${project.activeFlowId}" does not match any scene id`);
  }

  return { ok: errors.length === 0, errors };
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function safeJsonForScript(obj) {
  return JSON.stringify(obj, null, 2).replace(/<\//g, '<\\/');
}

function normalizeFlowSeed(rawSeed) {
  const normalized = structuredClone(rawSeed);
  const project = normalized.project;
  if (!project.title && project.name) project.title = project.name;
  if (!project.activeFlowId && project.scenes.length) project.activeFlowId = project.scenes[0].id;

  for (const scene of project.scenes) {
    if (!scene.title && scene.name) scene.title = scene.name;
    let edgeSeq = 0;
    for (const cell of scene.graph?.cells || []) {
      if (cell.shape === 'edge') {
        edgeSeq += 1;
        const labelFromArray =
          cell.labels?.[0]?.attrs?.label?.text ||
          (typeof cell.labels?.[0]?.text === 'string' ? cell.labels[0].text : '') ||
          (typeof cell.label === 'string' ? cell.label : '');
        cell.data = {
          step: edgeSeq,
          text: labelFromArray,
          ...(cell.data && typeof cell.data === 'object' ? cell.data : {}),
        };
        if (cell.labels) delete cell.labels;
      } else {
        if (cell.shape === 'flow-node') cell.shape = 'omada-card';
        cell.data = cell.data && typeof cell.data === 'object' ? cell.data : {};
      }
    }
  }
  return normalized;
}

export async function buildFlowHtml(seed, options = {}) {
  const check = validateFlowSeed(seed);
  if (!check.ok) {
    throw new Error(`Invalid flow seed:\n- ${check.errors.join('\n- ')}`);
  }
  const normalizedSeed = normalizeFlowSeed(seed);

  const title = options.title || normalizedSeed.project.title || 'Omada Business Flow';
  const subtitle =
    options.subtitle ||
    'Interactive AntV X6 workflow — drag to edit, press arrow keys for step playback, or press ? for keyboard shortcuts.';
  const kicker = options.kicker || 'DYNAMIC FLOW · ANTV X6';
  const brand = options.brand || 'omada';
  const theme = options.theme || 'light';
  const scenesMeta = normalizedSeed.project.scenes.map((s) => ({ id: s.id, title: s.title || s.id }));

  const hostHtml = `<!doctype html>
<html lang="${normalizedSeed.project.locale === 'en' ? 'en' : 'zh'}" data-format="web" data-brand="${escapeHtml(brand)}" data-theme="${escapeHtml(theme)}" data-density="standard">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${escapeHtml(title)}</title>
<link rel="stylesheet" href="@omada-ds/core/fonts.css" />
<link rel="stylesheet" href="@omada-ds/core/tokens.css" />
<link rel="stylesheet" href="@omada-ds/core/scale.css" />
<link rel="stylesheet" href="@omada-ds/core/theme.css" />
<link rel="stylesheet" href="@omada-ds/core/components.css" />
<link rel="stylesheet" href="@omada-ds/adapters/flow/flow.css" />
<style>
  html, body { margin: 0; background: var(--paper-app); color: var(--text-1); }
  .flow-page { max-width: 1280px; margin: 0 auto; padding: 24px clamp(16px, 3vw, 40px) 40px; display: flex; flex-direction: column; gap: 16px; }
  .flow-top { display: flex; justify-content: space-between; align-items: center; gap: 16px; padding-bottom: 14px; border-bottom: 1px solid var(--line); }
  .flow-actions { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
  .flow-header { display: flex; flex-direction: column; gap: 8px; }
  .flow-header h1 { margin: 0; font-size: var(--type-title); font-weight: var(--fw-bold); letter-spacing: var(--ls-tight); line-height: 1.15; }
  .flow-host.is-tall { min-height: 600px; height: 68vh; }
</style>
</head>
<body class="ods">
<main class="flow-page">
  <header class="flow-top">
    <span class="brand-logo" role="img" aria-label="Omada"></span>
    <div class="flow-actions">
      <button type="button" class="btn btn-secondary" data-keys aria-label="Keyboard shortcuts">Shortcuts <kbd class="kbd">?</kbd></button>
    </div>
  </header>

  <section class="flow-header">
    <span class="kicker">${escapeHtml(kicker)}</span>
    <h1>${escapeHtml(title)}</h1>
    <p class="sec-sub">${escapeHtml(subtitle)}</p>
  </section>

  <div id="flowControls" class="omd-subbar"></div>

  <div id="omadaFlowHost" class="flow-host is-tall"
       data-flow-src="@omada-ds/adapters/flow/x6-flow-studio.html"
       data-flow-seed="#flowSeed"
       data-flow-auto></div>

  <p class="omd-keyhint">Click canvas to focus · <kbd class="kbd">→</kbd> <kbd class="kbd">←</kbd> step playback · <kbd class="kbd">E</kbd> edit mode · <button type="button" data-keys>All shortcuts (?)</button></p>
</main>

<script id="flowSeed" type="application/json">
${safeJsonForScript(normalizedSeed)}
</script>
<script src="@omada-ds/core/interactions.js"></script>
<script src="@omada-ds/adapters/flow/omada-flow.js"></script>
<script>
(function () {
  var host = document.getElementById('omadaFlowHost');
  var scenes = ${safeJsonForScript(scenesMeta)};
  if (window.Omada && window.Omada.flow && host) {
    window.Omada.flow.controls(host, { container: '#flowControls', scenes: scenes });
    window.Omada.flow.keys(host, { scenes: scenes });
  }
})();
</script>
</body>
</html>`;

  return compileHtmlString(hostHtml, ROOT, { embedCjk: Boolean(options.embedCjk) });
}

async function runCli() {
  const args = process.argv.slice(2);
  let output = null;
  let title = null;
  let subtitle = null;
  let kicker = null;
  let brand = 'omada';
  let theme = 'light';
  const embedCjk = args.includes('--embed-cjk');
  const positional = [];

  for (let i = 0; i < args.length; i += 1) {
    const a = args[i];
    if (a === '-o' || a === '--out') { output = args[++i]; }
    else if (a === '--title') { title = args[++i]; }
    else if (a === '--subtitle') { subtitle = args[++i]; }
    else if (a === '--kicker') { kicker = args[++i]; }
    else if (a === '--brand') { brand = args[++i]; }
    else if (a === '--theme') { theme = args[++i]; }
    else if (!a.startsWith('--')) positional.push(a);
  }

  if (positional.length === 0) {
    console.error('Usage: node scripts/build-flow.mjs <seed.json> -o <output.html> [--title ...] [--brand ...] [--theme ...]');
    process.exit(1);
  }

  const seedPath = path.resolve(positional[0]);
  const seed = JSON.parse(fs.readFileSync(seedPath, 'utf8'));
  const html = await buildFlowHtml(seed, { title, subtitle, kicker, brand, theme, embedCjk });
  const outPath = path.resolve(output || seedPath.replace(/\.json$/i, '.html'));
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, html, 'utf8');
  console.log(`Built offline X6 flow ${outPath} (${(Buffer.byteLength(html) / 1024).toFixed(1)} KB, ${seed.project.scenes.length} scene(s))`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  runCli().catch((err) => {
    console.error('ERROR:', err.message);
    process.exit(1);
  });
}
