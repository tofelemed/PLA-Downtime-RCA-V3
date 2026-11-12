# Build tasks — page 15 (Causes & Pareto, `/downtime/causes`)

Approved under D12: rulings 1–28 in `what-goes-what-stays.md`, SME check in `sme-check.md`.

Rules:
- Test first.
- Files ≤ 400 lines (hard stop 500), components ≤ 150 lines, functions ≤ 40 lines, ≤ 4 parameters.
- Tokens only; no hex, no px font sizes. The chart keeps `hsl(var(--chart-danger))` (D4-C, ruling 13).
- Nothing added or removed beyond the rulings. No file is deleted.
- No business number in the browser: every figure is the server's (`group.value`, `share`, `cumulativeShare`, loss-tree `amount`, `total`, `truncated`), formatted only. Links and the reason names are routing and labels, not figures.
- Every request, query key and URL parameter stays as it is (`paretoQuery`, `lostProductionQuery`, `pageBundleQuery`, `drillEventQuery`, `analysis`, `metric`, `reasons`, `drill`).
- Run Vitest from `D:/` (uppercase), by folder.
- Tick each task when its tests pass.

## Depends on

- **Page 13 build** (all of it is shared here): `DowntimeHeader({ title })`, the band (`PageBand` in `downtime-filters-bar.tsx`, `end` slot), `downtime-export.tsx`, `PlaFootStrip` with `scope: { from, to }` and `testId`, `FigureStatus` as a status badge with `approvedOnly`, `ReportCard` with `help`, `status`, `sharedStatus`, `incompleteExtra` and the warning note, `model/downtime-links.ts` (`stopsToCodeHref` and its analysis-context helper), `INCOMPLETE_EXTRA`, the `status` prop through `causes-page.tsx` to `BadActors`. Page 15 is built after page 13 is committed; never a copy.
- **Page 14** (in its own phase, drafted in parallel): the shared Event Hub table's look (dates, Reason cell, pager) is ruled there (ruling 26). If page 14 also turns "Show" into a views row, both pages extend the same `model/page-views.ts` (downtime) below; whichever builds second adds its entry.
- **Page 3 build** (committed): `LossTable` (`rowLink`, `noLinkReason`, `viewLabel`, footer total), `noLinkReason` and `shownMetricLabel` (`pla-analytics/model/links.ts`, `display.ts`).
- **Page 4 build** (committed): `ViewRow`, `resolveView`, `nextViewMode`, `PlaFootStrip views`.
- **Page 5**: the skeleton-while-the-mode-loads pattern (`waitsForAccountingMode`, 05-oee ruling 14).

## Files to change

