#!/usr/bin/env node
/**
 * Omada Design System — Full-Power Remote MCP Server (Streamable HTTP + OAuth 2.1 + Bearer API Key).
 *
 * Usage:
 *   node mcp/server.mjs [--port 7228] [--bind 127.0.0.1] [--public-url https://omada-ds.chenge.ink]
 */
import { execFile } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

import { ROOT } from '../scripts/build-artifact.mjs';
import { findChromeExecutable } from '../scripts/export-pdf.mjs';
import { DEFAULT_STATE_DIR, createAuthStore } from './oauth.mjs';
import { TOOLS, callTool, pruneOldArtifacts } from './tools.mjs';

const execFileAsync = promisify(execFile);
const PKG = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));

const MAX_BODY_BYTES = 15 * 1024 * 1024;
const ARTIFACT_RE = /^([a-z0-9][a-z0-9._-]{3,120}\.(html|pptx|pdf|svg))$/;

const ARTIFACT_MIME = {
  '.html': 'text/html; charset=utf-8',
  '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  '.pdf': 'application/pdf',
  '.svg': 'image/svg+xml; charset=utf-8',
};

function setCorsHeaders(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'Authorization, Content-Type, Accept, Mcp-Session-Id, MCP-Protocol-Version',
  );
  res.setHeader('Access-Control-Expose-Headers', 'WWW-Authenticate, Mcp-Session-Id');
}

function sendJson(res, status, data, extraHeaders = {}) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    ...extraHeaders,
  });
  res.end(body);
}

function sendHtml(res, status, html, extraHeaders = {}) {
  res.writeHead(status, {
    'Content-Type': 'text/html; charset=utf-8',
    'Content-Length': Buffer.byteLength(html),
    ...extraHeaders,
  });
  res.end(html);
}

