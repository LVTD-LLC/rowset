---
title: "Airtable MCP Server: Setup, Permissions, and Limits"
description: "How to connect Claude, ChatGPT, Cursor, or Codex to Airtable's official MCP server, which scopes keep an agent read-only, which tools can delete data, and the limits to plan around."
published_at: 2026-12-21
updated_at: 2026-12-21
author: Rasul Kireev
keywords:
  - Airtable MCP server
  - Airtable MCP
  - MCP Airtable
  - Airtable MCP setup
topics:
  - MCP
  - Airtable
  - agent access
canonical_url: https://rowset.app/blog/airtable-mcp-server
image: /static/vendors/images/logo.png
image_alt: Rowset logo
robots: index, follow
---

Airtable has an official MCP server. It is a hosted endpoint at
`https://mcp.airtable.com/mcp`, it is available on all Airtable plans, and
Airtable says it costs nothing extra. Connect Claude, ChatGPT, Cursor, Codex, or
any client that supports remote MCP over Streamable HTTP, sign in with OAuth or
a personal access token, and the agent can read records, create and update
them, change schema, build interface pages, and draft automations.

Most of the setup is one step. The part worth slowing down for is what the agent
is allowed to do once it connects. The server exposes tools that delete
records, tables, and interfaces, and its permissions follow your Airtable role.
An agent signed in as a base creator can do everything that creator can.

This guide covers setup for the common clients, the scopes that keep an agent
read-only, which tools change or delete data, the limits that catch people out,
the community server you will also find in search results, and when Airtable is
the wrong place for data an agent owns.

