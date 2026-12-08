/**
 * Zero-dependency OAuth 2.1 + Static Owner API Key Store for Omada Design System MCP.
 * Supports:
 * - Static Owner Bearer API Key (`omada_ak_...`)
 * - RFC 7591 Dynamic Client Registration (`POST /register`)
 * - OAuth 2.1 Authorization Code + PKCE S256 (`GET/POST /authorize` gated by Owner Key)
 * - OAuth 2.1 Token Endpoint (`POST /token`: `authorization_code`, `client_credentials`, `refresh_token`)
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export const DEFAULT_STATE_DIR =
  process.env.OMADA_DS_MCP_STATE_DIR || path.join(os.homedir(), '.omada-design-system-mcp');

function sha256Hex(value) {
  return crypto.createHash('sha256').update(String(value), 'utf8').digest('hex');
}

function timingSafeHexEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  return crypto.timingSafeEqual(Buffer.from(a, 'utf8'), Buffer.from(b, 'utf8'));
}

function randHex(bytes) {
  return crypto.randomBytes(bytes).toString('hex');
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function isValidRedirectUri(uri) {
  if (typeof uri !== 'string' || uri.length > 2048) return false;
  try {
    const parsed = new URL(uri);
    if (parsed.protocol === 'https:') return true;
    if (parsed.protocol === 'http:' && (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')) {
      return true;
    }
    // Custom native app schemes (cursor://, claude://, notion://, vscode://, etc.)
    if (/^[a-z][a-z0-9+.-]*:$/.test(parsed.protocol) && !['javascript:', 'data:', 'vbscript:', 'file:'].includes(parsed.protocol)) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export function createAuthStore(stateDir = DEFAULT_STATE_DIR) {
  const dir = path.resolve(stateDir);
  const authPath = path.join(dir, 'auth.json');
  const ownerKeyFile = path.join(dir, 'owner-key.txt');

  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  try {
    fs.chmodSync(dir, 0o700);
  } catch {}

  const csrfNonces = new Map();

  function loadState() {
    if (!fs.existsSync(authPath)) {
      const envKey = (process.env.OMADA_DS_API_KEY || '').trim();
      const generated = envKey || `omada_ak_${randHex(24)}`;
      const initial = {
        schemaVersion: 1,
        createdAt: new Date().toISOString(),
        ownerKeyHash: sha256Hex(generated),
        clients: {},
        codes: {},
        accessTokens: {},
        refreshTokens: {},
      };
      saveState(initial);
      if (!envKey) {
        fs.writeFileSync(ownerKeyFile, `${generated}\n`, { mode: 0o600 });
      }
      return { state: initial, createdOwnerKey: envKey ? null : generated };
    }
    const raw = JSON.parse(fs.readFileSync(authPath, 'utf8'));
    raw.clients ||= {};
    raw.codes ||= {};
    raw.accessTokens ||= {};
    raw.refreshTokens ||= {};
    return { state: raw, createdOwnerKey: null };
  }

  function saveState(state) {
    const tmp = `${authPath}.tmp.${process.pid}.${randHex(4)}`;
    fs.writeFileSync(tmp, `${JSON.stringify(state, null, 2)}\n`, { mode: 0o600 });
    fs.renameSync(tmp, authPath);
    try {
      fs.chmodSync(authPath, 0o600);
    } catch {}
  }

  function pruneExpired(state) {
    const now = Date.now();
    let changed = false;
    for (const [k, v] of Object.entries(state.codes)) {
      if (!v || v.expiresAt <= now) {
        delete state.codes[k];
        changed = true;
      }
    }
    for (const [k, v] of Object.entries(state.accessTokens)) {
      if (!v || v.expiresAt <= now) {
        delete state.accessTokens[k];
        changed = true;
      }
    }
    for (const [k, v] of Object.entries(state.refreshTokens)) {
      if (!v || v.expiresAt <= now) {
        delete state.refreshTokens[k];
        changed = true;
      }
    }
    return changed;
  }

  // Ensure initialized on boot
  const boot = loadState();

  function verifyOwnerKey(candidate) {
    if (!candidate || typeof candidate !== 'string') return false;
    const trimmed = candidate.trim();
    if (!trimmed) return false;
    const candHash = sha256Hex(trimmed);
    const envKey = (process.env.OMADA_DS_API_KEY || '').trim();
    if (envKey && timingSafeHexEqual(candHash, sha256Hex(envKey))) return true;
    const { state } = loadState();
    return Boolean(state.ownerKeyHash && timingSafeHexEqual(candHash, state.ownerKeyHash));
  }

  function registerClient({
    client_name = 'MCP Client',
    redirect_uris = [],
    grant_types = ['authorization_code', 'refresh_token'],
    response_types = ['code'],
    token_endpoint_auth_method = 'client_secret_post',
    scope = 'read build',
  } = {}) {
    const redirects = Array.isArray(redirect_uris) ? redirect_uris : [];
    for (const uri of redirects) {
      if (!isValidRedirectUri(uri)) {
        const err = new Error(`Invalid redirect_uri: ${uri}`);
        err.oauthError = 'invalid_redirect_uri';
        throw err;
      }
    }
    const allowedGrants = ['authorization_code', 'client_credentials', 'refresh_token'];
    const grants = (Array.isArray(grant_types) && grant_types.length ? grant_types : ['authorization_code']).filter(
      (g) => allowedGrants.includes(g),
    );
    if (!grants.length) {
      const err = new Error('No supported grant_types requested');
      err.oauthError = 'invalid_client_metadata';
      throw err;
    }

    const authMethod = ['none', 'client_secret_post', 'client_secret_basic'].includes(token_endpoint_auth_method)
      ? token_endpoint_auth_method
      : 'client_secret_post';

    const clientId = `omada_cl_${randHex(12)}`;
    const needsSecret = authMethod !== 'none' || grants.includes('client_credentials');
    const clientSecret = needsSecret ? `omada_cs_${randHex(16)}` : undefined;
    const issuedAt = Math.floor(Date.now() / 1000);

    const { state } = loadState();
    state.clients[clientId] = {
      client_id: clientId,
      client_name: String(client_name || 'MCP Client').slice(0, 120),
      redirect_uris: redirects,
      grant_types: grants,
      response_types: Array.isArray(response_types) ? response_types : ['code'],
      token_endpoint_auth_method: authMethod,
      scope: String(scope || 'read build'),
      secretHash: clientSecret ? sha256Hex(clientSecret) : null,
      client_id_issued_at: issuedAt,
    };
    saveState(state);

    const resp = {
      client_id: clientId,
      client_name: state.clients[clientId].client_name,
      redirect_uris: redirects,
      grant_types: grants,
      response_types: state.clients[clientId].response_types,
      token_endpoint_auth_method: authMethod,
      client_id_issued_at: issuedAt,
    };
    if (clientSecret) {
      resp.client_secret = clientSecret;
      resp.client_secret_expires_at = 0;
    }
    return resp;
  }

  function getClient(clientId) {
    if (!clientId) return null;
    const { state } = loadState();
    return state.clients[clientId] || null;
  }

  function listClients() {
    const { state } = loadState();
    return Object.values(state.clients).map((c) => ({
      client_id: c.client_id,
      client_name: c.client_name,
      grant_types: c.grant_types,
      redirect_uris: c.redirect_uris,
      token_endpoint_auth_method: c.token_endpoint_auth_method,
      created_at: new Date((c.client_id_issued_at || 0) * 1000).toISOString(),
    }));
  }

  function revokeClient(clientId) {
    const { state } = loadState();
    if (!state.clients[clientId]) return false;
    delete state.clients[clientId];
    for (const [k, v] of Object.entries(state.accessTokens)) {
      if (v.clientId === clientId) delete state.accessTokens[k];
    }
    for (const [k, v] of Object.entries(state.refreshTokens)) {
      if (v.clientId === clientId) delete state.refreshTokens[k];
    }
    for (const [k, v] of Object.entries(state.codes)) {
      if (v.clientId === clientId) delete state.codes[k];
    }
    saveState(state);
    return true;
  }

  function issueCsrfToken() {
    const now = Date.now();
    for (const [k, exp] of csrfNonces.entries()) {
      if (exp <= now) csrfNonces.delete(k);
    }
    const token = randHex(16);
    csrfNonces.set(token, now + 10 * 60 * 1000);
    return token;
  }

  function consumeCsrfToken(token) {
    if (!token || !csrfNonces.has(token)) return false;
    const exp = csrfNonces.get(token);
    csrfNonces.delete(token);
    return exp > Date.now();
  }

  function createAuthorizationCode({ clientId, redirectUri, codeChallenge, codeChallengeMethod = 'S256', scope = 'read build' }) {
    const { state } = loadState();
    pruneExpired(state);
    const client = state.clients[clientId];
    if (!client) throw new Error('Unknown client_id');
    if (!client.redirect_uris.includes(redirectUri)) throw new Error('redirect_uri mismatch');
    if (!codeChallenge || codeChallengeMethod !== 'S256') {
      throw new Error('PKCE S256 code_challenge is required');
    }
    const code = `omada_ac_${randHex(20)}`;
    state.codes[sha256Hex(code)] = {
      clientId,
      redirectUri,
      codeChallenge,
      codeChallengeMethod: 'S256',
      scope: scope || client.scope || 'read build',
      expiresAt: Date.now() + 5 * 60 * 1000,
    };
    saveState(state);
    return code;
  }

  function authenticateClient(state, clientId, clientSecret, requireSecret) {
    const client = state.clients[clientId];
    if (!client) {
      const err = new Error('Invalid client_id');
      err.oauthError = 'invalid_client';
      err.status = 401;
      throw err;
    }
    if (requireSecret || client.secretHash) {
      if (!clientSecret || !client.secretHash || !timingSafeHexEqual(sha256Hex(clientSecret), client.secretHash)) {
        const err = new Error('Invalid client_secret');
        err.oauthError = 'invalid_client';
        err.status = 401;
        throw err;
      }
    }
    return client;
  }

  function exchangeToken(params, basicAuth = null) {
    const { state } = loadState();
    pruneExpired(state);

    const grantType = String(params.grant_type || '');
    const clientId = String((basicAuth && basicAuth.clientId) || params.client_id || '');
    const clientSecret = String((basicAuth && basicAuth.clientSecret) || params.client_secret || '');

    if (grantType === 'client_credentials') {
      const client = authenticateClient(state, clientId, clientSecret, true);
      if (!client.grant_types.includes('client_credentials')) {
        const err = new Error('Client is not authorized for client_credentials');
        err.oauthError = 'unauthorized_client';
        err.status = 400;
        throw err;
      }
      const accessToken = `omada_at_${randHex(24)}`;
      const ttlSec = 3600;
      const scope = String(params.scope || client.scope || 'read build');
      state.accessTokens[sha256Hex(accessToken)] = {
        clientId: client.client_id,
        scope,
        expiresAt: Date.now() + ttlSec * 1000,
      };
      saveState(state);
      return { access_token: accessToken, token_type: 'Bearer', expires_in: ttlSec, scope };
    }

    if (grantType === 'authorization_code') {
      const code = String(params.code || '');
      const redirectUri = String(params.redirect_uri || '');
      const codeVerifier = String(params.code_verifier || '');
      const codeKey = sha256Hex(code);
      const record = state.codes[codeKey];
      // Single-use: consume immediately
      if (record) delete state.codes[codeKey];
      if (!record || record.expiresAt <= Date.now()) {
        saveState(state);
        const err = new Error('Authorization code is invalid or expired');
        err.oauthError = 'invalid_grant';
        err.status = 400;
        throw err;
      }
      const effectiveClientId = clientId || record.clientId;
      const client = authenticateClient(state, effectiveClientId, clientSecret, false);
      if (record.clientId !== client.client_id || record.redirectUri !== redirectUri) {
        saveState(state);
        const err = new Error('client_id or redirect_uri does not match authorization code');
        err.oauthError = 'invalid_grant';
        err.status = 400;
        throw err;
      }
      const computedChallenge = crypto.createHash('sha256').update(codeVerifier, 'utf8').digest('base64url');
      if (!codeVerifier || !timingSafeHexEqual(computedChallenge, record.codeChallenge)) {
        saveState(state);
        const err = new Error('PKCE code_verifier mismatch');
        err.oauthError = 'invalid_grant';
        err.status = 400;
        throw err;
      }
      const accessToken = `omada_at_${randHex(24)}`;
      const refreshToken = `omada_rt_${randHex(24)}`;
      const ttlSec = 86400;
      state.accessTokens[sha256Hex(accessToken)] = {
        clientId: client.client_id,
        scope: record.scope,
        expiresAt: Date.now() + ttlSec * 1000,
      };
      state.refreshTokens[sha256Hex(refreshToken)] = {
        clientId: client.client_id,
        scope: record.scope,
        expiresAt: Date.now() + 90 * 24 * 3600 * 1000,
      };
      saveState(state);
      return {
        access_token: accessToken,
        refresh_token: refreshToken,
        token_type: 'Bearer',
        expires_in: ttlSec,
        scope: record.scope,
      };
    }

    if (grantType === 'refresh_token') {
      const rt = String(params.refresh_token || '');
      const rtKey = sha256Hex(rt);
      const record = state.refreshTokens[rtKey];
      if (!record || record.expiresAt <= Date.now()) {
        if (record) delete state.refreshTokens[rtKey];
        saveState(state);
        const err = new Error('Invalid or expired refresh_token');
        err.oauthError = 'invalid_grant';
        err.status = 400;
        throw err;
      }
      const effectiveClientId = clientId || record.clientId;
      const client = authenticateClient(state, effectiveClientId, clientSecret, false);
      if (record.clientId !== client.client_id) {
        const err = new Error('refresh_token client mismatch');
        err.oauthError = 'invalid_grant';
        err.status = 400;
        throw err;
      }
      // Rotate refresh token
      delete state.refreshTokens[rtKey];
      const accessToken = `omada_at_${randHex(24)}`;
      const nextRefresh = `omada_rt_${randHex(24)}`;
      const ttlSec = 86400;
      state.accessTokens[sha256Hex(accessToken)] = {
        clientId: client.client_id,
        scope: record.scope,
        expiresAt: Date.now() + ttlSec * 1000,
      };
      state.refreshTokens[sha256Hex(nextRefresh)] = {
        clientId: client.client_id,
        scope: record.scope,
        expiresAt: Date.now() + 90 * 24 * 3600 * 1000,
      };
      saveState(state);
      return {
        access_token: accessToken,
        refresh_token: nextRefresh,
        token_type: 'Bearer',
        expires_in: ttlSec,
        scope: record.scope,
      };
    }

    const err = new Error(`Unsupported grant_type: ${grantType}`);
    err.oauthError = 'unsupported_grant_type';
    err.status = 400;
    throw err;
  }

  function verifyAccessToken(authHeader) {
    if (!authHeader || typeof authHeader !== 'string') return { ok: false };
    const m = authHeader.match(/^Bearer\s+(.+)$/i);
    if (!m) return { ok: false };
    const token = m[1].trim();
    if (!token) return { ok: false };

    if (verifyOwnerKey(token)) {
      return { ok: true, kind: 'owner', clientId: 'owner', scope: 'read build admin' };
    }

    const { state } = loadState();
    const record = state.accessTokens[sha256Hex(token)];
    if (!record || record.expiresAt <= Date.now()) {
      if (pruneExpired(state)) saveState(state);
      return { ok: false };
    }
    return { ok: true, kind: 'oauth', clientId: record.clientId, scope: record.scope };
  }

  function renderAuthorizeHtml({
    client,
    redirectUri,
    stateParam,
    codeChallenge,
    codeChallengeMethod,
    scope,
    csrfToken,
    errorMessage = '',
  }) {
    return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Authorize · Omada Design System MCP</title>
<style>
  :root { --bg: #F6F7F8; --paper: #FFFFFF; --ink: #1A1A1A; --muted: #525965; --line: #E2E6EC; --brand: #008055; --danger: #B91C1C; }
  * { box-sizing: border-box; }
  body { margin: 0; min-height: 100vh; display: grid; place-items: center; padding: 24px; background: var(--bg); color: var(--ink); font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; }
  .box { width: 100%; max-width: 440px; background: var(--paper); border: 1px solid var(--line); border-radius: 10px; padding: 28px; }
  .kicker { font-size: 11px; font-weight: 700; letter-spacing: 0.1em; text-transform: uppercase; color: var(--brand); }
  h1 { margin: 8px 0 8px; font-size: 22px; line-height: 1.25; }
  p { margin: 0 0 16px; font-size: 14px; line-height: 1.5; color: var(--muted); }
  .meta { background: var(--bg); border: 1px solid var(--line); border-radius: 6px; padding: 12px 14px; font-size: 13px; margin-bottom: 18px; }
  .meta div { margin: 4px 0; word-break: break-all; }
  .meta strong { color: var(--ink); }
  label { display: block; font-size: 13px; font-weight: 600; margin-bottom: 6px; }
  input[type="password"] { width: 100%; padding: 10px 12px; font-size: 14px; border: 1px solid var(--line); border-radius: 6px; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
  .err { margin: 0 0 14px; padding: 10px 12px; border-radius: 6px; border: 1px solid #FCA5A5; background: #FEF2F2; color: var(--danger); font-size: 13px; }
  button { margin-top: 16px; width: 100%; padding: 11px 16px; border: 0; border-radius: 6px; background: var(--brand); color: #fff; font-size: 14px; font-weight: 600; cursor: pointer; }
  button:hover { filter: brightness(0.95); }
</style>
</head>
<body>
  <main class="box">
    <div class="kicker">OMADA DESIGN SYSTEM · OAUTH 2.1</div>
    <h1>Authorize MCP Client</h1>
    <p>Enter your Owner API Key to grant this remote AI client access to build diagrams, decks, flyers, flows, radars, and timelines.</p>
    <div class="meta">
      <div><strong>Client:</strong> ${escapeHtml(client.client_name)}</div>
      <div><strong>Client ID:</strong> <code>${escapeHtml(client.client_id)}</code></div>
      <div><strong>Scope:</strong> <code>${escapeHtml(scope || 'read build')}</code></div>
    </div>
    ${errorMessage ? `<div class="err">${escapeHtml(errorMessage)}</div>` : ''}
    <form method="POST" action="/authorize">
      <input type="hidden" name="client_id" value="${escapeHtml(client.client_id)}" />
      <input type="hidden" name="redirect_uri" value="${escapeHtml(redirectUri)}" />
      <input type="hidden" name="state" value="${escapeHtml(stateParam || '')}" />
      <input type="hidden" name="code_challenge" value="${escapeHtml(codeChallenge)}" />
      <input type="hidden" name="code_challenge_method" value="${escapeHtml(codeChallengeMethod || 'S256')}" />
      <input type="hidden" name="scope" value="${escapeHtml(scope || 'read build')}" />
      <input type="hidden" name="csrf_token" value="${escapeHtml(csrfToken)}" />
      <label for="owner_key">Owner API Key</label>
      <input id="owner_key" name="owner_key" type="password" autocomplete="current-password" placeholder="omada_ak_..." required autofocus />
      <button type="submit">Approve &amp; Connect</button>
    </form>
  </main>
</body>
</html>`;
  }

  return {
    stateDir: dir,
    authPath,
    ownerKeyFile,
    createdOwnerKey: boot.createdOwnerKey,
    verifyOwnerKey,
    registerClient,
    getClient,
    listClients,
    revokeClient,
    issueCsrfToken,
    consumeCsrfToken,
    createAuthorizationCode,
    exchangeToken,
    verifyAccessToken,
    renderAuthorizeHtml,
  };
}
