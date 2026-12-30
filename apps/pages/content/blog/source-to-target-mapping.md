---
title: "Source-to-Target Mapping: Example, Template, and Script"
description: "A source-to-target mapping example you can copy: a CSV template, the mistakes a plain column rename makes, and a short script that runs the mapping."
published_at: 2026-12-30
updated_at: 2026-12-30
author: Rasul Kireev
keywords:
  - source to target mapping
  - source to target mapping template
  - data mapping example
  - data mapping template
  - schema mapping
topics:
  - dataset design
  - data quality
  - agent workflows
canonical_url: https://rowset.app/blog/source-to-target-mapping
robots: index, follow
---

A source-to-target mapping is a table that says where each column in a new system
comes from and how its value changes on the way. It has one row for each target
column, plus a row for each old column you leave out on purpose.

Here is a source-to-target mapping example for moving customers out of an old
billing system:

| Target | Source | Rule | Detail |
|---|---|---|---|
| `customer_id` | `AcctNo` | copy | Keep the leading zeros |
| `name` | `Company` | copy | |
| `country` | `Country` | lookup | UK = GB, Brazil = BR, Germany = DE |
| `status` | `St` | lookup | A = active, P = paused, C = cancelled |
| `price_usd` | `MRR` | divide | By 100, the old system stores cents |
| `started_on` | `Start` | date | Day comes first |
| `cancelled_on` | `End` | date | Day comes first. Blank means still a customer |
| `origin` | none | constant | `billing` |
| none | `Fax` | ignore | Empty in every row |

People also call this data mapping, schema mapping, or an STTM document. The
usual complaint about it is that the document and the import code drift apart.
The template below avoids that, because a short script reads the document and does
what it says.

The customers are made up. We ran every command on this page on December 30, 2026.

