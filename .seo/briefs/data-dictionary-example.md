# Research brief: data dictionary example

- **Prepared:** 2026-12-22
- **Target keyword:** `data dictionary example`
- **Secondary:** `data dictionary template`, `data dictionary csv`
- **Type:** worked example + template
- **Path:** `/blog/data-dictionary-example`
- **Intent owner check:** no existing owner. `/docs/design-schema` owns Rowset column types;
  `/blog/structure-dataset-instructions-ai-agents` owns whole-dataset rules.

## Selection evidence (sanitized)

- Keyword metrics (US, 2026-12-22): data dictionary example 1,000/mo KD 12; data dictionary template 260/mo KD 5.
- Live SERP (2026-12-22, US/en, depth 10): AI overview, PAA, government and university documentation
  pages, a blank university template, and vendor guides.

## Information gain

A runnable script that compares a dictionary with its data in both directions, shown with exact
input and output, plus `blank_means` and `changed_by` fields for tables that agents edit.

## Verified claims

| Claim | Source | Checked |
|---|---|---|
| Typical data dictionary contents | https://www.usgs.gov/data-management/data-dictionaries | 2026-12-22 |
| information_schema.columns names, types, nullability | https://www.postgresql.org/docs/current/infoschema-columns.html | 2026-12-22 |
| Any connected user can see comments in the database | https://www.postgresql.org/docs/current/sql-comment.html | 2026-12-22 |
| Checker output on the published files | Run with Python 3.13.5 | 2026-12-22 |
| Draft query and COMMENT | Run on PostgreSQL 17.12 in a scratch database | 2026-12-22 |
| Rowset column descriptions, choice rejection, blank choices allowed | `apps/datasets/services.py`; `apps/pages/content/docs/design-schema.md` | 2026-12-22 |

The example table is fictional and labelled as such. No first-party usage figures are used.
