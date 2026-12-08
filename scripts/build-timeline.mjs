#!/usr/bin/env node
/**
 * Omada Smart Axis-Break Version Timeline JSON-Only Fast Mode Builder.
 * Accepts native schemaVersion:1 seeds or raw `tools.chenge.ink` (`radar-compare`)
 * VersionTimeline / TimelineData JSON exports and compiles a zero-network
 * single-file HTML with 4-track Best-Fit layout, Smart Axis Breaks, and Perfect Zoom.
 *
 * Usage:
 *   node scripts/build-timeline.mjs <seed.json> -o <output.html>
 *     [--title "..."] [--subtitle "..."] [--kicker "PRODUCT EVOLUTION TIMELINE"]
 *     [--brand omada|omada-pro|vigi|festa] [--theme light|dark] [--embed-cjk]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ROOT, compileHtmlString } from './build-artifact.mjs';

export function validateTimelineSeed(raw) {
  const errors = [];
  if (!raw || typeof raw !== 'object') {
    return { ok: false, errors: ['Timeline seed must be a JSON object'] };
  }
  const events = raw.events;
  if (!Array.isArray(events) || events.length === 0) {
    return { ok: false, errors: ['Timeline requires a non-empty events array'] };
  }

  const seenIds = new Set();
  for (const ev of events) {
    if (!ev || typeof ev !== 'object') {
      errors.push('Invalid event entry');
      continue;
    }
    const id = String(ev.id || '');
    if (!id) errors.push('Event missing id');
    else if (seenIds.has(id)) errors.push(`Duplicate event id "${id}"`);
    else seenIds.add(id);

    const yr = Number(ev.year);
    if (!Number.isFinite(yr) || yr < 1970 || yr > 2100) {
      errors.push(`Event "${id}" has invalid year: ${ev.year}`);
    }
    if (ev.month != null) {
      const mo = Number(ev.month);
      if (!Number.isFinite(mo) || mo < 1 || mo > 12) {
        errors.push(`Event "${id}" has invalid month: ${ev.month}`);
      }
    }
    if (!String(ev.title || '').trim()) {
      errors.push(`Event "${id}" missing title`);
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

export async function buildTimelineHtml(seed, options = {}) {
  const check = validateTimelineSeed(seed);
  if (!check.ok) {
    throw new Error(`Invalid timeline seed:\n- ${check.errors.join('\n- ')}`);
  }

  const info = seed.info || {};
  const title = options.title || info.title || seed.name || 'Omada Product Evolution Timeline';
  const subtitle =
    options.subtitle ||
    info.subtitle ||
    '4-track Best-Fit timeline with non-linear Smart Axis Breaks, Perfect Zoom, and interactive type/tag filtering.';
  const kicker = options.kicker || 'PRODUCT EVOLUTION · SMART AXIS-BREAK TIMELINE';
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
<link rel="stylesheet" href="@omada-ds/adapters/timeline/timeline.css" />
<style>
  html, body { margin: 0; background: var(--paper-app); color: var(--text-1); }
  .tl-page { max-width: 1280px; margin: 0 auto; padding: 24px clamp(16px, 3vw, 40px) 48px; display: flex; flex-direction: column; gap: 18px; }
  .tl-top { display: flex; justify-content: space-between; align-items: center; gap: 16px; padding-bottom: 14px; border-bottom: 1px solid var(--line); }
  .tl-header { display: flex; flex-direction: column; gap: 8px; }
  .tl-header h1 { margin: 0; font-size: var(--type-title); font-weight: var(--fw-bold); letter-spacing: var(--ls-tight); line-height: 1.15; }
</style>
</head>
<body class="ods">
<main class="tl-page">
  <header class="tl-top">
    <span class="brand-logo" role="img" aria-label="Omada"></span>
    <button type="button" class="btn btn-secondary" data-keys aria-label="Keyboard shortcuts">Shortcuts <kbd class="kbd">?</kbd></button>
  </header>

  <section class="tl-header">
    <span class="kicker">${escapeHtml(kicker)}</span>
    <h1>${escapeHtml(title)}</h1>
    <p class="sec-sub">${escapeHtml(subtitle)}</p>
  </section>

  <div id="omadaTimelineHost" class="timeline-host" data-timeline-seed="#timelineSeed" data-timeline-auto></div>
</main>

<script id="timelineSeed" type="application/json">
${safeJsonForScript(seed)}
</script>
<script src="@omada-ds/core/interactions.js"></script>
<script src="@omada-ds/adapters/timeline/omada-timeline.js"></script>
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
    console.error('Usage: node scripts/build-timeline.mjs <seed.json> -o <output.html> [--title ...] [--brand ...] [--theme ...]');
    process.exit(1);
  }

  const seedPath = path.resolve(positional[0]);
  const seed = JSON.parse(fs.readFileSync(seedPath, 'utf8'));
  const html = await buildTimelineHtml(seed, { title, subtitle, kicker, brand, theme, embedCjk });
  const outPath = path.resolve(output || seedPath.replace(/\.json$/i, '.html'));
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, html, 'utf8');
  console.log(`Built offline timeline ${outPath} (${(Buffer.byteLength(html) / 1024).toFixed(1)} KB, ${seed.events.length} event(s))`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  runCli().catch((err) => {
    console.error('ERROR:', err.message);
    process.exit(1);
  });
}