| File | Lines now (after page 13) → est. | Change |
|---|---:|---|
| `src/features/downtime-analysis/model/page-modes.ts` | 43 → ~58 | `causesViewsFor(isDeclared): ViewMode[]` from `DOWNTIME_MODES.causes.options`: computed `[lost-production, reasons, assets]`, declared `[reasons, assets, lost-production]` (ruling 2). Labels and values unchanged |
| `src/features/downtime-analysis/model/page-views.ts` (new) | — → ~25 | `downtimeViewsOf(view, { isDeclared }): { param, options } \| undefined`: `causes` → `{ param: 'analysis', options: causesViewsFor(isDeclared) }`; other pages `undefined` until their phase (ruling 1) |
| `src/features/downtime-analysis/hooks/use-causes-mode.ts` | 13 → ~20 | Returns `{ mode: string; views: ViewMode[]; waiting: boolean }`: `mode = resolveView(views, params.get('analysis'))`; `waiting = isLoading && !params.has('analysis')` (rulings 2, 3) |
| `src/features/downtime-analysis/downtime-page.tsx` | ~95 → ~110 | Under `AnalysisPageNav`: `views && <ViewRow param options label="Causes & Pareto views" />`; `ModeSelect` renders nothing on a page that has views; `withAnalysis(params, causes.mode)` keeps the page settings (scope, bundle) as today; `PlaFootStrip views={views}` (ruling 25); while `causes.waiting` the content slot shows the `Skeleton` and sends no request (ruling 3). Keep `DowntimeScreen` and `useDowntimeScreen` ≤ 40 lines each |
| `src/features/downtime-analysis/pages/causes-page.tsx` | ~22 → ~30 | `mode` from `useCausesMode`; passes `onCode` to `DrillEvents` (ruling 20) and `status` to `BadActors` (page 13) |
| `src/features/downtime-analysis/components/report-card.tsx` | ~130 → ~142 | New props `titleHidden?: boolean` (h2 `sr-only`, still the section's label) and `lead?: ReactNode` (shown in the title's place, before the status) (rulings 5, 6). `emptyText` passes through `noPeriodText` (ruling 18). No other change |
| `src/features/downtime-analysis/model/empty-text.ts` (new) | — → ~15 | `noPeriodText(response, own)`: `'No calculated period in this window.'` when `response?.coverage.ratio === 0`, else `own` (ruling 18). Page 13's trend-panel uses it too (replace its inline rule if page 13 is built first) |
| `src/features/downtime-analysis/components/reason-pareto.tsx` | 116 → ~95 | `ReportCard titleHidden title={metric === 'frequency' ? 'Stops by reason' : 'Downtime by reason'} lead={<ReasonLevelPath …/>} help={reasonHelp(…)}`; no `info`; `labelOf = (g) => reasonBarLabel(g, env.allReasonCodes)` for chart, table, drill selection and Start investigation (ruling 12); the `<ol>` goes, `<ReasonTable>` instead (ruling 10). `MetricToggle` unchanged. `Breadcrumb` moves out |
| `src/features/downtime-analysis/components/reason-table.tsx` (new) | — → ~90 | `DataTable caption="Reasons, largest first" pager="none" density="compact" onRowClick={choose} rowsHaveLink rowLabel`: Reason (a `button` with `data-testid="pareto-bar"`, `data-key`, `data-value`, `data-cumulative`, `aria-label` "Show the sub-reasons of X" / "List the stops of X", name + " ›" when `barAction` is `drill`), Downtime / Stops (`pareto-value`; `DurationText` or `formatCount`), Share, Cumulative (`pareto-cumulative`, no "Σ"), Investigate (`headerLabel` "Investigate", `ReasonStartRca`) (rulings 10, 11) |
| `src/features/downtime-analysis/components/reason-level-path.tsx` (new) | — → ~35 | Today's `Breadcrumb` (`pareto-breadcrumb`, `aria-label` "Reason level"): the last crumb is a `span aria-current="location"`, earlier crumbs `Button variant="link"`; "All reasons" is text at level 1 (ruling 6) |
| `src/features/downtime-analysis/model/reason-drill.ts` | 118 → ~132 | `reasonCodeName(code)` = "CODE · Name" + " (retired)" (used by `drillCrumbs`, no second copy); `reasonBarLabel(group, codes)`: `key === null` → "Not coded", library hit → `reasonCodeName`, else `group.label ?? 'Unknown reason'`; `drillSelectionOf` labels with it; `barLabel` stays exported for its callers until they move (ruling 12). `paretoAxisLabel` unchanged |
| `src/features/downtime-analysis/model/reason-help.ts` (new) | — → ~120 | `reasonHelp({ metric })` and `drillHelp({ label })` → `CardHelpContent` with the parts of `sample.html` (rulings 9, 19, 23, 24). `DRILL_INFO` moves here from `drill-events.tsx`, word for word |
| `src/features/downtime-analysis/components/drill-events.tsx` | 51 → ~58 | `KpiInfo` → `CardHelp cardTitle={`Stops · ${label}`} content={drillHelp(…)}`; new prop `onCode?`; `EventTable onCode={canWriteEvents ? onCode : undefined}` (rulings 19, 20). Title, figure, "Close list", test ids unchanged |
| `src/features/downtime-analysis/components/lost-production-pareto.tsx` | 86 → ~110 | `ReportCard titleHidden incompleteExtra={null} help={lostProductionHelp(…)}`, no `info` (rulings 5, 8, 9); `emptyText`: declared → the new `DECLARED_EMPTY` (ruling 17), else `noPeriodText(response, 'No availability losses in this scope.')`; `LostProductionBody` gets `filters` and passes `rowLink={(g) => lostProductionLink(filters, g)}`, `noLinkReason={(g) => noLinkReason('reason', g)}`, `viewLabel={data.metric === 'qty' ? undefined : shownMetricLabel('value', data)}` (rulings 14, 15); under the tables `data.truncated > 0 &&` `truncationText(data.truncated)` (ruling 16). Toggle and money gate unchanged |
| `src/features/downtime-analysis/model/lost-production-help.ts` (new) | — → ~95 | `lostProductionHelp({ declared })` → parts of `sample.html`; "What it shows" starts with today's `info` word for word; "Declared accounting" only when `declared` (rulings 9, 17) |
| `src/features/downtime-analysis/components/bad-actors.tsx` | ~72 → ~88 | `ReportCard titleHidden help={badActorsHelp()}`, no `info`; the Asset cell: `group.key` → `Link to={assetStopsHref(filters, group.key)}` (primary, underline), `null` → "No asset" + hint "Stops with no asset: no list of their own" (ruling 21); empty text through `noPeriodText` (ruling 18) |
| `src/features/downtime-analysis/model/bad-actors-help.ts` (new) | — → ~55 | `badActorsHelp()`: "How the figures fit together" starts with today's `info` word for word |
| `src/features/downtime-analysis/model/downtime-links.ts` | ~50 → ~85 | `reasonStopsHref(filters, reasonId)` → `/events?kinds=downtime&reasons=<id>` + units + window; `assetStopsHref(filters, assetId)` → `/events?kinds=downtime&assets=<id>` + `classes=<class>` when `scheduleClass !== 'all'` + units + window; `lostProductionLink(filters, group)` → `null` when `group.eventLines === 0`, `stopsToCodeHref(filters)` when `key === null`, else `reasonStopsHref` (rulings 14, 21). Same analysis-context helper as `stopsToCodeHref` |
| `src/features/pla-analytics/model/display.ts` | 181 → ~186 | `truncationText(n)` = `${plural(n, 'smaller group', 'smaller groups')} not listed; totals cover every group.` (ruling 16) |
| `src/features/pla-analytics/tabs/opportunities-tab.tsx` | 59 → 59 | The inline sentence → `truncationText(data.truncated)` (same words for n > 1; "1 smaller group" for one) |

