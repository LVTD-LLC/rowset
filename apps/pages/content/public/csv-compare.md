# CSV compare

Compare two CSV files by ID and list the added, removed and changed rows, with the old and new value
of each change. The tool runs in the browser, so the files are not uploaded. It needs JavaScript and
accepts files up to 20 MB each: [open CSV compare](/tools/csv-compare).

## What it reports

- **Added:** the ID is only in the new file
- **Removed:** the ID is only in the old file
- **Changed:** the ID is in both files and at least one value differs
- **Not compared:** rows whose ID is blank or used more than once, with the first line numbers

Row order and column order do not matter. A second ID column can be chosen when one column is not
unique. The changes can be downloaded as a CSV file with the ID, change, column, old value and new
value.

## Rules

- IDs must match exactly. `00412` and `412` are different IDs. The tool points out added and removed
  IDs that differ only by spaces at the start or end, capital letters or leading zeros.
- `7.50` and `7.5` count as the same number unless that option is turned off. Blank and `0` are
  different.
- Columns are matched by name. A column that is only in one file is named and left out.
- If a row has a broken quote or the wrong number of values, the comparison stops and names the line.
  The [CSV validator](/tools/csv-validator) finds more kinds of errors.

## What it cannot do

It cannot tell which file is right, or whether a missing row was deleted or lost in the export. For
larger files or a comparison you run often, use the script in
[how to compare two CSV files](/blog/compare-two-csv-files). If the files share no ID, start with
[data matching](/blog/data-matching-ai-agents). To put several files into one, use the
[CSV merger](/tools/csv-merger).

All of our [free CSV tools](/tools).
