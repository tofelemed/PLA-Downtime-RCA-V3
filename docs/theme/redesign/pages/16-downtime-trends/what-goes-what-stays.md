# Page 16 — Trends & comparisons (`/downtime/trends`): what goes, what stays

Proposal, 2026-11-12, under standing approval D12 (the recommended option taken at every decision, each recorded as a ruling below). Nothing built. Sample: `sample.html` with `?view=trend | crew | previous`, `&metric=frequency` (stop count), `&prev=filled` (a previous window with calculated periods), `&state=empty` (nothing calculated), `&role=operator | accountant`, `&help=trend | crew | previous`, `&theme=night`. SME & functional check: `sme-check.md`. Build list: `build-tasks.md`.

Figures: no figure was read from the app or the API for this proposal. The trend's values per day and class, the "This window" figures (Total downtime 7 d 16 h, Stops 2,223, Mean completed stop 5 min, Scheduled availability 93.6 %), the note's counts and the data basis (42 calculation runs, OEE policy v2, 98 % of periods calculated, 1 missing, as of 12 Nov 02:28) are page 13's sample figures (HDPE-TRAIN, all units, production days 13 Oct – 11 Nov 2026, Include drafts), reused as they stand. The 13 drawn days (17–29 Oct) and their shape match the Phase 0 baseline `docs/theme/redesign/evidence/baseline/light-1440/downtime__trends.png` (admin, 1440, day, 11 Oct – 10 Nov 2026). Illustrative and marked in the sample: the stop counts (Frequency, made to add up to the 2,223 stops), the crew rows (crew names from the HDPE-TRAIN seed `server/pro-act-backend/scripts/marun-train/train-catalog.ts`), the filled previous window (`&prev=filled`) and the empty state. The default empty previous column is what the seed implies (commissioning, calendar and plan from 17 Oct 2026), not a read. Before screenshot: the baseline above. Live captures at 1440 / 1000 / 390 come with the build.

## Shared

From pages 13–15, reused and not redefined here: the header (eyebrow "Downtime analysis", title "Trends & comparisons"), the band card "Downtime scope" (search fields, unlabelled selects named by their options, "By day" for Trend by, "Include micro-stops", export at the far end), the foot strip, the status badge look (`FigureStatus`), the warning note "Totals are incomplete: …" (`ReportCard`, `SummaryNote`), the card help button, `FigureTile` without ⓘ ("—" + "Not available" + reason) and `tileDrill`, `stopRecordsHref`, the trend card's title naming its measure (`trendTitle`), "View values" with the grain heading and short dates, the class drills "Show what is behind a bar:", `ReportCard` `titleHidden` and `noPeriodText` (page 15), the views row (`ViewRow`, page 14 / 15's downtime views map). Page 13 ruling 19 and ruling 26 left two questions to this page: the carried measure (ruling 5) and the trend drawing (rulings 10, 11).

This page changes pieces others use (said once):

| Piece | File | Also used by |
|---|---|---|
| No zero fill: a class without a figure in a bucket draws no segment and reads "—" in the tooltip | `components/charts/trend-chart.tsx`, `model/trend-rows.ts` | Overview trend (page 13); its help line "until that review its tooltip reads 0 s" changes |
| "Duration · Frequency" as its own component | new `components/metric-toggle.tsx` (moved out of `reason-pareto.tsx`) | Causes › Downtime reasons (same look, same behaviour) |
| `TrendPanel` opt-in `titleHidden` and `onMetric` | `components/trend-panel.tsx` | Overview passes neither: unchanged |
| `SummaryNote` opt-in `omit` (clauses left out) | `components/summary-note.tsx` (page 13) | Overview passes none: unchanged |
| `crewReasonsHref` | `model/downtime-links.ts` | — |
| `trends` joins the downtime views map; no Downtime page has a mode select any more, so `ModeSelect` and the band's `mode` slot go | `model/page-views.ts` (pages 14–15), `downtime-page.tsx`, `downtime-filters-bar.tsx` | All five Downtime pages (no visible change on the others) |
| `previousWindow` names its window "Chosen dates" | `model/downtime-filters.ts` | — |

