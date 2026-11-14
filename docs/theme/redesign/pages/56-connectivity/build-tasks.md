# Build tasks — page 56 (Connectivity, `/connectivity` and its sub-pages)

**This list assumes the Recommended answer to every Ask** in `what-goes-what-stays.md`:
- Ask 56.1 (a): SuperAdmin only, with the texts corrected.
- Ask 56.2 (a): a Feed column from a new list field (**backend**).

With those answers, rulings 1–27 and the SME check (`sme-check.md`) are the build.
- If Ask 56.1 is (b) or (c), add a gate task: `canReachIntegration` gains `integration_admin` (and `manager_approver`) in `capabilities.ts`, the sidebar and the route gates. Ruling 15's words then name those roles.
- If Ask 56.2 is (b), drop B1 and read the jobs per row in C3. If it is (c), drop B1, C3's Feed column and T1 `feed column`.

Rules:
- Test first.
- Files ≤ 400 lines (hard stop 500); components ≤ 150 lines; functions ≤ 40 lines with ≤ 4 parameters.
- Tokens only: no hex, no px font sizes.
- Nothing is added or removed beyond the rulings and the answered Asks.
- No business number in the browser; no write on render.
- Requests, query keys, URL keys, DTO payloads, idempotency keys and `If-Match` stay as they are. The only exception is B1, which is additive.
- Run Vitest from `D:/` (uppercase), by folder.
- No file is deleted. `production-loss-events-tab.tsx` loses its tab but keeps `productionLossEventsHref`; `filter-field.tsx` and `filter-toggle.tsx` lose callers inside this folder. They go on the clean-up list, which needs the owner's go.

## Depends on

- Shared pieces already built:
  - `PageBand` (`summary`), `ObjectSearchSelect`, `BandFacts`, `BandReadOnlyField` (`ux-kit/band`);
  - `Section framed` + `help`, `CardHelp` / `CardHelpContent`;
  - `TAB_ROW_CLASSES` / `tabLinkClass`, `PageFootStrip`, `KpiTile`, `StackedCell`, `StatusBadge` + `toneIcon`, `DurationText`, `ExitGlyph`, `DisabledReason`, `FormPart`;
  - `NativeSelect size="form"`, `PlantDateTimeField`, `useUnsavedChangesGuard` / `hasUnsavedChanges`, `useMediaQuery`;
  - the route `gateEyebrow` and `PageGate eyebrow` (UI review 9.17).
- Pages 57–59 reuse this page's `IntegrationCard` change (C1) and the eyebrow "Integration". Whichever builds first lands C1; the others rebase on it.

## Backend (B, before C3)

| # | File | Change |
|---|---|---|
| B1 | `server/pro-act-backend/src/v2/connections/connections-v2.view.ts` (+ service list query) | Additive, read only: `feed: { status, label } \| null` on each list item. The server derives it from the connection's subscribe job state and its last heartbeat health, with the same rules as `subscriptionStatus` in the console's `mqtt-health.ts`, moved to a shared domain helper and tested there. PI connections get `null`. One joined query per page, never one query per row. OpenAPI: `npm run openapi:v2:update` → `openapi/v2.json`; `src/api/v2/schema.d.ts` regenerated. Jest: a service spec (connected, disconnected, parked, paused, stopped, no job, PI) and a controller e2e on the list shape |

## Files to change (frontend)

