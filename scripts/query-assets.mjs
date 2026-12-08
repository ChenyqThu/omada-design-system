#!/usr/bin/env node
/**
 * Query bridged Omada brand, hardware, topology, and icon assets.
 * Usage:
 *   node scripts/query-assets.mjs info
 *   node scripts/query-assets.mjs list [brand|products|hardware|icons|clients] [--bundled]
 *   node scripts/query-assets.mjs search <keyword> [--bundled]
 *   node scripts/query-assets.mjs snippet <slug> [--inline]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const MANIFEST_PATH = path.join(ROOT, 'core/uikit-assets.json');

function loadManifest() {
  if (!fs.existsSync(MANIFEST_PATH)) {
    console.error('Missing core/uikit-assets.json. Run: pnpm sync:uikit');
    process.exit(1);
  }
  return JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
}

const args = process.argv.slice(2);
const cmd = args[0] || 'info';
const bundledOnly = args.includes('--bundled');
const inlineMode = args.includes('--inline');
const positional = args.slice(1).filter((a) => !a.startsWith('--'));
const manifest = loadManifest();

if (cmd === 'info') {
  console.log(
    JSON.stringify(
      {
        sourceRepo: manifest.sourceRepo,
        sourceVersion: manifest.sourceVersion,
        counts: manifest.counts,
      },
      null,
      2,
    ),
  );
} else if (cmd === 'list') {
  const cat = positional[0];
  const rows = manifest.entries.filter(
    (e) => (!cat || e.category === cat) && (!bundledOnly || e.bundled),
  );
  for (const r of rows.slice(0, 80)) {
    console.log(`${r.slug.padEnd(42)} [${r.format}${r.bundled ? ', bundled' : ', uikit'}]  ${r.localPath || r.sourcePath}`);
  }
  if (rows.length > 80) console.log(`... and ${rows.length - 80} more`);
} else if (cmd === 'search') {
  const q = (positional[0] || '').toLowerCase();
  if (!q) {
    console.error('Usage: node scripts/query-assets.mjs search <keyword>');
    process.exit(1);
  }
  const hits = manifest.entries.filter((e) => {
    if (bundledOnly && !e.bundled) return false;
    return (
      e.slug.toLowerCase().includes(q) ||
      e.tags.some((t) => t.toLowerCase().includes(q))
    );
  });
  for (const h of hits.slice(0, 40)) {
    console.log(`${h.slug.padEnd(42)} [${h.format}${h.bundled ? ', bundled' : ', uikit'}]  ${h.localPath || h.sourcePath}`);
  }
  console.log(`Total matches: ${hits.length}`);
} else if (cmd === 'snippet') {
  const slug = positional[0];
  const entry = manifest.entries.find((e) => e.slug === slug);
  if (!entry) {
    console.error(`Unknown asset slug: ${slug}`);
    process.exit(1);
  }
  const aliasPath = entry.bundled ? `@omada-ds/${entry.localPath}` : `@uikit/${entry.sourcePath}`;
  if (inlineMode && entry.format === 'svg' && entry.bundled) {
    const svg = fs.readFileSync(path.join(ROOT, entry.localPath), 'utf8').trim();
    console.log(svg);
  } else {
    const alt = entry.slug.split('/').pop().replace(/[-_]+/g, ' ');
    console.log(`<img src="${aliasPath}" alt="${alt}" />`);
  }
} else {
  console.error('Unknown command. Use: info | list | search | snippet');
  process.exit(1);
}
