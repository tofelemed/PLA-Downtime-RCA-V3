# Build tasks — page 39 (Dashboard, `/dashboard`)

**Assumes the Recommended answer of every Ask** in `what-goes-what-stays.md`:
- Ask 1 (a): the plan tiles keep their figures and are renamed Plan · Actual · Below plan · Explained by causes · Not explained by a cause;
- Ask 2 (a): on a declared plant the OEE card shows page 5's not-available line and asks for no OEE;
- Ask 3 (a): the reconciliation status report counts the periods the work lists count (**backend**), page 6 follows, and the card names the others once;
- Ask 4 (a): a server filter for actions waiting for their effectiveness result (**backend**) and one chip on RCA analysis › Actions; the tile drills to it.

With those answers, rulings 1–27 and the SME check (`sme-check.md`) are the build. If an Ask is answered otherwise:
- Ask 1 (b): `plan-tile-model.ts` reads the statement total (`useLossStatement`, first page `total`), the plan trend draws planned and actual only, and the ratio notes and the above-target badge go; tests "plan words" and "plan notes" change. Ask 1 (c): drop W8's words.
- Ask 2 (b): the OEE card keeps its tiles and adds a note "From the computed periods only"; (c): drop W5's declared branch and test "declared OEE".
- Ask 3 (b): the server takes an opt-in `covered=true` and only the dashboard sends it; page 6 and its tests stay. (c): drop the backend task and W13's uncovered line; the help says the counts include periods no plan covers.
- Ask 4 (b): no backend task; the tile carries no drill and its help says where the checks are (W12).

Rules:
- Test first.
- Files ≤ 400 lines (hard stop 500), components ≤ 150 lines, functions ≤ 40 lines, ≤ 4 parameters.
- Tokens only; no hex, no px font sizes.
- Nothing added or removed beyond the rulings and the answered Asks. No file is deleted.
- **No business number in the browser.** Every tile value, ratio, flag, count and "as of" is the server's; the incomplete note reads each response's own counts; the shared-reason line compares the server's reason codes. No sum, share or count is worked out on the page.
- Every request and query key stays, except the OEE requests on a declared plant (Ask 2, not sent) and the two backend filters (Asks 3 and 4). URL keys: `?window=` as today; tile drills add `approved=1` to their targets.
- Run Vitest from `D:/` (uppercase), by folder.
- Tick each task when its tests pass.

## Depends on

- **Shared pieces already built:**
  - layout: `PageHeader` `eyebrow`; `PageBand` with `summary` (phone fold) and its note line; `BandSelect` `widthClass`; `Section framed` with `help`, `actions` (X20); `CardHelp` / `CardHelpContent`; `WarningNote` / `SnapshotStatus` (the incomplete note); `AnalysisSnapshotContext`;
  - tiles and tables: `KpiTile` (`stacked`, `caption`, `drill`), `KpiTileRow`; `DataTable`, `StackedCell`, `useMediaQuery`; `StatusBadge` + `toneIcon`; `ExitGlyph`; `ChartDrills` (page 4); `DurationText`; `formatShortDateTime`; `useCalendarPreference`; `PlantTime`;
  - drills: `statementLink`, `withPeriodList` / `PERIODS_PARAM`, `lossGroupLink` / `noLinkReason` (`pla-analytics/model/links.ts`, `period-list.ts`); `tileDrill` (`downtime-analysis/model/downtime-links.ts`); `RCA_LIST_LINKS`, `eventsHref`, `plaHref`, `stopsToCodeHref`, `dashboardContext` (`dashboard-links.ts`); `withAnalysisContext` (`approved`);
  - declared: `useLossAccountingMode`, `DECLARED_NOT_AVAILABLE`, `DeclaredUnavailable` (page 5);
  - absence: `unavailableReason`, `sharedUnavailableReason` (`kpi-unavailable.ts`); `NoPlanLink`.
