#!/usr/bin/env node
/**
 * Omada Stage Adapter v4.0.0 — Pure Node stage-map.json generator & checker.
 * Usage:
 *   node adapters/stage/scripts/build_stage_map.mjs          # write
 *   node adapters/stage/scripts/build_stage_map.mjs --check  # exit 1 if stale
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const HERE = path.resolve(__dirname, '..');
const ROOT = path.resolve(HERE, '../..');
const UP = path.join(ROOT, 'skills/stageshow');
const OUT = path.join(HERE, 'stage-map.json');

const OMADA = {
  'static-card': ['gold', 'Feature card still: one site, one device row, one total', ['craft', 'framing']],
  'dark-bento': ['gold', 'Dark section still for Guard / security pages', ['bento']],
  'hero-demo': ['gold', 'Homepage hero with a gesture: e.g. adopt a device, push a config', ['annotations']],
  'payout-flow': ['gold', 'No-cursor system story: ZTP provisioning, firmware rollout', ['choreography']],
  'choreography': ['gold', 'Values changing in place: client counts, throughput, health scores', ['choreography']],
  'ai-chat': ['gold', 'Controller AI assistant answer streaming with sources', []],
  'ai-cards': ['gold', 'AI assistant with action cards (BYOA / MCP actions)', []],
  'form-error': ['gold', 'Config validation: SSID / VLAN / IP field error then fixed', []],
  'reorder': ['gold', 'Drag to reorder ACL / NAT / firewall rules', []],
  'chart-scrub': ['gold', 'Traffic or client chart scrub in Dashboard / Insights', []],
  'table-edit': ['gold', 'Edit a cell in a device or port table, a total follows', []],
  'loading': ['gold', 'Skeleton to content: Dashboard first load', []],
  'dark-hero': ['gold', 'Dark hero: Guard / NVR console, one status pill changes', []],
  'presence': ['gold', 'Several admins on one site (MSP collaboration)', []],
  'subscriptions': ['gold', 'License / subscription activation, counts roll (see omada-licenses)', []],
  'close-up': ['gold', 'One control at 1.4x: a toggle in Site Settings', []],
  'many-of-one': ['gold', 'Many sites / many devices, one in focus', ['framing']],
  'fade-crop': ['gold', 'Long device list fading out at its foot', ['framing']],
  'panel-annotation': ['gold', 'Settings panel over the product, one leader to what changed', ['annotations']],
  'overlap': ['gold', 'Device detail card in front of the site window', ['framing']],
  'stacked-cards': ['gold', 'Two components stacked: alert card above a device card', ['framing']],
  'opposite-corners': ['gold', 'Bento tile: copy bottom-left, product top-right', ['bento']],
  'tilted-stack': ['reference', 'Paper pile: reports, quotes, certificates', []],
  'corner-chip': ['gold', 'Status chip on a window corner (Online, Upgraded)', ['framing']],
  'monochrome': ['reference', 'Integration partner row in grayscale', ['brands']],
  'window-row': ['gold', 'Several sites or sessions side by side', ['framing']],
  'device-pair': ['gold', 'Controller window + Omada App lock screen telling one event', ['framing']],
  'story': ['gold', 'Related objects: quote, plan, invoice for MSP billing', []],
  'calendar': ['reference', 'Calendar drag: schedule a firmware window', []],
  'freeform-drag': ['reference', 'Free drag: place an AP on a floor map', []],
  'phone-touch': ['gold', 'Omada App: a card opens into its screen', []],
  'dynamic-island': ['reference', 'Live Activity: firmware upgrade progress on iPhone', []],
  'messages': ['reference', 'Messages thread: support or alert conversation', []],
  'cursors': ['specimen', 'Cursor kinds', ['motion']],
  'cursor-morph': ['specimen', 'Cursor morph between styles', ['motion']],
  'cursor-resize': ['specimen', 'Resize cursors on a widget', ['motion']],
  'annotations': ['gold', 'Leaders, dimensions and flows: topology call-outs', ['annotations']],
  'bento': ['gold', 'Feature grid for a launch page', ['bento']],
  'ruled-bento': ['gold', 'Dark ruled grid: Guard / security technical section', ['bento']],
  'staggered-bento': ['reference', 'Consumer grid: Deco / home products', ['bento']],
  'hero-grid': ['reference', 'Image-led hero grid', ['bento', 'backgrounds']],
  'upload': ['reference', 'Upload a firmware or floor plan file', []],
  'share': ['reference', 'Share a site with an MSP colleague, role menu', []],
  'swipe': ['reference', 'Omada App swipe to dismiss an alert', []],
  'contrasts': ['teaching', 'Bad / good pairs for diagnosis only', ['teaching']],
  'figma': ['reference', 'Canvas selection and color picker', ['products']],
  'linear': ['reference', 'Command menu and assignment (Cmd+K in Controller)', ['products']],
  'slack': ['reference', 'Messages and threads (alert to channel)', ['products']],
  'raycast': ['reference', 'Launcher and search over a desktop', ['products']],
  'finder': ['reference', 'File list and Quick Look', ['products']],
  'finder-glass': ['reference', 'Finder in glass', ['products']],
  'spotify': ['reference', 'Dark desktop app', ['products']],
  'notion': ['reference', 'Slash command, to-do', ['products']],
  'google-docs': ['reference', 'Comment and reply in margin', ['products']],
  'gmail': ['reference', 'Hover actions, archive, undo toast (alert inbox)', ['products']],
  'google-calendar': ['reference', 'Drag to create an event', ['products']],
  'powerpoint': ['reference', 'Slide editing', ['products']],
  'excel': ['reference', 'AutoSum and a chart (reports)', ['products']],
  'wikipedia': ['reference', 'Browser search suggestions', ['products']],
  'telegram': ['reference', 'Native chat on iPhone', ['products']],
  'imessage': ['reference', 'iMessage on iPhone', ['products']],
  'backgrounds': ['specimen', 'Twenty grounds behind one interface', ['backgrounds']],
  'looks': ['specimen', 'Look studies: type, shape, color', ['looks']],
  'brand-marks': ['specimen', 'Third-party brand marks (integration pages)', ['brands']],
  'chrome': ['specimen', 'Twelve window frames', ['kit']],
  'phones': ['specimen', 'Every phone frame', ['kit']],
  'controls': ['specimen', 'Field, Segmented, Toggle, Tabs, Code, Chart, Camera', ['kit']],
  'parts': ['specimen', 'States, Check, Meter, Stream, Connector, Popover, Menu', ['kit']],
  'buttons': ['specimen', 'Button variants', ['kit']],
  'cards': ['specimen', 'Card padding, Divider, Kbd', ['kit']],
  'kit-extras': ['specimen', 'Chip, Swap, Avatar rings, Meter tones, Expand', ['kit']],
  'glass': ['specimen', 'Glass theme on window, chip, popover', ['looks']],
};

const OMADA_GOLD = {
  'omada-ai-roaming': {
    name: 'Omada · AI RF & Smart Roaming',
    derivedFrom: 'choreography',
    note: 'Interference on Ch 36 triggers automatic 6 GHz channel replanning; client roaming latency drops from 138 ms to 16 ms and RF Health climbs from 76 to 98.',
    omadaUse: 'Wi-Fi 7 launch pages, AI RF Optimization feature cards, hospitality roaming stories',
    refs: ['choreography', 'bento'],
  },
  'omada-guard-alert': {
    name: 'Omada · Port Loop Auto-Isolation',
    derivedFrom: 'stacked-cards',
    note: 'SG3428XMP Port 14 loop frame triggers sub-second port auto-isolation while core uplink SLA stays locked at 99.98%, cycling across two switch events.',
    omadaUse: 'Switch reliability pages, Omada Guard / security anomaly isolation cards',
    refs: ['framing', 'choreography'],
  },
  'omada-licenses': {
    name: 'Omada · License activation',
    derivedFrom: 'subscriptions',
    note: 'A Pro License card activates; the device count flies into the Omada Central License list and the licensed total rolls. Hotel, then MDU.',
    omadaUse: 'Subscription / Omada Central license pages, MSP onboarding',
    refs: ['choreography'],
  },
  'omada-ztp-rollout': {
    name: 'Omada · Zero-Touch Provisioning',
    derivedFrom: 'payout-flow',
    note: 'Gateway, 24-port PoE switch, and Wi-Fi 7 AP advance from Pending to Adopting to Online as VLAN and Guest SSID profiles sync automatically across two branch sites.',
    omadaUse: 'ZTP cloud onboarding hero stages, multi-site MSP deployment stories',
    refs: ['choreography', 'framing'],
  },
};

function listRelFiles(dir) {
  const out = [];
  function walk(d) {
    for (const entry of fs.readdirSync(d, { withFileTypes: true })) {
      const full = path.join(d, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.isFile()) out.push(path.relative(ROOT, full).split(path.sep).join('/'));
    }
  }
  walk(dir);
  return out.sort();
}

function buildMap() {
  const cat = fs.readFileSync(path.join(UP, 'playground/catalog.ts'), 'utf8');
  const cur = cat.split('const products')[0];
  const prod = cat.split('const products')[1].split('const specimens')[0];
  const spec = cat.split('const specimens')[1].split('const listed')[0];

  const ENTRY = /\{ id: '([^']+)', name: '((?:[^'\\]|\\.)*)', kind: '([^']+)', note: '((?:[^'\\]|\\.)*)' \}/g;
  const PAIR = /\['([^']+)', '((?:[^'\\]|\\.)*)', '((?:[^'\\]|\\.)*)'\]/g;

  const rows = [];
  function add(id, name, note, group, kind) {
    const [route, omadaUse, refs] = OMADA[id] || ['reference', '', []];
    const dirPath = id === 'contrasts' ? path.join(UP, 'teaching') : path.join(UP, 'examples', id);
    rows.push({
      id,
      name: name.replace(/\\'/g, "'"),
      group,
      kind,
      route,
      note: note.replace(/\\'/g, "'"),
      omadaUse,
      capture: id === 'contrasts' ? null : `upstream:${id}`,
      refs: refs.map((r) => `skills/stageshow/references/${r}.md`),
      files: listRelFiles(dirPath),
    });
  }

  let m;
  while ((m = ENTRY.exec(cur)) !== null) {
    add(m[1], m[2], m[4], m[1] === 'contrasts' ? 'Comparisons' : 'Scenes', m[3]);
  }
  while ((m = PAIR.exec(prod)) !== null) {
    add(m[1], m[2], m[3], 'Real products', 'Product');
  }
  while ((m = PAIR.exec(spec)) !== null) {
    add(m[1], m[2], m[3], 'Kit', 'Reference');
  }

  const listed = new Set(rows.map((r) => r.id));
  for (const d of fs.readdirSync(path.join(UP, 'examples')).sort()) {
    const full = path.join(UP, 'examples', d);
    if (fs.statSync(full).isDirectory() && !listed.has(d)) {
      add(d, d, 'Unlisted upstream example', 'Kit', 'Reference');
    }
  }

  const omada = [];
  for (const d of fs.readdirSync(path.join(HERE, 'examples')).sort()) {
    const full = path.join(HERE, 'examples', d);
    if (!fs.statSync(full).isDirectory()) continue;
    const g = OMADA_GOLD[d] || { name: d, note: '', omadaUse: '', refs: [], derivedFrom: null };
    omada.push({
      id: d,
      name: g.name,
      group: 'Omada gold',
      kind: 'Scene',
      route: 'gold',
      note: g.note,
      omadaUse: g.omadaUse,
      derivedFrom: g.derivedFrom ?? null,
      capture: d,
      refs: g.refs.map((r) => `skills/stageshow/references/${r}.md`),
      files: listRelFiles(full),
    });
  }

  const upPkg = JSON.parse(fs.readFileSync(path.join(UP, 'package.json'), 'utf8'));
  return {
    schemaVersion: 1,
    about: "On-demand index for the Stage Adapter. Pick by omadaUse/note, then load only that entry's files and refs. Omada gold first.",
    alwaysRead: ['skills/omada-stage/SKILL.md', 'adapters/stage/stage-spec.md', 'skills/stageshow/SKILL.md'],
    readBeforeBuilding: [
      'skills/stageshow/references/craft.md',
      'skills/stageshow/references/framing.md',
      'skills/stageshow/references/motion.md',
    ],
    readBeforeHandover: [
      'skills/stageshow/references/rehearse.md',
      'skills/stageshow/references/verify.md',
      'skills/stageshow/references/review.md',
    ],
    routes: {
      gold: 'copy as a starting point',
      reference: "borrow one interaction; never another product's identity",
      specimen: 'look up a part, never a composition',
      teaching: 'diagnose with bad/good pairs; bad halves are never starting points',
    },
    upstream: {
      path: 'skills/stageshow',
      package: upPkg.name,
      license: upPkg.license,
    },
    counts: {
      omada: omada.length,
      upstream: rows.length,
      gold: rows.filter((r) => r.route === 'gold').length,
      reference: rows.filter((r) => r.route === 'reference').length,
      specimen: rows.filter((r) => r.route === 'specimen').length,
      teaching: rows.filter((r) => r.route === 'teaching').length,
    },
    omada,
    examples: rows,
  };
}

const data = buildMap();
const text = JSON.stringify(data, null, 1) + '\n';
const missing = fs
  .readdirSync(path.join(UP, 'examples'))
  .filter((d) => fs.statSync(path.join(UP, 'examples', d)).isDirectory() && !(d in OMADA))
  .sort();

if (process.argv.includes('--check')) {
  const ok = fs.existsSync(OUT) && fs.readFileSync(OUT, 'utf8') === text && missing.length === 0;
  if (missing.length) console.error('Examples without Omada route:', missing.join(', '));
  if (!ok) {
    console.error('stage-map.json is stale; run: node adapters/stage/scripts/build_stage_map.mjs');
    process.exit(1);
  }
  console.log('PASS: stage-map.json in sync:', JSON.stringify(data.counts));
} else {
  fs.writeFileSync(OUT, text, 'utf8');
  console.log(`Wrote ${path.relative(ROOT, OUT)}:`, JSON.stringify(data.counts));
}