| # | File | Lines now → est. | Change |
|---|---|---:|---|
| C1 | `components/integration-card.tsx` | 40 → ~45 | Renders `Section framed` with `help?: CardHelpContent` (replaces `info`), `actions` in the head; the report-look context stays (rulings 8, 9) |
| C2 | `pages/console-page.tsx` | 67 → ~60 | `PageHeader eyebrow="Integration" title="Connectivity"` without actions; `ConsoleTabRow` (new) instead of `Tabs`; renders the tab's band and card; `PageFootStrip` next tab (rulings 1, 2) |
| C3 | `connections/connections-list.tsx` | 68 → ~90 | Band with the switch; card head "New connection" (primary, writers) + help; columns Name · Source · Feed (B1, `StatusBadge` via `INTEGRATION_TONES`) · State (`StatusBadge` Active info / Inactive unknown) · Settings version · Credential ("Stored" / "Not stored"); stacked columns below 640 px (rulings 3, 6, 10, 12, 22) |
| C4 | `connections/connection-columns.tsx` (new) | — → ~80 | Wide and stacked columns of C3 (keeps C3 under 150 lines) |
| C5 | `console/console-tab-row.tsx` (new) | — → ~45 | Three links in the shared tab look, `tab-connections` etc. kept, each `to` carrying only `tab` (ruling 2) |
| C6 | `quarantine/quarantine-inbox.tsx` | 110 → ~95 | Band (C7) above the card; card "Quarantined items" with Refresh + help; columns via C8; empty text unchanged (rulings 3, 9, 12) |
| C7 | `quarantine/quarantine-filters.tsx` | 51 → ~60 | `PageBand label="Quarantine scope" summary=…`: unlabelled `NativeSelect`s named by their options ("All connections", "All problems", "Open"/"All states"/"Resolved"/"Cannot be recovered"), `q-connection` / `q-code` kept; the connection select is left out when pinned (rulings 3, 4, 23) |
| C8 | `quarantine/quarantine-columns.tsx` (new) | — → ~90 | Columns moved out of C6; Last seen short plant form; State `StatusBadge` (Open warning / Resolved success / Cannot be recovered neutral); stacked rows (rulings 10–12) |
| C9 | `mapping/source-mappings-tab.tsx` | 104 → ~80 | Band ("All match kinds", "Show inactive"); card head "New mapping" (primary) + help; columns to C10 (rulings 3, 4, 6) |
| C10 | `mapping/mapping-columns.tsx` (new) | — → ~70 | Source value (mono link) · Match · Maps to ("Unit · HDPE Extruder 1") · Connection · Precedence · Version ("Version 3" + Inactive `StatusBadge` unknown); stacked rows |
| C11 | `pages/connection-page.tsx` | 35 → ~55 | Eyebrow + "Connection"; `ConnectionBand` (C12) also while loading or failed; detail below |
| C12 | `connections/connection-header.tsx` → `connection-band.tsx` (renamed by content) | 75 → ~110 | `PageBand label="Connection" summary="<name> · <state>"`: `ObjectSearchSelect` single over `useConnections(true)` (→ `connectionPath(id, tab)`), `BandFacts` (endpoint summary · "Settings version n" · credential words), state `StatusBadge`; end: Edit (outline), Deactivate / Activate (same `ConfirmDialog`, danger tone, set apart), "Production loss events ↗" (PLA feeds, `productionLossEventsHref`), "All connections ↗" (`useBackTarget(consolePath())`). Test ids kept (rulings 5, 7) |
| C13 | `connections/connection-tab-row.tsx` (new) | — → ~50 | The shared tab row for MQTT (Subscription · Quarantine · Message profile · Signals · Setup readiness) and PI tabs (writer-only tabs as today), `tab-*` ids kept, foot strip next (ruling 7) |
| C14 | `connections/connection-detail.tsx` | 88 → ~75 | Uses C13 instead of `Tabs` for PI; MQTT goes through the panel |
| C15 | `mqtt/mqtt-connection-panel.tsx` | 75 → ~70 | Tab order of ruling 7 via C13; Production loss events tab removed (unknown `tab` falls back to Subscription) |
| C16 | `mqtt/subscription-status.tsx` | 83 → ~90 | Card "Subscription health" (`Section framed`): status badge beside the title, commands in the head (via C18), help; facts list; words of ruling 13 ("since the data intake last restarted", "ahead of the Traverse Forge clock") |
| C17 | `mqtt/subscription-counters.tsx` | 35 → ~55 | Card "Counters" with eight `KpiTile`s; drills for `quarantined_open` / `parked` to `connectionPath(id, 'quarantine')` with accessible names; help text (ruling 16) |
| C18 | `mqtt/subscription-actions.tsx` | 41 → ~45 | Commands as the card's head actions: outline, Stop in the danger tone and set apart; Audit trail stays ghost |
| C19 | `mqtt/model/mqtt-health.ts` | 105 → ~105 | Words only: "No live lease (waiting for the data intake)", "The subscription starts within 10 s of activating the connection." (ruling 13) |
| C20 | `mqtt/mqtt-test-panel.tsx` | 63 → ~60 | Card "Connection test"; help with "a connect-only test (the broker's CONNACK answer)" |
| C21 | `mqtt/mqtt-setup-panel.tsx` | 87 → ~100 (split if over 150 in its component) | Unit field as the tab's band; framed cards "Validate a sample message", "Signals of this unit", "Approved output source" ("Source priority ↗"), "Stored state coverage" ("Unit state ↗"), "Remaining setup" (links with `ExitGlyph`); one help each |
| C22 | `mqtt/feeds/feeds-profile-editor.tsx`, `feeds-editor.tsx`, `feed-card.tsx` | 21 / 55 / 72 → ~25 / ~60 / ~75 | One card "Feeds" with each feed as a titled part (`FormPart`), no inner frame; disabled reason on the add buttons; "Example message for OT"; non-writer note words (rulings 8, 13, 15, 18) |
| C23 | `mqtt/profile-editor.tsx`, `profile-save-bar.tsx` | 54 / 36 → ~58 / ~40 | Card "Message profile" with help; the unsaved-changes guard (`useUnsavedChangesGuard(editor.patch !== null)`) (ruling 21) |
| C24 | `signals/signals-panel.tsx`, `signal-actions.tsx` | 87 / 94 → ~85 / ~95 | Card head "New signal" (primary); the action column becomes a screen-reader heading and "Preview"; the preview card titled with the signal name; the truncation caption; MQTT backfill help words (rulings 6, 14, 24) |
| C25 | `connections/stage-tracker.tsx`, `diagnostics-panel.tsx` | 39 / 78 → ~45 / ~80 | Stage and step results as `StatusBadge`s (ruling 10); help instead of ⓘ |
| C26 | `pages/exception-page.tsx`, `quarantine/exception-detail.tsx`, `exception-actions.tsx` | 36 / 104 / 73 → ~45 / ~110 / ~85 | Eyebrow + "Quarantined item"; band (read-only problem, facts, state; "Quarantine ↗"); cards What happened · Resolve · Technical detail (collapsible); red badge removed; disabled reasons; "Raw message" (rulings 17, 18) |
| C27 | `model/exception-flow.ts` | 117 → ~117 | Suggestion words of rulings 13 and 14 (field labels, data engineering team) |
| C28 | `pages/connection-editor-page.tsx`, `connections/connection-wizard.tsx`, `pi-connection-fields.tsx`, `source-type-picker.tsx` | 41 / 95 / 56 / 39 → ~50 / ~95 / ~65 / ~40 | Eyebrow + title; read-only band on edit; `FormPart`s; 40 px; source availability as neutral badges; refusal words (rulings 15, 19, 20) |
| C29 | `mqtt/mqtt-wizard-body.tsx`, `mqtt/steps/advanced-step.tsx` | 76 / 87 → ~80 / ~87 | Shared step look; Back hidden on step 1; Next outline; the guard; hint words (rulings 13, 18, 21) |
| C30 | `pages/signal-editor-page.tsx`, `signals/signal-form-fields.tsx` | 57 / 105 → ~65 / ~110 | "New signal", band with the connection and "Signals ↗", `FormPart`s, 40 px, the guard, refusal words |
| C31 | `pages/source-mapping-editor-page.tsx`, `mapping/mapping-form-fields.tsx`, `mapping-test.tsx` | 84 / 91 / 40 → ~95 / ~95 / ~45 | Eyebrow + title, read-only band on edit, `FormPart`s, 40 px, the guard, Cancel to the back target, "Test resolution" card, help sentence of ruling 25 |
| C32 | `integration-page-gate.tsx`; `src/app/routes/integration.tsx` | 25 / 53 → ~28 / ~55 | `eyebrow="Integration"` on `PageGate`; `gateEyebrow: 'Integration'` on every route of the section (ruling 15) |
| C33 | `src/api/v2/types/integrations.ts` | +4 | `ConnectionView.feed` (B1), optional |
| C34 | `pages/console-page.tsx`, `connections/connection-band.tsx`, `pages/exception-page.tsx`, `pages/source-mapping-editor-page.tsx` | — | `PageHeader eyebrow="Integration"` on every route (ruling 1); the browser tab reads "<connection> · Connection" on the connection page (`documentTitle`) |