- **Backend first (Asks 3 and 4)**, each its own tested change with the OpenAPI snapshot updated (`npm run openapi:v2:update`):
  - B1: `GET /v2/reports/reconciliation-status` counts only covered periods (`planCoveredSql` plus D21's declared-target rule, which page 37's backend task adds) and returns `uncoveredPeriods: number`; Jest: covered vs uncovered fixture, declared unit counted by its target, overdue only among covered. Page 6 (`page6-reconciliation.test.tsx`) re-run and its figures checked.
  - B2: `GET /v2/rca-actions?effectiveness=pending` (baseline set, no post-action result, verification window end set, not cancelled — the summary's own condition, one SQL helper shared with `actionCounts`); Jest: the filter returns exactly the rows the count counts.
  - Until B1 / B2 ship, the frontend builds against the current response: no uncovered line (field absent), Effectiveness pending without a drill (help says why).
- **Page 37's coverage rule** (D21, backend) feeds B1; build B1 after it, or in the same change.

## Files to change

| # | File | Lines now → est. | Change |
|---|---|---:|---|
| W1 | `src/features/pla-analytics/dashboard/analytics-dashboard.tsx` | 53 → ~70 | `PageHeader eyebrow="Overview" title="Dashboard"`; `DashboardBand` (W2); `AnalysisSnapshotContext.Provider` (scope label "<node> · <window>", plant zone) around the cards so `SnapshotStatus` speaks; card order Production vs plan · OEE · Downtime · Asset reliability · (Reconciliation \| Latest loss events) (ruling 4). `data-testid="analytics-dashboard"` stays |
| W2 | `src/features/pla-analytics/dashboard/dashboard-band.tsx` (new) | — → ~70 | `PageBand label="Dashboard scope" summary="<node> · <window>"`: the node in words (`dashboardNodeText(selection)`: "HDPE plant · whole plant", the unit, "<asset> · <unit>"), then `BandSelect id="dashboard-window" label="Time period" widthClass="sm:w-36"` over `DASHBOARD_PRESETS`. Note line: the org-only note (`data-testid="dashboard-org-note"`) or the one asset note (ruling 3). Replaces `dashboard-header.tsx`'s period control and meta |
| W3 | `src/features/pla-analytics/dashboard/dashboard-header.tsx` | 19 → ~10 | Title and eyebrow only, or folded into W1 (its test changes accordingly) |
| W4 | `src/features/pla-analytics/dashboard/dashboard-drills.ts` (new) | — → ~90 | One place for tile drills (ruling 8), each a `KpiDrill` with `approved: true` in the context (ruling 9): `planTileDrill(scope, id)` (Plan / Actual / Below plan → statement `#per-day`, label "Per day"; Explained → losses, "Loss breakdown"; Not explained → reconciliation `?periods=` residual, "Reconciliation"); `oeeTileDrill(scope)` → `/pla-analytics/oee`, "OEE"; `downtimeTileDrill(scope, metric)` → `tileDrill(metric, dashboardDowntimeFilters(scope), { basis: 'summary' })`; `workflowTileDrill(scope, state)` → `?periods=<state>`; `overdueTileDrill(scope)` → reconciliation `#overdue`; `rcaTileDrill(key)` → `RCA_LIST_LINKS` (+ `effectivenessPending` once B2 ships: `/rca?tab=actions&mine=false&effectiveness=pending`); `paretoDrills(scope, groups)` → `ChartDrills` items (reason → `eventsHref(scope, { kinds: 'downtime', reasons })`, null → `stopsToCodeHref(scope)`) |
| W5 | `src/features/pla-analytics/dashboard/oee-section.tsx` | 92 → ~85 | `Section framed title="OEE"` with `actions` "OEE and downtime report" + `ExitGlyph` (analysis roles) and `help={oeeHelp(...)}`. Waits for `useLossAccountingMode(node.unitId)`; declared → `DeclaredUnavailable` and no `useOeeReport` call (Ask 2, ruling 22). Else the five `KpiTile stacked` (no `info`), drill "OEE ↗" (W4), `caption` the per-tile reason or the shared reason under the row (ruling 11); the trend full width; `OeeLossChart` leaves this card (ruling 5). `OeeTiles` keeps its `operationalOnly` path for the daily report (page 40) |
| W6 | `src/features/pla-analytics/dashboard/oee-tile-model.ts` | 44 → ~44 | `oeeTileSpec` returns no `info` and no highlight; the meanings move to W14 word for word |
| W7 | `src/features/pla-analytics/dashboard/production-plan-section.tsx` | 100 → ~110 | `Section framed title="Production vs plan"`; `actions`: the unit-of-measure picker, "Production loss analysis" + `ExitGlyph`; `help={productionHelp(...)}`. Tiles `stacked` with W4 drills; `UnexplainedNotes` read "x % of plan", "x % of below plan", and "Above target" as the danger `StatusBadge` (ruling 12). Right column: `OeeLossChart` (moved, ruling 5) above `TopLossReasons`. Empty text "No approved period in this window yet." when the response's missing count says so, else today's (ruling 10). Split into `plan-tiles.tsx` if it passes 150 lines |
| W8 | `src/features/pla-analytics/dashboard/plan-tile-model.ts` | 38 → ~38 | Titles Plan · Actual · **Below plan** · **Explained by causes** · **Not explained by a cause** (Ask 1, ruling 21); no `info`, no highlight; meanings move to W14 with the formula |
| W9 | `src/features/pla-analytics/charts/plan-trend-bars.tsx` | 46 → ~46 | Legend words "Explained by causes", "Not explained by a cause" (Ask 1). Colours unchanged (D4-C) |
| W10 | `src/features/pla-analytics/dashboard/top-loss-reasons.tsx` | 29 → ~45 | A row with a link target opens it (`lossGroupLink`, reason grouping, approved-only context); a manual-only reason shows `noLinkReason`'s words; "Not categorised" → "Not coded" (ruling 13) |
| W11 | `src/features/pla-analytics/dashboard/downtime-section.tsx` + `downtime-tiles.tsx` + `downtime-tile-model.ts` + `downtime-pareto.tsx` | 42 + 38 + 39 + 28 → ~50 + 45 + 35 + 40 | `Section framed title="Downtime"`; `actions`: `ControllableSwitch`, "Downtime analysis" + `ExitGlyph`; `help={downtimeHelp(...)}`. Tiles `stacked` with W4 drills, no highlight, reason captions. The asset notes leave the card (W2). Pareto: "Not coded" for the null group, the `ChartDrills` line under the chart (W4). Empty texts per ruling 10 |
| W12 | `src/features/pla-analytics/dashboard/reliability-section.tsx` + `rca-tiles.tsx` + `mtbf-trend-chart.tsx` + `top-assets-table.tsx` + `reliability-links.ts` + `reliability-model.ts` | 31 + 68 + 55 + 66 + 12 + 18 → ~40 + 60 + 55 + 70 + 14 + 18 | `Section framed title="Asset reliability"`; links "Cause portfolio ↗" (analysis), "RCA analysis ↗"; `help={reliabilityHelp(...)}`. RCA tiles: values plain (no underline), drills on the foot (W4); Effectiveness pending drills once B2 ships, else none (Ask 4, ruling 24). MTBF chart title "MTBF and mean active repair time (MTTR)", subtitle "Monthly" / "Monthly · last 6 months", the falling chip → warning `StatusBadge` (rulings 12, 14). Most stopped assets: "Repeat causes ↗", downtime null → "No downtime recorded" (ruling 20) |
| W13 | `src/features/pla-analytics/dashboard/reconciliation-tiles.tsx` | 70 → ~80 | `Section framed title="Reconciliation"`; link "Reconciliation & data quality ↗"; `help={reconciliationHelp(...)}`. Tiles stacked with W4 drills (`?periods=<state>`, Overdue `#overdue`), no highlight; "n periods no approved plan covers are not counted · Plans ↗" (`NoPlanLink`) when B1's `uncoveredPeriods` > 0 (Ask 3, ruling 23) |
| W14 | `src/features/pla-analytics/dashboard/dashboard-help.ts` (new) | — → ~230 | `productionHelp`, `oeeHelp`, `downtimeHelp`, `reliabilityHelp`, `reconciliationHelp`, `latestEventsHelp` → `CardHelpContent`, eyebrow "Dashboard", titles "About production vs plan", "About OEE", "About downtime", "About asset reliability", "About reconciliation", "About latest loss events" (ruling 18). Today's tile texts word for word (from `OEE_TILES`, `PLAN_TILES`, `DOWNTIME_TILES`, the RCA `TILES`, `OVERDUE_INFO`, `workflowInfo`); the identity with the live figures; data basis "Approved revisions only · <from> – <to> · by <step> · as of <asOf>"; the declared lines (Asks 2 and ruling 5); the micro-stop line; the coverage line (Ask 3); where each tile leads. Split into two files if it passes 400 lines |
| W15 | `src/features/pla-analytics/dashboard/latest-events.tsx` | 56 → ~80 | `Section framed title="Latest loss events"`, link "Event Hub ↗", `help={latestEventsHelp()}`. Start in the short plant form ("29 Oct 09:30", `formatShortDateTime`). Below 640 px one `StackedCell` column (ruling 16); `rowLabel` and the row click unchanged |
| W16 | `src/features/pla-analytics/dashboard/dashboard-links.ts` | 72 → ~80 | `dashboardDrillContext(scope)` = `dashboardContext(scope)` + `approved: true` (ruling 9); `dashboardDowntimeFilters(scope)` for `tileDrill`; card links keep `dashboardContext` |
| W17 | `src/features/pla-analytics/dashboard/kpi-unavailable.ts` | 27 → ~35 | `approvedEmptyText(response, fallback)`: "No approved period in this window yet." when the response's `dataQuality.missingCount` or `provisionalCount` is above 0 and the card is empty, else the card's own text (ruling 10) |
| W18 | `src/features/pla-analytics/charts/mtbf-trend-lines.tsx` | — → +2 | Legend "Mean active repair time (MTTR)" (ruling 14) |
| W19 | `src/features/rca/…` (page 18's Actions tab filters) | +~15 | With B2: one chip "Effectiveness pending" (`effectiveness=pending` in the URL), as the existing "Overdue" chip (Ask 4). Shared change on page 18, said once |

Every touched component stays under 150 lines; `dashboard-help.ts` is the largest file (~230).

Not changed: `KpiTile` (no API change), `use-dashboard-scope.ts` (scope rule), `dashboard-scope.ts` (presets, approved only), every query hook, the charts' design and colours, `availability-captions.ts`, the route.

## Tests to write first

**T1 — `src/features/pla-analytics/dashboard/page39-dashboard.test.tsx`** (new; `AnalyticsDashboard` at `/dashboard`, `stubV2Fetch`, `actAs`; `vi.setSystemTime('2026-11-13T09:30:00Z')`; plant zone Asia/Tehran)

Fixtures as in `sample.html`: OEE totals (0.924 / 0.938 / 0.994 / 0.992, reconciled 0.924); reconciliation-trend totals in t (plan 1152, actual 1037, shortfall 115, explained 115, unexplained 0, ratios 0); the downtime bundle (19 h 30 min, 2 h 56 min, 10 h 33 min, 220, 0.938); RCA summary (1, 0, 0, 0, 0); reconciliation status (1, 40, 0, 0, 5; overdue 40); five events; the accounting mode computed or declared.

- `header`: eyebrow "Overview" above h1 "Dashboard"; no radio group in the header.
- `band`: a group "Dashboard scope" holds the text "HDPE plant · whole plant" and a combobox "Time period" reading "30 days"; choosing "7 days" sets `?window=7d` (history replaced); with a unit in the plant selection the text reads the unit's name.
- `band note`: with an asset selected, one note "OEE, production and downtime are reported per unit: they show HDPE Extruder 1, the selected asset's unit." and no other "reported per unit" text on the page; org-only → `dashboard-org-note` reads "Organization-wide figures are not available yet: showing HDPE plant."
- `card order`: section headings in order Production vs plan, OEE, Downtime, Asset reliability, Reconciliation, Latest loss events.
- `one help per card`: six buttons "About this card: …", no button named "About Operational OEE" (no tile ⓘ); each dialog's eyebrow reads "Dashboard"; no dialog contains "server".
- `plan words (Ask 1)`: tiles "Plan", "Actual", "Below plan", "Explained by causes", "Not explained by a cause"; no text "Shortfall" or "Unexplained" on the page outside the help's comparison sentence; notes "0 % of plan", "0 % of below plan"; with `unexplainedAboveTarget` a `StatusBadge` "Above target" with `data-tone="danger"`.
- `where lost moved`: `oee-loss` is inside the Production vs plan section, not inside OEE.
- `drills`: Plan's drill href starts with `/pla-analytics/statement` and contains `approved=1` and ends with `#per-day`; Explained → `/pla-analytics/losses`; Not explained → `/pla-analytics/reconciliation?…periods=`; Total downtime → `/downtime/stops`; Planned → `/downtime/stops?…class=planned`; Open investigations → `/rca?open=true`; Draft → `/pla-analytics/reconciliation?…periods=draft`; Overdue → `…#overdue`. Each holds `[data-exit-glyph]`.
- `card links`: "Reconciliation & data quality", "Event Hub", "RCA analysis", "Repeat causes" with `[data-exit-glyph]`; no link text ending in "→"; as `operator`, no "OEE and downtime report" and no "Cause portfolio".
- `declared OEE (Ask 2)`: with the accounting mode declared, the OEE section holds "Not available: this plant declares its losses, so capacity figures are not computed", no `dashboard-oee-*-tile`, and no request to `/reports/oee`; Scheduled availability still shows in Downtime.
- `incomplete note`: a response with `dataQuality.missingCount = 180` and approved only → one "Totals are incomplete:" note per period card naming 180; no "Provisional" text anywhere.
- `approved empty`: the downtime bundle empty with `missingCount > 0` → "No approved period in this window yet." and no "No downtime in this window."
- `absence`: an OEE total with no value → the tile shows "—" and the caption "No calculated periods"; all five sharing the reason → one line under the row, no per-tile caption.
- `tones`: no tile carries the highlight class; the MTBF falling flag → `StatusBadge` warning "MTBF falling 3 months in a row".
- `words`: Top loss reasons and the Pareto read "Not coded" for the null group; the reliability heading reads "MTBF and mean active repair time (MTTR)".
- `latest events`: Start reads "29 Oct 09:30", no cell matches `/\d{4}-\d{2}-\d{2}/`; with `matchMedia('(min-width: 640px)')` false the table has one column and each row's stacked cell holds start, duration, unit, type and reason.
- `reconciliation coverage (Ask 3)`: with `uncoveredPeriods: 12` the card reads "12 periods no approved plan covers are not counted" and a link "Plans" (`/planning`); with 0 or absent, no such line.
- `effectiveness pending (Ask 4)`: with the B2 flag on, its drill href is `/rca?tab=actions&mine=false&effectiveness=pending`; without it, no drill, and its help holds "Links & outcome".
- `errors`: a failed downtime bundle → its card shows Retry and the other cards render.

**T2 — `src/features/pla-analytics/dashboard/dashboard-drills.test.ts`** (new)
- Every builder of W4 for a whole-plant scope and a unit scope: path, `units=`, `window=` or `from`/`to`, `approved=1`; downtime classes; reconciliation states; Pareto items (reason vs Not coded).

**T3 — `src/features/pla-analytics/dashboard/dashboard-help.test.ts`** (new)
- Six helps with eyebrow "Dashboard" and the titles of ruling 18; today's tile texts verbatim (e.g. "OEE component of the calculated periods (not the downtime scheduled availability)"); the identity line "Explained by causes + Not explained by a cause = Below plan" with the given figures; data basis "Approved revisions only"; the declared lines only when `declared`; no "server", "slice", "bucket", "payload".

**T4 — `src/features/pla-analytics/dashboard/dashboard-band.test.tsx`** (new)
- `dashboardNodeText` for plant, unit, asset; the summary text; the select's options equal `DASHBOARD_PRESETS` labels.

**T5 — backend** (`server/pro-act-backend`): B1 and B2 Jest suites as in "Depends on".

## Existing tests to update

| Test | Change |
|---|---|
| `dashboard/analytics-dashboard.test.tsx` | Section order (Production vs plan first); the header has no radio group |
| `dashboard/dashboard-header.test.tsx` | The period control and the org note move to the band (T4); header: eyebrow and title |
| `dashboard/dashboard-headings.test.ts` | Reads `<KpiSection title=…>` from the sources: now `Section framed title=…`; the rule "no card repeats its section name" stays |
| `dashboard/oee-section.test.tsx` | Tooltip assertions ("puts the ISO 22400 text … in the tooltips", "shows '—' and the server reason in the tooltip") → help dialog and caption; the loss chart case moves to the production test; add the declared case |
| `dashboard/production-plan-section.test.tsx` | Tile titles (Ask 1); "explains in the Unexplained tooltip …" → the help; "above target" → `StatusBadge`; the asset note case → T1 band note |
| `dashboard/downtime-section.test.tsx`, `availability-captions.test.tsx` | Tooltips → help; captions stay word for word in the help |
| `dashboard/reliability-section.test.tsx`, `rca-tiles.test.tsx` | Link names; underlined values → foot drills; MTTR words; falling badge |
| `dashboard/latest-events.test.tsx` | Short dates; stacked rows; "Event Hub" link |
| `dashboard/dashboard-links.test.ts` | Drill context with `approved=1`; card links unchanged |
| `dashboard/kpi-tile.test.tsx`, `kpi-parts.test.tsx`, `kpi-unavailable.test.ts`, `use-dashboard-scope.test.tsx` | Run; `kpi-unavailable` gains `approvedEmptyText` cases |
| `pla-analytics/page6-reconciliation.test.tsx` | Re-run after B1; its counts follow the coverage rule (Ask 3) |
| `rca/pages/page18-rca-tabs.test.tsx` | With W19, the Actions tab's chip row gains "Effectiveness pending" |
| `e2e/personas/operator-analytics-tasks.spec.ts` (line 79) | `getByRole('radiogroup', { name: 'Time period' })` → `getByRole('combobox', { name: 'Time period' })`. Not run on the shared plant without the owner's go |
| `e2e/a11y.spec.ts`, `e2e/hdpe-visual.spec.ts` | Dashboard baselines change (layout); run only with the owner's go |

## Shared pieces reused (no copies)

- Layout: `PageHeader`, `PageBand`, `BandSelect`, `Section framed`, `CardHelp`, `WarningNote`, `SnapshotStatus`, `AnalysisSnapshotContext`.
- Tiles and tables: `KpiTile`, `KpiTileRow`, `DataTable`, `StackedCell`, `StatusBadge`, `ExitGlyph`, `ChartDrills`, `DurationText`, `PlantTime`, `formatShortDateTime`.
- Drills: `statementLink`, `withPeriodList`, `lossGroupLink`, `noLinkReason`, `tileDrill`, `RCA_LIST_LINKS`, `eventsHref`, `plaHref`, `stopsToCodeHref`, `withAnalysisContext`.
- Declared: `useLossAccountingMode`, `DeclaredUnavailable`, `DECLARED_NOT_AVAILABLE`.
- Absence: `unavailableReason`, `sharedUnavailableReason`, `NoPlanLink`.

Shared changes, said once (owner rule "change everywhere and say so"):
- `OeeTiles` (shared with the daily report, page 40): no tile `info`; the daily report's OEE card shows its help instead (page 40 builds that).
- `OeeLossChart`: moves card on this page only; no other caller.
- Page 18's Actions tab gains one chip (W19, Ask 4).
- Page 6 (Reconciliation & data quality) changes its counts with B1 (Ask 3).
- **Files left without a caller:** `dashboard/kpi-section.tsx`, `dashboard/time-period-control.tsx`; `RCA_LIST_LINKS.myOverdueActions` and `.recommended` stay unused. Kept, deleted only with the owner's go.

## Out of scope — needs the backend, another page or the owner (flagged, not built)

- **B1 and B2** are inside Asks 3 and 4 (backend, with migrations: none; OpenAPI snapshot: yes).
- **The demo plant's empty tiles under approved only:** the OEE reason under approved only reads "No calculated periods" although the periods are calculated drafts; the server's reason code should say "no approved period" (`reasonText`). Flagged for the backend; the incomplete note (ruling 10) says the truth meanwhile.
- **Chart pass (D16):** date axes in the short plant form, the OEE trend's single-dot look on sparse windows, status colours drawn as series (C1-28: "Where production was lost" bars in danger and warning colours, Pareto bars in danger red).
- **Organization-wide figures** (DECISIONS 2026-10-24): not available; the note stays.
- **A "Stops to code" tile** (downtime-sme page check): not added; it would be a new figure (owner's call); the Pareto's Not coded drill opens the same list.
- **Records outside this folder** at the records step: `word-changes.md`; `changes-tracker.md`; the `page-order.md` tick for page 39; `plans/DECISIONS.md` (Asks 1–4); the pla-sme `references/figure-sources.md` Dashboard row (drill targets, words); the downtime-sme `references/page-checks.md` Dashboard line; the rca-sme page check line.
- **Live captures and plant e2e** on the :8071 preview; HDPE-TRAIN shows the declared OEE line and the filled cards; the demo plant shows the incomplete notes. No seeding without the owner's go.

## Close

- [ ] Lint, typecheck, build. Unit tests by folder: `pla-analytics/dashboard` (page 39, drills, help, band, the updated suites), `pla-analytics` page 6, `rca` page 18 tabs, `downtime-analysis` (shared `tileDrill` unchanged; run its links test). Backend: the B1 and B2 suites.
- [ ] Screenshots on the :8071 preview:
  - HDPE-TRAIN as admin at 1440 / 1000 / 390, day and night; reza, sara, leila, farid, neda and omid at 1440;
  - an asset chosen in the header (the one band note); the six help dialogs;
  - the demo plant's manager at 1440 and 390 (incomplete notes, "No approved period in this window yet.").
  - No sideways scroll at 390.
- [ ] Records:

  | Where | Was | Now |
  |---|---|---|
  | Header | "Dashboard" + time period buttons | eyebrow "Overview", title "Dashboard"; the period in the band |
  | Plan tiles | Shortfall · Explained loss · Unexplained | Below plan · Explained by causes · Not explained by a cause |
  | Plan notes | "x % of shortfall", "above target" (red text) | "x % of below plan", "Above target" (danger badge) |
  | Card links | "Details →", "All events →", "Investigations →", "All repeat causes" | "Reconciliation & data quality ↗", "Event Hub ↗", "RCA analysis ↗", "Repeat causes ↗" |
  | Reliability chart | "MTBF and MTTR", "monthly · last 6 months" | "MTBF and mean active repair time (MTTR)", "Monthly · last 6 months" |
  | Uncoded groups | "Not categorised" | "Not coded" |
  | OEE on a declared plant | five tiles and a trend | "Not available: this plant declares its losses, so capacity figures are not computed" |
  | Empty under approved only | "No downtime in this window." | "No approved period in this window yet." + "Totals are incomplete: …" |
  | Latest loss events | "2026-10-29 09:30" | "29 Oct 09:30" |

  - A `changes-tracker.md` entry; the `page-order.md` tick for page 39.
  - A local commit on `feat/forge-redesign`.
