#!/usr/bin/env node
/**
 * Borderless A4 PDF Exporter for Omada Flyer / Datasheet / Brief deliverables.
 * Usage:
 *   node scripts/export-pdf.mjs <input.html> -o <output.pdf> [--expect-pages <N>]
 */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

export function findChromeExecutable() {
  const candidates = [
    process.env.CHROME_PATH,
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
  ].filter(Boolean);
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  return undefined;
}

function countPdfPages(pdfBuffer) {
  const text = pdfBuffer.toString('latin1');
  const matches = text.match(/\/Type\s*\/Page\b(?!s)/g);
  return matches ? matches.length : 0;
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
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

export async function exportPdf(inputPath, outputPath, options = {}) {
  const absIn = path.resolve(inputPath);
  const absOut = path.resolve(outputPath);
  if (!fs.existsSync(absIn)) throw new Error(`Input HTML not found: ${absIn}`);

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

  const executablePath = findChromeExecutable();
  const browser = await chromium.launch({
    executablePath,
    headless: true,
    args: ['--no-sandbox', '--disable-gpu', '--font-render-hinting=none'],
  });

  try {
    const page = await browser.newPage({ viewport: { width: 794, height: 1123 } });
    await page.goto(targetUrl, { waitUntil: 'networkidle' });
    await page.emulateMedia({ media: 'print' });
    await page.evaluate(async () => {
      if (document.fonts) await document.fonts.ready;
    });

    fs.mkdirSync(path.dirname(absOut), { recursive: true });
    const pdfBuf = await page.pdf({
      path: absOut,
      format: 'A4',
      printBackground: true,
      preferCSSPageSize: true,
      margin: { top: '0mm', right: '0mm', bottom: '0mm', left: '0mm' },
    });

    const pages = countPdfPages(pdfBuf);
    if (options.expectPages && pages !== options.expectPages) {
      throw new Error(`Expected ${options.expectPages} PDF page(s), got ${pages} in ${absOut}`);
    }
    return { outputPath: absOut, pages, bytes: pdfBuf.length };
  } finally {
    await browser.close();
    if (serverInfo) await new Promise((r) => serverInfo.server.close(r));
  }
}

async function runCli() {
  const args = process.argv.slice(2);
  let outFile = null;
  let expectPages = null;
  const positional = [];
  for (let i = 0; i < args.length; i += 1) {
    const a = args[i];
    if (a === '-o' || a === '--out') outFile = args[++i];
    else if (a === '--expect-pages') expectPages = Number(args[++i]);
    else if (!a.startsWith('--')) positional.push(a);
  }
  if (!positional.length) {
    console.error('Usage: node scripts/export-pdf.mjs <input.html> -o <output.pdf> [--expect-pages N]');
    process.exit(1);
  }
  const input = positional[0];
  const output = outFile || input.replace(/\.html$/i, '.pdf');
  const res = await exportPdf(input, output, { expectPages });
  console.log(`Exported A4 PDF: ${res.outputPath} (${res.pages} page(s), ${(res.bytes / 1024).toFixed(1)} KB)`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  runCli().catch((err) => {
    console.error('ERROR:', err.message);
    process.exit(1);
  });
}
