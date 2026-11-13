# Build tasks — page 29 (Event Hub list, `/events`)

**Assumes the Recommended answer of every Ask** in `what-goes-what-stays.md`: Ask 1 (a) current stops asks for stops only; Ask 2 (a) "Not coded" is the one word, through the Event Hub's coding label; Ask 3 (a) a "Stops to code" tile on computed plants. With those answers, rulings 1–25 and the SME check (`sme-check.md`) are the build. If an Ask is answered otherwise: Ask 1 (b) replaces task E10's query line by a title "Open events" and kind words on the card (`current-stops-panel.tsx`), (c) drops it; Ask 2 (b) drops task E22 and keeps "Uncoded" in filters and chips, (c) also keeps "—" in the Reason cell; Ask 3 (b) shows the to-code tile on declared plants only (task E8 keeps its basis switch off).

Build page 29 before page 30 on one branch: page 30 reads the coding label (Ask 2) and `OngoingText` / `StopReasonCell` in the forms this page settles. The Downtime overview (page 13) shares the current-stops panel; its tests run with this page.

Rules:
- Test first.
- Files ≤ 400 lines (hard stop 500), components ≤ 150 lines, functions ≤ 40 lines, ≤ 4 parameters.
- Tokens only; no hex, no px font sizes.
- Nothing added or removed beyond the rulings and the answered Asks. No file is deleted (`states-header.tsx` keeps `STATES_ACCOUNTING_INFO`, which the stop-records help reads; its `StatesHeader` loses its caller and stays until the owner's go).
- No business number in the browser: Total downtime is the report's `data.total`; the to-code counts are the length of one listed page with "+" past it (as the declared tile today); nothing summed from rows.
- The requests, their query keys and every URL key stay as they are, except Ask 1's one added filter on the current-stops request.
- Run Vitest from `D:/` (uppercase), by folder (`event-hub`, then `downtime-analysis`).
- Tick each task when its tests pass.

## Depends on

- Shared pieces already built: `PageBand` (`summary`, `second`), `ObjectSearchSelect` (`widthClass`), `Section framed` + `help` + `titleAside`, `CardHelp`, `KpiTile` / `KpiTileRow` (`stacked`, `inPage` drill with `name`), `WarningNote`, `StackedCell`, `StatusBadge` + `toneIcon`, `ExitGlyph`, `unitHeading`, `QUANTITY_DIGITS`, `formatShortDateTime` / `listDateTime`; page 14's `StopReasonCell`, `OngoingText`, `stopListColumns`.
- Page 30 builds on this page's coding word (Ask 2) and `OngoingText`.

## Files to change

| # | File | Lines now → est. | Change |
|---|---|---:|---|
| E1 | `src/features/event-hub/event-hub-page.tsx` | 107 → ~90 | `PageHeader eyebrow="Daily operations" title="Event Hub"` (no actions); `EventHubBand` (E2) above `WindowFiguresCard` (E7), `CurrentStopsPanel`, `EventListCard` (E12, with `actions` = toolbar + New event / read-only chip); `HeaderActions` goes; `empty` from `isNarrowed` (E10, ruling 19) |
| E2 | `src/features/event-hub/components/event-hub-band.tsx` (new) | — → ~100 | `PageBand label="Event Hub scope" testId="event-filters" summary={eventBandSummary(…)} end={<ExportEventsButton/> + <RcaTriggerSettingsLink/>} second={{ label: 'Filters', summary, content: <EventFilterLine/> }}`; line 1: `ObjectSearchSelect` (`label="Units"`, `allLabel="All units"`, `manyLabel`, `testId="filter-units"`, `widthClass="w-48"`), `WindowSelect` (E4) (rulings 2, 4) |
| E3 | `src/features/event-hub/components/event-filters-bar.tsx` | 135 → ~120 | Becomes `EventFilterLine`: line 2 (`MultiCheckSelect` kinds `allLabel="All kinds"` `w-40`, reasons `allLabel="All reasons"` `w-48`, `OpenSelect`, `DebouncedSearchInput` `w-56`, More filters, To code, Reset filters) and the More-filters row as a full-width line (`basis-full`), every secondary control named by its options (ruling 3). The `role="search"` group label "Event filters" becomes the band's second-line group "Filters" |
| E4 | `src/features/event-hub/components/window-select.tsx` | 100 → ~100 | No visible `Label`; the select keeps `id="event-window"`, `data-testid`, `aria-label="Window"`, `className` with `w-44`; the hint becomes `aria-describedby` (sr-only text) and `title`; `KpiInfo` goes; shift options "12 Nov · Shift A · 06:00" through `formatShortDate` + time (rulings 4, 20) |
| E5 | `src/features/event-hub/components/open-select.tsx` | 35 → ~30 | No visible label; `aria-label="Ongoing or ended"`, `w-44` (ruling 3) |
| E6 | `src/features/event-hub/components/multi-check-select.tsx` | 85 → ~95 | Opt-in `allLabel`, `manyLabel(count)` and `widthClass`: the trigger reads the options' words ("All kinds", "Downtime, Slowdown", "3 kinds") without the "Label:" prefix; `aria-label` keeps `"<label>: <summary>"`. Without the opt-ins nothing changes (Reports filters) |
| E7 | `src/features/event-hub/components/quick-stats.tsx` → `window-figures-card.tsx` (renamed by content; same exports re-pointed) | 60 → ~95 | `Section framed title="Window figures" titleAside={<FigureStatus/>}` (warning "Provisional" / success "Approved", glyphs) `help={windowFiguresHelp(…)}` `attributes={{'data-testid':'quick-stats'}}`; `KpiTileRow` of `KpiTile stacked` "Total downtime" (`testId="quick-stats-downtime"`, drill `{ to: stopsSearch, label: 'Stops', inPage: true, name: 'List the stops of this window' }`) and the to-code tile (E8); one `WarningNote` with `PARTIAL_PERIODS` / `NO_PERIOD_IN_WINDOW` worded as ruling 7; the value "—" at zero coverage (rulings 5–8). `NO_PERIOD_IN_WINDOW`, `PARTIAL_PERIODS` stay exported |
| E8 | `src/features/event-hub/components/declared-to-code-stat.tsx` | 26 → ~45 | `ToCodeTile({ filters, declared })`: title "Production loss days to code" (declared) or "Stops to code" (Ask 3), value from `toCodeFilters(filters, declared)` + `limit: 100` (unchanged query shape), "…" / "—" / "n+" as today, drill `{ label: 'List', inPage: true, name: …, to: toCodeSearch }`; `testId="quick-stats-production-loss"` kept for the declared tile, `quick-stats-stops-to-code` for the other (ruling 8, Ask 3) |
| E9 | `src/features/event-hub/model/event-hub-help.ts` (new) | — → ~170 | `windowFiguresHelp({ runs, provisional, declared })`, `currentStopsHelp()`, `eventListHelp({ declared, dayGrain })` → `CardHelpContent`, parts as `sample.html`; eyebrow "Event Hub"; `STATES_ACCOUNTING_INFO` and the window hint sentences word for word (ruling 11) |
| E10 | `src/features/event-hub/model/event-filters.ts` | 215 → ~240 | `currentStopsQuery` adds `physicalTypes: ['downtime']` (Ask 1); `windowStopsFilters(state)` (kind Downtime, units and window kept, every other narrowing cleared, as `toCodeFilters`); `isNarrowed(state)` (true when any filter other than units, window and the default State differs from the default) |
| E11 | `src/features/event-hub/model/event-band-summary.ts` (new) | — → ~60 | `eventBandSummary(filters, names)` → "All units · Last 30 days" plus each narrowing in its options' words ("Downtime", "2 reasons", "Ongoing only", "Not coded", `"seal"`, "3 more filters") |
| E12 | `src/features/event-hub/components/current-stops-panel.tsx` | 110 → ~115 | `Section framed title="Current stops" help={currentStopsHelp()}` (no count); default `emptyLine = 'Current stops: none open.'` (one quiet line, unframed, as today); card: unit, `OngoingText` (`data-testid="current-stop-elapsed"` kept), "Since …", reason or `StatusBadge` warning "Not coded", Open / Close stop / Code unchanged (ruling 9). Shared: the Downtime overview keeps passing its own `emptyLine` |
| E13 | `src/features/event-hub/components/event-list-card.tsx` | 40 → ~45 | `Section framed title="Events" actions={actions} help={help}` with `attributes={{ 'data-testid': 'event-list-card' }}`; the report look comes from the frame (ruling 10) |
| E14 | `src/features/event-hub/components/selection-toolbar.tsx` | 32 → ~55 | "n selected" (`data-testid="selection-count"`) only when n ≥ 1; a muted reason line beside the disabled buttons: "Tick events to merge or code them." / "Merge: tick two or more events of the same unit." / "A production loss day cannot be merged." (`data-testid="selection-reason"`); tooltip kept (ruling 12) |
| E15 | `src/features/event-hub/components/event-columns.tsx` | 187 → ~150 | `eventColumns`: heading "Kind"; Reason through `StopReasonCell`; Duration "Production day" on a production-loss row (ruling 17); one declared column (E16); States `EventStateCell variant="hub"`; narrow below 640 px → E17. `eventRowLabel`, `startCell`, `unitCell`, `originCell` unchanged in behaviour |
| E16 | `src/features/event-hub/components/declared-columns.tsx` | 27 → ~40 | `declaredLossColumn()`: `{ id: 'declared', ...unitHeading('Declared loss', 't'), align: 'right' }`, cell = shortfall (`QUANTITY_DIGITS`) and a muted line "Planned 240.00 · Actual 215.00"; null parts left out (ruling 16). `data-testid` `event-declared-shortfall`, `-planned`, `-actual` kept on their spans |
| E17 | `src/features/event-hub/components/event-stacked-column.tsx` (new) | — → ~70 | One stacked column for the hub list (ruling 18), on `StackedCell`, reusing page 14's line builders (`stopListColumns` stacked form gets the kind and declared lines through options; no copy) |
| E18 | `src/features/event-hub/components/event-state-cell.tsx` | 35 → ~45 | `variant?: 'full' \| 'stops' \| 'hub'` (default today's behaviour): `hub` omits coding and the physical chip unless superseded or retracted; `stopList` prop kept as an alias of `stops` (page 14 unchanged) (ruling 14) |
| E19 | `src/features/event-hub/components/stop-list-cells.tsx` | 83 → ~90 | `StopReasonCell`: a coded or reviewed event without a reason code reads "No reason" (muted) (ruling 14) |
| E20 | `src/features/event-hub/components/events-read-only-hint.tsx` | 22 → ~25 | A neutral `StatusBadge` "Read only" with the view glyph and today's sentence as `title` and accessible description; `data-testid` kept; viewers keep `ReadOnlyHint` (ruling 10) |
| E21 | `src/features/event-hub/components/rca-trigger-settings-link.tsx` | 18 → ~18 | A flat link "RCA trigger settings" + `ExitGlyph` (no settings icon, no button), same gate and test id (ruling 2) |
| E22 | `src/features/ux-kit/labels/event-labels.ts` | 181 → 181 | `CODING_STATE_LABELS.uncoded` → "Not coded" (Ask 2; read only by Event Hub screens: list filter, state chips, Values facts, bulk preview) |
| E23 | `src/features/event-hub/components/event-table.tsx` | 122 → ~125 | Hub list: narrow below 640 px for the hub too (E17); `NO_EVENTS` split into "No events in this window." / "No event matches the filters in this window." by `isNarrowed` (ruling 19) |
| E24 | `src/features/event-hub/hooks/use-event-hub-state.ts` | 112 → 112 | Comment: the default window is the remembered preset, else the last 30 days (doc-code G1) |

Every touched component stays under 150 lines; `event-filters.ts` stays under 250.

## Tests to write first

T1 — `src/features/event-hub/page29-event-hub.test.tsx` (new; `EventHubPage` at `/events`, set up like `event-hub-flows.test.tsx`; fixtures: HDPE-TRAIN-like declared unit with two production-loss rows (30 Oct shortfall 25, planned 240, actual 215; 29 Oct 32 / 240 / 208), five stops (one uncoded, one with asset "Main drive and gearbox"), a downtime report `{ total: 664_000 s, isProvisional: true, coverage.ratio: 0.8 }`; a computed unit with two open stops (one uncoded) and a slowdown, quality loss and production output)
- `header`: eyebrow "Daily operations" above h1 "Event Hub"; no link "New event", no button "Export CSV" inside the `header` element.
- `band`: a group "Event Hub scope" precedes the heading "Window figures"; line 1 holds the combobox "Units" ("All units"), the window select named "Window" with no `label` element, "Custom range…", and at its end "Export CSV" and (as `manager_approver`) a link "RCA trigger settings" holding `[data-exit-glyph]`; line 2 (group "Filters") holds "All kinds", "All reasons", "Ongoing and ended", the search "Search description or source id", "More filters", "To code", "Reset filters"; no `label` elements "Window" or "Ongoing or ended".
- `window hint`: as one unit on a day-grain plant the window select's accessible description contains "windows shorter than a day are not offered"; no toggletip button named "Window".
- `phone band`: with `matchMedia('(min-width: 640px)')` false the band is one button reading "All units · Last 30 days"; after To code on the declared plant it reads "All units · Last 30 days · Production loss · Not coded".
- `window figures`: heading "Window figures" with a `StatusBadge` "Provisional" (`data-tone="warning"`, svg) beside it; tile "Total downtime" reads "7 d 16 h"; one note "Total downtime is incomplete: only calculated periods are counted."; one button "About this card: Window figures"; no text "Downtime" as a tile title alone, no "Incomplete data" box.
- `figure drills`: the link named "List the stops of this window" has `kinds=downtime`, the band's units and window, and no `reasons`, `coding` or `q`; on the declared plant "Production loss days to code" reads "6" and its link named "List the production loss days to code" carries the To code query; on the computed plant a tile "Stops to code" (Ask 3) with "List the stops to code".
- `current stops`: the request sent for the panel carries `physicalTypes=downtime`, `isOpen=true`, `physicalStates=open` (Ask 1); with two open stops a heading "Current stops" (no "(2)"), each card holds "Ongoing" with an svg and "Since", the uncoded one a `StatusBadge` "Not coded" (warning); as `production_accountant` no "Close stop" or "Code"; with none open one line "Current stops: none open." and no heading.
- `events head`: heading "Events"; as an event writer the head holds Merge and Bulk code (disabled), the line "Tick events to merge or code them.", "Code all matching…", the link "New event", then "About this card: Events" last; no "0 selected"; ticking one row shows "1 selected"; ticking a production-loss day and a stop shows "A production loss day cannot be merged.". As `production_accountant` and `quality_approver`: no checkboxes, a badge "Read only" whose title names the roles that record stops, no "New event".
- `columns`: headers Start · Duration · Unit · asset · Kind · Reason · Declared loss (t) · States · Source (no "Type", "Planned", "Actual", "Lost"); the 30 Oct row's Duration reads "Production day", its declared cell "25.00" and "Planned 240.00 · Actual 215.00"; a stop row's declared cell is empty; no chip "Ended" or "Coded" in any States cell; the uncoded stop's Reason is a `StatusBadge` "Not coded" (warning) and a button "Code stop on …" for writers, none for sara; the production output row reads "No reason" and "Reviewed".
- `phone rows`: narrow → a checkbox column and one stacked column; the 30 Oct row's stack holds "30 Oct 00:00", "Production day", the kind line, "Declared loss 25.00 t · planned 240.00 · actual 215.00" and "View accounting".
- `empty texts`: no rows and default filters → "No events in this window."; no rows with `?q=seal` → "No event matches the filters in this window."; To code with no rows → "Nothing to code" texts unchanged; a failed list → the error with "Retry" and no empty text.
- `roles`: operator and production engineer → "New event", selection, Code; `manager_approver` → also "RCA trigger settings"; reliability engineer → no "RCA trigger settings".

T2 — `src/features/event-hub/model/event-band-summary.test.ts` (new): default words; each narrowing; "3 more filters"; search in quotes; To code words per basis.

T3 — `src/features/event-hub/model/event-hub-model.test.ts` (extend): `currentStopsQuery` has `physicalTypes: ['downtime']`; `windowStopsFilters` keeps units, window and sort, sets kind Downtime, clears the rest; `isNarrowed` false for defaults (State default included), true for any other filter.

T4 — `src/features/event-hub/model/event-hub-help.test.ts` (new): part headings in order for the three helps; `STATES_ACCOUNTING_INFO` verbatim; the window hint sentences; no "server", "payload", "slice".

T5 — `src/features/event-hub/components/multi-check-select.test.tsx` (new): with `allLabel` the trigger reads "All kinds", with one ticked "Downtime", with three "3 kinds", accessible name "Kind: …"; without the opt-ins "Units: All" as today.

## Existing tests to update

| Test | Change |
|---|---|
| `src/features/event-hub/event-hub-cleanup.test.tsx` | "Current stops (0)" → "Current stops: none open."; the "Incomplete data" box → the warning note sentence; quick-stats label "Downtime" → "Total downtime" |
| `src/features/event-hub/components/declared-to-code-stat.test.tsx` | Title "Production loss days to code"; drill link; the computed-plant tile |
| `src/features/event-hub/event-hub-capabilities.test.tsx` | "Events: read-only for your role" → badge "Read only" with the same sentence as title |
| `src/features/event-hub/components/rca-trigger-settings-link.test.tsx` | A link with the exit glyph, same gate |
| `src/features/event-hub/components/event-columns.test.tsx` | "Type" → "Kind"; three declared columns → "Declared loss (t)"; production-loss Duration; Reason badge; States without coding / physical chips |
| `src/features/event-hub/declared-event-hub.test.tsx` | Declared column and Duration words; to-code tile title |
| `src/features/event-hub/event-hub-flows.test.tsx`, `event-hub-u2b.test.tsx`, `event-hub-u2c.test.tsx`, `event-hub-u3.test.tsx`, `event-hub-round3.test.tsx`, `event-hub-ux-remediation.test.tsx` | Filter queries by visible label ("Window", "Ongoing or ended", "Units: All", "Type: All") → accessible names; "0 selected" → absent until a tick; header buttons → band end / card head |
| `src/features/event-hub/model/event-hub-model.test.ts`, `components/source-effective-table.test.tsx` | "Uncoded" → "Not coded" (Ask 2) |
| `src/features/downtime-analysis/page13-overview.test.tsx` | Current stops: framed card heading "Current stops" without a count, `OngoingText`, the request's `physicalTypes=downtime`; the overview's own `emptyLine` unchanged |
| `src/features/downtime-analysis/page14-stops.test.tsx` | `EventStateCell` stop-list form unchanged; run |
| `e2e/downtime-mqtt-journey.spec.ts` | `getByText('Current stops (0)')` → "Current stops: none open." |
| `e2e/event-hub-v2-ux04.spec.ts`, `e2e/personas/engineer-events-analytics.spec.ts` | `filter-units` is now the band's search field: pick the unit as an option (`getByRole('option', { name })`), not a checkbox; `event-window` keeps `selectOption` |
| `e2e/personas/operator-event-hub.spec.ts`, `e2e/personas/support/event-hub-ui.ts`, `e2e/production.spec.ts` | Run; "New event" is a link in the Events card head (same name) |
| e2e in general | Not run on the shared plant without the owner's go (CLAUDE.md) |

## Shared pieces reused (no copies)

`PageBand`, `ObjectSearchSelect`, `Section framed` + `help` + `titleAside`, `CardHelp`, `KpiTile` / `KpiTileRow`, `WarningNote`, `DataTable`, `StackedCell`, `StatusBadge`, `toneIcon`, `StatusIcon`, `ExitGlyph`, `unitHeading`, `DurationText`, `DebouncedSearchInput`, `EventRcaChip`, page 14's `StopReasonCell`, `OngoingText`, `CodeButton`, `stopListColumns` line builders, `listDateTime`, `formatShortDate`, `useMediaQuery`.

Shared changes, said once (owner rule "change everywhere and say so"):
- `CurrentStopsPanel` and `currentStopsQuery`: the Downtime overview (page 13) gets the framed card, `OngoingText`, the "Not coded" badge and Ask 1's query.
- `EventStateCell`: a `hub` variant; page 14's stop lists unchanged.
- `MultiCheckSelect`: opt-in words and width; Reports filters unchanged.
- `CODING_STATE_LABELS` (Ask 2): the event page (page 30), the form's bulk preview (page 31).

## Out of scope — needs the backend, another page or the owner (flagged, not built)

- **`StatesHeader`** (`states-header.tsx`) loses its caller; deleting the component needs the owner's go (the file stays for `STATES_ACCOUNTING_INFO`).
- **Records outside this folder** at the records step: `plans/DECISIONS.md` — correct the 13 Nov entry "Current stops lists open events that are not stops" (the demo's two open events are kind Downtime, family "ProductionLoss"; the panel listed stops) and record Asks 1–3; `word-changes.md`, `changes-tracker.md`, the `page-order.md` tick; the downtime-sme skill's G5 and G7 rows once answered.
- **An exact "stops to code" figure from the server** (a count endpoint instead of one listed page): not needed for the tile's "100+" form; a backend item if the owner wants the full number.
- **Live captures and plant e2e**: on the :8071 preview; the demo plant shows the open stops, HDPE-TRAIN the declared rows. No seeding is needed for this page.

## Close

- [ ] Lint, typecheck, build. Unit tests by folder: `event-hub`, `downtime-analysis` (page 13 and 14 suites), `pla-analytics/reports` (Reports filters, `MultiCheckSelect` default).
- [ ] Screenshots on the :8071 preview: HDPE-TRAIN as admin at 1440 / 1000 / 390, day and night; reza, sara, leila, farid, neda, omid at 1440; the three helps; To code; the demo plant at 1440 and 390 with its two current stops; the Downtime overview after the panel change. No sideways scroll at 390.
- [ ] Records:

  | Where | Was | Now |
  |---|---|---|
  | Header | "Event Hub" + Export CSV, RCA trigger settings, New event | eyebrow "Daily operations", title "Event Hub" |
  | Filters | labels "Window", "Ongoing or ended"; "Units: All", "Type: All", "Reason: All" | band: "All units", "Last 30 days", "All kinds", "All reasons", "Ongoing and ended" |
  | Figure | "Downtime" + muted "Provisional" | "Window figures": "Total downtime" + badge "Provisional" |
  | Declared count | "Production loss to code" | "Production loss days to code"; "Stops to code" on computed plants |
  | Current stops | "Current stops (0)" / "Current stops (2)" | "Current stops: none open." / "Current stops" |
  | Selection | "0 selected" | nothing until a tick; "Tick events to merge or code them." |
  | Column | "Type"; "Planned", "Actual", "Lost" | "Kind"; "Declared loss (t)" |
  | Production-loss Duration | "2026-10-30" | "Production day" |
  | Uncoded | "—", "Uncoded", "Not coded" | "Not coded" |
  | Empty | "No event matches the filters in this window." always | "No events in this window." without filters |
  | Read-only | "Events: read-only for your role" | "Read only" (reason on hover) |
- [ ] A `changes-tracker.md` entry; the `page-order.md` tick for page 29; a local commit on `feat/forge-redesign`.
