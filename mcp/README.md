# Omada Design System Remote MCP (`v4.2.0`)

Full-power **Streamable HTTP MCP** server with dual-mode **OAuth 2.1 + Static Bearer API Key** authentication, zero extra npm dependencies, and hosted HTTPS artifact preview/download URLs (`/artifacts/*.html`, `.pptx`, `.pdf`).

## Endpoints
- **MCP Streamable HTTP**: `https://omada-ds.chenge.ink/mcp`
- **OAuth 2.1 Discovery**:
  - `https://omada-ds.chenge.ink/.well-known/oauth-protected-resource`
  - `https://omada-ds.chenge.ink/.well-known/oauth-authorization-server`
- **Health**: `https://omada-ds.chenge.ink/health`
- **Hosted Artifacts**: `https://omada-ds.chenge.ink/artifacts/<slug>-<16hex>.(html|pptx|pdf|svg)` (128-bit unguessable capability URLs, CSP-sandboxed, 30-day TTL)

## Exposed MCP Tools (8)
| Tool | Purpose |
| :--- | :--- |
| `omada_get_spec` | Read `core/rules.md`, tokens, all 6 `SKILL.md`, 27 diagram recipes, `L01–L11` layouts, adapter specs, and samples |
| `omada_query_assets` | Search & fetch bridged `@chenyqthu/omada-ui-kit` official hardware, topology, client, and icon SVGs |
| `omada_generate_qr` | Generate offline WCAG-accessible inline `<svg role="img">` QR codes |
| `omada_build_radar` | Compile multi-level drill-down capability radar (`L1 → L2 → L3` + `timeSnapshots`, native or `tools.chenge.ink` JSON) + Headless Chrome WCAG AA verification |
| `omada_build_timeline` | Compile 4-track Smart Axis-Break version timeline (`//` compression, Perfect Zoom) + WCAG AA verification |
| `omada_build_flow` | Compile interactive AntV X6 business/system flow + WCAG AA verification |
| `omada_build_artifact` | Compile any Omada HTML (diagrams, briefs, decks, flyers) + WCAG AA render gate + optional editable `.pptx` or borderless A4 `.pdf` export |
| `omada_get_stage` | List or serve standalone Stageshow looping product motion stages |

## Client Connection Recipes

### 1. Notion AI / Claude.ai Web Connectors (OAuth 2.1 + PKCE)
1. Add Custom MCP Server URL: `https://omada-ds.chenge.ink/mcp`
2. Notion / Claude automatically discovers OAuth 2.1 metadata, dynamically registers via `/register`, and opens the Omada consent page (`/authorize`).
3. Paste your **Owner API Key** (stored on Mac mini at `~/.omada-design-system-mcp/owner-key.txt`) and click **Approve & Connect**.

### 2. Claude Code / Cursor / Antigravity (Bearer Header)
```json
{
  "mcpServers": {
    "omada-design-system": {
      "type": "http",
      "url": "https://omada-ds.chenge.ink/mcp",
      "headers": {
        "Authorization": "Bearer <YOUR_OMADA_DS_API_KEY>"
      }
    }
  }
}
```

### 3. Per-Agent OAuth `client_credentials` (e.g., Feishu / Automation Bots)
```bash
# On Mac mini
omada-ds mcp-auth register-client "feishu-bot" --grant-types client_credentials
```
Then exchange `POST https://omada-ds.chenge.ink/token` with `grant_type=client_credentials`.

## Updating on Mac mini
Either pull via SSH:
```bash
bash ~/Projects/omada-design-system/mcp/deploy/install-mac-mini.sh
```
Or remotely with the Owner API Key:
```bash
curl -X POST https://omada-ds.chenge.ink/admin/update -H "Authorization: Bearer <OWNER_KEY>"
```
