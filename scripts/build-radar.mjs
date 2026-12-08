#!/usr/bin/env node
/**
 * Omada Radar Benchmark JSON-Only Fast Mode Builder.
 * Accepts native schemaVersion:1 seeds or raw `tools.chenge.ink` (`radar-compare`)
 * JSON exports and compiles a zero-network single-file HTML artifact with
 * L1 -> L2 -> L3 drill-down, weighted scoreboard, and release evolution slider.
 *
 * Usage:
 *   node scripts/build-radar.mjs <seed.json> -o <output.html>
 *     [--title "..."] [--subtitle "..."] [--kicker "COMPETITIVE BENCHMARK"]
 *     [--brand omada|omada-pro|vigi|festa] [--theme light|dark] [--embed-cjk]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ROOT, compileHtmlString } from './build-artifact.mjs';

export function validateRadarSeed(raw) {
  const errors = [];
  if (!raw || typeof raw !== 'object') {
    return { ok: false, errors: ['Radar seed must be a JSON object'] };
  }
  const src = raw.radar && raw.radar.dimensions ? raw.radar : raw;
  const dims = src.dimensions;
  const vendors = src.vendors;

  if (!Array.isArray(dims) || dims.length < 3) {
    errors.push('Radar requires at least 3 L1 dimensions');
  }
  if (!Array.isArray(vendors) || vendors.length < 1) {
    errors.push('Radar requires at least 1 vendor');
  } else if (!vendors.some((v) => v && v.visible !== false)) {
    errors.push('At least 1 vendor must be visible');
  }

  const maxScore = Number(src.maxScore) > 0 ? Number(src.maxScore) : 10;
  const seenDimIds = new Set();
  for (const d of dims || []) {
    if (!d || typeof d !== 'object') {
      errors.push('Invalid dimension entry');
      continue;
    }
    const did = String(d.id || '');
    if (!did) errors.push('Dimension missing id');
    else if (seenDimIds.has(did)) errors.push(`Duplicate dimension id "${did}"`);
    else seenDimIds.add(did);
    if (d.weight != null && (!Number.isFinite(Number(d.weight)) || Number(d.weight) < 0)) {
      errors.push(`Dimension "${did}" has invalid weight`);
    }
    for (const s of d.subDimensions || []) {
      for (const [vid, val] of Object.entries(s.scores || {})) {
        const n = Number(val);
        if (!Number.isFinite(n) || n < 0 || n > maxScore) {
          errors.push(`Sub-dimension "${s.id}" score for "${vid}" (${val}) out of [0, ${maxScore}]`);
        }
      }
    }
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

export async function buildRadarHtml(seed, options = {}) {
  const check = validateRadarSeed(seed);
  if (!check.ok) {
    throw new Error(`Invalid radar seed:\n- ${check.errors.join('\n- ')}`);
  }

  const src = seed.radar && seed.radar.dimensions ? seed.radar : seed;
  const title = options.title || src.title || src.name || 'Omada Capability Benchmark';
  const subtitle =
    options.subtitle ||
    src.subtitle ||
    'Multi-level L1 → L2 → L3 weighted capability comparison. Click any dimension pill or chart spoke to drill down.';
  const kicker = options.kicker || 'COMPETITIVE BENCHMARK · MULTI-LEVEL RADAR';
  const brand = options.brand || 'omada';
  const theme = options.theme || 'light';

  const hostHtml = `<!doctype html>
<html lang="en" data-format="web" data-brand="${escapeHtml(brand)}" data-theme="${escapeHtml(theme)}" data-density="standard">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${escapeHtml(title)}</title>
<link rel="stylesheet" href="@omada-ds/core/fonts.css" />
<link rel="stylesheet" href="@omada-ds/core/tokens.css" />
<link rel="stylesheet" href="@omada-ds/core/scale.css" />
<link rel="stylesheet" href="@omada-ds/core/theme.css" />
<link rel="stylesheet" href="@omada-ds/core/components.css" />
<link rel="stylesheet" href="@omada-ds/adapters/radar/radar.css" />
<style>
  html, body { margin: 0; background: var(--paper-app); color: var(--text-1); }
  .bench-page { max-width: 1240px; margin: 0 auto; padding: 24px clamp(16px, 3vw, 40px) 48px; display: flex; flex-direction: column; gap: 18px; }
  .bench-top { display: flex; justify-content: space-between; align-items: center; gap: 16px; padding-bottom: 14px; border-bottom: 1px solid var(--line); }
  .bench-header { display: flex; flex-direction: column; gap: 8px; }
  .bench-header h1 { margin: 0; font-size: var(--type-title); font-weight: var(--fw-bold); letter-spacing: var(--ls-tight); line-height: 1.15; }
</style>
</head>
<body class="ods">
<main class="bench-page">
  <header class="bench-top">
    <span class="brand-logo" role="img" aria-label="Omada"></span>
    <button type="button" class="btn btn-secondary" data-keys aria-label="Keyboard shortcuts">Shortcuts <kbd class="kbd">?</kbd></button>
  </header>

  <section class="bench-header">
    <span class="kicker">${escapeHtml(kicker)}</span>
    <h1>${escapeHtml(title)}</h1>
    <p class="sec-sub">${escapeHtml(subtitle)}</p>
  </section>

  <div id="omadaRadarHost" class="radar-host" data-radar-seed="#radarSeed" data-radar-auto></div>
</main>

<script id="radarSeed" type="application/json">
${safeJsonForScript(seed)}
</script>
<script src="@omada-ds/core/interactions.js"></script>
<script src="@omada-ds/adapters/radar/omada-radar.js"></script>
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
    if (a === '-o' || a === '--out') output = args[++i];
    else if (a === '--title') title = args[++i];
    else if (a === '--subtitle') subtitle = args[++i];
    else if (a === '--kicker') kicker = args[++i];
    else if (a === '--brand') brand = args[++i];
    else if (a === '--theme') theme = args[++i];
    else if (!a.startsWith('--')) positional.push(a);
  }

  if (!positional.length) {
    console.error('Usage: node scripts/build-radar.mjs <seed.json> -o <output.html> [--title ...] [--brand ...] [--theme ...]');
    process.exit(1);
  }

  const seedPath = path.resolve(positional[0]);
  const seed = JSON.parse(fs.readFileSync(seedPath, 'utf8'));
  const html = await buildRadarHtml(seed, { title, subtitle, kicker, brand, theme, embedCjk });
  const outPath = path.resolve(output || seedPath.replace(/\.json$/i, '.html'));
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, html, 'utf8');
  console.log(`Built offline radar benchmark ${outPath} (${(Buffer.byteLength(html) / 1024).toFixed(1)} KB)`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  runCli().catch((err) => {
    console.error('ERROR:', err.message);
    process.exit(1);
  });
}
