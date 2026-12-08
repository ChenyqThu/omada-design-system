#!/usr/bin/env node
/**
 * Omada Design System v4.0.0 — Portable Single-File HTML Artifact Builder
 * Pure Node.js (zero Python fontTools dependency).
 *
 * Usage:
 *   node scripts/build-artifact.mjs <input.html> [-o <output.html>] [--embed-cjk]
 *   node scripts/build-artifact.mjs --all-samples [--embed-cjk]
 *
 * Supported path aliases inside HTML/CSS:
 *   @omada-ds/<path>  -> resolves relative to omada-design-system root
 *   @uikit/<path>     -> resolves relative to sibling omada-ui-kit (or bundled core/assets/uikit)
 *   relative paths    -> resolves relative to the referencing HTML/CSS file
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import subsetFont from 'subset-font';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(__dirname, '..');
const UIKIT_DIR = process.env.OMADA_UIKIT_DIR
  ? path.resolve(process.env.OMADA_UIKIT_DIR)
  : path.resolve(ROOT, '../omada-ui-kit');
const FONT_CACHE_DIR = path.join(os.homedir(), '.cache/omada-design-system/fonts');
const PKG = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));

const MIME_MAP = {
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.json': 'application/json',
  '.css': 'text/css',
  '.js': 'text/javascript',
};

function sha256(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

function isExternalRef(raw) {
  return /^(?:https?:)?\/\//i.test(raw) || /^(?:javascript|vbscript):/i.test(raw);
}

function resolveRef(raw, baseDir) {
  const clean = raw.split(/[?#]/)[0].trim();
  if (clean.startsWith('@omada-ds/')) {
    return path.resolve(ROOT, clean.slice('@omada-ds/'.length));
  }
  if (clean.startsWith('@uikit/')) {
    const rel = clean.slice('@uikit/'.length);
    const direct = path.resolve(UIKIT_DIR, rel);
    if (fs.existsSync(direct)) return direct;
    // Fallback to bundled copy if matching basename exists
    const bundledFallback = path.resolve(ROOT, 'core/assets/uikit', rel.replace(/^src\/assets\//, ''));
    if (fs.existsSync(bundledFallback)) return bundledFallback;
    return direct;
  }
  const relCandidate = path.resolve(baseDir, clean);
  if (fs.existsSync(relCandidate)) return relCandidate;
  // Also allow root-relative paths like core/tokens.css or adapters/deck/deck.css
  const rootCandidate = path.resolve(ROOT, clean);
  if (fs.existsSync(rootCandidate)) return rootCandidate;
  return relCandidate;
}

async function buildCjkFontCss(documentText) {
  const faces = [
    { file: 'NotoSansSC-Regular.woff', weight: '400' },
    { file: 'NotoSansSC-Medium.woff', weight: '500' },
    { file: 'NotoSansSC-Bold.woff', weight: '600 800' },
  ];
  const chars = new Set();
  for (let i = 32; i < 127; i += 1) chars.add(String.fromCharCode(i));
  for (const ch of documentText) {
    if (ch.codePointAt(0) >= 32) chars.add(ch);
  }
  const subsetText = [...chars].sort().join('');
  const rules = [];

  for (const face of faces) {
    const localPath = path.join(ROOT, 'core/fonts', face.file);
    const cachePath = path.join(FONT_CACHE_DIR, face.file);
    const srcPath = fs.existsSync(localPath) ? localPath : fs.existsSync(cachePath) ? cachePath : null;
    if (!srcPath) continue;
    const rawBuf = fs.readFileSync(srcPath);
    const subBuf = await subsetFont(rawBuf, subsetText, { targetFormat: 'woff' });
    rules.push(
      `@font-face{font-family:'Noto Sans SC';src:url("data:font/woff;base64,${subBuf.toString('base64')}") format('woff');font-weight:${face.weight};font-style:normal;font-display:swap}`,
    );
  }
  return rules.join('\n');
}

export async function compileHtmlString(htmlSource, baseDir, options = {}) {
  const { embedCjk = false } = options;
  const assetCache = new Map();

  function inlineAsset(filePath) {
    const abs = path.resolve(filePath);
    if (assetCache.has(abs)) return assetCache.get(abs);
    if (!fs.existsSync(abs) || !fs.statSync(abs).isFile()) {
      throw new Error(`Missing local asset: ${abs}`);
    }
    const ext = path.extname(abs).toLowerCase();
    const mime = MIME_MAP[ext] || 'application/octet-stream';
    const dataUri = `data:${mime};base64,${fs.readFileSync(abs).toString('base64')}`;
    assetCache.set(abs, dataUri);
    return dataUri;
  }

  function inlineCss(cssText, cssDir) {
    let text = cssText.replace(/@import\s+([^;]+);/gi, (_, targetRaw) => {
      let raw = targetRaw.trim().replace(/^url\(\s*|\s*\)$/gi, '').replace(/^['"]|['"]$/g, '').trim();
      if (isExternalRef(raw)) throw new Error(`External CSS @import forbidden: ${raw}`);
      const target = resolveRef(raw, cssDir);
      if (!fs.existsSync(target)) throw new Error(`Missing CSS @import: ${raw} (resolved ${target})`);
      return inlineCss(fs.readFileSync(target, 'utf8'), path.dirname(target));
    });

    text = text.replace(/url\(\s*(["']?)([^)"']+)\1\s*\)/gi, (full, _q, raw) => {
      const trimmed = raw.trim();
      if (trimmed.startsWith('data:') || trimmed.startsWith('#')) return full;
      if (isExternalRef(trimmed)) throw new Error(`External CSS url() forbidden: ${trimmed}`);
      const target = resolveRef(trimmed, cssDir);
      return `url("${inlineAsset(target)}")`;
    });

    return text;
  }

  function processHtml(src, dir) {
    let text = src;

    // 1. Inline <link rel="stylesheet" href="...">
    text = text.replace(/<link\b[^>]*>/gi, (tag) => {
      if (!/\brel\s*=\s*["']stylesheet["']/i.test(tag)) return tag;
      const m = tag.match(/\bhref\s*=\s*["']([^"']+)["']/i);
      if (!m) return tag;
      const raw = m[1].trim();
      if (isExternalRef(raw)) throw new Error(`External stylesheet forbidden: ${raw}`);
      const target = resolveRef(raw, dir);
      if (!fs.existsSync(target)) throw new Error(`Missing stylesheet: ${raw} (resolved ${target})`);
      const label = path.relative(ROOT, target).startsWith('..') ? path.basename(target) : path.relative(ROOT, target);
      return `<style data-source="${label}">\n${inlineCss(fs.readFileSync(target, 'utf8'), path.dirname(target))}\n</style>`;
    });

    // 2. Inline CSS url() / @import inside existing <style> blocks
    text = text.replace(/<style([^>]*)>([\s\S]*?)<\/style>/gi, (_, attrs, body) => {
      return `<style${attrs}>${inlineCss(body, dir)}</style>`;
    });

    // 3. Inline external local <script src="..."></script>
    text = text.replace(/<script([^>]*)>\s*<\/script>/gi, (full, attrs) => {
      const m = attrs.match(/\bsrc\s*=\s*["']([^"']+)["']/i);
      if (!m) return full;
      const raw = m[1].trim();
      if (isExternalRef(raw)) throw new Error(`External script forbidden: ${raw}`);
      const target = resolveRef(raw, dir);
      if (!fs.existsSync(target)) throw new Error(`Missing script: ${raw} (resolved ${target})`);
      const cleanedAttrs = attrs.slice(0, m.index) + attrs.slice(m.index + m[0].length);
      const body = fs.readFileSync(target, 'utf8').replace(/<\/script/gi, '<\\/script');
      return `<script${cleanedAttrs}>${body}</script>`;
    });

    // 4. Inline <img src="..."> and <source src="...">
    text = text.replace(/(<(?:img|source)\b[^>]*\bsrc\s*=\s*["'])([^"']+)(["'])/gi, (full, pre, raw, post) => {
      const trimmed = raw.trim();
      if (trimmed.startsWith('data:') || trimmed.startsWith('#')) return full;
      if (isExternalRef(trimmed)) throw new Error(`External media asset forbidden: ${trimmed}`);
      const target = resolveRef(trimmed, dir);
      return `${pre}${inlineAsset(target)}${post}`;
    });

    return text;
  }

  let out = processHtml(htmlSource, baseDir);

  // Optional CJK font subsetting in pure Node via subset-font
  if (embedCjk) {
    const cjkCss = await buildCjkFontCss(out);
    if (cjkCss) {
      out = out.replace('</head>', `<style data-source="cjk-subset">\n${cjkCss}\n</style>\n</head>`);
    }
  }

  // Inject offline AntV X6 flowStudioTemplate whenever flow host is present
  if ((out.includes('data-flow-src') || out.includes('data-flow-auto')) && !out.includes('id="flowStudioTemplate"')) {
    const rendererPath = path.join(ROOT, 'adapters/flow/x6-flow-studio.html');
    const rendererHtml = processHtml(fs.readFileSync(rendererPath, 'utf8'), path.dirname(rendererPath));
    const escaped = rendererHtml.replace(/<\/script/gi, '@@ENDSCRIPT@@');
    out = out.replace(
      /<\/body>/i,
      () => `<script type="text/plain" id="flowStudioTemplate">${escaped}</script>\n</body>`,
    );
  }

  return out;
}

export async function buildArtifactFile(inputPath, outputPath, options = {}) {
  const absIn = path.resolve(inputPath);
  if (!fs.existsSync(absIn)) throw new Error(`Input file not found: ${absIn}`);
  const html = fs.readFileSync(absIn, 'utf8');
  const compiled = await compileHtmlString(html, path.dirname(absIn), options);
  const absOut = path.resolve(outputPath);
  fs.mkdirSync(path.dirname(absOut), { recursive: true });
  fs.writeFileSync(absOut, compiled, 'utf8');
  return {
    file: path.basename(absOut),
    outputPath: absOut,
    bytes: Buffer.byteLength(compiled, 'utf8'),
    sha256: sha256(Buffer.from(compiled, 'utf8')),
  };
}

async function runCli() {
  const args = process.argv.slice(2);
  const embedCjk = args.includes('--embed-cjk');
  const allSamples = args.includes('--all-samples');

  if (allSamples) {
    const outDir = path.join(ROOT, 'dist');
    fs.mkdirSync(outDir, { recursive: true });
    const samplesDir = path.join(ROOT, 'samples');
    const htmlFiles = fs
      .readdirSync(samplesDir)
      .filter((f) => f.endsWith('.html'))
      .sort();
    const records = [];
    for (const file of htmlFiles) {
      const rec = await buildArtifactFile(path.join(samplesDir, file), path.join(outDir, file), { embedCjk });
      records.push({ file: rec.file, bytes: rec.bytes, sha256: rec.sha256 });
      console.log(`Built dist/${rec.file} (${(rec.bytes / 1024).toFixed(1)} KB)`);
    }
    fs.writeFileSync(
      path.join(outDir, 'release.json'),
      JSON.stringify(
        {
          version: PKG.version,
          fontMode: embedCjk ? 'manrope+cjk-subset' : 'manrope+system-cjk',
          files: records,
        },
        null,
        2,
      ) + '\n',
      'utf8',
    );
    console.log(`Standalone sample build complete (${records.length} files, 0 network requests).`);
    return;
  }

  let output = null;
  const positional = [];
  for (let i = 0; i < args.length; i += 1) {
    if (args[i] === '-o' || args[i] === '--out') {
      output = args[i + 1];
      i += 1;
    } else if (!args[i].startsWith('--')) {
      positional.push(args[i]);
    }
  }

  if (positional.length === 0) {
    console.error('Usage: node scripts/build-artifact.mjs <input.html> [-o <output.html>] [--embed-cjk] | --all-samples');
    process.exit(1);
  }

  const input = positional[0];
  const outPath = output || input.replace(/\.html$/i, '.standalone.html');
  const rec = await buildArtifactFile(input, outPath, { embedCjk });
  console.log(`Built ${outPath} (${(rec.bytes / 1024).toFixed(1)} KB, sha256=${rec.sha256.slice(0, 12)})`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  runCli().catch((err) => {
    console.error('ERROR:', err.message);
    process.exit(1);
  });
}
