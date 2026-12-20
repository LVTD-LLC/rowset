---
title: "Google Sheets MCP Server: Setup, Tools, and Limits"
description: "Set up Google's official Sheets MCP server: OAuth client, endpoint choice, the nine tools, quotas, the February 2027 agent rules, and common fixes."
published_at: 2026-12-19
updated_at: 2026-12-20
author: Rasul Kireev
keywords:
  - Google Sheets MCP server
  - Google Sheets MCP
  - Sheets MCP
  - sheetsmcp.googleapis.com
topics:
  - MCP
  - Google Sheets
  - agent access
canonical_url: https://rowset.app/blog/google-sheets-mcp-server
image: /static/vendors/images/logo.png
image_alt: Rowset logo
robots: index, follow
---

Google's official Google Sheets MCP server is a remote server at
`https://sheetsmcp.googleapis.com/mcp/v1`. To use it, you need a Google Cloud
project with the Sheets API and Sheets MCP API enabled, plus an OAuth client
with **Use this client for an AI-powered agent** turned on. Add that URL to an
MCP host such as Claude or Google Antigravity, sign in, and the agent gets nine
Sheets tools. It runs with your Google permissions and is capped at 5,000
requests per day per project on the free Standard Tier.

That is the short version. Most setup failures come from three choices the
quick start does not spell out: which OAuth client type to create, which
endpoint to point the host at, and whether a person will be present when Google
asks for approval. This guide covers those choices, the limits, Google's new
rules for external agents, and the errors you are most likely to hit.

