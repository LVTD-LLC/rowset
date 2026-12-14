---
title: "Dataset API for AI Agents: REST Reference"
description: Create private datasets and manage rows with Rowset's REST API. Find bearer-key authentication, stable-index lookups, search, exports, and read-only previews.
updated_at: 2026-12-01
keywords: Rowset API, dataset API, CSV API, JSONL API, XLSX API, SQLite API, REST endpoints
---

# Dataset API

Rowset's Dataset API gives trusted AI agents, scripts, and apps REST access to
private structured datasets. Create datasets, read and update rows by stable
index, search data, and export snapshots over HTTP. Private requests require a
bearer API key; optional public previews use separate read-only endpoints.

This reference covers authentication, dataset and row operations, schema changes,
exports, and public preview settings. Start with [Authentication](#authentication)
and the [Base URL](#base-url), then [create a dataset](#create-a-dataset).

For the product-level concept behind these endpoints, read [What is an
agent-managed dataset?](/blog/agent-managed-datasets). It explains why stable
row identity, schema context, instructions, and authenticated writes matter for
AI-agent workflows.
If you are handing REST access to an agent for the first time, use
[How to connect an AI agent to the Rowset Dataset API](/blog/connect-ai-agent-to-dataset-api)
as the setup checklist before creating production rows.

If you are comparing generic "dataset API" options, Rowset is intentionally
narrow: it gives trusted agents an authenticated row store with stable indexes,
schema context, dataset instructions, metadata, search, exports, and optional
read-only previews. It is not a public spreadsheet embed or a replacement for a
full application database. Use the REST API when a script or app already speaks
HTTP; use [Connect over MCP](/docs/connect-mcp) when an agent can
discover tools and schemas directly. If you are deciding whether an agent should connect directly
to a database or use Rowset as a private dataset layer, read
[MCP database servers: options by database and when to use Rowset](/docs/database-mcp-server).

<h2 id="authentication" style="scroll-margin-top: 5rem">Authentication</h2>

Send the API key as a bearer token for every private API request:

```http
Authorization: Bearer {{ api_key_placeholder }}
```

Query-string keys and alternate API-key headers are rejected. Keep API keys
private. Copy your real key from Settings or the dashboard agent prompt only
when you are configuring a trusted client.

<h2 id="base-url" style="scroll-margin-top: 5rem">Base URL</h2>

```text
{{ api_base_url }}
```

If you use a self-hosted instance, replace this value with the public URL you
expose for its REST API, including the `/api` path. Use a key created on the
same instance. See the [API overview](/docs/api-overview) for authentication
details.

Replace `{dataset_key}` with the dataset key from the dataset page or from the create-dataset response.

## Read a public dataset without an API key

Enabled public datasets have separate read-only endpoints for applications and
AI agents. Replace `{public_key}` with the key from the public preview URL.

Read safe public metadata:

```http
GET {{ api_base_url }}/public/datasets/{public_key}
```

Read a page of rows:

```http
GET {{ api_base_url }}/public/datasets/{public_key}/rows?limit=500&offset=0
```

For a password-protected dataset, send the public password on every request:

```http
GET {{ api_base_url }}/public/datasets/{public_key}/rows?limit=500&offset=0
X-Rowset-Public-Password: optional-public-password
```

Omit the header when the dataset is not password protected. Never put the
public password in the URL or query string.

To retrieve every row:

1. Start with `offset=0` and a `limit` up to 500.
2. Append every item in `rows` to the local result.
3. If `has_more` is `true`, increase `offset` by the number of rows returned.
4. Repeat until `has_more` is `false`.

The rows endpoint also accepts `query`, JSON-object `filters`, `sort`, and
`direction`, using the same semantics as authenticated row listing. Public
responses omit the private dataset key, owner and project context, internal
instructions and metadata, relationships, asset metadata, and authenticated
asset URLs.

Public access is read-only. Use bearer-key authentication for private reads,
row lookup, exports, assets, relationships, and every write operation.

<h2 id="create-a-dataset" style="scroll-margin-top: 5rem">Create a dataset</h2>

```http
POST {{ api_base_url }}/datasets
Content-Type: application/json
```

Send a dataset name plus `headers`, `rows`, or both. Initial creation accepts up to 1,000 rows; add more rows afterward with the row create endpoint. If `index_column` is omitted, Rowset adds a generated `rowset_id` column so the dataset is ready to use immediately. Rowset infers column types from supplied rows; pass `column_types` to override them or add column descriptions for agents.

Use `description`, `instructions`, and `metadata` when an agent should remember
how to use the dataset. For example, a task board can store status rules,
priority conventions, or review steps in dataset metadata instead of requiring
the user to explain them on every run.
For a reusable pattern, read [how to structure dataset instructions for AI
agents](/blog/structure-dataset-instructions-ai-agents).

To create the dataset inside an existing project, include `project_key`. To place
it inside a project section, include both `project_key` and `section_key`. Omit
both fields to leave the dataset ungrouped.

```json
{
  "name": "Products",
  "description": "Supplier catalog for the agent-managed store",
  "instructions": "Keep sku stable. Treat price as USD unless a row says otherwise.",
  "metadata": {
    "workflow": {
      "status_values": ["draft", "active", "retired"],
      "default_status": "draft"
    }
  },
  "project_key": "{project_key}",
  "section_key": "{section_key}",
  "headers": ["sku", "name", "price"],
  "index_column": "sku",
  "column_types": {
    "sku": {
      "type": "text",
      "description": "Stable supplier SKU used for row lookup"
    },
    "name": "text",
    "price": {
      "type": "currency",
      "description": "Current retail price in USD"
    }
  },
  "rows": [
    {"sku": "A-1", "name": "Adapter", "price": "19.99"}
  ]
}
```

The response includes `dataset.key`; use that key with the row endpoints below. It also returns `column_schema`, including any column descriptions, so agents can keep that context while reading or updating rows.

For agent-managed workflows, prefer a real business key for `index_column` when
one exists: `email` for a personal CRM, `task_id` for an agent task board,
`feedback_id` for feedback triage, or `sku` for a catalog. Stable index values
let agents patch rows by meaning instead of depending on opaque row ids. If you
are choosing this field for the first time, use the
[index-column decision guide](/blog/choose-index-column-agent-rows) before
creating production rows.

Choice columns are experimental. Use them when an agent should keep a text value
inside a fixed set:

```json
{
  "column_types": {
    "status": {
      "type": "choice",
      "description": "Current workflow state for the task",
      "choices": ["Ready to do", "Doing", "Done"]
    }
  }
}
```

Choice cells can be blank. Non-blank row values must match one of the configured
choices exactly.

Reference columns store canonical Rowset keys for objects in the same account.
Use `target: "dataset"` when the cell points at another dataset, or
`target: "project"` when it points at a project:

```json
{
  "column_types": {
    "source_dataset": {
      "type": "reference",
      "target": "dataset"
    },
    "owning_project": {
      "type": "reference",
      "target": "project"
    }
  }
}
```

Reference cells can be blank. Non-blank values must be an owned Rowset key or
matching Rowset URL; Rowset stores the canonical key.

Image columns store private image assets. Create the column with type `image`,
leave image cells blank during row writes, then attach the image with the image
asset endpoint:

```json
{
  "headers": ["sku", "name", "photo"],
  "index_column": "sku",
  "column_types": {
    "sku": "text",
    "name": "text",
    "photo": {
      "type": "image",
      "description": "Primary product photo"
    }
  },
  "rows": [
    {"sku": "A-1", "name": "Adapter", "photo": ""}
  ]
}
```

## Find datasets

```http
GET {{ api_base_url }}/datasets?query=feature&project_key=3efc2ad0-8d28-44bc-a554-cb3eab89f45a
```

The dataset list endpoint accepts filters for `query`, `project_key`,
`section_key`, `header_contains`, and `updated_after`. `query` matches dataset
name, description, instructions, project text, and section text.
`header_contains` should be an exact header name. `updated_after` accepts an ISO
8601 date or datetime; values without a timezone offset, including bare dates,
are interpreted as UTC. For example, `2026-06-01` is treated as
`2026-06-01T00:00:00Z`. Use these filters when an agent needs to find the right
dataset before reading rows or making updates.

List results are compact discovery cards: dataset key, name, description,
project and section references, column and row counts, and update/archive
timestamps. They deliberately omit headers, semantic schema, instructions,
metadata, index settings, and public-preview configuration. After selecting a
dataset, inspect it with the endpoint below before operating on rows.

Authenticated dataset, project, section, and row collections return 10 items by
default. Pass `limit` explicitly to request up to 100 items, and advance
`offset` by the number returned while `has_more` is `true`.

Project detail omits sections. Use the project-sections endpoint to page through
them independently.

## Inspect a dataset

```http
GET {{ api_base_url }}/datasets/{dataset_key}
```

Use this before row work when a client needs the dataset headers, index column,
semantic column schema, project context, persistent instructions, relationship
summaries, and reference metadata without fetching rows. If you are setting
up REST access, [verify a first private read with a Read key](/blog/connect-ai-agent-to-dataset-api#verify-the-first-private-read)
before giving an agent write access.

## List archived datasets

```http
GET {{ api_base_url }}/datasets/archived
```

Returns archived dataset cards for the authenticated profile with the same
compact shape as the normal dataset list. Use this when you need to find a
dataset key before restoring it. Preview-only archived drafts are omitted.

## List rows

```http
GET {{ api_base_url }}/datasets/{dataset_key}/rows
```

Returns one page, not necessarily the whole dataset. Use `limit` (up to 500)
and `offset` to retrieve more. This example reads the first two rows:

```http
GET {{ api_base_url }}/datasets/{dataset_key}/rows?limit=2&offset=0
Authorization: Bearer {{ api_key_placeholder }}
```

The response separates three counts:

| Value | Meaning |
| --- | --- |
| `rows.length` | Rows returned in this response |
| `count` | Rows matching the current query and filters, across all pages |
| `total_count` | All rows in the dataset before filtering |

For an unchanged five-row dataset with no filters, the first response has two
items in `rows`, `count=5`, `total_count=5`, and `has_more=true`. Request
`offset=2`, then `offset=4`, keeping `limit=2`. The final page contains one row
and has `has_more=false`. These numbers illustrate pagination; they are not
measurements from a user's dataset.

Start at `offset=0`, process `rows`, and increase the offset by **the number of
rows returned**, not by `count`. Continue only while `has_more` is true. Treat
an empty page with `has_more=true` as an error to investigate, rather than
retrying the same offset forever.

Keep `query`, `filters`, `sort`, and `direction` unchanged between requests.
Offset pagination is not a snapshot: concurrent writes can change which rows
appear on later pages. For a completeness-sensitive read, coordinate a pause in
writes and reconcile records by their stable index.

Pass `filters` as a URL-encoded JSON object using your HTTP client's query
parameter encoder. Ordinary text-column filters use case-insensitive substring
matching, not equality. To retrieve one known record exactly, use
[Get a row by index](#get-a-row-by-index) instead of a text filter.

For the MCP equivalent and row-editing workflow, see
[Work with rows](/docs/work-with-rows). This example matches the hosted REST
row-list contract checked on October 16, 2026; inspect your instance's
[generated API reference](/api/docs) when using a different self-hosted revision.

## Search rows across datasets

```http
POST {{ api_base_url }}/search
Content-Type: application/json
```

Search rows across the authenticated profile with hybrid vector and lexical
retrieval when vector search is enabled. Use this when the relevant dataset is
unknown or when multiple datasets may contain the answer.

```json
{
  "query": "which renewal risks need legal review?",
  "filters": {"status": "Ready"},
  "project_key": "3efc2ad0-8d28-44bc-a554-cb3eab89f45a",
  "archived": false,
  "sort": "rank",
  "limit": 10
}
```

Row filters apply only to datasets that contain those headers. Dataset filters
can restrict by `dataset_key`, `project_key`, `section_key`, and `archived`.
Each result includes the dataset, canonical row, and match metadata.

## Search rows in one dataset

```http
POST {{ api_base_url }}/datasets/{dataset_key}/search
Content-Type: application/json
```

Search one active dataset with hybrid vector and lexical retrieval when vector
search is enabled. Use this when you already know the dataset key. Rowset
returns ranked results hydrated from canonical rows; the vector database is only
a retrieval index.

```json
{
  "query": "stale vectors",
  "filters": {"status": "Ready"},
  "limit": 10
}
```

Each result includes the row plus match metadata such as `source`,
`vector_rank`, `lexical_rank`, `vector_score`, `point_id`, `chunk_index`,
`content_hash`, and a short `snippet`.

<h2 id="get-a-row-by-index" style="scroll-margin-top: 5rem">Get a row by index</h2>

```http
GET {{ api_base_url }}/datasets/{dataset_key}/rows/by-index?index_value={index_value}
```

Use this when you already know the value of the dataset's index column, such
as a `sku`, `email`, `slug`, or `external_id`. Inspect the dataset first to
confirm `index_column`; an email is not a lookup key just because an `email`
column exists. For a generated index, use the returned `rowset_id` value.

Pass the literal stored value through your HTTP client's query-parameter
encoder. For example, in a fictional dataset indexed by `email`, this request
looks up `buyer+ops@example.com` without turning the plus sign into a space:

```bash
curl --get '{{ api_base_url }}/datasets/{dataset_key}/rows/by-index' \
  --header "Authorization: Bearer $ROWSET_API_KEY" \
  --data-urlencode 'index_value=buyer+ops@example.com'
```

Set `ROWSET_API_KEY` in your trusted local environment and replace
`{dataset_key}` before running it. Do not paste a real key into shared examples
or logs. The encoded query value for this example is
`buyer%2Bops%40example.com`; do not pre-encode it before passing it to
`--data-urlencode`, which would encode the percent signs again. See the
[curl query-encoding reference](https://curl.se/docs/manpage.html#--data-urlencode)
for the command's encoding behavior.

A successful response contains one canonical record in `row`, including
`row.id`, `row.index_value`, and `row.data`. Check that the returned index is the
one you intended before using the row in a later write. This lookup does not
use the substring matching of ordinary text filters or the ranked results of
hybrid search.

A missing row returns `404`; it does not return an empty `rows` list or create a
record. Check the instance, dataset key, index column, literal value, and query
encoding before deciding that a new row is needed. Keep creation as a separate,
explicit write rather than treating every failed read as permission to insert.
For the broader identity decision, read
[how to choose an index column](/blog/choose-index-column-agent-rows).

This example follows the hosted REST lookup implementation checked on
November 6, 2026. A GET lookup does not change the stored row.

## Create a row

```http
POST {{ api_base_url }}/datasets/{dataset_key}/rows
Content-Type: application/json
```

Send JSON where keys match the dataset headers.

## Update a row

```http
PATCH {{ api_base_url }}/datasets/{dataset_key}/rows/{row_id}
Content-Type: application/json
```

Use row ids for updates when you already have the Rowset row id from a list or lookup response.

## Update a row by index

```http
PATCH {{ api_base_url }}/datasets/{dataset_key}/rows/by-index?index_value={index_value}
Content-Type: application/json
```

Use this when your workflow has the dataset's stable index value but not the internal Rowset row id.

## Link datasets

Create a relationship when one dataset column stores another dataset row's index
value. This is useful for simple foreign-key-style workflows such as CRM
messages pointing at people.

```http
POST {{ api_base_url }}/datasets/{dataset_key}/relationships
Content-Type: application/json
```

```json
{
  "name": "Message person",
  "source_column": "person_id",
  "target_dataset_key": "{people_dataset_key}",
  "enforce_integrity": true
}
```

With `enforce_integrity` enabled, non-blank source values must match an existing
target row index when rows are created or updated. Blank values are allowed.

List relationships where a dataset is the source:

```http
GET {{ api_base_url }}/datasets/{dataset_key}/relationships
```

Resolve one source row through a relationship:

```http
GET {{ api_base_url }}/datasets/{dataset_key}/relationships/{relationship_key}/resolve?source_index_value={source_index_value}
```

Delete the relationship definition without changing row data:

```http
DELETE {{ api_base_url }}/datasets/{dataset_key}/relationships/{relationship_key}
```

## Update column types

```http
PATCH {{ api_base_url }}/datasets/{dataset_key}/column-types
Content-Type: application/json
```

Updates semantic column metadata without changing stored row values.

```json
{
  "column_types": {
    "sku": "text",
    "status": {
      "type": "choice",
      "description": "Current workflow state for the task",
      "choices": ["Ready to do", "Doing", "Done"]
    },
    "topics": "tags",
    "price": "currency",
    "updated_at": "datetime"
  }
}
```

Supported types are `text`, `tags`, `choice`, `integer`, `number`, `currency`,
`boolean`, `date`, `datetime`, `email`, `url`, `reference`, `image`, `audio`, and
`calculated`. Tags values remain ordinary comma-separated strings in requests
and responses; Rowset only splits nonblank segments into pills for UI display. Pass a metadata
object when a column needs `description`, when a `choice` column needs `type`
and `choices`, when a `reference` column needs `target`, or when an `image`
column needs a description. Reference targets can be `dataset` or `project`.
Updating an existing column to `choice` fails if
stored values are outside the allowed choices. Updating an existing column to
`image` fails unless stored values are blank or existing Rowset asset
references.

Formula columns are read-only values evaluated from each row when data is read,
filtered, sorted, or exported. Update an existing formula column with the same
`column_types` envelope:

```json
{
  "column_types": {
    "next_contact": {
      "type": "calculated",
      "calculation": "formula",
      "result_type": "date",
      "formula": "DATEADD({last_contact}, 3, \"weeks\")"
    }
  }
}
```

Supported formula functions are `IF`, `SWITCH`, `AND`, `OR`, `NOT`, `DATEADD`,
`TODAY`, and `NOW`. Formula result types are `text`, `integer`, `number`,
`currency`, `boolean`, `date`, and `datetime`. Column references use braces,
such as `{last_contact}`. Row writes ignore calculated values, formulas cannot
form dependency cycles, and formula columns cannot reference relationship-count
columns. Referenced source columns cannot be renamed or dropped until the
formula is updated or removed.

## Attach an image

Use the image attach endpoints after the target row exists. The request body
uses base64-encoded JPEG, PNG, or WebP image bytes. You can include a data URI
prefix, but plain base64 is preferred.

Attach by Rowset row id:

```http
POST {{ api_base_url }}/datasets/{dataset_key}/rows/{row_id}/image
Content-Type: application/json
```

Attach by the dataset index value:

```http
POST {{ api_base_url }}/datasets/{dataset_key}/rows/by-index/image?index_value={index_value}
Content-Type: application/json
```

```json
{
  "column_name": "photo",
  "filename": "adapter.png",
  "content_type": "image/png",
  "image_base64": "iVBORw0KGgo..."
}
```

The response includes the updated row and an asset record. The row cell stores
`asset:{key}`. Use the returned `content_url` or `thumbnail_url` with the same
private API authentication when a client needs to fetch the image bytes.

`thumbnail_url` is a display URL for the thumbnail variant. `has_thumbnail`
means Rowset generated a separate smaller thumbnail file. When `has_thumbnail`
is false, the thumbnail variant still responds by falling back to the stored
original image.

Rowset validates and normalizes image bytes before storage. The returned
`byte_size` and `checksum` describe the stored Rowset image, not necessarily the
exact source file bytes sent by the client.

Audio columns store private audio assets. Create the column with type `audio`,
leave audio cells blank during row writes, then attach the audio with the audio
asset endpoint:

```http
POST {{ api_base_url }}/datasets/{dataset_key}/rows/{row_id}/audio
POST {{ api_base_url }}/datasets/{dataset_key}/rows/by-index/audio?index_value={index_value}
Content-Type: application/json
```

```json
{
  "column_name": "audio",
  "filename": "interview.wav",
  "content_type": "audio/wav",
  "audio_base64": "UklGRiQAAABXQVZF..."
}
```

Rowset accepts MP3, WAV, M4A, AAC, Ogg, FLAC, and WebM audio files. The
response includes the updated row and an asset record. The row cell stores
`asset:{key}`. Use the returned `content_url` with the same private API
authentication when a client needs to fetch the audio bytes.

```http
GET {{ api_base_url }}/datasets/{dataset_key}/assets/{asset_key}
GET {{ api_base_url }}/datasets/{dataset_key}/assets/{asset_key}/content?variant=thumbnail
GET {{ api_base_url }}/datasets/{dataset_key}/assets/{asset_key}/content?variant=original
```

To remove an image from a row, patch the image column to an empty string. Rowset
clears the cell and deletes the stored asset for that row and column.

## Update dataset context

```http
PATCH {{ api_base_url }}/datasets/{dataset_key}/metadata
Content-Type: application/json
```

Updates the dataset description, persistent agent instructions, or JSON
metadata without changing rows.

```json
{
  "description": "Launch task board",
  "instructions": "Move blocked tasks back to todo after the blocker is removed.",
  "metadata": {
    "status_order": ["todo", "blocked", "doing", "done"]
  }
}
```

Omit fields you want to keep unchanged. Use an empty string to clear
`description` or `instructions`, and an empty object to clear `metadata`.
Passing `null` leaves that field unchanged.

## Change columns

Use schema mutation endpoints when an agent needs to evolve an existing active dataset in place.

Add a column and backfill existing rows with a blank or default value:

```http
POST {{ api_base_url }}/datasets/{dataset_key}/columns
Content-Type: application/json
```

```json
{
  "name": "visibility_level",
  "default_value": "internal",
  "column_type": {
    "type": "choice",
    "description": "Records the intended audience for caller-owned review; not an access control",
    "choices": ["internal", "shared"]
  }
}
```

The `visibility_level` column is a workflow label, not a permission setting.
It does not hide rows or columns from public access. Public sharing is configured
for the whole dataset, and a recipient can paginate through all its rows. Keep
mixed private and shareable records in a private dataset; if you need a public
subset, copy only the approved rows and columns into a separate dataset before
[enabling its public preview](/docs/share-public-previews). Your agent or
application must perform that selection; Rowset does not enforce it from this
label. This sharing boundary was checked against the hosted source on
November 5, 2026.

To add a formula column, use the same endpoint with calculated column metadata
and omit `default_value`:

```json
{
  "name": "is_due",
  "column_type": {
    "type": "calculated",
    "calculation": "formula",
    "result_type": "boolean",
    "formula": "AND({next_contact}, TODAY() >= {next_contact})"
  }
}
```

Rename a column while preserving row values:

```http
POST {{ api_base_url }}/datasets/{dataset_key}/columns/rename
Content-Type: application/json
```

```json
{
  "old_name": "name",
  "new_name": "full_name"
}
```

Drop a non-index column:

```http
POST {{ api_base_url }}/datasets/{dataset_key}/columns/drop
Content-Type: application/json
```

```json
{
  "name": "notes"
}
```

Reorder columns for display and export:

```http
POST {{ api_base_url }}/datasets/{dataset_key}/columns/reorder
Content-Type: application/json
```

```json
{
  "headers": ["sku", "name", "visibility_level", "price"]
}
```

Reorder requests must include every current header exactly once. Index columns cannot be dropped, and generated index columns cannot be renamed.

## Update project

```http
PATCH {{ api_base_url }}/datasets/{dataset_key}/project
Content-Type: application/json
```

Attach a dataset to one project:

```json
{
  "project_key": "{project_key}"
}
```

Attach it to a section inside the project:

```json
{
  "project_key": "{project_key}",
  "section_key": "{section_key}"
}
```

Detach it from a project:

```json
{
  "project_key": null
}
```

## Update public preview

```http
PATCH {{ api_base_url }}/datasets/{dataset_key}/public-preview
Content-Type: application/json
```

Enable or disable the read-only public preview link for an active dataset.

```json
{
  "public_enabled": true,
  "public_page_size": 25,
  "public_password": "optional-password"
}
```

To remove an existing preview password:

```json
{
  "public_enabled": true,
  "clear_public_password": true
}
```

The response includes `dataset.public_url` when `dataset.public_enabled` is true.
When public preview sharing is disabled, `dataset.public_url` is `null`.

## Archive a dataset

```http
DELETE {{ api_base_url }}/datasets/{dataset_key}
```

Archives a dataset without deleting rows or schema metadata. Archived datasets disappear from normal dataset and project lists, public previews are disabled, and the dataset can be restored by key.

## Restore a dataset

```http
POST {{ api_base_url }}/datasets/{dataset_key}/restore
```

Restores an archived dataset to normal dataset and project lists. Restoring does not automatically re-enable a public preview.

## Delete a row

```http
DELETE {{ api_base_url }}/datasets/{dataset_key}/rows/{row_id}
```

Deletes a row by Rowset row id.

## Export a snapshot

For format selection, a private download command, and the full-dataset export
boundary, see [Save and hand off an export](/docs/archive-export-troubleshoot#export-a-snapshot).

```http
GET {{ api_base_url }}/datasets/{dataset_key}/export.csv
```

Exports the dataset as CSV.

```http
GET {{ api_base_url }}/datasets/{dataset_key}/export.jsonl
```

Exports one JSON object per line.

```http
GET {{ api_base_url }}/datasets/{dataset_key}/export.xlsx
```

Exports a spreadsheet workbook.

```http
GET {{ api_base_url }}/datasets/{dataset_key}/export.sqlite
```

Exports a SQLite database with a `rows` table.

## Example

```bash
curl \
  -H "Authorization: Bearer {{ api_key_placeholder }}" \
  "{{ api_base_url }}/datasets/{dataset_key}/rows"
```

## Public previews

Public previews are separate from authenticated row APIs. Use `PATCH /datasets/{dataset_key}/public-preview` or the MCP `update_dataset_public_preview` tool to configure sharing.

For teams choosing between hosted agent datasets and spreadsheet-style database tools, read the comparison post on [NocoDB alternatives for AI-agent-managed datasets](/blog/nocodb-alternatives).

## Related docs

- [How Rowset datasets work](/docs/datasets)
- [MCP tool reference](/docs/mcp-tools)
- [Share a public preview](/docs/share-public-previews)
- [Use cases](/use-cases)
