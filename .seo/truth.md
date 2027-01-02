# Public product claim guidance

## Collection dataset separation — checked 2026-11-16

Separate collection datasets organize records and retention; they do not create per-dataset
API-key grants or enforce acceptance decisions. Read + write keys retain account-wide destructive
capabilities. Application/runtime restrictions must enforce a narrower collection workflow.
Sources: `apps/core/services.py` (`agent_api_key_access_level_allows`), `apps/api/auth.py`,
and `apps/pages/content/docs/connect-mcp.md` section 7 on main ebbbb7b. Privacy risk: high.

## API-key access boundary — checked 2026-10-12

Rowset API keys select account-wide Read, Read + write, or Admin capability
levels, not per-dataset grants. Read + write permits destructive operations,
including row deletion and dataset archiving. Dataset instructions are workflow
guidance, not an authorization boundary. Sources: `apps/core/services.py`
(`agent_api_key_access_level_allows`), `apps/api/auth.py`, and
`apps/pages/content/docs/connect-mcp.md` section 7, checked on main c68535a.
Avoid describing Rowset access as "scoped dataset access." When discussing
scoped keys, name the actual account-wide permission level.

Reviewed 2026-09-16 at base c48ec63. Recheck after changes to billing, auth, exports or integrations.

| Claim | Source | Verified |
|---|---|---|
| Trial duration is seven days | rowset/settings.py TRIAL_DURATION_DAYS | 2026-09-16 |
| Hosted MCP/private REST require bearer API-key auth | apps/api/auth.py; apps/mcp_server/auth.py; TECH.md | 2026-09-16 |
| Enabled public previews provide read-only access, optional password protection | apps/datasets/public_previews.py; apps/pages/content/docs/dataset-api.md | 2026-09-16 |
| Snapshot formats are CSV, JSONL, XLSX, SQLite, Parquet | apps/datasets/services.py; apps/api/views.py; TECH.md | 2026-09-16 |
| Agents own upstream source access; Rowset does not provide source sync connectors | PRODUCT.md, existing brand guardrails | 2026-09-16 |

## Comparison claims rechecked 2026-09-18

| Claim | Source | Verified |
|---|---|---|
| Rowset supports hosted and self-hosted deployments; do not describe it as hosted-only or deny the existing open-source product positioning | SELF_HOSTING.md; apps/pages/content/docs/self-hosting.md; .seo/brand.md; public source repository | 2026-09-18 |
| Baserow provides a built-in MCP server for workspace CRUD as well as its REST API; compare workflow scope, not an alleged lack of MCP | https://baserow.io/user-docs/mcp-server; https://baserow.io/blog/baserow-mcp-server-ai-integration | 2026-09-18 |

## Google Sheets comparison verification — 2026-09-19

| Claim | Source | Read date / risk |
|---|---|---|
| Google's official Sheets MCP server remains in Developer Preview; do not describe it as absent or generally available | https://developers.google.com/workspace/sheets/api/reference/mcp; https://developers.google.com/workspace/preview | 2026-09-19 / high, competitor availability. SUPERSEDED 2026-12-18: now generally available (see below) |
| Default Sheets API read and write quotas are each 300/minute/project and 60/minute/user/project; standard use has no additional cost, with later-2026 over-quota billing still described as planned | https://developers.google.com/workspace/sheets/api/limits | 2026-09-19 / high, quotas and pricing. SUPERSEDED 2026-12-18: billing note (see below) |
| Sheets documents 10 million cells or 18,278 columns; the 20-million-cell announcement is an opt-in beta, not the universal standard limit | https://support.google.com/drive/answer/37603; https://workspaceupdates.googleblog.com/2026/04/faster-performance-and-doubled-cell-limits-in-Google-Sheets.html | 2026-09-19 / high, capacity |
| Gemini access and usage depend on eligibility and plan; past promotional allowances are not a current capacity promise | https://support.google.com/docs/answer/14356410; https://support.google.com/a/users/answer/16848293 | 2026-09-19 / high, availability |

These sources still support the comparison's core distinctions. This was a
verification and source-maintenance pass, not a finding that Google's MCP,
quota, or capacity claims were false. Recheck before changing those claims or
after a provider announcement; do not infer an account-specific entitlement.

## High-risk product claims

Do not promise private access without authentication, automatic source synchronization, or security/compliance certifications without specific current evidence. Hosted Pro price remains the existing approved brand value; Stripe catalog was not queried in this run.

## Airtable MCP capability — checked 2026-09-24

