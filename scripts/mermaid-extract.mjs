#!/usr/bin/env node
/**
 * Pure Node.js Mermaid source extractor for semantic redraw workflows.
 * Usage: node scripts/mermaid-extract.mjs <input.mmd|doc.md> [--out extracted.json]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export function extractMermaid(filePath) {
  const raw = fs.readFileSync(filePath, 'utf8');
  const blocks = [];
  const fenceRe = /```mermaid\s*\n([\s\S]*?)```/gi;
  let m;
  while ((m = fenceRe.exec(raw)) !== null) {
    blocks.push(m[1].trim());
  }
  if (blocks.length === 0 && raw.trim()) {
    blocks.push(raw.trim());
  }

  return {
    source: String(filePath),
    kind: 'mermaid',
    diagrams: blocks.map((code, i) => {
      const firstLine = (code.split(/\r?\n/).find((l) => l.trim() && !l.trim().startsWith('%%')) || '').trim();
      const header = firstLine.split(/\s+/)[0] || 'unknown';
      return { index: i + 1, header, source: code };
    }),
  };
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
    console.error('Usage: node scripts/mermaid-extract.mjs <source> [--out extracted.json]');
    process.exit(1);
  }
  const result = JSON.stringify(extractMermaid(positional[0]), null, 2);
  if (outFile) fs.writeFileSync(outFile, result + '\n', 'utf8');
  else console.log(result);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  runCli();
}
