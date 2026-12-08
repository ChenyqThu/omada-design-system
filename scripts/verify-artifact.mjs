#!/usr/bin/env node
/**
 * Omada Design System v4.0.0 — Unified Static & Runtime Artifact Verifier
 * Pure Node.js (`css-tree` + `playwright-core` + `axe-core`, zero Python dependencies).
 *
 * Usage:
 *   node scripts/verify-artifact.mjs [--render] [--allow-navigation] <file1.html> [file2.html ...]
 */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as csstree from 'css-tree';
import { chromium } from 'playwright-core';
import { findChromeExecutable } from './export-pdf.mjs';

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

function decodeCssEscapes(s) {
  return s.replace(/\\([0-9a-f]{1,6})\s?|\\(.)/gi, (_, hex, ch) =>
    hex ? String.fromCodePoint(parseInt(hex, 16)) : ch,
  );
}

function lintCssText(cssText, inline, isStage) {
  const errors = [];
  const warnings = [];
  const urls = [];
  const imports = [];
  try {
    const ast = csstree.parse(cssText, {
      context: inline ? 'declarationList' : 'stylesheet',
      onParseError(e) {
        if (!isStage) errors.push(`CSS parse error: ${e.rawMessage || e.message}`);
      },
    });
    csstree.walk(ast, (n) => {
      if (n.type === 'Url') urls.push(decodeCssEscapes(n.value));
      if (n.type === 'Function') {
        const name = decodeCssEscapes(n.name).toLowerCase();
        if (!isStage && name.endsWith('gradient')) {
          errors.push('CSS gradient found (forbidden outside Stage Adapter)');
        }
        if (name === 'image-set' || name === '-webkit-image-set') {
          csstree.walk(n, (x) => {
            if (x.type === 'String') urls.push(decodeCssEscapes(x.value));
          });
        }
      }
      if (n.type === 'Atrule' && decodeCssEscapes(n.name).toLowerCase() === 'import' && n.prelude) {
        csstree.walk(n.prelude, (x) => {
          if (x.type === 'String' || x.type === 'Url') imports.push(decodeCssEscapes(x.value));
        });
      }
      if (n.type === 'Declaration') {
        const prop = decodeCssEscapes(n.property).toLowerCase();
        const val = csstree.generate(n.value);
        if (!isStage && (prop === 'backdrop-filter' || prop === '-webkit-backdrop-filter')) {
          errors.push('backdrop-filter found (forbidden outside Stage Adapter)');
        }
        if (!isStage && prop === 'box-shadow' && val !== 'none') {
          warnings.push('Verify box-shadow is floating/overlay-only');
        }
      }
    });
    if (isStage) {
      for (const m of cssText.matchAll(/url\(\s*["']?([^)"']+)["']?\s*\)/gi)) {
        urls.push(decodeCssEscapes(m[1]));
      }
      for (const m of cssText.matchAll(/@import\s+(?:url\(\s*)?["']([^"']+)["']/gi)) {
        imports.push(decodeCssEscapes(m[1]));
      }
    }
  } catch (e) {
    if (!isStage) errors.push(`CSS parse error: ${e.message}`);
  }
  return { errors, warnings, urls, imports };
}

function parseTagAttrs(raw) {
  const attrs = {};
  const re = /([\w:-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  let m;
  while ((m = re.exec(raw || '')) !== null) {
    attrs[m[1].toLowerCase()] = m[2] ?? m[3] ?? m[4] ?? '';
  }
  return attrs;
}

export function verifyStatic(filePath, options = {}) {
  const { allowNavigation = false } = options;
  const abs = path.resolve(filePath);
  const htmlRaw = fs.readFileSync(abs, 'utf8');
  // Strip embedded flowStudioTemplate (it's a vendored X6 iframe bundle stored as text/plain)
  const html = htmlRaw
    .replace(/<script\b[^>]*id=["']flowStudioTemplate["'][^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '');

  const isStage =
    htmlRaw.includes('Stage Adapter') ||
    html.includes('look-omada') ||
    html.includes('ss-stage');

  const errors = [];
  const warnings = [];
  const checkedCss = new Set();

  function checkAssetUrl(url, where) {
    const u = String(url || '').trim();
    if (!u || u.startsWith('data:') || u.startsWith('#')) return;
    if (/^(?:https?:)?\/\//i.test(u)) errors.push(`external asset: ${u} (${where})`);
    if (/^(?:javascript|vbscript):/i.test(u)) errors.push(`executable URL: ${where}`);
  }

  function checkCssBlock(cssText, where, baseDir, inline = false) {
    const res = lintCssText(cssText, inline, isStage);
    for (const e of res.errors) errors.push(`${e}: ${where}`);
    for (const w of res.warnings) warnings.push(`${w}: ${where}`);
    for (const u of res.urls) checkAssetUrl(u, where);
    for (const imp of res.imports) {
      checkAssetUrl(imp, where);
      if (imp && !/^(?:[a-z]+:|\/\/|#)/i.test(imp)) {
        const resolved = path.resolve(baseDir, imp);
        checkLocalCssFile(resolved);
      }
    }
  }

  function checkLocalCssFile(p) {
    const absCss = path.resolve(p);
    if (checkedCss.has(absCss)) return;
    checkedCss.add(absCss);
    if (!fs.existsSync(absCss)) {
      errors.push(`missing stylesheet: ${absCss}`);
      return;
    }
    checkCssBlock(fs.readFileSync(absCss, 'utf8'), path.basename(absCss), path.dirname(absCss), false);
  }

  // Strip script bodies before HTML tag inspection
  const htmlNoScript = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, (m) => {
    const open = m.match(/^<script\b[^>]*>/i)?.[0] || '<script>';
    return `${open}</script>`;
  });

  // 1. Inspect <style> blocks
  const styleRe = /<style\b[^>]*>([\s\S]*?)<\/style>/gi;
  let sm;
  while ((sm = styleRe.exec(htmlNoScript)) !== null) {
    checkCssBlock(sm[1], 'style', path.dirname(abs), false);
  }

  // 2. Inspect HTML elements for IDs, attributes, inline styles, <img> rules, fake QR
  const idCounts = new Map();
  const tagRe = /<([a-zA-Z][\w:-]*)(\s[^>]*?)?\/?>/g;
  let tm;
  const htmlNoStyleOrScript = htmlNoScript.replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '');
  while ((tm = tagRe.exec(htmlNoStyleOrScript)) !== null) {
    const tag = tm[1].toLowerCase();
    const attrs = parseTagAttrs(tm[2] || '');

    if (attrs.id) {
      idCounts.set(attrs.id, (idCounts.get(attrs.id) || 0) + 1);
    }

    for (const attr of ['src', 'href', 'xlink:href', 'poster', 'data']) {
      if (attrs[attr]) {
        if (allowNavigation && tag === 'a' && attr === 'href') continue;
        checkAssetUrl(attrs[attr], `${tag}@${attr}`);
      }
    }
    if (attrs.srcset) {
      for (const item of attrs.srcset.split(',')) {
        checkAssetUrl(item.trim().split(/\s+/)[0], `${tag}@srcset`);
      }
    }
    if (attrs.style) {
      checkCssBlock(attrs.style, `${tag}@style`, path.dirname(abs), true);
    }
    if (tag === 'link' && /\bstylesheet\b/i.test(attrs.rel || '') && attrs.href && !/^(?:[a-z]+:|\/\/|#)/i.test(attrs.href)) {
      const target = attrs.href.startsWith('@omada-ds/')
        ? path.resolve(ROOT, attrs.href.slice('@omada-ds/'.length))
        : path.resolve(path.dirname(abs), attrs.href);
      checkLocalCssFile(target);
    }
    if (tag === 'img') {
      if (!Object.prototype.hasOwnProperty.call(attrs, 'alt')) {
        errors.push('image missing alt attribute');
      }
      if (attrs.src && /(?:^|\/)omada-(?:logo|mark)\.svg$/i.test(attrs.src)) {
        errors.push(`black-logo trap: <img src="${attrs.src}"> does not inherit currentColor; use <span class="brand-logo"> or *-brand.svg`);
      }
    }
  }

  for (const [id, count] of idCounts.entries()) {
    if (count > 1) errors.push(`duplicate ID: ${id}`);
  }

  // Fake QR placeholder guard
  if (/<div\b[^>]*class=["'][^"']*\bqr\b[^"']*["'][^>]*>\s*QR\s*<\/div>/i.test(htmlNoStyleOrScript)) {
    errors.push('fake QR placeholder (<div class="qr">QR</div>); generate a real inline SVG QR with scripts/generate-qr.mjs');
  }

  // 3. Content SVG accessibility + gradient check (outside Stage)
  const svgRe = /<svg\b([^>]*)>([\s\S]*?)<\/svg>/gi;
  let svgIdx = 0;
  let svgm;
  while ((svgm = svgRe.exec(htmlNoStyleOrScript)) !== null) {
    svgIdx += 1;
    const attrs = parseTagAttrs(svgm[1] || '');
    const inner = svgm[2] || '';
    if (!isStage && /<(?:linearGradient|radialGradient)\b/i.test(inner)) {
      errors.push(`svg ${svgIdx}: SVG gradient found`);
    }
    if (attrs['aria-hidden'] === 'true') continue;
    if (attrs.role !== 'img') {
      errors.push(`svg ${svgIdx}: missing role="img"`);
    }
    const hasTitle = /<title\b[^>]*>[\s\S]*?<\/title>/i.test(inner);
    const hasDesc = /<desc\b[^>]*>[\s\S]*?<\/desc>/i.test(inner);
    if (!hasTitle || !hasDesc) {
      errors.push(`svg ${svgIdx}: missing <title> and/or <desc>`);
    }
    const localIds = new Set();
    const idRe = /\bid\s*=\s*["']([^"']+)["']/gi;
    let im;
    while ((im = idRe.exec(inner)) !== null) localIds.add(im[1]);
    const refs = (attrs['aria-labelledby'] || '').trim().split(/\s+/).filter(Boolean);
    if (refs.length < 2 || refs.some((r) => !localIds.has(r))) {
      errors.push(`svg ${svgIdx}: broken or cross-SVG aria-labelledby`);
    }
  }

  return {
    file: abs,
    isStage,
    ok: errors.length === 0,
    errors: [...new Set(errors)],
    warnings: [...new Set(warnings)],
  };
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

async function runRenderChecksDetailed(targets, { quiet = false } = {}) {
  const axeSource = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
  const serverInfo = await startStaticServer(ROOT);
  const browser = await chromium.launch({
    executablePath: findChromeExecutable(),
    headless: true,
    args: ['--no-sandbox', '--disable-gpu'],
  });

  let allOk = true;
  const results = [];
  try {
    for (const target of targets) {
      const abs = path.resolve(target.file);
      const rawHtml = fs.readFileSync(abs, 'utf8');
      const isStandalone = !/<link\b[^>]+href=["'](?!data:|#)/i.test(rawHtml);
      const url = isStandalone
        ? pathToFileURL(abs).href
        : `http://127.0.0.1:${serverInfo.port}/${path.relative(ROOT, abs).split(path.sep).join('/')}`;

      const pageErrors = [];
      const externalReqs = [];
      const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

      await page.route('**/*', (route) => {
        const reqUrl = route.request().url();
        if (/^https?:\/\//i.test(reqUrl) && !reqUrl.startsWith(`http://127.0.0.1:${serverInfo.port}/`)) {
          externalReqs.push(reqUrl);
          route.abort();
          return;
        }
        route.continue();
      });

      page.on('pageerror', (err) => pageErrors.push(`pageerror: ${err.message}`));
      page.on('console', (msg) => {
        if (msg.type() === 'error') pageErrors.push(`console.error: ${msg.text()}`);
      });

      try {
        await page.goto(url, { waitUntil: 'networkidle', timeout: 20000 });
        await page.waitForTimeout(350);

        // If flow host is present, verify X6 handshake reaches ready
        const hasFlowHost = (await page.locator('.flow-host[data-flow-auto]').count()) > 0;
        if (hasFlowHost) {
          try {
            await page.waitForFunction(
              () => {
                const hosts = Array.from(document.querySelectorAll('.flow-host[data-flow-auto]'));
                return hosts.every((h) => h.dataset.flowStatus === 'ready' || h.closest('[hidden], .omd-overlay:not(.is-open)'));
              },
              { timeout: 10000 },
            );
          } catch {
            const statuses = await page.evaluate(() =>
              Array.from(document.querySelectorAll('.flow-host[data-flow-auto]')).map((h) => ({
                id: h.id,
                status: h.dataset.flowStatus,
              })),
            );
            pageErrors.push(`X6 flow host handshake did not reach ready: ${JSON.stringify(statuses)}`);
          }
        }

        // If radar or timeline hosts are present, verify they mounted cleanly
        const widgetErrors = await page.evaluate(() => {
          const errs = [];
          document.querySelectorAll('.radar-host[data-radar-auto]').forEach((h) => {
            if (h.dataset.radarStatus !== 'ready') errs.push(`radar-host #${h.id || '?'} status=${h.dataset.radarStatus}`);
          });
          document.querySelectorAll('.timeline-host[data-timeline-auto]').forEach((h) => {
            if (h.dataset.timelineStatus !== 'ready') errs.push(`timeline-host #${h.id || '?'} status=${h.dataset.timelineStatus}`);
          });
          return errs;
        });
        if (widgetErrors.length) pageErrors.push(...widgetErrors);

        const format = await page.evaluate(() => document.documentElement.dataset.format || 'web');

        // Broken image check
        const brokenImgs = await page.evaluate(() =>
          Array.from(document.querySelectorAll('img'))
            .filter((img) => !img.complete || img.naturalWidth === 0)
            .map((img) => img.getAttribute('alt') || img.src.slice(0, 60)),
        );
        if (brokenImgs.length) pageErrors.push(`broken images: ${brokenImgs.join(', ')}`);

        // Format-specific viewport & overflow checks
        if (format === 'deck') {
          await page.setViewportSize({ width: 1920, height: 1080 });
          await page.waitForTimeout(150);
          const slideOverflows = await page.evaluate(() => {
            const bad = [];
            document.querySelectorAll('section.pg').forEach((pg, i) => {
              const st = getComputedStyle(pg);
              if (st.display === 'none') return;
              if (pg.scrollHeight > pg.clientHeight + 4 || pg.scrollWidth > pg.clientWidth + 4) {
                bad.push(`slide ${i + 1} (${pg.scrollWidth}x${pg.scrollHeight} > ${pg.clientWidth}x${pg.clientHeight})`);
              }
            });
            return bad;
          });
          if (slideOverflows.length) pageErrors.push(`deck slide overflow: ${slideOverflows.join('; ')}`);
        } else if (format === 'print') {
          await page.setViewportSize({ width: 860, height: 1200 });
          await page.waitForTimeout(100);
          const sheetOverflow = await page.evaluate(() => {
            const bad = [];
            document.querySelectorAll('.sheet').forEach((sh, i) => {
              if (sh.scrollWidth > sh.clientWidth + 4) {
                bad.push(`sheet ${i + 1} horizontal overflow (${sh.scrollWidth} > ${sh.clientWidth})`);
              }
            });
            return bad;
          });
          if (sheetOverflow.length) pageErrors.push(`print overflow: ${sheetOverflow.join('; ')}`);
        } else {
          // Desktop overflow
          const deskOver = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 4);
          if (deskOver) pageErrors.push('desktop @1440px horizontal overflow');
          // Mobile 390px overflow
          await page.setViewportSize({ width: 390, height: 844 });
          await page.waitForTimeout(150);
          const mobOver = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 4);
          if (mobOver) pageErrors.push('mobile @390px horizontal overflow');
          await page.setViewportSize({ width: 1440, height: 900 });
        }

        // Axe WCAG 2.1 A/AA (+ strict color-contrast on editorial outputs)
        await page.addScriptTag({ content: axeSource });
        const axeResults = await page.evaluate(async (isStage) => {
          const exclude = isStage ? [['.ss-count[aria-label]:not([role])']] : [['.flow-host iframe']];
          const context = { include: [['html']], exclude };
          return window.axe.run(context, {
            runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] },
            rules: {
              'color-contrast': { enabled: !isStage },
              // Stageshow decorative animations are standalone micro-stages without full page landmarks
              region: { enabled: false },
            },
          });
        }, target.isStage);

        for (const v of axeResults.violations || []) {
          const sampleTarget = v.nodes?.[0]?.target?.join(' ') || 'document';
          const summary = v.nodes?.[0]?.failureSummary?.split('\n')[0] || '';
          pageErrors.push(`axe [${v.id}] (${v.impact}): ${v.help} at "${sampleTarget}" ${summary}`.trim());
        }

        if (externalReqs.length) {
          pageErrors.push(`external network requests blocked: ${externalReqs.join(', ')}`);
        }

        const relLabel = path.relative(process.cwd(), abs);
        const ok = pageErrors.length === 0;
        results.push({ file: abs, ok, format, isStage: target.isStage, errors: pageErrors });
        if (!ok) {
          allOk = false;
          if (!quiet) {
            for (const e of pageErrors) console.error(`ERROR [${relLabel}] (--render) ${e}`);
          }
        } else if (!quiet) {
          console.log(
            `PASS [${relLabel}] (--render ${format}${target.isStage ? '/stage' : ' + axe contrast'}): 0 external reqs, 0 errors, 0 overflows, 0 axe violations.`,
          );
        }
      } finally {
        await page.close();
      }
    }
  } finally {
    await browser.close();
    await new Promise((r) => serverInfo.server.close(r));
  }
  return { allOk, results };
}

async function runRenderChecks(targets) {
  const { allOk } = await runRenderChecksDetailed(targets, { quiet: false });
  return allOk;
}

export async function verifyArtifact(filePath, { render = false, allowNavigation = false } = {}) {
  const staticRes = verifyStatic(filePath, { allowNavigation });
  if (!staticRes.ok || !render) {
    return {
      ok: staticRes.ok,
      stage: 'static',
      isStage: staticRes.isStage,
      errors: staticRes.errors,
      warnings: staticRes.warnings,
    };
  }
  const { results } = await runRenderChecksDetailed([staticRes], { quiet: true });
  const r = results[0] || { ok: false, format: 'web', isStage: staticRes.isStage, errors: ['render check produced no result'] };
  return {
    ok: r.ok,
    stage: 'render',
    format: r.format,
    isStage: r.isStage,
    errors: r.errors,
    warnings: staticRes.warnings,
  };
}

async function runCli() {
  const args = process.argv.slice(2);
  const render = args.includes('--render');
  const allowNavigation = args.includes('--allow-navigation');
  const files = args.filter((a) => !a.startsWith('--'));

  if (!files.length) {
    console.error('Usage: node scripts/verify-artifact.mjs [--render] [--allow-navigation] <file1.html> [...]');
    process.exit(1);
  }

  let allPassed = true;
  const staticPassed = [];

  for (const f of files) {
    const res = verifyStatic(f, { allowNavigation });
    const label = path.relative(process.cwd(), res.file);
    if (!res.ok) {
      allPassed = false;
      for (const e of res.errors) console.error(`ERROR [${label}] (static) ${e}`);
    } else {
      staticPassed.push(res);
      if (!render) {
        console.log(`PASS [${label}] (static): 0 errors${res.warnings.length ? `, ${res.warnings.length} warning(s)` : ''}.`);
      }
    }
  }

  if (render && staticPassed.length > 0) {
    const renderOk = await runRenderChecks(staticPassed);
    if (!renderOk) allPassed = false;
  }

  if (!allPassed) process.exit(1);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  runCli().catch((err) => {
    console.error('ERROR:', err.message);
    process.exit(1);
  });
}
