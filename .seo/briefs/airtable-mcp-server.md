# Research brief: Airtable MCP server

- **Prepared:** 2026-12-21
- **Target keyword:** `airtable mcp server`
- **Secondary:** `airtable mcp`, `mcp airtable`, `airtable mcp setup`
- **Type:** setup + permissions guide
- **Path:** `/blog/airtable-mcp-server`
- **Intent:** informational; connect an agent to Airtable through MCP and choose safe permissions
- **Intent owner check:** `/vs/airtable` owns the commercial comparison ("Airtable MCP alternative");
  `/blog/airtable-alternatives` owns the alternatives shortlist. No existing setup owner.

## Selection evidence (sanitized)

- Keyword metrics (US, 2026-12-18): airtable mcp 720/mo KD 14, airtable mcp server 170/mo KD 21.
- Live SERP (2026-12-21, US/en, depth 10, "airtable mcp server"): AI overview, PAA, 2025 explainer
  posts, an MCP security-gateway vendor page, directories/registries and community READMEs. Airtable's
  own docs were not in the returned top 10 and no result mapped scopes to write/delete tools.

## Information gain

Official hosted server at mcp.airtable.com/mcp with OAuth/DCR or PAT; Airtable's documented four-scope
read-only set; a map of which official tools write or delete (incl. delete_table, delete_interface,
revert_action caveat); draft-only automations and script-action limits; API rate limits plus the
10-record create batch and what that means for bulk agent writes; DCR fix for Codex.

## Verified claims

| Claim | Source | Checked |
|---|---|---|
| All plans, URL, role mapping, connectors table, DCR, OAuth/PAT, full scope set | https://airtable.com/developers/agents/mcp/getting-started | 2026-12-21 |
| Tool names and behaviours (deletes, revert_action, draft automations, update_field limits) | https://airtable.com/developers/agents/mcp/tools | 2026-12-21 |
| Streamable HTTP, mcpServers JSON, static OAuth client, PAT Authorization header | https://airtable.com/developers/agents/mcp/other | 2026-12-21 |
| No extra charge, read-only scope set, 10-record batch, rate limits apply, base limits, Claude Code command, Codex DCR fix (0.166.0 macOS), admin allowlist path, interface limits, dev-base 403, change policy | https://support.airtable.com/articles/9897799762-using-the-airtable-mcp-server | 2026-12-21 |
| 5 rps per base, 50 rps per PAT user/service account, 429 and 30 s wait | https://airtable.com/developers/web/api/rate-limits | 2026-12-21 |
| Community server: npx, AIRTABLE_API_KEY PAT, tool list, HTTP mode no auth + DNS rebinding warning | https://github.com/domdomegg/airtable-mcp-server | 2026-12-21 |
| Rowset unique index column, instructions/schema, hosted MCP + Dataset API, exports, account-wide keys, Read + write can delete/archive | `apps/pages/content/docs/datasets.md`; `apps/pages/content/docs/connect-mcp.md`; `vs/airtable.md` | 2026-12-21 |

No first-party figure: no aggregate (n >= 50) product data applies to this topic.
