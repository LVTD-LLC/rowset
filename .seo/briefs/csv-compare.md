# SEO brief: CSV compare (free tool)

- **Path:** `/tools/csv-compare`
- **Target:** `csv compare` (US 170/month, KD 0), `csv diff` (90/month, KD 7), checked 2026-12-28.
  Seven of the ten US organic results that day were comparison tools.
- **Owner split:** this page owns tool intent. `/blog/compare-two-csv-files` keeps the how-to intent.
- **Type:** client-side tool with a short guide under it. No server work, uploads, or running cost.
- **Information gain:** sets repeated and blank IDs aside with line numbers, points out IDs that differ
  only by leading zeros, case or spaces, separates number formatting from real changes, and exports
  old and new values in the same layout as the guide's script.

| Claim | Source | Checked |
|---|---|---|
| Excel removes leading zeros by default | https://support.microsoft.com/en-us/excel/keeping-leading-zeros-and-large-numbers | 2026-12-26 |
| Quoting and equal-width rules | https://www.rfc-editor.org/rfc/rfc4180 | 2026-12-26 |
| Five differences in the example, same list as the guide's script | Automated test and script run | 2026-12-28 |
| File contents are not sent | Request log in Chromium | 2026-12-28 |

**Maintenance:** no decaying data. The tool reads CSV through `csv-validator.js`, so test both when that
file changes. Keep the page, the Markdown version and the tests in step.
