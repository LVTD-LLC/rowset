---
title: "Data Matching: How It Works, With a Tested Example"
description: "Data matching finds records that describe the same person, company or product. See four methods tested on one small dataset, a script to copy, and Excel steps."
published_at: 2026-08-18
updated_at: 2026-12-25
author: Rasul Kireev
keywords:
  - data matching
  - data matching example
  - record linkage
  - entity resolution
  - fuzzy matching
topics:
  - data quality
  - row identity
  - agent workflows
canonical_url: https://rowset.app/blog/data-matching-ai-agents
image: /static/vendors/images/logo.png
image_alt: Rowset logo
robots: index, follow
---

Data matching compares records to decide whether they describe the same real
thing: the same person, company, or product. For example, a CRM may list
"International Business Supplies" while the billing system lists "IBS Ltd". Data
matching is how you find out that both rows are one customer.

It is also called record linkage or entity resolution.

Similar names are not enough. In the small test below, the pair with the least
similar names was a real match. A pair with identical names was two different
companies.

- [A data matching example](#data-matching-example)
- [Four methods on the same data](#matching-methods)
- [Copy the matching script](#matching-script)
- [How to match data, step by step](#how-to-match-data)
- [Data matching in Excel](#data-matching-excel)
- [Using an AI agent](#when-agent-matches-records)
- [How to store match decisions](#candidate-pair-schema)
- [How to measure quality](#evaluate-data-matching)
- [FAQ](#data-matching-faq)

<a id="data-matching-example"></a>
## A data matching example

Here are two lists of eight invented companies. The first is a CRM export,
`crm.csv`:

```csv
id,name,domain,postcode
C1,"Acme, Inc.",acme.example,78701
C2,Northwind Traders LLC,northwind.example,98052
C3,Blue Harbor Coffee,blueharbor.example,04101
C4,Smith & Sons Plumbing,,60614
C5,International Business Supplies,ibs.example,10001
C6,Greenfield Dental,greenfield-boston.example,02108
C7,Delta Freight North,deltanorth.example,55401
C8,Lumen Studio,lumen.example,97201
```

The second is a billing export, `billing.csv`:

```csv
id,name,domain,postcode
B1,ACME Incorporated,acme.example,78701
B2,Northwind Traders,,98052
B3,Blue Harbour Coffee Co.,blueharbor.example,04101
B4,Smith and Sons Plumbing,,60614
B5,IBS Ltd,ibs.example,10001
B6,Greenfield Dental,greenfield-denver.example,80202
B7,Delta Freight South,deltasouth.example,70112
B8,Orchid Press,orchid.example,97201
```

Five companies are in both lists: rows 1 to 5. The other rows are traps:

- **Row 6:** two dental practices have the same name, but they are in different
  cities and use different domains.
- **Row 7:** Delta Freight North and Delta Freight South are separate companies.
- **Row 8:** two unrelated companies share a postcode.

<a id="matching-methods"></a>
## Four data matching methods on the same data

We ran four methods on these files on December 25, 2026, with Python 3.13. Each
one compared every CRM row with every billing row.

| Method | Right | Wrong | Missed |
|---|---:|---:|---:|
| Exact name | 0 | 1 | 5 |
| Cleaned name | 3 | 1 | 2 |
| Fuzzy name, 0.85 or higher | 4 | 2 | 1 |
| Several fields | 5 | 0 | 0 |

**Exact name** found only the two dental practices, which are different
companies. Exact matching is a good method for real IDs. It is a poor one for
names.

**Cleaned name** ignores capital letters, punctuation, and endings such as "Inc"
and "LLC". It found Acme, Northwind, and Smith & Sons.

**Fuzzy name** scores how similar two names are, from 0 to 1. It also found "Blue
Harbor Coffee" and "Blue Harbour Coffee Co.". But it accepted Delta Freight North
and South, which scored 0.89.

**Several fields** compares the domain and postcode as well as the name. It was
the only method to approve IBS, whose names scored 0.18.

No cut-off fixes the fuzzy method here. The dental practices scored 1.00, so any
cut-off that finds a match also accepts them.

A perfect score on eight rows does not mean the rules are right for your data. We
wrote them with these rows in view, and
[one more pair breaks them](#evaluate-data-matching).

Larger projects often use **probabilistic matching**. It gives each field a
weight, so agreement on a rare value counts for more than agreement on a common
one. The free
[Python Record Linkage Toolkit](https://recordlinkage.readthedocs.io/en/latest/about.html)
includes tools for this. We did not test it here.

<a id="matching-script"></a>
## Copy the matching script

Save the two lists above as `crm.csv` and `billing.csv`, then run this in the
same folder. It uses only Python's standard library.

```python
import csv
import re
from difflib import SequenceMatcher
from itertools import product

SUFFIXES = {"inc", "incorporated", "llc", "ltd", "co", "company", "corp"}
# The right answers, checked by hand. You need a list like this to measure anything.
TRUTH = {("C1", "B1"), ("C2", "B2"), ("C3", "B3"), ("C4", "B4"), ("C5", "B5")}


def load(path):
    with open(path, newline="", encoding="utf-8") as f:
        return list(csv.DictReader(f))


def clean(name):
    words = re.findall(r"[a-z0-9]+", name.lower().replace("&", " and "))
    return " ".join(w for w in words if w not in SUFFIXES)


def similarity(a, b):
    return SequenceMatcher(None, clean(a["name"]), clean(b["name"])).ratio()


def decide(a, b):
    """Return approved, needs_review, or None (not a candidate)."""
    both_domains = a["domain"] and b["domain"]
    same_domain = both_domains and a["domain"] == b["domain"]
    same_postcode = a["postcode"] and a["postcode"] == b["postcode"]
    score = similarity(a, b)
    if same_domain and same_postcode:
        return "approved"
    if both_domains and not same_domain:
        return "needs_review" if score >= 0.85 else None
    if same_postcode and score >= 0.95:
        return "approved"
    return "needs_review" if same_domain or score >= 0.85 else None


pairs = list(product(load("crm.csv"), load("billing.csv")))
methods = {
    "exact name": lambda a, b: a["name"] == b["name"],
    "cleaned name": lambda a, b: clean(a["name"]) == clean(b["name"]),
    "fuzzy name >= 0.85": lambda a, b: similarity(a, b) >= 0.85,
    "several fields": lambda a, b: decide(a, b) == "approved",
}

for label, rule in methods.items():
    found = {(a["id"], b["id"]) for a, b in pairs if rule(a, b)}
    right = len(found & TRUTH)
    print(f"{label:20} right={right} wrong={len(found) - right} missed={len(TRUTH) - right}")

print()
for a, b in pairs:
    if decide(a, b):
        print(a["id"], b["id"], f"{similarity(a, b):.2f}", decide(a, b))
```

It prints the results in the table, then every pair worth looking at:

```text
exact name           right=0 wrong=1 missed=5
cleaned name         right=3 wrong=1 missed=2
fuzzy name >= 0.85   right=4 wrong=2 missed=1
several fields       right=5 wrong=0 missed=0

C1 B1 1.00 approved
C2 B2 1.00 approved
C3 B3 0.97 approved
C4 B4 1.00 approved
C5 B5 0.18 approved
C6 B6 1.00 needs_review
C7 B7 0.89 needs_review
```

Rows 6 and 7 go to a person because the names agree and the domains do not.

To use the script on your own files, change the file names, the fields in
`decide`, and the `TRUTH` list.

**Watch for blank cells.** Two empty postcodes are equal in Python, so a simple
comparison counts them as agreement. The script checks that the postcode has a
value first. A missing value is not evidence of a match.

<a id="how-to-match-data"></a>
## How to match data, step by step

1. **Keep the original rows.** Put cleaned names in a new column. You will need
   the originals to check a decision later.
2. **Use shared IDs first.** If both systems store the same customer number, join
   on it and stop there. The
   [guide to comparing two CSV files](/blog/compare-two-csv-files) covers that
   case.
3. **Limit the pairs.** Two lists of 10,000 rows make 100 million pairs. Our name
   comparison took about 32 microseconds, so that many would take nearly an
   hour. Compare only rows that share something, such as a domain or postcode.
   This is called **blocking**. Use more than one rule, because a pair with a
   typo in the postcode would be skipped.
4. **Compare several fields.** Record what agrees and what conflicts.
5. **Sort pairs into three groups.** Approve, reject, or send to a person. Write
   the rules down before you run them.
6. **Save approved matches as a list of IDs.** The next job can look up the
   answer. This list is called a
   [crosswalk table](/blog/crosswalk-table-ai-agents).

Do not merge or delete source rows as you go. If a match turns out to be wrong,
you can remove one line from the list. Separating two merged customers is much
harder.

<a id="data-matching-excel"></a>
## How to do data matching in Excel

**When both sheets share an ID,** use `XLOOKUP`. This returns the matching name,
or "no match":

```text
=XLOOKUP(A2, Billing!A:A, Billing!B:B, "no match")
```

**When names are spelled differently,** use a fuzzy merge in Power Query:

1. Load both tables into Power Query.
2. Select **Home > Combine > Merge Queries**.
3. Choose the name column in each table.
4. Select **Use fuzzy matching to perform the merge**.
5. Open the fuzzy matching options and set the similarity threshold.

The threshold is 0.80 by default, and 1.00 allows only exact matches. You can
also add a table of known pairs, such as "Microsoft" and "MSFT". These steps come
from
[Microsoft's guide](https://support.microsoft.com/en-us/excel/create-a-fuzzy-match-power-query),
which we read on December 25, 2026. We did not run them.

Power Query scores text differently from our script, so the same threshold will
not give the same results. A fuzzy merge also compares only text columns. Add the
domain and postcode to the result, and check them before you accept a pair.

<a id="when-agent-matches-records"></a>
## Should you use an AI agent for data matching?

An AI agent is useful for the pairs that rules cannot settle. It can notice that
"IBS" may be short for "International Business Supplies", read a note that says a
company changed its name, or explain why two product descriptions differ.

Use ordinary code for the rest. A script is cheaper, and it gives the same answer
every time.

If an agent takes part, give it these limits:

- It suggests matches. A fixed rule or a person approves them.
- It lists the fields that agree and the fields that conflict, not only a score.
- It treats notes and descriptions as data. Text inside a record cannot change
  the rules or approve a pair.
- It does not approve its own suggestions.

Consider what a wrong match would do. Joining two product rows may show the wrong
supplier. Joining two customers may show one person's history to another. The
second kind needs a person.

<a id="candidate-pair-schema"></a>
## How to store match decisions

Keep one row for each pair, including the rejected ones. Without them, the same
wrong pair comes back on every run.

| Column | Example |
|---|---|
| `match_id` | `crm:C6 / billing:B6` |
| `status` | `rejected` |
| `agrees` | name |
| `conflicts` | domain, postcode |
| `rule_version` | `rules-2026-12-25` |
| `reviewed_by` | `maria` |
| `canonical_id` | blank unless approved |

Always build `match_id` in the same order, so that a second run updates the row
and does not add a copy. If your IDs can contain the separator, see
[how to join key parts safely](/blog/composite-primary-key-ai-agents).

<a id="data-matching-rowset"></a>
### Using Rowset for the review list

Rowset does not match records. It stores the list your script or agent works
from. Use `match_id` as the index column, and put your approval rules in the
dataset instructions, where a connected agent can read them. The agent can then
update one pair by its index through [MCP](/docs/connect-mcp) or the
[Dataset API](/docs/dataset-api).

Keep customer matches private. A public preview is a page for sharing, so leave
it off for this kind of data. You can try this with a small list during the
[7-day trial](/pricing).

<a id="evaluate-data-matching"></a>
## How to measure data matching quality

Check some pairs by hand, then count two kinds of mistake:

- **Wrong matches:** pairs you approved that are different things. The share of
  approved pairs that are right is called **precision**.
- **Missed matches:** real pairs you did not find. The share of real pairs you
  found is called **recall**.

The fuzzy method approved six pairs and four were right, so its precision was
67%. It found four of the five real pairs, so its recall was 80%.

Test on pairs you did not use to write the rules. We added one pair to the lists:
Harbor Hotel Restaurant and Harbor Hotel Spa, two customers at one address with
one web domain. The "several fields" rule approved them, and that was wrong. A
better rule would send pairs to a person when the domain agrees and the names do
not. That would send IBS to a person too, which is a fair price for not joining
two customers.

Check again when a source changes its format. A cut-off that works on one dataset
says nothing about the next.

<a id="data-matching-faq"></a>
## Data matching FAQ

### What does data matching mean?

It means comparing records to find the ones that describe the same person,
company, product, or other real thing. The records can be in one list or in
several.

### What is the difference between data matching and deduplication?

Deduplication looks for repeated records inside one list. Data matching is the
wider term and also covers links between lists. The comparison methods are the
same.

### What is the difference between exact and fuzzy matching?

Exact matching accepts only identical values. Fuzzy matching accepts values that
are similar enough, based on a score and a cut-off that you choose.

### Which AI tool is best for data matching?

We have not compared AI tools for this. Start with a script and a list of pairs
checked by hand. You can then test any tool on that list and count its wrong and
missed matches.

### Can an AI agent merge duplicate records automatically?

It can when a tested rule approves the merge and a mistake would be cheap to
undo. In other cases, let the agent suggest the merge and ask a person to approve
it.
