#!/usr/bin/env node
/**
 * Pure Node.js draw.io structural extractor (zero Python dependencies).
 * Supports plain XML, raw mxGraphModel, base64 raw-deflate compressed diagrams,
 * SVG `content` attribute, and PNG `tEXt` / `zTXt` / `iTXt` metadata chunks.
 * Rejects DTD / ENTITY declarations for XXE safety.
 *
 * Usage: node scripts/drawio-extract.mjs <input.drawio|.xml|.svg|.png> [--out extracted.json]
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const LIMIT = 16 * 1024 * 1024;
const MAX_FILE = 64 * 1024 * 1024;

function decodeXmlEntities(str) {
  return String(str || '')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#([0-9]+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)))
    .replace(/&amp;/g, '&');
}

function safeUriDecode(str) {
  try {
    return decodeURIComponent(str);
  } catch {
    return str;
  }
}

function cleanLabel(val) {
  const decoded = decodeXmlEntities(safeUriDecode(val || ''));
  return decoded.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

function parseAttrs(attrStr) {
  const attrs = {};
  const re = /([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
  let m;
  while ((m = re.exec(attrStr || '')) !== null) {
    attrs[m[1]] = decodeXmlEntities(m[2] ?? m[3] ?? '');
  }
  return attrs;
}

function extractPngXml(buf) {
  let offset = 8;
  const texts = [];
  while (offset + 12 <= buf.length) {
    const size = buf.readUInt32BE(offset);
    const kind = buf.subarray(offset + 4, offset + 8).toString('ascii');
    const payload = buf.subarray(offset + 8, offset + 8 + size);
    offset += size + 12;
    if (payload.length !== size) throw new Error('Truncated PNG');
    if (kind === 'tEXt') {
      const sep = payload.indexOf(0);
      if (sep >= 0) texts.push(payload.subarray(sep + 1).toString('utf8'));
    } else if (kind === 'zTXt') {
      const sep = payload.indexOf(0);
      if (sep >= 0 && sep + 2 <= payload.length) {
        const inflated = zlib.inflateSync(payload.subarray(sep + 2), { maxOutputLength: LIMIT });
        texts.push(inflated.toString('utf8'));
      }
    } else if (kind === 'iTXt') {
      const sep1 = payload.indexOf(0);
      if (sep1 >= 0 && sep1 + 3 <= payload.length) {
        const compFlag = payload[sep1 + 1];
        const rest = payload.subarray(sep1 + 3);
        const sep2 = rest.indexOf(0);
        const sep3 = sep2 >= 0 ? rest.indexOf(0, sep2 + 1) : -1;
        if (sep3 >= 0) {
          const body = rest.subarray(sep3 + 1);
          const out = compFlag ? zlib.inflateSync(body, { maxOutputLength: LIMIT }) : body;
          texts.push(out.toString('utf8'));
        }
      }
    }
  }
  for (const t of texts) {
    const s = decodeXmlEntities(safeUriDecode(t));
    if (s.includes('<mxfile') || s.includes('<mxGraphModel')) return s;
  }
  throw new Error('No draw.io XML in supported PNG text chunks');
}

function readContainerXml(filePath) {
  const buf = fs.readFileSync(filePath);
  if (buf.length > MAX_FILE) throw new Error('Input exceeds 64 MB');
  let text;
  if (buf.length >= 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
    text = extractPngXml(buf);
  } else {
    text = buf.toString('utf8').replace(/^\uFEFF/, '');
    if (/<svg\b/i.test(text.slice(0, 5000))) {
      const svgOpen = text.match(/<svg\b([^>]*)>/i);
      const attrs = parseAttrs(svgOpen?.[1] || '');
      const content = attrs.content || attrs['diagrams:content'] || '';
      text = safeUriDecode(decodeXmlEntities(content));
    }
  }
  if (/<!DOCTYPE|<!ENTITY/i.test(text)) {
    throw new Error('DTD/entity declarations are not supported');
  }
  if (text.length > LIMIT) throw new Error('XML exceeds 16 MB limit');
  return text;
}

function parseModelCells(modelXml) {
  const cells = [];
  // Track wrapped <object|UserObject ...><mxCell .../></object|UserObject> and standalone <mxCell ...>
  const wrapperRe = /<(object|UserObject)\b([^>]*)>([\s\S]*?)<\/\1>/gi;
  const wrappedSpans = [];
  let wm;
  while ((wm = wrapperRe.exec(modelXml)) !== null) {
    wrappedSpans.push({ start: wm.index, end: wm.index + wm[0].length, attrs: parseAttrs(wm[2]), inner: wm[3] });
  }

  function extractCellFromBlock(block, wrapperAttrs = null) {
    const cellRe = /<mxCell\b([^>]*?)(?:\/>|>([\s\S]*?)<\/mxCell>)/gi;
    let cm;
    while ((cm = cellRe.exec(block)) !== null) {
      const attrs = parseAttrs(cm[1]);
      if (attrs.vertex !== '1' && attrs.edge !== '1') continue;
      const geomMatch = (cm[2] || '').match(/<mxGeometry\b([^>]*?)\/?\s*>/i);
      const geometry = geomMatch ? parseAttrs(geomMatch[1]) : {};
      cells.push({
        id: attrs.id || wrapperAttrs?.id || null,
        kind: attrs.edge === '1' ? 'edge' : 'node',
        label: cleanLabel(attrs.value || wrapperAttrs?.label || ''),
        source: attrs.source || null,
        target: attrs.target || null,
        parent: attrs.parent || null,
        geometry,
      });
    }
  }

  for (const w of wrappedSpans) {
    extractCellFromBlock(w.inner, w.attrs);
  }
  // Remove wrapped spans to parse standalone mxCells cleanly
  let remainder = '';
  let cursor = 0;
  for (const w of wrappedSpans) {
    remainder += modelXml.slice(cursor, w.start);
    cursor = w.end;
  }
  remainder += modelXml.slice(cursor);
  extractCellFromBlock(remainder, null);

  return cells;
}

export function extractDrawio(filePath) {
  const xml = readContainerXml(filePath);
  const pages = [];

  if (/<diagram\b/i.test(xml)) {
    const diagRe = /<diagram\b([^>]*?)(?:\/>|>([\s\S]*?)<\/diagram>)/gi;
    let dm;
    let idx = 0;
    while ((dm = diagRe.exec(xml)) !== null) {
      idx += 1;
      const attrs = parseAttrs(dm[1]);
      const inner = (dm[2] || '').trim();
      if (!inner) throw new Error('Diagram is empty');
      let modelXml;
      if (inner.includes('<mxGraphModel')) {
        modelXml = inner;
      } else {
        const b64 = inner.replace(/\s+/g, '');
        if (!/^[A-Za-z0-9+/=]+$/.test(b64)) throw new Error('Invalid compressed diagram payload');
        const inflated = zlib.inflateRawSync(Buffer.from(b64, 'base64'), { maxOutputLength: LIMIT });
        modelXml = safeUriDecode(inflated.toString('utf8'));
        if (/<!DOCTYPE|<!ENTITY/i.test(modelXml)) {
          throw new Error('DTD/entity declarations are not supported');
        }
      }
      pages.push({
        index: idx,
        name: attrs.name || `Page ${idx}`,
        cells: parseModelCells(modelXml),
      });
    }
  } else if (/<mxGraphModel\b/i.test(xml)) {
    pages.push({
      index: 1,
      name: 'Page 1',
      cells: parseModelCells(xml),
    });
  } else {
    throw new Error('No diagram or mxGraphModel found');
  }

  if (pages.length === 0) throw new Error('No diagram or mxGraphModel found');
  return { source: String(filePath), kind: 'drawio', pages };
}

function runCli() {
  const args = process.argv.slice(2);
  let outFile = null;
  const positional = [];
  for (let i = 0; i < args.length; i += 1) {
    if (args[i] === '--out' || args[i] === '-o') outFile = args[++i];
    else if (!args[i].startsWith('--')) positional.push(args[i]);
  }
  if (!positional.length) {
    console.error('Usage: node scripts/drawio-extract.mjs <source> [--out extracted.json]');
    process.exit(1);
  }
  try {
    const result = JSON.stringify(extractDrawio(positional[0]), null, 2);
    if (outFile) fs.writeFileSync(outFile, result + '\n', 'utf8');
    else console.log(result);
  } catch (err) {
    console.log(JSON.stringify({ ok: false, error: err.message }));
    process.exit(1);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  runCli();
}
