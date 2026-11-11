# Build tasks — page 4, PLA trends (`/pla-analytics/trends`)

Approved by standing approval D12 (plan.md): the 22 rulings in `what-goes-what-stays.md` and the 4 asks in `sme-check.md` are taken as recommended.

Rules:
- Write each test first.
- Files ≤ 400 lines; components ≤ 150; functions ≤ 40.
- Tokens only; no hex or px font sizes.
- No number computed in the browser beyond formatting.
- Run Vitest from `D:/` (uppercase), one folder or a few suites at a time.
- Tick each task when its tests pass.

**Depends on** the page 3 build already in the working tree:
- T6: `components/view-row.tsx`, `PlaFootStrip` `views`, `nextViewMode` / `viewHref`.
- T8: `AnalyticsCard` `help` / `titleHidden`, the `SnapshotStatus` warning note, `model/snapshot-basis.ts`, and the automatic "Data basis" section.
- T11: "No approved plan · Plans ↗".
- T12: the pager rule.

It also shares two pieces with page 5 (`05-oee/what-goes-what-stays.md`):
- ruling 6: `OeeGroupTable` optional row link;
- ruling 14: capacity views wait for the accounting mode.

Whichever page builds first creates the shared piece and the other reuses it. No piece is copied.

## Tests to write first

New page test `src/features/pla-analytics/page4-trends.test.tsx`. Copy the page 1 harness (`page1-overview.test.tsx`): mocked env, `SeriesChart` mocked to print its series, fetch fixtures for `/v2/reports/oee` and `/v2/reports/reconciliation-trend`, `coverage.ratio` 0.98 and `missingCount` 3, and `useLossAccountingMode` mocked per test.

| # | Test name | Key assertions |
|---|---|---|
| 1 | `1 · the four series modes are a row of views, ?series= kept, no "Show" select` | `navigation` "Trends views" has links `['OEE over time','Unaccounted over time','OEE by unit','OEE by product']`; the first has `aria-current="page"` with no `series`; the second's href has `series=residual`; `queryByLabelText('Show')` is null |
| 2 | `2 · Trend by and the OEE policy are band fields named by their options` | `getByRole('combobox', { name: 'Trend by' })` has option texts `['By shift','By day','By week','By month']` and values `['shift','day','week','month']`; `{ name: 'OEE policy' }` has `['OEE','Reconciled PLA OEE']`; both labels have class `sr-only`; `trend-by` / `trend-policy` test ids kept; on `series=residual` there is no policy field; on `series=units` there is no Trend by |
| 3 | `3 · titles that repeat the band are screen-reader headings; the unaccounted title keeps its ledger` | heading "OEE by day" has class `sr-only`; on `series=residual` a visible heading reads exactly "Unaccounted / over-accounted (plan ledger)" (no "by day") |
| 4 | `4 · one help button per card; no ⓘ, no Details; no ISO 22400 or Operational` | button "About this card: OEE by day" opens dialog "About the OEE trend"; its h3 list is `['What it shows','How the figures fit together','Figures','Where the figures lead','Policy and buckets','When figures are missing','Data basis']`; Data basis contains "calculation runs" and "as of"; there is no `summary` "Details" and no `button[aria-label^="About"]` other than the card's; `document.body` text matches neither `/ISO 22400\|Operational/` |
| 5 | `5 · one warning note with the missing count; "approved" under Approved only` | note "Totals are incomplete: 98 % of periods calculated (3 periods missing)." on each card; with `approved=1`, "… of periods approved …"; with `approved=1` no `provisional-mark` |
| 6 | `6 · OEE chart drills: Availability and Performance to loss events, Quality to dispositions, OEE none` | row "Show what is behind a line:" has three links; Availability href is `/pla-analytics/losses?…breakdown=loss-events&oee=availability…` with no `series`; Quality href has `/pla-analytics/reconciliation` and `periods=quality`; no link named "OEE" |
| 7 | `7 · unaccounted table: grain first, unit in the headings, dates in the plant short form` | column headers `['Day','Unaccounted (t)','Over-accounted (t)','Overproduction (t)','Unaccounted / gap','Unaccounted / plan','Periods']`; the unit sits in a `normal-case` span; a cell reads "60.00" with no " t"; the first bucket reads "17 Oct 2026"; `residual-bucket` `data-key` and `data-unaccounted` are unchanged |
| 8 | `8 · above target is tone, glyph and words; the target stays in the accessible name` | the flagged cell has text "14.6 % above target", an `svg`, `data-above-target="true"` and an accessible name containing "target < 10 %"; an unflagged cell has no "above target" |
| 9 | `9 · unaccounted chart drills to reconciliation; overproduction none` | row "Show what is behind a bar:" has links `['Unaccounted','Over-accounted']`, both to `/pla-analytics/reconciliation`; no "Overproduction" link |
| 10 | `10 · the unaccounted note adds the slices left out, per unit of measure, never summed` | fixture `totals` `[{uom:'t',excludedSlices:4},{uom:null,excludedSlices:3}]` → note ends "; 4 slices left out (target or actual unknown)."; two uoms → "4 in t, 1 in m³"; all zero → no clause; coverage 1 with slices > 0 → note "Totals are incomplete: 4 slices left out (target or actual unknown)." |
| 11 | `11 · OEE by unit rows open the unit's loss events; product rows have no link` | unit "u1" row is a link with `units=u1` and `breakdown=loss-events`; on `series=products` there is no link in the table; the help's "Where the figures lead" says "no product filter" |
| 12 | `12 · the foot strip steps through the views, then OEE` | `series` absent → "Next: Unaccounted over time →" (href `series=residual`); `series=products` → "Next: OEE →" to `/pla-analytics/oee` |
| 13 | `13 · declared plant: one view, no row, no OEE request, fallback, next is Reconciliation` | `isDeclared` true: no "Trends views" nav; no fetch to `/v2/reports/oee` (also while `isLoading`); `?series=units` shows the unaccounted card; no "OEE policy" field; foot strip "Next: Reconciliation & data quality →"; the help has h3 "Declared accounting" |
| 14 | `14 · empty cards say what is missing` | `groups: []` / `buckets: []` → "No calculated period in this window." and not "No data for these dates" |
| 15 | `15 · operator: same views, no Reports & exports` | acting user operator: four views, drill rows and the unit link present; no "Reports & exports ↗" |

