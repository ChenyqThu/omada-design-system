#!/usr/bin/env node
/**
 * Omada Stage Adapter v4.0.0 — Pure Node Single-File HTML Builder
 * Bundles any Omada gold or upstream Stageshow example into a zero-network
 * single-file HTML (JS, CSS, Manrope font inline; optional --embed-cjk subset via Node subset-font).
 *
 * Usage:
 *   node adapters/stage/scripts/build_stage.mjs omada-licenses
 *   node adapters/stage/scripts/build_stage.mjs upstream:hero-demo --look omada
 *   node adapters/stage/scripts/build_stage.mjs --all-omada [--embed-cjk]
 */
import { build } from 'vite';
import react from '@vitejs/plugin-react';
import { mkdirSync, writeFileSync, readFileSync, readdirSync, rmSync, existsSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import subsetFont from 'subset-font';

const here = path.dirname(fileURLToPath(import.meta.url));
const adapter = path.resolve(here, '..');
const repo = path.resolve(adapter, '../..');
const stageRequire = createRequire(path.join(adapter, 'package.json'));
const FONT_CACHE_DIR = path.join(os.homedir(), '.cache/omada-design-system/fonts');

function pkgDir(pkgName) {
  const pkgJson = stageRequire.resolve(`${pkgName}/package.json`);
  return path.dirname(pkgJson);
}

const argv = process.argv.slice(2);
let look = null;
const embedCjk = argv.includes('--embed-cjk');
const li = argv.indexOf('--look');
if (li >= 0) {
  look = argv[li + 1];
  argv.splice(li, 2);
}
let names = argv.filter((a) => !a.startsWith('--'));
if (argv.includes('--all-omada')) {
  names = readdirSync(path.join(adapter, 'examples'))
    .filter((d) => existsSync(path.join(adapter, 'examples', d, 'index.tsx')))
    .sort();
}
if (!names.length) {
  console.error('Usage: build_stage.mjs <example|upstream:id> [--look omada] [--embed-cjk] | --all-omada');
  process.exit(64);
}

const outDir = path.join(repo, 'dist/stage');
mkdirSync(outDir, { recursive: true });

async function buildOptionalCjkStyle(exDir) {
  const chars = new Set([
    ...Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)),
    ...'，。、：；！？「」『』（）《》—…·￥％＋－×',
  ]);
  for (const f of readdirSync(exDir)) {
    const p = path.join(exDir, f);
    if (/\.(tsx?|css|json)$/.test(f) && statSync(p).isFile()) {
      for (const c of readFileSync(p, 'utf8')) chars.add(c);
    }
  }
  const text = [...chars].filter((c) => c >= ' ').join('');
  const faces = [
    { file: 'NotoSansSC-Regular.woff', weight: '400' },
    { file: 'NotoSansSC-Medium.woff', weight: '500' },
    { file: 'NotoSansSC-Bold.woff', weight: '600 800' },
  ];
  const cssLines = [];
  for (const face of faces) {
    const src = path.join(FONT_CACHE_DIR, face.file);
    if (!existsSync(src)) continue;
    const sub = await subsetFont(readFileSync(src), text, { targetFormat: 'woff' });
    cssLines.push(
      `@font-face{font-family:'Noto Sans SC';src:url("data:font/woff;base64,${sub.toString('base64')}") format('woff');font-weight:${face.weight};font-style:normal;font-display:swap}`,
    );
  }
  return cssLines.join('\n');
}

const reactDir = pkgDir('react');
const reactDomDir = pkgDir('react-dom');
const lucideDir = pkgDir('lucide-react');

