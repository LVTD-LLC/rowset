---
title: "AI Feedback Triage: Intake, Dedupe and Prioritize"
description: Set up AI-agent feedback triage in one private dataset. Map intake form fields to rows, dedupe without losing evidence, and set priority with an explicit rule.
keywords: feedback triage, feedback triage software, feedback intake and triage form, customer feedback dataset, Rowset use case
date_modified: 2026-12-08
---

# AI feedback triage with a private dataset

Use Rowset when feedback arrives from support, calls, emails, community posts,
intake forms, and product notes, but an agent needs one structured place to
classify it.

Rowset is the private record layer, not a feedback inbox or form builder. Your
form tool, support system, or agent reads the source and writes rows; Rowset
keeps them indexed, searchable, and readable over MCP and REST.

## Starter shape

Create a `feedback` dataset indexed by `feedback_id`.

| feedback_id | customer | source | theme | severity | duplicate_of | status | next_action |
| --- | --- | --- | --- | --- | --- | --- | --- |
| FB-203 | Northstar Labs | support | billing | medium |  | open | Ask for invoice format |
| FB-219 | Acme | call | mcp | high |  | planned | Scope team API keys |
| FB-224 | Studio Dev | chat | import | low | FB-203 | closed | Link to billing thread |

## Map intake form fields to rows

Whatever collects feedback, give each submission the same row shape before an
agent classifies it. Keep what the customer said separate from what the agent
decides.

| Intake field | Row column | Who writes it |
| --- | --- | --- |
| Submission or ticket ID | `feedback_id` (index) | Intake script, once |
| Where it came from | `source` | Intake script |
| Customer or account | `customer` | Intake script |
| What they asked for | `request_text` | Intake script, never rewritten |
| Received time | `received_at` | Intake script |
| Theme | `theme` | Agent, from an allowed list |
| Severity | `severity` | Agent, reviewed when high or urgent |
| Related reports | `reach` | Agent or script, counted from linked reports |

Make `theme` and `severity` [choice columns](/docs/dataset-api) so an agent
cannot invent new labels mid-run. If a form tool can call an HTTP endpoint, it
can create rows with the Dataset API's row create endpoint. Otherwise, have an
agent read the export and create rows by `feedback_id`.

## Agent jobs

- Dedupe related requests into a consistent theme.
- Attach customer, account, and source context.
- Count repeated signals without losing the original request.
- Share a read-only preview when stakeholders need a board.

Keep customer evidence and internal notes in the private working dataset. When
a client needs review access, use the
[safe data-sharing decision guide](/blog/share-ai-agent-data-safely) to create a
reduced review dataset or time-bounded read-only preview.

## Workflow rules

Tell the agent how to pick themes, how to set severity, and when to mark
feedback as duplicate. Use `duplicate_of` to preserve individual customer
evidence while keeping roadmap discussion focused.

## Set priority with an explicit rule

Do not ask the model to "prioritize" in free text. Write the rule once as a
formula column, so every row gets the same answer and a reviewer can read why.
This example rule is a starting policy; change the thresholds to match your
team.

```json
{
  "name": "priority",
  "column_type": {
    "type": "calculated",
    "calculation": "formula",
    "result_type": "text",
    "formula": "IF(OR({severity} = \"urgent\", AND({severity} = \"high\", {reach} >= 3)), \"P1\", IF(OR({severity} = \"high\", {reach} >= 5), \"P2\", \"P3\"))"
  }
}
```

Send that body to the [add column endpoint](/docs/dataset-api). `reach` must be
a stored integer column that your agent or script updates when it links a new
report; formula columns cannot read relationship-count columns. Formula values
are read-only, so a write cannot overwrite the computed priority.

The agent's job then narrows to two reviewable decisions per row: which theme
and which severity. Filter rows by `priority` to build the review queue, and
send every new P1 to a person before anyone changes the roadmap.

For a complete implementation pattern, follow the
[AI customer feedback analysis workflow](/blog/ai-customer-feedback-analysis).
It separates source evidence, versioned model analysis, review decisions, and
approved actions so a summary never becomes the only record of what customers
said.

## Connect it

Use [MCP access](/docs/connect-mcp) for trusted agent triage. Use the
[Dataset API](/docs/dataset-api) when a support or feedback script needs to
write rows directly.