## What is there today (code)

Code:
- `pages/trends-page.tsx` (`DowntimeTrendsPage`: `comparison` = crew → `CrewComparison`, calendar → `CalendarComparison`, else `TrendPanel`), `pages/page-types.ts`, `model/page-modes.ts` (`DOWNTIME_MODES.trends`: param `comparison`, label "Compare", options Time trend · Crew comparison · Previous-period comparison), `model/page-settings.ts` (scope `period`; bundle on all three; `showTrend` only on Time trend);
- `downtime-page.tsx` (`DowntimeScreen`, `ModeSelect`, header `showStatus` false on the comparison), `components/downtime-header.tsx` (`SnapshotStatus`, `DowntimeExport`), `components/downtime-filters-bar.tsx`, `period-selection-filters.tsx`, `window-preset-select.tsx`, `production-date-range.tsx`, `analysis-navigation/analysis-mode-select.tsx`;
- `components/trend-panel.tsx` (`TrendPanel`, `TrendTable`), `components/charts/trend-chart.tsx`, `model/trend-rows.ts`, `model/bundle-views.ts` (`pageViews`, `trendClasses`, `pageBundleQuery`), `model/class-colours.ts`, `pla-analytics/model/buckets.ts` (`bucketLabel`), `pla-analytics/charts/downtime-trend-bars.tsx` (`legendText`);
- `components/crew-comparison.tsx`, `components/report-card.tsx` (`ReportCard`, `ReportMeta`, `CardBody`), `components/figure-status.tsx`;
- `components/calendar-comparison.tsx` (`CalendarComparison`, `WindowColumn`), `components/figure-tile.tsx`, `model/downtime-filters.ts` (`previousWindow`), `model/kpi-display.ts` (`SUMMARY_TILES`, `tileInfo`, `REASONS`);
- `components/reason-pareto.tsx` (`MetricToggle`, the only control of `metric`), `hooks/use-downtime-filters.ts`.

Server: `v2/reports/downtime-bundle-report.ts`, `downtime-report.ts` (`PLANS`: day, shift, week, month, crew on dimension `none`), `report-sql.ts` (`TIME_GROUPS`, `breakdownGroups` joins the stored breakdown cells, so a bucket or class with no stop sends no group), `domain/kpi/downtime-breakdown.ts` (cells written only where stop time exists).

Data: one `GET /v2/reports/downtime-bundle` for the page (the four class series `<grain>:<metric>:<class>`, or `crew:<metric>`, plus the summary and coverage); on the comparison a second bundle read for the window of the same length before (`previousWindow`).

| Region | Controls and content |
|---|---|
| Header | h1 "Downtime analysis · Trends & comparisons". On Time trend and Crew comparison: badge "Provisional" with an ⓘ "Summary, trend and breakdowns use the same 42 calculation runs · as of …"; none on Previous-period comparison. Right, on all three: "Export period summary" (money roles; disabled with its reason) |
| Tabs | Overview · Stops & timeline · Causes & Pareto · **Trends & comparisons** · Reliability (MTBF/MTTR) |
| Filter row | Units: All; "Compare" (Time trend · Crew comparison · Previous-period comparison, `?comparison=`); Products, Shifts, Crews: All; Schedule class; Window; From / To; "Trend by" (Shift · Day · Week · Month, `?trend=`; Time trend only); checkbox "Micro-stops" (hover "Include micro-stops in the figures"); Revision. Labels above |
| Time trend | Card "Trend by day" with an ⓘ "Buckets use the plant's operational date and shift; stop time is clipped to each bucket."; the "Incomplete data" alert; stacked bars per bucket by class (Planned slate, Unplanned red, External amber, Not classified grey), legend, tooltip; axis "2026-10-17"; a class missing from a bucket is drawn as 0 (tooltip "0 s"); disclosure "Table" (Bucket · Planned · Unplanned · External · Not classified, "—" where the class has no figure). The measure is `metric` (stop time; stop count after "Frequency" on Causes), with no control on this page. Empty "No downtime in this window." |
| Crew comparison | Card "Crew comparison" with an ⓘ "Crew of the shift each period belongs to; periods without a crew rotation are “No crew”."; the alert; table Crew · Downtime (Stops with Frequency) · Share · Periods, "No crew", "Unknown crew"; caption "Downtime by crew"; rows open nothing. Empty "No downtime in this window." |
| Previous-period comparison | Plain section, h2 "Window comparison"; two columns, earlier window left. Each: h3 the window label ("Previous last 30 days" / "Last 30 days"), the bounds "2026-09-13 14:05 – 2026-10-13 14:05", a badge "Approved" or "Provisional" with an ⓘ ("Coverage 98 % · 42 calculation runs · OEE policy v2"), four tiles Total downtime · Stops · Mean completed stop · Scheduled availability, each with an ⓘ (definition; quality and reason when "—"). No incomplete alert, no difference |
| Foot strip | None |
| States | Suspense skeleton; per card or column: loading, refresh, error with Retry |
| Declared plant | Reads as any plant: stop time and counts only, no tonnes |

