# SEO brief: CSV merger (free tool)

- **Path:** `/tools/csv-merger`
- **Target:** `csv merger` (US 210/month, KD 0, metrics 2026-12-28). In the US results on 2026-12-29,
  nine of ten organic results were merge tools or apps, and most stack rows.
- **Owner split:** this page owns stacking files. `/tools/csv-compare` owns finding differences. Joining
  two files by ID (`VLOOKUP`) has no page yet.
- **Type:** client-side tool with a short guide under it. No server work, uploads, or running cost.
- **Information gain:** names the file, line and differing columns of each repeated ID, shows why
  removing exact copies misses an updated row, and stops when a row cannot be read.

| Claim | Source | Checked |
|---|---|---|
| Excel removes leading zeros by default | https://support.microsoft.com/en-us/excel/keeping-leading-zeros-and-large-numbers | 2026-12-26 |
| Quoting and equal-width rules | https://www.rfc-editor.org/rfc/rfc4180 | 2026-12-26 |
| Example counts and totals | Automated test and pandas run | 2026-12-29 |
| File contents are not sent | Request log in Chromium | 2026-12-29 |

**Maintenance:** no decaying data. The tool uses `csv-validator.js` and `csv-compare.js`, so test all three
when one changes. Keep the page, the Markdown version and the tests in step.