Airtable provides an official MCP server for external agents; record reads and
writes follow existing Airtable permissions. Do not frame external MCP access
as exclusive to Rowset. Source: https://support.airtable.com/articles/9897799762-using-the-airtable-mcp-server.
Scope: MCP capability, not a re-verification of July pricing or every API quota.

## NocoDB comparison — checked 2026-10-14

NocoDB supports MCP record reads and writes on all editions, with broader
workspace tools on Cloud and licensed self-hosted editions. Do not treat an
agent doing most writes as evidence that Rowset is superior. Source:
https://nocodb.com/docs/apis-and-mcp/mcp (read 2026-10-14).
Rowset account-wide permission levels remain as documented above; previews
do not enforce approval before writes. Sources: docs/connect-mcp.md and
docs/mcp-rest-public-previews.md at main 221201f. No comparative scale benchmark
or NocoDB runtime test was performed.

## Row labels versus public sharing — checked 2026-11-05

A choice column such as `visibility_level` is descriptive row data, not an
authorization rule. Public access is enabled and optionally password-protected
at the dataset level; public row pagination can retrieve the complete dataset.
A filtered public request is not a recipient access boundary. Keep private
records private and explicitly curate a separate dataset for a public subset.
Sources at main 63f228a: apps/api/services.py `get_public_dataset`,
`list_public_dataset_rows`, and apps/api/tests.py
`test_public_dataset_rows_can_be_fully_retrieved_with_pagination`.
No new permission or automatic publishing behavior is claimed.

## Google Sheets MCP and agent-access terms — 2026-12-18

| Claim | Source | Read date / risk |
|---|---|---|
| Google's official Sheets MCP server is generally available (one of nine GA Workspace MCP servers); do not describe it as Developer Preview or absent. Tools: get_values, get_spreadsheet, update_spreadsheet, update_values, update_formulas, insert_dimension, copy_sheet_to_another_spreadsheet, batch_clear_values, append_values | https://developers.google.com/workspace/guides/configure-mcp-servers; https://developers.google.com/workspace/sheets/api/reference/mcp; https://workspace.google.com/blog/product-announcements/built-for-trust-and-control-new-ai-agent-protections-and-developer-tools-in-google-workspace | 2026-12-18 / high, competitor availability |
| Sheets MCP quotas: 3,000 reads and 600 writes per minute per project, 60 each per minute per user, 5,000 requests per day per project on the Standard Tier; Scaled Tier per-request MCP billing currently applies only to Gmail, Calendar and Drive MCP | https://developers.google.com/workspace/sheets/api/limits | 2026-12-18 / high, quotas |
| Sheets API use has no additional cost and exceeding quota does not create a charge; do not repeat the old "over-quota billing planned for later in 2026" note | https://developers.google.com/workspace/sheets/api/limits | 2026-12-18 / high, pricing |
| Workspace AI Tools Addendum takes effect 2027-02-01: external AI agents must use Google MCP servers or the Workspace CLI instead of REST; internal agentic use cases exempt; no retention of user data obtained via access tools after disconnect/revocation; processing limited to active user-authorized tasks. Rowset copy must not present itself as a way around these terms | https://workspace.google.com/terms/ai-tools; https://developers.google.com/workspace/guides/quota-usage-tiers | 2026-12-18 / high, legal-terms paraphrase (quote, do not interpret beyond text) |

## Airtable and Google Sheets limits — 2027-01-02

| Claim | Source | Read date / risk |
|---|---|---|
| Google Sheets allows up to 20 million cells per spreadsheet for Workspace and personal accounts; rollout began 2026-09-10. SUPERSEDES the 2026-09-19 row on 10 million cells and the opt-in beta | https://support.google.com/drive/answer/37603; https://workspaceupdates.googleblog.com/2026/09/doubled-cell-limits-in-google-sheets-now-generally-available.html | 2027-01-02 / high, capacity |
| Airtable bills Commenters on Team but not on self-serve Business; Read-only is free on both. Airtable's interface-permissions page (articles/2193541120) lists commenters as billable on self-serve Business too, so the article states the conflict. Team $20 yearly or $24 monthly, Business $45 or $54, per collaborator per month | https://support.airtable.com/docs/how-collaborators-impact-billing; https://support.airtable.com/docs/airtable-plans | 2027-01-02 / high, competitor pricing |
| Airtable record limits are per base across all tables: Free 1,000, Team 50,000, Business 125,000 | https://support.airtable.com/docs/airtable-plans | 2027-01-02 / high, competitor limits |
