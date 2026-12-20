# Research brief: Excel MCP server

- **Prepared:** 2026-12-20
- **Target keyword:** `excel mcp server`
- **Secondary:** `excel mcp`, `mcp excel`, `microsoft excel mcp`
- **Type:** decision + setup guide
- **Path:** `/blog/excel-mcp-server`
- **Intent:** informational; choose and set up an MCP server that lets an agent work with Excel
- **Intent owner check:** no existing Excel owner; `/blog/spreadsheet-database-for-ai-agents` owns
  the spreadsheet-vs-database decision and `/blog/google-sheets-mcp-server` owns Sheets setup.

## Selection evidence (sanitized)

- Keyword metrics (US, 2026-12-18): excel mcp server 210/mo KD 24.
- Live SERP (2026-12-20, US/en, depth 10): community GitHub servers, directory pages, a hosted
  connector page, AI overview, video and PAA. No top-10 result compared the server types or
  explained Graph/unattended limits.

## Information gain

No Microsoft-hosted Excel MCP server exists in the Agent 365 list (updated 2026-11-19); the three
server types differ on OS, Excel dependency and unattended use; Graph Excel APIs do not support
application permissions, accept only Open XML workbooks in business storage and expire sessions in
about 5/7 minutes; Microsoft does not support unattended Office automation.

## Verified claims

| Claim | Source | Checked |
|---|---|---|
| Agent 365 hosted server list (no Excel), legacy status, Work IQ MCP 10 generic tools | https://learn.microsoft.com/en-us/microsoft-agent-365/tooling-servers-overview | 2026-12-20 |
| Graph Excel: business storage, Open XML only, Files.Read/ReadWrite, session modes and ~5/~7 min expiry, 404 on expiry, chunk large ranges | https://learn.microsoft.com/en-us/graph/api/resources/excel?view=graph-rest-1.0 | 2026-12-20 |
| Application permissions not supported (List worksheets) | https://learn.microsoft.com/en-us/graph/api/workbook-list-worksheets?view=graph-rest-1.0 | 2026-12-20 |
| Unattended Office automation unsupported; modal dialog hang; Task Scheduler SYSTEM counts as server-side | https://support.microsoft.com/en-us/topic/considerations-for-server-side-automation-of-office-48bcfe93-8a89-47f1-0bce-017433ad79e2 | 2026-12-20 |
| openpyxl, OS support, 479-function engine, VBA read/opt-in write/never runs, install commands, --allow-dir, --read-only, --tools, streamable-http + EXCEL_MCP_AUTH_TOKEN, 100,000-cell default, MIT | https://github.com/haris-musa/excel-mcp-server | 2026-12-20 |
| COM API, 64 tools, Power Query/DAX/VBA/Python, Windows + Excel 2016+ + interactive desktop | https://github.com/sbroenne/mcp-server-excel | 2026-12-20 |
| Rowset unique index column, instructions/schema, hosted MCP + Dataset API, key scopes, XLSX/CSV/JSONL/SQLite exports | `apps/pages/content/docs/datasets.md`; `docs/dataset-api.md`; `blog/google-sheets-mcp-server.md` | 2026-12-20 |

No first-party figure: no aggregate (n >= 50) product data applies to this topic.
