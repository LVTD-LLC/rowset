# CSV validator

Check a CSV file for broken quotes, wrong column counts, repeated IDs and encoding problems, with
the line number of each one. The tool runs in the browser, so the file is not uploaded. It needs
JavaScript and accepts files up to 20 MB, 2 million rows and 10,000 columns: [open the CSV validator](/tools/csv-validator).

## Problems it reports

- A quote that is never closed, or text after a closing quote
- Rows with a different number of values from the header
- Blank or repeated column names
- Missing or repeated IDs, when an ID column is chosen

## Warnings it reports

- Files that are not saved as UTF-8, null characters, and mixed line endings
- Quotes inside unquoted values
- Blank lines and identical rows
- Spaces around values
- Text in a column that is mostly numbers (at least five values, at least 80% numbers)
- Numbers that start with zero and whole numbers with 16 or more digits, which Excel can change

It follows [RFC 4180](https://www.rfc-editor.org/rfc/rfc4180) and also accepts semicolons, tabs and
pipes as separators.

## What it cannot tell you

A file with no problems here can still fail an import. The validator does not know which columns
another program needs, which date format it accepts, or whether a value is correct. It does not
change the file.

To check values against your own rules, see the
[data dictionary example](/blog/data-dictionary-example). To see what changed between two exports,
[compare the two CSV files by ID](/tools/csv-compare). To put several exports into one file, use the
[CSV merger](/tools/csv-merger).

All of our [free CSV tools](/tools).
