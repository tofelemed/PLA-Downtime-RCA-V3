# Build tasks — page 14 (Stops & timeline, `/downtime/stops`)

Approved under D12: rulings 1–27 in `what-goes-what-stays.md`, SME check in `sme-check.md`.

Rules:
- Test first.
- Files ≤ 400 lines (hard stop 500), components ≤ 150 lines, functions ≤ 40 lines, ≤ 4 parameters.
- Tokens only; no hex, no px font sizes, no new icon set (`@/lib/icons` only).
- Nothing added or removed beyond the rulings. No file is deleted or renamed (the timeline keeps `state-timeline.tsx` and its test ids).
- No business number in the browser: bar positions, axis ticks and the "drawn from" time are layout read off loaded rows; durations are the server's seconds formatted by `DurationText` / `formatDuration`.
- Every request and query key stays as it is (`drillEventQuery` without coding states for the list; `useProductionEvents` with `limit: 500` for the timeline); the URL keeps `presentation`, `units`, `class`, the window keys and every carried filter.
- Run Vitest from `D:/` (uppercase), by folder.
- Tick each task when its tests pass.

## Depends on

- **Page 13 build** (`pages/13-downtime-overview/build-tasks.md`): `DowntimeHeader({ title })`, the band (`PageBand` "Downtime scope", `ObjectSearchSelect` units, unlabelled selects), `PlaFootStrip` with `scope: { from, to }` and `testId="downtime-foot-strip"` in `downtime-page.tsx`, `StatusBadge` look of `FigureStatus`. Page 14 starts after page 13 is committed; it edits `downtime-page.tsx` on top of page 13's version.
- **Page 3 build**: `ux-kit/card-help` (`CardHelp`, `CardHelpContent`), `WarningNote` (`ux-kit/report-look/warning-note.tsx`). Reused.
- **Page 3 / 4 builds**: `ViewRow` (`pla-analytics/components/view-row.tsx`), `nextViewMode` / `viewHref` (`pla-analytics/model/view-modes.ts`), `PlaFootStrip views`. Reused, no change.
- `toneIcon` (`ux-kit/status-tone.ts`, exists, unused so far), `formatShortDateTime` (`lib/dates/short-date.ts`), `useOperationalDayStart` (`ux-kit/use-operational-day-start.ts`), `productionDatesOf` (`pla-analytics/model/window-range.ts`), `plantLocalToUtc` / `addCalendarDays` (`lib/dates`).

## Files to change

### Downtime analysis