Sources: Google's [Sheets MCP setup
guide](https://developers.google.com/workspace/sheets/api/guides/configure-mcp-server)
and [Sheets MCP
reference](https://developers.google.com/workspace/sheets/api/reference/mcp),
and the [Sheets API
limits](https://developers.google.com/workspace/sheets/api/limits) page, all
checked December 19, 2026, plus Google's [usage
tiers](https://developers.google.com/workspace/guides/quota-usage-tiers)
timeline, checked December 18, 2026. Google changes these pages often, so recheck
anything you plan to depend on.

## Official server or a community server?

Search for "Google Sheets MCP" and most results are community projects on
GitHub, hosted integration platforms, and directory listings. Many of them
predate Google's own server. They usually run locally, call the Sheets REST API
with your own credentials or a service account, and expose their own tool set.

| Question | Google's official server | Typical community server |
|---|---|---|
| Where it runs | Remote, operated by Google | Usually on your machine or a vendor's host |
| How it reaches Sheets | Sheets MCP API | Usually the Sheets REST API |
| Authentication | OAuth 2.0 client marked for AI agents, or a service account with domain-wide delegation | Whatever the project implements |
| Human approval for sensitive actions | Built in through MCP form elicitation | Depends on the project |
| Status for external agents after February 1, 2027 | The route Google requires | REST access by external agents is no longer allowed |

The last row is the deciding one for many teams. If your agent is an
"external" agent under Google's terms, a server that calls the REST API on its
behalf stops being an option on February 1, 2027. More on that below.

## The nine tools

Google's reference lists the same nine tools on both endpoints:

| Tool | What it does |
|---|---|
| `get_values` | Read cell values from a range |
| `get_spreadsheet` | Read spreadsheet metadata: sheet names, grid properties |
| `update_values` | Write values to a range |
| `append_values` | Append rows after existing data |
| `update_formulas` | Set formulas in cells |
| `batch_clear_values` | Clear one or more ranges |
| `insert_dimension` | Insert rows or columns |
| `copy_sheet_to_another_spreadsheet` | Copy a tab into another spreadsheet |
| `update_spreadsheet` | Run spreadsheet batch updates |

This is a range-and-cell interface. There is no tool that finds a row by a key
and updates it, so an agent that needs "update the row for order 1042" has to
read a range, locate the row itself, and write back to the right coordinates.
That works, but it is where most agent spreadsheet bugs live: a person sorts the
sheet or inserts a row between the read and the write, and the update lands on
the wrong record.

## Setup, step by step

### 1. Pick personal or multi-user setup

Google offers two paths:

- **Personal use.** The **Personal mode onboarding** page in the Google Cloud
  console creates or selects a project, enables the Workspace APIs and MCP
  services, and creates an OAuth client in one pass. The client works only for
  your own Google Account and needs no app verification or separate consent
  screen. Use this if you are connecting your own Claude or Antigravity to your
  own sheets.
- **Multi-user or custom.** If other people will sign in with your client, or
  you want to enable only specific APIs and scopes, set it up manually.

### 2. Manual setup: enable the API and the MCP service

Both are needed:

```bash
gcloud services enable sheets.googleapis.com --project=PROJECT_ID
gcloud services enable sheetsmcp.googleapis.com --project=PROJECT_ID
```

### 3. Manual setup: configure the consent screen and scopes

In **Google Auth Platform**, set the app name, audience (**Internal** if you
can, otherwise **External** with test users), and contact email. Under **Data
Access**, add the four scopes Google lists for the Sheets server:

- `https://www.googleapis.com/auth/drive.readonly`
- `https://www.googleapis.com/auth/drive.file`
- `https://www.googleapis.com/auth/spreadsheets.readonly`
- `https://www.googleapis.com/auth/spreadsheets`

Grant fewer if the agent only reads. Google says individual tool calls depend on
the scopes granted to the token.

### 4. Create the OAuth client

Under **Google Auth Platform > Clients > Create Client**:

- Choose **Web application** for Claude and Antigravity. Use a desktop, Android,
  or iOS client only if your MCP host uses that OAuth flow.
- Add your host's redirect URI. Google lists
  `https://claude.ai/api/mcp/auth_callback` for Claude and
  `https://antigravity.google/oauth-callback` for Antigravity.
- Select **Use this client for an AI-powered agent**. Requests from a
  user-delegated client without this setting are rejected.

Copy the client ID and secret.

### 5. Add the server to your MCP host

**Claude** (Claude.ai or Claude Desktop on a Pro, Max, Team, or Enterprise plan):
go to **Settings > Connectors**, choose **Add custom connector**, name it
`Sheets`, enter `https://sheetsmcp.googleapis.com/mcp/v1`, and put the OAuth
client ID and secret under **Advanced settings**.

**Antigravity:** add the server to `~/.gemini/config/mcp_config.json`, then
authenticate it from the app, IDE, or CLI:

```json
{
  "mcpServers": {
    "sheets": {
      "serverUrl": "https://sheetsmcp.googleapis.com/mcp/v1",
      "oauth": {
        "clientId": "OAUTH_CLIENT_ID",
        "clientSecret": "OAUTH_CLIENT_SECRET"
      }
    }
  }
}
```

**Any other host:** use server URL `https://sheetsmcp.googleapis.com/mcp/v1`,
transport Streamable HTTP, and OAuth 2.0 with the agent-marked client.

### 6. Test it

Ask the agent to read a sheet by its spreadsheet ID, for example "Read sheet
Sheet1 from Google Sheet `<spreadsheet-id>`." It should call `get_values`. Then
try one harmless write on a test spreadsheet before pointing it at real data.

## Which endpoint: /mcp/v1 or /mcp/v1self?

Google's Workspace MCP servers ask the user to approve sensitive actions through
[MCP form elicitation](https://developers.google.com/workspace/guides/mcp-elicitation):
the server sends a prompt back through the MCP host, and the user confirms.

- **`/mcp/v1`** is the recommended endpoint for hosts that support form
  elicitation. It exposes all tools and full results.
- **`/mcp/v1self`** is a fallback for hosts that do not support elicitation.
  Google's reference lists the same nine tools there, but Google says this
  endpoint returns only tools and results that work without elicitation under
  default policy, and some calls may still need approval depending on policy and
  the target files.

If your host supports elicitation, use `/mcp/v1`. If it does not, expect
`/mcp/v1self` to do less, and test the exact operations your workflow needs.

## Can it run unattended?

This is the question that matters for scheduled agents and background workers.
Google documents three ways to authenticate:

| Method | Agent setting | Approval prompts |
|---|---|---|
| User-delegated OAuth client (3-legged) | Required on the client | Through form elicitation, based on user and admin policy |
| Personal-mode OAuth client | Required, pre-selected | Through form elicitation, based on user and admin policy |
| Service account with domain-wide delegation | Not applicable | Still prompted on sensitive calls; unattended runs can do only actions that need no approval |

So a service account removes the sign-in step, not the approval step. If a
nightly job needs to make a change that Google treats as sensitive, someone has
to be there to approve it, or the job has to be designed around that limit.
Workspace administrators can also block or restrict agent access, and Google
says a user approval never overrides an administrator or platform block.

## Quotas and cost

From Google's Sheets limits page, checked December 19, 2026:

| Limit | Sheets MCP server |
|---|---|
| Reads per minute per project | 3,000 |
| Writes per minute per project | 600 |
| Reads or writes per minute per user | 60 each |
| Requests per day per project, Standard Tier (free) | 5,000 |

Every tool call counts as one request toward the daily limit, which resets at
midnight Pacific Time. Calls to `/mcp/v1` and `/mcp/v1self` share the same
quotas. Failed tool calls, including permission denials and declined user
confirmations, still count toward the per-minute and daily limits.

Higher daily volume needs Google's paid Scaled Tier or, for eligible internal
projects, its internal-use exception, followed by a quota increase request.
Google says Sheets API use has no additional cost and going over a quota does
not create a charge; Google returns `429: Too many requests` instead. Per-request
MCP billing on the Scaled Tier currently applies only to the Gmail, Calendar,
and Drive MCP servers, not Sheets.

A single agent task can make several calls (read metadata, read a range, write,
read back to confirm), and retries after errors count too. Budget per task, not
per request: at four calls per task, 5,000 requests is about 1,250 tasks a day
for the whole project.

## Google's February 1, 2027 rules for external agents

Google's [Workspace AI Tools
Addendum](https://workspace.google.com/terms/ai-tools) takes effect on February
1, 2027. From then, external AI agents must reach Workspace data, including
Sheets, through Google's MCP servers or the Workspace CLI, not the REST APIs.
Internal agentic use cases are exempt. The addendum also says user data may
only serve active, user-authorized tasks and must not be kept after the agent is
disconnected or its access is revoked.

Two practical consequences:

- If you build an agent product that other people connect to their Google
  accounts, plan the move to the MCP server or CLI now.
- If your agent copies sheet data into another system, check that the copy is
  allowed and that you can delete it when the user disconnects.

## Common errors and fixes

**`invalid token` or rejected requests.** The OAuth client is missing **Use
this client for an AI-powered agent**. Turn it on, or create a separate client
for the agent if the existing one also serves non-agent features or cannot be
changed.

**401 or 403 on `tools/call` after `tools/list` works.** Listing tools succeeded
but the call was refused. Check the granted scopes and Google's guidance on
tool-call errors in its [Workspace MCP setup
page](https://developers.google.com/workspace/guides/configure-mcp-servers).

**Signed out about every hour.** The host is not getting a refresh token. Web
application clients default to online access, so the host must request
`access_type=offline` or the `offline_access` scope. If you already consented
without offline access, sign in again with `prompt=consent` or remove the app
under Google Account connections first. A raw bearer token pasted into a header
also expires after an hour.

**Calling it from Apps Script fails.** The default Apps Script OAuth client
cannot be marked for AI agents. Create an agent-marked client, authorize with
the OAuth2 for Apps Script library, and send that token instead of
`ScriptApp.getOAuthToken()`.

**"You do not have the required resourcemanager.projects.create permission."**
Your organization blocks project creation. Pick an existing project or ask an
admin for the Project Creator role.

## Security: treat sheet contents as untrusted

Google warns that an agent reading untrusted spreadsheets can be hijacked by
instructions hidden in the data, then use its tools to change or delete your
files. Its advice: connect the server only to trusted MCP hosts, avoid having
the agent process sheets from unknown sources, review what the agent does, and
screen prompts and responses, for example with Model Armor. Scope the OAuth
grant to what the workflow needs. A read-only agent should not hold the
`spreadsheets` write scope.

## When a spreadsheet is the wrong backend

The Sheets MCP server is the right tool when people already work in the
spreadsheet and the agent helps: summarizing a tab, filling a column, appending
results for someone to review.

It is a weaker fit when the agent is the main writer of operational records.
Sheets addresses data by range, does not enforce unique keys, and lets anyone
with edit access reorder rows under the agent. You end up building record
identity, conflict checks, and audit history around the grid.

[Rowset](/) is built for that second case. Each dataset has a required unique
index column, so an agent reads and updates rows by business key rather than by
cell coordinates. Dataset instructions and a semantic column schema travel with
the data, and agents connect through [hosted MCP](/docs/connect-mcp) or the
[Dataset API](/docs/dataset-api) with a bearer API key scoped to Read, Read +
write, or Admin. People review rows in the dashboard or a read-only preview and
export to CSV, JSONL, XLSX, SQLite, or Parquet. Rowset has no formulas, charts,
or shared editable grid, so keep Sheets for that work.

A common pattern is to use both: the agent writes durable records to a dataset
and appends a summary to the spreadsheet people already read. For the full
comparison, see [Rowset vs Google Sheets for AI agents](/vs/google-sheets). For
MCP servers that connect agents to real databases, see the [MCP database server
guide](/docs/database-mcp-server). For Excel workbooks, see the [Excel MCP server
guide](/blog/excel-mcp-server).

## FAQ

### Is there an official Google Sheets MCP server?

Yes. Google runs a remote, generally available Sheets MCP server at
`https://sheetsmcp.googleapis.com/mcp/v1`. It uses OAuth 2.0, needs a Google
Cloud project with the Sheets API and Sheets MCP API enabled, and exposes nine
spreadsheet tools.

### Is the Google Sheets MCP server free?

On Google's free Standard Tier it is capped at 5,000 requests per day per
project, plus per-minute read and write limits. Google says Sheets API use has
no additional cost and exceeding a quota does not create a charge. Check
Google's current limits page before planning high volume.

### What is the difference between /mcp/v1 and /mcp/v1self?

Use `/mcp/v1` when your MCP host supports form elicitation, so Google can ask
the user to approve sensitive actions. Use `/mcp/v1self` only as a fallback for
hosts without elicitation; Google says it returns only tools and results that
work without that approval step under default policy.

### Can a scheduled agent use the Sheets MCP server without a person present?

Partly. With a service account and domain-wide delegation, Google says
unattended integrations can run only actions that do not require interactive
approval. Sensitive calls still trigger approval prompts, so plan for a person
or keep that step out of the unattended path.

### Do external AI agents have to use the Sheets MCP server?

From February 1, 2027, Google's Workspace AI Tools Addendum requires external AI
agents to reach Workspace data, including Sheets, through Google's MCP servers
or the Workspace CLI rather than the REST APIs. Internal agentic use cases are
exempt.
