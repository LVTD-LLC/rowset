# SEO brief: source-to-target mapping

- **Path:** `/blog/source-to-target-mapping`
- **Target:** `source to target mapping` (US 210/month, KD 0). Secondary: `data mapping example` (170, KD 0),
  `data mapping template` (90, KD 0), `schema mapping` (320, KD 3), `source to target mapping template`
  (40, KD 0). Metrics read 2026-12-30; provider estimates.
- **Results on 2026-12-30:** vendor definitions (Alteryx, BryteFlow, Data Ladder), one forum thread about
  documents that drift from the code, a few ETL guides. People also ask for a template.
- **Owner split:** this page owns rules for columns. `/blog/crosswalk-table-ai-agents` owns ID and value
  pairs, `/blog/data-dictionary-example` owns the meaning of one table's columns, and
  `/blog/convert-spreadsheet-to-database` owns splitting a sheet into tables.
- **Information gain:** a mapping file that a short script runs, with measured results of the plain rename.

| Claim | Source | Checked |
|---|---|---|
| Rename results in pandas | Local run, pandas 3.1.2 | 2026-12-30 |
| Script output, both runs and the wrong date format | Code taken from the page, Python 3.13.5 | 2026-12-30 |
| Excel can remove leading zeros | https://support.microsoft.com/en-us/excel/keeping-leading-zeros-and-large-numbers | 2026-12-26 |
| Rowset choice columns reject other non-blank values | `/docs/design-schema` | 2026-12-30 |

**Maintenance:** rerun the pandas comparison if its default date parsing changes.
