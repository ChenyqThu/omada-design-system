#!/usr/bin/env node
/**
 * Verify foundation token alignment with sibling `omada-ui-kit` and check WCAG AA
 * (>= 4.5:1) contrast across all 4 `data-brand` x 2 `data-theme` combinations.
 * Writes `core/token-bridge.json` unless `--check` is passed.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as csstree from 'css-tree';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const UIKIT_TOKENS = path.resolve(
  process.env.OMADA_UIKIT_DIR || path.resolve(ROOT, '../omada-ui-kit'),
  'src/styles/tokens.css',
);
const BRIDGE_OUT = path.join(ROOT, 'core/token-bridge.json');

function parseRootTokens(filePath) {
  const ast = csstree.parse(fs.readFileSync(filePath, 'utf8'));
  const selectors = [];
  csstree.walk(ast, {
    visit: 'Rule',
    enter(rule) {
      const sel = csstree.generate(rule.prelude);
      const values = {};
      rule.block.children.forEach((d) => {
        if (d.type === 'Declaration' && d.property.startsWith('--')) {
          values[d.property] = csstree.generate(d.value).trim();
        }
      });
      if (Object.keys(values).length) selectors.push({ selector: sel, values });
    },
  });
  return selectors;
}

function hexToRgb(hex) {
  const clean = hex.trim().replace(/^#/, '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  if (!/^[0-9a-f]{6}$/i.test(full)) return null;
  return [
    parseInt(full.slice(0, 2), 16),
    parseInt(full.slice(2, 4), 16),
    parseInt(full.slice(4, 6), 16),
  ];
}

function luminance([r, g, b]) {
  const ch = [r, g, b].map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
}

function contrastRatio(hex1, hex2) {
  const rgb1 = hexToRgb(hex1);
  const rgb2 = hexToRgb(hex2);
  if (!rgb1 || !rgb2) return null;
  const l1 = luminance(rgb1);
  const l2 = luminance(rgb2);
  return Number(((Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)).toFixed(2));
}

function resolveTokens(rules, activeSelectors) {
  const map = {};
  for (const r of rules) {
    if (activeSelectors.includes(r.selector)) {
      Object.assign(map, r.values);
    }
  }
  const resolve = (val, depth = 0) => {
    if (!val || depth > 8) return val;
    const m = val.match(/^var\((--[\w-]+)(?:\s*,\s*([^)]+))?\)$/);
    if (!m) return val;
    return resolve(map[m[1]] ?? m[2] ?? '', depth + 1);
  };
  const out = {};
  for (const [k, v] of Object.entries(map)) out[k] = resolve(v);
  return out;
}

const dsRules = [
  ...parseRootTokens(path.join(ROOT, 'core/tokens.css')),
  ...parseRootTokens(path.join(ROOT, 'core/theme.css')),
];
const dsLight = resolveTokens(dsRules, [':root']);

const sharedChecks = [
  { role: 'Brand Primary', dsToken: '--brand', uikitToken: '--omada-brand', canonical: '#00A870' },
  { role: 'Semantic Success', dsToken: '--ok', uikitToken: '--omada-color-success', canonical: '#00A870' },
  { role: 'Semantic Warning', dsToken: '--warn', uikitToken: '--omada-color-warning', canonical: '#FF8C27' },
  { role: 'Semantic Danger', dsToken: '--danger', uikitToken: '--omada-color-error', canonical: '#EE385C' },
  { role: 'Semantic Info', dsToken: '--info', uikitToken: '--omada-color-info', canonical: '#0069CB' },
  { role: 'Primary Text', dsToken: '--text-1', uikitToken: '--omada-text-primary', canonical: '#2B2B2B' },
  { role: 'Secondary Text', dsToken: '--text-2', uikitToken: '--omada-text-secondary', canonical: '#636363' },
  { role: 'Paper Surface', dsToken: '--paper', uikitToken: '--omada-bg-surface', canonical: '#FFFFFF' },
  { role: 'Alternate Surface', dsToken: '--paper-alt', uikitToken: '--omada-bg-field', canonical: '#F4F4F4' },
  { role: 'App Canvas', dsToken: '--paper-app', uikitToken: '--omada-bg-page', canonical: '#F7F7F7' },
];

const intentionalDivergences = [
  {
    role: 'Text Link Color',
    editorial: { token: '--link', value: '#006A48', rationale: 'Editorial brand green link meeting >= 6:1 contrast on light paper' },
    uiKit: { token: '--omada-link', value: '#0069CB', rationale: 'Controller v6.3 interactive console link convention' },
  },
  {
    role: 'Top Bar Surface',
    editorial: { value: 'flat var(--paper) + 1px var(--line)', rationale: 'Zero-gradient Swiss editorial rule' },
    uiKit: { token: '--omada-topbar-bg', value: 'linear-gradient(90deg, #038069 0%, #026E64 100%)', rationale: 'Authentic Controller v6.3 header chrome' },
  },
];

let uiKitLight = null;
if (fs.existsSync(UIKIT_TOKENS)) {
  const uiRules = parseRootTokens(UIKIT_TOKENS);
  uiKitLight = resolveTokens(uiRules, [':root']);
}

const errors = [];
const alignment = sharedChecks.map((item) => {
  const dsVal = (dsLight[item.dsToken] || '').toUpperCase();
  const uiVal = uiKitLight ? (uiKitLight[item.uikitToken] || '').toUpperCase() : item.canonical;
  const ok = dsVal === item.canonical && uiVal === item.canonical;
  if (!ok) {
    errors.push(`Token drift on ${item.role}: ds(${item.dsToken})=${dsVal}, uikit(${item.uikitToken})=${uiVal}, expected=${item.canonical}`);
  }
  return { ...item, dsValue: dsVal, uikitValue: uiVal, aligned: ok };
});

// Verify WCAG AA (>= 4.5:1) contrast across all 4 data-brand x 2 data-theme
const brands = ['omada', 'omada-pro', 'vigi', 'festa'];
const themes = ['light', 'dark'];
const contrastMatrix = [];

for (const brand of brands) {
  for (const theme of themes) {
    const selectors = [':root'];
    if (theme === 'light') {
      selectors.push(`:root[data-brand="${brand}"]`);
    } else {
      selectors.push(':root[data-theme="dark"]');
      selectors.push(`:root[data-theme="dark"][data-brand="${brand}"]`);
    }
    const t = resolveTokens(dsRules, selectors);
    const actionContrast = contrastRatio(t['--action-bg'], t['--action-fg']);
    const linkOnPaper = contrastRatio(t['--link'], t['--paper']);
    const linkOnAlt = contrastRatio(t['--link'], t['--paper-alt']);
    const text3OnAlt = contrastRatio(t['--text-3'], t['--paper-alt']);

    const checks = { actionContrast, linkOnPaper, linkOnAlt, text3OnAlt };
    for (const [k, ratio] of Object.entries(checks)) {
      if (ratio === null || ratio < 4.5) {
        errors.push(`WCAG AA contrast fail [${brand}/${theme}] ${k}=${ratio} (< 4.5)`);
      }
    }
    contrastMatrix.push({
      brand,
      theme,
      actionBg: t['--action-bg'],
      actionFg: t['--action-fg'],
      link: t['--link'],
      paper: t['--paper'],
      paperAlt: t['--paper-alt'],
      ratios: checks,
      passAA: Object.values(checks).every((r) => r !== null && r >= 4.5),
    });
  }
}

const report = {
  schemaVersion: 1,
  uikitDetected: Boolean(uiKitLight),
  alignment,
  intentionalDivergences,
  contrastMatrix,
};

if (!process.argv.includes('--check')) {
  fs.writeFileSync(BRIDGE_OUT, JSON.stringify(report, null, 2) + '\n', 'utf8');
}

if (errors.length > 0) {
  for (const e of errors) console.error('ERROR:', e);
  process.exit(1);
}

console.log(
  `PASS: Token bridge aligned (${alignment.length}/${alignment.length} shared roles${uiKitLight ? ', live omada-ui-kit verified' : ''}) and ${contrastMatrix.length}/${contrastMatrix.length} brand×theme WCAG AA contrast checks passed.`,
);
