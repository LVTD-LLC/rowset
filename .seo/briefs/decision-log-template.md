# SEO brief: decision log template

- **Path:** `/blog/decision-log-template`
- **Target:** `decision log` (US 480/month, KD 11) and `decision log template` (260, KD 3). Secondary:
  `decision log example` (90, KD 5). Metrics read 2027-01-01; provider estimates.
- **Results on 2027-01-01:** project-management vendors (Miro, Atlassian, ProjectManager, monday.com), Microsoft's
  engineering playbook, and several small template and tool sites.
- **Owner split:** this page owns lasting decisions and their reasons. `/blog/human-in-the-loop-ai-agents` owns
  approval of one action, `/blog/ai-agent-audit-trail` owns what an agent did, and
  `/blog/ai-agent-memory-vs-state` owns where an agent keeps current state.
- **Information gain:** a CSV log with a replacement pointer and review date, a tested script that checks both, rules
  for an agent that reads the log, and the exact limits of keeping it in Rowset.

| Claim | Source | Checked |
|---|---|---|
| Script output, good and broken file | Code taken from the page, Python 3.13.5 | 2027-01-01 |
| Keep a reversed decision, mark it superseded | https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions | 2027-01-01 |
| Keep rejected proposals with the reason; log is the collection of ADRs | https://docs.aws.amazon.com/prescriptive-guidance/latest/architectural-decision-records/adr-process.html | 2027-01-01 |
| Decision log as a table that summarizes ADRs | https://microsoft.github.io/code-with-engineering-playbook/design/design-reviews/decision-log/ | 2027-01-01 |
| Rowset refuses a relationship from a dataset to itself | `create_profile_dataset_relationship` in `apps/api/services.py` | 2027-01-01 |
| Rowset choice columns reject other non-blank values | `/docs/design-schema` | 2027-01-01 |

**Maintenance:** update the limits if Rowset allows relationships inside one dataset.