function readBody(req, limitBytes = MAX_BODY_BYTES) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > limitBytes) {
        req.destroy();
        reject(new Error('Request body exceeds size limit'));
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function parseBasicAuth(header) {
  if (!header || !/^Basic\s+/i.test(header)) return null;
  try {
    const decoded = Buffer.from(header.replace(/^Basic\s+/i, '').trim(), 'base64').toString('utf8');
    const idx = decoded.indexOf(':');
    if (idx < 0) return null;
    return {
      clientId: decodeURIComponent(decoded.slice(0, idx)),
      clientSecret: decodeURIComponent(decoded.slice(idx + 1)),
    };
  } catch {
    return null;
  }
}

function parseFormOrJson(raw, contentType = '') {
  if (/application\/json/i.test(contentType)) {
    return raw.trim() ? JSON.parse(raw) : {};
  }
  const params = new URLSearchParams(raw);
  const out = {};
  for (const [k, v] of params.entries()) out[k] = v;
  return out;
}

function jsonRpcError(id, code, message, data) {
  const err = { code, message };
  if (data !== undefined) err.data = data;
  return { jsonrpc: '2.0', id: id ?? null, error: err };
}

export function createMcpServer({
  port = Number(process.env.OMADA_DS_PORT || 7228),
  bind = process.env.OMADA_DS_BIND || '127.0.0.1',
  publicUrl = (process.env.OMADA_DS_PUBLIC_URL || '').replace(/\/+$/, ''),
  stateDir = DEFAULT_STATE_DIR,
} = {}) {
  const auth = createAuthStore(stateDir);
  const artifactsDir = path.join(auth.stateDir, 'artifacts');
  fs.mkdirSync(artifactsDir, { recursive: true });
  const startedAt = Date.now();
  const sessions = new Set();

  let boundPort = port;
  const getPublicUrl = () => publicUrl || `http://${bind}:${boundPort}`;

  const sweepTimer = setInterval(() => pruneOldArtifacts(artifactsDir), 6 * 3600 * 1000);
  sweepTimer.unref();

  async function handleRpcMessage(msg) {
    if (!msg || typeof msg !== 'object' || msg.jsonrpc !== '2.0' || typeof msg.method !== 'string') {
      return jsonRpcError(msg?.id ?? null, -32600, 'Invalid JSON-RPC 2.0 request');
    }

    const hasId = Object.prototype.hasOwnProperty.call(msg, 'id') && msg.id !== undefined && msg.id !== null;
    const { id, method, params = {} } = msg;

    // Notifications require no response body
    if (!hasId || method.startsWith('notifications/')) {
      return null;
    }

    if (method === 'initialize') {
      const requestedVersion = typeof params.protocolVersion === 'string' ? params.protocolVersion : '2025-03-26';
      return {
        jsonrpc: '2.0',
        id,
        result: {
          protocolVersion: requestedVersion,
          capabilities: {
            tools: { listChanged: false },
            resources: { subscribe: false, listChanged: false },
          },
          serverInfo: {
            name: 'omada-design-system',
            version: PKG.version,
          },
          instructions:
            'TP-Link Omada Design System Remote MCP (unified v4.2.1). Live capabilities: spec/template lookup (omada_get_spec, including topic="migration" for v3.4.0 Notion Skill upgrade mapping), static bridged hardware/icon SVGs (omada_query_assets — static graphics ONLY, not React UI Kit), offline SVG QR (omada_generate_qr), standalone HTML + WCAG 2.1 AA Chrome verification + editable 16:9 .pptx / borderless A4 .pdf (omada_build_artifact), AntV X6 interactive flows (omada_build_flow), multi-level radars (omada_build_radar), Smart Axis-Break timelines (omada_build_timeline), and 4 prebuilt Omada gold Stageshow previews (omada_get_stage). IMPORTANT BOUNDARIES: Interactive Controller v6.3 PRD React prototypes belong to the separate LIVE omada-ui-kit Remote MCP (https://omada-uikit.chenge.ink/mcp) and rendered MP4 promo videos belong to omada-reel (planned at https://omada-reel.chenge.ink/mcp, not yet connected) — neither is executed inside this server.',
        },
      };
    }

    if (method === 'ping') {
      return { jsonrpc: '2.0', id, result: {} };
    }

    if (method === 'tools/list') {
      return { jsonrpc: '2.0', id, result: { tools: TOOLS } };
    }

    if (method === 'tools/call') {
      const toolName = String(params.name || '');
      const toolArgs = params.arguments && typeof params.arguments === 'object' ? params.arguments : {};
      const result = await callTool(toolName, toolArgs, {
        publicUrl: getPublicUrl(),
        artifactsDir,
        rootDir: ROOT,
      });
      return { jsonrpc: '2.0', id, result };
    }

    if (method === 'resources/list') {
      return {
        jsonrpc: '2.0',
        id,
        result: {
          resources: [
            {
              uri: 'omada://manifest',
              name: 'Omada Design System Manifest',
              mimeType: 'application/json',
              description: 'Full 6-skill catalog, switches, and CLI bridges.',
            },
            {
              uri: 'omada://rules',
              name: 'Omada Core Design Rules',
              mimeType: 'text/markdown',
              description: 'Core visual, typography, WCAG AA contrast, and anti-gradient rules.',
            },
            {
              uri: 'omada://migration',
              name: 'Legacy Notion v3.4.0 Migration & Capability Boundaries',
              mimeType: 'text/markdown',
              description: 'v3.4.0 -> v4.2.1 migration matrix, MCP boundaries vs omada-ui-kit/omada-reel, and future integration plans.',
            },
          ],
        },
      };
    }

    if (method === 'resources/read') {
      const uri = String(params.uri || '');
      if (uri === 'omada://manifest') {
        return {
          jsonrpc: '2.0',
          id,
          result: {
            contents: [{ uri, mimeType: 'application/json', text: fs.readFileSync(path.join(ROOT, 'manifest.json'), 'utf8') }],
          },
        };
      }
      if (uri === 'omada://rules') {
        return {
          jsonrpc: '2.0',
          id,
          result: {
            contents: [{ uri, mimeType: 'text/markdown', text: fs.readFileSync(path.join(ROOT, 'core/rules.md'), 'utf8') }],
          },
        };
      }
      if (uri === 'omada://migration') {
        return {
          jsonrpc: '2.0',
          id,
          result: {
            contents: [
              {
                uri,
                mimeType: 'text/markdown',
                text: fs.readFileSync(path.join(ROOT, 'docs/MIGRATION-FROM-NOTION-V3.4.md'), 'utf8'),
              },
            ],
          },
        };
      }
      return jsonRpcError(id, -32002, `Resource not found: ${uri}`);
    }

    if (method === 'prompts/list') {
      return { jsonrpc: '2.0', id, result: { prompts: [] } };
    }

    return jsonRpcError(id, -32601, `Method not found: ${method}`);
  }

  const server = http.createServer(async (req, res) => {
    setCorsHeaders(res);
    const reqUrl = new URL(req.url || '/', `http://${req.headers.host || '127.0.0.1'}`);
    const pathname = reqUrl.pathname;
    const method = req.method || 'GET';

    if (method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }

    try {
      const pub = getPublicUrl();

      // 1. Health & Service Info
      if ((pathname === '/' || pathname === '/health') && method === 'GET') {
        let chromeAvailable = false;
        try {
          chromeAvailable = Boolean(findChromeExecutable());
        } catch {}
        sendJson(res, 200, {
          ok: true,
          service: 'omada-design-system-mcp',
          version: PKG.version,
          mcpEndpoint: `${pub}/mcp`,
          oauthMetadata: `${pub}/.well-known/oauth-authorization-server`,
          protectedResourceMetadata: `${pub}/.well-known/oauth-protected-resource`,
          chromeAvailable,
          toolsCount: TOOLS.length,
          uptimeSec: Math.round((Date.now() - startedAt) / 1000),
        });
        return;
      }

      // 2. OAuth 2.1 Discovery (RFC 9728 + RFC 8414)
      if (
        (pathname === '/.well-known/oauth-protected-resource' ||
          pathname === '/.well-known/oauth-protected-resource/mcp') &&
        method === 'GET'
      ) {
        sendJson(res, 200, {
          resource: `${pub}/mcp`,
          authorization_servers: [pub],
          bearer_methods_supported: ['header'],
          scopes_supported: ['read', 'build'],
        });
        return;
      }

      if (
        (pathname === '/.well-known/oauth-authorization-server' ||
          pathname === '/.well-known/openid-configuration') &&
        method === 'GET'
      ) {
        sendJson(res, 200, {
          issuer: pub,
          authorization_endpoint: `${pub}/authorize`,
          token_endpoint: `${pub}/token`,
          registration_endpoint: `${pub}/register`,
          response_types_supported: ['code'],
          grant_types_supported: ['authorization_code', 'client_credentials', 'refresh_token'],
          token_endpoint_auth_methods_supported: ['client_secret_post', 'client_secret_basic', 'none'],
          code_challenge_methods_supported: ['S256'],
          scopes_supported: ['read', 'build'],
        });
        return;
      }

      // 3. RFC 7591 Dynamic Client Registration (Notion & Claude.ai Web Connectors)
      if (pathname === '/register' && method === 'POST') {
        const raw = await readBody(req, 64 * 1024);
        const body = raw.trim() ? JSON.parse(raw) : {};
        try {
          const registered = auth.registerClient({
            client_name: body.client_name,
            redirect_uris: body.redirect_uris,
            grant_types: body.grant_types,
            response_types: body.response_types,
            token_endpoint_auth_method: body.token_endpoint_auth_method,
            scope: body.scope,
          });
          sendJson(res, 201, registered, { 'Cache-Control': 'no-store' });
        } catch (err) {
          sendJson(res, 400, {
            error: err.oauthError || 'invalid_client_metadata',
            error_description: err.message,
          });
        }
        return;
      }

      // 4. OAuth 2.1 Authorization Code + PKCE Consent Endpoint
      if (pathname === '/authorize' && method === 'GET') {
        const clientId = reqUrl.searchParams.get('client_id') || '';
        const redirectUri = reqUrl.searchParams.get('redirect_uri') || '';
        const responseType = reqUrl.searchParams.get('response_type') || '';
        const stateParam = reqUrl.searchParams.get('state') || '';
        const codeChallenge = reqUrl.searchParams.get('code_challenge') || '';
        const codeChallengeMethod = reqUrl.searchParams.get('code_challenge_method') || 'S256';
        const scope = reqUrl.searchParams.get('scope') || 'read build';

        const client = auth.getClient(clientId);
        if (!client || !client.redirect_uris.includes(redirectUri)) {
          sendJson(res, 400, { error: 'invalid_request', error_description: 'Unknown client_id or unregistered redirect_uri' });
          return;
        }
        if (responseType !== 'code' || !codeChallenge || codeChallengeMethod !== 'S256') {
          sendJson(res, 400, { error: 'invalid_request', error_description: 'Requires response_type=code and PKCE S256' });
          return;
        }
        const csrfToken = auth.issueCsrfToken();
        sendHtml(
          res,
          200,
          auth.renderAuthorizeHtml({ client, redirectUri, stateParam, codeChallenge, codeChallengeMethod, scope, csrfToken }),
          { 'Cache-Control': 'no-store' },
        );
        return;
      }

      if (pathname === '/authorize' && method === 'POST') {
        const raw = await readBody(req, 64 * 1024);
        const body = parseFormOrJson(raw, req.headers['content-type']);
        const client = auth.getClient(body.client_id);
        const redirectUri = String(body.redirect_uri || '');
        if (!client || !client.redirect_uris.includes(redirectUri)) {
          sendJson(res, 400, { error: 'invalid_request', error_description: 'Unknown client_id or unregistered redirect_uri' });
          return;
        }
        if (!auth.consumeCsrfToken(body.csrf_token)) {
          const csrfToken = auth.issueCsrfToken();
          sendHtml(
            res,
            400,
            auth.renderAuthorizeHtml({
              client,
              redirectUri,
              stateParam: body.state,
              codeChallenge: body.code_challenge,
              codeChallengeMethod: body.code_challenge_method,
              scope: body.scope,
              csrfToken,
              errorMessage: 'Session expired. Please re-enter your Owner API Key.',
            }),
            { 'Cache-Control': 'no-store' },
          );
          return;
        }
        if (!auth.verifyOwnerKey(body.owner_key)) {
          const csrfToken = auth.issueCsrfToken();
          sendHtml(
            res,
            403,
            auth.renderAuthorizeHtml({
              client,
              redirectUri,
              stateParam: body.state,
              codeChallenge: body.code_challenge,
              codeChallengeMethod: body.code_challenge_method,
              scope: body.scope,
              csrfToken,
              errorMessage: 'Invalid Owner API Key.',
            }),
            { 'Cache-Control': 'no-store' },
          );
          return;
        }
        const code = auth.createAuthorizationCode({
          clientId: client.client_id,
          redirectUri,
          codeChallenge: body.code_challenge,
          codeChallengeMethod: body.code_challenge_method || 'S256',
          scope: body.scope || 'read build',
        });
        const dest = new URL(redirectUri);
        dest.searchParams.set('code', code);
        if (body.state) dest.searchParams.set('state', body.state);
        res.writeHead(302, { Location: dest.toString(), 'Cache-Control': 'no-store' });
        res.end();
        return;
      }

      // 5. OAuth 2.1 Token Endpoint
      if (pathname === '/token' && method === 'POST') {
        const raw = await readBody(req, 64 * 1024);
        const body = parseFormOrJson(raw, req.headers['content-type']);
        const basic = parseBasicAuth(req.headers.authorization);
        try {
          const tokenResp = auth.exchangeToken(body, basic);
          sendJson(res, 200, tokenResp, { 'Cache-Control': 'no-store', Pragma: 'no-cache' });
        } catch (err) {
          sendJson(
            res,
            err.status || 400,
            { error: err.oauthError || 'invalid_request', error_description: err.message },
            { 'Cache-Control': 'no-store' },
          );
        }
        return;
      }

      // 6. Hosted Artifacts (/artifacts/<capability-filename>)
      if (pathname.startsWith('/artifacts/') && (method === 'GET' || method === 'HEAD')) {
        const filename = pathname.slice('/artifacts/'.length);
        const m = filename.match(ARTIFACT_RE);
        if (!m) {
          sendJson(res, 404, { error: 'Artifact not found' });
          return;
        }
        const abs = path.join(artifactsDir, m[1]);
        if (!fs.existsSync(abs) || !fs.statSync(abs).isFile()) {
          sendJson(res, 404, { error: 'Artifact not found' });
          return;
        }
        const ext = path.extname(abs).toLowerCase();
        const stat = fs.statSync(abs);
        const headers = {
          'Content-Type': ARTIFACT_MIME[ext] || 'application/octet-stream',
          'Content-Length': stat.size,
          'Cache-Control': 'public, max-age=86400, immutable',
          'X-Content-Type-Options': 'nosniff',
        };
        if (ext === '.html') {
          headers['Content-Security-Policy'] =
            "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; media-src data:; frame-src 'self' data: blob:; connect-src 'none'";
        } else if (ext === '.pptx') {
          headers['Content-Disposition'] = `attachment; filename="${m[1]}"`;
        }
        res.writeHead(200, headers);
        if (method === 'HEAD') {
          res.end();
        } else {
          fs.createReadStream(abs).pipe(res);
        }
        return;
      }

      // 7. Admin remote git-pull update (Owner Key only)
      if (pathname === '/admin/update' && method === 'POST') {
        const authRes = auth.verifyAccessToken(req.headers.authorization);
        if (!authRes.ok || authRes.kind !== 'owner') {
          sendJson(res, 403, { error: 'Owner API Key required' });
          return;
        }
        const { stdout: pullOut } = await execFileAsync('git', ['pull', '--ff-only'], { cwd: ROOT });
        const { stdout: sha } = await execFileAsync('git', ['rev-parse', '--short', 'HEAD'], { cwd: ROOT });
        sendJson(res, 200, { ok: true, commit: sha.trim(), output: pullOut.trim() });
        return;
      }

      // 8. MCP Streamable HTTP Endpoint (/mcp)
      if (pathname === '/mcp') {
        const authRes = auth.verifyAccessToken(req.headers.authorization);
        if (!authRes.ok) {
          sendJson(
            res,
            401,
            { error: 'unauthorized', error_description: 'Valid Bearer token or OAuth 2.1 access token required' },
            {
              'WWW-Authenticate': `Bearer realm="omada-design-system", resource_metadata="${pub}/.well-known/oauth-protected-resource"`,
            },
          );
          return;
        }

        if (method === 'DELETE') {
          const sid = req.headers['mcp-session-id'];
          if (sid) sessions.delete(String(sid));
          res.writeHead(200);
          res.end();
          return;
        }

        if (method === 'GET') {
          const accept = String(req.headers.accept || '');
          if (accept.includes('text/event-stream')) {
            res.writeHead(200, {
              'Content-Type': 'text/event-stream; charset=utf-8',
              'Cache-Control': 'no-cache',
              Connection: 'keep-alive',
            });
            res.write(': connected\n\n');
            const ka = setInterval(() => res.write(': ping\n\n'), 25000);
            ka.unref();
            req.on('close', () => clearInterval(ka));
            return;
          }
          sendJson(res, 405, { error: 'Use POST /mcp for JSON-RPC requests or GET /mcp with Accept: text/event-stream' });
          return;
        }

        if (method === 'POST') {
          const raw = await readBody(req);
          let parsed;
          try {
            parsed = JSON.parse(raw);
          } catch (err) {
            sendJson(res, 400, jsonRpcError(null, -32700, `Parse error: ${err.message}`));
            return;
          }

          let sessionId = req.headers['mcp-session-id'] ? String(req.headers['mcp-session-id']) : null;
          const isInit =
            (!Array.isArray(parsed) && parsed?.method === 'initialize') ||
            (Array.isArray(parsed) && parsed.some((m) => m?.method === 'initialize'));
          if (isInit && !sessionId) {
            sessionId = `omada_sess_${crypto.randomBytes(12).toString('hex')}`;
            sessions.add(sessionId);
          }

          const extraHeaders = sessionId ? { 'Mcp-Session-Id': sessionId } : {};

          if (Array.isArray(parsed)) {
            const replies = [];
            for (const item of parsed) {
              const r = await handleRpcMessage(item);
              if (r !== null) replies.push(r);
            }
            if (replies.length === 0) {
              res.writeHead(202, extraHeaders);
              res.end();
              return;
            }
            sendJson(res, 200, replies, extraHeaders);
            return;
          }

          const reply = await handleRpcMessage(parsed);
          if (reply === null) {
            res.writeHead(202, extraHeaders);
            res.end();
            return;
          }
          sendJson(res, 200, reply, extraHeaders);
          return;
        }
      }

      sendJson(res, 404, { error: 'Not found' });
    } catch (err) {
      sendJson(res, 500, { error: 'internal_error', error_description: err?.message || String(err) });
    }
  });

  return {
    server,
    auth,
    artifactsDir,
    getPublicUrl,
    start() {
      return new Promise((resolve) => {
        server.listen(port, bind, () => {
          boundPort = server.address().port;
          resolve({ port: boundPort, bind, publicUrl: getPublicUrl() });
        });
      });
    },
    close() {
      clearInterval(sweepTimer);
      return new Promise((resolve) => server.close(resolve));
    },
  };
}

async function runCli() {
  const args = process.argv.slice(2);
  let port = Number(process.env.OMADA_DS_PORT || 7228);
  let bind = process.env.OMADA_DS_BIND || '127.0.0.1';
  let publicUrl = process.env.OMADA_DS_PUBLIC_URL || '';
  let stateDir = DEFAULT_STATE_DIR;

  for (let i = 0; i < args.length; i += 1) {
    const a = args[i];
    if (a === '--port') port = Number(args[++i]);
    else if (a === '--bind') bind = args[++i];
    else if (a === '--public-url') publicUrl = args[++i];
    else if (a === '--state-dir') stateDir = args[++i];
  }

  const app = createMcpServer({ port, bind, publicUrl, stateDir });
  const info = await app.start();
  console.log(
    `[omada-ds-mcp] v${PKG.version} listening on http://${info.bind}:${info.port} (public: ${info.publicUrl}, state: ${app.auth.stateDir})`,
  );
  if (app.auth.createdOwnerKey) {
    console.log(`[omada-ds-mcp] Initialized new Owner API Key at ${app.auth.ownerKeyFile} (0600)`);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  runCli().catch((err) => {
    console.error('[omada-ds-mcp] FATAL:', err.message);
    process.exit(1);
  });
}
