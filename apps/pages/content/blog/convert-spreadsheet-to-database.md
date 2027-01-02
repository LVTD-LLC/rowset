---
title: "Convert an Excel Spreadsheet to a Database, Step by Step"
description: "Convert a spreadsheet to a database without losing rows. A messy example, what direct imports got wrong, and a tested script with checks."
published_at: 2026-12-26
updated_at: 2027-01-02
author: Rasul Kireev
keywords:
  - convert excel to database
  - convert spreadsheet to database
  - excel to sqlite
  - turn a spreadsheet into a database
topics:
  - dataset design
  - data quality
  - agent workflows
canonical_url: https://rowset.app/blog/convert-spreadsheet-to-database
robots: index, follow
---

To convert a spreadsheet to a database, do it in this order:

1. Decide what one row of the sheet stands for.
2. Split the columns into tables, one for each kind of thing.
3. Load the sheet as plain text into a temporary table.
4. Fix the problems with rules you can run again.
5. Copy the rows into the final tables, which reject bad values.
6. Compare row counts and totals with the sheet.
7. Pick a day to stop editing the sheet.

Importing the file directly looks faster, and it often finishes without an error.
That does not mean the data is right. We imported a small order sheet directly on
December 26, 2026, and the sales total came out exactly twice as high as it should
be.

This guide uses that sheet from start to finish. The script and SQL are below.

