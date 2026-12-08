#!/usr/bin/env node
/**
 * Omada Design System MCP Auth Admin CLI.
 * Usage:
 *   omada-ds mcp-auth init
 *   omada-ds mcp-auth register-client <name> [--grant-types client_credentials] [--redirect-uri https://...]
 *   omada-ds mcp-auth list-clients
 *   omada-ds mcp-auth revoke-client <client_id>
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEFAULT_STATE_DIR, createAuthStore } from './oauth.mjs';

function runCli() {
  const args = process.argv.slice(2);
  const cmd = args[0] || 'help';
  let stateDir = DEFAULT_STATE_DIR;
  let grantTypes = null;
  const redirectUris = [];
  const positional = [];

  for (let i = 1; i < args.length; i += 1) {
    const a = args[i];
    if (a === '--state-dir') stateDir = args[++i];
    else if (a === '--grant-types') grantTypes = args[++i].split(',').map((s) => s.trim()).filter(Boolean);
    else if (a === '--redirect-uri') redirectUris.push(args[++i]);
    else if (!a.startsWith('--')) positional.push(a);
  }

  const store = createAuthStore(stateDir);

  if (cmd === 'init') {
    console.log(
      JSON.stringify(
        {
          ok: true,
          stateDir: store.stateDir,
          authPath: store.authPath,
          ownerKeyFile: store.ownerKeyFile,
          newlyCreated: Boolean(store.createdOwnerKey),
        },
        null,
        2,
      ),
    );
    return;
  }

  if (cmd === 'register-client') {
    const name = positional[0] || 'remote-agent';
    const registered = store.registerClient({
      client_name: name,
      grant_types: grantTypes || ['client_credentials'],
      redirect_uris: redirectUris,
      token_endpoint_auth_method: 'client_secret_post',
    });
    console.log(JSON.stringify(registered, null, 2));
    return;
  }

  if (cmd === 'list-clients') {
    console.log(JSON.stringify(store.listClients(), null, 2));
    return;
  }

  if (cmd === 'revoke-client') {
    const id = positional[0];
    if (!id) {
      console.error('Usage: omada-ds mcp-auth revoke-client <client_id>');
      process.exit(1);
    }
    const ok = store.revokeClient(id);
    console.log(JSON.stringify({ ok, client_id: id }, null, 2));
    if (!ok) process.exit(1);
    return;
  }

  console.log(
    'Usage: omada-ds mcp-auth <init | register-client <name> [--grant-types client_credentials] | list-clients | revoke-client <id>>',
  );
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  runCli();
}
