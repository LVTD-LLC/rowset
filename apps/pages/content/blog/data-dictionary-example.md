---
title: "Data Dictionary Example: Free Template and Checker"
description: "A complete data dictionary example for one table, a CSV template to copy, and a short script that finds where your data and dictionary disagree."
published_at: 2026-12-22
updated_at: 2026-12-30
author: Rasul Kireev
keywords:
  - data dictionary example
  - data dictionary template
  - data dictionary CSV
  - data dictionary for AI agents
topics:
  - dataset design
  - data quality
  - agent workflows
canonical_url: https://rowset.app/blog/data-dictionary-example
robots: index, follow
---

A data dictionary is a table that describes another table. It has one row for
each column in your data, and that row says what the column means, what type of
value it holds, which values are allowed, and what a blank means.

Here is a finished data dictionary example for a small support-ticket table:

| Column | Type | Required | Allowed values | Description | Blank means | Changed by |
|---|---|---|---|---|---|---|
| `ticket_id` | text | yes | | Ticket number issued by the help desk. Never reused. | | nobody |
| `opened_at` | date | yes | | Day the customer first wrote in, in UTC. | | nobody |
| `customer_id` | text | yes | | Billing account ID, not the person who wrote in. | | nobody |
| `status` | choice | yes | open, waiting, solved | "waiting" means we are waiting on the customer. | | agent |
| `priority` | choice | no | low, normal, urgent | Set at triage. "urgent" means the customer cannot work. | Not triaged yet | agent |
| `refund_usd` | number | no | | Refund approved for this ticket, in US dollars, before tax. | No refund was requested | person |
| `solved_at` | date | no | | Day the status last became solved, in UTC. | Not solved yet | agent |

The table and its rows are made up for this guide. Below you will find the same
example as a CSV template, advice on writing descriptions, a script that compares
a dictionary with the real data, and a query that drafts one from PostgreSQL.

