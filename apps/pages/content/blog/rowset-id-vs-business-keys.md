---
title: "Surrogate Key vs Natural Key: How to Choose, With Examples"
description: "A natural key is real data, such as a SKU. A surrogate key is a made-up ID. See what each one does in SQL, when to use both, and what changes for AI agents."
published_at: 2026-07-08
updated_at: 2026-12-24
author: Rasul Kireev
keywords:
  - surrogate key vs natural key
  - natural key vs surrogate key
  - surrogate key
  - business key
  - Rowset rowset_id
topics:
  - database design
  - row identity
  - agent workflows
canonical_url: https://rowset.app/blog/rowset-id-vs-business-keys
image: /static/vendors/images/logo.png
image_alt: Rowset logo
robots: index, follow
---

A natural key identifies a row with data that already means something, such as a
SKU, an ISBN, or an invoice number. A surrogate key is an ID created only to
identify the row, such as `1`, `2`, `3` or a UUID. Natural keys are also called
business keys.

For most database tables, use both: a surrogate key as the primary key, and a
`UNIQUE` rule on the natural key. Use a natural key alone when it never changes
and every row has one.

| | Natural key | Surrogate key |
|---|---|---|
| Example | `SKU-104` | `4817` |
| Where it comes from | The business or an outside standard | The database or your code |
| Can people recognize it? | Usually | No |
| Stops the same record being added twice? | Yes | No, not by itself |
| When the real value is corrected | Every table that points at it must change too | Only one row changes |
| Same after you reload the data? | Yes | Not guaranteed |

We ran the SQL below on PostgreSQL 17.12. The second half covers the same choice
for a dataset that an AI agent maintains.