- [The example sheet](#example-sheet)
- [What happens if you import it directly](#direct-import)
- [Step 1 and 2: choose the tables](#choose-tables)
- [Step 3 and 4: load the sheet and fix it](#load-and-fix)
- [Step 5 and 6: build the tables and compare](#build-and-compare)
- [Step 7: stop editing the sheet](#switch)
- [Use PostgreSQL or Access instead](#postgresql-access)
- [Keep the tables up to date with an AI agent](#ai-agent)
- [FAQ](#faq)

<a id="example-sheet"></a>
## The example sheet

The orders are made up, but the problems are common ones. This is what a person
sees in Excel. The first number is the row in the sheet:

```text
Row  Order  Date        Customer     Email
2    1001   2026-11-03  Norden Ltd   ap@norden.example
3
4    1002   2026-11-09  Papel SA     compras@papel.example
5    1003   14/11/2026  Norden Ltd.  ap@norden.example
6
7    1004   2026-12-01  Ruiz Hnos    hola@ruiz.example
8    1005   2026-12-04  Papel SA     compras@papel.example
9    Total
```

The same rows continue to the right:

```text
Row  SKU    Item       Qty       Price   Total  Paid
2    00412  Desk lamp  2         24.00   48.00  yes
3    00977  Stapler    5          7.50   37.50  yes
4    00412  Desk lamp  1         24.00   24.00  Y
5    00977  Stapler    10         7.50   75.00  no
6
7    00412  Desk lamp  3         26.00   78.00
8    00310  Tape       12 rolls   2.00   24.00  no
9                                       286.50
```

A person reads it correctly without thinking. A program meets these problems:

- Row 3 belongs to order 1001. Its first four cells are merged with row 2.
- The date in row 5 is text, not a date.
- `Norden Ltd` and `Norden Ltd.` are one customer.
- `12 rolls` is not a number.
- The SKU is stored as 412. Excel only shows it as `00412`.
- Row 6 is blank, and row 9 is a sum, not an order.

<a id="direct-import"></a>
## What happens if you import it directly

We tried two common tools. Neither one is broken. They do what they are told, and
the sheet does not tell them enough.

| Import | Result |
|---|---|
| pandas 3.1.2, `read_excel` then `to_sql` | No error. All eight rows go in, including the blank row and the total |
| DuckDB 2.0.1, `read_xlsx` | Stops with an error at the text date in row 5 |
| DuckDB with `all_varchar = true` | No error. Stops at the blank row, so two of the six order lines are missing |
| DuckDB with `ignore_errors = true, stop_at_empty = false` | No error. The date in row 5 and the quantity in row 8 become blank |

DuckDB [documents both options](https://duckdb.org/docs/2.0/core_extensions/excel.html).
Its default was the most helpful result here, because it refused to guess.

The pandas version gives a working database with wrong answers in it:

| Question | Answer after the import | Correct answer |
|---|---|---|
| What is the sum of the Total column? | 573.00 | 286.50 |
| How many customers are there? | 4 | 3 |
| How much did Norden buy? | 123.00 | 160.50 |
| What is the SKU of the desk lamp? | 412.0 | 00412 |

The total doubles because the Total row is added to the orders. Norden loses 37.50
because row 3 has no customer once the cells are no longer merged.

<a id="choose-tables"></a>
## Step 1 and 2: choose the tables

Finish this sentence first: "One row of this sheet is one ___." Here the answer is
not "order", because order 1001 has two rows. One row is one product on one order.

Then look for facts that repeat. Norden's email is typed on every order, so it can
be right in one row and wrong in the next. Each repeated group becomes its own
table. Microsoft's [database design guide](https://support.microsoft.com/en-us/access/database-design-basics)
calls this dividing the information into subject-based tables.

| Table | One row is | Columns, ID first |
|---|---|---|
| `customers` | one customer | `customer_id`, name, email |
| `products` | one product | `sku`, name |
| `orders` | one order | `order_id`, date, customer, paid |
| `order_lines` | one product on one order | `order_id` and `sku` together, quantity, price |

Three choices in that table are easy to get wrong:

- **Price stays on the order line.** The desk lamp cost 24.00 in November and 26.00
  in December. One price in `products` would change the old orders.
- **Total is not stored.** It is quantity times price, so the database can work it
  out. We use the old totals once, to check the result.
- **Blank stays blank.** Nobody wrote whether order 1004 was paid. That is not the
  same as "no".

Use an ID that already exists and does not change, such as an order number. If
there is none, let the database number the rows, as `customers` does here. Our
guide to [surrogate and natural keys](/blog/rowset-id-vs-business-keys) covers that
choice. Write down what each column means in a
[data dictionary](/blog/data-dictionary-example) while the sheet's owner is there
to ask.

If your sheet is a plain list with no repeated facts, one table is enough. When that
table already exists and its columns have other names or units, a
[source-to-target mapping](/blog/source-to-target-mapping) is a shorter route than the
steps below.

<a id="load-and-fix"></a>
## Step 3 and 4: load the sheet and fix it

We use SQLite because the whole database is one file and there is no server to set
up. You need Python and the openpyxl package:

```bash
pip install openpyxl
```

We ran everything below with Python 3.14, openpyxl 3.1.5, and SQLite 3.53.

Work on a copy of the workbook. Put four SQL files in the same folder as the
script. The first is `fixes.sql`, and it starts empty. The second is
`problems.sql`, which lists everything that needs a decision:

```sql
SELECT sheet_row, 'no SKU, and not the Total row' AS problem, order_id AS value
FROM raw_orders WHERE sku IS NULL AND order_id IS NOT 'Total'
UNION ALL
SELECT sheet_row, 'date is not a real date', order_date
FROM raw_orders WHERE sku IS NOT NULL AND (order_date IS NULL OR order_date IS NOT date(order_date))
UNION ALL
SELECT sheet_row, 'quantity is not a whole number', qty
FROM raw_orders WHERE sku IS NOT NULL AND (qty IS NULL OR qty GLOB '*[^0-9]*')
UNION ALL
SELECT min(sheet_row), 'one email, several customer names', group_concat(DISTINCT customer)
FROM raw_orders WHERE sku IS NOT NULL GROUP BY email HAVING count(DISTINCT customer) > 1
UNION ALL
SELECT min(sheet_row), 'one customer, several emails', group_concat(DISTINCT email)
FROM raw_orders WHERE sku IS NOT NULL GROUP BY customer HAVING count(DISTINCT email) > 1
UNION ALL
SELECT min(sheet_row), 'one item, several SKUs', group_concat(DISTINCT sku)
FROM raw_orders WHERE sku IS NOT NULL GROUP BY item HAVING count(DISTINCT sku) > 1
UNION ALL
SELECT min(sheet_row), 'one SKU, several item names', group_concat(DISTINCT item)
FROM raw_orders WHERE sku IS NOT NULL GROUP BY sku HAVING count(DISTINCT item) > 1
UNION ALL
SELECT sheet_row, 'total is not quantity x price', total
FROM raw_orders WHERE sku IS NOT NULL AND abs(total - qty * price) > 0.005
ORDER BY 1;
```

Some of these may be fine in your data. A customer can have two emails, for example.
Remove a check only after you have looked at what it finds.

Save this as `convert.py`:

```python
import datetime, os, sqlite3, sys
from openpyxl import load_workbook

# Heading in the sheet -> column name in the database
COLUMNS = {
    "Order": "order_id", "Date": "order_date", "Customer": "customer",
    "Email": "email", "SKU": "sku", "Item": "item", "Qty": "qty",
    "Price": "price", "Total": "total", "Paid": "paid",
}
IDS = ["Order", "SKU"]      # headings that hold IDs

def as_text(cell):
    value, shown_as = cell.value, cell.number_format
    if value is None or str(value).strip() == "":
        return None
    if isinstance(value, datetime.datetime):
        return value.date().isoformat() if value.time() == datetime.time() else value.isoformat(" ")
    if isinstance(value, float) and value.is_integer():
        value = int(value)                          # 24.0 is saved as 24
    if isinstance(value, int) and set(shown_as) == {"0"}:
        return str(value).zfill(len(shown_as))      # 412 shown as 00412
    return str(value).strip()

if len(sys.argv) != 4:
    sys.exit("usage: python3 convert.py WORKBOOK SHEET NEW_DATABASE")
workbook, sheet, database = sys.argv[1:]
if os.path.exists(database):
    sys.exit(f"{database} already exists. Delete it or choose another name.")

values = load_workbook(workbook, data_only=True)[sheet]    # results of formulas
formulas = load_workbook(workbook)[sheet]                  # the formulas
headings = [cell.value for cell in values[1]]
if sorted(map(str, headings)) != sorted(COLUMNS):
    sys.exit(f"Headings do not match COLUMNS: {headings}")

rows = {}
for row in values.iter_rows(min_row=2):
    for cell in row:
        where, shown_as = cell.coordinate, cell.number_format
        if formulas[where].data_type == "f" and cell.value is None:
            sys.exit(f"{where} has a formula but no saved result. Open the file in Excel "
                     "and save it. If the result is meant to be empty, clear the cell.")
        if cell.data_type == "e":
            sys.exit(f"{where} contains the error {cell.value}. Correct it first.")
        if (headings[cell.column - 1] in IDS and isinstance(cell.value, (int, float))
                and shown_as != "General" and set(shown_as) != {"0"}):
            sys.exit(f"{where} is an ID with the number format {shown_as}. "
                     "Change the column to text, as people see it.")
    rows[row[0].row] = [as_text(cell) for cell in row]
for area in values.merged_cells.ranges:                    # fill merged cells
    if area.min_row > 1:
        first = rows[area.min_row][area.min_col - 1]
        for r in range(area.min_row, area.max_row + 1):
            for c in range(area.min_col, area.max_col + 1):
                rows[r][c - 1] = first

db = sqlite3.connect(database, isolation_level=None)
db.execute("PRAGMA foreign_keys = ON")
names = [COLUMNS[h] for h in headings]
db.execute(f"CREATE TABLE raw_orders (sheet_row INTEGER, {' TEXT, '.join(names)} TEXT)")
marks = ", ".join("?" * (len(names) + 1))
db.executemany(f"INSERT INTO raw_orders VALUES ({marks})",
               [[r, *cells] for r, cells in rows.items() if any(cells)])

db.execute("CREATE TABLE sheet_copy AS SELECT * FROM raw_orders")   # never changed
db.executescript(open("fixes.sql", encoding="utf-8").read())
problems = db.execute(open("problems.sql", encoding="utf-8").read()).fetchall()
for sheet_row, problem, value in problems:
    print(f"row {sheet_row}: {problem}: {value}")
if problems:
    sys.exit(f"{len(problems)} problems. No tables built. Add fixes and use a new database name.")

try:
    db.executescript(open("build.sql", encoding="utf-8").read())
except sqlite3.Error as error:
    sys.exit(f"build.sql stopped: {error}. No tables built.")
different = False
for name, in_sheet, in_database in db.execute(open("compare.sql", encoding="utf-8").read()):
    print(f"{name}: sheet {in_sheet}, database {in_database}")
    different = different or in_sheet != in_database
if different:
    sys.exit(f"The numbers differ. Find out why before you use {database}.")
```

Before you use it on your own sheet:

- Put the headings in row 1, and list every one of them in `COLUMNS`.
- List the headings that hold IDs in `IDS`.
- Change the column names in the four SQL files. They treat a row with a `sku` as an
  order line, so use a column that is always filled in.
- They also expect a row labelled exactly `Total`. If you have none, see the
  comparison step below.

The script loads every value as text and keeps the row number from the sheet. It
fills only cells that are really merged. A cell that is just blank stays blank,
because copying the value above it would be a guess. It also reads the result of
each formula, and stops if there is none or if the result is an error such as `#N/A`.
[openpyxl](https://openpyxl.readthedocs.io/en/stable/tutorial.html) can only see
the result that was stored when the file was last saved.

Leave `build.sql` and `compare.sql` for the next step, and run it:

```bash
python3 convert.py orders.xlsx Orders try1.db
```

```text
row 2: one email, several customer names: Norden Ltd,Norden Ltd.
row 5: date is not a real date: 14/11/2026
row 8: quantity is not a whole number: 12 rolls
3 problems. No tables built. Add fixes and use a new database name.
```

Each problem is a question for someone who knows the orders. Does "12 rolls" mean
12, or one pack of 12? Is it the 14th of November?

One text date is also a reason to check the real dates. If someone typed days first
and Excel expected months first, `09/11/2026` became September 11 and only impossible
dates such as `14/11/2026` stayed as text.

Put each answer in `fixes.sql`:

```sql
-- One line per decision, so the same fixes can be run again on switch day.
UPDATE raw_orders SET order_date = '2026-11-14' WHERE order_id = '1003' AND order_date = '14/11/2026';
UPDATE raw_orders SET qty = '12' WHERE order_id = '1005' AND qty = '12 rolls';
UPDATE raw_orders SET customer = 'Norden Ltd' WHERE customer = 'Norden Ltd.';
```

Every line names the old value, and the first two also name the order. If someone corrects the sheet before
you switch, the line changes nothing. And because the fixes are in a file, you do
not have to remember them when you convert the sheet for the last time.

<a id="build-and-compare"></a>
## Step 5 and 6: build the tables and compare

This is `build.sql`. The rules in it matter more than the copying:

```sql
BEGIN;

CREATE TABLE customers (
  customer_id INTEGER PRIMARY KEY,
  name        TEXT NOT NULL,
  email       TEXT NOT NULL UNIQUE
) STRICT;

CREATE TABLE products (
  sku  TEXT PRIMARY KEY,
  name TEXT NOT NULL
) STRICT;

CREATE TABLE orders (
  order_id    TEXT PRIMARY KEY,
  order_date  TEXT NOT NULL CHECK (order_date IS date(order_date)),
  customer_id INTEGER NOT NULL REFERENCES customers,
  paid        INTEGER CHECK (paid IN (0, 1))   -- blank means nobody has checked
) STRICT;

CREATE TABLE order_lines (
  order_id TEXT NOT NULL REFERENCES orders,
  sku      TEXT NOT NULL REFERENCES products,
  qty      INTEGER NOT NULL CHECK (qty > 0),
  price    REAL NOT NULL CHECK (price >= 0),   -- the price on that order
  PRIMARY KEY (order_id, sku)
) STRICT;

INSERT INTO customers (name, email)
SELECT DISTINCT customer, email FROM raw_orders WHERE sku IS NOT NULL;

INSERT INTO products
SELECT DISTINCT sku, item FROM raw_orders WHERE sku IS NOT NULL;

INSERT INTO orders
SELECT DISTINCT r.order_id, r.order_date, c.customer_id,
       CASE lower(r.paid) WHEN 'yes' THEN 1 WHEN 'y' THEN 1
                          WHEN 'no' THEN 0 WHEN 'n' THEN 0 ELSE r.paid END
FROM raw_orders r LEFT JOIN customers c ON c.email = r.email
WHERE r.sku IS NOT NULL;

INSERT INTO order_lines
SELECT order_id, sku, qty, price FROM raw_orders WHERE sku IS NOT NULL;

COMMIT;
```

[`STRICT`](https://www.sqlite.org/stricttables.html) makes SQLite refuse text in a
number column. It needs SQLite 3.37 or later. `REFERENCES` stops an order from
pointing to a customer who does not exist, but SQLite checks that only when
[foreign keys are turned on](https://www.sqlite.org/foreignkeys.html) for each
connection. The script does that. Any other program that writes to the file must
do it too. If the data is already loaded, first
[look for orphan rows](/blog/referential-integrity-ai-agents#find-orphans).

The last file, `compare.sql`, checks the result against the sheet:

```sql
SELECT 'order lines', (SELECT count(*) FROM sheet_copy WHERE sku IS NOT NULL),
                      (SELECT count(*) FROM order_lines)
UNION ALL
SELECT 'orders', (SELECT count(DISTINCT order_id) FROM sheet_copy WHERE sku IS NOT NULL),
                 (SELECT count(*) FROM orders)
UNION ALL
SELECT 'total', (SELECT round(total, 2) FROM sheet_copy WHERE order_id = 'Total'),
                (SELECT round(sum(qty * price), 2) FROM order_lines);
```

Run the script again with a new database name:

```bash
python3 convert.py orders.xlsx Orders shop.db
```

```text
order lines: sheet 6, database 6
orders: sheet 5, database 5
total: sheet 286.5, database 286.5
```

The sheet numbers come from a copy that `fixes.sql` never touches. If a fix removes a
row on purpose, the count will differ by that row. If your sheet has no total, add up
the column in Excel and put that number in `compare.sql` in place of the first query
for `total`.

To look inside `shop.db`, open it in a free viewer such as
[DB Browser for SQLite](https://sqlitebrowser.org/). This query shows what each
customer bought:

```sql
SELECT c.name, round(sum(l.qty * l.price), 2) AS bought
FROM order_lines l
JOIN orders o ON o.order_id = l.order_id
JOIN customers c ON c.customer_id = o.customer_id
GROUP BY c.customer_id
ORDER BY c.name;
```

It returns three customers, with 160.50 for Norden.

We then broke the sheet on purpose to see what gets through:

| Change to the sheet | What caught it |
|---|---|
| Changed a product name to the error `#N/A` | `convert.py` |
| Deleted the SKU in row 7 | `problems.sql` |
| Misspelled Norden's email in one order | `problems.sql`: one customer, several emails |
| Stored one lamp's SKU without its zeros | `problems.sql`: one item, several SKUs |
| Changed `Y` to `maybe` in the Paid column | `build.sql`: text in a number column |
| Gave orders from two customers the same number | `build.sql`: the order number must be unique |
| Deleted a customer's email | `build.sql`: the email is required |
| Deleted order line 4 but left the old total | `compare.sql`: 286.5 in the sheet, 262.5 in the database |

The last one is why you compare a total as well as the row count. The count matched,
because the line was missing on both sides. PGSandbox reached a similar conclusion
in [its test of eight database migrations](https://pgsandbox.dev/blog/database-migration-testing-agent-pr):
one finished without an error and left an order with no total.

Then pick five rows from the sheet and read them in the database.

The checks have limits. They cannot tell that a real date is the wrong date. If two
orders share a number, date, customer, and paid value, they become one order. A
customer whose name and email are both typed differently counts as two. This was also a
small sheet, and we did not test speed.

<a id="switch"></a>
## Step 7: stop editing the sheet

If people keep typing in the sheet after you convert it, you have two versions and
no way to know which is right. Plan the switch:

1. Tell everyone the day and time.
2. Make the sheet read-only at that time.
3. Run the script one last time with the same `fixes.sql`, and handle anything new.
4. Compare the counts and totals.
5. Point people and programs to the database.
6. Keep the old sheet, still read-only, with the date in its name.

If someone changed the sheet after your trial run, you can
[compare the two versions by ID](/blog/compare-two-csv-files) to see what moved.

After the switch, export from the database when someone wants a spreadsheet. Edits
to the export do not come back by themselves.

<a id="postgresql-access"></a>
## Use PostgreSQL or Access instead

**PostgreSQL** suits data that several people or programs change at once. The steps
are the same. We exported `raw_orders` to a CSV file, loaded it into a table with
only text columns, and ran a changed `build.sql` on version 17.12. It gave the same
six lines and 286.50. These are the changes:

| SQLite | PostgreSQL |
|---|---|
| `STRICT` | Remove it. Types are always checked |
| `customer_id INTEGER PRIMARY KEY` | `customer_id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY` |
| `order_date TEXT` with a check | `order_date date`, filled from `order_date::date` |
| `paid INTEGER` and the `CASE` | `paid boolean`, filled from `paid::boolean` |
| `price REAL` | `price numeric(10,2)`, filled from `price::numeric` |
| `qty INTEGER` | The same, filled from `qty::integer` |

Fix text dates before you load them. With the default setting on our server,
PostgreSQL rejected `14/11/2026` but read `03/11/2026` as March 11 without a
warning. In this sheet it would have meant November 3. The order of day and month
comes from the
[DateStyle setting](https://www.postgresql.org/docs/current/datatype-datetime.html).

**Microsoft Access** is the route without code on Windows. We did not test it. Its
documentation says you import
[one worksheet at a time](https://support.microsoft.com/en-us/access/import-or-link-to-data-in-an-excel-workbook)
under **External Data**, that you cannot skip rows, and that Access looks at the
first eight rows to choose each column's type. Merged cells leave blanks there too.
So unmerge the cells, fill in the values, and delete blank and total rows first.
Afterwards, the
[Table Analyzer](https://support.microsoft.com/en-us/access/normalize-your-data-using-the-table-analyzer)
can split one wide table into related ones.

If people will still do most of the editing in a grid, a tool such as Airtable or
Grist may suit them better than a plain database. See
[Airtable vs Google Sheets](/blog/airtable-vs-google-sheets) for what the switch costs. Our
[spreadsheet database guide](/blog/spreadsheet-database-for-ai-agents) compares
those options.

<a id="ai-agent"></a>
## Keep the tables up to date with an AI agent

An AI agent can help twice: with the conversion, and with the updates after it.

For the conversion, let the agent write the files and let a person answer the
questions. We have not tested this prompt, so check the first result closely:

```text
Convert a copy of orders.xlsx with convert.py. Do not edit the workbook.
First tell me what one row of the sheet stands for and which tables you suggest.
Wait for my answer.
Then adapt COLUMNS, problems.sql, build.sql and compare.sql, and run the script.
For each problem, show me the row and your suggested fix. Add it to fixes.sql
only after I agree. Never fill in a blank or drop a row on your own.
Finish with the counts and totals from the sheet and from the database.
```

For the updates, the agent needs to find one row by its ID, change it, and be
refused when a value is wrong. A database gives you that if you also give the agent
a safe way to connect to it.

[Rowset](/), which we make, is one option if you do not want to run a database for
this. An agent creates the tables as datasets and works on single rows through
[MCP, REST, or the command line](/docs/work-with-rows). For the example, that means:

- Each table becomes a dataset with its ID as the index. Rowset refuses a second row
  with the same index value.
- An index is one column. For `order_lines`, join the two parts into one value, such
  as `1001:00412`. The guide to [composite keys](/blog/composite-primary-key-ai-agents)
  shows how to do that safely.
- A [relationship with enforcement on](/docs/link-datasets) refuses an order that
  points to a missing customer. It still accepts an order with the customer left blank.
- A dataset can start with up to 1,000 rows. After that, rows are added one at a
  time.

Rowset does not read your workbook or keep it in sync, so do the steps above first.
It has no SQL queries that join tables. If you need those, or many thousands of new
rows a day, stay with PostgreSQL. If one person keeps a short list and it works, a
spreadsheet is fine.

To try it, export your cleaned tables and follow the
[quickstart](/docs/quickstart) with the smallest one.

<a id="faq"></a>
## FAQ

### Can Excel save a file as a database?

No. Microsoft says
[there is no way to save an Excel workbook as an Access database](https://support.microsoft.com/en-us/access/import-or-link-to-data-in-an-excel-workbook).
You import the data into a database instead.

### Can I convert Excel to a database online?

There are websites that turn a workbook into a SQLite or SQL file. Do not upload
customer or price data to one you have not checked. Before you trust it, build a
small sheet with a merged cell, a blank row, and a total row, and look at what comes
out.

### How do I convert a Google Sheet to a database?

Download it as an Excel file and follow the same steps. We tested the script with an
Excel-format file made for this guide, not with a Google Sheets download, so compare
the counts and totals carefully.

### How many tables do I need?

One for each kind of thing you would describe with its own ID. If you keep typing
the same facts in several rows, those facts belong in another table. If nothing
repeats, use one table.

### What if I only have a CSV file?

A CSV file has no merged cells or number formats, so that information is already
lost. Leading zeros may be gone too. Go back to the workbook if you can. If not,
check the file with our [CSV validator](/tools/csv-validator), then load it as text
and continue from step 4.
