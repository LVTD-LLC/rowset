# Changelog

## 2026-12-31

### Added

- Add a page at `/tools` that lists the free CSV tools, says which one to use, and links to them. Each tool page links back to it.

## 2026-12-29

### Added

- Add a CSV merger at `/tools/csv-merger` that stacks CSV files into one, matches columns by name, removes exact copies on request and lists repeated IDs with file and line. Files are merged in the browser and are not uploaded.

## 2026-12-28

### Added

- Add a CSV compare tool at `/tools/csv-compare` that matches the rows of two files by ID, lists added, removed and changed rows with old and new values, and exports the list. Files are compared in the browser and are not uploaded.

### Changed

- Bring the Folio logo to public pages, workspaces, browser icons and social previews. Download the media kit from the site footer.

## 2026-12-27

- Rewrite the referential integrity guide with examples run on PostgreSQL and SQLite: how to find orphan rows in tables or CSV files, add a foreign key to messy data, choose an `ON DELETE` rule, and avoid four gaps. Link it from the composite key and spreadsheet conversion guides.

## 2026-12-26

### Added

- Add a CSV validator at `/tools/csv-validator` that finds broken quotes, wrong column counts, repeated IDs and encoding problems by line number. Files are checked in the browser and are not uploaded.

## 2026-12-25

- Rewrite the data matching guide around one small dataset: four methods with their right, wrong, and missed matches, a script to copy, Excel steps, and limits for AI agents. Link it from the CSV comparison and crosswalk guides.

## 2026-12-24

- Rewrite the business key guide as a surrogate key vs natural key guide, with SQL examples run on PostgreSQL, a decision table, integer vs UUID vs hash IDs, and how the choice affects AI agents and Rowset's `rowset_id`. Link it from the composite key guide.

## 2026-12-23

- Shorten the dataset lock during row creation by updating the count without a full recount and returning the inserted row without reloading it or querying assets.

- Expand the composite key guide with a plain definition, SQL examples tested on PostgreSQL and SQLite, four common traps (NULLs, half-empty foreign keys, column order, joined strings), and when to use a surrogate key. Link it from the business key guide.

## 2026-12-22

- Add a data dictionary example guide with a CSV template, a script that compares a dictionary with the real data, a PostgreSQL query that drafts one, and how to use a dictionary with an AI agent. Link it from the AI-ready data, data cleaning, and dataset instructions guides.

## 2026-12-21

- Add an Airtable MCP server guide covering Airtable's official hosted server: setup for common clients, OAuth and personal access token options, the read-only scope set, which tools write or delete data, rate and batch limits, and when an agent dataset fits better. Link it from Rowset vs Airtable, the Airtable alternatives guide, and the Excel MCP server guide.

## 2026-12-20

- Add an Excel MCP server guide comparing file-based, desktop Excel automation, and Microsoft 365 (Graph) servers, with setup for a file-based server, Microsoft Graph and unattended-use limits, and when an agent dataset fits better. Link it from the Google Sheets MCP server guide and the spreadsheet-or-database guide.

## 2026-12-19

- Add a Google Sheets MCP server guide covering Google's official server: OAuth client setup, the `/mcp/v1` and `/mcp/v1self` endpoints, its nine tools, quotas, unattended-use limits, the February 1, 2027 rules for external agents, and common errors. Link it from the Rowset vs Google Sheets comparison and the Google Sheets alternatives guide.

## 2026-12-18

- Correct the Rowset vs Google Sheets comparison: Google's Sheets MCP server is now generally available, not in Developer Preview. Add its tools and quotas, Google's February 1, 2027 requirement that external AI agents use Workspace MCP servers or the CLI, and current Sheets API pricing.

## 2026-12-16

- Add sections on multi-agent and sub-agent audit trails and on recovering from a bad agent write to the AI agent audit trail guide, plus an audit log vs audit trail answer.

## 2026-12-15

- Retitle the data provenance guide around its definition and add a short answer to how data provenance differs from data lineage.

## 2026-12-14

- Link to the MCP database server options guide from the AI agent database and memory-vs-state guides, and update its link text in the MCP, Dataset API, and quickstart docs to match the guide's current title.

## 2026-12-13

- Add an MCP server options table to the MCP database guide, listing maintained servers for PostgreSQL, MySQL, SQL Server, SQLite, MongoDB, and Google Cloud databases, with what to check before connecting each.

## 2026-12-12

- Add a point-in-time query comparison to the AI agent database guide, covering which databases support `AS OF` reads, how long each keeps history, and where Rowset fits.

## 2026-12-11

- Add a tool-type decision table and a "best AI tool for data entry" answer to the AI data-entry guide, so readers comparing tools can match a tool category to their source and destination.

## 2026-12-10

- Retitle the crosswalk table guide around its definition and worked example so searchers can tell it answers what a crosswalk table is.

## 2026-12-09

