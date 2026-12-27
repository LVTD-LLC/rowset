---
title: "Composite Key: Definition, SQL Examples, and Four Traps"
description: "What a composite key is, how to create one in SQL, and what happens with NULLs, foreign keys, and column order, tested on PostgreSQL and SQLite."
published_at: 2026-08-06
updated_at: 2026-12-24
author: Rasul Kireev
keywords:
  - composite key
  - composite primary key
  - composite key example
  - composite foreign key
  - composite key vs surrogate key
topics:
  - database design
  - row identity
  - agent workflows
canonical_url: https://rowset.app/blog/composite-primary-key-ai-agents
image: /static/vendors/images/logo.png
image_alt: Rowset logo
robots: index, follow
---

A composite key is two or more columns that identify a row together, when no
single one of them can do it alone. If it is the table's main identifier, it is
called a composite primary key.

Take a product catalog shared by several workspaces. Two workspaces can both
use the SKU `SKU-104`, so the SKU does not identify a product. The pair does:

| `workspace_id` | `sku` | `name` |
|---|---|---|
| `acme` | `SKU-104` | Desk lamp |
| `globex` | `SKU-104` | Phone stand |

This guide shows how to create a composite key in SQL and four ways one can
surprise you. We ran the SQL on PostgreSQL 17.12 and SQLite 3.46.1. The second
half covers a related problem: what to do when an API or an AI agent can only
look a row up by one value.