| File | Lines now → est. | Change |
|---|---:|---|
| `src/features/downtime-analysis/model/page-modes.ts` | 43 → ~52 | `stops` leaves `DOWNTIME_MODES` (Causes and Trends keep their selects until pages 15–16) for a new `DOWNTIME_VIEWS: Partial<Record<DowntimeView, { param: string; label: string; options: readonly ViewMode[] }>>` = `{ stops: { param: 'presentation', label: 'Stops & timeline views', options: [{ value: 'list', label: 'Stop records' }, { value: 'timeline', label: 'Stop timeline' }] } }` (rulings 1, 2) |
| `src/features/downtime-analysis/downtime-page.tsx` | ~95 (after page 13) → ~105 | Under `AnalysisPageNav`: `{views && <ViewRow param={views.param} options={views.options} label={views.label} />}` with `views = DOWNTIME_VIEWS[view]`; `ModeSelect` renders nothing for `stops` (no entry left); `PlaFootStrip … views={views}` (ruling 1). `showSchedule` rule unchanged (ruling 22). Keep `DowntimeScreen` ≤ 40 lines through page 13's `useDowntimeScreen` hook |
| `src/features/downtime-analysis/pages/stops-page.tsx` | 23 → ~40 | Resolves the view with `resolveView(DOWNTIME_VIEWS.stops.options, params.get('presentation'))`; renders `CarriedFiltersNote filters view` (ruling 6), then `StopRecordsCard filters onCode` or the lazy `StateTimeline`. Passes `onCode` only when `useCapabilities().canWriteEvents` (ruling 12). Test id `downtime-view-stops` kept |
| `src/features/downtime-analysis/components/stop-records-card.tsx` (new) | — → ~45 | `EventListCard title="Stop records" titleHidden caption="Stop records" stopList help={stopRecordsHelp({ declared })} query={stopRecordsQuery(filters)} onCode empty={NO_STOPS} testId="downtime-stop-list"` (rulings 4, 5, 8–12, 15); `declared` from `useDeclaredScope(filters.unitIds)` (ruling 24). `NO_STOPS = { title: 'No stops recorded', text: 'No stop of these units overlaps this window.' }` |
| `src/features/downtime-analysis/model/stop-records-help.ts` (new) | — → ~110 | `stopRecordsHelp({ declared }) → CardHelpContent`, eyebrow "Downtime analysis", title "About Stop records", sections in order: What it shows · How the list fits the figures · Columns · What the list follows · Where the rows lead · Micro-stops · When rows are missing · Declared plant (only when `declared`). The accounting sentence of `STATES_INFO` reused word for word inside "Columns › States" (export it from `states-header.tsx` as `STATES_ACCOUNTING_INFO`, which `STATES_INFO` then embeds). Texts as in `sample.html` (`&help=records`); no figure |
| `src/features/downtime-analysis/model/stop-timeline-help.ts` (new) | — → ~80 | `stopTimelineHelp() → CardHelpContent`, title "About Stop timeline", sections: What it shows · How to read it · Classes · What it follows · Where the bars lead · When stops are missing (`sample.html`, `&help=timeline`); class meanings from `SCHEDULE_CLASS_LABELS` + the overview's class notes (`kpi-display.ts`), never retyped |
| `src/features/downtime-analysis/model/carried-filters.ts` (new) | — → ~45 | `notAppliedKinds(filters, view: 'list' \| 'timeline'): Kind[]` — `products` (productIds), `shifts`, `crews`, `micro` (includeMicroStops), and on the timeline `class` (scheduleClass ≠ all); `notAppliedText(kinds, view)`: "Not applied to this list: the product and shift choices carried from another page. It lists every stop of the units, window and schedule class." / "Not applied to the timeline: the schedule class carried from another page. It draws every stop of the units and window, in every class."; "the product, shift and crew choices and “Include micro-stops”" for all four; null for none (ruling 6) |
| `src/features/downtime-analysis/components/carried-filters-note.tsx` (new) | — → ~25 | `WarningNote` with `lead` = the text's first clause ("Not applied to this list:" / "Not applied to the timeline:") and the rest as children; test id `carried-filters-note`; renders nothing when no kind is carried |
| `src/features/downtime-analysis/components/state-timeline.tsx` | 125 → ~100 | Card: `h2` "Stop timeline" `sr-only`, `CardHelp cardTitle="Stop timeline" content={stopTimelineHelp()}` at the top right (no `KpiInfo`, no `TIMELINE_INFO`) (rulings 2, 4, 5); legend as today; `TimelineIncompleteNote` while `query.hasNextPage` (ruling 17); lanes; `TimelineAxis` under them (ruling 18); empty detail "No stops recorded in this window." (ruling 15). Rows from `timelineRows(events, filters, env.unitName)` (ruling 19). `TimelineLane` moves out. Test ids `state-timeline`, `timeline-lane`, `timeline-segment` kept |
| `src/features/downtime-analysis/components/timeline-lane.tsx` (new) | — → ~55 | `TimelineLane` moved as is, plus: unit name `title` (ruling 19); bar `title` and `aria-label` = `segmentText(event, fmt)` (ruling 20); the dashed boundary line at `boundaryLeft` when given (ruling 17); faint grid lines at the tick positions (ruling 18) |
| `src/features/downtime-analysis/components/timeline-axis.tsx` (new) | — → ~40 | One row under the lanes, offset by the 8 rem name column: tick marks and labels at `axisTicks(...)` lefts; labels at odd indexes `max-sm:hidden` (4 under 640 px); `aria-hidden` (the bars carry their dates); test id `timeline-axis` |
| `src/features/downtime-analysis/components/timeline-incomplete-note.tsx` (new) | — → ~35 | `WarningNote lead="Timeline is incomplete:"` "the {n} newest stops are drawn; stops that started before {short date-time} are not drawn yet." + `Button size="sm" variant="outline"` "Load more stops" (disabled with a loading glyph while fetching, as today); `n` = loaded rows count, time = `oldestStart(events)`; test id `timeline-incomplete` |
| `src/features/downtime-analysis/model/timeline.ts` | 52 → ~85 | `timelineRows(events, window, nameOf)`: rows sorted by `nameOf(unitId)` (locale compare), then id; a segment with `left + width > 100` gets `left = 100 − width` (ruling 19). New `segmentText(event, fmt: { unitName, dateTime, duration, reasonName })` → "<unit> · 29 Oct 09:30 · 12 min · Unplanned · <reason>", "Ongoing 1 h 20 min" for open stops (server `elapsedSeconds`), "Not coded" without a reason (ruling 20). New `oldestStart(events)` and `boundaryLeft(oldest, window)` (ruling 17) |
| `src/features/downtime-analysis/model/timeline-axis.ts` (new) | — → ~65 | `axisTicks(window, { timeZone, dayStart, pref }) → { left: number; label: string }[]`: windows > 2 days: production-day starts inside the window (`productionDatesOf` + `plantLocalToUtc(date T dayStart)`), step = first of 1, 2, 3, 5, 7, 14 days giving ≤ 8 ticks, label `formatShortDate` without the year ("12 Oct"; Persian months follow `pref`); windows ≤ 2 days: every 3 h on the plant clock, label "06:00", the first tick of each production day "12 Nov 06:00". Lefts in [0, 100] |
| `src/features/analysis-navigation/analysis-pages.ts` | 47 → 47 | `stops.description`: "Stop records and the stop timeline" (ruling 2) |