Every touched component stays under 150 lines, and every file under 400.

## Tests to write first

T1 — `src/features/integration-console/page56-console.test.tsx` (new; set up like `connectivity-cleanup.test.tsx`: `actAs('SuperAdmin')`, stubbed fetch; fixtures: the two HDPE-TRAIN connections, one inactive PI connection, two quarantine items `unknown_unit` `Pelletizer1` and `unknown_code` `SCREEN-CHANGE`, one mapping rule `exact_path` `Pelletizer1` → Extruder1)
- `header`: the eyebrow "Integration" above the h1 "Connectivity"; no button "New connection" in the header; document title "Integration · Connectivity".
- `tab row`: a nav with three links named Connections, Quarantine, Source mappings; the current one has `aria-current="page"`; the Source mappings link's `href` has `tab=mappings` and no `inactive`; with `?inactive=yes` on Connections, the Quarantine link does not carry it.
- `bands`: Connections has a group with the switch "Show inactive". Quarantine has a group holding comboboxes named Connection, Problem and State, reading "All connections", "All problems" and "Open", with no visible labels.
- `new in card head`: "New connection" sits inside the Connections card head; exactly one `/^About this card: /` button per card.
- `feed column`: the header row holds Name · Source · Feed · State · Settings version · Credential; the feed connection's Feed cell is a status badge "Connected" (success); the PI row reads "Not a subscription"; State "Active" is info and "Inactive" unknown; the credential cell reads "Not stored" when `hasSecret` is false.
- `quarantine row`: Last seen "28 Oct 16:30" (Asia/Tehran fixture), no "2026-10-28"; State "Open" is a warning badge with its glyph.
- `phone`: with `(min-width: 640px)` false, each table has one column and the quarantine row reads the problem, the connection, `Pelletizer1`, the detail and "3 occurrences · last 28 Oct 16:30".
- `foot strip`: Connections shows "Next: Quarantine →", Quarantine shows "Next: Source mappings →", Source mappings shows none.

