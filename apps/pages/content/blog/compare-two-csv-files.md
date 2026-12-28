---
title: "How to Compare Two CSV Files for Differences by Key"
description: "Compare two CSV files by ID, not by line. A tested Python script, results from six other methods, and rules for applying the changes safely."
published_at: 2026-12-22
updated_at: 2026-12-28
author: Rasul Kireev
keywords:
  - compare two csv files
  - compare two csv files for differences
  - compare two csv files python
  - csv diff by key
topics:
  - data quality
  - dataset operations
  - agent workflows
canonical_url: https://rowset.app/blog/compare-two-csv-files
image: /static/vendors/images/logo.png
image_alt: Rowset logo
robots: index, follow
---

To compare two CSV files for differences, match the rows by an ID column, then
compare the cells in each matched pair. A plain text comparison works line by
line, so it reports every row as different when the export is sorted another way
or a column has moved.

Matching by ID gives you three lists:

- **Added:** the ID is only in the new file.
- **Removed:** the ID is only in the old file.
- **Changed:** the ID is in both files, but at least one value differs.

To see these lists without installing anything, use our
[CSV compare tool](/tools/csv-compare). It runs in your browser, and the files are
not uploaded.

We made a small pair of files with common export problems in them and ran seven
methods on it on December 22, 2026. The results, a script you can copy, and
advice on using the differences are below.

