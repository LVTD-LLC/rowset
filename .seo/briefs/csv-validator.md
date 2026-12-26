# SEO brief: CSV validator (free tool)

- **Path:** `/tools/csv-validator`
- **Target:** `csv validator` (US 260/month, KD 0, checked 2026-12-25). The live US results that day
  were browser tools.
- **Type:** client-side tool with a short guide under it. No server work, uploads, or running cost.
- **Information gain:** checks IDs in a chosen column, points a badly closed quote back to the line
  that opened it, and warns about values Excel changes. States what a clean result does not prove.

| Claim | Source | Checked |
|---|---|---|
| Quoting and equal-width rules | https://www.rfc-editor.org/rfc/rfc4180 | 2026-12-26 |
| Excel removes leading zeros and keeps 15 digits by default | https://support.microsoft.com/en-us/excel/keeping-leading-zeros-and-large-numbers | 2026-12-26 |
| Example result: two problems, two warnings | Tool run in Chromium | 2026-12-26 |
| File contents are not sent | Request log during paste and file checks in Chromium | 2026-12-26 |

**Maintenance:** no decaying data. If a check changes, update the page, the Markdown version, and the
tests together.