T2 — `src/features/integration-console/page56-connection.test.tsx` (new; fixtures `MQTT_CONNECTION` with a feeds profile and a PLA feed, a subscribe job with health counters)
- `band`: a group "Connection" holds a combobox reading the connection's name, the facts "MQTT 5 · mqtt://… · 2 feeds (PLA, downtime) · Settings version 1 · Credential stored (write-only)", the state badge, and, at its end, "Edit", "Deactivate", "Production loss events ↗" (href `/events?kinds=production_loss&units=…`, `[data-exit-glyph]`) and "All connections ↗". The h1 reads "Connection".
- `tabs`: links Subscription · Quarantine · Message profile · Signals · Setup readiness in that order; no "Production loss events" tab; `?tab=production-loss-events` shows Subscription.
- `subscription card`: one framed card "Subscription health" with the status badge beside the title and Pause / Drain / Stop in its head; the facts read "(since the data intake last restarted)"; no text "worker".
- `counters`: eight tiles; "Quarantined (open)" and "Parked (open)" carry links to `?tab=quarantine` named "List the open quarantined items" and "List the parked items"; the other six carry no link.
- `words`: no "payload", "server" or "worker" anywhere on the Subscription, Message profile and Signals tabs; the MQTT backfill help contains "ask the data engineering team to publish the data again".
- `profile guard`: an edited feed, then a click on the Signals tab, opens the unsaved-changes dialog.