- [Copy the template](#copy-the-template)
- [What goes in each column](#what-goes-in-each-column)
- [How to write a useful description](#how-to-write-a-useful-description)
- [Check the dictionary against your data](#check-the-dictionary-against-your-data)
- [Draft one from PostgreSQL](#draft-one-from-postgresql)
- [Use it with an AI agent](#use-it-with-an-ai-agent)
- [FAQ](#faq)

<a id="copy-the-template"></a>
## Copy the data dictionary template

Save this as `data_dictionary.csv`. It opens in Excel, Google Sheets, or any
text editor. Keep the first line and replace the rest with your own columns.

```csv
column,type,required,allowed_values,description,blank_means,example,source,changed_by
ticket_id,text,yes,,"Ticket number issued by the help desk. Never reused.",,T-1042,help desk,nobody
opened_at,date,yes,,"Day the customer first wrote in, in UTC.",,2026-12-14,help desk,nobody
customer_id,text,yes,,"Billing account ID, not the person who wrote in.",,C-88,billing,nobody
status,choice,yes,open|waiting|solved,"waiting means we are waiting on the customer.",,waiting,support team,agent
priority,choice,no,low|normal|urgent,"Set at triage. urgent means the customer cannot work.",Not triaged yet,normal,support team,agent
refund_usd,number,no,,"Refund approved for this ticket, in US dollars, before tax.",No refund was requested,25.00,finance,person
solved_at,date,no,,"Day the status last became solved, in UTC.",Not solved yet,2026-12-16,support team,agent
```

Allowed values are separated by `|`, so a comma inside a value cannot break the
file. This version also has an example value and the system each column comes
from, which the shorter table above leaves out.

If you document several tables, for example after you
[split a spreadsheet into database tables](/blog/convert-spreadsheet-to-database),
add a `table` column at the front, and keep a
separate list that says what one row of each table represents. "One row per
ticket" and "one row per message" lead to very different counts.

<a id="what-goes-in-each-column"></a>
## What goes in each column

There is no single required layout. The U.S. Geological Survey's
[guide to data dictionaries](https://www.usgs.gov/data-management/data-dictionaries)
lists names and definitions, detailed properties such as type and nullability,
reference data, missing-data codes, and business rules among the usual contents.
This template covers most of that for a single table:

| Field | Question it answers |
|---|---|
| `column` | What is the exact header in the data? |
| `type` | Is it text, a number, a date, or one of a fixed list? |
| `required` | Can it be blank? |
| `allowed_values` | If the list is fixed, what is on it? |
| `description` | What does the value mean, and in what unit? |
| `blank_means` | If it is empty, what does that tell me? |
| `example` | What does a real value look like? |
| `source` | Which system or team does it come from? |
| `changed_by` | Who may edit it: nobody, a person, or an agent? |

Two of these are easy to leave out and expensive to miss.

**`blank_means`** separates "no refund was requested" from "we do not know if
there was a refund". Without it, one person counts blanks as zero, another drops
them, and the two reports disagree.

**`changed_by`** matters once software edits the table. A script or an AI agent
can see that `refund_usd` is a number. It cannot see that only a person in
finance should change it.

<a id="how-to-write-a-useful-description"></a>
## How to write a useful description

A description should tell the reader something the column name does not.

| Column | Adds nothing | Useful |
|---|---|---|
| `customer_id` | The ID of the customer. | Billing account ID, not the person who wrote in. |
| `status` | Status of the ticket. | "waiting" means we are waiting on the customer. |
| `refund_usd` | Refund amount. | Refund approved for this ticket, in US dollars, before tax. |
| `solved_at` | When it was solved. | Day the status last became solved, in UTC. |

To find what is missing, look for these gaps:

- **Unit:** dollars or cents, seconds or minutes, before or after tax.
- **Time zone:** a date means little until you know where the day starts.
- **First or last:** if a ticket is reopened, does `solved_at` move?
- **Whose ID:** a person, a company, or an account.
- **Which side:** "waiting" on us, or on them.

Ask the person who enters the data, not only the person who built the table.
They know what people really type when nothing on the list fits.

<a id="check-the-dictionary-against-your-data"></a>
## Check the dictionary against your data

A dictionary goes stale when someone adds a column or a new status and forgets to
write it down. This script compares the two files in both directions. It needs
Python 3 and nothing else.

Save it as `check_dictionary.py`:

```python
import csv, math, sys
from datetime import date

def is_number(value):
    try:
        return math.isfinite(float(value))
    except ValueError:
        return False

def is_date(value):
    try:
        date.fromisoformat(value)
        return len(value) == 10
    except ValueError:
        return False

def load(path):
    with open(path, newline="", encoding="utf-8-sig") as f:
        reader = csv.DictReader(f)
        return reader.fieldnames, list(reader)

_, entries = load(sys.argv[1])
headers, rows = load(sys.argv[2])
rules = {e["column"]: e for e in entries}
problems = []

for name in headers:
    if name not in rules:
        problems.append(f"{name}: in the data, missing from the dictionary")
for name, rule in rules.items():
    if name not in headers:
        problems.append(f"{name}: in the dictionary, missing from the data")
        continue
    if not rule["description"].strip():
        problems.append(f"{name}: no description")
    if rule["required"] == "no" and not rule["blank_means"].strip():
        problems.append(f"{name}: may be blank, but blank is not explained")
    allowed = [v for v in rule["allowed_values"].split("|") if v]
    for number, row in enumerate(rows, start=2):
        value = (row[name] or "").strip()
        if not value:
            if rule["required"] == "yes":
                problems.append(f"row {number}, {name}: required but blank")
        elif allowed and value not in allowed:
            problems.append(f"row {number}, {name}: {value!r} is not an allowed value")
        elif rule["type"] == "number" and not is_number(value):
            problems.append(f"row {number}, {name}: {value!r} is not a number")
        elif rule["type"] == "date" and not is_date(value):
            problems.append(f"row {number}, {name}: {value!r} is not YYYY-MM-DD")

print("\n".join(problems) or "No problems found")
sys.exit(1 if problems else 0)
```

To see it work, here is a `tickets.csv` with five mistakes in it:

```csv
ticket_id,opened_at,customer_id,status,priority,refund_usd,solved_at,channel
T-1042,2026-12-14,C-88,waiting,normal,,,email
T-1043,2026-12-14,C-91,solved,urgent,25.00,2026-12-16,chat
T-1044,14/12/2026,C-88,open,,,,email
T-1045,2026-12-15,,open,low,,,email
T-1046,2026-12-15,C-97,closed,normal,$40,,chat
```

Run the check:

```bash
python3 check_dictionary.py data_dictionary.csv tickets.csv
```

We ran it on these exact files with Python 3.13. It printed:

```text
channel: in the data, missing from the dictionary
row 4, opened_at: '14/12/2026' is not YYYY-MM-DD
row 5, customer_id: required but blank
row 6, status: 'closed' is not an allowed value
row 6, refund_usd: '$40' is not a number
```

After we fixed the four values and removed the undocumented column, it printed
`No problems found`. The script exits with an error code when it finds a problem,
so you can run it before an import or in an automated build.

Each finding needs a decision. `closed` might be a typo for `solved`, or your
team may have started using a new status. Correct the data in the first case
and the dictionary in the second. Do not add every value the script reports to
the allowed list, or the list stops meaning anything.

The check has limits. It confirms that `2026-12-14` is a date, not that it is
the right date. It does not look for duplicate IDs, which our
[CSV validator](/tools/csv-validator) finds once you choose the ID column. Nor does it compare one column
with another, such as a solved ticket with no `solved_at`. To see what changed between
two exports, [compare the CSV files by key](/blog/compare-two-csv-files).

<a id="draft-one-from-postgresql"></a>
## Draft a data dictionary from PostgreSQL

If the table already lives in a database, do not type the names and types by
hand. This query lists them, with any comments already stored on the columns:

```sql
SELECT c.column_name, c.data_type, c.is_nullable,
       col_description(format('%I.%I', c.table_schema, c.table_name)::regclass,
                       c.ordinal_position) AS description
FROM information_schema.columns AS c
WHERE c.table_schema = 'public'
  AND c.table_name = 'tickets'
ORDER BY c.ordinal_position;
```

We tested it on PostgreSQL 17. The names and types come from the
[`information_schema.columns` view](https://www.postgresql.org/docs/current/infoschema-columns.html).
Most descriptions will be empty at first. You can store one next to the column
it explains:

```sql
COMMENT ON COLUMN tickets.refund_usd IS
  'Refund approved for this ticket, in US dollars, before tax. Blank means no refund was requested.';
```

Keep secrets out of these comments. PostgreSQL's
[documentation](https://www.postgresql.org/docs/current/sql-comment.html) warns
that any user connected to a database can see all the comments in it.

The query gives you the half a database already knows. Meaning, units, and who
may change a value still have to come from people.

<a id="use-it-with-an-ai-agent"></a>
## Use a data dictionary with an AI agent

An agent reading a bare CSV has to guess what `waiting` means, and it may guess
wrong without telling you. Giving it the dictionary replaces the guess with your
definition.

For a one-time task, attach both files and be direct:

```text
Read data_dictionary.csv before tickets.csv.
Use its descriptions and blank_means values. Do not infer your own.
Only edit columns where changed_by is "agent".
If a value does not fit the dictionary, list it for me. Do not fix it.
```

These lines are instructions, not a lock. An agent that can write to the file can
still change `refund_usd`, so review the edits or keep protected columns
somewhere it cannot write.

For a table an agent returns to every day, keep the definitions with the data so
nobody has to attach the file again. In [Rowset](/), each column can carry a type,
a description, and a list of choices, and a connected agent reads them when it
inspects the dataset. Part of the example above looks like this:

```json
{
  "column_types": {
    "status": {
      "type": "choice",
      "description": "waiting means we are waiting on the customer.",
      "choices": ["open", "waiting", "solved"]
    },
    "refund_usd": {
      "type": "currency",
      "description": "Refund approved for this ticket, in US dollars, before tax. Blank means no refund was requested. Changed by a person only."
    }
  }
}
```

Rowset rejects a `status` that is not on the list, but it accepts a blank one. It
does not enforce "changed by a person only"; that sentence is guidance for the
agent. A plain CSV is enough if people edit the table by hand and an agent rarely
touches it.

The [schema guide](/docs/design-schema) covers the available column types. Rules
about the whole table, such as when a ticket may be marked solved, belong in the
[dataset instructions](/blog/structure-dataset-instructions-ai-agents).

<a id="faq"></a>
## FAQ

### What is the difference between a data dictionary and a schema?

A schema defines the structure a database enforces: names, types, and
constraints. A data dictionary explains what those columns mean to people. They
overlap on names and types, which is why you can draft one from the other.

### Can I make a data dictionary in Excel?

Yes. Paste the template into a sheet with one row per column. Keep it in the
same workbook or folder as the data, and save a CSV copy if you want to run the
checker.

### How often should I update a data dictionary?

Update it in the same change that adds a column, renames one, or adds an allowed
value. Running the checker before each import catches the changes someone forgot
to write down.

### Does every column need a description?

Write one for every column, even if it is short. The names that look obvious,
such as `date`, `owner`, and `status`, are often the ones people read in
different ways.

### Is a data dictionary the same as a crosswalk table?

No. A dictionary explains the columns in one table. A
[crosswalk table](/blog/crosswalk-table-ai-agents) matches values or IDs in one
system to those in another. If you need rules for moving columns from an old system
to a new one, write a [source-to-target mapping](/blog/source-to-target-mapping).