Unit tests, written first next to their code:

| File | Key assertions |
|---|---|
| `model/view-modes.test.ts` (new, or extend `pla-analytics-model.test.ts`) | `trendViewsFor(false)` = SERIES_MODES in order; `trendViewsFor(true)` = `[residual]`; `resolveView(options, 'units')` with declared options → `'residual'`; null or unknown → the first |
| `model/trend-drills.test.ts` | `seriesDrills(scope, ['oee','availability','performance','quality'])` → three items, Availability = `lossEventsLink(scope, { eventOee: 'availability' })`; `reconciled_quality` → `dispositionsLink(scope)`; `overAccounted` → `reconciliationLink(scope)`; `overproduction` and `oee` dropped |
| `model/oee-trend-help.test.ts` | operational and reconciled lines differ; the reconciled help says the linked events carry plan-ledger quantities; neither contains "ISO 22400" or "Operational"; no section is named "Data basis" (the card adds it); the product help says no product filter |
| `model/unaccounted-trend-help.test.ts` | Unaccounted / gap term names the numerator (open remainder, tolerance adjustments, classified lines, capped) and says it is not the Unaccounted column; "Declared accounting" only when `declared` |
| `model/slices-left-out.test.ts` | the cases of page test 10; the no-uom row is ignored; plant digits applied |
| `model/buckets` (extend `pla-analytics-model.test.ts`) | `bucketLabel('2026-10-17','day',pref,{ style: 'short' })` = "17 Oct 2026"; shift "17 Oct 2026 A"; Gregorian month "1 – 31 Oct 2026"; week from "Week from 17 Oct 2026"; Persian month unchanged; **without the option every output is unchanged** (Dashboard, Downtime hosts) |
| `components/chart-drills.test.tsx` | lead + links; nothing when no item; test ids passed through (page 1 keeps `waterfall-drills` / `waterfall-drill`) |
| `components/oee-group-table` (extend an existing test) | with `rowLink` the group cell is a link; without it plain text (Reports production report, OEE page until page 5) |
| `charts/series-values-table.test.tsx` (extend) | `labelHeader="Day"` → first header "Day"; default stays "Bucket" |
| `components/snapshot-status` (extend the T8 test) | `extra` shown when not incomplete; joined with "; " when incomplete; nothing when neither |

Existing tests to update: `pla-pages-cleanup.test.tsx`, test "Trends: Show, Trend by and the OEE policy are filter-bar fields". Replace "Show" with the views row and `getByLabelText('OEE')` with `'OEE policy'`; the "no Operational / ISO 22400" assertion stays. Page 1 tests (`page1-overview.test.tsx`) must stay green after `BarDrills` moves to `ChartDrills`. E2E `e2e/pla-analytics-an02.spec.ts` and `e2e/personas/engineer-events-analytics.spec.ts` keep working: test ids and option values (`shift`) are unchanged.

