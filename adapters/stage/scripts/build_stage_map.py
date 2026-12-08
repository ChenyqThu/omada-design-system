#!/usr/bin/env python3
"""Omada Stage Adapter · build or check adapters/stage/stage-map.json.

The map is the on-demand index over every example in skills/stageshow/examples
(and Omada gold in adapters/stage/examples). An agent reads the map, picks one or
two entries, then loads only those folders and the references each entry names.

Sources (never edited): skills/stageshow/playground/catalog.ts for ids, names,
groups and notes; the example folders for file lists. Omada fields live in
OMADA below and are the only hand-written part.

  python3 scripts/build_stage_map.py          # write
  python3 scripts/build_stage_map.py --check  # exit 1 if stale or incomplete
"""
import json, re, sys
from pathlib import Path

HERE = Path(__file__).resolve().parent.parent
ROOT = HERE.parent.parent
UP = ROOT / 'skills' / 'stageshow'
OUT = HERE / 'stage-map.json'

# Omada scenario hints. route: gold (start here) | reference (borrow one idea) | specimen (look up a part)
# refs: references/*.md worth reading beside the example, on top of SKILL.md + craft/framing/motion.
OMADA = {
  'static-card':     ('gold', 'Feature card still: one site, one device row, one total', ['craft', 'framing']),
  'dark-bento':      ('gold', 'Dark section still for Guard / security pages', ['bento']),
  'hero-demo':       ('gold', 'Homepage hero with a gesture: e.g. adopt a device, push a config', ['annotations']),
  'payout-flow':     ('gold', 'No-cursor system story: ZTP provisioning, firmware rollout', ['choreography']),
  'choreography':    ('gold', 'Values changing in place: client counts, throughput, health scores', ['choreography']),
  'ai-chat':         ('gold', 'Controller AI assistant answer streaming with sources', []),
  'ai-cards':        ('gold', 'AI assistant with action cards (BYOA / MCP actions)', []),
  'form-error':      ('gold', 'Config validation: SSID / VLAN / IP field error then fixed', []),
  'reorder':         ('gold', 'Drag to reorder ACL / NAT / firewall rules', []),
  'chart-scrub':     ('gold', 'Traffic or client chart scrub in Dashboard / Insights', []),
  'table-edit':      ('gold', 'Edit a cell in a device or port table, a total follows', []),
  'loading':         ('gold', 'Skeleton to content: Dashboard first load', []),
  'dark-hero':       ('gold', 'Dark hero: Guard / NVR console, one status pill changes', []),
  'presence':        ('gold', 'Several admins on one site (MSP collaboration)', []),
  'subscriptions':   ('gold', 'License / subscription activation, counts roll (see omada-licenses)', []),
  'close-up':        ('gold', 'One control at 1.4x: a toggle in Site Settings', []),
  'many-of-one':     ('gold', 'Many sites / many devices, one in focus', ['framing']),
  'fade-crop':       ('gold', 'Long device list fading out at its foot', ['framing']),
  'panel-annotation':('gold', 'Settings panel over the product, one leader to what changed', ['annotations']),
  'overlap':         ('gold', 'Device detail card in front of the site window', ['framing']),
  'stacked-cards':   ('gold', 'Two components stacked: alert card above a device card', ['framing']),
  'opposite-corners':('gold', 'Bento tile: copy bottom-left, product top-right', ['bento']),
  'tilted-stack':    ('reference', 'Paper pile: reports, quotes, certificates', []),
  'corner-chip':     ('gold', 'Status chip on a window corner (Online, Upgraded)', ['framing']),
  'monochrome':      ('reference', 'Integration partner row in grayscale', ['brands']),
  'window-row':      ('gold', 'Several sites or sessions side by side', ['framing']),
  'device-pair':     ('gold', 'Controller window + Omada App lock screen telling one event', ['framing']),
  'story':           ('gold', 'Related objects: quote, plan, invoice for MSP billing', []),
  'calendar':        ('reference', 'Calendar drag: schedule a firmware window', []),
  'freeform-drag':   ('reference', 'Free drag: place an AP on a floor map', []),
  'phone-touch':     ('gold', 'Omada App: a card opens into its screen', []),
  'dynamic-island':  ('reference', 'Live Activity: firmware upgrade progress on iPhone', []),
  'messages':        ('reference', 'Messages thread: support or alert conversation', []),
  'cursors':         ('specimen', 'Cursor kinds', ['motion']),
  'cursor-morph':    ('specimen', 'Cursor morph between styles', ['motion']),
  'cursor-resize':   ('specimen', 'Resize cursors on a widget', ['motion']),
  'annotations':     ('gold', 'Leaders, dimensions and flows: topology call-outs', ['annotations']),
  'bento':           ('gold', 'Feature grid for a launch page', ['bento']),
  'ruled-bento':     ('gold', 'Dark ruled grid: Guard / security technical section', ['bento']),
  'staggered-bento': ('reference', 'Consumer grid: Deco / home products', ['bento']),
  'hero-grid':       ('reference', 'Image-led hero grid', ['bento', 'backgrounds']),
  'upload':          ('reference', 'Upload a firmware or floor plan file', []),
  'share':           ('reference', 'Share a site with an MSP colleague, role menu', []),
  'swipe':           ('reference', 'Omada App swipe to dismiss an alert', []),
  'contrasts':       ('teaching', 'Bad / good pairs for diagnosis only', ['teaching']),
  # products: borrow the interaction only
  'figma': ('reference', 'Canvas selection and color picker', ['products']),
  'linear': ('reference', 'Command menu and assignment (Cmd+K in Controller)', ['products']),
  'slack': ('reference', 'Messages and threads (alert to channel)', ['products']),
  'raycast': ('reference', 'Launcher and search over a desktop', ['products']),
  'finder': ('reference', 'File list and Quick Look', ['products']),
  'finder-glass': ('reference', 'Finder in glass', ['products']),
  'spotify': ('reference', 'Dark desktop app', ['products']),
  'notion': ('reference', 'Slash command, to-do', ['products']),
  'google-docs': ('reference', 'Comment and reply in margin', ['products']),
  'gmail': ('reference', 'Hover actions, archive, undo toast (alert inbox)', ['products']),
  'google-calendar': ('reference', 'Drag to create an event', ['products']),
  'powerpoint': ('reference', 'Slide editing', ['products']),
  'excel': ('reference', 'AutoSum and a chart (reports)', ['products']),
  'wikipedia': ('reference', 'Browser search suggestions', ['products']),
  'telegram': ('reference', 'Native chat on iPhone', ['products']),
  'imessage': ('reference', 'iMessage on iPhone', ['products']),
  # specimens
  'backgrounds': ('specimen', 'Twenty grounds behind one interface', ['backgrounds']),
  'looks': ('specimen', 'Look studies: type, shape, color', ['looks']),
  'brand-marks': ('specimen', 'Third-party brand marks (integration pages)', ['brands']),
  'chrome': ('specimen', 'Twelve window frames', ['kit']),
  'phones': ('specimen', 'Every phone frame', ['kit']),
  'controls': ('specimen', 'Field, Segmented, Toggle, Tabs, Code, Chart, Camera', ['kit']),
  'parts': ('specimen', 'States, Check, Meter, Stream, Connector, Popover, Menu', ['kit']),
  'buttons': ('specimen', 'Button variants', ['kit']),
  'cards': ('specimen', 'Card padding, Divider, Kbd', ['kit']),
  'kit-extras': ('specimen', 'Chip, Swap, Avatar rings, Meter tones, Expand', ['kit']),
  'glass': ('specimen', 'Glass theme on window, chip, popover', ['looks']),
}
OMADA_GOLD = {
  'omada-licenses': {
    'name': 'Omada · License activation', 'derivedFrom': 'subscriptions',
    'note': 'A Pro License card activates; the device count flies into the Omada Central License list and the licensed total rolls. Hotel, then MDU.',
    'omadaUse': 'Subscription / Omada Central license pages, MSP onboarding', 'refs': ['choreography'],
  },
}

