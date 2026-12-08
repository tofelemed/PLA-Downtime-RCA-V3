# Figure sources: where every PLA figure comes from

Read this before placing two figures side by side, renaming a figure, or adding a drill. Server paths are under `server/pro-act-backend/src/`, frontend paths under `src/`. Checked against the code on 12 Nov 2026.

## 1. Common scope rules

| Rule | Where |
|---|---|
| Periods whose UTC start is in `[from, to)`; tenant and units from the caller's identity, never a query parameter | `v2/pla-reports/scope-periods.ts`, `v2/reports/report-scope.ts` |
| Shown revision per period: approved, else the open draft; "approved only" = approved revisions only | `shownSelector` in `v2/pla-reports/scope-periods.ts` |
| Envelope: `coverage.ratio` = periods with a run ÷ periods; `dataQuality.missingCount` = periods without a run; `provisionalCount` = with a run but not approved | `reportEnvelope` in `v2/reports/kpi-reports-v2.view.ts` |
| `isProvisional` = drafts in scope **or** the report's own flag (loss tree: any total unvalued or mixed; the provisional-FX part of this flag goes with the FX columns in P8 <!-- pending P8 -->) | same; `PlaReportsV2Service.lossTree` |
| Shown as provisional in the UI: approved only + coverage < 1 → not provisional (incomplete instead) | `features/pla-analytics/model/provisional.ts` |
| One URL scope for every widget of a page (`units`, `from`, `to`, `window`, `approved`, `ledger`, view parameters) | `features/pla-analytics/model/analytics-scope.ts` |
| Money metrics fall back to quantity without `canViewMoney`; the server answers 403 `MONEY_NOT_VISIBLE` | `model/money-access.ts`, `auth/money/money-access.ts` |

## 2. Figure families

| Figure family | Endpoint | Server code | Revision basis | Includes | Sign / null |
|---|---|---|---|---|---|
| Loss accounting statement (window total, rows) | `GET /v2/reports/loss-statement` | `v2/loss-statement/loss-statement-v2.service.ts`, `loss-statement.ts`, `statement-sum.ts` | Shown revision **after saved decisions** (reconciliation outcomes + decision lines + run lines not decided: gain, transitions, classified) | 13 figures (SKILL §3.5); tolerance row also holds bridge lines | Shortfall and unaccounted signed; null = unknown; total only over complete periods, `incomplete` count; `uom_mixed` → no total; total on page one only |
| Day statement | `GET /v2/production-days/:unitId/:localDate` (field `accounting`) | `LossStatementV2Service.day`, `v2/close/production-days-v2.controller.ts` | Shown revision of each period of the unit-day | same | same |
| Period statement | `GET /v2/production-periods/:id/reconciliation` (field `statement`) | `v2/loss-statement/revision-statement.ts`, `v2/reconciliation/reconciliation-v2.service.ts` | The revision the period page shows | same | same |
| Scope waterfall | `GET /v2/reports/scope-waterfall` | `PlaReportsV2Service.scopeWaterfall` | Shown revision after decisions | Plan: target → each loss kind → tolerance adjustment → unaccounted / over-accounted → overproduction → actual. Capacity: capacity → exclusion → A → P → Q → gain → residual → good | Slices with unknown figures listed as excluded with reasons; `closes` checked on the server; mixed units refused |
| Loss tree, top opportunities | `GET /v2/reports/loss-tree` | `v2/pla-reports/loss-tree-report.ts` | Approved revision: the approved lines. Otherwise the **run's lines before decisions** (stated by `lossLinesNote`) | Kinds `schedule_exclusion`, availability, performance, quality, transition allowance / overrun, bridge, `unaccounted_classified`. Not: gain, tolerance adjustment, residual, reversals | One metric at a time; value null → "Not valued (<reason>)"; Pareto shares of the listed total; top 10 valued reasons per currency |
| Loss events and their attributed loss | `GET /v2/production-events`, loss tree `groupBy=event` | `lossEventsQuery`, `eventLossQuery` in `model/analytics-scope.ts` | Same as the loss tree | Stops, slowdowns, quality losses, production losses; never superseded or retracted | Keyset list, no row count |
| Lines with no event | `GET /v2/reports/lines-without-event` | `v2/pla-reports/lines-without-event.ts` | Same as the loss tree | Manual lines, 50 largest + total, evidence, period link | — |
| Reconciliation trend (PLA Trends "Unaccounted over time", Dashboard plan tiles) | `GET /v2/reports/reconciliation-trend` | `v2/pla-reports/reconciliation-trend-bucket.ts` | Shown revision | plan, actual, **shortfall = Σ max(gap, 0) per slice**, **unexplained = positive residual + tolerance adjustment + classified Unaccounted lines, capped at the slice shortfall**, explained = shortfall − unexplained; ratios unexplained / plan and / shortfall; target from the tolerance policy | Not the statement's figures (SKILL §3.10) |
| Reconciliation status | `GET /v2/reports/reconciliation-status` | `v2/pla-reports/reconciliation-status-report.ts` | Current revision | Workflow and residual state per period, age buckets, overdue list (SLA) | — |
| Actuals quality | `GET /v2/reports/actuals-quality` | `v2/pla-reports/actuals-quality.ts` | Shown revision | Quality state and coverage band per slice, measured vs estimated | Missing actuals stay null |
| Operational / reconciled OEE | `GET /v2/reports/oee` | `domain/kpi/operational-oee.ts`, `reconciled-oee.ts` | Stored `kpi_results` of the shown runs | A, P, Q, OEE with numerator and denominator; multi-period = sums of terms | "Not available: <reason>"; rows with no approved plan read "No approved plan covers this period" |
| Loss value | `GET /v2/reports/loss-value` (`groupBy=unit` margin, `groupBy=component` economic impact only) | `v2/reports/loss-value-report.ts` | Approved: reconciled valuation stored at approval. Otherwise the run's valuation of the shown run | One view per request; USD only (P2, decision 9); status valued / mixed / unvalued; the `fxProvisional` flag stays in the response until P8 drops the FX columns <!-- pending P8 --> | null → "Not valued (<reason>)", never 0; `BREAKDOWN_NEEDS_ECONOMIC_VIEW` for components on another view |