Baseline (HDPE-TRAIN, admin, 11 Oct – 10 Nov, Time trend by day): 13 bars, 17–29 Oct; 17 Oct holds only Unplanned (tooltip "Planned 0 s", "External 0 s", "Not classified 0 s"); the days before 17 Oct (no plan or calendar: calendar basis on the Overview) and after 29 Oct (no stop time in the bars, or no calculated period) are not on the axis.

By role:
- omid (operator): all three views; no "Export period summary".
- sara (production_accountant): the export, disabled with its reason while drafts are included.
- reza, leila, farid, admin and the other money roles: the export.
- No write action on this page; every role with an operations grant opens it (`canViewOperations`); the server limits units to the caller's scope.

### Items hidden today

- The trend's values ("Table").
- What the buckets are (trend ⓘ), what a crew is (crew ⓘ), each comparison figure's definition and "—" reason (8 tile ⓘ), coverage, runs and policy (header ⓘ; one ⓘ per comparison column).
- The measure: chosen only on Causes & Pareto › Downtime reasons.
- That the earlier window's coverage is incomplete: only "Coverage n %" behind its ⓘ.
- Trend by on Crew and Previous-period (by design: not used there); the export for operators (role gate).

### Repetitive text

- "Downtime analysis" in the h1 beside the selected tab (page 13 ruling 1).
- "Compare" over options that name themselves; the card title "Crew comparison" under "Compare: Crew comparison"; "Trend by day" under "Trend by: Day".
- The chosen window's label "Last 30 days" again as a column heading under the band's "Last 30 days".
- The "Incomplete data" sentence (page 13 ruling 11).
- "Micro-stops" with "Include micro-stops in the figures" on hover (page 13).

### Defects found while reading