ENTRY = re.compile(r"\{ id: '([^']+)', name: '((?:[^'\\]|\\.)*)', kind: '([^']+)', note: '((?:[^'\\]|\\.)*)' \}")
PAIR = re.compile(r"\['([^']+)', '((?:[^'\\]|\\.)*)', '((?:[^'\\]|\\.)*)'\]")

def files(d: Path):
    return sorted(str(p.relative_to(ROOT)) for p in d.rglob('*') if p.is_file())

def build():
    cat = (UP / 'playground' / 'catalog.ts').read_text()
    cur = cat.split('const products')[0]
    prod = cat.split('const products')[1].split('const specimens')[0]
    spec = cat.split('const specimens')[1].split('const listed')[0]
    rows = []
    def add(i, name, note, group, kind):
        route, use, refs = OMADA.get(i, ('reference', '', []))
        path = UP / 'teaching' if i == 'contrasts' else UP / 'examples' / i
        rows.append({'id': i, 'name': name.replace("\\'", "'"), 'group': group, 'kind': kind,
                     'route': route, 'note': note.replace("\\'", "'"), 'omadaUse': use,
                     'capture': f'upstream:{i}' if i != 'contrasts' else None,
                     'refs': [f'skills/stageshow/references/{r}.md' for r in refs],
                     'files': files(path) if i != 'contrasts' else files(UP / 'teaching')})
    for m in ENTRY.finditer(cur):
        i, n, k, note = m.groups(); add(i, n, note, 'Comparisons' if i == 'contrasts' else 'Scenes', k)
    for m in PAIR.finditer(prod):
        add(*m.groups()[:1], m.group(2), m.group(3), 'Real products', 'Product')
    for m in PAIR.finditer(spec):
        add(m.group(1), m.group(2), m.group(3), 'Kit', 'Reference')
    listed = {r['id'] for r in rows}
    for d in sorted((UP / 'examples').iterdir()):
        if d.is_dir() and d.name not in listed:
            add(d.name, d.name, 'Unlisted upstream example', 'Kit', 'Reference')
    omada = []
    for d in sorted((HERE / 'examples').iterdir()):
        if not d.is_dir(): continue
        g = OMADA_GOLD.get(d.name, {'name': d.name, 'note': '', 'omadaUse': '', 'refs': [], 'derivedFrom': None})
        omada.append({'id': d.name, 'name': g['name'], 'group': 'Omada gold', 'kind': 'Scene', 'route': 'gold',
                      'note': g['note'], 'omadaUse': g['omadaUse'], 'derivedFrom': g.get('derivedFrom'),
                      'capture': d.name, 'refs': [f'skills/stageshow/references/{r}.md' for r in g['refs']],
                      'files': files(d)})
    up = json.loads((UP / 'package.json').read_text())
    return {
      'schemaVersion': 1,
      'about': 'On-demand index for the Stage Adapter. Pick by omadaUse/note, then load only that entry\'s files and refs. Omada gold first.',
      'alwaysRead': ['skills/omada-stage/SKILL.md', 'adapters/stage/stage-spec.md', 'skills/stageshow/SKILL.md'],
      'readBeforeBuilding': ['skills/stageshow/references/craft.md', 'skills/stageshow/references/framing.md', 'skills/stageshow/references/motion.md'],
      'readBeforeHandover': ['skills/stageshow/references/rehearse.md', 'skills/stageshow/references/verify.md', 'skills/stageshow/references/review.md'],
      'routes': {'gold': 'copy as a starting point', 'reference': 'borrow one interaction; never another product\'s identity', 'specimen': 'look up a part, never a composition', 'teaching': 'diagnose with bad/good pairs; bad halves are never starting points'},
      'upstream': {'path': 'skills/stageshow', 'package': up.get('name'), 'license': up.get('license')},
      'counts': {'omada': len(omada), 'upstream': len(rows), **{k: sum(1 for r in rows if r['route'] == k) for k in ('gold', 'reference', 'specimen', 'teaching')}},
      'omada': omada,
      'examples': rows,
    }

def main():
    data = build()
    text = json.dumps(data, ensure_ascii=False, indent=1) + '\n'
    missing = [d.name for d in (UP / 'examples').iterdir() if d.is_dir() and d.name not in OMADA]
    if '--check' in sys.argv:
        ok = OUT.exists() and OUT.read_text() == text and not missing
        if missing: print('examples without an Omada route:', ', '.join(sorted(missing)))
        if not ok: print('stage-map.json is stale; run python3 adapters/stage/scripts/build_stage_map.py'); sys.exit(1)
        print(f"stage-map ok: {data['counts']}"); return
    OUT.write_text(text)
    if missing: print('warning: no Omada route for', ', '.join(sorted(missing)))
    print(f"wrote {OUT.relative_to(ROOT)}: {data['counts']}")

if __name__ == '__main__':
    main()
