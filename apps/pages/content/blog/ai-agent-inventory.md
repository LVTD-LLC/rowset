---
title: "AI Agent Inventory: What to Record for Every Agent"
description: "Build an AI agent inventory with owners, purpose, granted access, approval, review dates, and a reconciliation check against real credentials."
published_at: 2026-12-07
updated_at: 2026-12-07
author: Rasul Kireev
keywords:
  - AI agent inventory
  - AI agent registry
  - AI agent catalog
  - agent inventory template
topics:
  - agent governance
  - agent security
  - dataset design
canonical_url: https://rowset.app/blog/ai-agent-inventory
image: /static/vendors/images/logo.png
image_alt: Rowset logo
robots: index, follow
---

An AI agent inventory is a maintained list of every AI agent your team runs, with one row per
agent: what it is for, who is accountable for it, which credentials and data it can reach, who
approved that access, and when it is next reviewed. Its job is to answer "what agents do we have,
and should each one still have this access?" without relying on anyone's memory.

The inventory is only as accurate as its last reconciliation. A list that nobody compares with the
systems that actually issue keys will quietly drift: retired agents keep working credentials, and
new agents appear that were never registered. So this guide covers two things: the fields to
record, and the check that keeps the list honest.

_Looking for AI agents that track stock levels instead? See the
[AI agent for inventory management](/blog/ai-agent-inventory-management) guide._

## What should an AI agent inventory record?

Record identity, accountability, granted access, and lifecycle state. Keep one row per agent and
use a stable ID as the key, so later reviews update the same record instead of adding near
duplicates.

| Field | What it answers | Example |
|---|---|---|
| `agent_id` | Which agent is this, stably? | `agt_support_triage` |
| `name` and `purpose` | What is it for, in one sentence? | Triage inbound support email into a queue |
| `owner` | Which person is accountable for it? | Support lead |
| `runtime` | Where does it run? | Scheduled job on the support server |
| `status` | Where is it in its lifecycle? | `proposed`, `approved`, `active`, `paused`, `retired` |
| `credential_names` | Which credentials does it use, by name only? | `support-triage-read` |
| `systems` | Which tools, APIs, or datasets can it reach? | Help desk API, `support_queue` dataset |
| `permission_level` | What does each credential allow? | Read only |
| `can_change_records` | Can it write, send, delete, or spend? | No |
| `approved_by` and `approved_at` | Who approved this access, and when? | Ops lead, 2026-11-02 |
| `last_reviewed_at` | When was the row last checked against reality? | 2026-12-01 |
| `review_due` | When is the next check? | 2027-03-01 |
| `last_used_at` | When did the issuing system last see the credential? | 2026-12-06 |
| `evidence_ref` | Where is the approval or audit evidence? | Link to the approval record |

The examples are illustrative. Two rules matter more than the exact column names:

1. **Never store a secret in the inventory.** Record a credential's name or prefix, never its
   value. The inventory is read by more people and agents than the credential should be.
2. **Record granted access, not intended behavior.** "Only reads tickets" belongs in `purpose`.
   `permission_level` records what the credential can actually do. When the two differ, the
   inventory has found a risk, which is the point.

