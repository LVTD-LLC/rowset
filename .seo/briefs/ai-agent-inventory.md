# Research brief: AI agent inventory

- **Prepared:** 2026-12-07
- **Target keyword:** `AI agent inventory`
- **Secondary:** `AI agent registry` (governance meaning), `AI agent catalog`, `agent inventory`
- **Type:** definition + how-to guide
- **Path:** `/blog/ai-agent-inventory`
- **Intent:** informational/commercial; governance list of the agents a team runs

## Selection evidence (sanitized)

- Connected Search Console already shows Rowset receiving impressions for "ai agent inventory"
  queries at low positions on the stock-inventory guide, which answers a different intent.
  Exact counts are kept in the private run record.
- Live SERP (2026-12-07, US/en): mixed intent. Stock-management AI agent pages plus AI-asset
  inventory pages (governance: owners, data access, approval status). "AI agent registry" SERP
  splits between runtime discovery registries and enterprise ownership/lifecycle registries.
- Keyword metrics (US, 2026-12-07): ai agent registry 90/mo KD 43; ai agent catalog 30 KD 0;
  agent inventory 20 KD 0; ai asset inventory 10. Registry is a secondary term only.

## Information gain

A field-level inventory contract that records granted access separately from intended behavior,
plus a reconciliation procedure that starts from issued credentials (unregistered agents, stale
rows, permission drift, last-use from the issuer rather than agent self-report). Honest limits:
an inventory is a passive record and does not discover or enforce.

## Verified claims

| Claim | Source | Checked |
|---|---|---|
| NIST AI RMF Playbook GOVERN 1.6: inventory as organized database of artifacts; name responsible person/team; define systems and attributes | https://airc.nist.gov/airmf-resources/playbook/govern/ | 2026-12-07 |
| NIST AI RMF Playbook GOVERN 1.7: decommissioned systems may be stored in inventory alongside active ones for an established time | same | 2026-12-07 |
| Rowset API key permissions are account-wide Read / Read + write / Admin | `.seo/truth.md`; `apps/pages/content/docs/connect-mcp.md` §7 | 2026-12-07 |
| Settings lists active agent API keys with name, access level, last used; keys can be revoked | `frontend/templates/pages/user-settings.html`; `apps/core/models.py` AgentApiKey; `apps/core/views.py` revoke view | 2026-12-07 |
| Choice column type exists | `apps/pages/content/docs/design-schema.md` | 2026-12-07 |

No first-party figure: no aggregate (n ≥ 50) product data applies to this topic.
CiteGuild source search was unavailable (search index error) on 2026-12-07.