- [The test files](#the-test-files)
- [What each method reported](#what-each-method-reported)
- [Compare two CSV files with a Python script](#python-script)
- [Use pandas or SQL instead](#pandas-or-sql)
- [Compare two CSV files in Excel](#excel)
- [Four things that give a wrong answer](#wrong-answers)
- [Apply the differences to a table you maintain](#apply-the-differences)
- [FAQ](#faq)

<a id="the-test-files"></a>
## The test files

These are two made-up exports of a product list. Save the first as `old.csv`:

```csv
sku,name,price,stock,supplier
00412,Desk lamp,24.00,18,Norden
412,Lamp shade,9.50,40,Norden
A-100,Notebook,3.20,250,Papel
A-101,"Pen, blue",1.10,900,Papel
A-102,Stapler,7.50,35,Papel
B-200,Tape,2.00,,Ruiz
B-201,Scissors,5.40,60,Ruiz
```

Save the second as `new.csv`:

```csv
sku,supplier,name,price,stock
B-201,Ruiz,Scissors,5.40,60
B-200,Ruiz,Tape,2.00,0
A-103,Papel,Eraser,0.80,500
A-102,Papel,Stapler,7.5,35
A-101,Papel,"Pen, blue",1.25,900
412,Norden,Lamp shade,9.50,40
00412,Norden,Desk lamp,24.00,12
```

The new file is in reverse order and its `supplier` column has moved. Neither of
those is a change to a product. The real differences are:

| SKU | Difference |
|---|---|
| `A-103` | Added |
| `A-100` | Removed |
| `A-101` | Price went from 1.10 to 1.25 |
| `00412` | Stock went from 18 to 12 |
| `B-200` | Stock went from blank to 0 |

`A-102` went from `7.50` to `7.5`. That is the same price written differently, so
the right answer is five differences, not six.

<a id="what-each-method-reported"></a>
## What each method reported

For the last column, we added a second `A-101` row with another price to the new
file and ran the comparison again.

| Method | Result on the test files | When an ID appears twice |
|---|---|---|
| `diff` (GNU 3.10) | Every line differs, even after sorting both files | Does not know what an ID is |
| [csv-diff](https://github.com/simonw/csv-diff) 1.2 | All five, plus `7.50` to `7.5` | Uses the last row, no warning |
| [daff](https://github.com/paulfitz/daff) 1.4.2 | All five, plus `7.50` to `7.5` | Shows one row removed and two added |
| [qsv](https://github.com/dathere/qsv) 30.0.0 `diff` | Every row differs until the columns are in the same order, then all five plus `7.50` to `7.5` | Uses either row, no warning |
| pandas 3.1.2, read as text | All five, plus `7.50` to `7.5` | Stops, if you ask it to check |
| DuckDB 2.0.1, SQL join | Exactly the five | Returns both matches |
| The script below | Exactly the five | Stops and names the line |

If you want to look at the differences once, csv-diff is the shortest route:

```bash
pip install csv-diff
csv-diff old.csv new.csv --key=sku
```

daff suits files kept in Git, because it can show table differences there. The
help text for `qsv diff` says that key values must be unique in each file, and it
means it: in 40 runs on the file with a repeated ID, qsv used the first row 24
times and the second row 16 times.

This was a test of correctness on seven rows. We did not measure speed or try
large files.

A broken row can show up as a false change. If you are not sure the files are
clean, run both through our [CSV validator](/tools/csv-validator) first. It lists
rows with the wrong number of columns by line number, and repeated IDs once you
choose the ID column.

<a id="python-script"></a>
## Compare two CSV files with a Python script

This script needs Python 3 and no extra packages. It stops when an ID is blank or
repeated, and it treats `7.50` and `7.5` as equal only in the columns you say are
numbers.

Save it as `compare_csv.py`:

```python
import argparse, csv, sys
from decimal import Decimal, InvalidOperation

def stop(message):
    print(message, file=sys.stderr)
    sys.exit(2)

def load(path, key):
    try:
        return read(path, key)
    except (OSError, UnicodeDecodeError, csv.Error) as error:
        stop(f"{path}: {error}")

def read(path, key):
    with open(path, newline="", encoding="utf-8-sig") as f:
        reader = csv.DictReader(f, strict=True)
        columns = reader.fieldnames or []
        if key not in columns:
            stop(f"{path}: no column named {key!r}")
        if len(set(columns)) != len(columns):
            stop(f"{path}: two columns have the same name")
        rows = {}
        for row in reader:
            if None in row or None in row.values():
                stop(f"{path}, line {reader.line_num}: wrong number of fields")
            value = row[key]
            if not value.strip():
                stop(f"{path}, line {reader.line_num}: {key} is blank")
            if value in rows:
                stop(f"{path}, line {reader.line_num}: {key} {value!r} appears twice")
            rows[value] = row
    return columns, rows

def same(old, new, is_number):
    if old == new:
        return True
    if is_number and "_" not in old + new:
        try:
            return Decimal(old) == Decimal(new)
        except InvalidOperation:
            return False
    return False

parser = argparse.ArgumentParser(description="Compare two CSV files by key.")
parser.add_argument("old")
parser.add_argument("new")
parser.add_argument("--key", required=True)
parser.add_argument("--number", action="append", default=[],
                    help="column to compare as a number; repeat for more")
args = parser.parse_args()

old_columns, old_rows = load(args.old, args.key)
new_columns, new_rows = load(args.new, args.key)
for name in old_columns:
    if name not in new_columns:
        print(f"column only in {args.old}: {name}", file=sys.stderr)
for name in new_columns:
    if name not in old_columns:
        print(f"column only in {args.new}: {name}", file=sys.stderr)
shared = [c for c in old_columns if c in new_columns and c != args.key]
for name in args.number:
    if name not in shared:
        stop(f"--number {name}: not a column in both files")

changes = []
for key, row in new_rows.items():
    if key not in old_rows:
        changes.append([key, "added", "", "", ""])
        continue
    for column in shared:
        before, after = old_rows[key][column], row[column]
        if not same(before, after, column in args.number):
            changes.append([key, "changed", column, before, after])
for key in old_rows:
    if key not in new_rows:
        changes.append([key, "removed", "", "", ""])

sys.stdout.reconfigure(encoding="utf-8", newline="")
out = csv.writer(sys.stdout, lineterminator="\n")
out.writerow([args.key, "change", "column", "old", "new"])
out.writerows(changes)
kinds = [c[1] for c in changes]
edited = len({c[0] for c in changes if c[1] == "changed"})
print(f"{kinds.count('added')} added, {kinds.count('removed')} removed, "
      f"{edited} changed, {len(old_rows)} old rows, {len(new_rows)} new rows",
      file=sys.stderr)
sys.exit(1 if changes or set(old_columns) != set(new_columns) else 0)
```

Run it on the two files:

```bash
python3 compare_csv.py old.csv new.csv --key sku --number price --number stock > changes.csv
```

With Python 3.13 it printed this summary:

```text
1 added, 1 removed, 3 changed, 7 old rows, 7 new rows
```

and wrote this `changes.csv`:

```csv
sku,change,column,old,new
B-200,changed,stock,,0
A-103,added,,,
A-101,changed,price,1.10,1.25
00412,changed,stock,18,12
A-100,removed,,,
```

There is one line for each changed cell, so a person can review the list and a
program can work through it. If you open it in Excel, import it with the ID column
set to Text, as shown [below](#excel). Otherwise `00412` turns into `412`, which
is a different product here.

Like `diff`, the script exits with 0 when the files match, 1 when they differ,
and 2 when it could not compare them.

The script does not compare a column that exists in only one file. It prints the
name of that column instead. If you see a column you care about there, fix the
header and run it again.

The files must be UTF-8 and separated by commas. For files separated by
semicolons, add `delimiter=";"` inside `csv.DictReader(...)`. Numbers must be
plain: `1,000` and `1000` are reported as different. Both files are read into
memory, so try the SQL version if they do not fit.

<a id="pandas-or-sql"></a>
## Use pandas or SQL instead

If you already work in pandas, an outer merge does the matching:

```python
import pandas as pd

old = pd.read_csv("old.csv", dtype=str, keep_default_na=False)
new = pd.read_csv("new.csv", dtype=str, keep_default_na=False)

both = old.merge(new, on="sku", how="outer", suffixes=("_old", "_new"),
                 indicator="found_in", validate="one_to_one")

print(both.loc[both["found_in"] == "right_only", "sku"].tolist())  # added
print(both.loc[both["found_in"] == "left_only", "sku"].tolist())   # removed

matched = both[both["found_in"] == "both"]
for column in ["name", "price", "stock", "supplier"]:
    before, after = matched[f"{column}_old"], matched[f"{column}_new"]
    edited = matched.loc[before != after, ["sku", f"{column}_old", f"{column}_new"]]
    if len(edited):
        print(edited.to_string(index=False))
```

Two settings matter here. `dtype=str` keeps IDs as text, and
[`validate="one_to_one"`](https://pandas.pydata.org/docs/reference/api/pandas.DataFrame.merge.html)
raises an error when an ID is repeated. pandas also has a `DataFrame.compare`
method, but it
[needs identical row and column labels](https://pandas.pydata.org/docs/reference/api/pandas.DataFrame.compare.html).
On our files it raised a `ValueError`.

In DuckDB, you can query the two files directly:

```sql
SELECT coalesce(o.sku, n.sku) AS sku,
       CASE WHEN o.sku IS NULL THEN 'added'
            WHEN n.sku IS NULL THEN 'removed'
            ELSE 'changed' END AS change,
       o.price AS old_price, n.price AS new_price,
       o.stock AS old_stock, n.stock AS new_stock
FROM read_csv('old.csv', all_varchar = true) AS o
FULL JOIN read_csv('new.csv', all_varchar = true) AS n ON o.sku = n.sku
WHERE o.sku IS NULL OR n.sku IS NULL
   OR o.name IS DISTINCT FROM n.name
   OR o.supplier IS DISTINCT FROM n.supplier
   OR (o.price IS DISTINCT FROM n.price
       AND (try_cast(o.price AS DOUBLE) = try_cast(n.price AS DOUBLE)) IS NOT TRUE)
   OR (o.stock IS DISTINCT FROM n.stock
       AND (try_cast(o.stock AS DOUBLE) = try_cast(n.stock AS DOUBLE)) IS NOT TRUE)
ORDER BY sku;
```

[`all_varchar`](https://duckdb.org/docs/2.0/data/csv/overview) turns off type
guessing. The two longer conditions skip a price or stock value only when both
sides are the same number. The query also finds changed names and suppliers, but
you need to add those columns to the `SELECT` list to see them. It does not check
for repeated IDs.

<a id="excel"></a>
## Compare two CSV files in Excel

We did not test Excel. These steps come from Microsoft's documentation.

1. Import each file with **Data > From Text/CSV** and set the ID column to Text.
   Excel otherwise
   [removes leading zeros](https://support.microsoft.com/en-us/excel/keeping-leading-zeros-and-large-numbers)
   from values such as `00412`.
2. Put the files on two sheets named `old` and `new`.
3. On the `old` sheet, put this in F2 to find each new price by ID:
   `=XLOOKUP(A2, new!A:A, new!D:D, "not in new file")`.
   [XLOOKUP](https://support.microsoft.com/en-us/excel/functions/xlookup-function)
   looks for an exact match by default. It is not available in Excel 2016 or 2019.
4. In G2, compare it with the old price: `=IF(C2=F2, "same", "changed")`. Copy
   both formulas down, and repeat them for each column you care about.
5. Look up the IDs from the `new` sheet in the `old` one to find added rows.

Check blank cells by hand, because a formula may show a blank as 0.

Microsoft 365 Apps for enterprise and equivalent editions also include
[Spreadsheet Compare](https://support.microsoft.com/en-us/excel/compare-two-versions-of-a-workbook-by-using-spreadsheet-compare),
which highlights differences between two workbooks. It runs only on Windows.

<a id="wrong-answers"></a>
## Four things that give a wrong answer

**IDs that turn into numbers.** We made a second pair of files where every SKU was
digits only. With default settings, pandas read both `00412` and `412` as the
number 412. Two products became one ID, and the merge returned four rows where
there should have been two. Polars has the same trap, as
[Built with Rust's test of ID columns](https://builtwithrust.com/guides/polars-csv-schema-inference)
shows.

**Repeated IDs.** If `A-101` appears twice with two prices, no tool can know which
is right. In our test, csv-diff used the last one, qsv used either, and neither
gave a warning. Find out why the ID is repeated before you compare. Sometimes the real key is
[two columns together](/blog/composite-primary-key-ai-agents), such as SKU and
warehouse.

**Blank and zero.** `B-200` went from blank to 0. Blank may mean nobody counted
the stock, while 0 means there is none. Keep that as a difference, and write down
what a blank means in a [data dictionary](/blog/data-dictionary-example).

**A file that is cut short.** When we kept only the first two products of
`new.csv`, the script reported five removed. Nothing in the file says it is
incomplete. Built with Django describes
[an export that stopped after one product](https://builtwithdjango.com/blog/django-csv-export-management-command)
and still opened without an error. If far more rows are missing than usual, check
the export before you believe the list.

<a id="apply-the-differences"></a>
## Apply the differences to a table you maintain

Often you compare two exports because you keep your own copy of the data, with
notes or corrections added. Replacing that copy with the new file would erase
your edits.

Compare the new export with **the previous export from the same source**, not with
your edited table. The first comparison tells you what the source changed. The
second mixes that with everything you changed yourself.

Then handle each kind of difference by its own rule:

| Difference | What to do |
|---|---|
| Changed, and your table still has the `old` value | Update that one cell |
| Changed, but your table has some other value | Stop. Someone edited it, so a person decides |
| Changed to blank | Ask whether the source cleared it or lost it |
| Added | Check that the ID is not in your table, then create the row |
| Removed | Mark it inactive. Do not delete it from one missing line |

The second rule is why `changes.csv` keeps the old value. Suppose you corrected
the price of `A-101` to 1.20 last week. The list says 1.10 became 1.25. Your table
says 1.20, so the row needs a decision, and an automatic update would have hidden
your correction.

If an AI agent does this work, have it run the script and act on the short list.
Asking a model to read two long files and spot the differences gives you no way to
tell whether it skipped a row. You can start from these instructions:

```text
Run compare_csv.py on the previous and new supplier exports. Use sku as the key
and compare price and stock as numbers.
Stop and tell me if the script exits with anything other than 0 or 1, prints an
error or a missing column, or removes more than 5% of the rows.
For each changed cell, read the current row by sku first.
- If "new" is blank, do not update. Add it to a conflict list.
- If the current value already equals "new", skip it.
- If the current value equals "old", update only that column to "new".
- Otherwise add it to the conflict list and leave the row alone.
For added rows, look up the sku first. If it already exists, add it to the
conflict list. If not, create it from the new export.
For removed rows, set status to "inactive". Never delete a row.
Read each row back after writing. Report the counts and the conflict list.
```

The 5% limit is only an example. Choose one that fits how much your source
normally changes. These lines guide the agent but do not restrict it, so check
its report.

Keep the previous export until every difference is applied or on the conflict
list. If you switch to the new export too early, the next comparison will not show
the changes you skipped.

[Rowset](/), which we make, is one place to keep a table like this. Each row has
a unique index such as `sku`, and an agent can read or update one row by that
value through [MCP, REST, or the command line](/docs/work-with-rows). Updating
`price` leaves your notes column alone, and creating a second row with the same
index value is rejected. You can also export the table to CSV and run the same
script on two snapshots:

```bash
rowset export "{dataset_key}" csv --output today.csv
python3 compare_csv.py yesterday.csv today.csv --key sku
```

Rowset does not fetch files from your supplier, and rows are updated one at a
time. If thousands of rows change in every export, load them into a database
instead. If the list is short and only people edit it, a spreadsheet and this
script are enough. If the table you maintain is still an Excel sheet, see how to
[convert the spreadsheet to a database](/blog/convert-spreadsheet-to-database).

To try it with your own list, follow the [quickstart](/docs/quickstart) and use
the ID column from your export as the index.

<a id="faq"></a>
## FAQ

### How do I compare two CSV files if the rows are in a different order?

Match them by an ID column. Sorting both files first helps `diff` only when the
columns are also in the same order and every value is written the same way.

### Can I use an online CSV comparison tool?

Yes, if you know where the files go. Do not upload customer, price, or staff data
to a site you have not checked. Our [CSV compare tool](/tools/csv-compare) reads
both files in your browser and does not upload them. Test any tool with two rows
in swapped order, to see whether it matches by ID or by line.

### What if there is no ID column?

Look for columns that identify a row together, such as email and signup date, and
join them into one key column in both files. If no combination is unique, you can
list lines that exist in only one file, but you cannot say which row changed into
which. The guide to [choosing an index column](/blog/choose-index-column-agent-rows)
covers this choice. If names or addresses are spelled differently in each file,
use [data matching](/blog/data-matching-ai-agents) to pair the rows first.

### Can I compare two CSV files with different columns?

Yes. The script compares the columns both files share and names the ones that
exist in only one. A renamed column shows up as one missing and one new, so rename
it back in one file before you compare.

### Can ChatGPT or Claude compare two CSV files?

They can, and the safer way is to have them run a script and explain its output.
Then you can run the same script yourself and check that the counts match.