1. A class without stop time in a drawn bucket is drawn as 0 (`Number(row.values[c] ?? 0)`): the tooltip says "Planned: 0 s" where the server sent no figure, while the values table says "—" for the same cell (downtime-sme G11; design system §13.2 rule 11; plan.md §13 item 7).
2. Buckets without figures leave the categorical axis: HDPE-TRAIN's 30-day window draws 13 days, and days with no stop time look the same as days with no calculated period (design system §13.2 rule 11). The server sends neither apart (`breakdownGroups` returns only buckets with stop time).
3. The measure follows Causes & Pareto's "Duration · Frequency" with no control here: after "Frequency" there, the trend shows stop counts under "Trend by day" and the crew table "Stops", and the reader must go back to Causes to switch (page 13 defect 1).
4. "Previous last 30 days" (built as `Previous ${windowLabel.toLowerCase()}`; "Previous chosen dates" for chosen dates), and both columns print instants ("2026-09-13 14:05 – 2026-10-13 14:05") instead of production days.
5. The comparison shows no incomplete warning: a half-calculated window compares like a full one; coverage sits only behind each column's ⓘ (`dataStateOf(query)` without `isIncomplete`).
6. A column with no calculated period (HDPE-TRAIN's previous window: its calendar and plan start 17 Oct) reads "Approved" (`isProvisional` false) above four "—" tiles whose reasons sit in ⓘ.
7. Crew rows, comparison tiles and trend bars open nothing (downtime-sme invariant 16).
8. One view, two names: "Previous-period comparison" (option) and "Window comparison" (card).
9. Unplanned is drawn in the status red as a series colour (downtime-sme red flag; kept under D4-C, ruling 23).

## What goes

| # | Thing | Where its content goes |
|---|---|---|
| 2 | The "Compare" select and its label | A row of views under the tab row, same options and `?comparison=` (ruling 1) |
| 3 | The band's mode slot (`ModeSelect`) | Nothing: no Downtime page has a mode select after this page (ruling 3) |
| 5 | The header badge and its ⓘ; the two column ⓘ | A status badge on the trend or crew card, one per comparison column; runs, policy, coverage, as-of in each help's "Data basis" (rulings 6, 9) |
| 6 | "Incomplete data" alerts | Page 13's one warning note (ruling 8) |
| 7 | Trend ⓘ, crew ⓘ, 8 comparison tile ⓘ | One help button per card (ruling 9) |
| 9 | Visible card titles "Trend by day", "Crew comparison", "Window comparison" | Screen-reader headings; one name "Previous-period comparison" (ruling 4) |
| 8 | The 0 drawn for a class without a figure | No segment; "—" in the tooltip (ruling 10) |
| 12 | "Previous last 30 days", "Last 30 days" and the instants under them | "Previous window · 13 Sep – 12 Oct 2026" and "This window" (ruling 15) |

## What moves or changes look

| # | Thing | From → to |
|---|---|---|
| 1 | Header | "Downtime analysis · Trends & comparisons" → eyebrow + "Trends & comparisons" (page 13) |
| 3 | Filters | Loose labelled row → page 13's band; "By day" on Time trend only; export at the far end on all three views (ruling 2) |
| 4 | Measure | Only on Causes → "Duration · Frequency" on the trend card and the crew card; crew caption "Downtime by crew" / "Stops by crew" (rulings 5, 19) |
| 5 | Status | Header badge → card badge (trend, crew), one per comparison column, tone + glyph + word; none on a column with no calculation run (rulings 6, 7) |
| 6 | Comparison coverage | ⓘ only → a note per column: "Totals are incomplete: 98 % of periods calculated (1 period missing); 40 periods in this window: No approved plan covers this period · Plans ↗; data covers 5 % of the window." (ruling 8) |
| 10 | Crew rows | No link → the crew name opens Causes & Pareto › Downtime reasons for that crew; "No crew" says why (ruling 13) |
| 11 | Comparison tiles | ⓘ and no link → "Stop records ↗" with the column's window; "—" with "Not available" and the reason on screen (ruling 14) |
| 13 | A column with no calculated period | "Approved" + four "—" → "No calculated period in this window.", no badge (rulings 7, 16) |
| 14 | Trend and crew empty | "No downtime in this window." always → "No calculated period in this window." when nothing is calculated (ruling 18) |
| 15 | Foot strip | None → "13 Oct – 11 Nov 2026" and "Next: Crew comparison →" → "Next: Previous-period comparison →" → "Next: Reliability (MTBF/MTTR) →" (ruling 20) |

## What stays

- The three views, their order, labels, default (Time trend) and URL values (`comparison` = `crew`, `calendar`); the band's filters, scope (`period`), options, defaults and URL parameters; Trend by only on Time trend.
- One bundle request per page and the second read for the earlier window; every query key; `metric` and `trend` carried between pages as today.
- Time trend: the stacked bars, the four classes as separate series, class colours (D4-C), legend, the categorical axis (ruling 11), the lazy chunk; "View values"; the class drills; grains By shift · By day · By week · By month, plant weeks (Saturday on HDPE-TRAIN) and plant months.
- Crew comparison: Crew · Downtime (Stops) · Share · Periods, "No crew", "Unknown crew", the server order and shares.
- Previous-period comparison: two columns, earlier left, the four figures in today's order, each side its own approval, the same filters on both sides, no difference.
- "Export period summary": money roles, the chosen window's snapshot, both disabled reasons, the toast.
- No business number in the browser: the stack draws server values, nothing is summed; no write on render.
- Role gates, declared-plant behaviour, routes, the tab row, sizes and density (D2-2).
- Test ids read by tests and specs: `downtime-view-trends`, `downtime-trend`, `#downtime-trend`, `trend-chart`, `crew-comparison`, `crew-row`, `calendar-comparison`, `kpi-<metric>`, `kpi-value`, `figure-status`, `snapshot-runs` (with `data-run-ids`), `downtime-export`.

## Rulings (D12: recommended options taken)

1. **Ruling: "Compare" becomes a row of three views — Time trend · Crew comparison · Previous-period comparison — under the tab row, with today's `?comparison=` values (Time trend default and left out of the URL; `crew`; `calendar`), labels and order; it reuses `ViewRow` (label "Trends & comparisons views") and adds `trends` to the downtime views map pages 14 and 15 create.** — Three distinct questions (how stop time moves over time, which crew carries it, how this window compares with the one before), the owner's rule for tabs; pages 14 and 15 did the same. — Cost if wrong: one row of links; a select again is one component swap.
2. **Ruling: the band is page 13's period band without a mode select: Units, Products, Shifts, Crews, Schedule class, the window and its dates, "By day" (Time trend only, as today), "Include micro-stops", Revision; "Export period summary" at the far end on all three views (each has the page snapshot), money roles, page 13's two disabled reasons.** — Page 13 rulings 3–7; the band must not offer a filter the figures ignore (page-checks). — Cost if wrong: none.
3. **Ruling: with this page no Downtime page keeps a mode select, so `ModeSelect` and the band's `mode` slot are removed; `analysis-navigation/analysis-mode-select.tsx` then has no caller and is left in place, flagged for the owner (files are not deleted without asking).** — No unused code (CLAUDE.md); owner rule on deleting files. — Cost if wrong: one unused file until the owner says.
4. **Ruling: the three card titles become screen-reader headings: the trend's "Downtime by day" / "Stops by day" (page 13's `trendTitle`; it stays visible on the Overview), "Crew comparison", and "Previous-period comparison", which replaces "Window comparison" so the view has one name.** — Each fact once: the views row, "By day" in the band and the measure toggle say them (pages 14, 15 ruling 5); one name per thing. — Cost if wrong: cards without a visible heading; one prop brings it back.
5. **Ruling: "Duration · Frequency" (Causes' toggle, moved to `components/metric-toggle.tsx` and reused, not copied) sits in the actions of the trend card and the crew card on this page and writes `metric=` as today; the Previous-period comparison needs none (its four figures hold both). `TrendPanel` shows it only when given `onMetric`, so the Overview's trend keeps page 13 ruling 19 (it follows the carried measure, its title names it).** — Defect 3 and page 13 ruling 19's question; downtime-sme M1 (each figure states its unit and basis, here changeable where it is shown); the control and its URL exist, nothing new is built. Whether the Overview's trend should get the toggle too is an open point (one prop), not taken here because it would change page 13's approved card. — Cost if wrong: one toggle on two cards.
6. **Ruling: one status badge per figure set, page 13's look (tone, glyph, word): the snapshot's badge on the trend card or the crew card (page 13 ruling 8, the page's first snapshot card, so neither passes `sharedStatus`); on the comparison one badge per column, each its own read; none under "Approved only". Runs, policy, coverage and as-of move into each card's help "Data basis" (both windows on the comparison).** — D6 ("Provisional once, as the card's badge"), downtime-sme invariant 14 (once per figure set), D10. — Cost if wrong: none.
7. **Ruling: a comparison column whose read has no calculation run (`calculationRunIds` empty) shows no badge.** — Defect 6: approval of nothing reads as "Approved" (design system §13.2 rule 8, no data no verdict). The rule is the server's field, not a figure. — Cost if wrong: a column with no run carries no status word; its message says why.
8. **Ruling: the trend card and the crew card carry page 13's warning note with the calendar clause. Each comparison column carries one note built from page 13's `SummaryNote` with the clauses that qualify its four figures: the share calculated with the missing count, the periods no approved plan covers (with "Plans ↗" for analysis roles) and "data covers n % of the window"; the calendar and unclassified clauses are left out (`omit`), because the calendar basis is the Overview's and these four figures are not split by class.** — Defect 5; downtime-sme C5, S7 and invariant 10 (data coverage shown wherever Scheduled availability is); pla-sme invariant 20 (warnings stay on screen); page 13 ruling 11's wording. The no-plan and coverage clauses are new on this card (ask, taken). — Cost if wrong: up to three clauses per column.
9. **Ruling: one help button per card (D10):**
    - Time trend: What it shows · How the figures fit together · Figures · Where the figures lead · When figures are missing · Data basis (page 13's `trendHelp`, with this page's lines: the measure toggle, the gap rule, the axis rule, no drill per bar);
    - Crew comparison: What it shows · How the figures fit together · Figures · Where the rows lead · When figures are missing · Data basis;
    - Previous-period comparison: What it shows · How the figures fit together · Figures · Where the figures lead · When figures are missing · Data basis (both windows).

    Every ⓘ text goes in word for word; definitions from `kpi-display.ts`; no figure the screen does not show. — D10; downtime-sme invariants 6, 9, 11. — Cost if wrong: long dialogs; nothing else moves.
10. **Ruling (downtime-sme G11, ask, taken): a class without a figure in a drawn bucket draws no segment and reads "—" in the tooltip, as "View values" already does; it is never drawn or told as 0. Shared: the Overview's trend changes too, and page 13's trend help drops "until that review its tooltip reads 0 s".** — Downtime-sme invariant 13 and red flag "trend bucket with no data drawn as 0"; design system §13.2 rule 11; the server sends no group where a class has no stop time, so 0 is a figure the browser made up; the PLA dashboard's downtime chart already leaves a missing class undrawn (`downtime-trend-bars.tsx`). A data-presentation fix, not a restyle: bars, colours and axes stay. — Cost if wrong: some tooltip lines read "—" instead of "0 s".
11. **Ruling: the categorical axis stays: buckets without figures are not drawn and not on the axis; the help says so ("no stop time, or no calculated period; the window can look shorter"). A time-scale axis waits for a chart pass with the owner, together with PLA trends (page 4 ruling 16), and needs a per-bucket coverage from the server (out of scope).** — Charts keep their design (owner rule, D4-C). A time scale today would draw a day with no calculated period exactly like a day with no stop time, an empty slot that reads as health, because the server sends neither apart (defect 2). — Cost if wrong: HDPE-TRAIN's 30-day window draws 13 days until the chart pass.
12. **Ruling: no drill per bar; page 13's class drills ("Show what is behind a bar: Planned · Unplanned · External · Not classified", each to Stop records with that class for the whole window) are the chart's drills here too, and the help says a bar's own bucket opens nothing (a day can be opened with chosen dates in the band).** — Page 4 ruling 8: a bucket's bounds need shift times, plant weeks and plant months the browser does not have; the server sends only bucket keys. Bucket bounds in the trend groups are flagged as a backend item. — Cost if wrong: a reader wanting one day's stops narrows the band to that day first.
13. **Ruling (ask, taken): a crew name opens Causes & Pareto › Downtime reasons with that crew added to the band (`/downtime/causes?analysis=reasons&crews=<id>` with the same units, window, products, shifts, schedule class, micro-stops, revision and measure; new `crewReasonsHref`); "Unknown crew" links the same way (it has an id); "No crew" has no link and reads "Periods without a crew rotation: no filter for them".** — Owner rule and downtime-sme invariant 16; no stop list filters by crew (the Event Hub has no crew filter), and Causes' reasons apply crews (period scope), from the same allocation, so the reasons add up to the crew's figure; each reason then lists its stops. — Cost if wrong: the target is a breakdown, two clicks from the stops; the help says so.
14. **Ruling: the comparison tiles become page 13's `FigureTile` (no ⓘ; "—" with "Not available" and the reason under the tile) and drill with `tileDrill`: "Stop records ↗" for all four, each column with its own window (the earlier column with its chosen dates).** — Owner rule and invariant 16; page 13 rulings 14 and 16 (same figures, same targets). — Cost if wrong: the list carries units, window and class, not products, shifts, crews or micro-stops, and lists stops overlapping the window; the help says so.
15. **Ruling: the columns are headed "Previous window" with its production days ("13 Sep – 12 Oct 2026", the foot strip's formatter) and "This window" (its dates are in the band and the foot strip); `previousWindow` names its window "Chosen dates", so no "Previous last 30 days" is built and the earlier column's drill opens Stop records on chosen dates.** — Defect 4; owner date rule; each fact once. — Cost if wrong: the right column carries no dates of its own.
16. **Ruling: a column with no calculated period (`coverage.ratio` 0, or no calculation run) shows one message "No calculated period in this window." in place of its four "—" tiles, as the Overview summary (page 13 ruling 17).** — Downtime-sme S6; design system §13.2 rule 12. HDPE-TRAIN's default previous window shows it. — Cost if wrong: a word change.
17. **Ruling: no difference column or delta is added.** — The server sends none and the browser never computes a business number (invariant 20); the help says the columns are compared side by side. — Cost if wrong: a reader subtracts; a server delta would be the owner's call.
18. **Ruling: the trend card and the crew card say "No calculated period in this window." when nothing is calculated (page 15's `noPeriodText`), and keep "No downtime in this window." otherwise.** — Page 13 ruling 25, page 15 ruling 18. — Cost if wrong: a word change.
19. **Ruling: the crew table keeps its columns (Crew · Downtime or Stops · Share · Periods); its caption follows the measure ("Downtime by crew" / "Stops by crew"); no per-period average is added.** — M1; the Periods column lets a reader weigh a crew that worked more periods, and an average would be a browser-made figure. — Cost if wrong: none.
20. **Ruling: the foot strip (page 13 ruling 2) steps through the views, then the next tab: "Next: Crew comparison →", "Next: Previous-period comparison →", "Next: Reliability (MTBF/MTTR) →".** — Pages 14 and 15 (`PlaFootStrip views`). — Cost if wrong: none.
21. **Ruling: the micro-stop threshold value is not printed; the helps name its source (the unit's OEE policy, per unit and asset class; process trips never micro-stops) and say the trend and crew figures leave micro-stops out unless "Include micro-stops" is ticked, while the comparison's Total downtime always holds them and Stops never does.** — Downtime-sme G4, G9, invariant 11; page 13 ruling 27. — Cost if wrong: a reader asks for the number; Configuration holds it.
22. **Ruling: no filter-reset button in the empty states; the band sits right above.** — Nothing added; page 13 ruling 28. — Cost if wrong: one button later.
23. **Ruling: the trend chart keeps its design and colours (Unplanned keeps today's red); the class word is in the legend and the tooltip.** — D4-C. The skill's red flag "status red as a series colour" is recorded for an owner chart pass, as pages 14 and 15. — Cost if wrong: Unplanned keeps a status colour.
24. **Ruling: "By shift" stays on day-grain plants, where its buckets read as days.** — Page 4 ruling 21; nothing removed. — Cost if wrong: on a day-grain unit "By shift" equals "By day".
25. **Ruling: role gates stay: the export for money roles; every operations role reads all three views and follows every drill; no write action on this page.** — Downtime-sme invariant 21. — Cost if wrong: none.
