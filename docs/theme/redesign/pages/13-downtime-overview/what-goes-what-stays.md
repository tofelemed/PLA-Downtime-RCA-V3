# Page 13 — Downtime overview (`/downtime`), with the downtime band: what goes, what stays

Proposal, 2026-11-12, under standing approval D12 (the recommended option taken at every decision, each recorded as a ruling below). Nothing built. Sample: `sample.html` with `?stops=2` (two open stops, illustrative), `&class=planned` (a schedule class chosen), `&state=empty` (no calculated period), `&role=operator | accountant`, `&help=summary | trend` (the card's help dialog), `&theme=night`. It was checked in a headless Chromium at 1440, 1000 and 390, day and night, in every state: the page never scrolls sideways, and at 390 the chart scrolls inside its own box. The shots are in the session scratchpad, not in `evidence/`. SME & functional check: `sme-check.md`. Build list: `build-tasks.md`.

Figures: every figure in the default state is HDPE-TRAIN's, read once from the API as admin (`GET /v2/reports/downtime-bundle`, all units, production days 13 Oct – 11 Nov 2026, Include drafts, as of 12 Nov 02:28 plant time) and formatted as the code formats it. Open stops (none at that time), the `class=planned` count and the empty state are illustrative and marked in the sample. Before screenshot: `docs/theme/redesign/evidence/baseline/light-1440/downtime.png` (HDPE-TRAIN, admin, 1440, day, taken while the cards were loading). Live captures at 1440 / 1000 / 390 come with the build.

## Shared: what the other four Downtime pages reuse

Page 13 carries the downtime band, as page 1 carried the PLA band. These pieces change for all five pages now (said once, as the owner's rules ask):

| Piece | File | Used by |
|---|---|---|
| Header: eyebrow "Downtime analysis" + the page's label as title | `components/downtime-header.tsx` (reuses `PageHeader eyebrow`) | all five |
| The band: `PageBand` "Downtime scope", units first as `ObjectSearchSelect`, the page's mode select, products / shifts / crews as `ObjectSearchSelect`, schedule class, window and dates, trend step, micro-stops, revision; the export at the far end | `components/downtime-filters-bar.tsx`, `period-selection-filters.tsx`, `window-preset-select.tsx`, `production-date-range.tsx`, new `downtime-export.tsx` | all five (the filter scopes of `model/page-settings.ts` unchanged; export on the bundle pages) |
| Foot strip: window once + "Next: X →" | `pla-analytics/components/pla-foot-strip.tsx` (prop type widened, no copy) | all five |
| Status badge: tone + glyph + word, no "Approved" under "Approved only" | `components/figure-status.tsx` | every downtime card with a status |
| The snapshot status on the page's first snapshot card instead of the header | `components/report-card.tsx` (`status`, `sharedStatus`) | Overview (summary), Trends (trend or crew card), Causes › Assets (bad actors) |
| "Incomplete data" alert → the one warning note "Totals are incomplete: …" | `components/report-card.tsx` (`WarningNote`, `snapshotNoteText`) | every downtime report card |
| Card help button | `components/report-card.tsx` (`help`, ux-kit `CardHelp`) | each card adopts it in its own phase; here the summary and the trend |
| Drill builders over existing routes and filters | new `model/downtime-links.ts` | Causes, Trends, Reliability drills in their phases |
| Trend card: title naming the measure, help, short dates, "View values", grain heading, bar drills, honest empty text | `components/trend-panel.tsx` | Overview and Trends |
| Current stops: "Since 23 Oct 19:41", "Not coded" | `event-hub/components/current-stops-panel.tsx`, `event-hub/model/stop-since.ts` | Overview and the Event Hub strip |

Not changed: the tab row (`AnalysisPageNav`, page 1), the page modes (`model/page-modes.ts`: Show / Rank by / Compare stay labelled selects in the band until pages 14–16), the filter scopes, every URL parameter, every request.

## What is there today (code)

Code:
- `downtime-page.tsx` (`DowntimeAnalysisPage`, `DowntimeScreen`, `ModeSelect`), `pages/overview-page.tsx`, `pages/page-types.ts`;
- `components/downtime-header.tsx` (`DowntimeHeader`, `SnapshotStatus`, `DowntimeExport`), `figure-status.tsx`, `report-card.tsx` (`ReportMeta`, `CardBody`);
- `components/downtime-filters-bar.tsx`, `period-selection-filters.tsx`, `window-preset-select.tsx`, `production-date-range.tsx`, `model/production-day-range.ts`, `model/downtime-filters.ts`, `model/page-settings.ts`, `model/page-modes.ts`, `hooks/use-downtime-filters.ts`;
- `components/kpi-summary.tsx`, `figure-tile.tsx`, `controllable-switch.tsx`, `data-coverage-note.tsx`, `calendar-basis-section.tsx`, `model/kpi-display.ts`, `hooks/use-controllable-view.ts`;
- `components/trend-panel.tsx`, `charts/trend-chart.tsx`, `model/trend-rows.ts`, `model/bundle-views.ts`, `model/class-colours.ts`, `hooks/use-downtime-bundle.ts`;
- `event-hub/components/current-stops-panel.tsx`, `close-stop-dialog.tsx`, `code-event-dialog.tsx`, `event-hub/model/event-filters.ts` (`currentStopsQuery`), `stop-since.ts`, `code-names.ts`;
- `analysis-navigation/analysis-page-nav.tsx`, `analysis-pages.ts` (`DOWNTIME_PAGES`, `analysisHref`);
- `pla-analytics/dashboard/kpi-tile.tsx`, `kpi-info.tsx`, `month-close/components/no-plan-notice.tsx`.

Server: `v2/reports/downtime-bundle-report.ts`, `downtime-class-summary.ts`, `report-sql.ts`, `kpi-reports-v2.view.ts`; `domain/kpi/downtime-measures.ts`.

Data: one `GET /v2/reports/downtime-bundle` (summary, the four trend series, data coverage, calendar basis, run ids); `GET /v2/production-events?isOpen=true&physicalStates=open` every 30 s (current stops); products, crews and shift options for the band.

| Region | Controls and content |
|---|---|
| Header | h1 "Downtime analysis · Overview". On its line a "Provisional" badge (secondary) with an ⓘ "Summary, trend and breakdowns use the same 42 calculation runs · as of 2026-11-12 02:28.". Right: "Export period summary" (outline; money roles; disabled with the hover reason "Exports contain approved figures only: set Revision to “Approved only” and wait for approved periods", or "This export supports units and dates. Clear product, shift and crew filters to export matching figures."; a toast when started) |
| Tabs | Overview · Stops & timeline · Causes & Pareto · Trends & comparisons · Reliability (MTBF/MTTR) (shared, `surface.selected` since page 1) |
| Filter row | `role=group` "Downtime filters", bottom-aligned, labels above. "Units: All" checklist (Clear inside, applied on close); on pages 14–16 the page's mode select ("Show", "Rank by", "Compare"); "Products: All", "Shifts: All", "Crews: All" checklists; "Schedule class" (All classes · Planned · Unplanned · External · Not classified); "Window" (Last 24 h · Last 7 days · Last 30 days · Last 90 days, "Chosen dates" as a disabled placeholder); "From" / "To" in the plant date format with calendar buttons (production days, 06:00–06:00); "Trend by" on Trends only; checkbox "Micro-stops" (hover "Include micro-stops in the figures"); "Revision" (Approved only · Include drafts). URL: `units`, `products`, `shifts`, `crews`, `class`, `window` / `from` / `to`, `trend`, `micro`, `approved`, `metric` |
| Downtime summary card | Title; switch "Show controllable view" (`controllable=1`). Then, as they apply: the alert "Incomplete data · Only calculated periods are counted here. Units/days without a plan or calendar are shown separately on calendar basis in the downtime summary."; "Data covers 5 % of the window" with an ⓘ; "40 periods in this window: No approved plan covers this period · Plans ↗"; the warning line "Some stop time is not classed planned or unplanned yet: the planned / unplanned split is incomplete.". Four tiles: Total downtime · Stops · Scheduled availability · Stop time coded (Controllable availability appended when switched on), each with an ⓘ holding its definition and, for a provisional figure, "Provisional: Some periods are not calculated.". Disclosure "More downtime figures" with 11 tiles: Downtime in schedule, Planned, Unplanned, External, Equivalent downtime, Micro-stops, Stops not classed planned/unplanned, Maintenance overrun, Carry-in stops, Mean completed stop, Onstream factor. Calendar basis (dashed box): badge "Calendar basis — no plan or calendar for these units/days" with an ⓘ, then "EXT-Line2: 2026-10-13, 2026-10-14, …, 2026-11-11" (30 dates) and "HDPE Extruder 1: …" (10 dates), then tiles Calendar availability · Total downtime · Unplanned · Stops · MTBF, each with an ⓘ |
| Current stops | Side column of 20 rem from 1280 px. Nothing open: one line "Current stops (0)". Else a section "Current stops (n)" of cards: unit, "Ongoing 1 h 20 min", "Since 19:05" (or "Since 2026-11-10 19:05"), reason name or "—", buttons Open (event page, Back returns here) · Close stop · Code (event writers); "Show more ongoing stops". Live, refreshed every 30 s, not windowed, any open event |
| Trend card | "Trend by day" with an ⓘ "Buckets use the plant's operational date and shift; stop time is clipped to each bucket."; the same "Incomplete data" alert again; stacked bars per day by schedule class (Planned slate, Unplanned red, External amber, Not classified grey), legend, tooltip; axis labels "2026-10-17"; disclosure "Table" (Bucket · Planned · Unplanned · External · Not classified); empty "No downtime in this window." |
| Foot strip | None |
| States | Suspense skeleton; per card: loading, error with Retry; current stops: its own; no plant: "Choose a plant to analyse its downtime." |
| Declared plant (HDPE-TRAIN) | The overview reads the same: stops still give every downtime figure; no tonnes are on this page. (Causes opens on "Downtime reasons" there, unchanged.) |

Live (HDPE-TRAIN, 13 Oct – 11 Nov): Provisional; 42 calculation runs, OEE policy v2, 98 % of periods calculated, 1 missing. Total downtime 7 d 16 h · Stops 2,223 · Scheduled availability 93.6 % · Stop time coded 89.5 % · Planned 28 h 50 min · Unplanned 3 d 17 h · External 14 h 59 min · Not classified 2 d 4 h · Micro-stops 0 s · Downtime in schedule 7 d 16 h · Maintenance overrun 0 s · Equivalent downtime 0 s · Carry-in stops 22 · Mean completed stop 5 min · Onstream factor 93.6 % · Controllable availability 93.8 %. Data covers 5 % of the window; 40 periods without an approved plan. Calendar basis: EXT-Line2 13 Oct – 11 Nov, HDPE Extruder 1 13–16 Oct and 6–11 Nov; Calendar availability 100.0 %, Total downtime 1 h 35 min, Unplanned 0 s, Stops 1, MTBF — (No failures in the window). Current stops: 0. Trend: 13 days with stops, 17–29 Oct. Total downtime = Planned + Unplanned + External + Not classified + Micro-stops to the millisecond (663,446.292 s).

By role:
- omid (operator): the same page without "Export period summary" and without "Plans ↗"; Close stop and Code on current stops.
- sara (production_accountant): export (disabled with its reason while drafts are included); current stops show Open only.
- reza, leila, farid, admin: export; Close stop and Code.
- bahram, mina, neda, arman, darya, kamran: export, Open only (not event writers).
- Every role with a grant opens the page (`canViewOperations`). The server limits units to the caller's scope.

### Items hidden today

- 11 of the 15 period figures, inside "More downtime figures".
- Every figure's definition, and the "Provisional" or null reason of each figure, behind 21 tile ⓘ.
- What "Data covers …" means (ⓘ), what the calendar basis is (ⓘ), how the trend buckets work (ⓘ).
- The calculation runs, policy and as-of time (header ⓘ).
- The trend's values ("Table").
- The micro-stop toggle's meaning (hover only).
- The trend's grain and measure: set on Trends (`trend=`) and Causes (`metric=`), carried here with no control on this page.
- Export for operators; Close stop and Code for non-writers; "Plans ↗" for operators (role gates, kept).

### Repetitive text

- "Downtime analysis" in the h1 beside the selected tab "Overview" (the section and the page in one string).
- The "Incomplete data" alert twice for one snapshot: in the summary card and again in the trend card.
- "Provisional: Some periods are not calculated." inside every tile ⓘ, besides the header badge.
- "Micro-stops" as the label and "Include micro-stops in the figures" as its hover text.
- Labels that the options already say: "Schedule class" over "All classes", "Revision" over "Approved only", "Window" over "Last 30 days"; "Units:", "Products:", "Shifts:", "Crews:" before "All".
- The calendar-basis days one by one: 30 dates for EXT-Line2.

### Defects found while reading

1. The trend follows `metric` from Causes & Pareto. After "Frequency" there, the overview trend shows stop counts under the title "Trend by day", with nothing on this page saying so or switching back.
2. With no calculated period in the window the trend says "No downtime in this window." (`emptyText`); empty wins over incomplete in `dataStateOf`, so absence reads as health (design system §13.2 rule 12).
3. The trend draws a class missing from a bucket as 0 (`?? 0`, tooltip "0 s"), and its categorical axis drops days without figures (downtime-sme G11; design system §13.2 rule 11).
4. One class, two labels: the tile "Stops not classed planned/unplanned" and the filter and legend "Not classified" (G8).
5. "Stop time coded" with the server reason `no_downtime` reads the humanized "no downtime" (no entry in `REASONS`, G13).
6. An uncoded open stop reads "—" on its card; the analysis pages say "Not coded" (G7).
7. "Since 2026-10-23 19:41": not the owner's date form ("23 Oct 19:41").
8. "Current stops" queries every open event, so an open slowdown or advisory would be offered "Close stop" (G5; not seen: HDPE-TRAIN had no open event at 02:28).
9. The calendar-basis MTBF with no failures reads "—" with the reason only in an ⓘ; the calendar total carries no exposure, so invariant 7 ("exposure <duration>") cannot be met on screen.

## What goes

| # | Thing | Where its content goes |
|---|---|---|
| 1 | " · Overview" in one h1 with the section | Eyebrow "Downtime analysis", title "Overview" (ruling 1) |
| 2 | The header badge and its ⓘ | One status badge on the Downtime summary card; runs, policy, coverage and as-of in its help's "Data basis" (rulings 8, 9) |
| 4, 5 | Checklist buttons "Units: All", "Products: All", "Shifts: All", "Crews: All" and their in-list Clear | Search fields "All units", "All products", "All shifts", "All crews" (ruling 4) |
| 6 | Visible labels Schedule class, Window, From, To, Revision (Trend by on Trends) | Screen-reader names on the same controls (ruling 5) |
| 7 | Hover title "Include micro-stops in the figures" | It becomes the checkbox's visible label (ruling 6) |
| 8 | 21 tile ⓘ, the coverage ⓘ, the calendar-basis ⓘ | The summary card's one help button (ruling 10) |
| 9 | Incomplete alert, coverage lines and the unclassified line as four blocks | One warning note (ruling 11) |
| 9 | The trend card's second "Incomplete data" alert | Gone: the summary's note covers the same snapshot; the trend help says so (ruling 11) |
| 11 | Disclosure "More downtime figures" | Its 11 tiles on the card in two labelled rows (ruling 12) |
| 13 | "Provisional: …" per tile | Said once by the card badge and the note (ruling 15) |
| 17 | The trend title's ⓘ | The trend card's help button (ruling 20) |

## What moves or changes look

| # | Thing | From → to |
|---|---|---|
| 3 | Export period summary | Header → the band's far end; size `sm` like the band's controls; same gate, same disabled rule, reason on hover and focus (ruling 7) |
| 4–7 | Filters | Loose labelled row → the band card, units first (rulings 3–6) |
| 2 | Provisional / Approved | Plain badge → status badge with tone, glyph and word (ruling 8) |
| 10 | Headline tiles | No drill → "Stop records ↗" (Total downtime, Stops, Scheduled availability) and "To code ↗" (Stop time coded) (ruling 16) |
| 11 | The 11 other tiles | Disclosure → rows "Stop time split" (Planned · Unplanned · External · Not classified · Micro-stops) and "Other figures" (Downtime in schedule · Maintenance overrun · Equivalent downtime · Carry-in stops · Mean completed stop · Onstream factor), with drills where a list exists (rulings 12, 16) |
| 12 | "Stops not classed planned/unplanned" | "Not classified" (ruling 13) |
| 13 | A "—" tile's reason | ⓘ → "Not available" under the value and the reason once under its row, or under the tile when reasons differ; "Above 100 %" as a danger status badge (ruling 14) |
| 22 | A window with no calculated period | 15 "—" tiles → one message "No calculated period in this window." (ruling 17) |
| 14 | Calendar-basis days | "2026-10-13, 2026-10-14, …" → "13 Oct – 11 Nov 2026"; tiles drill to the stops of those units (rulings 18, 16) |
| 15 | Current stops | "Since 2026-10-23 19:41" → "Since 23 Oct 19:41"; "—" → "Not coded" (rulings 22, 23) |
| 16 | Trend title | "Trend by day" → "Downtime by day" (or "Stops by day" when the measure is stop count) (ruling 19) |
| 18 | Trend drills | None → "Show what is behind a bar: Planned · Unplanned · External · Not classified" (ruling 21) |
| 19 | Trend values | "Table" → "View values"; heading "Bucket" → "Day"; "2026-10-17" → "17 Oct 2026" (ruling 24) |
| 20 | Trend empty | Always "No downtime in this window." → "No calculated period in this window." when nothing is calculated (ruling 25) |
| 21 | Foot strip | None → "13 Oct – 11 Nov 2026" and "Next: Stops & timeline →" (ruling 2) |

## What stays

- The summary card, the current-stops column beside it and the trend card under them, in today's places and sizes; every one of the 15 period figures, the controllable view and its switch (`controllable=1`), the five calendar-basis figures and their badge.
- Each figure's title (except ruling 13), its server value and its format: `DurationText` ("7 d 16 h"), `formatRatio` ("93.6 %"), `formatCount` ("2,223"); "—" for a null value.
- Every definition of `kpi-display.ts`, word for word, now in the help; the pilot targets of Stop time coded (95 % / 99 %).
- The coverage facts, "No approved plan covers this period · Plans ↗" (analysis roles), the unclassified fact, the calendar-basis "omitted" sentences.
- Current stops: query, refresh, "Current stops (0)", "Ongoing <elapsed>", Open with its Back state, Close stop and Code for writers, "Show more ongoing stops", the dialogs.
- The trend chart: stacked bars, class colours (D4-C), legend, tooltip, the lazy chunk; the values table with every column.
- The band's filters, options, order, scope rules per page, URL parameters and defaults (Last 30 days, Include drafts); the page modes in the band, labelled, on pages 14–16; the Event Hub-shared window keys.
- One request for the summary and the trend (the page snapshot); no business number computed in the browser.
- The export, its gate (money roles), its two disabled reasons and its toast.
- Role rules, declared-plant behaviour, routes, the tab row, test ids read by the e2e specs (`kpi-summary`, `kpi-<metric>`, `kpi-value`, `snapshot-runs` with `data-run-ids`, `unknown-lower-bound`, `downtime-export`, `downtime-trend`, `#downtime-trend`, `current-stops`).
- Sizes and density (D2-2).

## Rulings (D12: recommended options taken)

1. **Ruling: the header is the eyebrow "Downtime analysis" and the page's tab label as title ("Overview", "Stops & timeline", …) on all five pages; the browser tab keeps "Downtime analysis · Overview".** — Owner page pattern (eyebrow + title only), as the PLA pages (page 1). — Cost if wrong: one string.
2. **Ruling: every Downtime page gets the foot strip: the window once in production days ("13 Oct – 11 Nov 2026") and "Next: <next tab> →" with the same filters; none after Reliability. It reuses `PlaFootStrip` with its `scope` prop widened to `{ from, to }` and a `testId` prop (no copy).** — Owner pattern; page 1 approved the window repeated in the strip (pla-sme O3). — Cost if wrong: one strip to drop.
3. **Ruling: the filter row becomes the shared band card (`PageBand`, label "Downtime scope", test id `downtime-filters` kept) on all five pages, in today's order: Units, the page's mode select, Products, Shifts, Crews, Schedule class, Window, From – To, Trend by, Include micro-stops, Revision; at the far end "Export period summary" on the bundle pages. No Site field is added.** — Owner band rule; nothing added (PLA's Site select has no downtime counterpart today; open point for the owner if multi-site plants need it). — Cost if wrong: one field later.
4. **Ruling: Units, Products, Shifts and Crews become the band's search field (`ObjectSearchSelect`, reused): "All units" / "2 units" / the one name, likewise for products, shifts and crews; applied when the list closes as today; the checklist's in-list Clear goes (unticking returns to all). On the period pages the band takes two rows at 1440 (four 14 rem search fields, then the dates, the checkbox, the revision and the export); every control keeps its size.** — Owner band rule; the PLA pages and Capacity gap use the same field; today's row already filled 1,303 of 1,328 px before the export joined it. — Cost if wrong: clearing several ticks takes one click each; a second band row.
5. **Ruling: Schedule class, Window, From / To and Revision (and Trend by on Trends) lose their visible labels and keep them for screen readers; the options name the fields ("All classes", "Last 30 days", "Approved only"); Trend by reads "By shift", "By day", "By week", "By month". The mode selects (Show, Rank by, Compare) keep their labels until pages 14–16.** — Owner rule (dropdowns unlabelled, named by short options), page 4 ruling 3; page 1's precedent for a page's own picker. — Cost if wrong: labels come back with one class change.
6. **Ruling: the micro-stop checkbox stays a checkbox with the visible label "Include micro-stops"; its hover title goes.** — A checkbox has no options to name it; the hover text was the clearer label, and each fact once. — Cost if wrong: one word.
7. **Ruling: "Export period summary" moves to the band's far end on the bundle pages (Overview, Trends, Causes › Assets), money roles only, same request and toast; size `sm` (36 px, the band's control height). The approved-only reason reads "Exports contain approved figures only: choose “Approved only” and wait for approved periods." (the word "Revision" is no longer on screen); the period-selection reason is unchanged.** — Owner pattern (actions at the band end), D8 ("export at the band end, reason on hover and focus"). — Cost if wrong: one string.
8. **Ruling: the snapshot's status leaves the header and sits once on the page's first snapshot card (Overview: Downtime summary; Trends: the trend or crew card; Causes › Assets: bad actors) as a status badge with tone, glyph and word: "Provisional" (warning, pending glyph) while any period is a draft, "Approved" (success, check glyph) when drafts are included and none is left; no badge under "Approved only", which the band already says. `FigureStatus` takes this look everywhere; cards not yet on card help keep its ⓘ until their phase.** — D6 ("Provisional once, as the card's badge"); downtime-sme invariant 14 (once per figure set); owner visual rule (one shared badge source). — Cost if wrong: "Approved" comes back under Approved only with one condition.
9. **Ruling: the runs, policy, coverage and as-of move into the summary help's "Data basis" ("42 calculation runs · OEE policy v2 · 98 % of periods calculated · as of 12 Nov 02:28", `snapshotBasisText`); the trend's help says it uses the same runs. The wrapper keeps `data-testid="snapshot-runs"` and `data-run-ids`.** — D10; no run ids on screen; the e2e journey keeps its hook. — Cost if wrong: none.
10. **Ruling: one help button on the Downtime summary (D10) with these parts: What it shows · How the figures fit together · Figures · Where the figures lead · Micro-stops · When figures are missing · Calendar basis · Data basis. Every tile ⓘ, the coverage ⓘ and the calendar-basis ⓘ go into it; definitions word for word from `kpi-display.ts`; live figures listed once, rounded as shown; no figure the screen does not show.** — D10; downtime-sme (definitions behind the help, invariants 9 and 11). — Cost if wrong: a long dialog; nothing else moves.
11. **Ruling: one warning note on the summary card: "Totals are incomplete: 98 % of periods calculated (1 period missing); units and days without a plan or calendar are on calendar basis below; 40 periods in this window: No approved plan covers this period · Plans ↗; data covers 5 % of the window; some stop time is not classed planned or unplanned yet." Each clause shows only when it applies (the calendar clause only when the section lists units). The trend card shows no second note (`sharedStatus`). Every other downtime report card replaces its "Incomplete data" alert with the same note look (`snapshotNoteText` with the calendar clause), so all five pages read alike.** — Owner text rule (one note instead of several panels), D11-3b (share and missing count), pla-sme invariant 20 (warnings stay on screen); the shared wording "No approved plan covers this period" kept. — Cost if wrong: two lines of text in a box; the clauses are the same facts.
12. **Ruling: "More downtime figures" goes; its 11 tiles show on the card under the headline row, regrouped in two rows with small headings: "Stop time split" — Planned · Unplanned · External · Not classified · Micro-stops (together they make Total downtime) — and "Other figures" — Downtime in schedule · Maintenance overrun · Equivalent downtime · Carry-in stops · Mean completed stop · Onstream factor. The headline row keeps its four tiles (and Controllable availability when switched on).** — Owner rule ("empty 'More' menus onto the page"; move and regroup); downtime-sme invariant 1 (the classes beside the total they make up) and invariant 18 (equivalent downtime apart from stop time). — Cost if wrong: the card is taller; in the sample at 1440 × 1024 the trend card starts at 1,212 px, below the first screen (the four headline figures and current stops are still above it).
13. **Ruling: the tile "Stops not classed planned/unplanned" reads "Not classified", the class's one label.** — Downtime-sme G8; `SCHEDULE_CLASS_LABELS`. — Cost if wrong: one word, in `word-changes.md`.
14. **Ruling: a tile without a value shows "—" and a small "Not available"; the reason is said once under its row when every "—" tile of that row shares it ("Not available: not split by schedule class."), otherwise under the tile ("No completed stops in the window"). A figure above 100 % gets a danger status badge "Above 100 %".** — Page 5 rulings 7 and 12; downtime-sme invariant 13 (null with the server reason, on screen, since the ⓘ goes). — Cost if wrong: a caption line under some tiles.
15. **Ruling: the per-tile "Provisional" quality is not repeated on tiles; the card badge and the note say it once.** — Each fact once; downtime-sme invariant 14. — Cost if wrong: none.
16. **Ruling: tiles drill with existing routes and filters only (new `model/downtime-links.ts` composes `analysisHref`, `toSearchParams` and `withAnalysisContext`):**
    - "Stop records ↗" → Stops & timeline › Stop records with the same units, window and schedule class: Total downtime, Stops, Scheduled availability, Controllable availability, Downtime in schedule, Carry-in stops, Mean completed stop, Onstream factor;
    - the same with that class set: Planned, Unplanned, External, Not classified;
    - "To code ↗" → Event Hub "To code" (uncoded downtime of the same units and window): Stop time coded;
    - calendar basis: Total downtime, Stops and Calendar availability → Stop records of the section's units; Unplanned → the same with class Unplanned;
    - no link, with the reason in the help: Micro-stops, Equivalent downtime, Maintenance overrun ("no list filter holds only these yet") and the calendar MTBF ("no list of failures yet; Reliability shows MTBF by unit").

    — Owner rule (every KPI drills down), D11-1 (existing builders, figures without a target say why), downtime-sme D1/D4/D5 (never link unplanned stops as failures). — Cost if wrong: the Stop records list carries units, window and class but not products, shifts, crews or micro-stops, and lists stops overlapping the window; the help says so.
17. **Ruling: when nothing in the window is calculated (`coverage.ratio` 0), the summary shows one message "No calculated period in this window." in place of the 15 "—" tiles; the calendar-basis section still follows.** — Page 5 ruling 9; downtime-sme S6 (absence is not health). — Cost if wrong: a word change.
18. **Ruling: the calendar-basis section stays apart under its badge; its ⓘ text joins the summary help; consecutive production days collapse into short ranges ("EXT-Line2: 13 Oct – 11 Nov 2026", "HDPE Extruder 1: 13 – 16 Oct 2026, 6 – 11 Nov 2026"); "(default OEE policy)" stays.** — Downtime-sme invariant 19; owner text rule (real dates, each fact once). The ranges are formatting of the server's day list, no figure. — Cost if wrong: the list again.
19. **Ruling: the trend title names its measure and grain: "Downtime by day", or "Stops by day" when the measure carried from Causes & Pareto is stop count (from the response unit). The measure and grain stay carried as today; whether the overview should follow them, or Trends gets its own measure control, is page 16's question.** — Fixes defect 1 (downtime-sme M1: every figure has its unit and basis) without changing what is shown. On Trends the band also shows "By day"; page 16 decides the repeat. — Cost if wrong: one title, one e2e assertion.
20. **Ruling: one help button on the trend card: What it shows · How the figures fit together · Figures · Where the figures lead · When figures are missing · Data basis. It says the bars leave micro-stops out unless "Include micro-stops" is ticked, so they add up to Total downtime minus Micro-stops.** — D10; downtime-sme invariant 11 ("say the breakdown excludes micro-stops"). — Cost if wrong: none.
21. **Ruling: the trend gets page 1's chart-drill row (`ChartDrills`, reused): "Show what is behind a bar: Planned · Unplanned · External · Not classified", each to Stop records with that class for the whole window. A per-day drill needs bucket bounds and waits for page 16.** — Owner rule and downtime-sme D1; page 4 ruling 8 pattern. — Cost if wrong: one row of links.
22. **Ruling: current stops read "Since 19:41" today and "Since 23 Oct 19:41" otherwise (`formatShortDateTime`, the year when not this year). Shared with the Event Hub strip.** — Owner date form; one change everywhere. — Cost if wrong: one helper.
23. **Ruling: an uncoded current stop reads "Not coded" instead of "—". Shared with the Event Hub strip.** — Downtime-sme G7 / M8 (one word for uncoded per screen); page 3 chose "Not coded". — Cost if wrong: one word.
24. **Ruling: the trend values disclosure reads "View values"; its first heading is the grain ("Day", "Shift", "Week", "Month"); bucket labels use the short date ("17 Oct 2026", `bucketLabel` style `short` from page 4).** — PLA wording (pages 1, 4); page 4 rulings 11 and 14. — Cost if wrong: three strings.
25. **Ruling: the trend's empty text is "No calculated period in this window." when nothing is calculated, and stays "No downtime in this window." when periods are calculated and have no stop.** — Fixes defect 2 (design system §13.2 rule 12). — Cost if wrong: a word change.
26. **Ruling: the trend chart is drawn as today (zero-filled missing class, categorical axis); the help states both. The drawing is decided on page 16, its own page.** — D4-C ("a chart changes only when the owner asks"); downtime-sme G11 is assigned to phase 16. Recommended there: no segment and "—" in the tooltip for a missing class. — Cost if wrong: until page 16 a tooltip reads "0 s" for a class with no stops that day.
27. **Ruling: the micro-stop threshold value is not printed; the help names its source: the unit's OEE policy, per unit and asset class, process-trip reasons never micro-stops.** — Downtime-sme G4 (never print 60 s as the plant rule) and its shared-band point. — Cost if wrong: a reader asks for the number; Configuration holds it.
28. **Ruling: no filter-reset button is added to empty states; the band sits right above.** — Nothing added (owner); page 3 kept "no filter-reset button". — Cost if wrong: one button later.
29. **Ruling: "Current stops" keeps its query (every open event of the chosen units) and its title; whether to show only stops or rename the panel is decided on page 29, which owns the panel.** — Downtime-sme G5 is an ask; the panel is shared with the Event Hub list, and HDPE-TRAIN had no open event to check. The build checks HDPE-TRAIN for open non-stop events and records the result. — Cost if wrong: an open slowdown could read as a current stop with "Close stop" until page 29.
30. **Ruling: the default window stays Last 30 days (code), recorded in `plans/DECISIONS.md` at the records step.** — Downtime-sme G1 (code is the behaviour; DECISIONS says 7 days). — Cost if wrong: one constant.
31. **Ruling: `REASONS` gains `no_downtime: 'No downtime in the window'`.** — Downtime-sme G13: every server reason has screen text. — Cost if wrong: none.
32. **Ruling: the declared plant reads as any plant on this page; role gates stay (export: money roles; Close stop and Code: event writers; "Plans ↗": analysis roles).** — No tonnes here (downtime-sme S9 not applicable); invariant 21. — Cost if wrong: none.