- [Why renaming the columns is not enough](#rename)
- [Copy the mapping template](#template)
- [Run the mapping](#run)
- [How to fill it in](#fill-in)
- [What this template cannot express](#limits)
- [Use it with an AI agent](#ai-agent)
- [FAQ](#faq)

<a id="rename"></a>
## Why renaming the columns is not enough

This is the export from the old system. Save it as `customers_old.csv`:

```csv
AcctNo,Company,Country,St,MRR,Start,End,Fax,Notes
00412,Norden Ltd,UK,A,4900,03/04/2025,,,
00977,Papel SA,Brazil,P,12000,07/11/2025,,,Paused until March
01310,Ruiz Hnos,Spain,A,4900,05/01/2026,,,
01311,Abel GmbH,Germany,C,2900,09/02/2025,06/06/2026,,
01402,Kite & Co,UK,T,0,01/12/2026,,,Trial
```

The quick way is to rename the headers and load the file. We did that with pandas
3.1.2, using its default settings. There was no error or warning, and the result was
wrong in four ways:

| Column | After the rename | Correct |
|---|---|---|
| `customer_id`, row 2 | 412 | 00412 |
| `price_usd`, all rows added up | 24,700 | 247 |
| `started_on`, row 2, read as a date | March 4, 2025 | April 3, 2025 |
| `status`, row 6 | T | Nobody has decided yet |

All five start dates came out wrong, because each one is also a valid date with the
month first. When we changed the second date to `17/11/2025`, pandas stopped with an
error. When we changed the first one instead, it switched to day first and showed only
a warning. A file with only early-in-the-month dates gives you no signal at all.

pandas can handle all of this if you tell it to, with
[`dtype`](https://pandas.pydata.org/docs/reference/api/pandas.read_csv.html) for the
IDs and
[`dayfirst` or `format`](https://pandas.pydata.org/docs/reference/api/pandas.to_datetime.html)
for the dates. The mapping is where you write down what to tell it.

<a id="template"></a>
## Copy the source-to-target mapping template

Save this as `mapping.csv`. It opens in Excel or Google Sheets. Keep the first line
and replace the rest:

```csv
target,source,rule,detail,required,note
customer_id,AcctNo,copy,,yes,Account number. Text: keep the leading zeros.
name,Company,copy,,yes,
country,Country,lookup,UK=GB|Brazil=BR|Germany=DE,yes,Two-letter ISO code.
status,St,lookup,A=active|P=paused|C=cancelled,yes,
price_usd,MRR,divide,100,yes,The old system stores cents.
started_on,Start,date,%d/%m/%Y,yes,Day first. Confirmed with finance.
cancelled_on,End,date,%d/%m/%Y,no,Blank means still a customer.
origin,,constant,billing,yes,
,Fax,ignore,,,Empty in every row since 2019.
```

| Field | What to write |
|---|---|
| `target` | The column in the new system |
| `source` | The exact header in the old file |
| `rule` | One of the six rules below |
| `detail` | What the rule needs, such as a date format |
| `required` | `yes` if a blank should stop the import |
| `note` | The reason, and who confirmed it |

Six rules cover this file:

| Rule | What it does | Detail |
|---|---|---|
| `copy` | Keeps the text, minus spaces at either end | |
| `lookup` | Swaps one listed value for another | `A=active` pairs with a bar between them |
| `divide` | Changes the unit, such as cents to dollars | `100` |
| `date` | Reads one date format, writes `2025-04-03` | `%d/%m/%Y` for day first |
| `constant` | Writes the same value in every row | The value |
| `ignore` | Leaves a source column out on purpose | |

The `ignore` rule matters more than it looks. Without it, nobody can tell a column
you dropped on purpose from one you missed.

<a id="run"></a>
## Run the mapping

Save this as `map_rows.py`. It needs Python 3 and nothing else:

```python
import csv, sys
from datetime import datetime
from decimal import Decimal, InvalidOperation

def load(path):
    with open(path, newline="", encoding="utf-8-sig") as f:
        reader = csv.DictReader(f, strict=True)
        return reader.fieldnames, list(reader)

def convert(value, rule, detail):
    if rule == "constant":
        return detail
    if value == "" or rule == "copy":
        return value
    if rule == "lookup":
        pairs = [[p.strip() for p in pair.split("=", 1)] for pair in detail.split("|")]
        if len(dict(pairs)) != len(pairs):
            raise SystemExit(f"Same value listed twice in the mapping: {detail}")
        return dict(pairs)[value]
    if rule == "divide":
        number = Decimal(value)
        if not number.is_finite():
            raise ValueError
        return str(number / Decimal(detail))
    if rule == "date":
        return datetime.strptime(value, detail).date().isoformat()
    raise SystemExit(f"Unknown rule in the mapping: {rule!r}")

if len(sys.argv) != 4:
    sys.exit("usage: python3 map_rows.py MAPPING SOURCE NEW_FILE")
_, mapping = load(sys.argv[1])
headers, rows = load(sys.argv[2])
fields = [m for m in mapping if m["rule"] != "ignore"]
targets = [m["target"] for m in fields]
problems = []

if len(set(headers)) != len(headers):
    sys.exit("Two source columns have the same name")
for name in headers:
    if name not in [m["source"] for m in mapping]:
        problems.append(f"{name}: in the source, not in the mapping")
for m in mapping:
    if m["source"] and m["source"] not in headers:
        sys.exit(f"{m['source']}: in the mapping, not in the source")
    if m["rule"] != "ignore" and m["required"] not in ("yes", "no"):
        sys.exit(f"{m['target']}: required must be yes or no")
    if m["rule"] not in ("constant", "ignore") and not m["source"]:
        sys.exit(f"{m['target']}: needs a source column")
if len(set(targets)) != len(targets) or "" in targets:
    sys.exit("Each mapped row needs its own target name")

result = []
for number, row in enumerate(rows, start=2):
    if None in row or None in row.values():
        sys.exit(f"row {number}: wrong number of cells")
    new = {}
    for m in fields:
        value = row[m["source"]].strip() if m["source"] else ""
        try:
            new[m["target"]] = convert(value, m["rule"], m["detail"])
        except (KeyError, ValueError, InvalidOperation):
            problems.append(f"row {number}, {m['source']}: no {m['rule']} result for {value!r}")
            continue
        if m["required"] == "yes" and new[m["target"]] == "":
            problems.append(f"row {number}, {m['source']}: required but blank")
    result.append(new)

if problems:
    print("\n".join(problems))
    sys.exit(f"{len(problems)} problems. Nothing written.")
with open(sys.argv[3], "x", newline="", encoding="utf-8") as f:
    writer = csv.DictWriter(f, targets)
    writer.writeheader()
    writer.writerows(result)
print(f"{len(rows)} rows read, {len(result)} rows written")
for m in fields:
    if m["rule"] == "divide":
        before = sum(Decimal(r[m["source"]].strip() or 0) for r in rows)
        after = sum(Decimal(r[m["target"]] or 0) for r in result)
        print(f"{m['source']} total {before}, {m['target']} total {after}")
```

Run it with the mapping, the old file, and a name for the new file:

```bash
python3 map_rows.py mapping.csv customers_old.csv customers_new.csv
```

With the template above, it refuses to write anything:

```text
Notes: in the source, not in the mapping
row 4, Country: no lookup result for 'Spain'
row 6, St: no lookup result for 'T'
3 problems. Nothing written.
```

Row numbers count the header as row 1, as a spreadsheet does. Blank lines are skipped
and not counted. Each line is a question for a person:

- **Notes** holds "Paused until March". Someone wants that, so it gets a target column.
- **Spain** was missing from the country list. That is a gap in the mapping.
- **T** means trial. The new system had no such status, so its owner had to choose: add
  `trial`, or leave trial customers out. Here they added it.

Change two lines in `mapping.csv` and add one at the end:

```csv
country,Country,lookup,UK=GB|Brazil=BR|Germany=DE|Spain=ES,yes,Two-letter ISO code.
status,St,lookup,A=active|P=paused|C=cancelled|T=trial,yes,
notes,Notes,copy,,no,Free text.
```

Run the same command again:

```text
5 rows read, 5 rows written
MRR total 24700, price_usd total 247
```

The new file has the right IDs, prices, and dates:

```csv
customer_id,name,country,status,price_usd,started_on,cancelled_on,origin,notes
00412,Norden Ltd,GB,active,49,2025-04-03,,billing,
00977,Papel SA,BR,paused,120,2025-11-07,,billing,Paused until March
01310,Ruiz Hnos,ES,active,49,2026-01-05,,billing,
01311,Abel GmbH,DE,cancelled,29,2025-02-09,2026-06-06,billing,
01402,Kite & Co,GB,trial,0,2026-12-01,,billing,Trial
```

The script never overwrites a file. If `customers_new.csv` exists, it stops with a
`FileExistsError`, so delete or rename the old result before you run it again.

The totals are the last check. 24,700 cents is 247 dollars, so every
price the script read was converted. Compare the new total with a report the old system produced too. If both files are
missing a customer, they will still agree with each other.

<a id="fill-in"></a>
## How to fill in a mapping

**Start from the target.** List every column the new system needs, then look for its
source. If you start from the old file, you will carry over columns nobody uses and
miss the ones that have no source, such as `origin`. The script cannot catch a
target column you forgot to list. If the target is a PostgreSQL table, this
[query lists its columns](/blog/data-dictionary-example#draft-one-from-postgresql).

**Look at the values, not only the headers.** `MRR` does not say cents, and `Start`
does not say day first. List the distinct values of every code column. For a number,
compare one row with a screen or an invoice a person recognizes.

**Decide what a blank means.** A blank `cancelled_on` means the customer is still
active. A blank `status` is a mistake. Set `required` for each column, and write the
meaning in a [data dictionary](/blog/data-dictionary-example).

**Do not add a catch-all.** It is tempting to turn every unknown status into `other`.
The import will finish, and the trial customer will disappear into a group nobody
checks.

**Record who confirmed it.** "Day first. Confirmed with finance." saves the next person
from asking again.

<a id="limits"></a>
## What this template cannot express

One row in gives one row out. Do these jobs before or after the mapping:

- **Splitting rows into several tables.** If an order sheet repeats the customer on
  every line, [convert the sheet to a database](/blog/convert-spreadsheet-to-database)
  first.
- **Combining columns,** such as first and last name.
- **Removing duplicates.** Check the ID column of the new file with our
  [CSV validator](/tools/csv-validator).
- **Matching the same customer in two systems.** That needs a
  [crosswalk table](/blog/crosswalk-table-ai-agents) of IDs, not a table of columns.

The script also cannot tell that a rule is wrong. If you write `%m/%d/%Y` for this file,
it converts all five start dates without a complaint. That is why each date and unit
needs someone who knows the old system. A lookup value cannot contain a bar, and an old
value cannot contain an equals sign.

<a id="ai-agent"></a>
## Use a source-to-target mapping with an AI agent

An agent can write a first draft from the two lists of columns. What it cannot know is
that `MRR` is in cents. Ask it to show its guesses:

```text
Read all of customers_old.csv and this list of target columns.
Draft mapping.csv.
Use only these rules: copy, lookup, divide, date, constant, ignore.
List every distinct value in each code column. Do not invent a meaning.
In note, write "CONFIRM" for each unit, date format, and lookup you guessed.
Do not change any data. I will review the mapping first.
```

Then let the script do the conversion, not the agent. The script gives the same result
each time, and you can read the mapping before anything changes. We have not measured
how well agents draft mappings, so review every row.

If the new home is a [Rowset](/) dataset, the agent reads `customers_new.csv` and
creates the rows through MCP or the API. Rowset does not run mapping files. It does let
you carry the decisions over to the dataset, so later agents do not have to guess:

```json
{
  "index_column": "customer_id",
  "column_types": {
    "customer_id": "text",
    "status": {
      "type": "choice",
      "choices": ["active", "paused", "cancelled", "trial"]
    },
    "price_usd": {
      "type": "currency",
      "description": "US dollars per month. The old billing system stored cents."
    },
    "started_on": "date",
    "cancelled_on": {
      "type": "date",
      "description": "Blank means still a customer."
    }
  }
}
```

Rowset then rejects a status that is not on the list. It still accepts a blank one, so
keep the `required` check in the script. The [schema
guide](/docs/design-schema) covers the other column types, and [create
datasets](/docs/create-datasets) shows the full request.

For a move you do once, the CSV files and the script are enough.

<a id="faq"></a>
## FAQ

### What is the difference between data mapping and source-to-target mapping?

Data mapping is the broad term for matching fields between systems. Source-to-target
mapping is the same work with a direction: it says how to fill each column of one
target from one source.

### Is schema mapping the same thing?

Often, yes. Some people use schema mapping only for matching the columns and keep
source-to-target mapping for the version that also has rules for the values.

### Can I make a source-to-target mapping in Excel?

Yes. Open the template in Excel and save it as CSV when you want to run the script. Do
not open the customer file in Excel and save it on the way, because Excel can
[remove leading zeros](https://support.microsoft.com/en-us/excel/keeping-leading-zeros-and-large-numbers).

### What are one-to-one, one-to-many, and many-to-one mappings?

They count columns. `Company` to `name` is one-to-one. One address column split into
street and city is one-to-many. First and last name joined into one column is
many-to-one. The script here can copy one source column to several targets, but it does
not split or join values.

### How do I test a data mapping?

Compare the row counts, add up each amount before and after, and count the rows for each
status. Then check a few rows by hand against the old system, and include one with a
blank and one with an unusual code.