Sources: Airtable's [MCP server
overview](https://airtable.com/developers/agents/mcp/getting-started), [tools
reference](https://airtable.com/developers/agents/mcp/tools), [setup for other
clients](https://airtable.com/developers/agents/mcp/other), the support article
[Using the Airtable MCP
server](https://support.airtable.com/articles/9897799762-using-the-airtable-mcp-server),
the [Web API rate limits](https://airtable.com/developers/web/api/rate-limits),
and the README of
[domdomegg/airtable-mcp-server](https://github.com/domdomegg/airtable-mcp-server),
all checked December 21, 2026. Airtable notes that tool names, behaviors, and
capabilities may change, so recheck anything you plan to depend on.

## Official server or community server?

Search results mix two different things under the same name.

| | Airtable's official server | Community server (domdomegg) |
|---|---|---|
| Where it runs | Hosted by Airtable at `mcp.airtable.com/mcp` | On your machine, started with `npx` |
| Sign-in | OAuth, a static OAuth client, or a personal access token | Personal access token in `AIRTABLE_API_KEY` |
| What it covers | Records, schema, bases, interfaces, forms, automations | Records, tables, fields, comments |
| Interface-only users | Can work through supported interface pages, as page settings allow | No; it uses base access |
| Updates | Maintained by Airtable; tools may change | Maintained by the project |

The official server is the default choice for most people. The community server
is useful when you want a small, local tool set you can read in full, or when
your client cannot do remote MCP. Its README warns that its optional HTTP mode
has no built-in authentication and that binding to localhost does not protect it
from DNS rebinding in a browser, so keep it on stdio unless you add your own
authentication.

## Set up the official Airtable MCP server

### Claude, ChatGPT, and Gemini

Airtable lists pre-built connectors for Claude, ChatGPT, and Google Gemini, plus
an admin setup for Gemini Enterprise. Add the Airtable connector from the
client's connector or app directory, then complete the OAuth flow. During
sign-in you choose which bases, apps, and workspaces the connection can reach.

### Claude Code

Airtable's recommended command is:

```bash
claude mcp add --transport http airtable https://mcp.airtable.com/mcp
```

Then run `/mcp` inside Claude Code to authenticate in the browser. Airtable also
publishes a Claude Code plugin that does the same setup.

### Cursor, Codex, and other clients

Any MCP client that supports Streamable HTTP can connect. Most clients read a
JSON config with an `mcpServers` block:

```json
{
  "mcpServers": {
    "airtable": {
      "type": "http",
      "url": "https://mcp.airtable.com/mcp"
    }
  }
}
```

By default the client registers itself through Dynamic Client Registration
(DCR) and opens a browser OAuth flow. If authorization fails with "invalid
client_id or mismatched redirect_uri", Airtable says the client probably tried a
different registration method. Its documented fix for Codex CLI is:

```bash
codex mcp login airtable --oauth-client-registration dcr
```

Airtable notes that workaround was reported against Codex CLI 0.166.0 on macOS.
In other clients, look for a setting that selects DCR, or use a personal access
token instead.

### Personal access token setup

For scripts, CLIs, and server-side agents, Airtable recommends a personal
access token (PAT). Create one at
[airtable.com/create/tokens](https://airtable.com/create/tokens), store it in an
environment variable such as `AIRTABLE_PAT`, and send it as a header:

```json
{
  "mcpServers": {
    "airtable": {
      "type": "http",
      "url": "https://mcp.airtable.com/mcp",
      "headers": {
        "Authorization": "Bearer ${AIRTABLE_PAT}"
      }
    }
  }
}
```

How a config file references environment variables varies by client, so check
your client's documentation. Never paste the token itself into a shared config
or repository.

## Permissions: what the agent can actually do

Two things decide what an agent can do through the official server: the scopes
on its token or OAuth client, and your role in Airtable.

**Scopes.** Airtable's full scope set for the MCP server is:

```
data.records:read
data.records:write
schema.bases:read
schema.bases:write
data.recordComments:read
data.recordComments:write
workspacesAndBases:read
```

For a read-only connection, Airtable says to include only these four:

```
data.records:read
schema.bases:read
data.recordComments:read
workspacesAndBases:read
```

That is the one boundary Airtable documents for stopping an agent from
creating, updating, or deleting records. If an agent only needs to answer
questions or build reports, start there and add write scopes later.

**Roles.** MCP permissions mirror your Airtable permissions:

- **Owner or Creator** can change base schema and records. Workspace owners and
  creators can also create new bases.
- **Editor** can create and update records, but not change schema.
- **Commenter or Read-only** can read data only.
- **Interface-only users** can work only with the data and actions their
  interface pages expose.

**Bases.** An OAuth connection reaches only the bases, apps, and workspaces you
picked during sign-in. You can change that list, or remove the connection, from
your profile under Integrations, then Third-party integrations.

Enterprise admins may need to allowlist the integration first: Admin Panel,
Settings, Integrations & development, Third party integration allowlist. Airtable
also mentions service accounts for read-only setups.

## Which tools change or delete data

The tools reference lists dozens of tools. Most read data. These are the ones to
think about before you hand an agent write scopes:

| Area | Tools that write | Tools that delete |
|---|---|---|
| Records | `create_records_for_table`, `update_records_for_table`, `submit_form` | `delete_records_for_table` |
| Tables and fields | `create_table`, `update_table`, `create_field`, `update_field` | `delete_table`, which removes the table with its records, fields, and views |
| Interfaces | `create_interface`, `create_page`, `update_page`, custom element tools | `delete_interface`, `delete_page` |
| Automations | `create_automation`, `update_automation` | `delete_automation`, only for automations that are off |
| Bases | `create_base` | none listed |

There is also a `revert_action` tool that reverts an eligible earlier mutation
by its action ID. It is useful as a recovery step, but the docs do not say which
mutations are eligible, so do not treat it as a backup.

A few safety limits are built in. Automations created or updated through MCP
are saved as drafts and stay off until a person turns them on in the Airtable UI,
and an automation that is on must be turned off in the UI before it can be
deleted. Automations with a Script action cannot be created or edited through
MCP. `update_field` can rename a field or change a formula but cannot change a
field's type or its select choices.

If your client can disable individual tools, turn off the delete tools for
agents that do not need them. On interface pages, a base owner can leave
"Delete records inline" off so an interface-only agent cannot delete records.

## Limits to plan around

**Rate limits.** MCP calls use Airtable's public API and count against its rate
limits: 5 requests per second per base, and 50 requests per second for all
traffic from one user's or service account's personal access tokens. Over the
limit, the API returns `429` and you wait 30 seconds before requests succeed
again. Agents often call discovery tools first, listing bases, reading schema,
and sampling records, so a single question can use several requests.

**Batch size.** Creating records is limited to 10 records per request. Importing
500 rows is at least 50 create calls, and at 5 requests per second per base that
is time the agent spends waiting, plus retries after any `429`.

**Base limits.** Records created through MCP count against your plan's base
record limits, the same as records added by hand.

**Interface pages.** Read tools support most, but not all, interface page
layouts. When a layout is not supported, the request fails and the agent may
report that no matching records were found rather than that the page type is
unsupported. MCP also cannot add interface filters such as a current-user
filter.

**Development apps.** Calls to the development base of a managed app return a
`403`. Installed child bases work normally.

**Untrusted content.** Text in a record or form submission can contain
instructions aimed at the agent. Treat data from outside your team as untrusted,
keep scopes narrow, and review writes before people rely on them.

### Test it

After connecting, ask the agent to list the bases it can see and read the schema
of one table. Then read a few records and compare them with the Airtable UI.
Only after that matches, ask for a write to a test table, and check the result
in Airtable.

## When Airtable is the wrong backend for agent data

Airtable's MCP server is a strong choice when people already run a base and the
agent helps them: answering questions about a CRM, filling in a field, drafting
an automation, or building an interface page for the team.

It is a weaker fit when the agent is the main writer of records that other
agents and scripts depend on. Airtable identifies records by internal record
IDs, does not require a unique business key on each row, and lets people rename
fields, change types, and reshape views under the agent. A workflow that
upserts thousands of rows also runs into the 10-records-per-create limit and the
per-base rate limit.

[Rowset](/) is built for that second case. Each dataset has a required unique
index column, such as `sku`, `email`, or `external_id`, so an agent reads and
updates rows by business key. Dataset instructions and a semantic column schema
travel with the data, and agents connect through [hosted MCP](/docs/connect-mcp)
or the [Dataset API](/docs/dataset-api). When someone needs the data elsewhere,
export it as CSV, JSONL, XLSX, SQLite, or Parquet.

Airtable wins on some things that matter here. Its tokens and OAuth connections
can be limited to chosen bases, while Rowset API keys are account-wide, and a
Read + write Rowset key can delete rows and archive datasets. Airtable also has
interfaces, forms, views, and automations that Rowset does not. If people work
in the data every day, keep it in Airtable.

A common pattern is to use both: keep the team's app in Airtable and give the
agent its own dataset for the records it owns. For a side-by-side comparison,
see [Rowset vs Airtable](/vs/airtable). If your team works in spreadsheets, see
the [Google Sheets MCP server guide](/blog/google-sheets-mcp-server) or the
[Excel MCP server guide](/blog/excel-mcp-server).

## FAQ

### Does Airtable have an official MCP server?

Yes. Airtable hosts an official MCP server at `https://mcp.airtable.com/mcp`. It
works with Claude, ChatGPT, Gemini, Claude Code, Cursor, Codex, and other
clients that support remote MCP over Streamable HTTP.

### Is the Airtable MCP server free?

Airtable says the MCP server is available on all plans with no additional
charge. Its calls count against Airtable's API rate limits, and records it
creates count against your base record limits.

### How do I make the Airtable MCP server read-only?

Use a personal access token or OAuth client with only `data.records:read`,
`schema.bases:read`, `data.recordComments:read`, and `workspacesAndBases:read`.
Airtable documents that set as the read-only configuration. A Commenter or
Read-only role in a base also limits the agent to reading that base.

### Can the Airtable MCP server delete data?

Yes, with write scopes and enough permission. The tools reference includes
`delete_records_for_table`, `delete_table`, `delete_interface`, `delete_page`,
and `delete_automation` for automations that are off. Use read-only scopes or
disable those tools in your client when the agent does not need them.

### What are the Airtable MCP server rate limits?

The same as the Airtable Web API: 5 requests per second per base and 50 requests
per second across one user's personal access tokens. Exceeding them returns a
`429`, and you wait 30 seconds. Record creation is limited to 10 records per
request.