Every file stays far under 400 lines; the largest is `report-card.tsx` at ~142. `pareto-chart.tsx`, `use-drill-selection.ts`, `page-settings.ts`, `lost-production.ts`, `loss-table.tsx`, `view-row.tsx` and `pla-foot-strip.tsx` are not changed.

## Tests to write first

G1 — `src/features/downtime-analysis/page15-causes.test.tsx` (new; `DowntimeAnalysisPage` at `/downtime/causes`, set up like `downtime-cleanup.test.tsx`; auth through `@/test/acting-user`; `useLossAccountingMode` mocked per test; fixtures: the baseline reason groups with server labels "SPEED-LOSS Reduced extrusion rate" …, reason codes in `allReasonCodes` (MECHANICAL with a child MECH-GEARBOX), a computed loss-tree view with `eventLines` 0 on one row, a key `null` row and `truncated: 2`, a bundle with `asset:duration` / `asset:frequency` views incl. a `null` asset)
- `views row on a computed plant`: nav "Causes & Pareto views" links "Lost production", "Downtime reasons", "Assets / bad actors" in that order; the first has `aria-current="page"`; "Downtime reasons" href has `analysis=reasons`; no element labelled "Rank by".
- `views row on a declared plant`: order "Downtime reasons", "Assets / bad actors", "Lost production"; "Downtime reasons" current with no `analysis` in the URL; the "Lost production" href has `analysis=lost-production`; `reason-pareto` shown.
- `waits for the accounting mode`: mode loading and no `analysis` → `Skeleton`, no request to `/loss-tree` or `/reports/downtime`; with `analysis=reasons` no wait.
- `band per view`: on Lost production no combobox "Products", no "Schedule class", no checkbox "Include micro-stops", no `downtime-export`; on Downtime reasons all three present and no `downtime-export`; on Assets `downtime-export` is the last element of group "Downtime scope" (money role) and absent for `actAs('operator')`.
- `titles read by screen readers only`: headings "Lost production by stop reason", "Downtime by reason" (with `metric=frequency` "Stops by reason") and "Asset bad actors" have `sr-only`; "Stops · Not coded" is visible.
- `one help button per card`: per view exactly one `/^About this card: /` button ("Lost production by stop reason" / "Downtime by reason" / "Asset bad actors"); with `drill=uncoded` also "About this card: Stops · Not coded"; no `/^About (Provisional|Approved) figures/` button.
- `one badge, one note`: one "Provisional" (`figure-status`, `data-tone="warning"`) per view; with `approved=1` and a non-provisional response none; `snapshot-incomplete` on Downtime reasons contains "98 % of periods calculated (1 period missing)" and "calendar basis in the Downtime summary"; on Lost production it does not contain "calendar basis"; no text "Incomplete data".
- `level path`: at level 1 `pareto-breadcrumb` holds "All reasons" with `aria-current="location"` and no button; with `reasons=mech` "All reasons" is a button and "MECHANICAL · Mechanical" is current.
- `reason table`: column headers "Reason", "Downtime", "Share", "Cumulative" (Frequency: "Stops"); first `pareto-bar` text "SPEED-LOSS · Reduced extrusion rate" with `data-key`; the MECHANICAL row's button ends "›" and is named "Show the sub-reasons of MECHANICAL · Mechanical"; the "Not coded" row is named "List the stops of Not coded" and has no `start-rca`; no text "Σ"; the last `pareto-cumulative` reads "100.0 %"; clicking a row's figure cell acts like its button (drill → URL `reasons=`).
- `axis ticks show the code`: the chart's tick texts include "SPEED-LOSS" and none ends with "…" for these labels (chart module mocked to expose `tickFormatter(labelOf(group))`, or assert `paretoAxisLabel(reasonBarLabel(...))`).
- `stops list`: `drill=uncoded` → section "Stops · Not coded", `drill-figure` "19 h 20 min"; as `operator` an uncoded row has `event-code`; as `production_accountant` none; "Close list" removes `drill` from the URL.
- `lost production rows drill`: `loss-group` of reason r1 is a link to `/events` with `kinds=downtime`, `reasons=r1`, `units=u1` and the window; the `null` row links with `coding=uncoded`; the `eventLines: 0` row is not a link and shows `loss-group-no-link` "Manual loss lines with no event: nothing to open"; no `class`, `products` in those hrefs even when the URL holds `class=planned`.
- `lost value names its view`: `lost-production-value` chosen, fixture `metric: 'economic_impact', defaultView: true` → the Amount column's accessible name is "Amount (USD) · Economic impact (policy default)".
- `left-out reasons`: "2 smaller groups not listed; totals cover every group." under the table; absent when `truncated` is 0.
- `declared empty text`: declared plant with `analysis=lost-production` and no groups → `card-empty` reads exactly "This plant accounts declared losses, so stops carry no lost production. Downtime reasons shows stopped time and stop count."
- `asset rows drill`: the asset `p1` cell is a link to `/events` with `assets=p1`, `kinds=downtime`, the units and window; with `class=unplanned` also `classes=unplanned`; the `null` row reads "No asset" with "Stops with no asset: no list of their own" and no link or `start-rca`.
- `nothing calculated`: coverage ratio 0 → each view's `card-empty` reads "No calculated period in this window."; coverage 1 and no groups → the card's own text.
- `foot strip`: computed default → `downtime-foot-strip` link "Next: Downtime reasons →" keeping `units`; on `analysis=assets` "Next: Trends & comparisons →"; declared default "Next: Assets / bad actors →", on `analysis=lost-production` "Next: Trends & comparisons →".
- `roles`: `actAs('operator')` → no `lost-production-value`, no `start-rca`; `actAs('reliability_engineer')` → `start-rca` on every coded reason row and every named asset; `actAs('production_engineer')` → no `start-rca`, `event-code` present in the uncoded list.

