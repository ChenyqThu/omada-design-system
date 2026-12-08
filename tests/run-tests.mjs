#!/usr/bin/env node
/**
 * Omada Design System v4.0.0 — Pure Node Automated Regression & Integration Suite
 * Run: pnpm test  (node --test tests/run-tests.mjs)
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import vm from 'node:vm';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

import { extractDrawio } from '../scripts/drawio-extract.mjs';
import { extractMermaid } from '../scripts/mermaid-extract.mjs';
import { verifyStatic } from '../scripts/verify-artifact.mjs';
import { validateFlowSeed, buildFlowHtml } from '../scripts/build-flow.mjs';
import { validateRadarSeed, buildRadarHtml } from '../scripts/build-radar.mjs';
import { validateTimelineSeed, buildTimelineHtml } from '../scripts/build-timeline.mjs';
import { generateQrSvg } from '../scripts/generate-qr.mjs';
import { buildArtifactFile } from '../scripts/build-artifact.mjs';
import { createMcpServer } from '../mcp/server.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const MODEL =
  '<mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/>' +
  '<mxCell id="n1" value="Start" vertex="1" parent="1"><mxGeometry x="0" y="0" width="120" height="60"/></mxCell>' +
  '<mxCell id="n2" value="End" vertex="1" parent="1"/>' +
  '<mxCell id="e1" edge="1" source="n1" target="n2" parent="1"/></root></mxGraphModel>';

const VALID_SVG =
  '<svg role="img" aria-labelledby="t d"><title id="t">Title</title><desc id="d">Description</desc><rect width="10" height="10"/></svg>';

function withTempDir(fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'omada-ds-test-'));
  try {
    return fn(dir);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

function writeFixtureHtml(dir, body) {
  const p = path.join(dir, 'fixture.html');
  fs.writeFileSync(p, `<!doctype html><html lang="en"><head><title>Fixture</title></head><body>${body}</body></html>`);
  return p;
}

function makePngChunk(kind, payload) {
  const typeBuf = Buffer.from(kind, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(payload.length, 0);
  const crcInput = Buffer.concat([typeBuf, payload]);
  // CRC-32 standard polynomial
  let crc = 0xffffffff;
  for (const byte of crcInput) {
    crc ^= byte;
    for (let i = 0; i < 8; i += 1) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE((crc ^ 0xffffffff) >>> 0, 0);
  return Buffer.concat([lenBuf, typeBuf, payload, crcBuf]);
}

test('drawio-extract: plain XML, raw model, compressed base64, SVG content, PNG zTXt, and rejections', () => {
  withTempDir((dir) => {
    const plain = path.join(dir, 'plain.drawio');
    fs.writeFileSync(plain, `<mxfile><diagram>${MODEL}</diagram></mxfile>`);
    assert.equal(extractDrawio(plain).pages[0].cells.length, 3);

    const raw = path.join(dir, 'raw.xml');
    fs.writeFileSync(raw, MODEL);
    const rawCells = extractDrawio(raw).pages[0].cells;
    assert.equal(rawCells[2].target, 'n2');

    const comp = path.join(dir, 'comp.drawio');
    const b64 = zlib.deflateRawSync(Buffer.from(encodeURIComponent(MODEL), 'utf8')).toString('base64');
    fs.writeFileSync(comp, `<mxfile><diagram>${b64}</diagram></mxfile>`);
    assert.deepEqual(extractDrawio(comp).pages[0].cells, rawCells);

    const svg = path.join(dir, 'diag.svg');
    const escaped = `<mxfile><diagram>${MODEL}</diagram></mxfile>`
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
    fs.writeFileSync(svg, `<svg content="${escaped}"></svg>`);
    assert.equal(extractDrawio(svg).pages[0].cells.length, 3);

    const png = path.join(dir, 'diag.png');
    const payload = Buffer.concat([
      Buffer.from('mxfile\x00\x00', 'latin1'),
      zlib.deflateSync(Buffer.from(`<mxfile><diagram>${MODEL}</diagram></mxfile>`, 'utf8')),
    ]);
    const pngBuf = Buffer.concat([
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      makePngChunk('zTXt', payload),
      makePngChunk('IEND', Buffer.alloc(0)),
    ]);
    fs.writeFileSync(png, pngBuf);
    assert.equal(extractDrawio(png).pages[0].cells.length, 3);

    const empty = path.join(dir, 'empty.drawio');
    fs.writeFileSync(empty, '<mxfile><diagram/></mxfile>');
    assert.throws(() => extractDrawio(empty));

    const dtd = path.join(dir, 'dtd.drawio');
    fs.writeFileSync(dtd, `<!DOCTYPE foo><mxfile><diagram>${MODEL}</diagram></mxfile>`);
    assert.throws(() => extractDrawio(dtd), /DTD/);
  });
});

test('mermaid-extract: extracts fenced markdown mermaid blocks', () => {
  withTempDir((dir) => {
    const md = path.join(dir, 'doc.md');
    fs.writeFileSync(md, '# Arch\n```mermaid\ngraph LR\nA-->B\n```\n');
    const res = extractMermaid(md);
    assert.equal(res.diagrams.length, 1);
    assert.equal(res.diagrams[0].header, 'graph');
  });
});

test('verify-artifact static AST linter enforces editorial bans, SVG a11y, logo and QR guards', () => {
  withTempDir((dir) => {
    assert.equal(verifyStatic(writeFixtureHtml(dir, VALID_SVG)).ok, true);
    assert.equal(verifyStatic(writeFixtureHtml(dir, '<svg aria-hidden="true"><path d="M0 0"/></svg>')).ok, true);
    assert.equal(
      verifyStatic(writeFixtureHtml(dir, `<style>/* linear-gradient(red,blue) */.a:before{content:"linear-gradient(red,blue)"}</style>${VALID_SVG}`)).ok,
      true,
    );

    // Rejections
    assert.equal(verifyStatic(writeFixtureHtml(dir, `<style>.a{background:url(https://example.invalid/a.png)}</style>${VALID_SVG}`)).ok, false);
    assert.equal(verifyStatic(writeFixtureHtml(dir, `<style>@import "https://example.invalid/a.css";</style>${VALID_SVG}`)).ok, false);
    assert.equal(verifyStatic(writeFixtureHtml(dir, `<div style="background:linear-gradient(red,blue)"></div>${VALID_SVG}`)).ok, false);
    assert.equal(verifyStatic(writeFixtureHtml(dir, `<style>.a{backdrop-filter:blur(8px)}</style>${VALID_SVG}`)).ok, false);
    assert.equal(verifyStatic(writeFixtureHtml(dir, `<style>.a{background:u\\72l(https://example.invalid/a)}</style>${VALID_SVG}`)).ok, false);
    assert.equal(verifyStatic(writeFixtureHtml(dir, `${VALID_SVG}<div id="t"></div>`)).ok, false);
    assert.equal(
      verifyStatic(writeFixtureHtml(dir, '<div id="t">T</div><div id="d">D</div><svg role="img" aria-labelledby="t d"><title>X</title><desc>Y</desc></svg>')).ok,
      false,
    );
    assert.equal(
      verifyStatic(writeFixtureHtml(dir, VALID_SVG.replace('<rect', '<linearGradient id="g"></linearGradient><rect'))).ok,
      false,
    );
    assert.equal(
      verifyStatic(writeFixtureHtml(dir, '<img src="../core/assets/omada-logo.svg" alt="Omada">')).ok,
      false,
    );
    assert.equal(verifyStatic(writeFixtureHtml(dir, '<div class="qr">QR</div>')).ok, false);
  });
});

