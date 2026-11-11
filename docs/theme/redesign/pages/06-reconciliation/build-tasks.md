# Build tasks — page 6, Reconciliation & data quality (`/pla-analytics/reconciliation`)

Approved by standing approval D12 (plan.md): the 22 rulings in `what-goes-what-stays.md` and the 2 asks in `sme-check.md` are taken as recommended.

Rules:
- Write each test first.
- Files ≤ 400 lines (hard stop 500); components ≤ 150; functions ≤ 40.
- Tokens only; no hex, no px font sizes.
- Nothing added or removed beyond the rulings, and no number computed in the browser beyond formatting. Example: no "periods with actuals" subtraction, no column total.
- Run Vitest from `D:/` (uppercase), one folder or a few suites at a time. Tick each task when its tests pass.

**Depends on** the page 3 build already in the working tree:
- T6: `components/view-row.tsx`, `PlaFootStrip` `views`, `nextViewMode` / `viewHref`.
- T8: `AnalyticsCard` `help` / `titleHidden`, the `SnapshotStatus` warning note and the automatic "Data basis".
- T11: `NoPlanLink` "Plans ↗".
- T12: the pager rule.

**Shared with page 5** (`05-oee/build-tasks.md` O2): the `AnalyticsCard` option that leaves out the in-card incomplete note. Whichever page builds first creates it and the other reuses it.

**Shared with page 4**: `pla-analytics-page.tsx` gains a second `views` entry (Trends). Merge the two by page key; do not copy the views object.

## Files to change

| File | Lines now | Change |
|---|---:|---|
| `src/features/pla-analytics/pla-analytics-page.tsx` | 105 | `views` for `reconciliation`: `{ param: 'inspection', options: INSPECTION_MODES, reset: [PERIODS_PARAM] }`, passed to `ViewRow` (label "Reconciliation & data quality views") and to `PlaFootStrip` (rulings 1, 2, 20) |
| `src/features/pla-analytics/components/view-picker.tsx` | 70 | Remove the reconciliation `ModeField` ("Inspect") and the `INSPECTION_MODES` import (ruling 1) |
| `src/features/pla-analytics/components/view-row.tsx` | 39 | Optional `reset?: readonly string[]`: those parameters are dropped from every view link. Default none, so Loss breakdown and Trends are unchanged (ruling 2) |
| `src/features/pla-analytics/model/view-modes.ts` | 49 | `viewHref(location, param, value, first, reset = [])`: deletes `reset` parameters. The default keeps today's output |
| `src/features/pla-analytics/components/pla-foot-strip.tsx` | 42 | `views.reset` passed to `viewHref` for the next-view link |
| `src/features/pla-analytics/tabs/reconciliation-tab.tsx` | 148 | Composition only, as in the list below. Counts and the overdue table move out |
| `src/features/pla-analytics/tabs/status-counts.tsx` (new) | — | `CountRow` / `CountChip` moved from `reconciliation-tab.tsx`, as in the list below (ruling 7) |
| `src/features/pla-analytics/tabs/overdue-card.tsx` (new) | — | `ReportCard` titled by `overdueTitle(count, listed)`, as in the list below (rulings 5, 8–11) |
| `src/features/pla-analytics/tabs/period-cells.tsx` (new) | — | Shared by the overdue card and the period list, as in the list below |
| `src/features/pla-analytics/tabs/period-list.tsx` | 76 | Columns from `period-cells.tsx` (Period link, State, Unaccounted); Unit hidden with one unit; the link column goes; no-plan line above the table when no loaded row has a plan; `info` → `help` from `periodListHelp`; "Back to the counts" kept (rulings 9–11, 17) |
| `src/features/pla-analytics/model/period-list.ts` | 50 | `periodListTitle({ kind: 'quality' })` → "Periods · Actuals & quality" (ruling 16) |
| `src/features/pla-analytics/tabs/quality-tab.tsx` | 55 | As in the list below (rulings 15, 16, defect 1) |
| `src/features/pla-analytics/model/reconciliation-help.ts` (new) | — | Pure `CardHelpContent` builders, as in the list below. ≤ 400 lines; split into `status-help.ts` / `quality-help.ts` if longer |
| `src/features/pla-analytics/model/reconciliation-card.ts` (new) | — | Pure helpers: `overdueTitle(count, listed, number)`; `noPlanForAll(rows)` (every row has `planId === null`, at least one row); `oneUnitScope(scope, units)` (as in `lines-without-event.tsx`); `windowCrossesYear(scope)` (as in `loss-events.tsx`) |
| `src/features/pla-analytics/model/period-label.ts` | 10 | `periodLabel(row, timeZone, pref, withYear = false)`: date from `formatShortDate(row.localDate, pref, withYear)` ("18 Oct"), then shift and start time: "18 Oct A · 06:00" (ruling 12) |
| `src/lib/dates/short-date.ts` | 70 | `formatShortDate(isoDate, opts, withYear = true)`. The default keeps every current caller unchanged; `false` leaves out the year. Persian months as today |
| `src/features/pla-analytics/tabs/lines-without-event.tsx` | 67 | Passes `withYear` (window crosses a year) to `periodLabel`. A shared change: page 3's lines card shows "18 Oct A · 06:00" too |
| `src/features/ux-kit/labels/status-tones.ts` | 95 | `RESIDUAL_STATE_TONES`: `balanced`, `within_tolerance` success; `unaccounted`, `over_accounted`, `conflict` danger; `overproduction`, `not_computable` neutral. These are `ResidualStateBadge`'s tones (ruling 8) |
| `src/features/ux-kit/status-tone.ts` | 32 | Tone-to-glyph helper, unless one exists (none found on 12 Nov): success → `StatusIcon.success`, warning → `StatusIcon.warning`, danger → `StatusIcon.error`, info → `StatusIcon.info`, neutral → none |
| `src/features/pla-analytics/components/analytics-card.tsx` | 155 | Only if page 5 has not added it: the option that leaves out the in-card incomplete note, default unchanged |

