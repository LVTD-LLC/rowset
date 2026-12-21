---
title: "Excel MCP Server: Which Type to Use, Setup, and Limits"
description: "Excel MCP servers come in three types: file-based, desktop Excel automation, and Microsoft 365 cloud. How to pick one, set it up, and what each cannot do unattended."
published_at: 2026-12-20
updated_at: 2026-12-21
author: Rasul Kireev
keywords:
  - Excel MCP server
  - Excel MCP
  - MCP Excel
  - Microsoft Excel MCP
topics:
  - MCP
  - Excel
  - agent access
canonical_url: https://rowset.app/blog/excel-mcp-server
image: /static/vendors/images/logo.png
image_alt: Rowset logo
robots: index, follow
---

An Excel MCP server lets an AI agent such as Claude, Cursor, Codex, or GitHub
Copilot read and edit Excel workbooks through the Model Context Protocol. There
is no single official one. Microsoft's list of hosted MCP servers for Agent 365
includes Word, OneDrive, and SharePoint, but no Excel server. What you will
find instead are three kinds of server, and they behave very differently:

- **File-based servers** edit `.xlsx` files directly. They need no Excel and
  run on Windows, macOS, and Linux.
- **Desktop automation servers** drive the real Excel app on Windows. They can
  run Power Query, VBA, and PivotTable refreshes, but need a signed-in user's
  desktop.
- **Cloud servers** call the Microsoft Graph Excel API for workbooks stored in
  OneDrive for Business or SharePoint.

Pick by where the workbook lives and whether a person will be at the machine
when the agent runs. This guide covers that choice, setup for the most common
option, the limits that catch people out, and when a workbook is the wrong
place for agent data.