test('build-flow seed validator & JSON-only offline builder', async () => {
  const sampleSeed = JSON.parse(fs.readFileSync(path.join(ROOT, 'samples/flow-ztp-seed.json'), 'utf8'));
  assert.equal(validateFlowSeed(sampleSeed).ok, true);

  const badEdge = structuredClone(sampleSeed);
  badEdge.project.scenes[0].graph.cells.push({
    id: 'e-bad',
    shape: 'edge',
    source: { cell: 'missing-node' },
    target: { cell: 'n-cloud' },
  });
  assert.equal(validateFlowSeed(badEdge).ok, false);

  const html = await buildFlowHtml(sampleSeed, { title: 'Test Flow' });
  assert.ok(html.includes('id="flowStudioTemplate"'));
  assert.ok(html.includes('Test Flow'));
});

test('generate-qr produces accessible offline SVG QR', async () => {
  const svg = await generateQrSvg('https://omada.tp-link.com/pro', { id: 'test-qr', label: 'Omada Pro' });
  assert.ok(svg.includes('role="img"'));
  assert.ok(svg.includes('aria-labelledby="test-qr-title test-qr-desc"'));
  assert.ok(svg.includes('<title id="test-qr-title">Omada Pro</title>'));
});

test('build-artifact compiles external-directory HTML deterministically with zero remote assets', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'omada-ds-build-'));
  try {
    const src = path.join(dir, 'custom.html');
    fs.writeFileSync(
      src,
      `<!doctype html><html lang="en" data-format="web" data-brand="vigi"><head><meta charset="utf-8"><title>Custom</title><link rel="stylesheet" href="@omada-ds/core/fonts.css"><link rel="stylesheet" href="@omada-ds/core/tokens.css"><link rel="stylesheet" href="@omada-ds/core/scale.css"><link rel="stylesheet" href="@omada-ds/core/theme.css"><link rel="stylesheet" href="@omada-ds/core/components.css"></head><body class="ods"><span class="brand-logo" role="img" aria-label="Omada"></span><img src="@omada-ds/core/assets/uikit/products/ap.svg" alt="AP"/></body></html>`,
    );
    const out1 = path.join(dir, 'out1.html');
    const out2 = path.join(dir, 'out2.html');
    const r1 = await buildArtifactFile(src, out1);
    const r2 = await buildArtifactFile(src, out2);
    assert.equal(r1.sha256, r2.sha256);
    assert.equal(verifyStatic(out1).ok, true);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('core invariants: no recursive density, no restricted/heavy CJK fonts in repo, token bridge ok', () => {
  const themeCss = fs.readFileSync(path.join(ROOT, 'core/theme.css'), 'utf8');
  assert.equal(/--(pad-x|gap-card|gap-title|gap-item)\s*:\s*calc\([^;]*var\(--\1\)/.test(themeCss), false);
  const fonts = fs.readdirSync(path.join(ROOT, 'core/fonts'));
  assert.equal(fonts.some((f) => f.startsWith('PingFang') || f.startsWith('NotoSansSC')), false);
  assert.ok(fonts.includes('Manrope-Variable.woff'));
  assert.ok(fs.existsSync(path.join(ROOT, 'core/uikit-assets.json')));
  assert.ok(fs.existsSync(path.join(ROOT, 'core/token-bridge.json')));
});

test('stage adapter invariants: 4 Omada gold examples, zero third-party identity, single-file offline bundles', () => {
  const stageMap = JSON.parse(fs.readFileSync(path.join(ROOT, 'adapters/stage/stage-map.json'), 'utf8'));
  assert.equal(stageMap.counts.omada, 4);
  assert.equal(stageMap.counts.upstream, 72);

  for (const ex of stageMap.omada) {
    for (const rel of ex.files) {
      const content = fs.readFileSync(path.join(ROOT, rel), 'utf8');
      assert.equal(content.includes('app-icons'), false, `third-party app-icons in ${rel}`);
      assert.equal(content.includes('kit/brands'), false, `third-party kit/brands in ${rel}`);
    }
    const distFile = path.join(ROOT, 'dist/stage', `${ex.id}.html`);
    assert.ok(fs.existsSync(distFile), `Missing built stage ${distFile}`);
    const stat = fs.statSync(distFile);
    assert.ok(stat.size < 1_000_000, `Stage HTML too large: ${stat.size}`);
    const html = fs.readFileSync(distFile, 'utf8');
    assert.equal(/(?:src|href)="(?:https?:)?\/\//.test(html), false);
    assert.ok(html.includes('Stageshow (MIT'));
  }
});

test('exported PPTX and A4 PDF deliverables are structurally valid and editable', () => {
  const pptxPath = path.join(ROOT, 'dist/deck-layouts-l01-l11.pptx');
  assert.ok(fs.existsSync(pptxPath), 'Missing dist/deck-layouts-l01-l11.pptx');
  const entries = execFileSync('unzip', ['-Z1', pptxPath], { encoding: 'utf8' }).trim().split('\n');
  for (let i = 1; i <= 11; i += 1) {
    assert.ok(entries.includes(`ppt/slides/slide${i}.xml`), `Missing slide${i}.xml in PPTX`);
  }
  const slide1Xml = execFileSync('unzip', ['-p', pptxPath, 'ppt/slides/slide1.xml'], { encoding: 'utf8' });
  assert.ok(slide1Xml.includes('<a:t>') && slide1Xml.includes('Eleven layouts.'), 'Slide 1 lacks editable text runs');

  for (const [pdfName, expectedPages] of [
    ['dist/flyer.pdf', 1],
    ['dist/flyer-datasheet.pdf', 2],
    ['dist/flyer-solution-comparison.pdf', 1],
  ]) {
    const pdfPath = path.join(ROOT, pdfName);
    assert.ok(fs.existsSync(pdfPath), `Missing ${pdfName}`);
    const buf = fs.readFileSync(pdfPath);
    assert.ok(buf.subarray(0, 5).toString('latin1') === '%PDF-', `${pdfName} invalid PDF header`);
    const pageMatches = buf.toString('latin1').match(/\/Type\s*\/Page\b(?!s)/g) || [];
    assert.equal(pageMatches.length, expectedPages, `${pdfName} expected ${expectedPages} page(s), got ${pageMatches.length}`);
  }
});

test('omada-radar: validator, weighted L1/L2/L3 calculation, raw radar-compare import, and offline build', async () => {
  const sampleSeed = JSON.parse(fs.readFileSync(path.join(ROOT, 'samples/radar-sdn-seed.json'), 'utf8'));
  assert.equal(validateRadarSeed(sampleSeed).ok, true);

  const badScore = structuredClone(sampleSeed);
  badScore.dimensions[0].subDimensions[0].scores.omada = 12;
  assert.equal(validateRadarSeed(badScore).ok, false);

  const sandbox = {};
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'adapters/radar/omada-radar.js'), 'utf8'), sandbox);
  const { normalize, calculateScores } = sandbox.Omada.radar;

  const norm = normalize(sampleSeed);
  const latest = calculateScores(norm, 2);
  const omadaTotal = latest.vendorTotals.find((v) => v.vendorId === 'omada');
  assert.ok(omadaTotal && omadaTotal.rank === 1, 'Omada should rank #1 in DEMO SDN seed');
  assert.ok(omadaTotal.totalScore > 8.8 && omadaTotal.totalScore <= 10, `Unexpected Omada score: ${omadaTotal.totalScore}`);

  // Verify snapshot override changes score accurately (2024 < 2026)
  const snap2024 = calculateScores(norm, 0);
  const omada2024 = snap2024.vendorTotals.find((v) => v.vendorId === 'omada');
  assert.ok(omada2024.totalScore < omadaTotal.totalScore, '2024 snapshot should score lower than 2026 baseline');

  // Verify raw tools.chenge.ink (radar-compare) export compatibility (uses color hex + markerType + dimensions)
  const rawPrismRadar = {
    name: 'Raw Prism Export',
    vendors: [
      { id: 'v1', name: 'Alpha', color: '#10b981', markerType: 'circle', visible: true },
      { id: 'v2', name: 'Beta', color: '#3b82f6', markerType: 'diamond', visible: true },
    ],
    dimensions: [
      { id: 'd1', name: 'A', weight: 50, subDimensions: [{ id: 's1', name: 'A1', weight: 100, scores: { v1: 9, v2: 7 } }] },
      { id: 'd2', name: 'B', weight: 30, subDimensions: [{ id: 's2', name: 'B1', weight: 100, scores: { v1: 8, v2: 8 } }] },
      { id: 'd3', name: 'C', weight: 20, subDimensions: [{ id: 's3', name: 'C1', weight: 100, scores: { v1: 7, v2: 9 } }] },
    ],
  };
  assert.equal(validateRadarSeed(rawPrismRadar).ok, true);
  const prismCalc = calculateScores(normalize(rawPrismRadar));
  assert.equal(prismCalc.vendorTotals.find((v) => v.vendorId === 'v1').totalScore, 8.3);
  assert.equal(prismCalc.vendorTotals.find((v) => v.vendorId === 'v2').totalScore, 7.7);

  const html = await buildRadarHtml(sampleSeed);
  assert.ok(html.includes('id="omadaRadarHost"'));
  assert.equal(/(?:src|href)="(?:https?:)?\/\//.test(html), false, 'Radar HTML must have zero remote URLs');
  withTempDir((dir) => {
    const out = path.join(dir, 'radar.html');
    fs.writeFileSync(out, html, 'utf8');
    assert.equal(verifyStatic(out).ok, true);
  });
});

test('omada-timeline: validator, Smart Axis Breaks, 4-track Best-Fit placement, raw Prism import, and offline build', async () => {
  const sampleSeed = JSON.parse(fs.readFileSync(path.join(ROOT, 'samples/timeline-evolution-seed.json'), 'utf8'));
  assert.equal(validateTimelineSeed(sampleSeed).ok, true);

  const badEvent = structuredClone(sampleSeed);
  badEvent.events[0].year = 1800;
  assert.equal(validateTimelineSeed(badEvent).ok, false);

  const sandbox = {};
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'adapters/timeline/omada-timeline.js'), 'utf8'), sandbox);
  const { normalize, generateTimeSegments, computeLayout } = sandbox.Omada.timeline;

  const norm = normalize(sampleSeed);
  const segRes = generateTimeSegments(norm.events, 220, true, 1200);
  assert.ok(
    segRes.segments.some((s) => s.type === 'break'),
    '2017 -> 2022 sparse gap should trigger at least one Smart Axis Break segment',
  );

  const layout = computeLayout(norm.events, 220, true, 1200);
  assert.equal(layout.layoutEvents.length, norm.events.length);
  assert.ok(layout.layoutEvents.some((e) => e.position === 'top') && layout.layoutEvents.some((e) => e.position === 'bottom'));
  assert.ok(layout.usesLayer1, 'Dense 2022-2026 milestones should utilize Layer 1 anti-collision tracks');

  // Verify raw tools.chenge.ink (radar-compare) VersionTimeline compatibility
  const rawPrismTimeline = {
    name: 'Legacy Prism Timeline',
    info: { title: 'Legacy Release Log', company: 'Vendor X' },
    events: [
      { id: 'e1', year: 2016, month: 3, title: 'v1.0 Launch', type: 'milestone', tags: ['Core'] },
      { id: 'e2', year: 2024, month: 8, title: 'v5.0 Launch', type: 'milestone', tags: ['Cloud'] },
    ],
  };
  assert.equal(validateTimelineSeed(rawPrismTimeline).ok, true);
  const normPrism = normalize(rawPrismTimeline);
  assert.equal(normPrism.events.length, 2);

  const html = await buildTimelineHtml(sampleSeed);
  assert.ok(html.includes('id="omadaTimelineHost"'));
  assert.equal(/(?:src|href)="(?:https?:)?\/\//.test(html), false, 'Timeline HTML must have zero remote URLs');
  withTempDir((dir) => {
    const out = path.join(dir, 'timeline.html');
    fs.writeFileSync(out, html, 'utf8');
    assert.equal(verifyStatic(out).ok, true);
  });
});