Consequence for layout: with drafts included, the loss tree, top opportunities and loss value read the run **before** the engineer's decisions, while the statement and waterfall read them **after**. Their totals can differ for a good reason; never present them as one figure.

## 3. PLA pages and their drills

Pages: `src/features/analysis-navigation/analysis-pages.ts`; drills: `src/features/pla-analytics/model/links.ts`.

| Page (route) | Main content | Drill targets | Gating |
|---|---|---|---|
| Overview (`/pla-analytics`) | Waterfall on the chosen ledger; tiles Plan target or Sustained capacity, Actual good; closes badge; incompleteness note | Bar → loss events of that OEE component; quality → periods' dispositions; Unaccounted / over-accounted / residual → Reconciliation (`waterfallBarLink`); opening tile → statement per-day rows ("Per day", plan ledger) or Capacity gap ("Rates", capacity ledger) (`waterfall-tab.tsx`, redesign D6) | Capacity ledger hidden in declared mode; "Export period summary" money roles only |
| Accounting statement (`/pla-analytics/statement`) | Window total statement, then one row per day (per shift on shift grain) expanding to its statement | Row → period page; `focus=` row; `source=event:` back link (`statementHref`) | CSV approved only (`exportBlockedReason`) |
| Loss breakdown (`/pla-analytics/losses?breakdown=`) | Loss tree (group by reason, impact, OEE component, loss kind, unit, quality class; metric), Top opportunities, Repeat causes (stop occurrences by reason / asset), Loss events + lines with no event | `lossGroupLink`: reason → its events in the Event Hub; unit or OEE component → loss events; quality → dispositions; manual-only reason → "Manual loss lines with no event: nothing to open" | Top opportunities and value metrics money roles only |
| Trends (`/pla-analytics/trends?series=`) | OEE over time, Unaccounted over time, OEE by unit, OEE by product | None in the code today (a check for D1) | — (OEE values follow §2 "Not available" rules) |
| OEE (`/pla-analytics/oee`) | Operational and reconciled A, P, Q, OEE | — | Hidden in declared mode |
| Reconciliation & data quality (`/pla-analytics/reconciliation?inspection=`) | Reconciliation status, actuals quality coverage, period list | Period → period page; `periods=quality` → Actuals & quality section | — |
| Loss valuation (`/pla-analytics/valuation?valuation=`) | Contribution margin, standard cost, operational cost, economic impact components | — | Money roles only (`plaPagesFor`) |
| Capacity gap (`/pla-analytics/capacity-gap`) | Approved nameplate, demonstrated, sustained and planned rates | — | Hidden in declared mode |
| Period accounting (`/plans/:planId`, `/plans/:planId/periods/:periodId`) | Period grid (figures, residual state, workflow state), period page (ledgers, statement, checks row, stops cross-check, loss-line editor, coding gate, history, value) | Grid row → period page; statement → loss lines | Analysis roles only (not operators); edits by period writers; approve by revision approvers |
| Dashboard (`/dashboard`) | Plan tiles Plan, Actual, Shortfall, Explained loss, Unexplained (reconciliation trend); OEE tiles | — | Opens approved only |

## 4. Statement row → label → ⓘ (as shipped)

Source: `src/features/plan-dashboard/model/loss-accounting-statement.ts`. The "Per day" table uses short headers: Planned, Actual, Shortfall, Downtime, Throughput, Quality, Gross, Recovery, Net, Unaccounted (`STATEMENT_COLUMNS` in `model/statement-page.ts`). The CSV adds the three optional figures and labels the recovery "Verified recovery" whatever its state, plus a "Recovery verified" yes / no column.

| Key | Label | ⓘ (abridged) |
|---|---|---|
| planned | Planned production | What the plan (or the OT system) expected |
| actual | Actual good production | What the unit produced to specification |
| shortfall | Production shortfall | Planned minus actual: what must be explained |
| availability | Equipment downtime loss | Lost while equipment was stopped |
| performance | Reduced throughput loss | Lost while the unit ran slower than planned |
| quality | Quality loss | Made off-specification, scrapped or downgraded |
| transitionWithinStandard | Transition loss — within standard | Grade-change time and off-grade within the approved standard |
| transitionOverStandard | Transition loss — over standard | Grade-change time and off-grade beyond the approved standard |
| idleNoDemand | Idle — no demand | Plan time idle for lack of demand (stop coded idle); not an equipment loss |
| unaccountedClassified | Classified as unaccounted | A label, not a proven cause |
| grossAttributed | Gross attributed loss | All loss given a cause, before recovery |
| recovery | Verified recovery / Recovery (unverified) | Recovered production; offsets the losses |
| netAccounted | Net accounted loss | Gross attributed minus recovery |
| toleranceAdjustment | Tolerance adjustment | Differences within the tolerance (code also adds bridge lines) |
| unaccounted | Unaccounted loss | Shortfall − net accounted − tolerance adjustment |
