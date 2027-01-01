---
title: "Decision Log Template and Example (CSV, Excel, Sheets)"
description: "A decision log template you can copy, filled in with five example decisions, plus a short script that finds overdue reviews and broken entries."
published_at: 2027-01-01
updated_at: 2027-01-01
author: Rasul Kireev
keywords:
  - decision log
  - decision log template
  - decision log example
  - decision register
  - decision log for AI agents
topics:
  - dataset design
  - agent workflows
canonical_url: https://rowset.app/blog/decision-log-template
robots: index, follow
---

A decision log is a table with one row for each decision a team has made: what was
decided, when, by whom, why, and what was turned down. Its job is to answer "why do we
do it this way?" after everyone has forgotten.

Here is a decision log example from a small software company:

| ID | Decision | Why | Turned down | Status |
|---|---|---|---|---|
| D-001 | Bill monthly only | One price to explain | Annual plan: refunds looked like too much work | Replaced by D-004 |
| D-002 | Keep customer files in the EU | Two contracts require it | US region: cheaper, but breaks both contracts | Accepted |
| D-003 | Answer support by email only | Three people cannot cover live chat | Chat widget: no one free to answer it | Accepted, review overdue |
| D-004 | Offer annual billing | Nine customers asked for a yearly invoice | Keep monthly only: finance teams kept asking | Accepted |
| D-005 | Move the help pages to a new tool | The current one has no search | | Proposed |

D-001 is the row to look at. The company changed its mind in September, and the old
decision is still there with a pointer to the new one. Anyone who asks "didn't we say
no to annual billing?" gets the answer in two rows.

The company is made up. We ran the script on this page on January 1, 2027.