test('omada-ds CLI: one entry dispatches every skill command from any cwd; skills carry no machine-specific paths', () => {
  const bin = path.join(ROOT, 'bin/omada-ds.mjs');
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  assert.equal(pkg.bin['omada-ds'], 'bin/omada-ds.mjs');

  withTempDir((dir) => {
    const run = (...args) => execFileSync(process.execPath, [bin, ...args], { cwd: dir, encoding: 'utf8', stdio: 'pipe' });
    assert.equal(run('root').trim(), ROOT);
    assert.ok(JSON.parse(run('query-assets', 'info')).counts, 'query-assets must run through the entry');
    assert.throws(() => run('no-such-command'), 'unknown commands must exit non-zero');
    assert.throws(() => run('build-radar', 'missing-seed.json'), 'a failing script must fail the entry too');
  });

  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.json'), 'utf8'));
  for (const [name, skill] of Object.entries(manifest.skills)) {
    const text = fs.readFileSync(path.join(ROOT, skill.path), 'utf8');
    assert.equal(/\/(?:Users|home)\/[^/\s]+\//.test(text), false, `${name} SKILL.md must not hardcode a home-directory path`);
    assert.equal(/node [^\n]*scripts\//.test(text), false, `${name} SKILL.md must call scripts through omada-ds`);
    assert.ok(text.includes(`v${pkg.version}`), `${name} SKILL.md must match unified package version v${pkg.version}`);
    assert.equal(/\bv4\.(?:0|1)\.\d+\b|\bv4\.2\.0\b/.test(text), false, `${name} SKILL.md contains stale v4.x version tag`);
  }

  for (const rel of ['plugin.json', '.claude-plugin/plugin.json']) {
    const p = path.join(ROOT, rel);
    assert.ok(fs.existsSync(p), `Missing ${rel}`);
    const parsed = JSON.parse(fs.readFileSync(p, 'utf8'));
    assert.equal(parsed.version, pkg.version, `${rel} version must match package.json`);
  }
});

test('remote MCP server: OAuth 2.1 (DCR + PKCE + client_credentials), Bearer auth, JSON-RPC tools & hosted artifacts', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'omada-ds-mcp-test-'));
  const app = createMcpServer({ port: 0, bind: '127.0.0.1', stateDir: dir });
  try {
    const { publicUrl } = await app.start();
    const ownerKey = fs.readFileSync(app.auth.ownerKeyFile, 'utf8').trim();
    assert.ok(ownerKey.startsWith('omada_ak_'));

    // 1. Health & OAuth 2.1 Discovery
    const health = await fetch(`${publicUrl}/health`).then((r) => r.json());
    assert.equal(health.ok, true);
    assert.equal(health.toolsCount, 8);

    const prm = await fetch(`${publicUrl}/.well-known/oauth-protected-resource`).then((r) => r.json());
    assert.equal(prm.resource, `${publicUrl}/mcp`);

    const asm = await fetch(`${publicUrl}/.well-known/oauth-authorization-server`).then((r) => r.json());
    assert.equal(asm.token_endpoint, `${publicUrl}/token`);
    assert.equal(asm.registration_endpoint, `${publicUrl}/register`);

    // 2. Unauthenticated /mcp -> 401 with WWW-Authenticate resource_metadata
    const unauth = await fetch(`${publicUrl}/mcp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'ping' }),
    });
    assert.equal(unauth.status, 401);
    assert.ok((unauth.headers.get('www-authenticate') || '').includes('resource_metadata='));

    // 3. RFC 7591 Dynamic Client Registration + Authorization Code + PKCE S256
    const regResp = await fetch(`${publicUrl}/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        client_name: 'Notion Test Connector',
        redirect_uris: ['https://notion.so/oauth/callback'],
        grant_types: ['authorization_code', 'refresh_token'],
        token_endpoint_auth_method: 'none',
      }),
    });
    assert.equal(regResp.status, 201);
    const dcr = await regResp.json();
    assert.ok(dcr.client_id.startsWith('omada_cl_'));

    const codeVerifier = crypto.randomBytes(32).toString('base64url');
    const codeChallenge = crypto.createHash('sha256').update(codeVerifier).digest('base64url');
    const authPageResp = await fetch(
      `${publicUrl}/authorize?client_id=${encodeURIComponent(dcr.client_id)}&redirect_uri=${encodeURIComponent('https://notion.so/oauth/callback')}&response_type=code&code_challenge=${codeChallenge}&code_challenge_method=S256&state=xyz123`,
    );
    assert.equal(authPageResp.status, 200);
    const authHtml = await authPageResp.text();
    const csrfMatch = authHtml.match(/name="csrf_token"\s+value="([^"]+)"/);
    assert.ok(csrfMatch, 'Authorize form must contain csrf_token');

    const approveResp = await fetch(`${publicUrl}/authorize`, {
      method: 'POST',
      redirect: 'manual',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: dcr.client_id,
        redirect_uri: 'https://notion.so/oauth/callback',
        state: 'xyz123',
        code_challenge: codeChallenge,
        code_challenge_method: 'S256',
        scope: 'read build',
        csrf_token: csrfMatch[1],
        owner_key: ownerKey,
      }),
    });
    assert.equal(approveResp.status, 302);
    const loc = new URL(approveResp.headers.get('location'));
    assert.equal(loc.searchParams.get('state'), 'xyz123');
    const authCode = loc.searchParams.get('code');
    assert.ok(authCode && authCode.startsWith('omada_ac_'));

    // Wrong verifier fails
    const badPkce = await fetch(`${publicUrl}/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        client_id: dcr.client_id,
        redirect_uri: 'https://notion.so/oauth/callback',
        code: authCode,
        code_verifier: 'wrong-verifier',
      }),
    });
    assert.equal(badPkce.status, 400);

    // 4. client_credentials grant + full MCP initialize -> tools/list -> omada_build_radar -> fetch artifact
    const ccClient = app.auth.registerClient({
      client_name: 'mbp-test',
      grant_types: ['client_credentials'],
    });
    const tokResp = await fetch(`${publicUrl}/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'client_credentials',
        client_id: ccClient.client_id,
        client_secret: ccClient.client_secret,
      }),
    });
    assert.equal(tokResp.status, 200);
    const { access_token: accessToken } = await tokResp.json();
    assert.ok(accessToken.startsWith('omada_at_'));

    const rpc = (payload) =>
      fetch(`${publicUrl}/mcp`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      }).then((r) => r.json());

    const init = await rpc({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-03-26' } });
    assert.equal(init.result.serverInfo.name, 'omada-design-system');

    const list = await rpc({ jsonrpc: '2.0', id: 2, method: 'tools/list' });
    assert.equal(list.result.tools.length, 8);

    const radarSeed = JSON.parse(fs.readFileSync(path.join(ROOT, 'samples/radar-sdn-seed.json'), 'utf8'));
    const buildRes = await rpc({
      jsonrpc: '2.0',
      id: 3,
      method: 'tools/call',
      params: { name: 'omada_build_radar', arguments: { seed: radarSeed, slug: 'test-radar', verifyRender: false } },
    });
    assert.equal(buildRes.result.isError, false);
    const built = JSON.parse(buildRes.result.content[0].text);
    assert.equal(built.ok, true);
    assert.ok(built.previewUrl.startsWith(`${publicUrl}/artifacts/test-radar-`));

    const artResp = await fetch(built.previewUrl);
    assert.equal(artResp.status, 200);
    assert.ok((artResp.headers.get('content-security-policy') || '').includes("connect-src 'none'"));
    const artHtml = await artResp.text();
    assert.ok(artHtml.includes('id="omadaRadarHost"'));
  } finally {
    await app.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
