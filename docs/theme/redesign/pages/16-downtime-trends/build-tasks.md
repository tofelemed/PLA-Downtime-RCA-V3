# Build tasks — page 16 (Trends & comparisons, `/downtime/trends`)

Approved under D12: rulings 1–25 in `what-goes-what-stays.md`, SME check in `sme-check.md`.

Rules:
- Test first.
- Files ≤ 400 lines (hard stop 500), components ≤ 150 lines, functions ≤ 40 lines, ≤ 4 parameters.
- Tokens only; no hex, no px font sizes. The chart keeps its fills (`CLASS_COLOURS`, D4-C, ruling 23).
- Nothing added or removed beyond the rulings. No file is deleted (`analysis-mode-select.tsx` stays, ruling 3).
- No business number in the browser: every figure is the bundle's string, formatted only. The stack draws the server's values; a missing class is `null`, never summed or filled (`downtime-hygiene.test.ts` forbids `.reduce(`). The production-day range of the earlier window is formatting of its bounds (`plantDaysOf`), not a figure.
- Every request and query key stays as it is (`pageBundleQuery`, the earlier window's `pageBundleQuery(previous, 'trends', 'calendar')`); the URL keeps `comparison`, `metric`, `trend` and every band parameter.
- Run Vitest from `D:/` (uppercase), by folder.
- Tick each task when its tests pass.

## Depends on

- **Page 13 build**: `DowntimeHeader({ title })`, the band (`PageBand` "Downtime scope", `end` slot, `BandSelect` "By day"), `downtime-export.tsx`, `PlaFootStrip` with `scope: { from, to }` and `testId="downtime-foot-strip"`, `FigureStatus` as a status badge with `approvedOnly`, `ReportCard` `help` / `status` / `sharedStatus` / `incompleteExtra` and its warning note, `status` passed by `trends-page.tsx` to `TrendPanel` / `CrewComparison`, `FigureTile` without ⓘ and with `drill`, `tileDrill`, `stopRecordsHref`, `SummaryNote`, `trendTitle` / `trendHelp` (`model/trend-help.ts`), `ChartDrills` under the trend, "View values" with the grain heading and `bucketLabel(..., { style: 'short' })`.
- **Page 14 / 15 builds**: the downtime views map (page 15: `model/page-views.ts` `downtimeViewsOf`; page 14 calls it `DOWNTIME_VIEWS` in `page-modes.ts`; whichever is built first sets the name and the other two pages extend the same map), `ViewRow` under `AnalysisPageNav` in `downtime-page.tsx`, `PlaFootStrip views`, `ReportCard titleHidden`, `model/empty-text.ts` (`noPeriodText`), `downtime-links.ts` with its analysis-context helper.
- **Page 3 / 4 builds** (committed): `ViewRow`, `resolveView`, `nextViewMode`, `viewHref`, `plantDaysOf`, `useProductionDayStart`.
- Page 16 is built after pages 13–15 are committed; it edits their files on top of them, never a copy.

## Files to change

| File | Lines now (after pages 13–15) → est. | Change |
|---|---:|---|
| `src/features/downtime-analysis/model/page-views.ts` (pages 14–15) | ~25 → ~30 | Add `trends → { param: 'comparison', options: DOWNTIME_MODES.trends.options, label: 'Trends & comparisons views' }` (labels and values unchanged) (ruling 1) |
| `src/features/downtime-analysis/downtime-page.tsx` | ~110 → ~100 | Every page with a mode now has views: remove `ModeSelect`, the `AnalysisModeSelect` import and the band's `mode` prop; the header's `showStatus` argument goes with page 13's header (ruling 3). `DowntimeScreen` and `useDowntimeScreen` stay ≤ 40 lines |
| `src/features/downtime-analysis/components/downtime-filters-bar.tsx` | ~115 → ~110 | Drop the `mode` prop and slot (no caller left) (ruling 3). Trend by stays behind `showTrend` (ruling 2) |
| `src/features/downtime-analysis/pages/trends-page.tsx` | ~20 → ~45 | `mode = resolveView(views.options, params.get('comparison'))`; Time trend: `TrendPanel filters bundle views status titleHidden onMetric={(metric) => onChange({ metric })}`; Crew: `CrewComparison filters bundle views status onMetric`; Previous: `CalendarComparison filters bundle`. Test id `downtime-view-trends` kept |
| `src/features/downtime-analysis/components/metric-toggle.tsx` (new) | — → ~20 | `MetricToggle` moved out of `reason-pareto.tsx` as is (`ToggleGroup` "Measure", Duration · Frequency) (ruling 5) |
| `src/features/downtime-analysis/components/reason-pareto.tsx` | ~95 → ~87 | Imports `MetricToggle`; the local copy goes. No visible change |
| `src/features/downtime-analysis/components/trend-panel.tsx` | ~100 → ~112 | Opt-in props `titleHidden?: boolean` (passed to `ReportCard`) and `onMetric?: (m: DowntimeMetric) => void` (renders `MetricToggle` in `actions` when given) (rulings 4, 5); `emptyText` through `noPeriodText` (ruling 18); `help={trendHelp({ basis, onTrends: Boolean(onMetric) })}`. Move `TrendTable` to `trend-table.tsx` if the component passes 150 lines |
| `src/features/downtime-analysis/model/trend-rows.ts` | 31 → ~50 | New `trendPoints(rows, classes)`: one point per row, `Number(value)` where the server sent a value, `null` where it sent none (never 0); new `tooltipValue(value, format)`: `null` / `undefined` → "—", else `format(value)` (ruling 10) |
| `src/features/downtime-analysis/components/charts/trend-chart.tsx` | 47 → ~50 | `data = trendPoints(rows, classes)`; `Tooltip filterNull={false} formatter={(v) => tooltipValue(v, format)}` so a class without a figure reads "—" (ruling 10). Bars, colours, axes, legend, caption unchanged (rulings 11, 23). **Shared:** the Overview's trend changes the same way |
| `src/features/downtime-analysis/model/trend-help.ts` (page 13) | ~70 → ~100 | "When figures are missing": "A class without figures that day — no segment, and “—” in the tooltip and in View values: the server sends no value, and it is never drawn as 0" (replaces "until that review its tooltip reads 0 s", shared with the Overview) and "A day without figures — … the axis lists only days with figures …" (ruling 11); with `onTrends`: the measure line ("Duration · Frequency here also sets …"), "Frequency" line, "A bar — opens nothing on its own …" (ruling 12), the micro-stop source (ruling 21). Texts as `sample.html` `&help=trend` |
| `src/features/downtime-analysis/components/crew-comparison.tsx` | ~44 → ~75 | Props `filters`, `onMetric`, `status`. `ReportCard titleHidden title="Crew comparison" status help={crewHelp({ basis })} actions={<MetricToggle …/>}` and no `info` (rulings 4–6, 9); caption `isCount ? 'Stops by crew' : 'Downtime by crew'` (ruling 19); the Crew cell: `group.key` → `Link to={crewReasonsHref(filters, group.key)}` (primary, underline) with the label or "Unknown crew", `null` → "No crew" + hint "Periods without a crew rotation: no filter for them" (ruling 13); `emptyText` through `noPeriodText` (ruling 18). Test ids `crew-comparison`, `crew-row` kept |
| `src/features/downtime-analysis/model/crew-help.ts` (new) | — → ~60 | `crewHelp({ basis })` → `CardHelpContent`, title "About Crew comparison", parts What it shows · How the figures fit together · Figures · Where the rows lead · When figures are missing · Data basis; "How" opens with today's crew `info` word for word (`sample.html` `&help=crew`) |
| `src/features/downtime-analysis/components/calendar-comparison.tsx` | 69 → ~55 | Card: `h2` "Previous-period comparison" `sr-only` (was "Window comparison"), `CardHelp cardTitle="Previous-period comparison" content={comparisonHelp(…)}` at the top right (rulings 4, 9); two `WindowColumn`s, earlier left; `WindowColumn` leaves the file. Test id `calendar-comparison` kept |
| `src/features/downtime-analysis/components/window-column.tsx` (new) | — → ~80 | `WindowColumn({ side: 'previous' \| 'this', filters, query, response })`: `h3` "Previous window" + `formatShortDateRange(plantDaysOf(filters, tz, dayStart))` (previous only) or "This window" (ruling 15); the status badge (`FigureStatus provisional approvedOnly`) only when `response.data.calculationRunIds.length > 0` (rulings 6, 7); `SummaryNote response omit={['calendar', 'unclassified']}` (ruling 8); when `coverage.ratio === 0` or no run: `CardEmpty` "No calculated period in this window." instead of the tiles (ruling 16); else `KpiTileRow` of `FigureTile spec view drill={tileDrill(metric, filters)}` in today's order (ruling 14); `DataState` loading / error / Retry as today |
| `src/features/downtime-analysis/model/comparison-help.ts` (new) | — → ~85 | `comparisonHelp({ previousBasis, thisBasis })` → title "About Previous-period comparison", parts What it shows · How the figures fit together · Figures (the four `SUMMARY_TILES` notes, never retyped) · Where the figures lead · When figures are missing · Data basis ("Previous window: …" / "no calculation run"; "This window: …"; "Export period summary exports this window") (`sample.html` `&help=previous`) |
| `src/features/downtime-analysis/components/summary-note.tsx` (page 13) | ~60 → ~66 | Opt-in `omit?: readonly ('calendar' \| 'unclassified')[]`; the Overview passes none (ruling 8) |
| `src/features/downtime-analysis/model/downtime-links.ts` | ~85 → ~100 | `crewReasonsHref(filters, crewId)` → `/downtime/causes?` + `toSearchParams({ ...filters, crewIds: [crewId], reasonPath: [] })` + `analysis=reasons` (units, window, products, shifts, class, micro, revision and metric kept) (ruling 13) |
| `src/features/downtime-analysis/model/downtime-filters.ts` | 179 → 179 | `previousWindow` sets `windowLabel: 'Chosen dates'` (was `Previous ${…}`), so the earlier column's drill opens Stop records on chosen dates (ruling 15) |

Largest touched file after the build: `downtime-filters.ts` at 179 lines; every component stays under 150 lines. `page-modes.ts`, `bundle-views.ts`, `report-card.tsx`, `figure-tile.tsx`, `page-settings.ts`, `view-row.tsx` and `pla-foot-strip.tsx` are not changed.

## Tests to write first

G1 — `src/features/downtime-analysis/page16-trends.test.tsx` (new; `DowntimeAnalysisPage` at `/downtime/trends`, set up like `downtime-cleanup.test.tsx`; auth through `@/test/acting-user`; the bundle fixture holds `day:duration:<class>` views with 17 Oct only in `unplanned` and 18 Oct in all four, `day:frequency:<class>`, `crew:duration` / `crew:frequency` (c1 "Crew A", c3 "Crew C", key `null`), the summary of page 13's figures, coverage 0.98 with 1 missing, `dataCoverage` with unknown state time and 40 no-plan periods; the earlier-window read (other `from`) answers `calculationRunIds: []`, or a filled approved response per test)
- `views row instead of Compare`: nav "Trends & comparisons views" with links "Time trend" (`aria-current="page"`), "Crew comparison" (href `comparison=crew`), "Previous-period comparison" (href `comparison=calendar`); no element labelled "Compare"; no `#analysis-comparison`.
- `band per view`: group "Downtime scope" holds no mode select; select "Trend by" present on Time trend only; `downtime-export` is the band's last control on all three views for a money role, absent for `actAs('operator')`.
- `titles for screen readers, one help button per card`: headings "Downtime by day", "Crew comparison", "Previous-period comparison" have `sr-only`; per view exactly one `/^About this card: /` button; no "Window comparison", no "About Trend by day", no "About Crew comparison", no `/^About (Provisional|Approved) figures/` button.
- `measure on the cards`: radio "Duration" checked on the trend card; clicking "Frequency" writes `metric=frequency` and keeps `comparison` and the band's parameters; the heading becomes "Stops by day"; on `comparison=crew&metric=frequency` the column header "Stops" and caption "Stops by crew"; no radio "Duration" on `comparison=calendar`.
- `one badge, one note`: on Time trend one `figure-status` "Provisional" inside the trend card and one `snapshot-incomplete` containing "98 % of periods calculated (1 period missing)" and "calendar basis in the Downtime summary"; with `approved=1` and a non-provisional bundle no badge.
- `crew rows drill`: the "Crew A" `crew-row` is a link to `/downtime/causes` with `analysis=reasons`, `crews=c1`, `units=u1`, the window, and `products=p1` / `class=planned` when the URL holds them; the `null` row reads "No crew" with "Periods without a crew rotation: no filter for them" and no link.
- `previous window empty`: with `comparison=calendar` the earlier column (aria-label "Previous window") shows "Previous window", its production-day range, "No calculated period in this window.", no `figure-status` and no `kpi-downtime_total`; no text "Previous last".
- `this window`: the column "This window" holds one `figure-status` "Provisional", one note with "98 % of periods calculated (1 period missing)", `data-coverage-no-plan` "40 periods in this window", `data-coverage` "data covers"; no "calendar basis" and no "not classed planned or unplanned" in it; `kpi-downtime_total` link "Stop records ↗" to `/downtime/stops` with this window's `window=30d`.
- `previous window filled`: an approved earlier response → its column shows `figure-status` "Approved" (`data-tone="success"`), no note, and its `kpi-stop_count` link carries the earlier `from` / `to` and `window=Chosen+dates`.
- `nothing calculated`: coverage ratio 0 → the trend card and the crew card read "No calculated period in this window."; coverage 1 with no groups → "No downtime in this window.".
- `foot strip`: `downtime-foot-strip` reads the window once and links "Next: Crew comparison →", then "Next: Previous-period comparison →" on `comparison=crew`, then "Next: Reliability (MTBF/MTTR) →" on `comparison=calendar`, each keeping `units` and the window.

G2 — `src/features/downtime-analysis/model/trend-rows.test.ts` (new)
- `trendPoints leaves a missing class null`: rows `{ key: '2026-10-17', values: { unplanned: '5400' } }` with four classes → `{ planned: null, unplanned: 5400, external: null, unknown: null }`; an explicit server `'0'` stays `0`.
- `tooltipValue`: `null` → "—", `undefined` → "—", `5400` with `formatDuration` → "1 h 30 min".
- `trendRows` unchanged (existing cases in `downtime-model.test.ts` still pass).

G3 — `src/features/downtime-analysis/model/downtime-links.test.ts` (extend pages 13 and 15)
- `crewReasonsHref`: path `/downtime/causes`; `analysis=reasons`; `crews=c1` replacing any band crews; units, `window=30d` (or `from` / `to` for chosen dates), `products`, `class`, `micro`, `approved`, `metric` kept; no `reasons`.

G4 — help models: `trend-help.test.ts` (extend page 13's), `crew-help.test.ts`, `comparison-help.test.ts` (new)
- `parts in order` for each card (ruling 9).
- `trend`: contains "never drawn as 0", "the axis lists only days with figures", "Opens nothing on its own", "Total downtime minus Micro-stops", "per unit and asset class", "process trips"; with `onTrends` "Duration · Frequency here also sets"; no "0 s", no "60 s", no "until that review".
- `crew`: today's crew `info` verbatim; "Causes & Pareto › Downtime reasons", "No stop list filters by crew yet", "read the two together".
- `comparison`: the four `SUMMARY_TILES` notes verbatim; "nothing is subtracted", "no status", "Export period summary exports this window"; "Previous window: no calculation run" when the earlier read has no run.

G5 — `src/features/downtime-analysis/components/window-column.test.tsx` (new)
- `no run: message, no badge`; `provisional: warning badge`; `approvedOnly and not provisional: no badge`; `previous heading carries its production days` (bounds 2026-09-13T02:30Z – 2026-10-13T02:30Z, 06:00 Asia/Tehran → "13 Sep – 12 Oct 2026"); `this heading carries none`; `note leaves out the calendar and unclassified clauses`; `tiles drill with the column's filters`.

G6 — `src/features/downtime-analysis/model/page-modes.test.ts` (page 15's) and `downtime-model.test.ts` (extend)
- `downtimeViewsOf('trends')` → param `comparison`, values `['trend', 'crew', 'calendar']`, labels unchanged; `resolveView(options, null)` → `trend`.
- `previousWindow(filters).windowLabel` → "Chosen dates"; bounds unchanged.

## Existing tests to update

| Test | Change |
|---|---|
| `src/features/downtime-analysis/downtime-cleanup.test.tsx` (filter-row test, lines 101–117 as page 13 leaves it) | Drop `analysis-comparison` from the order and "Compare" from the label list; the rest as page 13 sets it |
| `src/features/downtime-analysis/downtime-cleanup.test.tsx` (Trends block, lines 221–245) | Crew: "About Crew comparison" → "About this card: Crew comparison". Previous: `report-meta` ×2 → one `figure-status` per column that has a run (the fixture's earlier window is approved with runs: "Approved", the chosen "Provisional"); `snapshot-runs` still absent; `kpi-downtime_total` ×2; "Union of stop time" still not on the page. Time trend: the badge sits in the trend card (page 13's `snapshot-runs` placement) |
| `src/features/analysis-navigation/analysis-page-flows.test.tsx` (lines 130–138) | `findByLabelText('Compare')` with value `crew` → the views row link "Crew comparison" with `aria-current="page"`; the class change still keeps `comparison=crew` |
| `src/features/downtime-analysis/downtime-round3.test.tsx` (N4) | Unchanged: its rows send `planned: '0'` explicitly, which stays drawn as 0; run it |
| Page 13's `page13-overview.test.tsx` / `trend-help.test.ts` | The trend help no longer says "until that review its tooltip reads 0 s"; assert "never drawn as 0" instead |
| Causes tests (`page15-causes.test.tsx`, `downtime-cleanup` Causes block) | Unchanged; run them (`MetricToggle` moved) |
| `e2e/downtime-analysis-an01.spec.ts` (lines 111, 141), `e2e/personas/manager-6-analytics.spec.ts` (line 100) | Already stale since the five-page split (they expect the crew comparison on `/downtime`): open `/downtime/trends?comparison=crew` with the same params; `crew-comparison` keeps its test id; the heading "Downtime by shift" is now `sr-only` on Trends (still found by role). Fixture-world spec; the persona run needs the owner's go |
| `src/features/downtime-analysis/downtime-hygiene.test.ts` | Unchanged; run it (no `.reduce(`, no Recharts outside `components/charts`) |

## Shared pieces reused (no copies)

- `ViewRow`, `resolveView`, `nextViewMode`, `viewHref`, `PlaFootStrip` (`views`), `PageBand`, `ObjectSearchSelect`, `BandSelect`.
- `CardHelp` / `CardHelpContent`, `WarningNote`, `SummaryNote`, `FigureStatus` (status badge), `StatusBadge`, `toneIcon`, `ReportCard` (`help`, `status`, `titleHidden`, `actions`), `CardEmpty`, `DataState`, `dataStateOf`.
- `FigureTile`, `KpiTileRow`, `tileDrill`, `stopRecordsHref`, `noPeriodText`, `snapshotNoteText`, `snapshotBasisText`, `trendTitle`, `trendHelp`, `ChartDrills`, `bucketLabel` (short), `plantDaysOf`, `useProductionDayStart`, `formatShortDateRange`, `useCalendarPreference`.
- `MetricToggle` (moved, one copy), `previousWindow`, `pageBundleQuery`, `useDowntimeBundle`, `toSearchParams`, `DurationText`, `formatCount`, `formatRatio`, `useCapabilities`.

Shared changes, said once (owner rule "change everywhere and say so"):
- Overview: its trend draws no segment and "—" for a class without a figure; its help line changes. Nothing else (no toggle, title visible, `SummaryNote` without `omit`).
- Causes › Downtime reasons: `MetricToggle` comes from its own file; same look and behaviour.
- All five Downtime pages: the band no longer has a mode slot (none uses it after this page); `analysis-mode-select.tsx` has no caller.

## Out of scope — needs the backend, another page or the owner (flagged, not built)

- **Per-bucket coverage in the trend views** (periods calculated and expected per bucket): needed to hatch uncalculated buckets on a time-scale axis (design system §13.2 rule 11). With PLA trends (page 4 ruling 16), one chart pass the owner opens (ruling 11).
- **Bucket bounds in the trend groups** (`from` / `to` per key): would let a bar open its own bucket's stops (ruling 12; page 4 ruling 8).
- **A crew filter on stop lists** (Event Hub, Stop records): would let a crew row open its stops (ruling 13); page 29 decides the shared list's filters.
- **A server difference between the windows**, if the owner wants a delta column (ruling 17).
- **Overview trend toggle**: one prop (`onMetric`) gives the Overview's trend the measure toggle; it changes page 13's approved card, so it is the owner's call (ruling 5).
- **`analysis-navigation/analysis-mode-select.tsx`** has no caller after this page; deleting it needs the owner's go (ruling 3).
- **Status red as the Unplanned series colour**: owner chart pass (D4-C, ruling 23).
- **Records outside this folder** at the records step: `word-changes.md`, `changes-tracker.md`, the `page-order.md` tick; `.claude/Skills/downtime-sme/references/page-checks.md` §16 (gap → ruling 10; bar drills → page 13's class drills, no per-bar drill; crew drill; comparison note) and `doc-code-gaps.md` (G11 resolved by ruling 10).
- **Live captures and data**: screenshots on the :8071 preview with HDPE-TRAIN's data; D13 allows the repo's isolated seeders for states HDPE-TRAIN cannot show (a filled previous window, crews on shift periods), never changing HDPE-TRAIN's records; no full-plant e2e without the owner's go (CLAUDE.md).

## Close

- [ ] Lint, typecheck, build. Unit tests by folder: `downtime-analysis`, `analysis-navigation`, `pla-analytics` (page3, page4), `ux-kit/card-help`, `ux-kit/band`.
- [ ] Screenshots on the :8071 preview, HDPE-TRAIN:
  - as admin, reza, omid, sara, leila, farid (crew content as reza and leila; no export for omid; sara's export disabled with its reason);
  - the three views, Frequency, By week, a schedule class chosen, Approved only, the Overview's trend tooltip on a day with one class;
  - widths 1440 / 1000 / 768 / 390, day and night; no sideways scroll of the page (the chart scrolls in its own box at 390).
- [ ] Records:
  - `word-changes.md`:

    | Where | Was | Now |
    |---|---|---|
    | Band | label "Compare" with a select | views row: Time trend · Crew comparison · Previous-period comparison |
    | Trend tooltip | "Planned: 0 s" (no figure) | "Planned: —" (also the Overview) |
    | Trend, crew | — (measure only on Causes) | "Duration · Frequency" on the card |
    | Card titles | "Trend by day", "Crew comparison", "Window comparison" visible | screen readers only; "Previous-period comparison" |
    | Crew table | caption "Downtime by crew" | "Downtime by crew" / "Stops by crew" |
    | Crew table | "No crew" | "No crew" + "Periods without a crew rotation: no filter for them" |
    | Comparison | "Previous last 30 days", "2026-09-13 14:05 – 2026-10-13 14:05"; "Last 30 days" + bounds | "Previous window · 13 Sep – 12 Oct 2026"; "This window" |
    | Comparison | "Approved" on a window with no period | no badge; "No calculated period in this window." |
    | Comparison | "Coverage 98 %" in an ⓘ | "Totals are incomplete: …; data covers 5 % of the window." |
    | Comparison tiles | ⓘ per tile | "Stop records ↗"; "Not available" + reason |
    | Trend, crew empty | "No downtime in this window." (always) | "No calculated period in this window." when nothing is calculated |
    | Foot strip | — | "13 Oct – 11 Nov 2026 · Next: Crew comparison →" |
  - A `changes-tracker.md` entry; the `page-order.md` tick for page 16.
  - A local commit on `feat/forge-redesign`.
- [ ] Section end (D7): the frontend Docker image is rebuilt after page 17, not here.
