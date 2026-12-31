# CSV merger

Merge CSV files into one, with the rows of each file below the last. The tool runs in the browser, so
the files are not uploaded. It needs JavaScript and accepts files up to 20 MB each and 50 MB together:
[open CSV merger](/tools/csv-merger).

## What it does

- Matches columns by name, so their order can differ. A column that a file does not have is left blank
  for the rows of that file, and the tool says so.
- Joins column names that differ only by capital letters, spaces, hyphens or underscores, such as
  `Order ID` and `order_id`. A separator between two digits counts, so `Q1_1` and `Q11` stay apart.
  Joining can be turned off.
- Counts rows that are exact copies of an earlier row, and removes them if you ask.
- Lists repeated IDs with the file, the line and the columns that differ, if you choose an ID column.
  It can keep every row, the last row or the first row of each ID.
- Can add a column with the file name.

The download is a UTF-8 CSV file with commas and one header row.

## Rules

- Files that you add together are sorted by name. You can move them. Their order decides which row is
  first or last.
- IDs must match exactly. `00412` and `412` are different IDs. Rows without an ID are kept,
  unless they are exact copies and you remove those.
- Values are copied as text, so leading zeros, dates and decimal commas do not change.
- If a row has a broken quote or the wrong number of values, nothing is merged and the tool names the
  file and line. The [CSV validator](/tools/csv-validator) finds more kinds of errors.

## What it cannot do

It does not look up values from one file and add them to the rows of another, as `VLOOKUP` does. It
does not change date or number formats. To see what changed between two versions of a file, use
[CSV compare](/tools/csv-compare).

All of our [free CSV tools](/tools).