T3 — `src/features/integration-console/page56-exception.test.tsx` (new)
- `header and band`: the eyebrow "Integration" and the h1 "Quarantined item"; a read-only field "Source not mapped to a unit"; the facts "Marun OT feeds (UI e2e) · Pelletizer1"; the state "Open" (warning); "Quarantine ↗" pointing to the back target from the navigation state; no destructive badge.
- `disabled reasons`: with no reason typed, "Replay and resolve" is described by "Enter the reason and run a dry-run replay first.", and "Mark irrecoverable" by "Enter the reason first.".
- `technical detail`: the card is collapsed by default and reads "Raw message (credential-like keys redacted)".

T4 — `src/features/integration-console/model/exception-flow.test.ts` (new)
- No suggestion contains `max[A-Z]`, `_timestamp`, `too_large` or "re-publish" as an instruction to the reader. `not_json`, `stale_timestamp`, `unsupported_version` and `identity_mismatch` name "the data engineering team".

T5 — `src/features/integration-console/page56-forms.test.tsx` (new)
- `mapping form`: parts Source · Target · Validity · Description in order; every select is 40 px (`size="form"` class `h-10`); an edited field, then Cancel, opens the guard; Cancel without edits returns to `/connectivity?tab=mappings&kind=exact_path` (the back target).
- `signal editor`: h1 "New signal"; the band names the connection and holds "Signals ↗"; parts Signal · Measurement · Plausibility · Validity; the guard.
- `refusal words`: a non-writer that passes the gate sees "Only a SuperAdmin changes connections." (mocked capability).

T6 — `src/app/routes/route-gates.test.tsx` (extend)
- An operator at `/connectivity` gets the gate with the eyebrow "Integration", one heading "Connectivity", no breadcrumb.

T7 — backend (B1): `connections-v2.service.spec.ts` (feed status per case) and `test/v2/connections-feed.e2e-spec.ts` (list shape, one query per page).

## Existing tests and e2e specs to update

| Test | Change |
|---|---|
| `connectivity-cleanup.test.tsx` | "header: … New connection stays" → New connection in the Connections card head; "Connections is a report card with ⓘ" → `About this card: Connections`; quarantine "labelled above h-9 selects" → unlabelled band selects; mappings "a visible Match label" → combobox named Match; diagnostics / counters / connection test "behind ⓘ" → behind the card help; dialog tests unchanged |
| `integration-console-flows.test.tsx` | Tab clicks become link clicks (`getByRole('link', { name: 'Quarantine' })`); the "ahead of the server clock" assertion → "ahead of the Traverse Forge clock" |
| `mqtt/subscription-layout.test.tsx` | "since the worker started" → "since the data intake last restarted"; counters render as tiles, all eight kept |
| `mqtt/feeds-flows.test.tsx` | "Production loss events tab links …" → the band-end link; "no tab without a PLA feed" → no link without a PLA feed; "Example payload for OT" → "Example message for OT" |
| `mqtt/profile-layout.test.tsx` | The save bar stays; the card wrapper and the guard are added; assertions on "Payload profile settings" → "Message profile settings" |
| `mqtt/mqtt-flows.test.tsx`, `mqtt/mqtt-setup.test.tsx` | Step chips and "Validate MQTT sample" title → "Validate a sample message"; hints without code names |
| `integration-console-qa-fixes.test.ts` | M7 words checked against the new labels |
| `src/features/auth/page-names.test.ts`, `navigation-items.test.ts` | Unchanged; run them |
| `e2e/integration-console-ux06.spec.ts`, `e2e/mqtt-console.spec.ts`, `e2e/personas/integration-01-access.spec.ts`, `integration-02-pi-ux06.spec.ts`, `integration-05-quarantine.spec.ts`, `hdpe-mqtt-workspace.spec.ts`, `manager-5-users-mqtt.spec.ts`, `e2e/downtime-mqtt-journey.spec.ts`, `e2e/a11y.spec.ts` | Tab role → link; "Payload profile" → "Message profile"; the Production loss events tab → band link. Run only with the owner's go on the shared plant (CLAUDE.md) |

