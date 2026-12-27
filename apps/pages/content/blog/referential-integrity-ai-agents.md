---
title: "Referential Integrity: Definition, SQL Examples, and Orphans"
description: "Referential integrity means every reference points to a row that exists. See what breaks it, how to find orphan rows, and which ON DELETE rule to use."
published_at: 2026-08-11
updated_at: 2026-12-27
author: Rasul Kireev
keywords:
  - referential integrity
  - referential integrity constraint
  - referential integrity example
  - orphan records
  - foreign key constraint
topics:
  - database design
  - relationships
  - agent workflows
canonical_url: https://rowset.app/blog/referential-integrity-ai-agents
image: /static/vendors/images/logo.png
image_alt: Rowset logo
robots: index, follow
---

Referential integrity means that every reference in your data points to a row that
exists. If order 101 says it belongs to customer 1, there must be a customer 1.

An order that points to a missing customer is an orphan row. It still loads and
still counts in a total, but nobody can say whose order it is.

In a SQL database, a foreign key enforces the rule. Declaring one is not always
enough, though. When we tested this on PostgreSQL 17.12 and SQLite 3.46.1, SQLite
accepted orphans until we turned its checks on.

- [An example of referential integrity](#what-is-referential-integrity)
- [How to find orphan rows](#find-orphans)
- [How to add a foreign key to messy data](#enable-integrity-existing-data)
- [Which ON DELETE rule should you use?](#referential-actions)
- [Four gaps a foreign key can leave](#gaps)
- [When an AI agent writes the rows](#valid-integrity-contract)
- [Linked datasets in Rowset](#rowset-referential-integrity)
- [FAQ](#referential-integrity-faq)

<a id="what-is-referential-integrity"></a>
## An example of referential integrity

Here are two tables. Each order names a customer:

```sql
CREATE TABLE customers (
  customer_id int PRIMARY KEY,
  name        text NOT NULL
);

CREATE TABLE orders (
  order_id    int PRIMARY KEY,
  customer_id int REFERENCES customers (customer_id),
  total       numeric(10,2) NOT NULL
);

INSERT INTO customers VALUES (1, 'Ana'), (2, 'Ben');
INSERT INTO orders VALUES (101, 1, 40.00), (102, 2, 15.50);
```

`customers` is the parent table and `orders` is the child table. The word
`REFERENCES` creates the foreign key.

Four kinds of change could leave an order without its customer. PostgreSQL refused
all four:

| Change | Example | PostgreSQL's reason |
|---|---|---|
| Add a child | An order for customer 9 | Customer 9 "is not present" |
| Edit a child | Move order 101 to customer 9 | Customer 9 "is not present" |
| Delete a parent | Delete customer 1 | Customer 1 "is still referenced" |
| Change a parent's ID | Turn customer 1 into 5 | Customer 1 "is still referenced" |

A foreign key does not check that the customer is the right one. If Ana's order says
customer 2, the reference is valid and the data is still wrong.

<a id="find-orphans"></a>
## How to find orphan rows

If your tables have no foreign key, look for orphans first. This query lists each
missing customer, how many orders point to it, and one order to look at:

```sql
SELECT o.customer_id,
       count(*)        AS orders,
       min(o.order_id) AS example_order
FROM orders o
WHERE o.customer_id IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM customers c
    WHERE c.customer_id = o.customer_id
  )
GROUP BY o.customer_id
ORDER BY orders DESC;
```

**Do not write this with `NOT IN`.** We ran both versions against a customer list
that had one empty ID in it. `NOT EXISTS` found the three orphans. `NOT IN` found
zero, with no error, because comparing a value with NULL is never true or false.

SQLite has a check built in. `PRAGMA foreign_key_check;` lists every row that breaks
a declared foreign key, even if checks were off when the row was added.

### Check two CSV files

If the data is still in files, this Python script lists each orphan order. It compares
IDs as text, ignores spaces around them, and needs no extra packages:

```python
import csv

PARENT, PARENT_KEY = "customers.csv", "customer_id"
CHILD, CHILD_ID, CHILD_REF = "orders.csv", "order_id", "customer_id"

with open(PARENT, newline="", encoding="utf-8-sig") as f:
    known = {(row[PARENT_KEY] or "").strip() for row in csv.DictReader(f)}

orphans, blanks = [], []
with open(CHILD, newline="", encoding="utf-8-sig") as f:
    for row in csv.DictReader(f):
        ref = (row[CHILD_REF] or "").strip()
        if not ref:
            blanks.append(row[CHILD_ID])
        elif ref not in known:
            orphans.append((row[CHILD_ID], ref))

for row_id, ref in orphans:
    print(f"{CHILD_ID} {row_id}: no {PARENT_KEY} {ref!r} in {PARENT}")
print(f"orphans: {len(orphans)}, blank references: {len(blanks)}")
```

On our six test orders it printed:

```text
order_id 103: no customer_id '9' in customers.csv
order_id 105: no customer_id '02' in customers.csv
order_id 106: no customer_id '9' in customers.csv
orphans: 3, blank references: 1
```

Order 105 is a formatting problem: `02` should be `2`. Look at each missing ID
before you delete anything. The cause is often a leading zero, a stray character, or
a customer file that was exported too early.

<a id="enable-integrity-existing-data"></a>
## How to add a foreign key to messy data

PostgreSQL will not add a normal foreign key while orphans exist. It stops at the
first one it finds. You can add the rule for new rows now and clean up the old rows
later. This example assumes an `orders` table that was created without a foreign key,
unlike the one above:

```sql
ALTER TABLE orders
  ADD CONSTRAINT orders_customer_fk
  FOREIGN KEY (customer_id) REFERENCES customers (customer_id)
  NOT VALID;
```

After this, a new order for customer 9 was refused, but the three old orphans in our
test table were still there. `NOT VALID` means "do not check the existing rows yet".

Fix the old rows in one of three ways:

- **Correct the reference** if you can prove which customer it meant.
- **Add the missing parent** if that customer is real and was never imported.
- **Set the reference to NULL** if an order is allowed to have no customer.

<a id="repair-integrity-violation"></a>
Keep a copy of the original value, so you can undo a wrong guess. Then ask
PostgreSQL to check everything:

```sql
ALTER TABLE orders VALIDATE CONSTRAINT orders_customer_fk;
```

This fails while any orphan is left. Once it passes, the rule covers the old rows
too.

SQLite cannot add a foreign key to an existing table this way. You create a new table
with the foreign key and copy the rows into it.

<a id="referential-actions"></a>
## Which ON DELETE rule should you use?

`ON DELETE` decides what happens to the orders when someone deletes the customer. We
deleted a parent row under each rule:

| Rule | What happened | Use it when |
|---|---|---|
| `NO ACTION` (default) | Delete refused | The child matters on its own |
| `RESTRICT` | Delete refused | Same, and the check must never wait |
| `CASCADE` | Child row deleted too | The child means nothing alone, like the lines of an invoice |
| `SET NULL` | Child kept, reference emptied | The link is optional |
| `SET DEFAULT` | Child moved to the column's default parent | You have a real "unassigned" row |

If you are not sure, keep the default. A refused delete is easy to fix, and a cascade
can remove far more rows than you expected.

Three details from the tests:

- `SET NULL` on a `NOT NULL` column can be declared, but the delete then fails.
- `SET DEFAULT` failed until the default parent row existed. If the column has no
  default, it empties the reference, like `SET NULL`.
- `NO ACTION` can wait until the end of a transaction if the foreign key is
  `DEFERRABLE INITIALLY DEFERRED`. That let us delete a parent and put it back in one
  transaction. `RESTRICT` refused straight away, even when declared the same way.

`ON UPDATE` takes the same rules for a change to the parent's ID. You rarely need it
if the ID never changes, which is one reason to use a
[surrogate key](/blog/rowset-id-vs-business-keys).

<a id="gaps"></a>
## Four gaps a foreign key can leave

### 1. SQLite does not check by default

SQLite accepted an order for customer 9 and let us delete customer 1, although the
foreign key was declared. Its documentation says the checks are
[off by default and must be turned on for each connection](https://www.sqlite.org/foreignkeys.html):

```sql
PRAGMA foreign_keys = ON;
```

Run it every time you connect, before you start a transaction. In our test, a second
connection to the same file had the checks off again. Running the command inside a
transaction did nothing and gave no error.

### 2. An empty reference is allowed

PostgreSQL accepted an order with no customer at all. That is right if the link is
optional. If every order needs a customer, add `NOT NULL` to the column.

With a key made of two columns, one empty column turns off the check for the whole
pair. Make both columns `NOT NULL` if the reference is required. The
[composite key guide](/blog/composite-primary-key-ai-agents) also covers the optional
case.

### 3. The checks can be switched off

Some import and replication tools turn off the triggers that PostgreSQL uses for
foreign keys. We did the same with `session_replication_role`, which normally needs
superuser rights, and an order for customer 777 went in. PostgreSQL still listed the
foreign key as valid.

Run the orphan query after a large import or a restore, even if the foreign key is
there.

### 4. Deletes can be slow

PostgreSQL does [not add an index to the child column](https://www.postgresql.org/docs/17/ddl-constraints.html)
for you. Without one, it reads the whole child table for each parent you delete.

We deleted 100 parents that had no children, next to a child table of 1,000,000 rows,
three times each way:

| Index on the child column | Time to delete 100 parents |
|---|---|
| No | 5.8 to 6.0 seconds |
| Yes | 0.01 to 0.04 seconds |

The times depend on the machine. The fix is one line:

```sql
CREATE INDEX orders_customer_id_idx ON orders (customer_id);
```

In PostgreSQL this blocks writes to the table until it finishes. On a busy table, use
`CREATE INDEX CONCURRENTLY`, outside a transaction.

<a id="valid-integrity-contract"></a>
<a id="referential-integrity-ai-agents"></a>
## When an AI agent writes the rows

A foreign key can refuse a bad write. It cannot decide what happens next. An agent
that sees "customer 9 is not present" might create a new customer 9 to make the error
go away. Then the reference is valid and points to a customer who was never real.

Give the agent these five rules:

1. **Look up the parent first.** Use its exact ID. A matching name is a reason to
   ask, not a match.
2. **Add the parent before the child**, and only if the agent is allowed to create
   parents.
3. **Store the ID, not the name.** Names change and repeat.
4. **Read the row back after writing.** Do this after a timeout too, because the
   write may have worked. The guide to
   [safe retries](/blog/idempotent-ai-agent-updates) covers that case.
5. **Do not delete or rename a parent** until someone has decided what happens to
   its children.

You can paste this into the agent's instructions and change the names:

```text
orders.customer_id must match a customer_id in customers.
Look up the customer by exact customer_id before you write an order.
If it is missing, stop and report the order and the ID you were given.
Do not create a customer or pick one by name without approval.
After writing, read the order back and look up its customer again.
Never delete a customer or change a customer_id that orders still use.
```

If two systems use different IDs for the same customer, keep the matches in a
[crosswalk table](/blog/crosswalk-table-ai-agents), so the agent does not have to
guess.

<a id="rowset-referential-integrity"></a>
## Linked datasets in Rowset

[Rowset](/) stores private datasets that AI agents read and update through MCP or a
REST API. You can link a column in one dataset to the index column of another, for
example `Orders.customer_id` to `Customers.customer_id`. With enforcement on, which is
the default, Rowset:

- refuses a value that has no matching row in the other dataset
- allows a blank value
- refuses to create the link while unmatched values exist
- refuses to delete a row, or change its index value, while other rows point to it

Deleting a row never deletes the rows that point to it. You update or delete those
first.

The checks protect rows, not whole datasets. Deleting the customers dataset also
removes the link, and the old customer IDs stay behind in the orders dataset.

Rowset makes these checks in its own code when a row is written, not with a database
foreign key for each link. If several agents write to linked datasets at the same
time, compare the IDs again when they finish.

[How to link datasets](/docs/link-datasets) has the MCP calls and REST routes. To try
it with your own data, start with the [quickstart](/docs/quickstart). If you are still
deciding what should be its own dataset, read
[how to model relationships](/blog/relationship-modeling-agent-datasets).

<a id="referential-integrity-faq"></a>
## FAQ

### What is referential integrity in simple terms?

Every reference points to something that exists. An order cannot name a customer who
is not in the customer list.

### Is referential integrity the same as a foreign key?

No. Referential integrity is the state you want. A foreign key is the database rule
that protects it. Data can be free of orphans without a foreign key, but nothing
stops the next bad write.

### What is the difference between data integrity and referential integrity?

Data integrity is the wider idea: correct types, required values, no duplicates, and
sensible amounts. Referential integrity is the part about links between rows.

### What happens if referential integrity is violated?

With a foreign key that is being checked, the database refuses the change. Without
one, the orphan is stored. An ordinary `JOIN` then leaves the row out, so a report by
customer can add up to less than the total of all orders.

### Does a foreign key allow NULL?

Yes, unless the column is also `NOT NULL`. A NULL means "no reference", so it is not
an orphan.