The [NIST AI Risk Management Framework Playbook](https://airc.nist.gov/airmf-resources/playbook/govern/)
(GOVERN 1.6) describes an AI system inventory as an organized database of artifacts about an AI
system, and suggests naming the person or team responsible for maintaining it and defining which
systems and attributes are inventoried. The fields above apply that idea to agents that hold
credentials and act on data.

## Inventory, registry, and audit trail are different records

Teams often use these words interchangeably, which leads to one table trying to do three jobs.

- **Inventory:** what agents exist, who owns them, and what access they were granted. It changes
  when an agent is added, re-scoped, reviewed, or retired.
- **Registry:** the word is used in two ways. Some products use "agent registry" for a runtime
  directory where agents look up other agents and their capabilities. Others use it as a
  governance synonym for inventory. Before adopting a tool, check which one it means.
- **Audit trail:** what each agent actually did, event by event. It changes every time an agent
  acts. The [AI agent audit trail guide](/blog/ai-agent-audit-trail) covers the fields for that
  record.

Keep them linked by `agent_id` rather than merged. The inventory says an agent was approved for
read-only access; the audit trail is where you confirm it never wrote anything.

## How to build an AI agent inventory in five steps

### 1. Start from the credentials, not from memory

List every place your team issues credentials that an agent can use: API key pages, OAuth app
grants, MCP client configurations, service accounts, and shared tokens in scheduled jobs. Each
credential an agent uses is evidence that the agent exists. A list built from people's memory
misses exactly the agents you most need to find.

### 2. Create one row per agent

Group credentials by the agent that uses them and write one row per agent with the fields above.
If nobody can name an owner, set the status to `paused` or leave the owner blank and flag the row.
An agent without an owner is the first thing the inventory should surface, not hide.

### 3. Record the approval separately from the access

Write down who approved the current access and when. If the access was never approved, say so.
That makes later reviews a comparison ("is the access still what was approved?") rather than a
fresh argument.

### 4. Set a review date per row

Give agents that can change records, send messages, or spend money an earlier `review_due` than
read-only agents. A single quarterly date for everything tends to mean the risky agents wait as
long as the harmless ones.

### 5. Keep retired agents in the list

When an agent is retired, revoke its credentials, set `status` to `retired`, and keep the row with
the date. The NIST Playbook (GOVERN 1.7) notes that decommissioned systems may be kept in an
inventory alongside active ones for an established period. A retired row also explains old audit
events that reference that `agent_id`.

## Reconcile the inventory against reality

A reconciliation is the check that turns a list into a control. Run it on each row's review date,
and across the whole inventory at least every quarter.

1. **Export the active credentials** from each issuing system, with name, permission level, and
   last-used date where the system shows them.
2. **Match each credential to a row.** A credential with no matching row is an unregistered agent:
   find its owner, then register it or revoke it.
3. **Match each active row to a credential.** A row whose credentials no longer exist is stale:
   retire it or correct it.
4. **Compare permission levels.** If the credential allows more than the row says was approved,
   reduce the credential or record a new approval. Do not silently update the row to match.
5. **Check last use.** A credential unused for longer than your review interval is a retirement
   candidate. Ask the owner before revoking it if a scheduled job may still depend on it.
6. **Write the result back.** Update `last_reviewed_at`, `review_due`, and any status change, and
   link the evidence.

Take `last_used_at` from the system that issued the credential, not from the agent's own report.
An agent saying it is idle is a claim; the issuer's last-used date is an observation.

## AI agent inventory template checklist

- [ ] Every credential an agent can use maps to exactly one inventory row.
- [ ] Every active row names an accountable person.
- [ ] No credential values, tokens, or private data appear in the inventory.
- [ ] Each row records actual permission level and whether the agent can change records.
- [ ] Each row records who approved the access and when.
- [ ] Higher-risk agents have earlier review dates.
- [ ] Retired agents keep their rows, with credentials revoked.
- [ ] The last reconciliation date and its findings are recorded.

## Keep an AI agent inventory in Rowset

Rowset can hold the inventory as a private dataset that people and trusted agents can read through
[hosted MCP](/docs/connect-mcp) or the [Dataset API](/docs/dataset-api). Use `agent_id` as the
[index column](/docs/create-datasets), a choice column for `status`, and
[dataset instructions](/blog/structure-dataset-instructions-ai-agents) that forbid credential
values and private data in any row. The [schema guide](/docs/design-schema) covers column types
and descriptions.

Two limits matter for this use:

- **Rowset does not discover agents or enforce the inventory.** It stores the record. Finding
  unregistered agents still depends on the reconciliation above, and enforcement happens in the
  systems that issue credentials.
- **Rowset API key permissions are account-wide.** A Read key can read every dataset in the
  account, and a Read + write key can change or delete any of them. Keep secrets out of the
  inventory, and let the owner or one review agent update rows rather than giving every listed
  agent write access to its own record.

Rowset's own agent access fits the reconciliation step: the Settings page lists each active agent
API key with its name, access level, and last-used date, and a key can be revoked there. Name each
key after the `agent_id` it belongs to, and the match in step 2 becomes a lookup.

If you want to try this with a private dataset, the [quickstart](/docs/quickstart) walks through
connecting an agent, and [pricing](/pricing) covers the hosted trial.

## FAQ

### What is an AI agent inventory?

An AI agent inventory is a maintained record of every AI agent an organization runs, including its
purpose, accountable owner, credentials, granted access, approval, and review dates. It answers
what agents exist and whether each one should still have its access.

### What is the difference between an AI agent inventory and an AI agent registry?

An inventory is a governance record of agents, owners, and access. "Agent registry" sometimes means
the same thing, and sometimes means a runtime directory that agents query to discover other agents
and their capabilities. Check which meaning a product or framework uses.

### How often should you review an AI agent inventory?

Review each agent on its own `review_due` date, with earlier dates for agents that can change
records, send messages, or spend money, and reconcile the full inventory at least quarterly.

### Should agents update their own inventory rows?

Not as the source of truth. Take last-used dates and permission levels from the systems that issue
credentials, and let the owner or a single review process write the row.

### Where do I record what an agent actually did?

In an audit trail, linked to the inventory by `agent_id`. The inventory records what an agent is
allowed to do; the audit trail records what it did.