What moves where in the new and split files:

- **`reconciliation-tab.tsx`** (composition only):
  - An `AnalyticsCard` for the counts. On the PLA page it gets `titleHidden`, the page-5 option that leaves out the note (ruling 4), and `help` from `statusCardHelp`.
  - The first row label reads "Workflow (43 periods)" on PLA. The Held up row and the quiet first revision stay PLA-only (`onPla`).
  - Then `<OverdueCard>` when `data` exists.
  - Reports (no snapshot context) keeps its title, ⓘ and rows text (ruling 18).
- **`status-counts.tsx`** (moved from `reconciliation-tab.tsx`):
  - One neutral chip look. A non-zero linked count is a `Link` styled as a link (`text-action-primary`, underline on hover). Zero counts are muted; unlinked counts are plain.
  - Every `data-testid` / `data-key` / `data-count` is kept.
  - The accessible name keeps its form, with `plural`: "List the 1 period: Not calculated" (today "1 periods").
- **`overdue-card.tsx`** (new):
  - Columns: Unit (hidden with one unit), Period (link cell), State (badge plus " · revision n" as today), Unaccounted (badge or "—"), Age (`ageText`).
  - The no-plan line above the table when `noPlanForAll(rows)`.
  - Client pager 20 rows, as today; "Nothing overdue." when empty.
  - `help` from `overdueCardHelp`, on PLA only.
- **`period-cells.tsx`** (new, shared by the overdue card and the period list):
  - `PeriodCell`: an underlined `Link` to `periodRowHref` / `/plans/:planId/periods/:periodId` carrying the given `data-testid` (`overdue-link`, `period-list-link`) and `data-period-id`, or plain text without a plan. The inner `overdue-period` / `period-list-row` span is kept.
  - `WorkflowBadge`: `StatusBadge`, tone from `GRID_WORKFLOW_TONES`, glyph from the tone.
  - `ResidualBadge`: `StatusBadge`, tone from `RESIDUAL_STATE_TONES`; "—" for null.
  - `RowNoPlan` (`NoPlanLink`) under the label when only some rows lack a plan.
  - `NoPlanLine`: "No approved plan covers these periods" plus `NoPlanLink`'s "Plans ↗" rule (`canViewAnalysis`), `data-testid="no-plan"`.