### Event Hub (shared table; opt-in except where marked shared)

| File | Lines now → est. | Change |
|---|---:|---|
| `src/features/event-hub/components/event-list-card.tsx` | 40 → ~58 | Opt-in props `help?: CardHelpContent` (`CardHelp` at the header end, after `actions`), `titleHidden?: boolean` (`sr-only` heading; the header row keeps the help button right-aligned), `caption?: string` (default "Production events"), `stopList?: boolean` (passed to `EventTable`). The Event Hub list passes none: unchanged |
| `src/features/event-hub/components/event-table.tsx` | 90 → ~105 | `stopList?: boolean` → context; `declared = !stopList && (declaredScope \|\| rows.some(isProductionLoss))` (ruling 8); `oneUnit = query.unitIds?.length === 1`, `oneClass = query.scheduleClasses?.length === 1` → context (rulings 9, 10). **Shared:** `dateTime` for the Start cell and row labels = `listDateTime(query, opts)` (ruling 7) |
| `src/features/event-hub/model/list-date.ts` (new) | — → ~25 | `listDateTime(range: { from?: string; to?: string }, opts: DateDisplayOptions, nowIso: string) → (iso) => string`: `formatShortDateTime(iso, opts, withYear)` with `withYear` when `from` and `to` are not both in the plant year of `nowIso`; no range → year when not this year |
| `src/features/event-hub/components/event-columns.tsx` | 188 → ~205 | `EventColumnContext` gains `stopList?`, `oneUnit?`, `oneClass?`. `eventColumns`: with `stopList` the Type column is replaced by `scheduleClassColumn` (left out when `oneClass`), the unit column's header is "Asset" with `AssetCell` when `oneUnit`, Reason uses `StopReasonCell`, Duration uses `OngoingText` for open stops, the States header is plain. On stop lists `eventRowLabel` reads "stop on <unit>, starting 29 Oct 09:30", so the row link is "Open stop on …" and the Code button "Code stop on …" (ruling 15). Event Hub columns unchanged |
| `src/features/event-hub/components/stop-list-cells.tsx` (new) | — → ~80 | `StopReasonCell` (coded: reason name, `+ StatusBadge tone="success" icon={toneIcon('success')}` "Reviewed" when `states.coding === 'reviewed'`; uncoded: `StatusBadge tone="warning" icon={toneIcon('warning')}` "Not coded" with `data-testid="event-reason"`, then the inline Code button when `onCode`) (rulings 11, 12); `OngoingText` ("Ongoing " + `DurationText elapsedSeconds`, info tone, `StatusIcon.live`) (ruling 13); `ScheduleClassCell`; `AssetCell` (asset or "—") |
| `src/features/event-hub/components/event-state-cell.tsx` | 32 → ~38 | `stopList?` prop: `StateBadges omit={['rca', 'physical', 'coding']}` on stop lists (ruling 11). **Shared:** "Repeat incident" gets `icon={toneIcon('info')}` (ruling 14) |
| `src/features/event-hub/components/states-header.tsx` | 14 → ~18 | `plain?: boolean` → "States" without `KpiInfo` (the card's help holds it); export the accounting sentence as `STATES_ACCOUNTING_INFO` for the help, `STATES_INFO` unchanged in wording (ruling 5) |
| `src/features/event-hub/components/accounting-state-chip.tsx` | 25 → 26 | **Shared:** `icon={toneIcon(tone)}` (ruling 14) |
| `src/features/event-hub/components/view-accounting-button.tsx` | 42 → 42 | **Shared:** the row link `ViewAccountingLink` reads "View accounting ↗" (the event page's button is page 30's) (ruling 14) |

Largest touched file after the build: `event-columns.tsx` ~205 lines; every file stays under 400.

## Tests to write first

G1 — `src/features/downtime-analysis/page14-stops.test.tsx` (new; `DowntimeAnalysisPage` at `/downtime/stops`, set up like `downtime-cleanup.test.tsx`; auth through `@/test/acting-user`; the list fixture = the ten baseline rows of `sample.html` plus one ongoing uncoded stop on EXT-Line2; window 11 Oct 12:53 – 10 Nov 12:53 plant time)
- `views row instead of Show`: nav "Stops & timeline views" with links "Stop records" (`aria-current="page"`) and "Stop timeline"; no combobox or label "Show"; the timeline link's href keeps `units` and the window and adds `presentation=timeline`.
- `band for this page`: group "Downtime scope" holds combobox "Units", select "Schedule class", "Window", "From", "To" in that order; no "Revision", "Include micro-stops", "Products", `downtime-export`; on `presentation=timeline` no "Schedule class".
- `card heading for screen readers, one help button`: heading level 2 "Stop records" has `sr-only`; button "About this card: Stop records"; no button "About States"; no other `/^About /` button in the card.
- `stop-list columns`: column headers Start, Duration, Unit · asset, Schedule class, Reason, States, Source in order; no "Type", "Planned", "Actual", "Lost" with the declared-mode mock on; no cell with the text "Downtime".
- `short start dates`: first row's Start reads "29 Oct 09:30"; its link is named "Open stop on HDPE Extruder 1, starting 29 Oct 09:30".
- `coding in the Reason cell`: the 19:18 row's `event-reason` reads "Not coded", has `data-tone="warning"` and an svg; the row contains no "Uncoded", "Coded", "Ended" or "Ongoing" chip (`[data-state-dimension]` absent); `actAs('operator')` → button "Code stop on HDPE Extruder 1, starting 28 Oct 19:18" (name from `eventRowLabel` on stop lists) opens the dialog "Code stop"; `actAs('production_accountant')` → no Code button.
- `ongoing row`: `event-duration` reads "Ongoing 1 h 20 min" with `text-info` and an svg; no `[data-state-value="open"]` in the row.
- `one class chosen`: `class=unplanned` → no "Schedule class" column header; request carries `scheduleClasses=unplanned` (unchanged).
- `one unit chosen`: `units=u1` → header "Asset" instead of "Unit · asset"; first row "Main drive and gearbox"; a row without an asset reads "—".
- `stop words when empty`: empty list → "No stops recorded" and "No stop of these units overlaps this window."; no "No events".
- `carried filters said once`: `products=p1&shifts=Day` → one `carried-filters-note` reading "Not applied to this list: the product and shift choices carried from another page. It lists every stop of the units, window and schedule class."; the request still has no `productIds` (as `analysis-page-flows`); none without carried filters; `presentation=timeline&class=planned` → "Not applied to the timeline: the schedule class carried from another page. …".
- `foot strip`: `downtime-foot-strip` reads "11 Oct – 10 Nov 2026" and links "Next: Stop timeline →" (href with `presentation=timeline`); on the timeline "Next: Causes & Pareto →" keeping `units` and the window.
- `badges carry a glyph`: the "Accounting: approved" chip and "Repeat incident" contain an svg; the row link reads "View accounting ↗".

G2 — `src/features/downtime-analysis/components/state-timeline.test.tsx` (new; `StateTimeline` with a mocked `useProductionEvents`)
- `heading for screen readers, one help button`: heading "Stop timeline" `sr-only`; button "About this card: Stop timeline"; no "About Stop timeline" ⓘ button.
- `rows in name order`: units `{ id: 'b', name: 'EXT-Line2' }`, `{ id: 'a', name: 'HDPE Extruder 1' }` → lanes EXT-Line2 then HDPE Extruder 1; each lane label has `title` = the full name.
- `bar names`: a coded ended stop → `aria-label` "HDPE Extruder 1 · 29 Oct 09:30 · 12 min · Unplanned · ELEC-TRIP · Electrical trip"; an open uncoded stop → contains "Ongoing 1 h 20 min" and "Not coded".
- `incomplete while more exist`: `hasNextPage` true, 500 rows, oldest start 26 Oct 21:14 → `timeline-incomplete` reads "Timeline is incomplete: the 500 newest stops are drawn; stops that started before 26 Oct 21:14 are not drawn yet." and holds the button "Load more stops"; a boundary line with that `title`; `hasNextPage` false → neither.
- `axis under the rows`: `timeline-axis` present with labels "12 Oct", "17 Oct", "22 Oct", "27 Oct", "1 Nov", "6 Nov" for the 30-day window (day start 06:00, Asia/Tehran).
- `empty`: no events → "No stops recorded in this window."; no lane, no axis.

G3 — `src/features/downtime-analysis/model/timeline-axis.test.ts` (new)
- `30 days: every 5 days at the production-day start`: 11 Oct 12:53 – 10 Nov 12:53 (Asia/Tehran, 06:00) → 6 ticks, first left ≈ 2.38, labels as G2.
- `7 days: every day`; `90 days: every 14 days, ≤ 8 ticks`.
- `24 h: every 3 hours`, the first tick of a production day carries its date ("10 Nov 06:00").
- `lefts stay in [0, 100]`; `Persian calendar and digits follow pref`; `calendar day start 00:00 when the site has none`.

G4 — `src/features/downtime-analysis/model/carried-filters.test.ts` (new)
- `list ignores products, shifts, crews, micro`: each alone and all four → the kinds and the text; the schedule class is not a kind on the list.
- `timeline also ignores the class`; `nothing carried → null`.

G5 — `src/features/downtime-analysis/model/stops-help.test.ts` (new; both helps)
- `records parts in order` (with and without `declared`): h3 order as the ruling; "Declared plant" only when declared.
- `records basis`: contains "overlaps the window", "periods starting in it", "carry-in", "not the part inside the window", "never adds them", "partial impact", "Equivalent downtime", "units, window and schedule class", "products, shifts, crews", "quarantine"; `STATES_ACCOUNTING_INFO` verbatim.
- `micro-stops: source, no value`: "per unit and asset class", "process trips"; no "60 s".
- `timeline parts in order`; contains "stops, not unit states", "Unit state", "500", "not drawn yet", "Hatched", "Outlined", "no stop was recorded"; no "zoom".

G6 — `src/features/event-hub/components/stop-list-cells.test.tsx` (new)
- `Not coded`: warning tone, glyph, word; Code button only with `onCode`, named by `eventRowLabel`.
- `Reviewed`: success badge beside the reason; `coded`: the reason alone.
- `OngoingText`: "Ongoing 1 h 20 min" (seconds from the server), info tone, glyph.
- `AssetCell`: name, or "—".

G7 — `src/features/event-hub/model/list-date.test.ts` (new)
- `this year`: "29 Oct 09:30"; `window across a year end`: "30 Dec 2025 22:00"; `window in an earlier year`: year shown; Persian digits follow `opts.digits`.

G8 — `src/features/downtime-analysis/downtime-model.test.ts` (extend "Trend and timeline layout")
- `rows by unit name, then id`; `an edge bar stays inside` (start 1 min before `to` → `left + width === 100`); `segmentText` cases; `oldestStart`.

## Existing tests to update

| Test | Change |
|---|---|
| `src/features/downtime-analysis/downtime-cleanup.test.tsx` (lines 162–179) | Stop records: heading still "Stop records" (now `sr-only`); `getByLabelText('Show')` → the views row link "Stop records" with `aria-current`. Timeline: "About Stop timeline" → "About this card: Stop timeline"; "Schedule class" still absent |
| `src/features/analysis-navigation/analysis-page-flows.test.tsx` (lines 97–108) | Unchanged assertions; add: `carried-filters-note` names products and shifts |
| `src/features/downtime-analysis/downtime-model.test.ts` (line 145) | `timelineRows` takes the name resolver |
| `src/features/event-hub/*` and `components/*.test.tsx` | Unchanged (stop-list cells are opt-in; column tests inject `dateTime`); run them for the shared date, chip glyph and "View accounting ↗" changes; update any text match on "View accounting" that expects the exact string |
| `e2e/downtime-mqtt-journey.spec.ts` (lines 25, 132, 255) | Event Hub link "Open Downtime on HDPE Extruder 1, starting 28 Oct 19:05"; Stops page link "Open stop on HDPE Extruder 1, starting 28 Oct 19:05". Runs on the shared plant: only with the owner's go (CLAUDE.md) |
| `e2e/downtime-analysis-an01.spec.ts` (line 142) | Already stale since the five-page split (it looks for the timeline on `/downtime`): open `/downtime/stops?presentation=timeline` with the same params; `state-timeline` and `timeline-segment` keep working. Runs against its own fixture world |
| `e2e/personas/operator-analytics-tasks.spec.ts` (line 60) | Same staleness (timeline on `/downtime`); point it at the timeline view. Persona run needs the owner's go |
| `src/features/downtime-analysis/downtime-hygiene.test.ts` | Unchanged; run it (no Recharts outside `components/charts`, no client aggregation) |
| `src/features/pla-analytics/page3-*.test.tsx`, `page4-*.test.tsx` | Unchanged; run them (`ViewRow`, `PlaFootStrip views` reused) |

## Shared pieces reused (no copies)

- `ViewRow`, `resolveView`, `nextViewMode`, `viewHref`, `PlaFootStrip` (views); `PageBand`, `ObjectSearchSelect` (page 13's band).
- `CardHelp` / `CardHelpContent`, `WarningNote`, `StatusBadge`, `toneIcon`, `StatusIcon`.
- `EventListCard`, `EventTable`, `eventColumns`, `eventRowLabel`, `EventStateCell`, `StateBadges` (`omit`), `EventRcaChip`, `AccountingStateChip`, `ViewAccountingLink`, `UnitLabel`, `DurationText`.
- `drillEventQuery`, `useProductionEvents`, `flattenPages`, `VirtualList`, `DataState`, `dataStateOf`, `CLASS_COLOURS`, `SCHEDULE_CLASS_LABELS`.
- `formatShortDate`, `formatShortDateTime`, `useCalendarPreference`, `usePlantFormat`, `useOperationalDayStart`, `productionDatesOf`, `plantLocalToUtc`, `addCalendarDays`, `useDeclaredScope`, `useCapabilities`.

Shared changes, said once (owner rule "change everywhere and say so"):
- Event Hub list and Causes drill list: Start dates "29 Oct 09:30" and row link names; "View accounting ↗"; glyphs on the accounting chip and "Repeat incident".
- Event page summary: glyph on the accounting chip.
- Sidebar: the Stops & timeline description.
- Opt-in only (no change until adopted): the stop-list columns (Causes drill list in page 15; the Event Hub list decides in page 29), `EventListCard` help / hidden title / caption.

## Out of scope — needs the backend, another page or the owner (flagged, not built)

- **Verification and impact on list rows** (Asks 3, 4): page 29 decides the shared list's columns; the event page shows verification today.
- **One word for uncoded app-wide (G7)**: stop lists say "Not coded"; the Event Hub list keeps "—" + "Uncoded" until page 29, the coding filter's option label (`CODING_STATE_LABELS.uncoded`) with it.
- **Status red as the unplanned series colour** (skill §7 red flag): owner colour pass (D4-C).
- **A per-unit "no stop" row** for units chosen in the band but without a stop: not drawn today (help says so); adding rows would be a capability.
- **Total count on the list**: keyset lists carry no total (D11); no server count is added.
- **Records outside this folder**: `.claude/Skills/downtime-sme/references/page-checks.md` (§14: Code on rows, carried-filter note, incomplete timeline note, axis, "Stop timeline"), `doc-code-gaps.md` (G7 partly, G10 resolved for this page) — at the records step.
- **Live captures and plant e2e**: screenshots on the :8071 preview with the owner's existing data; no seeding and no full-plant e2e without the owner's go (CLAUDE.md).

## Close

- [ ] Lint, typecheck, build. Unit tests by folder: `downtime-analysis`, `event-hub`, `analysis-navigation`, `pla-analytics` (page3, page4), `ux-kit/card-help`, `ux-kit/band`.
- [ ] Screenshots on the :8071 preview, HDPE-TRAIN:
  - as admin, reza, omid, sara, leila, farid (Code only for writers: not sara);
  - both views, plus `class=unplanned`, one unit, products carried from the Overview, the timeline before and after "Load more stops";
  - widths 1440 / 1000 / 768 / 390, day and night; no sideways scroll of the page (the table scrolls inside its box at 390).
- [ ] Records:
  - `word-changes.md`:

    | Where | Was | Now |
    |---|---|---|
    | Views | select "Show": Stop records · State timeline | views row: Stop records · Stop timeline |
    | Sidebar | "Inspect stop records and the physical state timeline" | "Stop records and the stop timeline" |
    | Stop records | "2026-10-29 09:30" | "29 Oct 09:30" (also Event Hub list, Causes drill) |
    | Stop records | Type "Downtime / Unplanned" | Schedule class "Unplanned" |
    | Stop records | Reason "—" + chip "Uncoded" | "Not coded" (badge) |
    | Stop records | chips "Ended", "Ongoing", "Coded" | not repeated (Duration and Reason say them) |
    | Stop records | "View accounting" | "View accounting ↗" (also Event Hub list) |
    | Stop records | "No events · No event matches the filters in this window." | "No stops recorded · No stop of these units overlaps this window." |
    | Stop records | link "Open Downtime on …" | "Open stop on …" |
    | Timeline | ⓘ "Hatched: schedule class not set yet. …" | card help |
    | Timeline | tooltip "Stop 2026-10-23 19:41 · ongoing · Unplanned" | "HDPE Extruder 1 · 23 Oct 19:41 · Ongoing 1 h 20 min · Unplanned · Not coded" |
    | Timeline | empty "No data · Nothing matches the current scope and filters." | "No stops recorded in this window." |
    | Timeline | — | "Timeline is incomplete: the 500 newest stops are drawn; …" |
    | Note | — | "Not applied to this list: …" |
    | Foot strip | — | "11 Oct – 10 Nov 2026 · Next: Stop timeline →" |
  - A `changes-tracker.md` entry; the `page-order.md` tick for page 14.
  - A local commit on `feat/forge-redesign`.
- [ ] Section end (D7): the frontend Docker image is rebuilt after page 17, not here.