- Remove the unused Buttondown newsletter integration and its `BUTTONDOWN_API_KEY` setting. Signups no longer queue a subscriber request.

## 2026-12-08

- Show how to map feedback intake fields to rows and set triage priority with a formula column.

## 2026-12-05

- Show dataset creators how to share selected task statuses without exposing internal notes.

## 2026-12-03

- Clarify how preview readers can start a separate private dataset without changing the original.

## 2026-12-01

- Fix the Dataset API reference links to authentication and dataset creation.

## 2026-11-29

- Show how to verify the instruction revision behind an agent decision.

## 2026-11-23

### Documentation

- Add a two-read correction exercise to the data provenance guide.

## 2026-11-20

### Documentation

- Explain how to verify an exact indexed REST read with a Read key before authorizing row writes.

## 2026-11-19

### Fixed

- Clarify account-wide API-key permissions in the Dataset API setup guide and show how to verify private REST access before enabling writes.

## 2026-11-16

### Fixed

- Clarify that separate collection datasets do not isolate account-wide API-key access or enforce approval before publication.

## 2026-11-10

### Documentation

- Clarify Baserow REST/MCP versus Rowset account-wide access boundaries and add a private dataset evaluation handoff to the existing comparison.

## 2026-11-09

### Documentation

- Add a fictional intake-to-brief example with explicit unknowns, revision-bound approval, and private row readback to the data-entry workflow guide.

## 2026-11-08

### Documentation

- Add a fictional business-key create, update, and replay evaluation to the NocoDB comparison, distinguishing source-checked instructions from benchmark results.

## 2026-11-06

### Documentation

- Explain exact-index REST row lookup, query-value encoding, response readback, and missing-record handling in the Dataset API reference.

## 2026-11-05

### Fixed

- Correct the Dataset API example: row visibility labels do not restrict dataset-wide public sharing; curate a separate dataset for a public subset.

## 2026-11-04

### Fixed

- Restore complete, copyable source and composite IDs in the crosswalk guide schema table.

## 2026-11-03

### Changed

- Document exact MCP dataset creation, returned-key inspection, and a first real task read-back by stable index.

## 2026-11-02

### Changed

- Add exact MCP create-and-resolve arguments to the relationship guide, distinguishing source-row identity from its target and checking missing-target results.

## 2026-10-31

### Changed

- Clarify choice validation versus caller-owned workflow rules in the schema-design guide, with task-status examples and a first-row handoff.
- Keep the schema guide row-work handoff on the canonical guide URL; the current docs renderer does not emit heading anchors.

## 2026-10-30

### Changed

- Add a fictional structured-output validation exercise and private proposal-storage handoff, separating schema validity, pending review, and customer writes.

## 2026-10-28

### Changed

- Explain how to verify retained source versions, distinguish unavailable evidence from access failures, and save provenance-check outcomes without implying automatic evidence capture.

## 2026-10-27

### Changed

- Document the real-input row handoff, duplicate checks, uncertain-write recovery, and separate read-back verification in the row-work guide.

## 2026-10-25

### Changed

- Add a fictional exact-lookup exercise and private MCP setup handoff to the crosswalk-table guide.

## 2026-10-23

### Changed

- Add a disposable relational-data evaluation trial and enforced-relationship setup links to the spreadsheet-database guide.

## 2026-10-21

### Changed

- Add a worked restart example distinguishing saved agent checkpoints from current approval records and confirmed external outcomes.

## 2026-10-20

### Changed

- Clarify task-board workflow fit, external coordination needs, and account-wide agent access before the private-board setup prompt.

## 2026-10-19

### Fixed

- Correct the MCP setup and tool-reference guides: read-only connection verification does not start the trial; distinguish MCP writes from CLI and REST user-info checks.

## 2026-10-18

### Changed

- Clarify agency workflow fit, account-wide agent access, and client-review boundaries in the Airtable alternatives guide.

## 2026-10-17

### Fixed

- Avoid a separate dataset-ID lookup for every exported row across snapshot formats.

### Changed

- Explain private export format choices, full-dataset scope, and snapshot handoff limits, with links from the API guides.

## 2026-10-16

### Fixed

- Use clearer pagination retry wording that does not collide with the public-search empty-result test fixture.

### Changed

- Explain private Dataset API pagination, response counts, text-filter matching, and concurrent-write limitations, with a link from the row workflow guide.

## 2026-10-15

### Fixed

- Align SEO operator defaults with the public rowset.app domain and Search Console property while retaining private storage and historical measurement scope.

## 2026-10-14

### Fixed

- Ground the NocoDB alternatives guide in supported MCP workflows and clarify Rowset account-wide permissions and review boundaries.

## 2026-10-12

### Fixed

- Link the Airtable comparison to the MCP guide without an unsupported heading fragment.

- Correct the Airtable comparison's access-boundary claim: Rowset API-key permissions are account-wide, not per-dataset grants.

