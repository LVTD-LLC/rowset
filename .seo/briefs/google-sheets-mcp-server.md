# Research brief: Google Sheets MCP server

- **Prepared:** 2026-12-19
- **Target keyword:** `google sheets mcp server`
- **Secondary:** `google sheets mcp`, `sheets mcp`
- **Type:** how-to / setup guide
- **Path:** `/blog/google-sheets-mcp-server`
- **Intent:** informational; set up and evaluate Google's official Sheets MCP server
- **Intent owner check:** `/vs/google-sheets` owns the commercial comparison (Rowset vs Sheets);
  this guide owns setup/limits of the official server and links back to the comparison.

## Selection evidence (sanitized)

- Keyword metrics (US, 2026-12-18): google sheets mcp 880/mo KD 15; google sheets mcp server
  140/mo KD 16.
- Live SERP (2026-12-19, US/en, depth 10): AI overview, then community GitHub servers, hosted
  integration vendors, directory listings and one "best servers compared" listicle. No result
  in the top 10 covered the official server's endpoint choice, auth modes, quotas and the
  February 2027 external-agent rules together.

## Information gain

One page that covers the official server end to end: agent-marked OAuth client, `/mcp/v1` vs
`/mcp/v1self` (form elicitation), unattended/service-account approval limits, per-tool quota
accounting (failed calls still count, shared across endpoints), the February 1, 2027 Workspace
AI Tools Addendum rule for external agents, and concrete fixes for the common errors.

## Verified claims

| Claim | Source | Checked |
|---|---|---|
| Endpoint URLs, nine tools on both toolsets | https://developers.google.com/workspace/sheets/api/reference/mcp | 2026-12-19 |
| Setup steps, scopes, redirect URIs, Claude/Antigravity config, auth-method table, elicitation endpoints, troubleshooting, prompt-injection guidance | https://developers.google.com/workspace/sheets/api/guides/configure-mcp-server | 2026-12-19 |
| MCP quotas 3000/600/60/60/5000, 1 request per tool call, shared endpoint quota, failed calls count, midnight PT reset, no additional cost, 429 on exceed, Scaled Tier billing only Gmail/Calendar/Drive | https://developers.google.com/workspace/sheets/api/limits | 2026-12-19 |
| Feb 1 2027 external-agent MCP/CLI requirement; internal exempt; retention limits | https://workspace.google.com/terms/ai-tools ; quota-usage-tiers | 2026-12-18 |
| Rowset unique index column, instructions/schema, hosted MCP + Dataset API, Read / Read + write / Admin keys, five export formats | `.seo/truth.md`; `apps/pages/content/vs/google-sheets.md`; `apps/pages/content/docs/connect-mcp.md` | 2026-12-19 |

No first-party figure: no aggregate (n >= 50) product data applies to this topic.
