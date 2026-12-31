# Free CSV tools

Three tools for CSV files. They run in the browser, so the files are not uploaded, and they need no
account. They need JavaScript.

- [CSV validator](/tools/csv-validator): finds broken quotes, rows with too many or too few values,
  repeated IDs and encoding problems, with line numbers. One file, up to 20 MB.
- [CSV compare](/tools/csv-compare): matches the rows of an old and a new file by ID and lists added,
  removed and changed rows with the old and new values. Two files, up to 20 MB each.
- [CSV merger](/tools/csv-merger): puts the rows of several files below each other, matches columns by
  name and lists repeated IDs. Up to 20 MB each and 50 MB together.

## Which order to use them in

For an export that arrives every month:

1. Validate the new file. CSV compare and CSV merger stop when a row has a broken quote or the wrong
   number of values.
2. Merge it with the earlier files. Choose the ID column, and keep the last row of each ID if newer
   files have newer data.
3. Compare the result with last month's list, and look at removed and changed rows before you use it.

## When another method is better

- Larger files, or the same job every day: the script in
  [how to compare two CSV files](/blog/compare-two-csv-files), or the pandas example on the
  [CSV merger](/tools/csv-merger) page.
- Different column names in each file: a [source-to-target mapping](/blog/source-to-target-mapping).
- No shared ID: [data matching](/blog/data-matching-ai-agents).
- Your own rules for values: a [data dictionary](/blog/data-dictionary-example).
- A spreadsheet that several people or programs edit:
  [convert it to a database](/blog/convert-spreadsheet-to-database).