## 2026-10-11

### Changed

- Add a real-record evaluation checklist to the AI-agent database guide, covering indexed read-back, bounded updates, and fresh-session handoff.

## 2026-10-10

### Changed

- Mirror the MCP setup handoff in the guide's separately rendered HTML page.

- Connect the MCP database decision guide and first-dataset quickstart with clearer architecture and setup handoffs.

## 2026-10-08

### Changed

- Add a private-board setup prompt and a real-task read-back checklist to the agent task-board guide.

## 2026-10-07

### Changed

- Send transactional account emails through the dedicated `mg.rowset.app` Mailgun domain with a Rowset-branded sender; allow sender overrides for self-hosted installations.

## 2026-09-29

### Removed

- Remove this repository's ReviewGate PR-review GitHub Actions workflow; retain application CI and deployment workflows.

All notable changes to this project will be documented in this file.

Entries are grouped by calendar date, newest first, and use the change types from
[Keep a Changelog](https://keepachangelog.com/en/1.0.0/). Versioned releases,
when used, still try to follow [Semantic Versioning](https://semver.org/spec/v2.0.0.html).
Dates represent when the changelog entry landed in git history, not a production
deployment or release cut date.

## Types of changes

**Added** for new features.
**Changed** for changes in existing functionality.
**Deprecated** for soon-to-be removed features.
**Removed** for now removed features.
**Fixed** for any bug fixes.
**Security** in case of vulnerabilities.

## 2026-09-24

### Fixed
- Show dataset/project search results independently of slower row search, and
  discard superseded results while keeping keyboard selection stable.
- Treat disconnected or replaced requests as cancellations, not HTTP 500 errors.
- Serialize dataset/project reference timestamps through typed API response schemas.
- Add row-search phase timings to distinguish dataset, lexical, hydration, and
  embedding latency without logging search text or row contents.
- Corrected Airtable comparisons to acknowledge official MCP access for external
  agents, and aligned comparison schema coverage with its content update date.

## 2026-09-21

### Fixed
- Missing-page responses no longer emit incomplete website structured data,
  while preserving their 404 status, noindex directive, and session-independent rendering.

## 2026-09-20

### Fixed
- The blog index skips rendering unused full article bodies while preserving
  article summaries, links, reading times, and structured data.

## 2026-09-19

### Fixed
- Comparison schema regression coverage follows the content modification date
  while keeping the original Google Sheets comparison publication date fixed.

### Changed
- Re-verified Google Sheets MCP, API quota, capacity, and Gemini access sources
  in the Rowset comparison; replaced past promotion details with current access
  guidance and dated the verification scope.

## 2026-09-18

### Fixed
- Corrected Rowset self-hosting and Baserow MCP support claims in the Baserow
  and Google Sheets alternatives guides, with current source links.

## 2026-09-16

### Fixed
- Oversized row embeddings are split into token-safe chunks and combined into
  one length-weighted search vector without truncating stored data or searchable
  text. Backfill requests are bounded and embedding counts are validated.
- Public docs, blog posts, use-case guides, and comparisons retain their verified
  page paths in consent-gated analytics and landing attribution. Account routes,
  dataset identifiers, unknown content slugs, and URL query values remain masked.

## 2026-08-25

### Added
- Added a data-provenance guide for AI-agent records with a PROVE source, activity,
  responsibility, method-version, evidence, and correction contract.

## 2026-08-18

### Added
- Added a data-matching guide for AI-agent workflows with a MATCH candidate-review contract,
  method-selection guidance, durable evidence, and approved canonical-identity handoff.

## 2026-08-11

### Added
- Added a build-versus-buy decision page comparing a custom agent data backend with self-hosted
  and hosted Rowset.
- Added a referential-integrity guide for AI-agent datasets with a VALID mutation contract,
  orphan-audit workflow, delete-action guidance, and Rowset relationship enforcement examples.

## 2026-08-07

### Added
- Added a crosswalk-table guide for AI-agent workflows with a TRACE identity-mapping contract,
  reviewed source-to-canonical mappings, exact Rowset lookups, and relationship guidance.

## 2026-08-06

### Added
- Added a composite-primary-key guide for agent-managed datasets with a deterministic SCOPE
  identity contract, collision-safe component encoding, retry guidance, and Rowset examples.

## 2026-08-04

### Added
- Added consent-aware OpenAI Ads conversion measurement for completed account registrations.
- Added a guide for migrating agent-managed datasets from generated row identity to a stable
  business key with mapping, mirrored writes, verification, cutover, and rollback.

## 2026-08-03

### Added
- Added an AI agent structured-output guide covering JSON Schema, semantic validation, staging,
  stable identity, retry-safe writes, and destination read-back.

### Changed
- Dataset tables now expose row search, semantic filters, sorting, active query
  summaries, sticky row identity, explicit row links, and browser-local column
  visibility and pinning controls in authenticated and public read-only views.
- Dataset column headers now show semantic type and index or formula roles, and
  matching cell text is highlighted when searching rows.

### Fixed
- Dataset column menus can extend beyond short filtered tables without exposing
  an unthemed page canvas.

## 2026-08-02

### Fixed
- Stripe webhooks now ignore unrelated products in the shared LVTD Stripe account and mutate
  Rowset billing state only for the configured plan and Price.
- Stripe webhook deliveries now normalize SDK `Event` objects before dispatch so valid signed
  events return a successful response instead of falling through the custom server-error redirect.

### Added
- Added an MCP OAuth versus API-key decision guide with a five-question delegation test for
  trusted agents, third-party clients, user consent, audit identity, and credential lifecycle.

## 2026-08-01

### Added
- Added a reviewable AI data-collection guide covering authorized source registries,
  capture checkpoints, provenance, validation, acceptance decisions, and verified publication.

## 2026-07-31

### Fixed
- Styled the passkey confirmation step shown after password sign-in for
  passkey-protected accounts.
### Added
- Added a privacy-safe, retry-idempotent activation funnel from the primary
  signup CTA through the first verified indexed-row update.

### Changed
- Removed decorative eyebrow labels throughout the public and authenticated
  interface while preserving semantic navigation, status, and table labels.
- Agent setup now inspects the runtime and configures the best supported Rowset
  interface automatically, pausing only when an external permission is required.
- Interrupted agent setup now reports precise progress and one safe retry action,
  while reusing existing configuration and credentials.
- First-run setup now recommends one evidence-backed project with one to three
  datasets from already-authorized working context.
- Successful first-run setup now ends with a short personalized recommendation
  and direct creation question instead of a technical recap.
- After a user confirms the recommendation, setup now guides agents through
  bounded duplicate discovery, private project and dataset creation or reuse,
  schema verification, retry-safe recovery, and an opt-in atomic same-project
  dataset-name guard.

## 2026-07-30

### Added
- Added a safe AI data-entry implementation guide covering source provenance,
  entry proposals, schema validation, duplicate prevention, approval, and
  destination read-back.

## 2026-07-28

### Added
- Enabled ReviewGate pull-request reviews and replaced manual workflow dispatch
  with maintainer-triggered reruns through the `@reviewgate review` PR comment
  command, preserving the pull-request event context ReviewGate requires.
- Added IndexNow ownership verification and non-blocking post-deploy notifications
  for public URLs that were added, updated, deleted, or renamed.

### Changed
- Granted the first-class ReviewGate rereview job permission to reserve
  maintainer commands with bot-owned PR comments.
- Replaced Rowset's repository-specific ReviewGate rerun script with
  ReviewGate's first-class, current-head rereview action mode.
- Formula results now use a distinct calculated-value treatment in authenticated
  dataset views when the user's Colorize preference is enabled, and formula
  column dialogs show the expression and result type.

## 2026-07-27

### Added
- Added an AI-ready data guide with a seven-question operational checklist for
  agent identity, schema, provenance, permissions, and verification.
- Added typed, read-only formula columns with live row evaluation, dependency
  validation, filtering, sorting, exports, REST and MCP metadata, and a
  progressively enhanced dataset-settings editor.

### Changed
- Changed the Phase 11 SEO tracker to keep the source-verified off-page backlog
  in a private Rowset dataset instead of the public repository.

## 2026-07-26

### Added
- Added a reviewable AI customer-feedback analysis guide that separates source
  evidence, versioned model output, human decisions, and verified follow-up.

## 2026-07-25

### Added
- Added an AI inventory-agent implementation guide with stable product identity,
  separate observation and proposal records, approval boundaries, retry handling,
  and destination read-back.

## 2026-07-24

### Added
- Added an AI agent task-management implementation guide with a durable task schema,
  explicit status transitions, completion evidence, retry reconciliation, and review boundaries.
- Added public search across Rowset documentation, blog posts, and use cases, with a
  shareable search page and live results in the signed-out site header.

## 2026-07-23

### Added
- Added an AI agent CRM implementation guide that separates people, interactions, and
  commitments into linked datasets with stable identity, scoped access, and verified updates.

### Changed
- OpenRouter embedding requests now identify Rowset through the standard app-attribution headers.

## 2026-07-22

### Added
- Added a spreadsheet-database decision guide for AI-agent workflows, with a six-question
  handoff test covering operator, row identity, schema, relationships, write access, and recovery.

### Changed
- Routed hosted browser analytics through Rowset's first-party PostHog proxy while keeping
  SDK-generated links pointed at the PostHog app and server telemetry on its regional endpoint.

### Fixed
- Enabled consent-aware PostHog page-leave capture alongside Rowset's privacy-safe manual
  pageviews so session duration and bounce reporting receive the required leave events.

## 2026-07-21

### Added
- Added a Docker-free host pytest path backed by disposable PGSandbox databases with
  automatic migrations, required PostgreSQL extensions, and cleanup.
- Added opt-in, privacy-safe PostHog AI observability for Pydantic AI agents and embeddings,
  capturing operational metadata while excluding prompts, responses, tool data, embedding inputs,
  and exception details.
- Added a practical AI data-cleaning guide built around preserved source rows,
  field-level proposals, risk-based review, stable-key publication, and deterministic
  reconciliation.

### Changed
- Simplified self-hosting to one production Compose file and one concise guide using standard
  Docker Compose commands, inline Caddy configuration, and locally generated secrets.
- Simplified public-page search titles to use the visible page title with concise Rowset branding.
- Expanded the MCP database decision guide with current database-server models, explicit safety
  boundaries, stable row identity guidance, and a direct-access-versus-work-layer comparison.

### Fixed
- Preserved sidebar width, collapsed state, and expanded project or section groups across page
  reloads in the authenticated app.
- Applied saved sidebar preferences before the first paint to prevent the default layout from
  flashing during page loads.
- Restored permanent redirects for retired public content routes and normalized trailing-slash
  variants to their canonical URLs.

### Removed
- Removed the bespoke self-host installer and release bundle, preflight and doctor framework,
  deployment wrappers, sizing benchmarks, and custom backup/restore automation.
- Removed the unused MCP-versus-CLI evaluation scaffold and its local CI step; it had no live
  client adapters, accepted baseline, or product-level regression coverage.

## 2026-07-20

### Added
- Added personless, GeoIP-disabled server request analytics so PostHog can report bounded human,
  crawler, AI-agent, preview, API-client, and unknown-automation traffic without raw request data.
- Added privacy-safe MCP usage analytics that records tool and parameter usage without dataset
  contents, tool responses, exception payloads, or MCP schema changes.
- Added an opt-in self-host Qdrant service with generated authentication, private persistent
  storage, lifecycle and doctor integration, architecture preflight checks, safe restore clearing,
  and an all-datasets vector backfill command.
- Added privacy-safe, deployment-scoped content identity and bounded access-state telemetry for public dataset access.
- Added a decision guide for choosing databases for AI agents by separating conversation history, workflow checkpoints, semantic retrieval, structured operational state, artifacts, and audit evidence.

### Fixed
- Rewrote user-facing browser, REST, MCP, and CLI errors with specific actions and recovery steps, stopped exposing backend exception and storage details, and distinguished missing from incorrect public-preview passwords.
- Suppressed expected async request-cancellation events from Sentry error reporting.

## 2026-07-19

### Added
- Added deterministic privacy-safe traffic categories for structured request telemetry and
  consented pageviews, separating API clients, interactive AI agents, link previews, crawlers,
  unknown automation, and recognizable browsers.
- Added multi-select choice-column filters to dataset tables, with shareable URLs that preserve every selected choice.
- Added an implementation guide for AI agent audit trails that separates runtime traces, authorization decisions, and business-state changes while documenting Rowset's operational-history limits.
- Added a repeatable MCP-versus-CLI agent evaluation harness with a 24-task corpus, cross-client result contract, safety and efficiency thresholds, and baseline regression reports.
- Added network-free help at every Rowset CLI command level and an explicit one-line compact JSON output mode for agents and scripts.

### Changed
- Defined privacy-safe public dataset identity, meaningful engagement, canonical metric sources, and deterministic human, agent, crawler, preview, API, and unknown traffic categories for marketing analytics.
- Added privacy-safe PostHog lifecycle tracking for returning logins and committed account deletions.

### Fixed
- Synchronized privacy-bounded first-touch and current-touch campaign properties to PostHog people
  and backend conversion events after identification and tagged HTMX navigation.
- Made Docker-backed tests and the local CI path run from a fresh checkout without `.env`, using deterministic test-only settings and per-checkout Compose isolation.

### Fixed
- Split self-host preflight disk checks into total capacity and current free space, with a cost-first 1 vCPU / 4 GB / 25 GB minimum and the measured 2 vCPU / 4 GB / 40 GB profile retained as the safer baseline.

## 2026-07-18

### Added
- Added a practical guide to human-in-the-loop AI agent workflows with a risk matrix, durable approval schema, Rowset implementation pattern, and explicit execution-boundary limitations.
- Added consent-aware marketing attribution across pageviews, signup, agent activation, checkout, subscription, cancellation, churn, and payment-failure events.
- Added MCP behavior annotations for safe reads, mutations, destructive actions, and idempotent operations.

### Changed
- Unified browser and backend PostHog identity and setup milestones, removed duplicate signup and alias events, and added first-party browser ingestion configuration.
- Read-only MCP tools no longer start an account trial; the trial starts on the first dataset or project mutation.

### Security
- Filtered hosted MCP tool and capability discovery by API-key permission and blocked hidden write or admin tools before their implementation bodies run.
- Added a daily release train that skips unchanged `main`, requires a successful production deploy for the exact commit, and publishes the next immutable dotted-date release through the existing guarded release pipeline.

### Fixed
- Made self-host release publishing fail before image promotion when the bundled guide or installer references a missing command, non-executable command, or local guide file, and made the source-versus-installed guide boundary explicit.

### Changed
- Replaced eager agent startup discovery with task-driven capability lookup, bounded dataset search, and direct dataset inspection when a key or URL is already known.

## 2026-07-17

### Added
- Added explicit privacy-safe pageview capture for marketing, documentation, authentication, and public dataset pages, including exact-once HTMX handling and bounded campaign attribution.

### Security
- Disabled Django's model administration routes in production and removed internal dashboard links into editable admin records.

### Changed
- Made capability discovery progressive across MCP, REST, and CLI: bare requests return a compact topic index, topic selection loads focused details, use cases are opt-in, and full mode remains available for the complete guide.
- Enabled colorized choice values and tags by default for new user profiles.
- Limited internal admin dashboard metrics and activity to regular users while excluding staff and superuser-owned data.
- Made hosted MCP initialization instructions self-contained for bounded reads, stable-index writes, destructive-action consent, and public-preview safety.
- Moved blog reading actions into the article header alongside trial and quickstart links, matching the comparison-article action hierarchy.

### Removed
- Removed dataset mutation counts from the internal admin dashboard's health cards, activity chart, and recent-activity feed.

## 2026-07-16

### Added
- Added deterministic, read-only self-host preflight and doctor commands with stable machine-readable checks for host requirements, release access, service health, HTTPS, migrations, authentication boundaries, and optional runtime capabilities.
- Added coherent immutable self-host releases that publish a matching image and checksum-protected deployment bundle, pin installer reruns to the recorded version, and report the installed version, commit, image, and digest.
- Added coordinated PostgreSQL and local-media backup/restore commands with versioned manifests, integrity checks, retention, optional S3-compatible off-server copies, a daily systemd timer, and an isolated destructive restore drill that verifies users, datasets, relationships, and assets.
- Added an authenticated post-deployment smoke command that verifies REST, MCP, dataset writes and reads, and worker execution while removing temporary users, keys, datasets, and task results after success or failure.
- Added tested self-host sizing profiles, amd64 and arm64 startup and footprint evidence, a reproducible benchmark command, and machine-readable requirements for deployment preflight checks.
- Added a release gate that removes GHCR credentials, anonymously inspects and pulls both supported architectures before tag promotion, and prevents an immutable Git SHA tag from being overwritten with a different digest.
- Added a decision guide for sharing AI-agent data through scoped private access, authenticated exports, or read-only public previews.

### Changed
- Reworked the internal admin panel into a product-health dashboard with period comparisons, activation funnel, growth and activity trends, attention signals, operational inventory, and a unified recent-activity feed.
- Redesigned first-agent onboarding as a required two-step create-key and copy-prompt wizard that matches the app shell.
- Made the copied agent setup prompt and dedicated `rowset-setup` skill transport-neutral across MCP, CLI, and REST, while keeping the core `rowset` skill focused on ongoing platform interaction.
- Added direct docs and blog discovery links to the agent prompt and ensured Step 2 copies the protected full-key prompt while keeping its on-screen preview masked.
- Extended the post-setup agent handoff with tailored project, section, and dataset suggestions plus an opt-in daily Rowset tips automation for agent runtimes that support scheduled tasks.
- Dataset list and search responses now return compact discovery cards through REST and MCP; clients call the single-dataset detail endpoint or `get_dataset` when they need headers, semantic schema, instructions, metadata, index settings, relationships, or preview configuration.
- Agent-facing dataset, project, section, and row collections now default to 10 results, reject limits above 100, preserve explicit pagination metadata for requesting subsequent pages, and expose project sections only through their bounded collection endpoint.
- Comparison articles now use an aligned technical-brief layout with clearer action hierarchy, responsive tables, and dedicated long-form reading styles.

### Fixed
- Preserved PostHog's anonymous browser identity across page navigation so pre-signup activity and campaign attribution remain connected.

### Security
- Added idempotent production environment initialization and pre-start validation with generated strong secrets, owner-only files, injected-secret support, and rejection of unsafe development defaults.
- Removed query-string and alternate-header API-key authentication so private REST and hosted MCP requests accept credentials only as bearer tokens.
- Disabled search indexing automatically on self-hosted origins, kept the hosted Rowset origin indexable, and canonicalized public pages to `rowset.lvtd.dev`.

## 2026-07-15

### Fixed
- Prevented missing browser assets and unknown URLs from cascading into database-backed error rendering, and added a canonical `/favicon.ico` route.
- Kept the shared public-page footer anchored to the bottom of the viewport when page content is short.

### Added
- Added a homepage carousel highlighting projects that use Rowset.
- Added a public changelog page backed by the repository changelog, with a Markdown variant and links from the shared footer and app help sidebar.
- Added one-time three-day trial rewards for verifying email, starring Rowset on GitHub, joining the Discord community, and following Rasul on X, with pending rewards preserved until a trial starts and a post-setup sidebar link for discovery.

## 2026-07-07

### Changed
- Simplified the docs sidebar by keeping advanced docs routable but removing them from the default navigation, and tightened core docs copy around dataset, API, setup, and troubleshooting paths.

## 2026-07-06

### Changed
- Simplified the docs sidebar to Getting started, Features, and Reference, and removed use cases from the docs navigation.
- Reworked the public docs around user tasks, redirected `/docs/` to the quickstart, and preserved links from older documentation routes.

## 2026-07-03

### Fixed
- MCP row listing and row search tools now tolerate agent-supplied `null` pagination values and JSON-string row filters, avoiding Pydantic validation failures before the request reaches Rowset's structured service errors.

## 2026-07-02

### Changed
- Dataset browser views now render URL-looking string cell values as plain text instead of auto-converting them into Rowset or external links. Explicit dataset relationship/reference columns, row-detail links, and image links still render as links; arbitrary URL strings can be copied from the cell text and link rendering can be reintroduced later with safer, explicit column-level behavior.

### Fixed
- Agent feedback submissions now append to the configured Rowset feedback dataset instead of each submitter's own dataset.
- Dataset detail pages now ignore non-URL JSON-array-looking cell values before Rowset link normalization, avoiding 500s for result rows with values such as `[]`.
- Production Docker healthchecks now run through the project virtualenv and allow enough startup time for GHCR image rollouts.

## 2026-07-01

### Added
- Added Rowset Pro billing copy/configuration for a single $50/month plan and enforced free-account dataset quotas through shared REST/MCP services.
- Added Docker health checks for the CapRover server and worker process types so non-persistent app deploys can use health-gated rolling updates instead of routing to containers before they are ready.
- Added Qdrant-backed dataset row vector search with PydanticAI/OpenRouter embedding generation, hybrid vector/lexical ranking, REST `POST /api/datasets/{dataset_key}/search`, and hosted MCP `search_dataset_rows`.
- Added vector indexing and cleanup workers for API/MCP dataset creation, row create/update/delete, dataset archive, and an operator `backfill_dataset_vectors` management command.

### Changed
- Production deploy now builds one server/worker image in GitHub Actions, publishes it to GHCR with `latest`, UTC date, date-run, and full Git SHA tags, then deploys that image to both CapRover apps with per-app deploy tokens.
- CI and `make ci-local` now enforce Ruff lint, Ruff format, and frontend lint/build checks.
- Agent feedback submissions through REST and MCP now require read/write API keys because feedback submissions create private Rowset/CX/Feedback dataset rows.
- Stripe checkout, customer, and billing portal requests can now include `STRIPE_CONTEXT` for Stripe Organization API keys.

### Fixed
- Dataset detail pages now ignore malformed Rowset-looking URL values that Python parses as invalid IPv6 URLs instead of failing the page render.
- Generated-index row patches now accept an unchanged generated index value, avoiding validation failures when agents send full-row update payloads.
- Local CI backend checks now run with DB/Redis dependencies only, avoiding frontend container churn between backend test groups.
- Choice-column row writes now accept unambiguous case, whitespace, hyphen, or underscore variants and store the schema's canonical choice label.
- Canonical legacy `/api/v1` REST requests now resolve to the current API surface, unknown or trailing-slash API paths return JSON 404s without rendering landing-page context, and referrer banner lookup failures no longer turn bad-path traffic into Sentry database errors.

## 2026-06-30

### Changed
- Replaced inherited `AWS_*` media storage setup with explicit `ROWSET_ASSET_*` private dataset asset storage configuration for Cloudflare R2/S3-compatible storage.

### Fixed
- Declared `boto3` as an explicit runtime dependency so the django-storages S3 backend imports reliably in clean production builds.

## 2026-06-28

### Added
- ReviewGate now runs on pull requests in report mode when `OPENROUTER_API_KEY` is configured.

## 2026-06-23

### Added
- Added Sentry request metrics for low-cardinality HTTP request counts and duration distributions, controlled by `SENTRY_ENABLE_METRICS`.
- API and MCP clients can now patch a row directly by the dataset's configured index value.

### Fixed
- Sentry request metrics middleware now wraps the full Django middleware stack so request counts include earlier middleware handling and durations include framework overhead.

## 2026-06-22

### Changed
- Tightened the copyable agent setup prompt, public `/SKILL.md`, and MCP docs with a concrete Codex/OpenClaw `codex mcp add ... --bearer-token-env-var ROWSET_API_KEY` setup path and first-run verification checklist.

## 2026-06-14

### Added
- API and MCP clients can now enable, disable, password-protect, and resize public dataset previews.

### Changed
- Repositioned Rowset as an AI-native, agent-first dataset tool centered on MCP and REST workflows.
- Reworked the dashboard around the copyable agent setup prompt, connection details, recent datasets, and settings access.
- Reworked the landing page around a pre-signup agent prompt so visitors can hand setup to an AI agent before creating an account.

### Removed
- Removed the dashboard CSV/Parquet upload and preview-confirm import wizard.
- Removed Rowset-managed Google Sheets connection, import, and write-back code.

## 2026-05-28

### Added
- API and MCP clients can now create ready API-backed datasets on the fly, with optional initial rows and either a supplied unique index column or a generated Rowset ID.

### Changed
- REST API key authentication now accepts `Authorization: Bearer ...` and `X-API-Key` headers in addition to `?api_key=...`, matching the published docs and agent setup guidance.

## 2026-05-16

### Changed
- Replaced the default app logo/favicon with a generated Rowset icon and added dedicated favicon/apple-touch assets.

## 2026-05-15

### Added
- Hosted MCP now exposes dataset detail and ready-dataset row tools for listing, reading, creating, updating, and deleting rows.
- Dataset owners can now delete datasets from the dataset list, dashboard recent datasets, and dataset settings.
- Dataset owners can now export imported datasets as CSV or Parquet from the dataset UI.
- Google OAuth can now be enabled with `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET` for Google signup/login.

### Changed
- Google signup/login now asks only for basic profile/email access.

## 2026-05-14

### Added
- Added dataset discovery for agents via `GET /api/datasets` and the hosted MCP `get_all_datasets` tool, returning dataset metadata for the authenticated profile without row payloads.
- Dashboard home now includes a copyable “teach your AI agent to use Rowset” prompt with the user's HTTPS MCP URL, REST API base, and a linked public `/SKILL.md` agent skill file.
- Added agent access foundations: `GET /api/user` for API-key-authenticated user info and a hosted FastMCP server at `/mcp/` with a matching `get_user_info` tool.
- Added a Google DESIGN.md-style design system source of truth for Rowset colors, typography, layout, components, and usage guardrails.
- Chatwoot support chat can now be enabled with `CHATWOOT_BASE_URL` and `CHATWOOT_WEBSITE_TOKEN`.

### Fixed
- API/MCP authentication logs no longer include raw API key values, and API-key profile lookups now eager-load users for the user-info endpoint.

## 2026-05-13

### Added
- Dataset settings now let owners enable an off-by-default public table preview link with configurable pagination and optional password protection.
- Dataset imports now ask users to choose a unique index column or generate a Rowset ID column before confirming import.
- Dataset APIs now expose `GET /datasets/{dataset_key}/rows/by-index?index_value=...` for retrieving a row by its selected index value.
- Dataset parsing now uses a tabular parser abstraction so future JSON, XLSX, and parquet file types can plug into preview/import flows without rewriting dataset logic.
- CSV dataset MVP: authenticated users can upload a CSV, preview detected headers/sample rows/row count, confirm import, and get API endpoints for listing, creating, updating, deleting, and exporting rows.
- Settings now links users to add and manage passkeys after account creation.

### Changed
- Settings confirmation resends now show one success notification instead of duplicate allauth/app messages.
- The django-allauth email management fallback page now uses Rowset app styling instead of the default unstyled layout.
- Passkey and two-factor account pages now use Rowset app styling instead of django-allauth's default unstyled layout.
- Transactional emails now send from `Rasul Kireev <rasul@lvtd.dev>` by default and use `mg.lvtd.dev` as the default Mailgun sender domain.
- Signup and login now use email + password only; usernames are generated automatically and signup no longer asks for password confirmation.
- The email confirmation reminder now appears only in settings, not on the dashboard home page.
- Passkey login now uses a hardened Rowset WebAuthn launcher that validates server options before calling the browser API.

### Fixed
- CSV imports now store parsed source text in the database so async workers can import rows even when uploaded media files are not shared across containers.
- Dataset detail pages now stack API and status sections vertically, wrap long names/errors/endpoints, and avoid duplicate static header status/row-count state during imports.
- Settings confirmation resends now use django-allauth's canonical email verification flow so generated links confirm correctly.
- Passkey setup now surfaces WebAuthn errors to users instead of failing silently when the browser/device cannot start passkey creation.

## 2026-05-12

### Added
- Sentry setup now includes release metadata, configurable tracing/profiling/log settings, logging breadcrumbs/events, and the `before_send` hook by default.
- `ALLOW_SIGNUPS` environment flag (default `True`) to pause new email/social registrations while keeping existing user logins available.

### Changed
- Email verification during signup is now non-blocking: new users land on the dashboard, receive a confirmation-link email, and see an in-app reminder until verified.
- Passkey signup is disabled so passkey setup can move to a post-registration account security flow.