## Files to change

| File | Change | Lines now → after (est.) |
|---|---|---|
| `src/features/pla-analytics/model/view-modes.ts` | `trendViewsFor(isDeclared)`; `resolveView(options, asked)` (first when unknown or hidden) | 49 → 65 |
| `src/features/pla-analytics/model/page-views.ts` (new) | `pageViewsOf(view, { canViewMoney, isDeclared })` → `{ param, options } \| undefined` for `losses` (moved from the page) and `trends` (`series`), keeping the page component short | — → 25 |
| `src/features/pla-analytics/pla-analytics-page.tsx` | use `pageViewsOf`. `ViewRow` only when there are ≥ 2 options; `PlaFootStrip` always gets `views`, so with one option it steps to the next tab. Trends waits for the accounting mode (`isLoading` → skeleton), shared with page 5 ruling 14 | 109 → 112 |
| `src/features/pla-analytics/components/view-picker.tsx` | `TrendFields`: no `ModeField` "Show"; sr-only labels "Trend by" / "OEE policy"; options from `TREND_BAND_LABELS` and `TREND_POLICY_LABELS`; view via `resolveView(trendViewsFor(isDeclared), …)`; no policy field when declared | 70 → 75 |
| `src/features/pla-analytics/model/display.ts` | `TREND_BAND_LABELS` ("By shift" … "By month"), beside `LOSS_GROUP_BAND_LABELS` | 170 → 173 |
| `src/features/pla-analytics/tabs/trends-tab.tsx` | router only: resolve the view, render one card | 81 → 35 |
| `src/features/pla-analytics/tabs/oee-trend-card.tsx` (new, from `OeeTrend`) | `titleHidden`, `approvedOnly`, `info` + `help` from `oeeTrendHelp(policy)`, `emptyText`, `ChartDrills` from `seriesDrills`, `labelHeader` = grain, `bucketLabel(…, { style: 'short' })` | — → 70 |
| `src/features/pla-analytics/tabs/oee-comparison-card.tsx` (new, from `Comparison` / `UnitComparison` / `ProductComparison`) | `titleHidden`, `approvedOnly`, help from `oeeGroupHelp(group, policy)`, `emptyText`, unit `rowLink` = `lossEventsLink(scope, { unitIds: [key], eventOee: 'all' })`, none for products | — → 75 |
| `src/features/pla-analytics/components/residual-trend-card.tsx` | title without the grain; `approvedOnly`; help (`unaccountedTrendHelp({ declared })`); `emptyText`; `ChartDrills`; note extra from `slicesLeftOutText(data.totals)`; short bucket labels | 99 → 90 |
| `src/features/pla-analytics/components/residual-trend-columns.tsx` (new, from `columnsOf` / `UnexplainedShare`) | grain header; unit in headings in a `normal-case` span, "(unit unknown)" for null; cells `Quantity` without uom; above target = `text-status-danger-fg` + `StatusIcon.warning` + "above target", target in `aria-label` / `title` | — → 85 |
| `src/features/pla-analytics/components/snapshot-status.tsx`, `components/analytics-card.tsx` | optional `incompleteExtra` passed through to `SnapshotStatus` `extra` (T8 code; one prop each) | 26 → 34, 155 → 158 |
| `src/features/pla-analytics/components/oee-group-table.tsx` | optional `rowLink?: (key: string \| null) => To \| null` (page 5 ruling 6) | 95 → 105 |
| `src/features/pla-analytics/charts/series-chart.tsx`, `charts/series-values-table.tsx` | optional `labelHeader` (default "Bucket") | 75 → 77, 27 → 29 |
| `src/features/pla-analytics/model/buckets.ts` | optional `{ style: 'short' }` using `formatShortDate` / `formatShortDateRange`; default output unchanged | 37 → 52 |
| `src/features/pla-analytics/components/chart-drills.tsx` (new) | `ChartDrills({ lead, items, testId, itemTestId })`, moved from `BarDrills` | — → 40 |
| `src/features/pla-analytics/tabs/waterfall-tab.tsx` | uses `ChartDrills` with lead "Show what is behind a bar:" and the same test ids | 120 → 105 |
| `src/features/pla-analytics/model/trend-drills.ts` (new) | series key → `waterfallBarLink` key (`reconciled_` stripped, `overAccounted` → `over_accounted`), items without a link dropped | — → 30 |
| `src/features/pla-analytics/model/oee-trend-help.ts` (new) | `oeeTrendHelp(policy)`, `oeeGroupHelp(group, policy)` → `{ info, help: CardHelpContent }`. Texts: the map and sample dialogs; operational denominators from `oee-tab.tsx` `COMPONENT_NOTES`; reconciled formulas from pla-sme `references/standards.md` | — → 150 |
| `src/features/pla-analytics/model/unaccounted-trend-help.ts` (new) | `unaccountedTrendHelp({ declared })` | — → 110 |
| `src/features/pla-analytics/model/slices-left-out.ts` (new) | `slicesLeftOutText(totals, digits)` over rows with a uom and `excludedSlices > 0`; no sum across units | — → 30 |
| `src/features/pla-analytics/pla-pages-cleanup.test.tsx` | Trends test updated (above) | 218 → 220 |