G2 — `src/features/downtime-analysis/model/downtime-links.test.ts` (extend page 13's)
- `reasonStopsHref`: path `/events`, `kinds=downtime`, `reasons=r1`, units, `window=30d` for a rolling window and `from`/`to` for chosen dates; no `class`, `classes`, `products`, `approved`.
- `assetStopsHref`: `assets=p1`, `kinds=downtime`; `classes=unplanned` only when the filter's class is not `all`.
- `lostProductionLink`: `eventLines: 0` → `null`; `key: null` with event lines → the `stopsToCodeHref` URL; otherwise `reasonStopsHref`.

G3 — `src/features/downtime-analysis/model/reason-help.test.ts`, `lost-production-help.test.ts`, `bad-actors-help.test.ts` (new)
- `parts in order`: Downtime reasons: What it shows, How the figures fit together, Figures, Where the rows lead, Micro-stops, When figures are missing, Data basis (the last added by the card); Lost production: …, Declared accounting (only with `declared: true`), …; Asset bad actors; the stops list: What it shows, Filters it carries, Coding from here.
- `words kept word for word`: the old `DRILL_INFO`, the bad-actors `info` and the lost-production `info` each appear verbatim.
- `micro-stops and totals`: reason help contains "Total downtime minus Micro-stops", "calendar window, including time outside the schedule", "per unit and asset class", "process trips"; no "60 s".
- `basis words`: lost-production help contains "not the Accounting statement's gross attributed loss", "Share and Cumulative are of the total of all groups", "Manual loss lines with no event: nothing to open"; declared part contains "stops cross-check".
- `filters carried`: drill help contains "does not carry products, shifts, crews" and "overlapping the window"; bad-actors help contains "not its own outage time".

G4 — `src/features/downtime-analysis/model/reason-drill.test.ts` (extend)
- `reasonBarLabel`: a library code → "MECH-GEARBOX · Gearbox failure"; a retired one → "… (retired)"; an id missing from the library → the server label; `key: null` → "Not coded"; `paretoAxisLabel(reasonBarLabel(...))` → "MECH-GEARBOX".
- `drillSelectionOf` returns the library label.

G5 — `src/features/downtime-analysis/model/page-modes.test.ts` (new)
- `causesViewsFor(false)` values `['lost-production', 'reasons', 'assets']`; `causesViewsFor(true)` `['reasons', 'assets', 'lost-production']`; labels unchanged; `resolveView(causesViewsFor(true), null)` → `reasons`; `resolveView(causesViewsFor(true), 'lost-production')` → `lost-production`; unknown → first.

G6 — `src/features/downtime-analysis/components/report-card.test.tsx` (new or page 13's)
- `titleHidden`: the h2 has `sr-only` and still labels the section; `lead` renders before the status; the help button keeps "About this card: <title>".

G7 — `src/features/downtime-analysis/model/empty-text.test.ts` (new)
- ratio 0 → "No calculated period in this window."; ratio 0.98 or 1 → the card's own text; no response → the own text.

G8 — `src/features/pla-analytics/model/display.test.ts` or `pla-analytics-model.test.ts` (extend)
- `truncationText(2)` → "2 smaller groups not listed; totals cover every group."; `truncationText(1)` → "1 smaller group not listed; totals cover every group."

## Existing tests to update

| Test | Change |
|---|---|
| `src/features/downtime-analysis/downtime-cleanup.test.tsx` (Causes block, lines 181–211) | "About Lost production by stop reason" → "About this card: Lost production by stop reason"; `getByLabelText('Rank by')` → the views row link "Lost production" with `aria-current="page"`; "About Asset bad actors" → "About this card: Asset bad actors"; `report-meta` / `figure-status` read as page 13 sets them; `card-empty` text unchanged |
| `src/features/analysis-navigation/analysis-page-flows.test.tsx` (line 124) | `fireEvent.change(getByLabelText('Rank by'), { value: 'assets' })` → click the views row link "Assets / bad actors"; the `products=p1` and `analysis=assets` assertions stay |
| `src/features/downtime-analysis/pages/causes-page.test.tsx` | Mock returns `isLoading: false` (already); the three cases stay; add one: declared + `analysis=assets` → `bad-actors` |
| `src/features/downtime-analysis/components/lost-production-pareto.test.tsx` | `LostProductionBody` takes `filters`; pass a fixture; assertions unchanged |
| `src/features/downtime-analysis/downtime-model.test.ts` (lines 115–130) | `barAction` and `drillEventQuery` unchanged; any `barLabel` use → `reasonBarLabel(group, CODES)` |
| `src/features/downtime-analysis/downtime-qa-fixes.test.tsx` (L15) | Unchanged; run it (a filter change still drops `drill` and keeps `analysis`) |
| `src/features/downtime-analysis/downtime-hygiene.test.ts` | Unchanged; run it (no Recharts outside `components/charts`, no client aggregation) |
| `src/features/pla-analytics/page3-loss-breakdown.test.tsx` | Unchanged; run it (`truncationText` keeps the opportunities sentence) |
| `e2e/downtime-analysis-an01.spec.ts` (lines 40–41, 73–75, 92), `e2e/personas/manager-6-analytics.spec.ts` (33–34, 88–92), `e2e/personas/engineer-events-analytics.spec.ts` (27, 150) | `pareto-cumulative` reads "100.0 %" (no "Σ") and is no longer inside `pareto-bar`: read it from the row (`page.locator('tr', { has: bar })`); `pareto-breadcrumb` still contains the reason name; the "Frequency" radio unchanged. These specs open `/downtime` and expect the Pareto there, which predates the five-page split; they run against their own fixture world and are not run on the shared plant without the owner's go |

## Shared pieces reused (no copies)

- `ViewRow`, `resolveView`, `nextViewMode`, `PlaFootStrip` (`views`), `PageBand`, `PageFootStrip`.
- `CardHelp` / `CardHelpContent` (`ux-kit/card-help`), `WarningNote`, `StatusBadge` via `FigureStatus`, `DataTable` (`onRowClick`, `rowsHaveLink`, `rowLabel`, `pager="none"`).
- `LossTable` (`rowLink`, `noLinkReason`, `viewLabel`), `noLinkReason`, `shownMetricLabel`, `plural`, `snapshotBasisText`, `snapshotNoteText`.
- `stopsToCodeHref` and its analysis context (`model/downtime-links.ts`, page 13), `withAnalysisContext`.
- `EventTable` with its own `onCode` path, `CodeEventDialog` (already mounted by `DowntimeScreen`), `canWriteEvents`, `canWriteRca`, `canViewMoney`.
- `barAction`, `drillCrumbs`, `paretoAxisLabel`, `reasonStartRca`, `assetStartRca`, `StartRcaLink`, `DurationText`, `formatCount`, `formatRatio`.

Shared changes, said once (owner rule "change everywhere and say so"):
- Downtime `ReportCard`: optional `titleHidden` and `lead` (no other caller passes them); its empty text goes through `noPeriodText` only where a card passes it.
- `model/downtime-links.ts`: two builders added; page 13's untouched.
- `model/empty-text.ts`: page 13's trend uses the same helper.
- PLA Top opportunities: the truncation sentence comes from `truncationText` (same words; "1 smaller group" when one).
- The views row on a Downtime page: Causes only; Stops & timeline and Trends decide theirs in pages 14 and 16.

## Out of scope — needs the backend, another page or the owner (flagged, not built)

- **Reason names from the server**: the downtime and loss-tree reports send "CODE Name"; this page names reasons from the library instead (ruling 12). Sending "CODE · Name" (or the code alone) from `downtime-report.ts` `REASON_LABELS` and the loss tree would make every screen agree, `LossTable` included; a backend change, not part of this page.
- **Chart colour**: the status-red series colour of the Pareto bars waits for a chart pass the owner opens (D4-C, ruling 13).
- **Stops list cells** (dates, the "—" Reason cell with the Uncoded chip, pager): page 14 with Stop records (ruling 26); G7 one word for uncoded across Event Hub cells: page 29.
- **Start investigation on Lost production rows, a statement link**: not added (ruling 22); the owner's call if the tonnes view should start cases.
- **A total row on the reason table** (server `report.total` exists): not added (ruling 23).
- **A per-reason drill that carries products, shifts, crews or micro-stops**: the Event Hub has no such filters; new list filters belong to page 29.
- **Records outside this folder** at the records step: `word-changes.md`, `changes-tracker.md`, the `page-order.md` tick, and `.claude/Skills/downtime-sme/references/page-checks.md` §15 ("Asset rows have no drill … → ask" becomes ruling 21; the drill list's Code becomes ruling 20; the axis-tick and naming defects resolved by ruling 12).
- **Live captures and plant e2e**: screenshots on the :8071 preview with the owner's existing data; no seeding and no full-plant e2e without the owner's go (CLAUDE.md).

## Close

- [ ] Lint, typecheck, build. Unit tests by folder: `downtime-analysis`, `analysis-navigation`, `pla-analytics` (page3, opportunities, model), `ux-kit/card-help`, `ux-kit/data-table`, `event-hub` (event-table, capabilities).
- [ ] Screenshots on the :8071 preview, HDPE-TRAIN (declared) and a computed unit (EXT-Line2 alone):
  - as admin, reza, omid, sara, leila, farid;
  - the three views, one level down, the stops list of "Not coded" (omid: Code; sara: none), Frequency, Lost value (sara), Approved only;
  - widths 1440 / 1000 / 768 / 390, day and night; no sideways scroll of the page (the chart and the tables scroll in their own boxes).
- [ ] Records:
  - `word-changes.md`:

    | Where | Was | Now |
    |---|---|---|
    | Header | "Downtime analysis · Causes & Pareto" | eyebrow "Downtime analysis", title "Causes & Pareto" (page 13) |
    | Band | label "Rank by" with a select | a row of views: Lost production · Downtime reasons · Assets / bad actors |
    | Card titles | "Lost production by stop reason", "Downtime by reason", "Asset bad actors" visible | screen readers only ("Stops by reason" with Frequency) |
    | Level path | disabled button "All reasons" | text "All reasons" (current level) |
    | Reason list | "2 d 5 h 28.6 % Σ 28.6 %" in one button | columns Downtime · Share · Cumulative, no "Σ"; "›" on reasons with sub-reasons |
    | Reason names | "SPEED-LOSS Reduced extrusion rate"; axis "SPEED-LOSS Reduce…" | "SPEED-LOSS · Reduced extrusion rate"; axis "SPEED-LOSS" |
    | Notes | "Incomplete data · Only calculated periods are counted here. …" | "Totals are incomplete: …" |
    | Lost value | "Amount (USD)" | "Amount (USD)" + "Economic impact (policy default)" |
    | Lost production | — | "2 smaller groups not listed; totals cover every group." when cut |
    | Declared empty | "…Rank by downtime reasons to see stopped time and stop count." | "…Downtime reasons shows stopped time and stop count." |
    | Empty, nothing calculated | own text | "No calculated period in this window." |
    | Assets | — | "Stops with no asset: no list of their own" under "No asset" |
    | Foot strip | — | "11 Oct – 10 Nov 2026 · Next: … →" |
  - A `changes-tracker.md` entry; the `page-order.md` tick for page 15.
  - A local commit on `feat/forge-redesign`.
- [ ] Section end (D7): the frontend Docker image is rebuilt after page 17, not here.
