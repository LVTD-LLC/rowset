# Free CSV tools

Three tools for CSV files. They run in the browser, so the files are not uploaded, and they need no
account. They need JavaScript.

- [CSV validator](/tools/csv-validator): finds broken quotes, rows with too many or too few values,
  encoding problems and, if you choose an ID column, repeated IDs. Most problems come with a line
  number. One file, up to 20 MB.
- [CSV compare](/tools/csv-compare): matches the rows of an old and a new file by ID and lists added,
  removed and changed rows with the old and new values. Two files, up to 20 MB each.
- [CSV merger](/tools/csv-merger): puts the rows of several files below each other, matches columns by
  name and lists repeated IDs if you choose an ID column. Up to 20 MB each and 50 MB together.

## Which order to use them in

Validate each new export first. CSV compare and CSV merger stop when a row has a broken quote or the
wrong number of values.

- **The export has every record:** do not merge it. Compare it with last month's file by ID, and check
  the removed rows before you replace the old file.
- **The export has only new or changed records:** merge it with your current list. Put the newest file
  last, choose the ID column and select "Keep the last row". Then compare the result with the old list
  and look at the changed rows. The merger replaces whole rows, so blank values replace old ones too.

A merge cannot show deleted records. They stay in the list, because the old file still has them.

## When another method is better

- Larger files, or the same job every day: the script in
  [how to compare two CSV files](/blog/compare-two-csv-files), or the pandas example on the
  [CSV merger](/tools/csv-merger) page. For files that do not fit in memory, the guide has an SQL
  version.
- Different column names in each file: a [source-to-target mapping](/blog/source-to-target-mapping).
- No shared ID: [data matching](/blog/data-matching-ai-agents).
- Your own rules for values: a [data dictionary](/blog/data-dictionary-example).
- A spreadsheet that several people or programs edit:
  [convert it to a database](/blog/convert-spreadsheet-to-database).
