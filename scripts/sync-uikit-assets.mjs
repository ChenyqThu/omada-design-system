#!/usr/bin/env node
/**
 * Sync curated official SVGs, brand marks, and full asset catalog metadata
 * from the sibling `omada-ui-kit` repository (read-only) into `core/assets/uikit/`
 * and `core/uikit-assets.json`.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DEFAULT_UIKIT = path.resolve(ROOT, '../omada-ui-kit');
const uiKitDir = process.env.OMADA_UIKIT_DIR
  ? path.resolve(process.env.OMADA_UIKIT_DIR)
  : DEFAULT_UIKIT;

const TARGET_ASSETS = path.join(ROOT, 'core/assets/uikit');
const MANIFEST_PATH = path.join(ROOT, 'core/uikit-assets.json');

const CURATED_ICON_CATEGORIES = new Set(['topo', 'status', 'general', 'scene']);
const REPRESENTATIVE_HARDWARE = [
  'eap783-un-1-0.png',
  'eap773-un-1-0.png',
  'eap650-outdoor-un-1-0.png',
  'eap670-v2.png',
  'sg3428xmp-un-1-0.png',
  'er8411-un-1-0.png',
  'camera-1.png',
  'all-in-one.png',
];

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function listFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...listFiles(full));
    else if (entry.isFile() && !entry.name.startsWith('.')) out.push(full);
  }
  return out.sort();
}

function slugFromFilename(name) {
  return name.replace(/\.(svg|png|webp|jpg|jpeg)$/i, '');
}

function copyBrandExtras() {
  const brandSrc = path.join(uiKitDir, 'src/assets/brand');
  const extras = ['omada-logo-pro.svg', 'omada-pro.svg'];
  const copied = [];
  for (const file of extras) {
    const src = path.join(brandSrc, file);
    if (fs.existsSync(src)) {
      fs.copyFileSync(src, path.join(ROOT, 'core/assets', file));
      copied.push(`core/assets/${file}`);
    }
  }
  return copied;
}

function main() {
  if (!fs.existsSync(path.join(uiKitDir, 'src/assets'))) {
    if (fs.existsSync(MANIFEST_PATH)) {
      console.log(`omada-ui-kit not found at ${uiKitDir}; keeping existing core/uikit-assets.json.`);
      return;
    }
    console.error(`Missing omada-ui-kit source at ${uiKitDir}`);
    process.exit(1);
  }

  fs.rmSync(TARGET_ASSETS, { recursive: true, force: true });
  ensureDir(path.join(TARGET_ASSETS, 'products'));
  ensureDir(path.join(TARGET_ASSETS, 'clients'));
  ensureDir(path.join(TARGET_ASSETS, 'icons'));
  ensureDir(path.join(TARGET_ASSETS, 'hardware'));

  const brandExtras = copyBrandExtras();
  const entries = [];

  // 1. Core brand assets
  for (const f of fs.readdirSync(path.join(ROOT, 'core/assets')).sort()) {
    if (!f.endsWith('.svg')) continue;
    entries.push({
      slug: `brand/${slugFromFilename(f)}`,
      category: 'brand',
      format: 'svg',
      bundled: true,
      localPath: `core/assets/${f}`,
      sourcePath: `core/assets/${f}`,
      tags: ['brand', 'logo', 'omada', slugFromFilename(f)],
    });
  }

  // 2. Product SVGs (bundled) + representative hardware PNGs (bundled) + full product index
  const productsLightDir = path.join(uiKitDir, 'src/assets/products/light');
  const productFiles = listFiles(productsLightDir);
  const repMatches = new Set();
  for (const file of productFiles) {
    const base = path.basename(file);
    const ext = path.extname(base).slice(1).toLowerCase();
    const slug = slugFromFilename(base);
    if (ext === 'svg') {
      const rel = `core/assets/uikit/products/${base}`;
      fs.copyFileSync(file, path.join(ROOT, rel));
      entries.push({
        slug: `product/${slug}`,
        category: 'products',
        format: 'svg',
        bundled: true,
        localPath: rel,
        sourcePath: path.relative(uiKitDir, file),
        tags: ['product', 'device', 'hardware', ...slug.split(/[-_]+/)],
      });
    } else if (ext === 'png') {
      const isRep =
        REPRESENTATIVE_HARDWARE.includes(base) ||
        (/^(eap7|eap6|sg3|sx3|er8|er7|oc200|oc300|camera-1)/.test(base) && repMatches.size < 8);
      let bundled = false;
      let localPath = null;
      if (isRep && fs.statSync(file).size <= 80_000) {
        repMatches.add(base);
        localPath = `core/assets/uikit/hardware/${base}`;
        fs.copyFileSync(file, path.join(ROOT, localPath));
        bundled = true;
      }
      entries.push({
        slug: `hardware/${slug}`,
        category: 'hardware',
        format: 'png',
        bundled,
        localPath,
        sourcePath: path.relative(uiKitDir, file),
        tags: ['hardware', 'product', ...slug.split(/[-_]+/)],
      });
    }
  }

  // 3. Curated linear icons (topo, status, general, scene SVGs)
  const iconsRoot = path.join(uiKitDir, 'src/assets/icons');
  for (const group of fs.readdirSync(iconsRoot).sort()) {
    const groupDir = path.join(iconsRoot, group);
    if (!fs.statSync(groupDir).isDirectory()) continue;
    const bundleGroup = CURATED_ICON_CATEGORIES.has(group);
    for (const file of listFiles(groupDir)) {
      if (!file.endsWith('.svg')) continue;
      const base = path.basename(file);
      const slug = slugFromFilename(base);
      let bundled = false;
      let localPath = null;
      if (bundleGroup) {
        const destSub = path.join(TARGET_ASSETS, 'icons', group);
        ensureDir(destSub);
        localPath = `core/assets/uikit/icons/${group}/${base}`;
        fs.copyFileSync(file, path.join(ROOT, localPath));
        bundled = true;
      }
      entries.push({
        slug: `icon/${group}/${slug}`,
        category: 'icons',
        subcategory: group,
        format: 'svg',
        bundled,
        localPath,
        sourcePath: path.relative(uiKitDir, file),
        tags: ['icon', group, ...slug.split(/[-_]+/)],
      });
    }
  }

  // 4. Client device SVGs (index all, bundle SVGs only if <= 40 KB)
  const clientsLightDir = path.join(uiKitDir, 'src/assets/clients/light');
  let bundledClients = 0;
  for (const file of listFiles(clientsLightDir)) {
    const base = path.basename(file);
    const ext = path.extname(base).slice(1).toLowerCase();
    const slug = slugFromFilename(base);
    let bundled = false;
    let localPath = null;
    if (ext === 'svg' && fs.statSync(file).size <= 16_000 && bundledClients < 30) {
      localPath = `core/assets/uikit/clients/${base}`;
      fs.copyFileSync(file, path.join(ROOT, localPath));
      bundled = true;
      bundledClients += 1;
    }
    entries.push({
      slug: `client/${slug}`,
      category: 'clients',
      format: ext,
      bundled,
      localPath,
      sourcePath: path.relative(uiKitDir, file),
      tags: ['client', 'endpoint', ...slug.split(/[-_]+/)],
    });
  }

  const pkgPath = path.join(uiKitDir, 'package.json');
  const uiKitVersion = fs.existsSync(pkgPath)
    ? JSON.parse(fs.readFileSync(pkgPath, 'utf8')).version
    : 'unknown';

  const manifest = {
    schemaVersion: 1,
    sourceRepo: '@chenyqthu/omada-ui-kit',
    sourceVersion: uiKitVersion,
    brandExtras,
    counts: {
      total: entries.length,
      bundled: entries.filter((e) => e.bundled).length,
      brand: entries.filter((e) => e.category === 'brand').length,
      products: entries.filter((e) => e.category === 'products').length,
      hardware: entries.filter((e) => e.category === 'hardware').length,
      icons: entries.filter((e) => e.category === 'icons').length,
      clients: entries.filter((e) => e.category === 'clients').length,
    },
    entries,
  };

  fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2) + '\n', 'utf8');
  console.log(`Synced UI-Kit asset bridge (${uiKitVersion}):`, JSON.stringify(manifest.counts));
}

main();
