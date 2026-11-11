# Build tasks — page 13 (Downtime overview, `/downtime`, with the downtime band)

Approved under D12: rulings 1–32 in `what-goes-what-stays.md`, SME check in `sme-check.md`.

Rules:
- Test first.
- Files ≤ 400 lines (hard stop 500), components ≤ 150 lines, functions ≤ 40 lines, ≤ 4 parameters.
- Tokens only; no hex, no px font sizes.
- Nothing added or removed beyond the rulings. No file is deleted.
- No business number in the browser: every figure is the bundle's string, formatted only (`DurationText`, `formatRatio`, `formatCount`). The calendar-basis ranges and the drill links are formatting and routing, not figures.
- Every URL parameter, request and query key stays as it is (`toSearchParams`, `pageBundleQuery`, `currentStopsQuery`).
- Run Vitest from `D:/` (uppercase), by folder.
- Tick each task when its tests pass.

## Depends on

- **Page 1**: `PageBand`, `ObjectSearchSelect`, `PageFootStrip` (`ux-kit/band`), `PlaFootStrip`, `AnalysisPageNav`. Reused.
- **Page 3 build** (`pages/build-plan-02-03.md`): `ux-kit/card-help` (`CardHelp`, `CardHelpContent`), `WarningNote`, `snapshotNoteText` / `snapshotBasisText` (`pla-analytics/model/snapshot-basis.ts`). Reused.
- **Page 4 build** (in the working tree now): `bucketLabel(..., { style: 'short' })` (`pla-analytics/model/buckets.ts`) and `ChartDrills` (`pla-analytics/components/chart-drills.tsx`). If page 13 is built before page 4 is committed, take them from page 4's commit, never a copy.
- **Page 5**: `unavailableReason` (`pla-analytics/dashboard/kpi-unavailable.ts`) and the "Not available" pattern (05-oee rulings 7, 9, 12).

## Files to change

### Shared by the five Downtime pages

