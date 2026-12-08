#!/usr/bin/env node
/**
 * Offline accessible SVG QR code generator for Omada Flyer / Datasheet / Deck.
 * Usage:
 *   node scripts/generate-qr.mjs <url-or-text> [--label "Scan for Omada"] [--id qr-code] [--out qr.svg]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import QRCode from 'qrcode';

export async function generateQrSvg(text, options = {}) {
  const label = options.label || `QR code for ${text}`;
  const idBase = (options.id || 'omada-qr').replace(/[^A-Za-z0-9_-]/g, '-');
  const titleId = `${idBase}-title`;
  const descId = `${idBase}-desc`;
  const dark = options.color || '#1A1A1A';
  const light = options.background || '#FFFFFF';

  const raw = await QRCode.toString(text, {
    type: 'svg',
    margin: 1,
    errorCorrectionLevel: 'M',
    color: { dark, light },
  });

  const safeLabel = label.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const safeText = text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  return raw.replace(
    /<svg\b([^>]*)>/i,
    `<svg$1 role="img" aria-labelledby="${titleId} ${descId}"><title id="${titleId}">${safeLabel}</title><desc id="${descId}">Scannable QR linking to ${safeText}</desc>`,
  );
}

async function runCli() {
  const args = process.argv.slice(2);
  let label = null;
  let id = null;
  let outFile = null;
  let color = '#1A1A1A';
  const positional = [];

  for (let i = 0; i < args.length; i += 1) {
    const a = args[i];
    if (a === '--label') label = args[++i];
    else if (a === '--id') id = args[++i];
    else if (a === '--out' || a === '-o') outFile = args[++i];
    else if (a === '--color') color = args[++i];
    else if (!a.startsWith('--')) positional.push(a);
  }

  if (!positional.length) {
    console.error('Usage: node scripts/generate-qr.mjs <url> [--label "..."] [--out qr.svg]');
    process.exit(1);
  }

  const svg = await generateQrSvg(positional[0], { label, id, color });
  if (outFile) {
    fs.mkdirSync(path.dirname(path.resolve(outFile)), { recursive: true });
    fs.writeFileSync(outFile, svg + '\n', 'utf8');
    console.log(`Wrote QR SVG to ${outFile}`);
  } else {
    process.stdout.write(svg + '\n');
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  runCli().catch((err) => {
    console.error('ERROR:', err.message);
    process.exit(1);
  });
}