for (const name of names) {
  const up = name.startsWith('upstream:');
  const id = up ? name.slice(9) : name;
  const src = up
    ? path.join(repo, 'skills/stageshow/examples', id, 'index.tsx')
    : path.join(adapter, 'examples', id, 'index.tsx');
  if (!existsSync(src)) {
    console.error(`Unknown stage example: ${name}`);
    process.exit(66);
  }
  const theLook = look ?? (up ? '' : 'omada');
  const tmp = path.join(adapter, '.build', id + (theLook ? `-${theLook}` : ''));
  rmSync(tmp, { recursive: true, force: true });
  mkdirSync(tmp, { recursive: true });
  const rel = (p) => path.relative(tmp, p).split(path.sep).join('/');

  writeFileSync(
    path.join(tmp, 'entry.tsx'),
    `import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { StillContext } from '${rel(path.join(repo, 'skills/stageshow/kit/reduced-motion'))}'
import '${rel(path.join(adapter, 'look-omada.css'))}'
import Demo from '${rel(src).replace(/\.tsx$/, '')}'
const still = new URLSearchParams(location.search).get('still') === '1'
createRoot(document.getElementById('root')!).render(
  <StrictMode><div id="example"${theLook ? ` className="look-${theLook}"` : ''}><StillContext.Provider value={still}><Demo /></StillContext.Provider></div></StrictMode>,
)
`,
  );

  writeFileSync(
    path.join(tmp, 'index.html'),
    `<!doctype html>
<html lang="en"><head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" />
<link rel="icon" href="data:," /><title>${id} · Omada Stage</title>
<style>html,body{margin:0;min-height:100%}body{display:grid;place-items:center;min-height:100vh;background:var(--paper,#fff)}#root,#example{width:100%}</style>
</head><body><div id="root"></div><script type="module" src="./entry.tsx"></script></body></html>
`,
  );

  await build({
    configFile: false,
    logLevel: 'warn',
    root: tmp,
    base: './',
    plugins: [react()],
    resolve: {
      alias: [
        { find: /^react$/, replacement: reactDir },
        { find: /^react\/(.*)$/, replacement: `${reactDir}/$1` },
        { find: /^react-dom$/, replacement: reactDomDir },
        { find: /^react-dom\/(.*)$/, replacement: `${reactDomDir}/$1` },
        { find: /^lucide-react$/, replacement: lucideDir },
      ],
      dedupe: ['react', 'react-dom'],
    },
    build: {
      target: 'es2022',
      outDir: path.join(tmp, 'out'),
      emptyOutDir: true,
      assetsInlineLimit: 1024 * 1024,
      cssCodeSplit: false,
      modulePreload: false,
      rollupOptions: { output: { inlineDynamicImports: true } },
    },
  });

  const out = path.join(tmp, 'out');
  let html = readFileSync(path.join(out, 'index.html'), 'utf8');
  html = html.replace(/<link rel="stylesheet"[^>]*href="\.\/([^"]+)"[^>]*>/g, (_, f) => {
    const css = readFileSync(path.join(out, f), 'utf8');
    return `<style>${css}</style>`;
  });
  html = html.replace(/<script type="module"[^>]*src="\.\/([^"]+)"[^>]*><\/script>/g, (_, f) => {
    const js = readFileSync(path.join(out, f), 'utf8').replace(/<\/script/gi, '<\\/script');
    return `<script type="module">${js}</script>`;
  });

  if (embedCjk) {
    const cjkCss = await buildOptionalCjkStyle(path.dirname(src));
    if (cjkCss) {
      html = html.replace('</head>', () => `<style data-source="cjk-subset">${cjkCss}</style>\n</head>`);
    }
  }

  html = html.replace(
    '<head>',
    `<head>\n<!-- Omada Design System v4.0.0 · Stage Adapter · ${name}${theLook ? ` · look-${theLook}` : ''} · built from Stageshow (MIT, Benji Taylor) -->`,
  );

  const leftovers = html
    .match(/(?:src|href)="(?!data:|#)[^"]+"|url\((?!["']?data:|#)[^)]+\)/g)
    ?.filter((u) => !/^url\(["']?(#|%23)/.test(u));
  if (leftovers?.length) {
    console.error(`External refs left in ${name}:`, leftovers);
    process.exit(1);
  }

  const file = path.join(outDir, `${up ? 'upstream-' : ''}${id}${up && theLook ? `-${theLook}` : ''}.html`);
  writeFileSync(file, html, 'utf8');
  rmSync(tmp, { recursive: true, force: true });
  console.log(`Built ${path.relative(repo, file)} (${(html.length / 1024).toFixed(0)} KB)`);
}

rmSync(path.join(adapter, '.build'), { recursive: true, force: true });