- [What each key does in SQL](#sql-tests)
- [Which key should you use?](#which-key)
- [Integer, UUID, or hash?](#surrogate-types)
- [What changes when an AI agent edits the rows](#ai-agents)
- [Rowset: `rowset_id` or your own key](#rowset-id)
- [FAQ](#faq)

<a id="sql-tests"></a>
## What each key does in SQL

### A surrogate key alone lets duplicates in

```sql
CREATE TABLE customers (
  id    bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  email text NOT NULL
);

INSERT INTO customers (email) VALUES ('ana@example.com');
INSERT INTO customers (email) VALUES ('ana@example.com');
```

Both inserts work, and Ana is now customers 1 and 2. The IDs are unique, but the
customer is not. This is what happens when an import runs twice.

Add the rule about the real data:

```sql
CREATE TABLE customers (
  id    bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  email text NOT NULL UNIQUE,
  name  text NOT NULL
);
```

Adding Ana a second time now fails with `duplicate key value violates unique constraint`.
To update the existing customer instead, name the natural key:

```sql
INSERT INTO customers (email, name) VALUES ('ana@example.com', 'Ana B.')
ON CONFLICT (email) DO UPDATE SET name = EXCLUDED.name;
```

The rule compares exact text. `Ana@example.com`, with a capital A, still went in as
a new customer. Decide how to clean a value before you treat it as a key.

### Changing a natural key can touch many rows

If `email` is the primary key, every order stores the email. With a normal foreign
key, PostgreSQL refuses to change an email that an order still uses. If you add
`ON UPDATE CASCADE`, it changes the orders too.

We loaded 100,000 customers and 1,000,000 orders, gave one customer 100,009 of the
orders, and changed that customer's email:

| Orders point at | Rows changed | Time in our single run |
|---|---:|---:|
| `email`, with `ON UPDATE CASCADE` | 100,010 | 2.75 seconds |
| `id` | 1 | Under 1 millisecond |

Most customers have far fewer orders, so treat this as a heavy case. The row count
matters more than the time, which depends on the machine.

The orders table was also larger with emails in it: 65 MB, against 42 MB with
`bigint` IDs and 50 MB with UUIDs. Our emails were all 26 characters long.

### A surrogate key can change when you reload

We loaded the same three SKUs into two empty tables. The second file also had a new
SKU at the top:

| SKU | ID after first load | ID after second load |
|---|---:|---:|
| `SKU-104` | 1 | 2 |
| `SKU-205` | 2 | 3 |
| `SKU-310` | 3 | 4 |

A spreadsheet that saved "product 2" now points at a different product. When you
move data between systems, match on the natural key or carry the old IDs across.

IDs can also skip numbers. In our test, one failed insert and one `ON CONFLICT`
update each used one up, so the second customer got ID 4. Do not use the highest ID
as a row count.

<a id="which-key"></a>
## Which key should you use?

Ask four questions about the natural key:

1. Does every row have a value on the day it is created?
2. Is it unique in the whole table, not only within one supplier or workspace?
3. Will it stay the same if someone fixes a typo, rebrands, or moves house?
4. Can you store it in every table, log, and URL that points at the row?

If any answer is no, do not make it the primary key.

| Data | Good default | Why |
|---|---|---|
| Countries, currencies | Natural: the ISO code | Short, shared, and rarely changed |
| Customers, users | Surrogate, plus `UNIQUE` on email if your rules require it | People change their email |
| Products | Surrogate, plus `UNIQUE` on SKU | SKUs get renamed or reused |
| Rows copied from another system | That system's ID, plus a column naming the system | You need it to match the next copy |
| Table linking two others | Both IDs together | The pair is the record |
| Notes, scraped text | Surrogate | There is nothing reliable to use |

If it takes two or more columns to identify a row, read the
[composite key guide](/blog/composite-primary-key-ai-agents).

A national ID or tax number passes the first three questions more often than the
fourth. A key gets copied into many places, so do not use private data as one.

<a id="surrogate-types"></a>
## Integer, UUID, or hash?

- **Integer from the database.** Small and easy to read. It is only unique inside
  one table, and a visible `/orders/4817` tells people roughly how many orders you
  have.
- **UUID.** Any system can create one without asking the database first. It takes 16
  bytes, against 8 for a `bigint`. PostgreSQL 18 added
  [`uuidv7()`](https://www.postgresql.org/docs/current/functions-uuid.html), whose
  values start with the creation time, so new rows sort together.
- **Hash of the real columns.** Data teams often mean this one.
  [dbt describes a surrogate key](https://www.getdbt.com/blog/guide-to-surrogate-key)
  as an ID derived from the data, usually by hashing several columns. The same input
  gives the same ID after a reload. If one of those columns is corrected, the ID
  changes, so it keeps the main weakness of a natural key.

The last point explains many arguments about surrogate keys. Check which kind the
other person means.

<a id="ai-agents"></a>
## What changes when an AI agent edits the rows

A person who sees two similar rows can ask a colleague. An agent has the request, the
table, and whatever it can look up. The key decides whether it finds one row or has
to guess.

**Requests use natural keys.** People write "mark SKU-104 as discontinued", not "update
row 4817". If the table only has a surrogate key, the agent must search first, and a
search on names can return two rows.

**Retries need a natural key.** An agent may not know if its last insert worked. If the
row has a unique natural key, it can look that value up before it tries again. With
only a surrogate key, the new row's ID was in the reply it never received. The
[idempotent update guide](/blog/idempotent-ai-agent-updates) covers safe retries.

**An agent will fill a gap if you let it.** If a required SKU is missing, a model may
make up a likely one. Say in the instructions that a missing key stops the write and
goes to a person.

<a id="rowset-id"></a>
## Rowset: `rowset_id` or your own key

Rowset stores datasets that AI agents read and update through
[MCP](/docs/connect-mcp) or the [Dataset API](/docs/dataset-api). Each dataset has one
index column, which is how an agent finds a row.

You choose it when you create the dataset:

- **Set `index_column` to your own key**, such as `sku` or `task_id`. Rowset rejects
  blank and repeated values in that column.
- **Leave `index_column` out.** Rowset adds a `rowset_id` column and numbers the
  rows. This is a surrogate key.

| Situation | Choose |
|---|---|
| Product catalog with stable SKUs | `sku` |
| Content list with permanent slugs | `slug` |
| Task board | `task_id` or the issue key |
| Contacts | `person_id`; use `email` only if it is required and will not change |
| Research notes | A real source ID if there is one, otherwise `rowset_id` |
| Rows pulled from PDFs or web pages | Usually `rowset_id` |
| Dataset that other datasets link to | Your own key, if other systems create the links |

Three things to know about `rowset_id`:

- **It only means something inside its dataset.** Row `2` in one dataset has nothing to
  do with row `2` in another.
- **Keep it in exports** if the rows will come back. Without it, the agent has to match
  rows by their contents.
- **It does not stop duplicates.** Keep the real identifier in a normal column, and tell
  the agent to search that column before it adds a row.

Rowset has one index per dataset, so you cannot add a second `UNIQUE` rule as you can
in PostgreSQL. If you need the database to enforce several rules at once, keep that
table in a relational database.

### Tell the agent which key to use

Put the rule in the dataset instructions, where the next agent will see it. For your
own key:

```text
Use sku to find rows. Before you update, call get_dataset and check that
index_column is sku. Do not find rows by name, price, or category.
If a row has no sku, do not make one up. Ask a person.
```

For `rowset_id`:

```text
Use rowset_id to find rows, and keep it in every export. Before you add a row,
search source_url for the same value. If it is already there, update that row.
```

The guide to [dataset instructions](/blog/structure-dataset-instructions-ai-agents) has
more examples.

### If a better key turns up later

Start with `rowset_id` when you are unsure. Keep possible keys as normal columns and
see whether they stay filled in, unique, and unchanged. You cannot rename a generated
index or turn it into your own key. To switch, create a new dataset and copy the rows,
as the [migration guide](/blog/migrate-agent-dataset-business-key) shows.

For more help picking the column, read
[how to choose an index column](/blog/choose-index-column-agent-rows). To try it on your
own data, start with the [quickstart](/docs/quickstart).

<a id="faq"></a>
## FAQ

### Is a surrogate key the same as a primary key?

No. The primary key is the column, or columns, a table uses as its main identifier.
That can be a surrogate key or a natural key.

### Is a business key the same as a natural key?

Most people use the two terms for the same thing, and so does this guide. Some teams
keep "natural key" for facts that exist outside any company, and "business key" for IDs
a company assigns, such as a SKU or an invoice number.

### Is an email address a good primary key?

Usually not. It is unique in many systems, but people change it, share it, or leave it
blank. Use a surrogate key, and add a `UNIQUE` rule on email if each account needs its
own.

### Can a table have both a natural and a surrogate key?

Yes, and it is a good default. Make the surrogate key the primary key and put `NOT NULL`
and `UNIQUE` on the natural key.

### Is `rowset_id` a database primary key?

No. It is the index column of one Rowset dataset. Rowset assigns the value, and agents
should not change it.