- **`quality-tab.tsx`**:
  - Pass `approvedOnly`; on PLA, `titleHidden`; `help` from `qualityCardHelp`.
  - `actions`: `Link` "Periods ↗" to `dispositionsLink(scope)`.
  - Body: the shared `CountRow` look. "Periods (43)" with "Without actuals: n"; "Quality state (40 slices)"; "Coverage" bands; "Lowest coverage" (`formatRatio`, "—" when null); one "Output (t)" row per `quantities` entry with "Measured … · Estimated …" (`formatDecimal`, no unit per figure); "(unit unknown)" when `uom` is null.
  - `quality-coverage` / `quality-state` / `coverage-band` test ids are kept.
- **`model/reconciliation-help.ts`** (new):
  - `statusCardHelp(data, number)`: What it shows · How the figures fit together (lines with the server's `periods`) · Figures (four terms) · Where the figures lead · When figures are missing · a "Revision" sentence ("current revision; the Revision choice sets only the Provisional mark").
  - `overdueCardHelp(sla, overdueCount, listed)`: What it shows (the SLA hours) · Figures · Where the figures lead (the 50 limit) · When figures are missing · Data basis ("Reconciliation SLA policy version n").
  - `qualityCardHelp(approvedOnly, slices)`: What it shows · How the figures fit together · Figures (quality states by the server rule, coverage ≠ the note's share) · Where the figures lead · When figures are missing (declared sentence) · the window and revision basis.
  - `periodListHelp(scope, filter)`: the old `info` text, plus "Where the rows lead".
  - No helper prints a number the server did not send. The automatic "Data basis" from `AnalyticsCard` comes last.

Tests changed with the build (old selectors or texts):

| File | What changes |
|---|---|
| `src/features/pla-analytics/pla-pages-cleanup.test.tsx` | "Reconciliation: the period count is in the title …": the heading is sr-only "Reconciliation status and age"; "Workflow (3 periods)" is visible; the help button is "About this card: Reconciliation status and age"; there is no "Inspect" field, and the views row marks "Reconciliation status". "Nothing overdue." test unchanged |
| `src/features/analysis-navigation/analysis-page-flows.test.tsx` | "loads quality coverage on demand": click the views-row link "Actuals quality coverage" instead of `getByLabelText('Inspect')`; same request assertions |
| `src/features/pla-analytics/period-list.test.tsx` | `period-list-link` is now the period cell's link; same href `/plans/plan-a/periods/p1`; the `no-plan` text is unchanged for a mixed list |
| `src/features/pla-analytics/qa-pla-fixes.test.tsx` | `periodLabel(… '2026-10-17', 'C', '2026-10-17T18:30:00.000Z' …)` → "17 Oct C · 22:00"; with `withYear`, "17 Oct 2026 C · 22:00" |
| `src/features/pla-analytics/lines-without-event.test.tsx` | Period text in the plant short form if a test reads it; the href assertion is unchanged |
| `e2e/pla-analytics-an02.spec.ts` | Stale before this page: `getByTestId('tab-reconciliation')` → `page.goto('/pla-analytics/reconciliation?…')` or the tab link by name; the "Actuals quality coverage" button → the views-row link. The count, overdue-link href and period-list assertions stay as they are |
| `e2e/personas/manager-6-analytics.spec.ts` | Same stale `tab-reconciliation` → the tab link by name; the count assertion is unchanged |

## Tests to write first

New page test `src/features/pla-analytics/page6-reconciliation.test.tsx`.
- Harness: copy `page3-loss-breakdown.test.tsx` (mocked env with `units` of one or two, `useProductionDayStart`, the acting-user auth mock, fetch fixtures).
- Fixtures:
  - `/v2/reports/reconciliation-status` with `periods: 43`, workflow `none 1 · draft 37 · approved 5`, residual `balanced 6 · not_computable 37`, ages, `waitingForData 0`, `sla { version: 3, submitWithinHours: 12, approveWithinHours: 24 }`, and `overdue` rows with and without `planId`.
  - `/v2/reports/actuals-quality`.
  - `/v2/period-summaries`.
  - Envelope `coverage.ratio` 0.98, `missingCount` 1.

| # | Test name | Key assertions |
|---|---|---|
| 1 | `1 · the two inspections are a row of views, ?inspection= kept, no "Inspect" select` | `navigation` "Reconciliation & data quality views" has links `['Reconciliation status','Actuals quality coverage']`. The first has `aria-current="page"` and no `inspection`; the second's href has `inspection=quality`. `queryByLabelText('Inspect')` is null |
| 2 | `2 · switching views closes an open period list` | Open `?periods=draft`: the "Actuals quality coverage" href has no `periods`. On `?inspection=quality&periods=draft`, the "Reconciliation status" href has neither `inspection` nor `periods`. The foot strip's next link has no `periods` |
| 3 | `3 · status card: title for screen readers, the period count on the first row, no incomplete note` | The heading "Reconciliation status and age" has class `sr-only`. Visible text "Workflow (43 periods)". `queryByTestId('snapshot-incomplete')` is null inside `pla-reconciliation` while coverage is 0.98. One `provisional-mark` in the card |
| 4 | `4 · count chips: links only for non-zero workflow and Unaccounted counts, names kept` | `workflow-count-link` `data-key`s are `['none','draft','approved']`; `residual-count-link` `['balanced','not_computable']`; `age-count` and `held-count` contain no `a`. The Draft link's accessible name is "List the 37 periods: Draft", and Not calculated's is "List the 1 period: Not calculated". Clicking Draft sets `periods=draft` |
| 5 | `5 · overdue is its own card; count and truncation in its title` | `overdueCount 38` with 38 rows: heading "Overdue (38)" in its own `section`. `overdueCount 120` with 50 rows: "Overdue (120, the 50 oldest)" and no text "Listing the". The help button is "About this card: Overdue (38)". Empty → "Nothing overdue." and no table |
| 6 | `6 · overdue rows: the period opens its page; no link column; badges for state and Unaccounted` | Column headers are `['Period','State','Unaccounted','Age']` (one unit). The period cell link has `data-testid="overdue-link"` and href `/plans/plan-a/periods/p2`. A `draft` state is a `StatusBadge` with `data-tone="neutral"`; `stale` → `data-tone="warning"` with an `svg`; residual `unaccounted` → `data-tone="danger"` with an `svg`; null residual → "—"; a second revision reads "· revision 2", a first revision shows no revision |
| 7 | `7 · no plan said once when no row has a plan, per row otherwise` | All rows `planId: null`: one `no-plan` "No approved plan covers these periods · Plans ↗" above the table, and no text "no plan" (lowercase). Mixed rows: `no-plan` inside the row without a plan only. Operator (`canViewAnalysis` false): no "Plans ↗" |
| 8 | `8 · Unit column only with several units` | `units: [u1]` → no "Unit" header (overdue and list). Two units and no `units` filter → "Unit" first |
| 9 | `9 · periods read "18 Oct A · 06:00"; the year only across a year` | Overdue row `localDate 2026-10-18`, shift A, start 02:30Z, Asia/Tehran → "18 Oct A · 06:00". A window from 2025-12-20 to 2026-01-10 → "18 Dec 2025 A · 06:00" for a December row |
| 10 | `10 · help per card: sections and basis` | Status dialog h3 list: `['What it shows','How the figures fit together','Figures','Where the figures lead','When figures are missing','Data basis']`. It contains "current revision", "plan-ledger" and "43 periods", and the text "Age, Held up" with "no list". Overdue dialog contains "12 h", "24 h", "waiting for data is not counted", "SLA policy version 3" and "50 oldest". No dialog text matches `/ISO 22400/` |
| 11 | `11 · actuals quality: title for screen readers, rows, unit in the label, note says approved` | The heading "Actuals quality coverage" has class `sr-only`. Visible "Periods (43)", "Without actuals: 3", "Quality state (40 slices)", "Lowest coverage" with "62 %", "Output (t)" with "Measured 1,826.40 · Estimated 41.20" and no " t" after the figures. Two uoms → two Output rows; `uom: null` → "Output (unit unknown)". With `approved=1` the note reads "… of periods approved (1 period missing)." |
| 12 | `12 · actuals quality drills to every period's Actuals & quality` | Link "Periods ↗" href has `/pla-analytics/reconciliation`, `periods=quality` and the same `from`, `to`, `units`. Following it shows the list titled "Periods · Actuals & quality", whose row link ends in `/actuals`. The quality help says "not the share of periods calculated" |
| 13 | `13 · period list: help instead of ⓘ, back link kept, Show more kept` | `pla-period-list` has a button "About this card: Periods · Draft" and no `KpiInfo` trigger. `period-list-back` is present and drops `periods`. With a next cursor, "Show more" is present |
| 14 | `14 · the foot strip steps the views, then the next tab of the role` | No `inspection` → "Next: Actuals quality coverage →". `inspection=quality` with a money role → "Next: Loss valuation →" to `/pla-analytics/valuation`. Operator on a declared plant (`useLossAccountingMode` mocked declared) → no next link. Operator on a computed plant → "Next: Capacity gap →" |
| 15 | `15 · operator: same cards and drills, no exit link` | Capabilities without money: no "Reports & exports ↗". Count links and the "Periods ↗" link are present. Period cell links are present (`canReachPeriodQuality`) |

Unit tests, written first next to their code:

| File | Key assertions |
|---|---|
| `model/reconciliation-card.test.ts` | `overdueTitle(38, 38)` = "Overdue (38)"; `overdueTitle(120, 50)` = "Overdue (120, the 50 oldest)"; plant digits applied. `noPlanForAll([])` is false; all null → true; one plan → false. `windowCrossesYear` both ways |
| `model/reconciliation-help.test.ts` | Status: four figure terms in order Workflow, Unaccounted, Age (not approved), Held up; "How the figures fit together" uses the given `periods` and no other number; no "Data basis" section of its own (the card adds it). Overdue: hours and version from `sla`; the 50 sentence only when `overdueCount > listed`. Quality: each state's rule (Complete, Partial, Missing, Conflict) and the declared sentence. List: the quality filter adds the lot-disposition sentence |
| `model/period-list` (extend `period-list.test.tsx`) | `periodListTitle({ kind: 'quality', state: 'quality' })` = "Periods · Actuals & quality"; the workflow and residual titles are unchanged |
| `model/view-modes` (extend) | `viewHref(loc, 'inspection', 'quality', 'status', ['periods'])` drops `periods`; **without `reset` every output is unchanged** (Loss breakdown, Trends) |
| `components/view-row.test.tsx` (extend) | With `reset`, every link drops those parameters; without it the links are unchanged |
| `src/lib/dates/short-date` (extend its test) | `formatShortDate('2026-10-18', {}, false)` = "18 Oct"; the default still has the year; Persian with `false` gives the day and month only, digits applied |
| `ux-kit/labels/status-tones` (extend `labels.test.ts`) | `RESIDUAL_STATE_TONES` covers all seven `RESIDUAL_LABELS` keys with the tones of ruling 8; the tone-to-glyph helper gives none for neutral |
| `tabs/status-counts.test.tsx` (new, small) | Linked chip is a link with the action class; a zero count is not a link and is muted; `data-*` attributes kept |

`e2e/personas/manager-6-analytics.spec.ts` and `e2e/pla-analytics-an02.spec.ts` are updated as listed above and run at the end of the PLA section, with the owner's go-ahead (CLAUDE.md: ask before full-plant e2e).

## Shared components reused (no change unless listed above)

**Page frame:** `ViewRow` and `PlaFootStrip`, both with the opt-in `reset`; `ScopeActions`; `AnalyticsFilters`.

**Cards:** `AnalyticsCard` (`help`, `titleHidden`, `approvedOnly`, the page-5 note option); `ReportCard` (`help`, `actions`); `CardHelp` (`ux-kit/card-help`); `SnapshotStatus` / `WarningNote` (quality card only); `ProvisionalMark`.

**Tables:** `DataTable` (client pager on the overdue table; append pager on the period list) with the T12 pager rule.

**Badges and wording:** `StatusBadge` and `StatusIcon`; `GRID_WORKFLOW_TONES`, `GRID_WORKFLOW_LABELS`, `RESIDUAL_LABELS`; `NoPlanLink` / `NO_PLAN_TEXT`; `plural`, `displayCount`.

**Links and data:** `withPeriodList`, `periodRowHref`, `periodListQuery`, `parsePeriodListFilter`, `dispositionsLink`; `usePeriodSummaryList`, `useReconciliationStatus`, `useActualsQuality`.

**Formatting:** `ageText`, `formatRatio`, `formatDecimal`, `formatShortDate`, `useCalendarPreference`.

Shared changes, said once (owner rule "change everywhere and say so"):
- `ViewRow` / `viewHref` / `PlaFootStrip` `reset` is opt-in.
- `periodLabel` changes on this page, on page 3's lines-without-event card and on the Reports "Reconciliation" view.
- `formatShortDate`'s new argument defaults to today's output.
- `RESIDUAL_STATE_TONES` and the tone-to-glyph helper are new shared sources; the period grid (page 9) adopts them in its own phase.
- `ReconciliationTab`'s look changes on Reports too (ruling 18).

## Out of scope — backend or other pages (flagged, not built)

- **Status counts ignore the Revision choice in their figures but not in their envelope.** The counts and lists use the current revision. The envelope's coverage, missing count and `isProvisional` follow `approvedOnly` (`periodStats` over the shown revision). A status envelope on the current revision would make the help sentence unnecessary. That is a server change (`v2/pla-reports/pla-reports-v2.service.ts` `reconciliationStatus`).
- **No list behind age, waits, escalation or overdue.** `/v2/period-summaries` filters only by `workflowState` and `residualStates`. Overdue, waiting-for-data, escalation-level or age filters would let those counts drill. This is a new API filter plus an OpenAPI snapshot update.
- **Overdue list capped at 50** (`OVERDUE_LIST_LIMIT`) with no paging of the rest.
- **Declared plants and actuals quality.** Declared mode bypasses the actuals run (`docs/PLA_DECLARED_MODE_PLAN.md`), so `actuals-quality` may count HDPE-TRAIN periods "without actuals". Verify at build. Counting the production loss event's actual as the slice's actual is a server decision for the data owner.
- **Data basis names the OEE policy.** The envelope's `policyVersion` lists only `oee_policy` versions, so the automatic "Data basis" line on reconciliation cards names the OEE policy. The SLA version, which governs "overdue", comes from the status data and goes into the Overdue help.
- **Reports page (page 40).** The count links on `/reports?view=reconciliation` add `?periods=`, which Reports ignores, so the click does nothing. Recommended there: link the counts to this page with the scope (`reconciliationLink` plus `periods=`), and move Reports onto card help.

## Close

- [ ] Lint, typecheck and build. Unit tests by folder: `pla-analytics/tabs`, `pla-analytics/model`, `pla-analytics/components`, `analysis-navigation`, `ux-kit/labels`, `lib/dates`, plus the page test.
- [ ] Screenshots at 1440 / 1000 / 390, day and night, on the :8071 preview, as admin, reza, omid, sara, leila and farid on HDPE-TRAIN. Cover the status, quality and `?periods=draft` states and every help dialog. No sideways scroll. Check ruling 22 (declared actuals) on this plant.
- [ ] Records:
  - `word-changes.md`: "Workflow (n periods)", "Overdue (n, the 50 oldest)", "No approved plan covers these periods", "Periods · Actuals & quality", "Periods ↗", "Output (t)", "Measured · Estimated", the period date form, and "List the 1 period".
  - A `changes-tracker.md` entry, the `page-order.md` tick for page 6, and a local commit on `feat/forge-redesign`.