- [Copy the template](#template)
- [What to write in each column](#columns)
- [Which decisions to log](#what-to-log)
- [How to change a decision](#change)
- [Check the log with a script](#check)
- [Use it with an AI agent](#ai-agent)
- [FAQ](#faq)

<a id="template"></a>
## Copy the decision log template

Save this as `decisions.csv` and open it in Excel, or import it into Google Sheets. Keep
the first line and replace the rest:

```csv
decision_id,decided_on,decision,reason,rejected,owner,status,review_on,replaced_by
D-001,2026-03-09,Bill monthly only,Small customers asked for it and it is one price to explain,Annual plan: refunds looked like too much work,Maya,replaced,,D-004
D-002,2026-04-20,Keep customer files in the EU,Two customers require it in their contracts,US region: cheaper but breaks both contracts,Tom,accepted,2027-04-20,
D-003,2026-06-02,Answer support by email only,Three people cannot cover live chat,Chat widget: no one free to answer it,Maya,accepted,2026-12-01,
D-004,2026-09-14,Offer annual billing at two months free,Nine customers asked for one yearly invoice,Keep monthly only: finance teams kept asking,Maya,accepted,2027-03-15,
D-005,2026-11-30,Move the help pages to a new tool,The current tool has no search,,Tom,proposed,,
```

If you edit it in Excel, the dates may change to your local format when you save. The
script below needs dates like `2027-01-01`, and it tells you which ones changed. If it says
that every column is missing, your file probably uses semicolons. Save it with commas.

<a id="columns"></a>
## What to write in each column

| Column | What to write |
|---|---|
| `decision_id` | A short ID that is never reused. Put it in tickets and commit messages. |
| `decided_on` | The day it was decided, or proposed |
| `decision` | One sentence that says what you will do |
| `reason` | The facts that led to it, in words a new colleague would understand |
| `rejected` | The main option you turned down, and why. May be blank while the status is `proposed` or `rejected`. |
| `owner` | One person who can explain it or reopen it |
| `status` | `proposed`, `accepted`, `rejected`, or `replaced` |
| `review_on` | A date to look again. Blank if nothing is likely to change. |
| `replaced_by` | The ID of the newer decision. Blank unless the status is `replaced`. |

Two of these are easy to skip and hard to recover later.

**`rejected` stops the same argument from coming back.** "Answer support by email only"
invites someone to suggest live chat. "Chat widget: no one free to answer it" tells them
what would have to change first.

**`review_on` is for decisions that depend on something temporary.** Email-only support
made sense with three people. Without a date, nobody asks again when there are eight.

Write the reason as a fact someone can check. "Nine customers asked for one yearly
invoice" can be checked and can stop being true. "Better for customers" cannot.

<a id="what-to-log"></a>
## Which decisions to log

Log a decision if someone could reasonably ask about it in six months, and the answer is
not obvious from the result. In practice, that is most decisions that:

- cost real money or time to undo
- say no to something people will ask for again
- set a rule others must follow
- rest on a fact that may change, such as a price, a contract, or the size of the team

Skip the rest. A log that includes every small choice is one nobody reads.

Write the row on the day you decide. The option you turned down is the first thing
people forget.

<a id="change"></a>
## How to change a decision

Do not edit the old row to say the new thing. Add a new row, then change two cells in the
old one: set `status` to `replaced` and put the new ID in `replaced_by`.

This rule comes from software teams, who keep architecture decision records. Michael
Nygard's 2011 post about them
[says it directly](https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions):
if a decision is reversed, keep the old one and mark it as superseded. AWS gives
[the same advice](https://docs.aws.amazon.com/prescriptive-guidance/latest/architectural-decision-records/adr-process.html),
and also keeps rejected proposals with the reason, so the same discussion does not start
again.

Fixing a typo is fine. If the meaning changes, it is a new decision.

<a id="check"></a>
## Check the decision log with a script

A log goes wrong quietly: review dates pass, an ID is used twice, or a replaced decision
points nowhere. Save this as `check_decisions.py`. It needs Python 3 and nothing else,
and it only reads the file:

```python
import csv, sys
from datetime import date, datetime

COLUMNS = ["decision_id", "decided_on", "decision", "reason", "rejected",
           "owner", "status", "review_on", "replaced_by"]
if len(sys.argv) not in (2, 3):
    sys.exit("usage: python3 check_decisions.py LOG [YYYY-MM-DD]")
today = date.fromisoformat(sys.argv[2]) if len(sys.argv) == 3 else date.today()
with open(sys.argv[1], newline="", encoding="utf-8-sig") as f:
    try:
        rows = list(csv.DictReader(f, strict=True))
    except (UnicodeDecodeError, csv.Error) as error:
        sys.exit(f"Cannot read the file. Save it as CSV UTF-8 with commas. ({error})")
if not rows:
    sys.exit("The log is empty")
missing = [name for name in COLUMNS if name not in rows[0]]
if missing:
    sys.exit(f"Missing columns: {', '.join(missing)}")

problems, due, log = [], [], {}
for number, row in enumerate(rows, start=2):
    if None in row or None in row.values():
        sys.exit(f"row {number}: wrong number of cells")
    row = {name: value.strip() for name, value in row.items()}
    key = row["decision_id"]
    if not key or key in log:
        problems.append(f"row {number}: decision_id is blank or already used: {key!r}")
        continue
    log[key] = row

def parse(text):
    try:
        return datetime.strptime(text, "%Y-%m-%d").date()
    except ValueError:
        return None

for key, row in log.items():
    status, new = row["status"], row["replaced_by"]
    if status not in ("proposed", "accepted", "rejected", "replaced"):
        problems.append(f"{key}: unknown status {status!r}")
    needed = ["decision", "owner"]
    if status != "proposed":
        needed.append("reason")
    if status in ("accepted", "replaced"):
        needed.append("rejected")
    for name in needed:
        if not row[name]:
            problems.append(f"{key}: {name} is blank")
    decided, review = parse(row["decided_on"]), parse(row["review_on"])
    if not decided:
        problems.append(f"{key}: decided_on is not a YYYY-MM-DD date: {row['decided_on']!r}")
    if row["review_on"] and not review:
        problems.append(f"{key}: review_on is not a YYYY-MM-DD date: {row['review_on']!r}")
    if status == "accepted" and review and review <= today:
        due.append(f"{key}: review was due {review}, ask {row['owner']}: {row['decision']}")
    if (status == "replaced") != bool(new):
        problems.append(f"{key}: status is {status}, replaced_by is {new!r}")
    elif new and (new not in log or new == key):
        problems.append(f"{key}: replaced_by points to {new}, which is not another row")
    elif new and log[new]["status"] not in ("accepted", "replaced"):
        problems.append(f"{key}: replaced by {new}, which is only {log[new]['status']}")
    elif new and decided and (parse(log[new]["decided_on"]) or decided) < decided:
        problems.append(f"{key}: replaced by {new}, which is older")
    seen = [key]
    while new in log and new not in seen:
        seen.append(new)
        new = log[new]["replaced_by"]
    if len(seen) > 1 and new == key:
        problems.append(f"{key}: the replacements go in a circle: {' > '.join(seen)}")

print("In force:", ", ".join(k for k, r in log.items() if r["status"] == "accepted") or "none")
for line in due + problems:
    print(line)
sys.exit(f"{len(due)} to review, {len(problems)} to fix" if due or problems else 0)
```

Run it, with a date if you want to check as of a certain day:

```bash
python3 check_decisions.py decisions.csv 2027-01-01
```

With the template above, it prints:

```text
In force: D-002, D-003, D-004
D-003: review was due 2026-12-01, ask Maya: Answer support by email only
1 to review, 0 to fix
```

Then we broke the file in three ways: a wrong ID in `replaced_by`, a date in another
format, and `D-004` used twice.

```text
In force: D-002, D-003, D-004
D-003: review was due 2026-12-01, ask Maya: Answer support by email only
row 6: decision_id is blank or already used: 'D-004'
D-001: replaced_by points to D-040, which is not another row
D-002: review_on is not a YYYY-MM-DD date: '20/04/2027'
1 to review, 3 to fix
```

Row numbers count the header as row 1 and skip blank lines.

The script ends with an error code when there is something to review or fix, so a weekly
scheduled job can alert you. It only looks at review dates on accepted decisions. It cannot tell whether a reason is true, or notice a
decision nobody wrote down. It also will not see that two accepted decisions contradict
each other, so read the "In force" rows together now and then.

<a id="ai-agent"></a>
## Use a decision log with an AI agent

An agent that starts a new session does not know what you ruled out last month unless
something tells it. It may suggest live chat again, for good reasons, because it has never
seen D-003. A decision log is a short file it can read first. Give it rules like these:

```text
Before you propose a change, read decisions.csv.
Follow every decision with status "accepted". Cite its ID when it affects your answer.
If you think an accepted decision is wrong, say which fact in "reason" has changed.
You may add rows with status "proposed". Only a person sets "accepted".
Never delete a row or rewrite the reason of an old one.
```

These are instructions, not a lock. An agent that can write to the file can break them,
so look at what changed. We have not measured how often agents follow such a log.

A file works well for one agent and one repository. When several agents or people need the
same log, you can keep it in a [Rowset](/) dataset, which they read and update through MCP
or the API. Use `decision_id` as the index, and describe the columns once:

```json
{
  "index_column": "decision_id",
  "column_types": {
    "decided_on": "date",
    "status": {
      "type": "choice",
      "choices": ["proposed", "accepted", "rejected", "replaced"]
    },
    "review_on": {
      "type": "date",
      "description": "Blank means no review is planned."
    },
    "replaced_by": {
      "type": "text",
      "description": "decision_id of the newer decision. Only when status is replaced."
    }
  }
}
```

Put the rules above in the [dataset
instructions](/blog/structure-dataset-instructions-ai-agents), so each agent gets them when
it inspects the dataset.

Know what Rowset checks and what it does not. It refuses a second row with the same
`decision_id`, and any status that is not on the list, though it allows a blank one. It does not check `replaced_by`: links
between rows work only across two different datasets. It also does not stop an agent with
write access from changing an accepted row. To check `replaced_by`, export the
dataset as CSV and run the script on it. For decisions that need real approval, use a [human approval
step](/blog/human-in-the-loop-ai-agents) outside the log.

<a id="faq"></a>
## FAQ

### What is the difference between a decision log and an ADR?

An architecture decision record (ADR) is usually a page or two about one technical decision. A
decision log is the list. AWS uses the term for
[the collection of ADRs](https://docs.aws.amazon.com/prescriptive-guidance/latest/architectural-decision-records/adr-process.html),
and Microsoft's engineering playbook describes it as
[a table that summarizes them](https://microsoft.github.io/code-with-engineering-playbook/design/design-reviews/decision-log/).
If a decision needs a page, write the page and link it from the row.

### Is a decision register the same as a decision log?

Usually, yes. Both names are used for the same table.

### What is the difference between a decision log and an action log?

A decision log says what was agreed and why. An action log says who will do what by when,
and its rows are closed when the work is done. Decisions stay in force until you replace
them.

### Who should keep the decision log?

Whoever runs the meeting or the project can add the row. Each decision still needs its own
owner, because the person who typed it often cannot explain it.

### Can I keep a decision log in Excel or Google Sheets?

Yes, and for one team it is often enough. Turn on a filter for `status` so people see the
accepted rows first, and save a copy as CSV UTF-8 when you want to run the script.
