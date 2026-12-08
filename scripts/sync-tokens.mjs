#!/usr/bin/env node
/**
 * Generate selector-aware token snapshot (`core/tokens.snapshot.json`) and
 * compatibility contract (`core/contract.json`) from authoritative CSS files.
 * Usage: node scripts/sync-tokens.mjs [--check]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as csstree from 'css-tree';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));

const out = {
  version: pkg.version,
  sourceOfTruth: ['core/tokens.css', 'core/scale.css', 'core/theme.css'],
  rules: [],
};

for (const file of out.sourceOfTruth) {
  const ast = csstree.parse(fs.readFileSync(path.join(ROOT, file), 'utf8'));
  csstree.walk(ast, {
    visit: 'Rule',
    enter(rule) {
      const values = {};
      rule.block.children.forEach((d) => {
        if (d.type === 'Declaration' && d.property.startsWith('--')) {
          values[d.property] = csstree.generate(d.value);
        }
      });
      if (Object.keys(values).length) {
        out.rules.push({ file, selector: csstree.generate(rule.prelude), values });
      }
    },
  });
}

const base = {};
out.rules
  .filter((r) => r.selector === ':root')
  .forEach((r) => Object.assign(base, r.values));

function resolveVar(key, seen = new Set()) {
  if (seen.has(key)) throw new Error(`Cyclic token: ${key}`);
  seen.add(key);
  const v = base[key];
  const m = typeof v === 'string' && v.trim().match(/^var\((--[\w-]+)\)$/);
  return m ? resolveVar(m[1], seen) : v;
}

const contractPath = path.join(ROOT, 'core/contract.json');
const contract = JSON.parse(fs.readFileSync(contractPath, 'utf8'));
contract.version = pkg.version;
contract.description =
  'Compatibility metadata; CSS is authoritative. Selector-aware generated values are in tokens.snapshot.json.';
contract.tokenSnapshot = 'core/tokens.snapshot.json';

for (const [k, t] of Object.entries({
  primary: '--brand',
  primaryHover: '--brand-hover',
  primaryPress: '--brand-press',
})) {
  if (resolveVar(t) !== undefined) contract.brand[k] = resolveVar(t);
}
for (const [k, t] of Object.entries({
  paper: '--paper',
  paperAlt: '--paper-alt',
  paperApp: '--paper-app',
  ink: '--ink',
  text1: '--text-1',
  text2: '--text-2',
  text3: '--text-3',
  line: '--line',
  lineStrong: '--line-strong',
})) {
  if (resolveVar(t) !== undefined) contract.neutral[k] = resolveVar(t);
}
contract.action = {
  background: resolveVar('--action-bg'),
  hover: resolveVar('--action-hover'),
  press: resolveVar('--action-press'),
  foreground: resolveVar('--action-fg'),
  link: resolveVar('--link'),
  logo: resolveVar('--brand-logo'),
};
for (const [k, t] of Object.entries({ sans: '--font-sans', mono: '--font-mono' })) {
  if (resolveVar(t) !== undefined) contract.font[k] = resolveVar(t);
}
contract.brands = ['omada', 'omada-pro', 'vigi', 'festa'];

const outputs = [
  [path.join(ROOT, 'core/tokens.snapshot.json'), JSON.stringify(out, null, 2) + '\n'],
  [contractPath, JSON.stringify(contract, null, 2) + '\n'],
];

const checkOnly = process.argv.includes('--check');
for (const [target, text] of outputs) {
  if (checkOnly) {
    if (!fs.existsSync(target) || fs.readFileSync(target, 'utf8') !== text) {
      console.error(`Generated token metadata is stale (${path.relative(ROOT, target)}). Run: node scripts/sync-tokens.mjs`);
      process.exit(1);
    }
  } else {
    fs.writeFileSync(target, text, 'utf8');
  }
}

console.log(checkOnly ? 'PASS: Token metadata matches CSS.' : 'Generated core/tokens.snapshot.json and core/contract.json.');
