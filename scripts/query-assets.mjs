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
    throw new Error('Missing core/uikit-assets.json. Run: pnpm sync:uikit');
  }
  return JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
}

export function queryAssets({ mode = 'info', query = '', category = '', bundledOnly = false, inline = false } = {}) {
  const manifest = loadManifest();

  if (mode === 'info') {
    return {
      sourceRepo: manifest.sourceRepo,
      sourceVersion: manifest.sourceVersion,
      counts: manifest.counts,
    };
  }

  if (mode === 'list') {
    const rows = manifest.entries.filter(
      (e) => (!category || e.category === category) && (!bundledOnly || e.bundled),
    );
    return {
      total: rows.length,
      entries: rows.slice(0, 80).map((r) => ({
        slug: r.slug,
        category: r.category,
        format: r.format,
        bundled: Boolean(r.bundled),
        path: r.localPath || r.sourcePath,
      })),
    };
  }

  if (mode === 'search') {
    const q = String(query || '').toLowerCase().trim();
    if (!q) throw new Error('search requires a non-empty query keyword');
    const hits = manifest.entries.filter((e) => {
      if (bundledOnly && !e.bundled) return false;
      return e.slug.toLowerCase().includes(q) || (e.tags || []).some((t) => t.toLowerCase().includes(q));
    });
    return {
      total: hits.length,
      entries: hits.slice(0, 40).map((h) => ({
        slug: h.slug,
        category: h.category,
        format: h.format,
        bundled: Boolean(h.bundled),
        path: h.localPath || h.sourcePath,
      })),
    };
  }

  if (mode === 'snippet') {
    const slug = String(query || '').trim();
    const entry = manifest.entries.find((e) => e.slug === slug);
    if (!entry) throw new Error(`Unknown asset slug: ${slug}`);
    const aliasPath = entry.bundled ? `@omada-ds/${entry.localPath}` : `@uikit/${entry.sourcePath}`;
    if (inline && entry.format === 'svg' && entry.bundled) {
      const svg = fs.readFileSync(path.join(ROOT, entry.localPath), 'utf8').trim();
      return { slug: entry.slug, aliasPath, format: entry.format, snippet: svg };
    }
    const alt = entry.slug.split('/').pop().replace(/[-_]+/g, ' ');
    return { slug: entry.slug, aliasPath, format: entry.format, snippet: `<img src="${aliasPath}" alt="${alt}" />` };
  }

  throw new Error('Unknown mode. Use: info | list | search | snippet');
}

function runCli() {
  const args = process.argv.slice(2);
  const cmd = args[0] || 'info';
  const bundledOnly = args.includes('--bundled');
  const inline = args.includes('--inline');
  const positional = args.slice(1).filter((a) => !a.startsWith('--'));

  if (cmd === 'info') {
    console.log(JSON.stringify(queryAssets({ mode: 'info' }), null, 2));
  } else if (cmd === 'list') {
    const res = queryAssets({ mode: 'list', category: positional[0] || '', bundledOnly });
    for (const r of res.entries) {
      console.log(`${r.slug.padEnd(42)} [${r.format}${r.bundled ? ', bundled' : ', uikit'}]  ${r.path}`);
    }
    if (res.total > res.entries.length) console.log(`... and ${res.total - res.entries.length} more`);
  } else if (cmd === 'search') {
    const res = queryAssets({ mode: 'search', query: positional[0] || '', bundledOnly });
    for (const h of res.entries) {
      console.log(`${h.slug.padEnd(42)} [${h.format}${h.bundled ? ', bundled' : ', uikit'}]  ${h.path}`);
    }
    console.log(`Total matches: ${res.total}`);
  } else if (cmd === 'snippet') {
    const res = queryAssets({ mode: 'snippet', query: positional[0] || '', inline });
    console.log(res.snippet);
  } else {
    console.error('Unknown command. Use: info | list | search | snippet');
    process.exit(1);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    runCli();
  } catch (err) {
    console.error(err.message);
    process.exit(1);
  }
}
