# Page 56 — Connectivity (`/connectivity` and its sub-pages): what goes, what stays

Proposal, 14 Nov 2026. **Propose and STOP** (owner D23: "Propose all three, then stop"). Every owner-level choice is an **Ask** with a Recommended answer (list at the end); my own layout and wording calls are **Rulings**. Nothing is built.

- Sample: `sample.html`. Parameters: `?view=console | connection | exception | mapping`, `&tab=connections | quarantine | mappings` (console) or `&tab=subscription | quarantine | profile | signals | setup` (connection), `?w=390` (phone width), `&help=1` (the open card's help), `&state=empty | error`, `&theme=night`.
- SME & functional check: `sme-check.md`. Build list: `build-tasks.md`.

Routes covered (page-order-rest.md): `/connectivity`; `/connectivity/connections/new`; `/connectivity/connections/:connectionId` (+ `/edit`, `/signals/new`); `/connectivity/mappings/new`; `/connectivity/mappings/:mappingId`; `/connectivity/quarantine/:exceptionId`.

Figures: the connection list is HDPE-TRAIN's as the before capture shows it (`evidence/pages/56-connectivity/before/1440-day.png`, admin): "Extruder1 MQTT measurements" and "Marun OT feeds (UI e2e)", both MQTT, Active, settings version 1, credential stored. The feed connection's topics (`proact/marun/hdpe/pla`, `proact/marun/hdpe/downtime`), its counters (received 15, accepted 14, duplicate 1, parked 1) and the two quarantine items ("Source not mapped to a unit" for `Pelletizer1`; "Unknown reason / impact code" for `SCREEN-CHANGE`) come from `docs/DOWNTIME_MQTT_E2E_REPORT.md` (28 Oct 2026); they are marked illustrative because they are not today's live values. The broker address, times and mapping rows are illustrative. No figure was read from the app or the API for this proposal.

## What is there today (code)

Code (all under `src/features/integration-console/`):
- pages: `pages/console-page.tsx`, `connection-page.tsx`, `connection-editor-page.tsx`, `signal-editor-page.tsx`, `source-mapping-editor-page.tsx`, `exception-page.tsx`;
- console tabs: `connections/connections-list.tsx`, `quarantine/quarantine-inbox.tsx` + `quarantine-filters.tsx` + `hooks/use-quarantine-filters.ts`, `mapping/source-mappings-tab.tsx`;
- connection: `connections/connection-header.tsx`, `connection-detail.tsx` (PI tabs), `stage-tracker.tsx`, `diagnostics-panel.tsx`, `discovery/*`, `jobs/*`, `signals/*`; MQTT: `mqtt/mqtt-connection-panel.tsx` (tabs), `subscription-status.tsx`, `subscription-counters.tsx`, `subscription-actions.tsx`, `mqtt-test-panel.tsx`, `mqtt-setup-panel.tsx`, `mqtt-sample-preview.tsx`, `profile-editor.tsx`, `profile-save-bar.tsx`, `feeds/*`, `production-loss-events-tab.tsx`;
- editors: `connections/connection-wizard.tsx`, `source-type-picker.tsx`, `pi-connection-fields.tsx`, `mqtt/mqtt-wizard-body.tsx`, `mqtt/steps/*`, `signals/signal-form-fields.tsx`, `mapping/mapping-form-fields.tsx`, `mapping-test.tsx`, `resolution-preview.tsx`;
- quarantine item: `quarantine/exception-detail.tsx`, `exception-actions.tsx`, `mapping/bind-source-dialog.tsx`, `model/exception-flow.ts`;
- shared in the folder: `components/integration-card.tsx` (report look, h2 + `KpiInfo` ⓘ), `tone-badge.tsx` (`INTEGRATION_TONES`), `native-select.tsx` (used app-wide), `filter-field.tsx`, `filter-toggle.tsx`, `source-ref.tsx`, `plant-instant.tsx`, `console-refusal.tsx`, `integration-page-gate.tsx`, `paths.ts`;
- routes: `src/app/routes/integration.tsx` (every route `requires: 'canReachIntegration'`, page gate `IntegrationPageGate`); sidebar `features/auth/navigation-items.ts` (section "Integration", `canReachIntegration` = SuperAdmin only, owner 18 Oct 2026).

Server: `v2/connections`, `v2/ingestion-jobs`, `v2/ingestion-exceptions`, `v2/source-mappings`, `v2/signals`. Writers: `INTEGRATION_WRITERS` = `integration_admin`, `manager_approver` (SuperAdmin holds every role). Lists are keyset pages of 20.

### `/connectivity` (console)

| Region | Controls and content |
|---|---|
| Header | h1 "Connectivity" (no eyebrow). Right: "New connection" (primary, add icon; writers) or `ReadOnlyHint` |
| Tabs | shadcn segmented `Tabs` (pill track): Connections · Quarantine · Source mappings; `?tab=` (`connections` bare, `quarantine`, `mappings`); not links |
| Connections | Card "Connections" + ⓘ ("Connections to plant sources (PI Web API, MQTT). Credentials are stored encrypted and never shown. …"); checkbox "Show inactive" (`?inactive=yes`); table (caption "Connections"): Name (link to the connection) · Source ("MQTT", "PI Web API") · State (`Badge` "Active" secondary / "Inactive" outline) · Settings version (right) · Credential ("Stored" / "None"). Empty: "No active connections" + "Turn on Show inactive, or create one with New connection." / "No connections yet" + "Create one with New connection." |
| Quarantine | Card "Quarantined items" + ⓘ, "Refresh" (outline) in the head; labelled selects Connection ("Any connection"), Problem ("Any problem", 22 problems), State ("Any state", Open by default, Resolved, Cannot be recovered) → URL `connection`, `code`, `state`; table: Problem (link, prefetch on hover) · Connection · Source object (24 characters + copy button) · Detail (truncated, full text on hover) · Occurrences · Last seen ("2026-10-28 16:30") · State (`Badge` Open outline / others secondary). Empty "Nothing quarantined" / "Nothing is waiting for these filters." |
| Source mappings | Card "Source mappings" + ⓘ, "New mapping" (outline, writers) in the head; labelled "Match" select ("Any match", Exact id, Exact path, Pattern, AF binding; `?kind=`), checkbox "Show inactive" (`?inactive=yes`, the same key as on Connections); table: Source value (link to the rule) · Match · Maps to ("Unit HDPE Extruder 1") · Connection ("Every connection", "Unknown connection") · Precedence · Version ("v3" + `Badge` "Inactive"). Empty "No mapping rules" + "Bind a source from the quarantine, or add one with New mapping." / "No mapping rules match these filters." |
| No plant chosen | `DataState` no-permission "Choose a plant (tenant) to manage its integrations." |

### `/connectivity/connections/:connectionId` (one connection)

| Region | Controls and content |
|---|---|
| Header | Back link "Connections"; h1 the connection's name; description: one endpoint line ("mqtt://… · MQTT 5 · user … · 2 feeds (PLA, downtime)"; PI: URL · user); meta badges: source type (secondary), "Active"/"Inactive", "Settings version 1", "Credential stored (write-only)" / "No credential" (outline); actions for writers of a supported type: "Edit" (outline) → edit page; "Deactivate" (outline, confirm "Deactivate <name>?" / "Its jobs stop reading from the source until the connection is activated again.", destructive) or "Activate"; refusal under them |
| Loading, error | Header "Connection" + back; `DataState` with Retry |
| MQTT tabs (`?tab=`) | Subscription · Signals · Setup readiness · Payload profile · Quarantine · Production loss events (only with a PLA feed) |
| PI tabs (`?tab=`) | Stages · Diagnostics (writers) · Discovery and mapping (writers) · Jobs and replay · Signals |
| Other source types | "No adapter for this source type is installed yet; it cannot be tested or run from here." |

MQTT tabs:
- **Subscription.** Box "Subscription health" (h2): status `ToneBadge` (Connected · Disconnected · Parked: duplicate feed · Receiving but cannot persist · No live lease (waiting for a worker) · Draining · Paused (broker queues in the persistent session) · Stopped (broker session dropped) · Created, not started · Failed · No subscription yet), "Job: running" (outline), "source available" / "source unavailable (Last Will / OFFLINE)", "restart pending (config v2, running v1)"; the detail line in red; a "Persist failed" box; six facts: Last observation · Last message (since the worker started) · Last persist (since the worker started) · Heartbeat ("2026-10-28 19:40 (3 min ago)", "… ahead of the server clock") · In flight · Reconnects; disclosure "Technical connection details" (Effective client id · Session present on last connect · Lease · Subscribed filters · Last availability message). Then h3 "Counters" + ⓘ: eight boxes Received · Accepted · Duplicate · Stale · Conflict · Rejected at decode · Quarantined (open) · Parked (open). Then the job commands for writers (Start / Pause / Resume / Drain / Stop; Stop red; each asks for an audited reason), "Audit trail" (ghost toggle), "The subscription reported an error — details". Then, for writers, box "Connection test": "Test connection" (primary), badge "Broker answered" / "Test failed" / "Not tested", ⓘ, "tested <time>", the message and the protocol rows.
- **Signals.** Card "Signals" + ⓘ, "Define signal" (outline, writers); table: Signal (link → the historian) · Type · Unit of measure · Production unit · Version ("v1 (current)") · "Stored samples and quantity" (button "Preview samples / quantity"). The chosen signal opens a section "<name>: stored samples and quantity" + ⓘ "MQTT backfill" ("MQTT has no source backfill. … or publish source data again."): Period (last 24 h), "Preview quantity" / "Preview stored state samples", the result (engine · n samples, result facts) and "Stored samples (first 50 of n; boundary neighbours marked)": Observed at · Value / state · Quality · Revision · In period.
- **Setup readiness.** h2 + ⓘ; for writers a box "Validate MQTT sample" (topic, message, receive time, retained, Validate); labelled "Production unit" select (`?unitId=`); then the unit's current signals ("2 current signals on this connection and unit." + bullets), "Approved primary output source: MQTT (version 1)." + ⓘ + link "Review and approve Source Priority", box "Stored state coverage" (period, summary, link "Configure Unit State rules and heartbeat"), the derived-stop preview, and a link row with ⓘ: Stop-engine settings · Profiles and approved rates · Published calendars · Plans and period accounting · Valuation and FX.
- **Payload profile.** Sticky save bar (status, "Save profile" for writers, "Discard changes"); refusal; non-writers "Read only: changing the feeds needs the integration administrator role."; a feeds connection shows one bordered card per feed ("Feed 1 (pla-extruder1)": Purpose · Topic · booking unit and product (PLA) or Duration unit (downtime) · field mapping · disclosure "Example payload for OT"), "Add PLA feed" / "Add downtime feed" (at most 8); a contract-v1 connection shows four collapsible sections (Identity and schema · Time and quality · Field overrides · Value maps) and "Technical details: pending profile changes".
- **Quarantine.** The console's list pinned to this connection; the Connection select shown disabled.
- **Production loss events.** h2, a note paragraph, one link per PLA feed ("Production loss events of HDPE Extruder 1 · feed pla-extruder1") to the Event Hub.

PI tabs: Stages (eight UX06 stages with a coloured icon, "needs attention", time); Diagnostics ("Run diagnostics", ⓘ, health badge, step rows with coloured icons, detected capabilities); Discovery and mapping (scope picker, hours back, sample table, attribute mapping editor, bind dialog); Jobs and replay ("New job", jobs list with lease, heartbeat, cursor, health and commands, "Backfill from retained data (replay)"); Signals (as MQTT, with "Backfill from source" for writers).

### Editors and the quarantined item

| Route | Today |
|---|---|
| `/connectivity/connections/new`, `…/:id/edit` | h1 "New connection" / "Edit <name>", back link. Source type cards (radio): PI Web API "Available", MQTT "Available", Kafka "Not available yet", OPC UA and other protocols "Planned" (disabled, description says why). PI form in two columns (Name · PI Web API URL · User name · Password / Replace password · AF database path · "Skip TLS certificate verification (audited; test systems only)"), Cancel / "Create connection" or "Save changes", unsaved-changes guard. MQTT: four step chips (1. Profile · 2. Basics · 3. Connection · 4. Advanced, `?step=`, "!" on a step with errors), Cancel · Back · Next · "Create connection" / "Save changes"; no guard. Non-writers: "Creating and changing connections needs an integration administrator or manager approver." |
| `…/:id/signals/new` | h1 "Define signal", back "Signals"; 15 fields in one grid (Name · Production unit · Source stream id · Source path · Kind of measurement · Unit of measure · Time base · Between samples · Longest gap bridged · Counter resets · Rollover value · Lowest / Highest credible value · Expected sample interval · Valid from); "Save signal" / Cancel; no guard. Non-writers: "Defining signals needs an integration administrator or manager approver." |
| `/connectivity/mappings/new`, `…/:mappingId` | h1 "New mapping rule" / "Edit mapping rule", back "Source mappings"; legacy note for rules from the former hierarchy screen; section "Rule": Match · Source value (hint on separators and wildcards) · Connection ("Every connection") · Applies to (when every connection) · Precedence · Maps to · Unit / Asset · Valid from · Valid until · Active · Description; "Create rule" / "Save as next version" + Cancel; collapsible "Test resolution" + ⓘ (path or id, "Test resolution", result lines). No guard |
| `/connectivity/quarantine/:exceptionId` | Back "Quarantine" (to the list as left); h1 the problem ("Source not mapped to a unit"); section "What happened": red `Badge` with the same problem words, state badge, the suggestion, facts (Connection · Source object · element path / delivered value … · Occurrences · First seen · Last seen); section "Resolve" (writers): "Bind source to a unit" (unknown unit only), "Reason (audited, required)", "Dry-run replay", "Replay and resolve" (disabled until a reason and a dry run), "Mark irrecoverable" (red, confirm), run status; closed items "This item is resolved." / "This item is irrecoverable."; section "Technical detail": disclosures "Recorded detail" (JSON) and "Raw payload (credential-like keys redacted)", or "The raw payload is shown to integration administrators and manager approvers only." |

Seen in the before captures (HDPE-TRAIN):
- 1440 / 1000 (admin, day and night): the console on Connections with two rows; the page uses about a third of the height; the pill tabs sit under the title.
- 390 (admin): "New connection" beside the title; the 5-column table scrolls sideways inside its box ("SETTIN…" cut); the page itself does not scroll sideways (`results.json`: `sideways: false`).
- reza, sara, leila, farid, neda, omid: "No access · Your roles in this plant do not include Connectivity." under the title, no eyebrow (route gate).
- Demo plant (Demo Org › HDPE, `before-demo/`): the manager persona gets the same refusal at 1440 and 390. No SuperAdmin shot of the demo plant exists.

### By role (code read; the captures confirm the six personas)

- **admin (SuperAdmin):** every route, tab and command. SuperAdmin holds every role, so every writer control shows.
- **reza (manager_approver):** refused by the route gate, although the server's `INTEGRATION_WRITERS` include manager approvers.
- **mina (integration_admin, not captured):** refused too; the server lets her write connections, mappings, signals and quarantine commands ("API rights, e.g. for automation", DECISIONS 2026-10-19 finding 3).
- **sara, leila, farid, neda, omid:** refused.
- **Read-only paths that no role can reach today:** `ReadOnlyHint` in the header, the hidden Diagnostics and Discovery tabs, the read-only feeds note, the raw-payload line and the "needs an integration administrator …" texts. They show only to a non-writer who passes `canReachIntegration`, and only SuperAdmin passes it.
- No money on these pages.
- Plants: nothing depends on the accounting mode, except that a PLA feed books production loss events, which only a declared unit uses. HDPE-TRAIN (declared) and the demo plant (computed) read alike.

### Items hidden today

- Whether each connection's feed is live: health is only inside each connection's Subscription tab, so the list cannot answer "is any feed down?" (Ask 56.2).
- What the counters count: "since the worker last started", only behind ⓘ and in two labels.
- The rule history: "Save as next version" counts edits in place, and a replay of older records uses the rule as it is now (open owner item, DECISIONS 2026-10-19 #2).
- The recorded detail and the raw message (disclosures, kept closed).
- The technical connection details (disclosure).
- Which roles may write: the texts name integration administrators and manager approvers, who cannot open the pages (Ask 56.1).
- The `inactive` key is shared by Connections and Source mappings: ticking "Show inactive" on one tab also shows inactive rows on the other.
- Which quarantine problems can be replayed: only in each item's suggestion.

### Repetitive text

- Tab "Connections", card "Connections", table caption "Connections"; tab "Source mappings", card "Source mappings".
- Labels "Connection", "Problem", "State", "Match" over selects whose first options already say "Any connection", "Any problem", "Any state", "Any match".
- On the quarantined item: the title is the problem, and the red badge under it says it again.
- On a connection: "Settings version 1" in the header meta, "Config v1" again in the PI Stages tab.
- "Production loss events" tab, its h2 "Production loss events", and each link "Production loss events of …".
- On Signals: the column "Stored samples and quantity", the button "Preview samples / quantity" and the section title "<name>: stored samples and quantity".

### Defects found while reading

1. The header carries "New connection", a description line, meta badges and actions (owner header rule: eyebrow and title only).
2. The console and connection tabs use the shadcn segmented pill, not the shared tab row, and they are not links (design system §13 rule 7; owner rule: tabs in the URL, working with Back).
3. Ten ⓘ toggletips across the pages (D10: one help button per card).
4. States drawn with plain `Badge` variants: Active / Inactive, quarantine states, the mapping "Inactive", "Job: running", stage and diagnostic results as coloured icons. The problem is shown as a red destructive badge (owner rule: tone, glyph and word from one map; R-1: classification is neutral).
5. Dates in the entry form ("2026-10-28 16:30"), not the short plant form.
6. At 390 the tables of Connections (5 columns), Quarantine (7), Source mappings (6), Signals (6) and the samples table (5) scroll inside their boxes (X16).
7. Filter labels repeat the first options; the filters sit inside the cards (owner band rule).
8. The `inactive` URL key leaks between two tabs.
9. Banned words on screen and in help:
   - "server": "each as the server reported it", "the server's quantity", "ahead of the server clock", "Stored encrypted on the server";
   - "payload": tab "Payload profile", "Raw payload", "Payload is not a JSON object", "Payload too large", "Example payload for OT";
   - "worker": "since the worker started", "The worker creates the subscribe job within 10 s …", "waiting for a worker";
   - code names: "maxMessageBytes", "maxFutureSkewSeconds", "maxPastSeconds", "too_large", "future_timestamp", "stale_timestamp", "Config v1", "v3".
10. **Project rule.** Three texts tell the reader to publish: the MQTT backfill ⓘ ("… or publish source data again.") and two quarantine suggestions ("fix the publisher", "the gateway must re-publish"). The MQTT feed belongs to the data engineering team; Traverse Forge only subscribes.
11. Texts promise roles that cannot open the pages (defect list under "By role"). The page gate's "The Integration section is available to SuperAdmin only." never shows, because the route gate refuses first.
12. The refusal pages have no eyebrow (UI review 9.17 pattern).
13. Disabled controls without a reason: "Replay and resolve" (a reason and a dry run first), "Mark irrecoverable" (a reason first), "Bind source to a unit" (no path recorded), "Add PLA feed" / "Add downtime feed" at eight feeds, "Back" on the first wizard step.
14. Nested frames: feed cards inside the profile, the subscription and test boxes, the readiness boxes.
15. Form controls are 36 px (`NativeSelect` h-9) on the editor pages. There is no unsaved-changes guard on the MQTT wizard, the signal editor, the mapping editor or the profile, and switching tab drops an unsaved profile without asking.
16. "Production loss events" is a tab that holds only links (owner rule: links at the band's far end).

## What goes

| # | Thing | Where its content goes |
|---|---|---|
| 1 | Header actions, description and meta | Card heads and the object band (rulings 1, 5, 6) |
| 3 | The ten ⓘ | One help button per card, each sentence kept (ruling 9) |
| 7 | Labels above the filter selects | Selects named by their options, accessible names kept (ruling 4) |
| 13 | Red problem badge on the quarantined item | The band's read-only field names the problem once (ruling 17) |
| 16 | The "Production loss events" tab and its h2 | "Production loss events ↗" at the band's far end, with the note in the Message profile help (ruling 7) |
| — | Back links and breadcrumbs of the sub-pages | Exits at the band's far end ("All connections ↗", "Quarantine ↗", "Source mappings ↗", "Signals ↗") (rulings 5, 17, 19, 20) |

## What moves or changes look

| # | Thing | From → to |
|---|---|---|
| 1 | Headers | h1 only → eyebrow "Integration" + title on every route (ruling 1) |
| 2 | Console tabs | Pill `Tabs` → the shared tab row of links, `?tab=` kept; each tab's filters in a band under it (rulings 2–4) |
| 3 | Connection page | Header with name, meta and actions → title "Connection" and an object band (selector, facts, state; Edit, Deactivate, exits at its end) (rulings 5, 6) |
| 4 | MQTT tabs | Six pill tabs → five tabs in work order: Subscription · Quarantine · Message profile · Signals · Setup readiness (ruling 7) |
| 5 | Cards | `IntegrationCard` + ⓘ, bordered boxes → the report card (X20), one help button each, no nested frames (rulings 8, 9) |
| 6 | Badges | `Badge` variants → `StatusBadge` from one tone map; classification neutral (ruling 10) |
| 7 | Dates and ages | "2026-10-28 16:30" → "28 Oct 16:30"; ages through `DurationText` (ruling 11) |
| 8 | Phones | Sideways tables → stacked rows (ruling 12) |
| 9 | Words | "server", "payload", "worker" and code names → plain words; republish texts name the data engineering team (rulings 13, 14) |
| 10 | Role texts | Name roles that cannot open the pages → follow Ask 56.1 (ruling 15) |
| 11 | Counters | Plain boxes → the shared tile, the two open counts drill to the Quarantine tab (ruling 16) |
| 12 | Quarantined item | Title = problem → title "Quarantined item", band with the problem, cards What happened · Resolve · Technical detail; disabled reasons (rulings 17, 18) |
| 13 | Forms | 36 px controls in one grid → titled parts, 40 px, the shared guard; Cancel returns as left (rulings 19–21) |
| 14 | Feed health on the list | Not shown → a "Feed" column from a new list field (**Ask 56.2**, ruling 22) |

## What stays

- Every route, `?tab=` value (`connections`, `quarantine`, `mappings`; `subscription`, `signals`, `setup`, `profile`, `quarantine`; PI `stages`, `diagnostics`, `discovery`, `jobs`, `signals`), `?step=`, `?type=`, `?unitId=`, the quarantine keys `state` / `code` / `connection`, `kind`, `inactive`, the back target in the navigation state (`useBackTarget`).
- The route and page gates (`canReachIntegration`) and the server's role rules (Ask 56.1 (a)).
- Every list, column and value: names, source types, Active / Inactive, settings version, Stored / None (worded "Not stored"), the 22 problem labels, occurrences, first and last seen, states, mapping values, match kinds, targets, "Every connection", "Unknown connection", precedence, versions, signals and their fields; keyset pages of 20 with the shared pager.
- Every command and its confirmation and audit reason: New connection, Edit, Deactivate / Activate, Refresh, New mapping, job Start / Pause / Resume / Drain / Stop with `JobCommandDialog`, Audit trail, Test connection, Run diagnostics, sampling, binding, mapping save, Define signal, Preview, Backfill (PI), Validate sample, Save profile / Discard changes, Add or remove a feed, Bind source to a unit, Dry-run replay, Replay and resolve, Mark irrecoverable.
- Every subscription fact and the eight counters, the persist-failure box, the technical details, the "ahead of the server clock" case (reworded, ruling 13).
- The source type picker with Kafka and OPC UA shown disabled with their reasons; the write-only password rules.
- The MQTT wizard's four steps and its field-to-step error routing; the PI form; the profile's merge patch under If-Match.
- Setup readiness content and every link in it; the derived-stop preview.
- The quarantine suggestions (reworded where defect 9 or 10 applies), the bind dialog, the replay run status, the raw-message redaction rule.
- Sizes and density (D2-2): 36 px band controls, compact rows; 40 px form controls.
- Test ids read by tests and e2e: `integration-console`, `new-connection`, `tab-connections`, `tab-quarantine`, `tab-mappings`, `connections-list`, `connection-item`, `quarantine-inbox`, `quarantine-filters`, `q-connection`, `q-code`, `quarantine-refresh`, `exception-row`, `source-mappings`, `new-mapping`, `source-mapping`, `connection-detail`, `connection-endpoint`, `connection-active`, `connection-secret`, `connection-edit`, `connection-toggle`, every `tab-*` of the connection, `mqtt-status`, `mqtt-status-badge`, `mqtt-job-state`, `mqtt-counters`, `mqtt-actions`, `job-*`, `mqtt-test`, `run-diagnostics`, `connection-health`, `signals-panel`, `new-signal`, `signal-trend-link`, `signal-actions`, `profile-editor`, `profile-save-bar`, `profile-save`, `feeds-editor`, `feed-card`, `exception-detail`, `exception-actions`, `exception-bind`, `exception-dry-run`, `exception-replay`, `exception-irrecoverable`, `raw-payload`, `mapping-editor-page`, `mapping-save-rule`, `mapping-test`, `signal-editor`, `signal-save`, `connection-wizard`, `mqtt-wizard`, `mqtt-step-*`, `connection-save`.

## Asks for the owner (Recommended answers marked)

1. **Ask 56.1 (owner): Connectivity opens for SuperAdmin only (owner 18 Oct 2026), but the server lets integration administrators (mina) and manager approvers (reza) change connections, mappings, signals and the quarantine, and four texts on these pages say "needs an integration administrator or manager approver". Who should open Connectivity?** — Options: (a) SuperAdmin only, as today; the four texts and the page gate's refusal are reworded to say so ("Only a SuperAdmin changes connections here."), and the server keeps its API rights for automation; (b) also integration administrators (menu, route and page gate for `integration_admin`); (c) integration administrators and manager approvers, as the server's writer set. — **Recommended: (a).** — Why: the owner decided least privilege for the whole section on 18 Oct 2026 and kept the API rights on purpose ("e.g. for automation"); the connection settings decide what data reaches accounting, so who edits them is an access decision, and today's words contradict the gate. — Cost if wrong: with (a), an integration administrator keeps asking a SuperAdmin to bind a quarantined source; (b) or (c) is a gate change in three places plus the sidebar.
2. **Ask 56.2 (owner): The connection list does not say whether each feed is receiving; a disconnected or parked MQTT feed is seen only by opening its connection. Add a "Feed" column?** — Options: (a) yes: a "Feed" column with the subscription status badge (Connected, Disconnected, Parked: duplicate feed, Paused, Stopped, Failed, No subscription yet; PI connections "Not a subscription"), from a new additive field on the connection list that the server fills from each connection's subscribe job (**backend**, OpenAPI snapshot); (b) the same column now, from one jobs request per listed connection; (c) not now. — **Recommended: (a).** — Why: downtime-sme S8 (feed gaps visible where they matter); the list is where an administrator checks "is any feed down?", and stops that never arrive leave unknown time in availability; (b) adds up to 20 requests per page and repeats the polling (performance rule: no N+1). — Cost if wrong: one column and one additive field; until it ships, each connection's Subscription tab still answers.

## Rulings

1. **Ruling: every route's header is the eyebrow "Integration" (the sidebar section) and a title: "Connectivity", "Connection", "New connection", "Edit connection", "New signal", "New mapping rule", "Mapping rule", "Quarantined item". No breadcrumb, back link, description or action. The browser tab reads "<object> · <title>" on object pages.** — Owner header rule; page 34 ruling 1 (the band names the object). "Define signal" becomes "New signal" (the button keeps "New signal" too, ruling 6). — Cost if wrong: one heading each.
2. **Ruling: the console's three tabs become the shared tab row of links (`TAB_ROW_CLASSES`, `tabLinkClass`), in today's order Connections · Quarantine · Source mappings, `?tab=` unchanged, test ids kept. Each link carries only its own `tab`, so a filter of one tab never leaks into another (defect 8). The foot strip reads "Next: Quarantine →" and "Next: Source mappings →"; Source mappings has none.** — §13 rule 7; owner tab rule (distinct questions in work order: what is connected, what failed to come in, where sources land; binding from the quarantine creates a mapping). — Cost if wrong: the tab look and a parameter reset.
3. **Ruling: each console tab gets a band (`PageBand`) under the tab row, holding that tab's filters: Connections "Show inactive" (switch); Quarantine "All connections" · "All problems" · state ("Open" by default; "All states", "Resolved", "Cannot be recovered"); Source mappings "All match kinds" · "Show inactive". Below 640 px each band folds into its summary button ("Open · All problems").** — Owner band rule (filters before the figures, scope once); X2 phone fold. — Cost if wrong: the filters move back into the cards.
4. **Ruling: the band selects are unlabelled, named by their options, accessible names "Connection", "Problem", "State", "Match"; fixed widths (`w-56` problem, `w-44` the others). Today's "Any connection", "Any problem", "Any state" and "Any match" read "All connections", "All problems", "All states" and "All match kinds", as the other pages' bands.** — Owner rule (dropdowns named by short options); page 33 ruling ("All version states"). — Cost if wrong: four option words.
5. **Ruling: the connection page has an object band: the connection selector first (`ObjectSearchSelect` single, every connection, inactive ones marked "(inactive)"), then the facts in muted text (`BandFacts`: "MQTT 5 · mqtt://broker.marun:8883 · 2 feeds (PLA, downtime) · Settings version 1 · Credential stored (write-only)"), then the state badge. At its far end: "Edit" (outline), "Deactivate" / "Activate" (outline, Deactivate in the danger tone and set apart, same confirmation), "Production loss events ↗" (flat, a connection with a PLA feed) and "All connections ↗" (flat; the list as left). Below 640 px the band folds into "Marun OT feeds (UI e2e) · Active".** — Owner band rule (selector first, exits at the far end); page 34 ruling 2; the endpoint line and meta badges of the header are facts of the object. — Cost if wrong: the facts move back to the header.
6. **Ruling: the "New …" actions sit in the head of the card they add to, as its one primary: "New connection" (Connections card), "New mapping" (Source mappings card), "New signal" (Signals card, was "Define signal"). "Refresh" stays outline in the Quarantined items card head.** — X20; page 27 ruling 5 (an add action with its list, still on screen at 390). — Cost if wrong: buttons move.
7. **Ruling: the MQTT connection's tabs run in work order: Subscription (default) · Quarantine · Message profile · Signals · Setup readiness, with the foot strip "Next: …". The Production loss events tab leaves: its link is "Production loss events ↗" at the band end (ruling 5), and its note moves into the Message profile help. An old `?tab=production-loss-events` opens Subscription. The PI tabs keep their UX06 order (Stages · Diagnostics · Discovery and mapping · Jobs and replay · Signals).** — Owner tab rule (one question per tab, in work order: is it receiving, what was rejected, what is read, which measurements, is the unit ready to account); defect 16. — Cost if wrong: tab order back, and a sixth tab.
8. **Ruling: every card is the report card (X20, `Section framed`): `IntegrationCard` keeps its name and props but renders `Section framed` with `help` instead of `KpiInfo`. The subscription health, connection test, sample validation, readiness parts and each feed become framed cards or titled parts with no inner frames; the eight feeds are titled parts of one "Feeds" card.** — X20; D10; defect 14. — Cost if wrong: none.
9. **Ruling: one help button per card (D10); every ⓘ sentence moves in word for word, except the words of rulings 13–14. The help dialogs' eyebrow is the page name ("Connectivity", "Connection", "Quarantined item", "Mapping rule"). Content per card:**
   - "About connections": what a connection is; the columns, and Settings version as the count of saved changes; the credential rule (stored encrypted, never shown); that only a SuperAdmin changes them (Ask 56.1 (a)); with Ask 56.2 (a), the Feed states.
   - "About the quarantine": what lands here (unmapped PI events, rejected MQTT messages); each problem's usual fix, as a terms list of the 22 problems; open items count until resolved or marked irrecoverable; newest first, 20 per page.
   - "About source mappings": match kinds and their order (exact id → path → pattern → AF binding); precedence; validity; that a rule is changed in place and older records replay with the rule as it is now (hidden item).
   - "About the subscription": each status; job and lease; the six facts; "restart pending".
   - "About the counters": today's ⓘ, with "since the worker last started" as "since the data intake last restarted"; which counts open a list (ruling 16).
   - "About the connection test": today's ⓘ, "CONNACK-only" as "a connect-only test (the broker's CONNACK answer)".
   - "About signals", "About stored samples": today's texts, with the backfill note of ruling 14.
   - "About setup readiness", "About sample validation", "About the remaining setup": today's texts.
   - "About the message profile": feeds (purpose, topic wildcards, booking or duration unit, field mapping, example), where PLA messages end up (the old tab's note), the save rule.
   - "About this item" (quarantined item), "About resolving", "About the technical detail".
   - Help titles in sentence case; no "server", "payload", "worker" or code names. — D10; defects 3, 9. — Cost if wrong: long dialogs; nothing else moves.
10. **Ruling: every state is a `StatusBadge` from one map; classification is one neutral badge.**
    - Connection Active (info) / Inactive (unknown), per §13 rule 5.
    - Subscription and job health keep `INTEGRATION_TONES` (Connected success only from received data; plan §11).
    - Quarantine Open (warning), Resolved (success), Cannot be recovered (neutral).
    - Mapping rule Inactive (unknown).
    - Stage results Done (success) / Needs attention (warning) / Not done yet (neutral); diagnostic steps Passed (success) / Failed (danger) / Skipped, Not applicable (neutral) / Not run (unknown).
    - Source type, match kind, signal kind, feed purpose and the problem: neutral badges or plain text.
    - "Job: running" becomes a neutral badge "Job running".
    - §13 rules 5 and 6; R-1; defect 4. — Cost if wrong: one tone map.
11. **Ruling: dates read in the short plant form ("28 Oct 16:30", the year only outside the current plant year); ages read "3 min ago" through `DurationText`; the zone is named once, in the shell.** — Owner date rule; defect 5. — Cost if wrong: none.
12. **Ruling: below 640 px every table of more than three columns stacks (`StackedCell`) and keeps every fact.**
    - Connections: name and state badge · source and facts · credential.
    - Quarantine: problem (link) and state · connection · source object (mono, copy) · detail · "3 occurrences · last 28 Oct 16:30".
    - Source mappings: value (mono link) and Inactive · "Exact path → Unit · HDPE Extruder 1" · connection · "Precedence 0 · v3".
    - Signals: name (link) · kind, unit of measure, production unit · version · Preview.
    - Stored samples: time and value · quality · revision · in period.
    - No sideways page scroll at 390. — X16; defect 6. — Cost if wrong: none.
13. **Ruling: banned words leave the screens and helps:**
    - "Payload profile" → "Message profile"; "Raw payload (credential-like keys redacted)" → "Raw message (credential-like keys redacted)"; "Payload is not a JSON object" → "Message is not a JSON object"; "Payload too large" → "Message too large"; "Example payload for OT" → "Example message for OT".
    - "(since the worker started)" → "(since the data intake last restarted)"; "No live lease (waiting for a worker)" → "No live lease (waiting for the data intake)"; "The worker creates the subscribe job within 10 s of an active connection." → "The subscription starts within 10 s of activating the connection."
    - "ahead of the server clock" → "ahead of the Traverse Forge clock"; "Stored encrypted on the server" → "Stored encrypted; never shown again"; "each as the server reported it" → "each as the source answered".
    - Quarantine suggestions and wizard hints name fields by their labels ("Max message size", "Max future skew", "Max age") and problems by their list words ("Message too large", "Timestamp in the future", "Timestamp too old"); "Config v1" → "Settings version 1"; the version column reads "Version 3".
    - The words go into `word-changes.md` at the records step. — Shared word rule; defect 9. — Cost if wrong: wording only.
14. **Ruling (project rule): no text tells a Traverse Forge user to publish.**
    - MQTT backfill help: "MQTT has no source backfill. Correct the settings, then replay the retained raw messages from the quarantine, or ask the data engineering team to publish the data again."
    - `not_json`: "The data engineering team's gateway sent something other than a JSON object; ask them to fix it, then mark this item irrecoverable."
    - `stale_timestamp`: "… raise Max age on the profile if the data is wanted; the data engineering team then publishes it again."
    - `unsupported_version` and `identity_mismatch` say "ask the data engineering team to align the gateway".
    - "The topic OT publishes on" stays: it states the publisher.
    - The Message profile help says once that the feed belongs to the data engineering team and Traverse Forge only subscribes. — CLAUDE.md learned rule; defect 10. — Cost if wrong: wording only.
15. **Ruling (with Ask 56.1 (a)): the texts that name other roles say what is true.**
    - The editor refusals read "Only a SuperAdmin changes connections." and "Only a SuperAdmin defines signals."
    - The feeds note reads "Read only: only a SuperAdmin changes the feeds."
    - The raw-message line stays as the server decides it.
    - The read-only paths stay in code, because the server, not the page, is authoritative.
    - The refusals get the eyebrow "Integration" through the route's `gateEyebrow` and `IntegrationPageGate eyebrow`; the route gate's words "Your roles in this plant do not include Connectivity." stay. — Defects 11, 12; UI review 9.17. — Cost if wrong: see Ask 56.1.
16. **Ruling: the eight counters are the shared tile (`KpiTile`) in one card "Counters", values neutral, one row of eight at 1440 and four columns at 390. "Quarantined (open)" and "Parked (open)" drill to this connection's Quarantine tab (state Open, "List ↓" with an accessible name). The six counters since the last restart have no rows to open, and the card help says why.** — Owner drill rule (every count drills, or says why); downtime-sme D1 / D2; §13 rule 4. — Cost if wrong: two links.
17. **Ruling: the quarantined item is an object page.**
    - Band: a read-only field with the problem ("Source not mapped to a unit"), the facts ("Marun OT feeds (UI e2e) · Pelletizer1") and the state badge; at its far end "Quarantine ↗" (the list as left, `useBackTarget`).
    - Card "What happened": the suggestion as its first line, then the facts list (Connection · Source object in mono with copy · the recorded facts · Occurrences · First seen · Last seen).
    - Card "Resolve" (writers): "Bind source to a unit" (outline); the reason (40 px, required, hint "Kept in the audit trail"); "Dry-run replay" (outline); "Replay and resolve" (the primary); "Mark irrecoverable" (danger, set apart).
    - Card "Technical detail": collapsible and closed, with "Recorded detail" and "Raw message".
    - The red problem badge goes.
    - Rationale: page 34 ruling 2 (object band); each fact once; R-1. — Cost if wrong: the old header and sections come back.
18. **Ruling: the disabled controls say why (`DisabledReason`, `aria-describedby`, also on hover). The button comes first and its reason sits after it, wrapping under it on phones (UI review 35.2).**
    - "Replay and resolve": "Enter the reason and run a dry-run replay first."
    - "Mark irrecoverable": "Enter the reason first."
    - "Bind source to a unit": "No source path was recorded for this item."
    - "Add PLA feed" and "Add downtime feed": "At most 8 feeds per connection."
    - The wizard's first-step "Back" is hidden, not disabled. — Owner rule; defect 13. — Cost if wrong: one line each.
19. **Ruling: the editor pages use titled parts (`FormPart`) and 40 px controls (`NativeSelect size="form"`, the plant-format date fields):**
    - PI connection: Connection (Name, PI Web API URL) · Sign-in (User name, Password) · Source (AF database path) · Security (Skip TLS …).
    - MQTT wizard: the four steps stay; the step chips become the shared step look ("1. Profile" …, the current one in the selected surface); "Next" is outline and "Create connection" / "Save changes" is the one primary.
    - Signal: Signal (Name, Production unit, Source stream id, Source path) · Measurement (Kind, Unit of measure, Time base, Between samples, Longest gap bridged, Counter resets, Rollover value) · Plausibility (Lowest / Highest credible value, Expected sample interval) · Validity (Valid from).
    - Mapping rule: Source (Match, Source value, Connection, Applies to, Precedence) · Target (Maps to, Unit / Asset) · Validity (Valid from, Valid until, Active) · Description; "Test resolution" becomes its own collapsible framed card under the form.
    - Every field, hint and validation stays; invalid fields get the danger border (X24). — Shared form rules; defect 15. — Cost if wrong: layout only.
20. **Ruling: edit pages show a read-only band naming the object and exits.**
    - Edit connection: the connection name and its source type; "Connection ↗" at the end.
    - New signal: the connection; "Signals ↗".
    - Mapping rule: "Pelletizer1 → Unit · HDPE Extruder 1 · Version 2"; "Source mappings ↗".
    - New pages have no band, except New signal (its connection).
    - These read-only bands, and the quarantined item's band (ruling 17), do not fold below 640 px: they have no control to fold, so their facts wrap (UI review 35.7). — Page 35 ruling (read-only band in version modes); defect 1. — Cost if wrong: none.
21. **Ruling: the shared unsaved-changes guard covers the MQTT wizard, the signal editor, the mapping editor and the Message profile; leaving the tab or the page with unsaved changes asks first. Cancel returns to where the page was opened from: the list as left, the connection's tab.** — Shared form rule; defect 15. — Cost if wrong: one confirm dialog.
22. **Ruling (with Ask 56.2 (a)): the Connections table reads Name · Source · Feed · State · Settings version · Credential. Feed is the subscription status badge from the new field; "Credential" reads "Stored" or "Not stored".** — See Ask 56.2; absence words ("None" → "Not stored"). — Cost if wrong: see Ask 56.2.
23. **Ruling: the Quarantine tab of a connection drops the disabled Connection select; its band reads "All problems" · "Open". The console's Quarantine keeps all three.** — Each fact once (the band names the connection); nothing removed (the connection is fixed). — Cost if wrong: none.
24. **Ruling: the Signals column "Stored samples and quantity" becomes a screen-reader heading; the button reads "Preview"; the preview card is titled with the signal's name ("EXT1 throughput"). Its truncation caption reads "The first 50 of 312 samples (boundary neighbours marked)". The signal name links to the historian with the exit glyph.** — Each fact once; §13 rule 15 (say every truncation); owner exit-glyph rule. — Cost if wrong: words only.
25. **Ruling: the rule page keeps "Save as next version" and its help says what the server does: "The rule keeps one current form; earlier forms are in the audit log, and a replay of older records uses the rule as it is now." Append-only rule versions stay the open owner item of 19 Oct 2026.** — Nothing hidden; no capability added. — Cost if wrong: one help sentence.
26. **Ruling: no header item is added, so the shell's 390 truncation on the demo plant (UI review 33.5) is not made worse. The sidebar entry, its icon and the section name "Integration" stay.** — Brief item. — Cost if wrong: none.
27. **Ruling: shared pieces change only by opt-in, said once:**
    - `IntegrationCard` (local, ruling 8) and `ToneBadge` (local) change for every Integration page (57–59 too).
    - `NativeSelect` gains no new prop (`size="form"` already exists).
    - `useBackTarget` is reused; `KpiTile`, `PageBand`, `ObjectSearchSelect`, `BandFacts`, `BandReadOnlyField`, `StackedCell`, `StatusBadge`, `DisabledReason`, `FormPart`, `ExitGlyph`, `PageFootStrip`, `TAB_ROW_CLASSES` and `CardHelp` are reused unchanged.
    - Rationale: owner rule "change everywhere and say so". — Cost if wrong: none.