- [Create a composite primary key in SQL](#what-is-composite-primary-key)
- [Four traps to check](#four-traps)
- [Composite key, unique constraint, or surrogate key](#composite-or-surrogate)
- [When an AI-agent dataset needs one](#when-agents-need-composite-identity)
- [The SCOPE identity contract](#scope-identity-contract)
- [Turn a composite key into one value](#build-composite-index)
- [Store it in Rowset](#create-rowset-dataset)
- [Retries and relationships](#retries-and-relationships)
- [When to use a generated ID instead](#when-to-use-generated-id)
- [FAQ](#composite-primary-key-faq)

<a id="what-is-composite-primary-key"></a>
## Create a composite primary key in SQL

List the columns in a `PRIMARY KEY` clause at the end of the table definition:

```sql
CREATE TABLE products (
  workspace_id text NOT NULL,
  sku          text NOT NULL,
  name         text NOT NULL,
  PRIMARY KEY (workspace_id, sku)
);

INSERT INTO products VALUES ('acme',   'SKU-104', 'Desk lamp');
INSERT INTO products VALUES ('globex', 'SKU-104', 'Phone stand');
```

Both rows are accepted, because the pairs differ. Insert `acme` and `SKU-104`
a second time and PostgreSQL refuses:

```text
ERROR:  duplicate key value violates unique constraint "products_pkey"
DETAIL:  Key (workspace_id, sku)=(acme, SKU-104) already exists.
```

To update the existing row instead, name both columns in the conflict clause:

```sql
INSERT INTO products VALUES ('acme', 'SKU-104', 'Desk lamp, black')
ON CONFLICT (workspace_id, sku) DO UPDATE SET name = EXCLUDED.name;
```

Do not write `PRIMARY KEY` after each column. That asks for two primary keys,
and a table can have only one. The
[PostgreSQL constraints documentation](https://www.postgresql.org/docs/current/ddl-constraints.html)
covers the full syntax.

<a id="four-traps"></a>
## Four composite key traps to check

### 1. SQLite accepts NULL in a composite primary key

PostgreSQL makes every primary key column `NOT NULL`. SQLite does not. Without
`NOT NULL` on the columns, we inserted this row twice and SQLite kept both:

```sql
CREATE TABLE p (workspace_id text, sku text, name text,
                PRIMARY KEY (workspace_id, sku));
INSERT INTO p VALUES ('acme', NULL, 'x');
INSERT INTO p VALUES ('acme', NULL, 'x');
SELECT count(*) FROM p;  -- 2
```

SQLite [documents this as an old bug](https://www.sqlite.org/lang_createtable.html#the_primary_key)
that it keeps for compatibility. Declare each key column `NOT NULL`, or make the
table `STRICT` or `WITHOUT ROWID`. Both of those options rejected the row in our
test.

### 2. A half-empty foreign key is not checked

A table that points at a composite key needs a column for each part:

```sql
CREATE TABLE stock_counts (
  count_id     bigint PRIMARY KEY,
  workspace_id text,
  sku          text,
  quantity     integer NOT NULL,
  FOREIGN KEY (workspace_id, sku) REFERENCES products (workspace_id, sku)
);

INSERT INTO stock_counts VALUES (2, 'acme', 'SKU-999', 5);            -- rejected
INSERT INTO stock_counts VALUES (3, 'no-such-workspace', NULL, 5);    -- accepted
```

The second insert names a workspace that does not exist, and PostgreSQL accepts
it. By default, one `NULL` in the pair turns the check off for that row. Make
both columns `NOT NULL`. If the whole reference is optional, add `MATCH FULL` to
the foreign key, which allows all parts or none. The guide to
[referential integrity](/blog/referential-integrity-ai-agents) shows how to find rows
that already point to nothing.

### 3. Column order decides which searches are fast

The database builds one index over the columns in the order you list them. We
loaded 1,000,000 rows, 1,000 workspaces with 1,000 SKUs each, and asked
PostgreSQL 17 how it would run three searches on a `(workspace_id, sku)` key:

| Search by | Plan | 8 kB pages touched |
|---|---|---:|
| `workspace_id` and `sku` | Index scan | 4 |
| `workspace_id` only | Index scan | 15 |
| `sku` only | Scan of the whole table | 6,370 |

Put the column you often search by on its own first. If you also search by the
second column alone, give it its own index. That changed the last search from
6,370 pages to about 1,000 here, because the matching rows were spread across
1,000 pages.

PostgreSQL 18 and later can sometimes skip through the index when the first
column is missing from the search. The
[multicolumn index documentation](https://www.postgresql.org/docs/current/indexes-multicolumn.html)
says this usually happens only when the first column has few distinct values. We
did not test it.

### 4. Joining the parts with a hyphen can merge two rows

If you need the key as one string, `workspace_id + "-" + sku` is not safe. The
pairs `("a-b", "c")` and `("a", "b-c")` both become `a-b-c`. The section on
[turning a composite key into one value](#build-composite-index) has a version
that avoids this.

<a id="composite-or-surrogate"></a>
## Composite key, unique constraint, or surrogate key?

A surrogate key is an ID with no meaning outside the database, such as an
auto-incrementing number. The guide to
[surrogate keys and natural keys](/blog/rowset-id-vs-business-keys) compares the
two. You do not have to choose between an ID and a rule about the real columns.
You can have both:

```sql
CREATE TABLE products (
  id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  workspace_id text NOT NULL,
  sku          text NOT NULL,
  name         text NOT NULL,
  UNIQUE (workspace_id, sku)
);
```

| Your situation | Good default |
|---|---|
| Linking table, such as which person is in which team | Composite primary key on the two IDs |
| Few other tables point here, and the parts never change | Composite primary key |
| Many tables point here | Surrogate key plus `UNIQUE` on the real columns |
| One part can be corrected or renamed | Surrogate key plus `UNIQUE` |
| Your framework expects one ID column | Surrogate key plus `UNIQUE` |

Keep `NOT NULL` on the columns in the `UNIQUE` rule. PostgreSQL treats two
`NULL` values as different by default, so without it we could insert
`('acme', NULL)` twice.

Check your framework before you commit to a composite primary key. Django has
supported them since version 5.2, but its
[documentation](https://docs.djangoproject.com/en/6.1/topics/composite-primary-key/)
says that a normal `ForeignKey` cannot point at such a model, the model cannot
be registered in the admin, and migrations cannot convert an existing table.

<a id="when-agents-need-composite-identity"></a>
## When does an AI-agent dataset need composite identity?

Rowset datasets have one `index_column`, not a multi-column primary key. If your records are
identified by a pair, keep both columns and derive one index value from them. The rest of this
guide shows how.

Use composite identity when the workflow naturally names a record with more than one stable value.
Common examples include:

| Workflow | Identity tuple | Why one field is insufficient |
|---|---|---|
| Multi-workspace catalog | `(workspace_id, sku)` | The same SKU can exist in different workspaces. |
| Localized content | `(content_id, locale)` | One content item has several locale-specific rows. |
| Daily measurement | `(device_id, observed_date)` | A device has one accepted measurement per day. |
| Membership record | `(team_id, person_id)` | A person can belong to several teams. |
| Source synchronization | `(source_system, source_id)` | Different systems can issue the same local ID. |

When several source-local IDs refer to one canonical entity, the composite pair identifies the
mapping row, not the entity itself. Use a [crosswalk table for AI agents](/blog/crosswalk-table-ai-agents)
to preserve each alias, record the canonical target, and keep uncertain matches in review.

Do not add components merely because they are available. If `event_id` is already globally unique,
then `(workspace_id, event_id)` usually gives agents a wider, more fragile handle without improving
identity. The [index-column decision guide](/blog/choose-index-column-agent-rows) applies the same
required, unique, stable, and recognizable tests to single-field keys.

Also separate identity from state. `(task_id, status)` is a poor composite key because `status` is
supposed to change. `(customer_id, email)` is risky when email can be corrected. Every component
becomes part of the lookup contract, so changing one changes the row's apparent identity.

<a id="scope-identity-contract"></a>
## Use the SCOPE identity contract

SCOPE is our name for five decisions to write down, so that an agent in a later session builds the
same key as the first one: scope, components, ownership, percent-encoding, and evolution.

### 1. Scope: state the uniqueness boundary

Write the sentence that explains where the record is unique:

```text
A catalog item is unique inside one workspace by the pair
(workspace_id, sku).
```

If you cannot name the boundary, you probably have not found the identity yet. `sku` may be unique
per supplier rather than per workspace. A locale code may need a document version. Resolve that
ambiguity before creating rows.

### 2. Components: fix names, order, and validation

List the components in one order and never let callers rearrange them. For example:

```text
components = [workspace_id, sku]
workspace_id = required, exact lowercase slug
sku = required, case-sensitive supplier value
```

`(workspace_id, sku)` and `(sku, workspace_id)` contain the same values but must not produce two
indexes. The contract also decides whether whitespace, case, Unicode, and leading zeroes are
meaningful. Do not let each agent normalize those details independently.

### 3. Ownership: identify who may issue or change each value

Name the authority for every component. Rowset may store `workspace_id`, but the workspace service
owns it. An agent may transport a supplier SKU, but the supplier catalog defines its exact value.

Ownership prevents a well-meaning agent from inventing `unknown-workspace`, trimming a significant
leading zero, or lowercasing an identifier simply to make validation pass. Missing identity should
become a typed exception or review item, not fabricated data.

### 4. Percent-encode: make one reversible index

When an API accepts one text index, encode each component separately and join the encoded values
with a reserved delimiter. RFC 3986 defines percent-encoding for representing data characters that
would otherwise conflict with URI syntax
([RFC 3986, January 2005](https://www.rfc-editor.org/rfc/rfc3986)).

For this contract, encode the UTF-8 form of every component and join them with `|`. Because a raw
pipe inside a component becomes `%7C`, splitting the finished index on `|` remains unambiguous.

### 5. Evolution: version the format

Prefix the result with an encoding version such as `ck1`. The prefix is not a schema version for
the entire dataset. It tells a future reader exactly how to decode this identity string.

If component order or normalization changes, create `ck2` values in a new dataset and use an
explicit migration. Do not reinterpret existing `ck1` values in place. The
[business-key migration guide](/blog/migrate-agent-dataset-business-key) covers mapping, mirrored
writes, verification, cutover, and rollback.

<a id="build-composite-index"></a>
## Turn a composite key into one value

Some APIs and agent tools look a row up by one text value. Build that value in one shared function, reject blank components, and test collision-shaped inputs.
This Python example uses only the standard library:

```python
from urllib.parse import quote


def catalog_index(workspace_id: str, sku: str) -> str:
    components = (workspace_id, sku)
    if any(value == "" for value in components):
        raise ValueError("Composite identity components must be non-blank")
    encoded = (quote(value, safe="") for value in components)
    return "ck1|" + "|".join(encoded)
```

The same values always produce the same lookup handle:

| `workspace_id` | `sku` | `composite_id` |
|---|---|---|
| `acme` | `SKU-104` | `ck1|acme|SKU-104` |
| `acme` | `US|42` | `ck1|acme|US%7C42` |
| `acme east` | `A/B` | `ck1|acme%20east|A%2FB` |

JSON is also safer than joining raw values, but different serializers can vary in whitespace and escaping unless you define a canonical form.
RFC 8785 exists because repeatable hashing and signing require invariant JSON serialization
([JSON Canonicalization Scheme, June 2020](https://www.rfc-editor.org/rfc/rfc8785)). For a short
tuple of text identifiers, per-component encoding is easier to inspect and reproduce.

Test the encoder with delimiter characters, percent signs, spaces, non-ASCII text, case variants,
and leading zeroes. Test that approved normalization is applied before encoding and that every
unapproved transformation is rejected.

<a id="create-rowset-dataset"></a>
## How do you store composite identity in Rowset?

Keep both the derived index and its source components. The derived field powers exact lookup; the
component fields keep exports, reviews, and relationships understandable.

```json
{
  "name": "Workspace catalog",
  "description": "Catalog records unique by workspace and supplier SKU",
  "instructions": "Use composite_id for exact lookup. Build it as ck1|percent_encode(workspace_id)|percent_encode(sku). Preserve component case. Never invent missing identity values.",
  "headers": ["composite_id", "workspace_id", "sku", "name", "status"],
  "index_column": "composite_id",
  "column_types": {
    "composite_id": {
      "type": "text",
      "description": "Versioned deterministic index derived from workspace_id and sku"
    },
    "workspace_id": {
      "type": "text",
      "description": "Exact workspace slug issued by the workspace service"
    },
    "sku": {
      "type": "text",
      "description": "Case-sensitive supplier SKU"
    },
    "status": {
      "type": "choice",
      "choices": ["active", "inactive"]
    }
  },
  "metadata": {
    "identity": {
      "version": "ck1",
      "components": ["workspace_id", "sku"],
      "separator": "|",
      "encoding": "RFC 3986 percent-encoding over UTF-8"
    }
  }
}
```

Rowset's [Dataset API](/docs/dataset-api) accepts one explicit `index_column` at creation. The
[schema design guide](/docs/design-schema) explains how column descriptions, dataset instructions,
and JSON metadata give future agents durable field meaning and workflow rules.

Generate `composite_id` before the write. After creating or updating a row, read it back by that
index and compare `workspace_id` and `sku` with the payload. Treat a mismatch as a contract failure,
not as permission to overwrite the components.

<a id="retries-and-relationships"></a>
## How does composite identity affect retries and relationships?

A deterministic composite index gives every retry the same target. If a create response is lost,
the agent can rebuild `ck1|acme|SKU-104`, look up the row, compare the stored values, and then decide
whether a new write is necessary. The [idempotent update guide](/blog/idempotent-ai-agent-updates)
shows the full inspect, compare, mutate, and verify sequence.

Relationships need the same discipline. Rowset relationships store a target dataset's index value,
so a source row should keep the complete `composite_id`, not one component or a display name. The
[relationship documentation](/docs/link-datasets) covers enforcement and resolution through MCP
and REST.

If another system already supports multi-column foreign keys, keep using its native tuple there.
The encoded Rowset index is an adapter for a single-index tool boundary, not a reason to flatten the
source database's relational design.

<a id="when-to-use-generated-id"></a>
## When should you use a generated ID instead?

Use a generated `rowset_id` or a stable upstream surrogate ID when the proposed tuple is mutable,
partially unknown, excessively long, or inconsistently normalized across systems. Keep a separate
uniqueness rule over the business fields in the source system when it can enforce one.

Choose generated identity when:

- one or more components can change during normal work
- the identity authority cannot define canonical case or whitespace rules
- agents often receive only part of the tuple
- downstream tools cannot reproduce the encoding exactly
- the source already provides a globally unique immutable ID

The [Rowset ID versus business-key guide](/blog/rowset-id-vs-business-keys) explains that tradeoff.
Rowset can generate `rowset_id` when `index_column` is omitted, giving the agent a stable internal
handle without pretending uncertain business fields form safe identity.

Use native composite primary keys in a relational database when the database should enforce the
tuple directly. Use a deterministic composite index in Rowset when trusted agents need one exact
lookup value across MCP or REST. Those are compatible choices at different boundaries.

Review [Rowset pricing](/pricing) if you want to operate the pattern with private hosted datasets,
or start with the [Rowset quickstart](/docs/quickstart) to create and inspect a dataset through an
agent.

<a id="composite-primary-key-faq"></a>
## Composite key FAQ

### What is the difference between a primary key and a composite key?

"Primary" says what the key is for: it is the table's main identifier.
"Composite" says how it is built: from more than one column. A key can be both.

### Can a composite key be a primary key?

Yes. Write `PRIMARY KEY (column_a, column_b)`. A composite key can also be a
`UNIQUE` constraint next to a separate ID column.

### Is a compound key the same as a composite key?

Most people use the two words for the same thing. Some texts use "compound key"
only when every part is itself a foreign key, as in a linking table. If the
difference matters in your team, write down which meaning you use.

### Are composite primary keys bad practice?

No. They fit linking tables well. They become awkward when many other tables
need to point at the row, because each one has to carry every part, or when a
part of the key can change.

### Does Rowset support a composite primary key?

Not as a multi-column key. Each Rowset dataset has one index column. Keep the
separate columns and add one derived index value, as shown above.