| File | Lines now → est. | Change |
|---|---:|---|
| `src/features/downtime-analysis/components/downtime-header.tsx` | 80 → ~15 | `DowntimeHeader({ title })` = `PageHeader eyebrow="Downtime analysis" title={title}` (ruling 1). `SnapshotStatus` and `DowntimeExport` leave the file |
| `src/features/downtime-analysis/components/downtime-export.tsx` (new) | — → ~55 | `DowntimeExport` moved as is: money gate, `reportSnapshot` request, disabled when `hasPeriodSelection`, `title` + `aria-describedby` reason, toast. `Button size="sm"`. Approved-only reason: "Exports contain approved figures only: choose “Approved only” and wait for approved periods." (ruling 7). Test ids `downtime-export`, `downtime-export-reason` kept |
| `src/features/downtime-analysis/components/downtime-filters-bar.tsx` | 123 → ~115 | `PageBand label="Downtime scope" testId="downtime-filters" end={end}` (new optional prop `end`). Units: `ObjectSearchSelect` label "Units", "All units", `${n} units`, test id `filter-units`. Schedule class, Trend by, Revision: `BandSelect` (`pla-analytics/components/band-select.tsx`) with screen-reader labels "Schedule class", "Trend by", "Revision"; ids `downtime-class`, `downtime-trend`, `downtime-revision` kept (the e2e uses `#downtime-trend`); Trend by options "By shift" … "By month". Checkbox: `Label` "Include micro-stops", no `title` (ruling 6). The mode slot (`mode`) and the scope rules are unchanged (rulings 3, 5) |
| `src/features/downtime-analysis/components/period-selection-filters.tsx` | 44 → ~50 | Three `ObjectSearchSelect`: "Products" / "All products" / `${n} products`, "Shifts" / "All shifts", "Crews" / "All crews"; test ids `filter-products`, `filter-shifts`, `filter-crews` kept (ruling 4) |
| `src/features/downtime-analysis/components/window-preset-select.tsx` | 29 → 30 | `Label className="sr-only"` (ruling 5) |
| `src/features/downtime-analysis/components/production-date-range.tsx` | 47 → 48 | `hideFieldLabels` on `DateRangeInput` (ruling 5); `[&_input]:w-28` kept |
| `src/features/downtime-analysis/downtime-page.tsx` | 73 → ~95 | Header `title={page.label}`; the band gets `end={bundled ? <DowntimeExport filters snapshot /> : undefined}`; after the content `PlaFootStrip scope={{ from, to }} timeZone pages={DOWNTIME_PAGES} testId="downtime-foot-strip"` (ruling 2); the snapshot (`reportSnapshot`) is passed to the page content as `snapshot` so the first snapshot card shows the badge (ruling 8). Split `DowntimeScreen` with a `useDowntimeScreen` hook to keep both under 40 lines |
| `src/features/downtime-analysis/pages/page-types.ts` | 11 → 14 | `DowntimePageProps.status?: ReactNode` (the page snapshot's badge, built once by the page) |
| `src/features/pla-analytics/components/pla-foot-strip.tsx` | 42 → 44 | `scope: { from: string; to: string }` (structural, PLA callers unchanged) and `testId?: string` (default `pla-foot-strip`) |
| `src/features/downtime-analysis/components/figure-status.tsx` | 29 → ~40 | `StatusBadge` (`ux-kit/status-badge`): "Provisional" tone warning, `StatusIcon.pending`; "Approved" tone success, `StatusIcon.success`; `approvedOnly` prop → renders nothing when not provisional; `info` optional (cards on card help pass none). Test id `figure-status` kept (ruling 8) |
| `src/features/downtime-analysis/components/report-card.tsx` | 101 → ~130 | New props: `help?: CardHelpContent` (`CardHelp` at the header end, after `actions`), `status?: ReactNode` (beside the title), `sharedStatus?: boolean` (no incomplete note), `incompleteExtra?: string \| null`. Incomplete is no longer a DataState banner: the card renders `WarningNote lead="Totals are incomplete:"` with `snapshotNoteText(response, { approvedOnly, digits, extra })` above the children, test id `snapshot-incomplete` (ruling 11). `ReportMeta` passes `approvedOnly` |
| `src/features/downtime-analysis/model/kpi-display.ts` | 168 → ~185 | `unknown_time` title "Not classified" (ruling 13); `REASONS.no_downtime` (ruling 31); `INCOMPLETE_EXTRA = 'units and days without a plan or calendar are on calendar basis in the Downtime summary'` replaces `INCOMPLETE_TEXT` (kept exported until its last use goes); `HEADLINE_METRICS`, `SPLIT_METRICS`, `OTHER_METRICS` in display order (ruling 12) |
| `src/features/downtime-analysis/model/downtime-links.ts` (new) | — → ~50 | `stopRecordsHref(filters, patch?: { scheduleClass?: ScheduleClass; unitIds?: string[] })` → `/downtime/stops?${toSearchParams({ ...filters, ...patch, reasonPath: [] })}`; `stopsToCodeHref(filters)` → `withAnalysisContext('/events?kinds=downtime&coding=uncoded', context)` with units and window only; `tileDrill(metric, filters, scope)` → `{ to, label }` or `null` per ruling 16 (ruling 16) |
| `src/features/downtime-analysis/components/trend-panel.tsx` | 73 → ~100 | Title `trendTitle(unit, trendBy)`: "Downtime by day" / "Stops by day" (ruling 19); `help={trendHelp(...)}`, no `info` (ruling 20); `sharedStatus` and `status` props passed to the card; `ChartFigure below` = `ChartDrills lead="Show what is behind a bar:"` one item per shown class → `stopRecordsHref(filters, { scheduleClass })` (ruling 21); disclosure label "View values", first column header = the grain ("Day"), `bucketLabel(..., { style: 'short' })` (ruling 24); `emptyText` = "No calculated period in this window." when `coverage.ratio === 0`, else "No downtime in this window." (ruling 25). Chart drawing unchanged (ruling 26) |
| `src/features/downtime-analysis/model/trend-help.ts` (new) | — → ~70 | `trendTitle(unit, grain)` and `trendHelp({ basis })` → `CardHelpContent` with the parts of `sample.html` |
| `src/features/downtime-analysis/pages/trends-page.tsx` | 18 → 20 | Passes `status` to `TrendPanel` or `CrewComparison` (the page's snapshot card) |
| `src/features/downtime-analysis/components/crew-comparison.tsx`, `bad-actors.tsx` | 42 → 44, 70 → 72 | Pass `status` through to the card |
| `src/features/downtime-analysis/pages/causes-page.tsx` | 21 → 22 | Passes `status` to `BadActors` (Assets mode) |
| `src/features/event-hub/components/current-stops-panel.tsx` | 113 → ~115 | Reason line: `stop.reasonCodeId ? env.reasonName(stop.reasonCodeId) : 'Not coded'` (ruling 23); "Since" from the new `stopSinceText` (ruling 22). Shared with the Event Hub strip |
| `src/features/event-hub/model/stop-since.ts` | 7 → ~18 | `stopSinceText(startIso, nowIso, opts: DateDisplayOptions)`: "Since 19:41" on the same plant date, else `Since ${formatShortDateTime(start, opts, differentYear)}` |

### Overview only

| File | Lines now → est. | Change |
|---|---:|---|
| `src/features/downtime-analysis/pages/overview-page.tsx` | 17 → 20 | `KpiSummary bundle status`; `TrendPanel ... sharedStatus` |
| `src/features/downtime-analysis/components/kpi-summary.tsx` | 67 → ~85 | `ReportCard` with `status`, `help={summaryHelp(...)}` and `sharedStatus` (the card's generic note is suppressed), then `SummaryNote` above the rows in its place; when `coverage.ratio === 0` one `CardEmpty` "No calculated period in this window." instead of the rows (ruling 17); else three `FigureRow`s: headline (+ Controllable), "Stop time split", "Other figures"; no `<details>` (ruling 12); `CalendarBasisSection` as today. `compact` prop removed (only the overview uses it) |
| `src/features/downtime-analysis/components/summary-note.tsx` (new) | — → ~60 | One `WarningNote lead="Totals are incomplete:"`, clauses joined by "; ", each only when it applies: coverage facts (`snapshotNoteText` without extra), the calendar clause "units and days without a plan or calendar are on calendar basis below" (calendar units present), `${plural(n,'period','periods')} in this window: <NoPlanLink />` (`data-coverage-no-plan`), `data covers 5 % of the window` (`data-coverage`, `hasUnknownStateTime`), "some stop time is not classed planned or unplanned yet" (`unknown-lower-bound`). Renders nothing when no clause applies (ruling 11) |
| `src/features/downtime-analysis/components/data-coverage-note.tsx` | 42 → 44 | Export `hasUnknownStateTime`; the component stays for Reliability until page 17 |
| `src/features/downtime-analysis/components/figure-row.tsx` (new) | — → ~45 | `FigureRow({ heading?, tiles, views, drillOf })`: optional `h3` (xs, uppercase, muted), `KpiTileRow` with the column class per row (4 / 5 / 6 from 900 px), and under it "Not available: <reason>." when ≥ 2 "—" tiles of the row share one reason (ruling 14) |
| `src/features/downtime-analysis/components/figure-tile.tsx` | 29 → ~50 | No `info`; `drill` from `tileDrill`; value null → "—" with caption "Not available" and, unless the row says it, the reason (`unavailableReason`); quality `exception` → `StatusBadge tone="danger"` "Above 100 %"; quality `provisional` quiet (rulings 14, 15). Test ids `kpi-<metric>`, `kpi-value`, `data-value` kept |
| `src/features/pla-analytics/dashboard/kpi-tile.tsx` | 52 → ~56 | Optional `caption?: ReactNode` under the value (no other caller passes it) |
| `src/features/downtime-analysis/model/summary-help.ts` (new) | — → ~150 | `summaryHelp({ figures, basis })` → `CardHelpContent`: eyebrow "Downtime analysis", parts What it shows · How the figures fit together · Figures · Where the figures lead · Micro-stops · When figures are missing · Calendar basis · Data basis (ruling 10). Figure texts from `SUMMARY_TILES` / `CONTROLLABLE_TILE` / `CALENDAR_TILES` notes, never retyped. The "Now:" line takes the shown, formatted values |
| `src/features/downtime-analysis/components/calendar-basis-section.tsx` | 48 → ~45 | `KpiInfo` goes; unit days via `dayRangesText(days, pref)`; tiles get `tileDrill` with the section's unit ids (ruling 18) |
| `src/features/downtime-analysis/model/day-ranges.ts` (new) | — → ~30 | `dayRangesText(localDates, pref)`: consecutive `YYYY-MM-DD` collapsed into `formatShortDateRange` runs joined by ", " |

The overview's files stay well under 400 lines; `kpi-display.ts` is the largest at ~185.

## Tests to write first

G1 — `src/features/downtime-analysis/page13-overview.test.tsx` (new; `DowntimeAnalysisPage` at `/downtime`, set up like `downtime-cleanup.test.tsx`, auth through `@/test/acting-user`, bundle fixture = the live HDPE-TRAIN figures of the sample)
- `header is the eyebrow and the title`: h1 "Overview"; text "Downtime analysis" above it; `document.title` starts "Downtime analysis · Overview"; no badge or button inside the header.
- `band: units first, then the period filters, export at the far end`: inside `role=group` "Downtime scope", DOM order combobox "Units", "Products", "Shifts", "Crews", select "Schedule class", "Window", "From", "To", checkbox "Include micro-stops", select "Revision", then `downtime-export`; placeholders "All units", "All products", "All shifts", "All crews"; no button `/^Units:/`.
- `selects are named by their options`: the labels "Schedule class", "Window", "Revision" have `sr-only`; first options "All classes", "Last 24 h", "Approved only".
- `one status badge, on the summary`: `snapshot-runs` sits inside the "Downtime summary" section with `data-run-ids`; exactly one "Provisional" on the page (ignoring options); none in the trend card; with `approved=1` and a non-provisional bundle no badge; with Include drafts and a non-provisional bundle "Approved" with `data-tone="success"`.
- `one help button per card`: buttons "About this card: Downtime summary" and "About this card: Downtime by day"; no other `/^About /` button on the page (no tile, coverage, calendar or header ⓘ).
- `summary help parts in order`: h3 order What it shows, How the figures fit together, Figures, Where the figures lead, Micro-stops, When figures are missing, Calendar basis, Data basis; "Data basis" contains "42 calculation runs · OEE policy v2 · 98 % of periods calculated · as of 12 Nov 02:28".
- `one note with its clauses`: one `snapshot-incomplete`; it contains "98 % of periods calculated (1 period missing)", "calendar basis below", `data-coverage-no-plan` "40 periods in this window: No approved plan covers this period", `data-coverage` "data covers 5 % of the window", `unknown-lower-bound`; no element with "Incomplete data".
- `three rows, no disclosure`: no "More downtime figures"; headings "Stop time split", "Other figures"; the split row's tiles are planned, unplanned, external, unknown_time, microstop_time in that order; `kpi-unknown_time` title "Not classified".
- `tiles drill to their records`: `kpi-downtime_total` link "Stop records ↗" to `/downtime/stops?…units=u1…` with the window; `kpi-downtime_planned` link carries `class=planned`; `kpi-coded_downtime_ratio` link "To code ↗" to `/events?kinds=downtime&coding=uncoded&…`; no link in `kpi-microstop_time`, `kpi-downtime_equivalent`, `kpi-downtime_maintenance_overrun`, calendar `kpi-mtbf`.
- `a missing figure says why on screen`: with `class=planned` fixture, `kpi-scheduled_availability` reads "—" and "Not available"; under the headline row once "Not available: not split by schedule class."; no tile carries that reason itself.
- `no calculated period: one message`: coverage ratio 0 → summary "No calculated period in this window.", no `kpi-downtime_total`; trend "No calculated period in this window."; calendar section still rendered.
- `calendar basis in ranges`: `calendar-basis-unit` texts "EXT-Line2: 13 Oct – 11 Nov 2026" and "HDPE Extruder 1: 13 – 16 Oct 2026, 6 – 11 Nov 2026"; badge text unchanged.
- `trend names its measure`: heading "Downtime by day"; with `metric=frequency` "Stops by day"; "View values" summary; first column header "Day"; first row "17 Oct 2026"; links "Planned", "Unplanned", "External", "Not classified" after "Show what is behind a bar:", each with its `class=`.
- `foot strip`: `downtime-foot-strip` reads "13 Oct – 11 Nov 2026" and links "Next: Stops & timeline →" keeping `units` and the window.
- `roles`: `actAs('operator')` → no `downtime-export`, no "Plans ↗"; `actAs('production_accountant')` → export present, disabled, `title` contains "choose “Approved only”".

G2 — `src/features/downtime-analysis/model/downtime-links.test.ts` (new)
- `stop records keep the filters and add the class`: `stopRecordsHref(filters, { scheduleClass: 'planned' })` has path `/downtime/stops`, `class=planned`, `units`, the window, and no `reasons`.
- `unit-narrowed for the calendar basis`: `{ unitIds: ['u2'] }` → `units=u2`.
- `to code`: `stopsToCodeHref` → `/events`, `kinds=downtime`, `coding=uncoded`, the units, `window=30d` for a rolling window, `from`/`to` for chosen dates; no `approved`, `products`, `class`.
- `tile drills per ruling 16`: Stop records for the eight listed metrics, class-narrowed for the four classes, To code for `coded_downtime_ratio`, `null` for `microstop_time`, `downtime_equivalent`, `downtime_maintenance_overrun`, `mtbf`.

G3 — `src/features/downtime-analysis/model/summary-help.test.ts` and `trend-help.test.ts` (new)
- `summary parts in order` (as G1) and `definitions word for word`: every `SUMMARY_TILES` note appears verbatim; "pilot targets: 95 % by shift end, 99 % at daily approval" present.
- `identity in words`: contains "Total downtime = Planned + Unplanned + External + Not classified + Micro-stops" and "never added to stop time".
- `micro-stop source, no value`: contains "per unit and asset class" and "process trips"; no "60 s".
- `no-link reasons`: contains "no list filter holds only these stops yet" and "no list of failures yet".
- `trend help`: contains "Total downtime minus Micro-stops", "whole window, not one day", "the axis lists only days with figures"; `trendTitle('s','day')` → "Downtime by day", `trendTitle('count','shift')` → "Stops by shift".

G4 — `src/features/downtime-analysis/downtime-band.test.tsx` (new; all five routes)
- `it.each(DOWNTIME_PAGES)`: `%s: the band and the foot strip`: group "Downtime scope" present; combobox "Units" is its first control; `downtime-foot-strip` present; "Next:" link on every page but Reliability.
- `mode selects keep their labels until their phase`: on `/downtime/trends` the label "Compare" is visible (no `sr-only`) and sits right after "Units".
- `export only on bundle pages, at the band end`: present on `/downtime`, `/downtime/trends`, `/downtime/causes?analysis=assets`; absent on stops, reliability, causes (lost production).
- `products apply when the list closes`: tick a product and close → URL `products=p1` once.
- `Include micro-stops`: checkbox named "Include micro-stops", no `title`; ticking writes `micro=1`.

G5 — `src/features/downtime-analysis/model/day-ranges.test.ts` (new)
- `collapses consecutive days`: 30 consecutive dates → "13 Oct – 11 Nov 2026"; two runs → "13 – 16 Oct 2026, 6 – 11 Nov 2026"; one day → "28 Oct 2026"; a run across a year end shows both years; Persian calendar and digits follow `pref`.

G6 — `src/features/downtime-analysis/components/figure-status.test.tsx` (new)
- `Provisional`: tone warning, glyph, word; `Approved`: tone success; `approvedOnly` and not provisional → empty; no ⓘ when `info` is absent.

G7 — `src/features/event-hub/model/stop-since.test.ts` (new)
- `same day: time only`: "Since 19:41"; `other day`: "Since 23 Oct 19:41"; `other year`: "Since 30 Dec 2025 22:00"; Persian digits follow `opts.digits`.

## Existing tests to update

| Test | Change |
|---|---|
| `src/features/downtime-analysis/downtime-cleanup.test.tsx` | Header test: h1 is the page label and the eyebrow "Downtime analysis" (was `/^Downtime analysis · /`). Snapshot test: `snapshot-runs` inside the summary card, badge via `figure-status` with `data-tone`, no "About Provisional figures" button, export reason "choose “Approved only”". Filter-row test: `PageBand` (`items-end` stays), labels `sr-only` instead of `flex-col` + visible; checkbox "Include micro-stops". Revision test: unchanged (label still readable). Overview test: no "About Total downtime" button; "About this card: Downtime by day"; no "More downtime figures" |
| `src/features/analysis-navigation/analysis-page-flows.test.tsx` (line 79) | "More downtime figures" → the heading "Stop time split". The file is modified in the working tree by page 4: edit on top of it |
| `src/features/downtime-analysis/downtime-round3.test.tsx` | N5: no "About Data coverage" button; clauses inside `snapshot-incomplete`. L23: render `DowntimeExport` (new file) instead of `DowntimeHeader`; reason "choose “Approved only”". L17 tests: `KpiSummary` without `compact` |
| `src/features/downtime-analysis/downtime-flows.test.tsx` | "a null KPI": the reason "No completed stops in the window" is on screen under the tile (no ⓘ button) |
| `src/features/downtime-analysis/downtime-qa-fixes.test.tsx` | F2: no "About Scheduled availability" button; "Not available: not split by schedule class." once under the row |
| `src/features/downtime-analysis/calendar-basis.test.tsx` | No "About Calendar availability" button; days as ranges; the incomplete-copy test reads `INCOMPLETE_EXTRA` |
| `src/features/downtime-analysis/period-selection.test.tsx` | Controllable test unchanged; filters now `ObjectSearchSelect` (open the list, tick, close) |
| `src/features/event-hub/event-hub-cleanup.test.tsx` (line 196) | "Since 2026-10-01 06:00" → "Since 1 Oct 06:00"; an uncoded current stop reads "Not coded" |
| `e2e/downtime-analysis-an01.spec.ts` (line 141) | Heading "Trend by shift" → "Downtime by shift". `snapshot-runs`, `downtime-export`, `#downtime-trend`, `unknown-lower-bound`, `kpi-*` keep working. Runs against its own fixture world, not the shared plant |
| `src/features/downtime-analysis/downtime-hygiene.test.ts` | Unchanged; run it (no Recharts outside `components/charts`, no client aggregation) |
| `src/features/pla-analytics/page1-overview.test.tsx`, `page3-loss-breakdown.test.tsx`, `page4-trends.test.tsx` | Unchanged; run them (`PlaFootStrip` prop type widened) |

## Shared pieces reused (no copies)

- `PageBand`, `ObjectSearchSelect`, `PageFootStrip` (`ux-kit/band`); `PlaFootStrip`; `BandSelect`; `ChartDrills`.
- `CardHelp` / `CardHelpContent` (`ux-kit/card-help`), `WarningNote`, `StatusBadge`, `StatusIcon`.
- `snapshotNoteText`, `snapshotBasisText` (`pla-analytics/model/snapshot-basis.ts`), `unavailableReason` (`pla-analytics/dashboard/kpi-unavailable.ts`), `KpiTile` / `KpiTileRow`.
- `bucketLabel` (style `short`), `formatShortDateTime`, `formatShortDateRange`, `useCalendarPreference`, `usePlantFormat`.
- `analysisHref`, `withAnalysisContext`, `toSearchParams`, `reportSnapshot`, `NoPlanLink`, `plural`, `DurationText`, `formatRatio`, `formatCount`.
- `useDowntimeBundle`, `useControllableView`, `ControllableSwitch`, `CurrentStopsPanel`, `CloseStopDialog`, `CodeEventDialog`.

Shared changes, said once (owner rule "change everywhere and say so"):
- All five Downtime pages: header, band, foot strip, status badge look, incomplete note look, export at the band end (bundle pages).
- Trends: the trend card's title, help, values table, drills and empty text; the status badge on its trend or crew card.
- Causes › Assets: the status badge on the bad-actors card.
- Event Hub list: the current-stops strip's "Since" date and "Not coded".
- PLA: `PlaFootStrip`'s prop type only; `KpiTile` gains an optional caption.

## Out of scope — needs the backend, another page or the owner (flagged, not built)

- **Calendar MTBF exposure.** The calendar-basis total sends `mtbf` without exposure, so "No failures in the window · exposure <duration>" (downtime-sme invariant 7) cannot be shown. Needs an `exposureSeconds` on the calendar total (server).
- **Failure list.** The calendar MTBF and, later, Reliability's MTBF and Failures have no list to open; page 17's ask (downtime-sme D5).
- **List filters** for micro-stops, partial-impact (equivalent downtime) and maintenance-overrun stops: new Event Hub or Stop records filters, pages 14 and 29.
- **Current stops noun (G5)**: page 29. At build, check HDPE-TRAIN for open non-downtime events (`GET /v2/production-events?isOpen=true&physicalStates=open`) and record what comes back.
- **Trend drawing (G11)** and a per-day bar drill: page 16.
- **The carried measure and step** (`metric`, `trend`) on the overview: page 16 decides whether Trends gets its own measure control or the overview pins stop time.
- **Site field** in the downtime band: none today; the owner's call if multi-site plants need it.
- **Records outside this folder**: `plans/DECISIONS.md` (default window 30 days, G1); `.claude/Skills/downtime-sme/references/page-checks.md` ("Drill paths today: tiles none" becomes the ruling-16 drills; G7, G8, G13 resolved here) — at the records step.
- **Live captures and plant e2e**: screenshots on the :8071 preview with the owner's existing data; no seeding and no full-plant e2e without the owner's go (CLAUDE.md).

## Close

- [ ] Lint, typecheck, build. Unit tests by folder: `downtime-analysis`, `event-hub` (cleanup, ux-remediation), `analysis-navigation`, `pla-analytics` (page1, page3, page4), `ux-kit/band`, `ux-kit/card-help`.
- [ ] Screenshots on the :8071 preview, HDPE-TRAIN:
  - as admin, reza, omid, sara, leila, farid (and shirin for the coded share);
  - all five Downtime pages for the shared band, header and foot strip;
  - widths 1440 / 1000 / 768 / 390, day and night; no sideways scroll of the page;
  - states: Include drafts and Approved only, a schedule class chosen, Frequency carried from Causes ("Stops by day").
- [ ] Records:
  - `word-changes.md`:

    | Where | Was | Now |
    |---|---|---|
    | Header | "Downtime analysis · Overview" | eyebrow "Downtime analysis", title "Overview" (all five pages) |
    | Band | "Units: All", "Products: All", "Shifts: All", "Crews: All" | "All units", "All products", "All shifts", "All crews" |
    | Band | labels Schedule class, Window, From, To, Revision | screen readers only |
    | Band (Trends) | Trend by "Shift" … "Month" | "By shift" … "By month" |
    | Band | "Micro-stops" (hover "Include micro-stops in the figures") | "Include micro-stops" |
    | Export reason | "set Revision to “Approved only”" | "choose “Approved only”" |
    | Summary | "More downtime figures" | rows "Stop time split", "Other figures" |
    | Tile | "Stops not classed planned/unplanned" | "Not classified" |
    | Tile "—" | reason in ⓘ | "Not available" + reason on screen |
    | Notes | "Incomplete data · Only calculated periods are counted here. …" and three lines | "Totals are incomplete: …" in one note |
    | Calendar basis | "2026-10-13, 2026-10-14, …" | "13 Oct – 11 Nov 2026" |
    | Current stops | "Since 2026-10-23 19:41", "—" | "Since 23 Oct 19:41", "Not coded" |
    | Trend | "Trend by day", "Table", "Bucket", "2026-10-17" | "Downtime by day", "View values", "Day", "17 Oct 2026" |
    | Trend empty | "No downtime in this window." (always) | "No calculated period in this window." when nothing is calculated |
    | Foot strip | — | "13 Oct – 11 Nov 2026 · Next: Stops & timeline →" |
  - A `changes-tracker.md` entry; the `page-order.md` tick for page 13.
  - A local commit on `feat/forge-redesign`.
- [ ] Section end (D7): the frontend Docker image is rebuilt after page 17, not here.