## Shared components reused (no copies)

- **Page and band:** `ViewRow`; `PlaFootStrip` `views` with `nextViewMode` / `viewHref`; `PageBand` / `AnalyticsFilters`; `ObjectSearchSelect`; `ScopeActions` ("Reports & exports ↗" for money roles, nothing new for trends).
- **Cards:** `AnalyticsCard` (`help`, `titleHidden`, `emptyText`, `approvedOnly`, `provisionalRows`); `ReportCard`; `CardHelp`, with `CardHelpContent` in `ux-kit/card-help`.
- **Notes and states:** `SnapshotStatus` / `WarningNote`; `snapshotBasisText`; `ProvisionalMark`; `StatusIcon`; `DECLARED_NOT_AVAILABLE` wording for the declared sentence.
- **Tables:** `DataTable` with the T12 pager; `NoPlanLink` (T11 wording); `OeeGroupTable`; `SeriesChart`; `SeriesValuesTable`; `ChartFigure`.
- **Links:** `waterfallBarLink`, `lossEventsLink`, `dispositionsLink`, `reconciliationLink`, `revisionSelectionLabel` (`model/links.ts`).
- **Formatting and mode:** `formatShortDate`, `formatShortDateRange` (`lib/dates`); `useLossAccountingMode` (`isDeclared`, `isLoading`).

## Data or backend (out of scope, flagged)

1. The server still answers `GET /v2/reports/oee` with values for a declared plant (baseline: about 100 % on 17 Oct). The page stops asking (ruling 2), but the endpoint should answer "Not available: declared" for declared periods. This is a backend item for the owner.
2. Drilling one bucket (day, shift, week, month) to its own periods or events needs bucket bounds from the server (shift times, plant weeks and months). Not built (ruling 8).
3. A product filter on Loss events or the statement, so product rows could drill (ruling 9).
4. A state-data coverage figure ("Data covers X % of the window") on the OEE report, as Downtime shows (downtime-sme C5 / S7).
5. A time-scale chart axis that keeps days with no period (design system §13 rule 11). This is a chart pass, owner's call (ruling 16).

## Close

- [ ] **T-close.** Lint, typecheck (`npm run typecheck`), build, and unit tests by folder (`src/features/pla-analytics`, `src/features/ux-kit`) from `D:/`.
- [ ] **Screenshots** on the `:8071` preview (needs Docker Desktop): 1440 / 1000 / 390, day and night, as admin, reza, omid, sara, leila and farid. HDPE-TRAIN shows the declared layout (one view). The four views need a computed plant (the integration fixture plant), so say which plant each shot is from. Check for sideways scroll at 390.
- [ ] **Records:** `word-changes.md` rows (Where | Was | Now):
  - Trends band: "Show" select → views row.
  - "Trend by" label → screen-reader only; options Shift / Day / Week / Month → By shift / By day / By week / By month.
  - "OEE" label → screen-reader "OEE policy".
  - Unaccounted title: "… by day (plan ledger)" → "Unaccounted / over-accounted (plan ledger)".
  - "Bucket" → "Day" / "Shift" / "Week" / "Month".
  - "60.00 t" → "60.00" under "Unaccounted (t)".
  - Red ratio → "14.6 % above target".
  - "2026-10-17" → "17 Oct 2026".
  - Empty: "No data for these dates · Try other dates or units" → "No calculated period in this window.".
  - Note: "Incomplete data: only calculated periods are counted (98 % …)" → "Totals are incomplete: 98 % of periods calculated (3 periods missing).", plus the slices clause.
  - Drill lead "Show what is behind a line:".
- [ ] **Changes tracker** entry: why, what, services touched (none), migration / config / script (none), tests.
- [ ] **prod_decision** entry for ruling 2 (declared plants lose the OEE trends) and backend item 1.
- [ ] Tick page 4 in `page-order.md`.
- [ ] **Local commit** on `feat/forge-redesign`. No push and no image rebuild: the frontend image is rebuilt at the end of the PLA section (D7).
