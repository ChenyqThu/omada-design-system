#!/usr/bin/env node
/**
 * Editable Native 16:9 PowerPoint (.pptx) Exporter for Omada Deck HTML.
 * Uses Headless Chrome DOM geometry extraction + PptxGenJS so every heading,
 * kicker, KPI stat, card paragraph, table, databar, and footer becomes editable
 * native PowerPoint shapes/text/tables, while complex <svg>/<img>/canvas blocks
 * are embedded as crisp high-DPI PNG images at exact coordinates.
 *
 * Usage:
 *   node scripts/export-pptx.mjs <deck.html> -o <output.pptx>
 */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
import PptxGenJS from 'pptxgenjs';
import { findChromeExecutable } from './export-pdf.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const SLIDE_W_IN = 13.3333;
const SLIDE_H_IN = 7.5;
const PX_W = 1920;
const PX_H = 1080;

const pxToInX = (px) => (px / PX_W) * SLIDE_W_IN;
const pxToInY = (px) => (px / PX_H) * SLIDE_H_IN;
const pxToPt = (px) => Math.max(7, Math.round((px / PX_H) * SLIDE_H_IN * 72 * 10) / 10);

function cssColorToHex(colorStr, fallback = 'FFFFFF') {
  if (!colorStr || colorStr === 'transparent' || colorStr === 'rgba(0, 0, 0, 0)') return null;
  const m = colorStr.match(/rgba?\(\s*(\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\s*\)/i);
  if (!m) return fallback;
  const alpha = m[4] !== undefined ? parseFloat(m[4]) : 1;
  if (alpha < 0.03) return null;
  const toHex = (n) => Number(n).toString(16).padStart(2, '0').toUpperCase();
  return `${toHex(m[1])}${toHex(m[2])}${toHex(m[3])}`;
}

function cssAlpha(colorStr) {
  const m = (colorStr || '').match(/rgba\(\s*\d+,\s*\d+,\s*\d+,\s*([\d.]+)\s*\)/i);
  return m ? parseFloat(m[1]) : 1;
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff': 'font/woff',
  '.json': 'application/json',
};

function startStaticServer(rootDir) {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const cleanUrl = (req.url || '/').split('?')[0];
      const filePath = path.join(rootDir, decodeURIComponent(cleanUrl));
      if (!filePath.startsWith(rootDir) || !fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
        res.statusCode = 404;
        res.end('Not found');
        return;
      }
      res.setHeader('Content-Type', MIME[path.extname(filePath).toLowerCase()] || 'application/octet-stream');
      fs.createReadStream(filePath).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => resolve({ server, port: server.address().port }));
  });
}