## Shared pieces reused (no copies)

`PageBand`, `ObjectSearchSelect`, `BandFacts`, `BandReadOnlyField`, `Section framed` + `help`, `CardHelp`, `TAB_ROW_CLASSES` / `tabLinkClass`, `PageFootStrip`, `KpiTile`, `StackedCell`, `StatusBadge` / `toneIcon` / `INTEGRATION_TONES`, `DurationText`, `ExitGlyph`, `DisabledReason`, `FormPart`, `NativeSelect size="form"`, `PlantDateTimeField`, `useUnsavedChangesGuard`, `useBackTarget`, `ConfirmDialog`, `JobCommandDialog`, `ConsoleRefusal`, `DataTable`.

Shared changes, said once:
- `IntegrationCard` (local to the Integration section): every Integration page, 57–59 included.
- `ToneBadge` (local): unchanged API.
- `NativeSelect`, `PageBand` and `ObjectSearchSelect`: no new props.

## Out of scope — needs the backend, another page or the owner (flagged, not built)

- **B1** is the only backend change, inside Ask 56.2 (a).
- **Append-only mapping rule versions and event identity per source** (DECISIONS 2026-10-19 open items #1, #2): not changed.
- **Who may open the section** beyond SuperAdmin: Ask 56.1 (b) / (c), not assumed.
- **Equipment Setup Guide (page 43)** steps that link here keep their targets (`/connectivity`, `/connectivity/source-authority`).
- **Master-data "Data source mappings" note** ("Open integration console"): page 48 or 50 decides its words.
- **Clean-up after the section** (owner's go): `production-loss-events-tab.tsx` (its component), `filter-field.tsx` and `filter-toggle.tsx` lose callers inside this folder.
- **Records** at the records step: `word-changes.md` (ruling 13 table), `changes-tracker.md`, the `page-order-rest.md` tick.
- **Live captures and plant e2e** run on the :8071 preview with existing data. There is no seeding and no full-plant e2e without the owner's go. A SuperAdmin shot of the demo plant needs a demo SuperAdmin login the owner names.

## Close

- [ ] Lint, typecheck, build. Unit tests by folder: `integration-console` (in two runs: root + `mqtt`), `app/routes`, `ux-kit/band`, `ux-kit/data-table`. Backend Jest for B1 and its e2e on the throwaway test database.
- [ ] Screenshots on the :8071 preview, HDPE-TRAIN as admin:
  - the console's three tabs at 1440 / 1000 / 390, day and night;
  - the feed connection's five tabs at 1440 and 390;
  - one quarantined item;
  - the mapping rule;
  - the new-signal page;
  - the help dialogs;
  - reza, sara, leila, farid, neda and omid at 1440 (the refusal with the eyebrow).
- [ ] No sideways scroll at 390. Night uses tokens only.
- [ ] Records:

  | Where | Was | Now |
  |---|---|---|
  | Header | "Connectivity" + "New connection" | eyebrow "Integration", title "Connectivity"; "New connection" in the card head |
  | Connection header | name + endpoint line + badges + actions | title "Connection"; band with selector, facts, state; Edit, Deactivate, exits at its end |
  | Tab | "Payload profile" | "Message profile" |
  | Tab | "Production loss events" | "Production loss events ↗" at the band end |
  | Facts | "(since the worker started)" | "(since the data intake last restarted)" |
  | Age | "ahead of the server clock" | "ahead of the Traverse Forge clock" |
  | Signal page | "Define signal" | "New signal" |
  | Disclosure | "Raw payload (credential-like keys redacted)" | "Raw message (credential-like keys redacted)" |
  | Help | "… or publish source data again." | "… or ask the data engineering team to publish the data again." |
  | Credential | "None" | "Not stored" |
  | Quarantine filters | "Any connection" / "Any problem" / "Any state" | "All connections" / "All problems" / "All states" |

- [ ] A `changes-tracker.md` entry; a local commit on `feat/forge-redesign`.