Sources: Microsoft's [Agent 365 MCP server
overview](https://learn.microsoft.com/en-us/microsoft-agent-365/tooling-servers-overview)
(updated November 19, 2026), [Working with Excel in Microsoft
Graph](https://learn.microsoft.com/en-us/graph/api/resources/excel?view=graph-rest-1.0),
the Graph [List worksheets](https://learn.microsoft.com/en-us/graph/api/workbook-list-worksheets?view=graph-rest-1.0)
permissions table, Microsoft's [Considerations for server-side Automation of
Office](https://support.microsoft.com/en-us/topic/considerations-for-server-side-automation-of-office-48bcfe93-8a89-47f1-0bce-017433ad79e2),
and the READMEs of
[haris-musa/excel-mcp-server](https://github.com/haris-musa/excel-mcp-server)
and [sbroenne/mcp-server-excel](https://github.com/sbroenne/mcp-server-excel),
all checked December 20, 2026. These projects change quickly, so recheck
anything you plan to depend on.

## Is there an official Microsoft Excel MCP server?

Not as of December 20, 2026. Microsoft's Agent 365 overview lists
Microsoft-hosted, workload-specific MCP servers for Copilot, Calendar, Mail,
SharePoint, OneDrive, Teams, User, and Word, plus a few infrastructure servers.
Excel is not on the list. Microsoft also says those workload servers are kept
for backward compatibility and points new projects to Work IQ MCP, a single
endpoint with generic tools across Microsoft 365 data.

So when you search for "Excel MCP server", the results are community projects
on GitHub, hosted integration vendors, and directory listings. Several of them
share near-identical names, so check the repository behind any listing before
you install it.

## The three types of Excel MCP server

| | File-based | Desktop Excel automation | Microsoft 365 cloud (Graph) |
|---|---|---|---|
| Example | [haris-musa/excel-mcp-server](https://github.com/haris-musa/excel-mcp-server) | [sbroenne/mcp-server-excel](https://github.com/sbroenne/mcp-server-excel) | Your own server, or a hosted connector that uses Graph |
| How it reaches Excel | Reads and writes the `.xlsx` file | The Excel desktop app's COM API | Microsoft Graph Excel REST API |
| Needs Excel installed | No | Yes, Excel 2016 or later | No, but the file must be in OneDrive for Business or SharePoint |
| Operating system | Windows, macOS, Linux | Windows only | Any |
| Power Query, VBA execution, Data Model | No. Reads VBA; never runs macros | Yes | No |
| Runs without a person at the machine | Yes | Not supported by Microsoft | Only with a delegated user token |
| Typical risk | Agent edits the wrong file or folder | A modal dialog hangs the session | Token expiry and permission scope |

### File-based servers

A file-based server opens the workbook as a file and edits it without Excel.
`haris-musa/excel-mcp-server`, for example, is built on openpyxl, is MIT
licensed, and runs on Windows, macOS, and Linux. Its README says it calculates
formulas with a built-in engine of 479 functions, so reads return values even
for files Excel never opened, and it can create charts, PivotTables that Excel
refreshes, tables, conditional formatting, and data validation. It reads VBA in
`.xlsm` files, writes VBA only with `--allow-vba-write`, and never runs macros.

This is the right default for coding agents, CI jobs, and anything running on a
server or a Mac, because nothing depends on a desktop session.

### Desktop Excel automation servers

A desktop server controls the real Excel application. `sbroenne/mcp-server-excel`
drives Excel through its COM API and lists 64 MCP tools covering Power Query,
DAX, VBA, Python in Excel, PivotTables, and charts. Because Excel does the
work, you can watch the workbook change and keep editing it yourself.

The README is clear about the limits: it requires Windows, Excel 2016 or later,
and an interactive desktop, and it is not meant for Linux, macOS, or
server-side batch processing. That matches Microsoft's own position. Microsoft
says it "does not currently recommend, and does not support, Automation of
Microsoft Office applications from any unattended, non-interactive client
application," and notes that a modal dialog on a non-interactive desktop cannot
be dismissed, so the thread hangs. Microsoft counts code started by Task
Scheduler under the SYSTEM account as server-side too.

Use this type when a person is at the machine and the task needs features only
Excel has, such as refreshing a Power Query connection or running an existing
macro.

### Microsoft 365 cloud servers

A cloud server calls the Microsoft Graph Excel API, which can read and modify
workbooks stored in OneDrive for Business, a SharePoint site, or a group drive.
If you consider a hosted Excel connector, ask which API it uses. Facts from
Microsoft's Graph documentation that shape what Graph-based servers can do:

- **Only `.xlsx`-style files.** The Excel REST API supports Office Open XML
  workbooks. `.xls` files are not supported.
- **Business storage.** Microsoft's Excel overview says only files on the
  business platform are supported by the Excel REST APIs, not consumer
  OneDrive.
- **No app-only access.** For workbook operations such as listing worksheets,
  the permissions table lists delegated `Files.ReadWrite` and marks
  application permissions as not supported. A background agent therefore acts
  as a signed-in user, with a refresh token, rather than as a daemon with its
  own identity.
- **Sessions expire.** A persistent session typically expires after about five
  minutes of inactivity, a non-persistent one after about seven. An expired
  session returns `404`, so the server has to create a new one and retry.
- **Big ranges fail.** Microsoft recommends reading and writing large ranges in
  smaller chunks, because very large requests can error out.

Use this type when the workbook already lives in Microsoft 365 and people keep
working in it there.

## Which one should you use?

Answer two questions.

**Where is the workbook?**

- A file on disk or in a repository: file-based.
- In OneDrive for Business or SharePoint, edited by colleagues: cloud.
- On a Windows PC, with Power Query or macros that must run: desktop.

**Will a person be there when the agent runs?**

- Yes: any type works.
- No, it runs on a schedule or in CI: file-based, or cloud with a delegated
  token that you refresh. Do not schedule desktop Excel automation.

If both answers point different ways, for example a SharePoint workbook that
also needs a Power Query refresh, split the job. Let a person or a supported
Microsoft 365 feature do the Excel-only step, and let the agent handle the rest.

## Set up a file-based Excel MCP server

This is the setup most people need. The commands below come from the
`haris-musa/excel-mcp-server` README and need
[uv](https://docs.astral.sh/uv/getting-started/installation/). Replace
`/path/to/workbooks` with the one folder the agent may touch.

Claude Code:

```bash
claude mcp add excel --scope user -- uvx excel-mcp-server stdio --allow-dir /path/to/workbooks
```

OpenAI Codex:

```bash
codex mcp add excel -- uvx excel-mcp-server stdio --allow-dir /path/to/workbooks
```

Cursor and most clients that use an `mcpServers` config:

```json
{
  "mcpServers": {
    "excel": {
      "command": "uvx",
      "args": ["excel-mcp-server", "stdio", "--allow-dir", "/path/to/workbooks"]
    }
  }
}
```

VS Code with GitHub Copilot uses a `servers` key in `.vscode/mcp.json` instead,
with `"type": "stdio"` and the same command and arguments. Claude Desktop users
can install the `.mcpb` bundle from the project's latest release, which asks
which folder the server may use.

Three options are worth setting from the start:

- **`--allow-dir`.** Without it, any absolute path to an Excel file works. With
  it, the server only opens workbooks inside that folder and its subfolders.
- **`--read-only`.** Use it for agents that only analyze or summarize. It also
  disables the VBA-writing tools.
- **`--tools`.** Offer only the tool areas the task needs, for example
  `--tools data,charts`, so the tool list uses less of the model's context.

To share the server over HTTP instead of stdio, the README shows
`uvx excel-mcp-server streamable-http`, which listens on localhost by default.
If you bind it to another address, set a bearer token with
`EXCEL_MCP_AUTH_TOKEN`.

### Test it

Copy a workbook into the allowed folder and ask the agent to list its sheets,
then read a small range. Only after that read matches what you see in Excel,
ask for a write to a scratch sheet, and open the file to check it.

## Limits to plan around

**Per-call size limits.** The file-based server above processes at most 100,000
cells per call by default (`--max-cells`) and returns large reads in pages.
Ask the agent for a specific range instead of a whole sheet.

**Concurrent edits.** A file-based server edits the file, not a live session.
If a person has the same workbook open, or a sync client is uploading it, you
can end up with conflicting copies. Give the agent its own copy, or keep a
clear rule about who writes when.

**Macros.** File-based servers do not run VBA. If a workflow depends on a
macro, that step needs desktop Excel and a person present.

**Untrusted content.** Text in a cell can contain instructions aimed at the
agent. Treat workbooks from outside your team as untrusted input, keep
`--allow-dir` narrow, use `--read-only` where you can, and review writes before
anyone relies on them.

## When a workbook is the wrong backend

An Excel MCP server is the right tool when people already work in the workbook
and the agent helps: building a summary tab, cleaning a column, adding a chart
for a report.

It is a weaker fit when the agent is the main writer of operational records
that other agents and people depend on. A workbook addresses data by sheet and
cell, has no required unique key per row, and lets anyone with the file sort or
delete rows under the agent. You end up building record identity, conflict
checks, and change history around the grid. Graph adds short sessions and
user-delegated tokens on top.

[Rowset](/) is built for that second case. Each dataset has a required unique
index column, so an agent reads and updates rows by business key rather than by
cell address. Dataset instructions and a semantic column schema travel with the
data, and agents connect through [hosted MCP](/docs/connect-mcp) or the
[Dataset API](/docs/dataset-api) with a bearer API key scoped to Read, Read +
write, or Admin. When someone needs a spreadsheet, export the dataset as XLSX;
CSV, JSONL, and SQLite exports are available too. Rowset has no formulas,
charts, PivotTables, or macros, so keep Excel for that work.

A common pattern is to use both: the agent keeps durable records in a dataset
and exports or writes a summary to the workbook people already read. For the
trade-offs between spreadsheet tools and databases for agent work, see
[spreadsheet or database for AI agents](/blog/spreadsheet-database-for-ai-agents).
If your team uses Google Sheets, see the [Google Sheets MCP server
guide](/blog/google-sheets-mcp-server); for Airtable, see the [Airtable MCP
server guide](/blog/airtable-mcp-server).

## FAQ

### Is there an official Excel MCP server from Microsoft?

No. As of December 20, 2026, Microsoft's list of hosted MCP servers for Agent
365 includes Word, OneDrive, and SharePoint but no Excel server. Excel MCP
servers are community projects or third-party hosted connectors.

### Do I need Excel installed to use an Excel MCP server?

Only for desktop automation servers, which drive the real Excel app on Windows.
File-based servers edit `.xlsx` files directly, and cloud servers use the
Microsoft Graph API, so neither needs Excel on the machine.

### Can an Excel MCP server run macros or refresh Power Query?

Only a desktop automation server can, because those features run inside Excel
itself. It needs Windows, Excel 2016 or later, and an interactive desktop.
File-based servers can read VBA code but do not run it.

### Can a scheduled agent use an Excel MCP server unattended?

A file-based server can. A cloud server can if it holds a delegated user token
it can refresh, because the Graph Excel API does not support application-only
permissions for workbook operations. Microsoft does not support unattended
automation of desktop Excel.

### Does an Excel MCP server work with files in personal OneDrive?

A file-based server works with any file it can reach on disk, including a
synced folder. For cloud servers using Microsoft Graph, Microsoft's Excel
overview says only workbooks in business storage, OneDrive for Business and
SharePoint, are supported by the Excel REST APIs.