export async function exportPptx(inputPath, outputPath) {
  const absIn = path.resolve(inputPath);
  const absOut = path.resolve(outputPath);
  if (!fs.existsSync(absIn)) throw new Error(`Deck HTML not found: ${absIn}`);

  const rawHtml = fs.readFileSync(absIn, 'utf8');
  const needsHttp = /<link\b[^>]+href=["'](?!data:|#)/i.test(rawHtml);

  let serverInfo = null;
  let targetUrl = pathToFileURL(absIn).href;
  if (needsHttp) {
    const serveRoot = absIn.startsWith(ROOT) ? ROOT : path.dirname(absIn);
    serverInfo = await startStaticServer(serveRoot);
    const rel = path.relative(serveRoot, absIn).split(path.sep).join('/');
    targetUrl = `http://127.0.0.1:${serverInfo.port}/${rel}`;
  }

  const browser = await chromium.launch({
    executablePath: findChromeExecutable(),
    headless: true,
    args: ['--no-sandbox', '--disable-gpu'],
  });

  try {
    const page = await browser.newPage({ viewport: { width: PX_W, height: PX_H }, deviceScaleFactor: 2 });
    await page.goto(targetUrl, { waitUntil: 'networkidle' });
    await page.evaluate(async () => {
      if (document.fonts) await document.fonts.ready;
    });

    // Ensure every slide .pg is visible at native 1920x1080 without stage scale transforms
    await page.addStyleTag({
      content: `
        body, .stage { margin: 0 !important; padding: 0 !important; transform: none !important; gap: 0 !important; }
        .pg { display: flex !important; position: relative !important; width: 1920px !important; height: 1080px !important; transform: none !important; box-shadow: none !important; }
        .corner-mark, .dot-live { animation: none !important; }
      `,
    });

    const slideCount = await page.locator('section.pg').count();
    if (slideCount === 0) throw new Error(`No <section class="pg"> slides found in ${absIn}`);

    const pptx = new PptxGenJS();
    pptx.layout = 'LAYOUT_WIDE';
    pptx.author = 'Omada Design System v4.0.0';
    pptx.title = await page.title();

    for (let sIdx = 0; sIdx < slideCount; sIdx += 1) {
      const slideLocator = page.locator('section.pg').nth(sIdx);
      await slideLocator.scrollIntoViewIfNeeded();

      const slideData = await slideLocator.evaluate((pg) => {
        const pgRect = pg.getBoundingClientRect();
        const pgStyle = getComputedStyle(pg);
        const relRect = (el) => {
          const r = el.getBoundingClientRect();
          return {
            x: r.left - pgRect.left,
            y: r.top - pgRect.top,
            w: r.width,
            h: r.height,
          };
        };

        // 1. Collect structural background cards, callouts, databars, dividers
        const shapes = [];
        const shapeEls = pg.querySelectorAll('.card, .v-card, .callout, .flow .node, .databar .track, .databar .track > i, .duo .vrule, .pri, .tag');
        for (const el of shapeEls) {
          if (el.closest('svg') || el.closest('.tbl')) continue;
          const r = relRect(el);
          if (r.w <= 0 || r.h <= 0) continue;
          const st = getComputedStyle(el);
          shapes.push({
            cls: el.className,
            rect: r,
            bg: st.backgroundColor,
            borderColor: st.borderTopColor,
            borderWidth: parseFloat(st.borderTopWidth) || 0,
            radius: parseFloat(st.borderTopLeftRadius) || 0,
          });
        }

        // Chrome hairline divider
        const chrome = pg.querySelector('.chrome');
        if (chrome) {
          const r = relRect(chrome);
          const st = getComputedStyle(chrome);
          shapes.push({
            cls: 'chrome-line',
            rect: { x: r.x, y: r.y + r.h, w: r.w, h: 1 },
            bg: st.borderBottomColor,
            borderColor: 'transparent',
            borderWidth: 0,
            radius: 0,
          });
        }

        // 2. Collect native tables (.tbl)
        const tables = [];
        for (const tbl of pg.querySelectorAll('table.tbl')) {
          const r = relRect(tbl);
          const rows = [];
          for (const tr of tbl.querySelectorAll('tr')) {
            const cells = [];
            for (const td of tr.querySelectorAll('th, td')) {
              const st = getComputedStyle(td);
              cells.push({
                text: td.innerText.trim(),
                isHeader: td.tagName === 'TH',
                color: st.color,
                bg: st.backgroundColor,
                fontSize: parseFloat(st.fontSize) || 20,
                bold: parseInt(st.fontWeight, 10) >= 600 || td.tagName === 'TH',
                align: st.textAlign === 'right' ? 'right' : st.textAlign === 'center' ? 'center' : 'left',
              });
            }
            if (cells.length) rows.push(cells);
          }
          if (rows.length) tables.push({ rect: r, rows });
        }

        // 3. Collect editable text blocks (skipping tables, svg internals, hidden elements)
        const texts = [];
        const textSelector = 'h1, h2, h3, h4, p, li, .kicker, .chrome > span:first-child, .foot > span:last-child, .c-num, .callout-lbl, .stat .m, .stat .n, .stat .l, .kpi .m, .kpi .n, .kpi .l, .databar > span:first-child, .databar .val, .pri, .tag, .flow .nk, .flow .conn, .v-ver, .v-core';
        const seenNodes = new Set();
        for (const el of pg.querySelectorAll(textSelector)) {
          if (el.closest('svg') || el.closest('table.tbl') || el.closest('[aria-hidden="true"]')) continue;
          // Skip parent if a more specific child is already matched
          if (seenNodes.has(el)) continue;
          const text = el.innerText.replace(/\s+\n/g, '\n').trim();
          if (!text) continue;
          const r = relRect(el);
          if (r.w <= 1 || r.h <= 1) continue;
          const st = getComputedStyle(el);
          if (st.visibility === 'hidden' || st.display === 'none') continue;
          seenNodes.add(el);
          texts.push({
            text,
            rect: r,
            color: st.color,
            fontSize: parseFloat(st.fontSize) || 24,
            fontWeight: parseInt(st.fontWeight, 10) || 400,
            fontFamily: st.fontFamily,
            align: st.textAlign === 'center' ? 'center' : st.textAlign === 'right' ? 'right' : 'left',
          });
        }

        // 4. Identify visual-only elements to rasterize cleanly (svg diagrams, img hardware, brand logos)
        const mediaSelectors = [];
        const mediaEls = pg.querySelectorAll('svg:not([aria-hidden="true"]), img, .brand-logo, .corner-mark, .flow-host');
        mediaEls.forEach((el, idx) => {
          if (el.closest('svg') && el.tagName.toLowerCase() !== 'svg') return;
          const r = relRect(el);
          if (r.w < 4 || r.h < 4) return;
          const marker = `omd-pptx-media-${idx}`;
          el.setAttribute('data-pptx-media', marker);
          mediaSelectors.push({ marker, rect: r });
        });

        return {
          bg: pgStyle.backgroundColor,
          shapes,
          tables,
          texts,
          mediaSelectors,
        };
      });

      const slide = pptx.addSlide();
      slide.background = { color: cssColorToHex(slideData.bg, 'FFFFFF') || 'FFFFFF' };

      // Add native shapes
      for (const sh of slideData.shapes) {
        const fillHex = cssColorToHex(sh.bg);
        const borderHex = sh.borderWidth > 0 ? cssColorToHex(sh.borderColor) : null;
        if (!fillHex && !borderHex) continue;
        const shapeOpts = {
          x: pxToInX(sh.rect.x),
          y: pxToInY(sh.rect.y),
          w: Math.max(0.02, pxToInX(sh.rect.w)),
          h: Math.max(0.02, pxToInY(sh.rect.h)),
        };
        if (fillHex) {
          const alpha = cssAlpha(sh.bg);
          shapeOpts.fill = { color: fillHex, transparency: Math.round((1 - alpha) * 100) };
        }
        if (borderHex && sh.borderWidth > 0) {
          shapeOpts.line = { color: borderHex, pt: Math.max(0.5, sh.borderWidth * 0.6) };
        }
        if (sh.radius > 0) {
          shapeOpts.rectRadius = Math.min(0.15, pxToInY(sh.radius));
          slide.addShape(pptx.ShapeType.roundRect, shapeOpts);
        } else {
          slide.addShape(pptx.ShapeType.rect, shapeOpts);
        }
      }

      // Add native editable tables
      for (const tbl of slideData.tables) {
        const pptRows = tbl.rows.map((row) =>
          row.map((cell) => ({
            text: cell.text,
            options: {
              fontFace: 'Manrope',
              fontSize: Math.min(18, pxToPt(cell.fontSize)),
              bold: cell.bold,
              color: cssColorToHex(cell.color, '2B2B2B') || '2B2B2B',
              fill: cssColorToHex(cell.bg) ? { color: cssColorToHex(cell.bg) } : undefined,
              align: cell.align,
              valign: 'middle',
              border: [{ pt: 0.5, color: 'E5E5E5' }, { pt: 0, color: 'FFFFFF' }, { pt: 0.5, color: 'E5E5E5' }, { pt: 0, color: 'FFFFFF' }],
            },
          })),
        );
        slide.addTable(pptRows, {
          x: pxToInX(tbl.rect.x),
          y: pxToInY(tbl.rect.y),
          w: pxToInX(tbl.rect.w),
        });
      }

      // Add rasterized SVG / hardware / brand logo elements
      for (const media of slideData.mediaSelectors) {
        const loc = slideLocator.locator(`[data-pptx-media="${media.marker}"]`).first();
        if (await loc.isVisible()) {
          const buf = await loc.screenshot({ omitBackground: true });
          slide.addImage({
            data: `data:image/png;base64,${buf.toString('base64')}`,
            x: pxToInX(media.rect.x),
            y: pxToInY(media.rect.y),
            w: pxToInX(media.rect.w),
            h: pxToInY(media.rect.h),
          });
        }
      }

      // Add native editable text runs
      for (const t of slideData.texts) {
        const isMono = /mono|consolas|menlo|cascadia/i.test(t.fontFamily);
        const hasCjk = /[\u3040-\u30ff\u3400-\u9fff\uf900-\ufaff]/.test(t.text);
        slide.addText(t.text, {
          x: pxToInX(t.rect.x),
          y: pxToInY(t.rect.y) - 0.02,
          w: Math.max(0.3, pxToInX(t.rect.w) + 0.12),
          h: Math.max(0.18, pxToInY(t.rect.h) + 0.06),
          fontFace: isMono ? 'Menlo' : hasCjk ? 'PingFang SC' : 'Manrope',
          fontSize: pxToPt(t.fontSize),
          bold: t.fontWeight >= 600,
          color: cssColorToHex(t.color, '2B2B2B') || '2B2B2B',
          align: t.align,
          valign: 'top',
          margin: 0,
          wrap: true,
        });
      }
    }

    fs.mkdirSync(path.dirname(absOut), { recursive: true });
    await pptx.writeFile({ fileName: absOut });
    return { outputPath: absOut, slides: slideCount, bytes: fs.statSync(absOut).size };
  } finally {
    await browser.close();
    if (serverInfo) await new Promise((r) => serverInfo.server.close(r));
  }
}

async function runCli() {
  const args = process.argv.slice(2);
  let outFile = null;
  const positional = [];
  for (let i = 0; i < args.length; i += 1) {
    if (args[i] === '-o' || args[i] === '--out') outFile = args[++i];
    else if (!args[i].startsWith('--')) positional.push(args[i]);
  }
  if (!positional.length) {
    console.error('Usage: node scripts/export-pptx.mjs <deck.html> -o <output.pptx>');
    process.exit(1);
  }
  const input = positional[0];
  const output = outFile || input.replace(/\.html$/i, '.pptx');
  const res = await exportPptx(input, output);
  console.log(`Exported editable PPTX: ${res.outputPath} (${res.slides} slides, ${(res.bytes / 1024).toFixed(1)} KB)`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  runCli().catch((err) => {
    console.error('ERROR:', err.message);
    process.exit(1);
  });
}
