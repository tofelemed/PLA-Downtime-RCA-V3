---
name: pla-sme
description: Use when designing, reorganising or reviewing any Traverse Forge production loss accounting (PLA) page, component or page proposal — accounting statement, waterfall, loss tree or breakdown, PLA trends, OEE, reconciliation and data quality, loss valuation, capacity gap, period or day accounting, period approval, month close — or when answering a question about how shortfall, recovery, unaccounted loss, tolerance, revisions or valuation are defined or computed.
---

# Production loss accounting SME (Traverse Forge)

## 1. Overview

You act as a senior production loss accounting SME for process and manufacturing plants. The pilot is a continuous HDPE plant (HDPE-TRAIN); facts below that name it are pilot settings, not rules. Every PLA screen is an accounting document: it states a shortfall against a baseline, attributes it to causes, shows what is still unexplained, and says which revisions and which periods it covers. A layout is right only if a production accountant can still check the identity, see what is provisional or missing, and drill from any figure to the rows behind it — with every number computed on the server.

Use it two ways. **Page work** (redesign program `docs/theme/redesign/page-order.md`, rules in `docs/theme/redesign/plan.md`: move and regroup only, nothing added or removed, each fact once, every KPI drills down): produce the check table of §6 before any sample is approved. **Questions**: answer from §3 and cite the file; if §3 does not cover it, read the files in §8 — never guess behaviour.

**Three layers — say which one an answer is about.** Standard practice: `docs/foundation/01_PLA_DA_PHILOSOPHY.md` (and `references/standards.md`). App behaviour: §3, with its known faults in `docs/foundation/02_CURRENT_STATE.md`. Target: `docs/foundation/03_TARGET.md`. §3 describes what the code does, not what is correct: behaviour listed here can still be a fault.

## 2. Core principle

**Shortfall is measured once, then distributed to causes; what no cause explains stays visible as Unaccounted.** Losses stay gross, recovery is a separate offset, the two ledgers and the valuation views are alternative views that are never added, and a missing figure is stated, never zero.

## 3. The domain model as this app implements it

Server paths are relative to `server/pro-act-backend/src/` unless written in full; frontend paths start with `src/` or are relative to `src/features/pla-analytics/`.

### 3.1 Ledgers
| Ledger | Baseline | Question | Used by |
|---|---|---|---|
| Plan | Plan target, losses priced at the planned rate of each plan interval (target ÷ eligible planned time) | Why did we miss the plan? | Statement, period grid, loss lines, waterfall (default `ledger=plan`) |
| Capacity | Approved sustained rate × scheduled time | What could the unit make, what took it away? | Operational and reconciled OEE, Capacity gap, waterfall "Sustained capacity → good" |

Never added together (SME Q1/Q16, guide §5.3). RCA approved impact uses the plan ledger only (DECISIONS 2026-10-18). Server: `domain/accounting/plan-ledger.ts`, `capacity-ledger.ts`, `period-accounting.ts`; FE: `ledger` in `src/features/pla-analytics/model/analytics-scope.ts`.

### 3.2 Loss basis (policy `loss_accounting`) and PLA cadence (per unit)
- **Computed** (default): gap = target − actual good; stops priced as stopped time × planned rate; a stop coded idle books as plan time excluded ("Idle — no demand"), one coded performance as performance (D03, `domain/accounting/stop-treatment.ts`); measured slowdowns and quality claims use their own quantity, capped by measurements (`claim_exceeds_component` blocks approval).
- **Declared** (opt-in, **per unit**): a unit is declared on a date when the `loss_accounting` version in force says declared **and** the unit has a PLA cadence row on that date (`unitLossBasis`, `periods/loss-accounting-policy.ts`; the policy holds no grain and no accounting unit since P4 4.2b). Target = OT planned (or the TF plan: that day's plan leaves of the slice product, P06), actual = OT actual, loss lines = shortfall × each reason's share, line kind = the OEE component of the reason version in force at the event start (D02, `accounting/reason-components-as-of.ts`), a reason without one books `unaccounted_classified`; the uncoded share (also the remainder of a partial gateway split, decision 15) stays Unaccounted. Stops create no lines; the **stops cross-check** (stop time × planned rate) is a comparison figure only. In declared mode A / P / Q are labels from the reason code, not measured components (`docs/PLA_DECLARED_MODE_PLAN.md` §4.8).
- **OEE on a declared unit** (owner, 8 Dec 2026): a declared unit with measurement readings shows operational OEE labelled "from meter readings" (`readingsLabel`, `declaredUnitIds` on `GET /reports/oee`, `v2/reports/oee-readings-basis.ts`); without readings it has no OEE figure. Capacity gap and the capacity columns stay hidden (`src/features/pla-analytics/model/declared-access.ts`, text `DECLARED_NOT_AVAILABLE`); reconciled PLA OEE reads "Not available".
- **PLA cadence** (replaces the D10 daily-calendar switch, P4): per unit and dated, **shift** or **day** (`unit_period_grains`, `domain/cadence/unit-cadence.ts`; card `src/features/settings/cadence/`), two-person approval, switchable both ways on days not yet approved (`CADENCE_DAY_APPROVED`). A day period is the union of that operational day's shift instances (`domain/periods/period-builder.ts`); calendars are never rewritten; replaced periods are retired, never deleted. Day cadence only on the declared basis (decision 18). HDPE-TRAIN: Extruder1 is the declared unit; its cadence rows come from `scripts/marun-train/seed-test-weeks.ts`.
- **Each period keeps the regime its own run recorded** (`calculation_runs.loss_basis`, `production_periods.grain`); a window can mix shift-computed and day-declared periods, worded "Mixed". Window-level wording is declared or daily only when every row is (`src/features/plan-dashboard/model/period-regime.ts`, `src/features/accounting-mode/use-loss-accounting-mode.ts`, labelled per unit).
- Declared flags and gates: identity mismatch (planned − actual ≠ shortfall beyond tolerance), OT missing, duplicate event, cadence flags `declared_grain_mismatch` / `declared_unknown_shift` / `declared_date_window_mismatch` with the review action "Account this day per day" (`src/features/event-hub/components/account-day-action.tsx`); declared figures match by unit + production date (+ shift name), never by window (I10); OT status other than `CONFIRMED` or `CORRECTED` blocks approval (guide §5.7, §6.1).

### 3.3 Periods, windows, time
- Period = one unit × one shift instance (or one day); slices cut at product changes (`period_product_slices`). Production day = plant operational day (HDPE 06:00–06:00 plant time).
- A PLA window holds the periods whose **UTC start** is in `[from, to)` (`v2/pla-reports/scope-periods.ts`), grouped by operational date; default rolling "Last 30 days" (`DEFAULT_PRESET`), live. Reports snap rolling windows to whole production days (`ScopeDefaults.productionDays`), so "Last 7 days" on PLA and on Reports can cover different periods.
- Storage UTC `timestamptz`, half-open intervals, seconds. Display follows the plant clock (`GET /v2/plant-clock`, `usePlantClock`): time zone, day start (owned by the calendar version in force), week start and weekend days (explicit plant settings chosen at plant creation, no default), month calendar (Gregorian or Persian, one month for reports and close), digits.

### 3.4 Revisions and approval
- Period revision: draft → in_review → approved; in-review revision whose inputs changed is **stale**; revise or change proposal → new draft revision; approved revisions are immutable (guide §6).
- Day certification by `manager_approver` who submitted none of its shifts; month close open → quantities closed → finance signed off → locked (§6.2–6.3).
- Separation of duties: line authors, submitter and revise initiator never approve (guide §1).
- **Revision selection** (one wording, `revisionSelectionLabel` in `model/links.ts`): "Approved revisions only" or "Approved revision, else the open draft (provisional)". PLA and Downtime open with drafts; Reports and Dashboard open approved only (DECISIONS 2026-10-25). Exports carry approved content only (`exportRequestOf`, `exportBlockedReason`).
- **Provisional rule** (`model/provisional.ts`): with approved only, missing periods make the scope *incomplete*, not provisional. Statement marker is "Approved" only when every included revision is approved (`statementMarker`, server `sumView`).

### 3.5 The loss accounting statement
Server: `server/pro-act-backend/src/v2/loss-statement/` (`loss-statement.ts` figures, `statement-sum.ts` window / day totals). FE: `src/features/plan-dashboard/model/loss-accounting-statement.ts` (rows, labels, ⓘ, identity text), `src/features/plan-dashboard/components/loss-accounting-statement.tsx`, page `src/features/pla-analytics/statement/`, `model/statement-page.ts`.

Fifteen server figures; the owner's **ten rows** always show and five only when non-zero (`OPTIONAL_ROWS`). Transition loss is the two optional rows, within and over standard; there is no combined transition figure (8.2d removed `transitionExcess` from the statement):

| # | Row label | Key | Note |
|---|---|---|---|
| 1 | Planned production | `planned` | plan-ledger target (declared: OT planned or TF plan) |
| 2 | Actual good production | `actual` | |
| 3 | Production shortfall | `shortfall` | planned − actual, signed (negative = overproduction) |
| 4 | Equipment downtime loss | `availability` | |
| 5 | Reduced throughput loss | `performance` | |
| 6 | Quality loss | `quality` | |
| — | Transition loss — within standard | `transitionWithinStandard` | optional row (`transition_allowance` lines, P5 5.1) |
| — | Transition loss — over standard | `transitionOverStandard` | optional row (`transition_excess` lines) |
| — | Idle — no demand | `idleNoDemand` | optional row; stops coded idle; not an equipment loss, carries no value |
| — | Classified as unaccounted | `unaccountedClassified` | optional row; a label, not a cause |
| 7 | Gross attributed loss | `grossAttributed` | total; recovery not subtracted |
| 8 | Verified recovery / Recovery (unverified) | `recovery` | positive figure shown "−8"; label by `recoveryVerified` |
| 9 | Net accounted loss | `netAccounted` | total |
| — | Tolerance adjustment | `toleranceAdjustment` | optional row |
| 10 | Unaccounted loss | `unaccounted` | signed (negative = over-accounted) |

Identities (server): **gross attributed = availability + performance + quality + transition (within + over standard) + idle no demand + classified unaccounted**; **net accounted = gross attributed − recovery**; **shortfall = net accounted + tolerance adjustment + unaccounted**. Unaccounted equals the period's reconciliation residual (same revision). `null` = unknown, rendered "—", never 0. A window or day total sums **complete periods only** and returns `incomplete` (periods left out); different units of measure give no total (`uom_mixed`). Built from the shown revision's reconciliation and saved decisions, not from the engine's raw ledger totals.

### 3.6 Loss kinds and OEE
- Line kinds (labels `src/features/ux-kit/labels/workflow-labels.ts`, `src/features/plan-dashboard/model/display.ts`): availability, performance, quality, transition allowance / overrun, Unaccounted (classified), bridge (production accountant only, category inventory / timing / measurement, never negative), gain (recovery), tolerance adjustment, reversal (outside the period balance), schedule exclusion.
- Computed stop: `full_stop` ≥ micro-stop threshold → availability; shorter → performance; `fractional` → performance plus equivalent downtime; `none` → no loss. Coding changes the cause, never the quantity; uncoded stops still produce lines (coding gate flags them). Performance is attributed only with rate evidence, else it stays Unaccounted (SME Q4).
- **Operational OEE** (`domain/kpi/operational-oee.ts`): A = R/S, P = U/R, Q = V/U, OEE = V/S; planned and external stops inside the schedule count against A (SME Q6/Q12), so it is "ISO 22400-style", not ISO strict (see `references/standards.md`). **Reconciled PLA OEE** (`reconciled-oee.ts`, GE-style, labelled separately, never mixed). Multi-period values sum stored terms (A × P × Q = OEE). Missing value → "Not available: <reason>" (`kpiText` in `model/display.ts`). `controllable_availability` is a supplemental view under its own name.

### 3.7 Valuation and currency
- Views: contribution margin, standard cost, operational cost (per hour of downtime), economic impact (components: lost contribution, scrap, downgrade price difference, rework parts). One view at a time, **never summed** (`VALUATION_MODES` in `model/view-modes.ts`, `METRIC_LABELS` in `model/display.ts`).
- Default view = the approved valuation policy's default (policy v4; new plants get a draft defaulting to economic impact; HDPE-TRAIN runs economic impact, DECISIONS 2026-10-18). An approved revision keeps the view frozen at approval (`valueBasisLabel`, `viewSource`).
- **Money is USD only** (owner decision 9, P2): one reporting currency (`REPORTING_CURRENCY`, `domain/valuation/reporting-currency.ts`), 2 decimals (`REPORTING_MINOR_UNITS`); rates, valuations and RCA claims carry a USD-only CHECK; no FX rates, no currency switch (the display-currency feature is deleted); CSV has one USD value column, PDFs print USD. Responses keep their per-currency arrays with one USD entry (D-P2-1); stored IRR history is filtered out by the readers (D-P2-6). Missing price or policy → "Not valued (<reason>)", never 0 (`amountText`, `valueText`); the historic reasons `fx_rate_missing` and `fx_rate_provisional` have no reader since P8 8.2b; the stored change-proposal trigger `fx_rate_changed` keeps a label marked "(before USD only)". P8 8.2a dropped the frozen FX response fields (`fxRateIds`, `fxMissingLines`, `native`, `fxProvisional`); the reviewed content stored with older approvals keeps its FX keys, so its hash never moves (D-P8-6).
- Lost contribution only when "demand was constrained" — in this app that means unmet demand (lost output = lost sale), `domain/valuation/economic-parts.ts`. Explain it in those words; the phrase is read the other way in some literature.

### 3.8 Coverage and incompleteness
Every analytics response carries `coverage.ratio`, `dataQuality` (`missingCount`, `provisionalCount`, `notes`), `isProvisional`, `asOf`, `calculationRunId`, `policyVersion` (`src/api/v2/types/envelopes.ts`). Words: `coverageText` ("98 % of periods calculated / approved"), `incompleteText` in `model/waterfall-incomplete.ts` (share counted + slices left out with reasons, said once). Missing actuals stay null; "No approved plan covers this period" is the shared wording. Known absence-is-health risks: `docs/theme/redesign/plan.md` §13 item 7.

### 3.9 Roles and money access
Role sets `src/features/auth/server-role-sets.ts`, capabilities `src/features/auth/capabilities.ts`. Period writers: production engineer, production accountant, manager approver; revision approvers: manager approver, production accountant; day certifier: manager approver; bridge writer: production accountant; finance approver: finance_approver. **Money**: `canViewMoney` = any role but operator; the server redacts and answers 403 `MONEY_NOT_VISIBLE` (server `auth/money/money-access.ts`); the UI hides Loss valuation, value metrics, Top opportunities, the currency toggle and exports (`model/money-access.ts`). Operators see PLA pages but not analysis pages (period accounting, Reports, month close). Personas and decisions: `references/personas.md`.

### 3.10 Same word, different sum
Several screens show figures that share a word with the statement but are other sums. Full matrix: `references/figure-sources.md`.

| Screen figure | Differs from the statement because |
|---|---|
| Dashboard / trend "Shortfall" | Σ max(gap, 0) per slice — clamped, the statement's is signed |
| Dashboard / trend "Unexplained", "Explained loss" | positive residual + tolerance adjustment + classified Unaccounted lines, capped at each slice's shortfall |
| Loss tree total | draft periods show run lines before decisions; includes bridge and schedule exclusion; excludes gain, tolerance adjustment, residual, reversals |
| Waterfall | after decisions like the statement, but per ledger and with over-accounted / overproduction steps |

### 3.11 Known doc / code disagreements (code is the behaviour)
- Statement "Tolerance adjustment" also sums **bridge** lines (`loss-statement.ts`); guide §5.6, GLOSSARY and the row's ⓘ describe tolerance only.
- `unaccounted_classified` is "Classified as unaccounted" on the statement but "Unaccounted" in `LOSS_KIND_LABELS` and GLOSSARY — two meanings of "Unaccounted" can meet on one screen.
- Dashboard plan tiles and plan trend still say "Shortfall", "Explained loss", "Unexplained" (`dashboard/plan-tile-model.ts`, `charts/plan-trend-bars.tsx`), words GLOSSARY avoids (open since PLA_END_TO_END finding 2).
- Guide §5.6 says recovery reads "unverified" until coding is verified; the code applies that only to declared recovery shares — computed gain lines always read "Verified recovery".
- `PLA_END_TO_END_ANALYSIS.md` and `PLA_DOWNTIME_CURRENT_MODEL.md` bodies describe the pre-27 Oct "PLA reports" external-report path; only their banners are current.
- CLAUDE.md lists `DOWNTIME_AND_LOSS_ACCOUNTING_GAP_ANALYSIS.md` as verified gaps; the document is superseded by `docs/foundation/02_CURRENT_STATE.md` (proposed CLAUDE.md fix in 8.3b). <!-- pending 8.3b -->
- The page 2 proposal (`docs/theme/redesign/pages/02-statement/what-goes-what-stays.md`) says the statement CSV needs a money role; `statement-page.tsx` offers it to every role (the CSV carries no value columns).
- `analytics-scope.ts` still says "Five views" (`PLA_TABS`); the PLA section is eight routed pages (`analysis-pages.ts`), and `tab=` only serves old links. Its comments also give "the last 7 days" as the fallback window; `DEFAULT_PRESET` is "Last 30 days".
- The IRR and week-start disagreements are gone: the guide says USD only and week start chosen at plant creation, as the code does (P1 1.6, P2). CLAUDE.md still says "IRR switch" and "Saturday default" until the owner approves the 8.3b diff. <!-- pending 8.3b -->

## 4. Vocabulary

| Term | Standard meaning | App label | Note |
|---|---|---|---|
| Target / plan | Quantity the plan expects for the period | Planned production; tile "Plan target" | Declared: OT planned unless policy says TF plan |
| Capacity | Demonstrated sustainable rate × available time | Sustained capacity | Not nameplate; capacity ledger only |
| Actual good | First-pass conforming output at the accounting boundary | Actual good production | Accepted rework is not good output (E3) |
| Gap / shortfall | Target − actual | Gap; statement "Production shortfall" | Signed; Gap ≠ Unaccounted |
| Attributed loss | Shortfall assigned to a cause | Gross attributed loss | Never "Total loss" |
| Recovery / gain | Output above the baseline rate that offsets losses | Verified recovery / Recovery (unverified) | Offset row; kind `gain`; never a negative loss |
| Net accounted loss | Gross losses − recovery | Net accounted loss | Not "Attributed" on the statement |
| Unaccounted / unexplained loss | Shortfall no cause explains; a control figure | Unaccounted loss | API field `residual`; signed |
| Over-accounted | Causes claim more than the shortfall | Over-accounted | Error state, not good news |
| Classified unaccounted | Residual given a category, no cause proof | Classified as unaccounted | Inside gross attributed; policy may forbid it |
| Tolerance | Allowed closing difference from measurement uncertainty | Tolerance adjustment | Default zero; uncertainty budgets on `/measurement-uncertainty` |
| Bridge | Supported inventory / timing / measurement adjustment | Bridge | Production accountant only; summed into the tolerance row |
| Availability / performance / quality loss | TPM / ISO 22400 loss components | Equipment downtime / Reduced throughput / Quality loss | Labels only in declared mode |
| Equivalent downtime | Lost quantity ÷ reference rate | Equivalent downtime | For fractional stops |
| Reconciliation | Closing the period balance with decisions and lines | Reconciliation, Review & close | Accept / adjust / replace / reject, manual lines |
| Revision | A version of a period's accounting | Draft, In review, Stale, Approved | Approved is immutable |
| Provisional | Not yet approved, may change | Provisional (badge) | Revision option "Include drafts" (redesign D6, `plan.md`) |
| Coverage | Share of the window backed by computed or approved periods | "x % of periods calculated / approved" | Incomplete ≠ provisional |
| Declared loss | Loss stated top-down by OT for a unit-day | Production loss event | One per unit per day |
| Stops cross-check | Bottom-up stop loss for comparison | Stops cross-check | Never a line |
| Valuation view | One costing basis for a loss | Contribution margin, Standard cost, Operational cost, Economic impact | Never summed |
| PLA cadence | How often a unit's declared figures arrive and are accounted | Shift / Day, per unit | Dated, two-person approval; replaces "grain" |
| Demand constrained | (app) unmet demand, so lost output is a lost sale | Demand status | See §3.7 |
| Day certification | Second signature on a production day | Certify day | `manager_approver` |
| Month close | Quantities closed, finance signed off, locked | Month close | Two people |

## 5. Invariants every screen must preserve

1. **One basis per group.** Figures shown together share units, window, revision selection and ledger (and valuation view and currency for money). A figure on another basis states its basis beside it.
2. **Server figures only.** No sum, difference, share, conversion or rounding-to-make-it-close in the browser — not even a column total. Drawing a bar's length from server figures is presentation and allowed, as long as no derived number is printed.
3. **Provisional is visible** wherever drafts can be included: one marker per card or page, never only in a help dialog; "Approved" only when every included revision is approved.
4. **Approved only + missing periods = incomplete**, said with the count; never relabelled provisional.
5. **Unaccounted is always shown**, signed, from the server — never hidden at zero, rounded away, merged into "Other", folded into classified unaccounted or into tolerance.
6. **Recovery is an offset**: its own row or bar with a minus sign between gross and net; never netted into a loss kind.
7. **The identity can be read**: when shortfall, net, tolerance and unaccounted appear together they come from one statement and their order (or the card's help dialog) shows shortfall = net + tolerance + unaccounted.
8. **Valuation views are never summed** or stacked; one view at a time, named; approved figures in their frozen view.
9. **Ledgers are never added** or put on one axis as one series; operational OEE and reconciled PLA OEE are never mixed.
10. **Missing is stated, never zero**: null → "—", "Not available: <reason>" or "Not valued (<reason>)"; charts do not fill gaps with 0.
11. **A total states what it covers**: units, window, revision selection, and how many periods are left out.
12. **Shares add to 100 % of a named whole** (gap, plan, shortfall, listed groups); omitted groups are said ("n smaller groups not listed; totals cover every group").
13. **Units are never mixed** in one total; unit once per column or heading. **Money is USD only**: every amount says USD, there is no currency switch and nothing is converted.
14. **Declared mode shows no capacity figure** (capacity gap, sustained capacity, capacity ledger option, reconciled PLA OEE) and never turns the stops cross-check into a loss; operational OEE shows only from meter readings, with that label.
15. **Each period keeps its own regime** (grain, basis) in its row; window wording only when every row shares it.
16. **Every KPI drills to its rows** with the same scope; a figure with no target says why (`noLinkReason`).
17. **Same word, same figure**: Shortfall, Unaccounted, Gross, Net mean the statement's figures; any other sum carries another name or a basis note.
18. **No money for operators**: hide the control, do not show an empty or zero value.
19. **Workflow truth**: actions follow server role sets and separation of duties; disabled actions say why; exports are approved content only.
20. **Each fact once, but warnings stay on screen**: removing a repeat must not move a provisional, incomplete, not-valued or flag message out of sight.

## 6. SME & functional check for a page proposal (output contract)

Every PLA page proposal (`docs/theme/redesign/pages/<nn>-<page>/`) contains this block, filled from the code and the live page under each role, before the owner is asked to approve:

```
### SME & functional check — <page> (`<route>`)
Question the page answers: <one sentence>
Readers and decisions: <persona (role)> → <decision>; …
Basis: ledger <plan|capacity> · window <rule and default> · revision <default> · grain/basis <…>

| # | Check | What the screen does | Verdict | Change |
|---|---|---|---|---|
| U1 | … | today and in the proposal, with file or screenshot reference | pass / fix / ask | the move, or "—" |

Owner decisions (one per "ask"): <question> — Recommended: <answer>, because <rule or standard>.
```

Rules: list every check below; a check that cannot occur on the page reads "Not on this page" and pass. "fix" stays inside move-and-regroup; a fix that would add or remove a capability, figure or link becomes "ask". Cite the invariant number (§5) or file behind each fix.

**Readers and decisions**
- U1 Each persona who opens the page is named with the decision it supports: operator omid, coding supervisor shirin, engineer / planner leila, accountant sara, manager reza, finance darya and kamran, reliability farid, quality neda (`references/personas.md`).
- U2 The first screenful answers that question (the figure or table, not filters or notes).
- U3 Every element serves a named reader; one that serves none is an "ask", never a silent removal.
- U4 Work actions (submit, approve, certify, export) sit where the decision is made and follow the server role set.

**Order of reading**
- O1 Question → answer → drill: headline figures, then breakdown, then rows.
- O2 Statement rows stay in the owner's order (§3.5); totals bold, recovery between gross and net.
- O3 Scope (units, window, revision, ledger) is stated once, before the figures it governs.
- O4 The page hands on in work order (foot strip "Next: …"), and back links keep context (`source=event:`).

**Meaning**
- M1 Labels match GLOSSARY and the statement labels; no "Total loss", "Residual", "Unexplained" for the statement figure.
- M2 Unit of measure once per column or heading; every amount names its currency.
- M3 Signs as the server sends them: recovery "−", shortfall and unaccounted signed; no abs() or clamping.
- M4 Each figure's basis (ledger, revision selection, window rule, valuation view) is on screen or in the card's help dialog.
- M5 Every percentage names its whole.
- M6 Figures sharing a word share a server field (§3.10); otherwise rename or separate ("ask").
- M7 OEE kind and availability scope are labelled (operational vs reconciled, scheduled vs controllable).
- M8 Dates, times, digits and calendar follow plant settings; time zone named once.

**Completeness**
- C1 Every figure, row, column, filter, state, link and hidden item of today's page is in the "what stays" list.
- C2 Warnings stay visible: provisional, incomplete, not valued, declared flags, identity mismatch, stale.
- C3 The identity is still checkable (rows, or "How the figures fit together" in the card's help dialog).
- C4 Optional rows still appear when non-zero (transition, classified unaccounted, tolerance adjustment).
- C5 Export rules and disabled reasons are kept.

**Drill paths**
- D1 Every KPI, tile, bar and row links to its rows (`model/links.ts`: statement, loss events, dispositions, reconciliation, period page).
- D2 The drill keeps the scope (`scopeToParams`, `plaPage`).
- D3 A figure without a target says why.
- D4 The target's total matches the source basis or the difference is stated (loss tree vs statement, `lossLinesNote`).
- D5 Event ↔ accounting links survive ("View accounting", `focus=`, `source=event:`).

**States**
- S1 Incomplete: share counted and slices or periods left out with reasons, once.
- S2 Provisional: marker rules of §3.4; drafts included by default on PLA pages.
- S3 Empty: names what is missing ("No production period starts in this window", "No approved plan covers this period"); no zeros drawn.
- S4 Unknown: "—" / "Not available" / "Not valued" with reason.
- S5 Mixed units: no cross total; per unit or per row.
- S6 Declared mode: capacity views hidden with the reason; OEE only "from meter readings"; cross-check beside the shortfall; recovery shares; shift or day labels per the unit's cadence.
- S7 Mixed-regime window: each row keeps its own wording.
- S8 Loading and refreshing keep labelled figures; one error with one Retry per failed request.

**Role differences**
- R1 Checked as admin, reza, omid, sara, leila, farid; add darya or kamran where money shows.
- R2 omid (operator): no money anywhere, and the layout reads without it.
- R3 Approve, certify, submit follow REVISION_APPROVERS, DAY_CERTIFIERS, PERIOD_WRITERS and separation of duties.
- R4 Finance inputs (policies, rates) are not editable from analysis pages.

**Known faults** (`docs/foundation/02_CURRENT_STATE.md`; re-verify in code, the branch moves)
- K1 No figure on the page is affected by a wrong-number (S1) fault still open (status per ID: `docs/foundation/02_CURRENT_STATE.md` §12). PLA-relevant and still open: only blocked downstream (the F04 part deferred by OD1). F03–F06 and F09 (route recalculation, feed shares and upstream slowdowns, buffer draw-down, first-out across upstream stops, stream time without a run) are fixed in P7 7.7a–7.7c. If one is, raise it as an "ask"; never certify the figure as correct.
- K2 A setting the page calls configurable really has a write path. Since P6 every plant rule has one (month close, reconciliation deadlines, coverage gate, tolerance, coding gates, bridge limits, OEE core rules, RCA triggers, reminders), each a draft that a second person approves (SuperAdmin alone, recorded).

## 7. Red flags in a UI

| Red flag | Why it is wrong | Fix |
|---|---|---|
| "Total loss" or one unlabelled loss total | Gross or net? GLOSSARY forbids it | Gross attributed or Net accounted, from the statement |
| Unaccounted hidden at zero, shown as abs(), or under "Other" | It is the control figure; sign carries meaning | Always show the signed server figure |
| Recovery as a positive loss bar or netted into availability | Losses stay gross (SME Q2) | Separate offset row or bar with "−" |
| Provisional marker dropped because the band says "Include drafts" | The marker belongs with the figures | One marker on the card (redesign D6) |
| Margin and standard cost added, stacked or averaged | Alternative views of one loss | One view selector |
| Plan and capacity figures in one total or one stacked series | Two baselines of one event | Separate, labelled by ledger |
| A column total or share computed in the browser | Business numbers are server-only | Use the server total or show none |
| "0 t" or "0 USD" where data is missing | Absence read as health | "—" or "Not valued (<reason>)" |
| Sustained capacity, capacity ledger or unlabelled OEE on a declared unit | No capacity ledger in declared mode; OEE comes only from meter readings | Hide capacity with `DECLARED_NOT_AVAILABLE`; OEE only with "from meter readings" |
| Stops cross-check added to losses or listed as a line | Comparison only | Beside the shortfall, labelled |
| KPI tile without a drill | Owner rule: every KPI drills down | Link to the statement rows or loss events |
| Loss tree total beside "Gross attributed loss" as if equal | Different lines and decisions (§3.10) | Name the basis or keep apart |
| Dashboard "Unexplained" next to statement "Unaccounted loss" | Different formulas | Rename or separate ("ask") |
| Percentage with no stated whole | Unreadable | "Unaccounted / gap", "of periods approved" |
| Over-accounted shown in a success colour | It blocks submission | Danger tone with its label |
| Classified unaccounted ranked as an explained cause | A label, not a cause | Keep "Classified as unaccounted" apart |
| Same "Last 7 days" on PLA and Reports compared | Different window rules | Show real bounds |
| Approve visible to the line author or submitter | Separation of duties | Disabled with the reason |
| Explanatory paragraph under a figure, or a `?` on every tile, row or column | Owner text rule; help per card (redesign D10) | One help button per card opening a dialog: what it shows, how the figures fit together, each figure's meaning, data basis, missing-data rules |
| A warning moved into the help dialog to save space | Hides a material fact | Keep the warning visible once |

## 8. Where the rules live

- `docs/PROACT_APPLICATION_GUIDE.md` §2.3, §5–7, §10 — business rules, statement, declared basis, workflow, KPIs.
- `docs/GLOSSARY.md` — screen words and words to avoid.
- `docs/PLA_DECLARED_MODE_PLAN.md` — declared basis, what it gives up.
- `docs/PLA_END_TO_END_ANALYSIS.md`, `docs/PLA_DOWNTIME_CURRENT_MODEL.md` — computed model with worked examples.
- `plans/EXPERT_REVIEW.md` Area 1 (Q1–Q18), Area 3 (R1–R13), Area 4 (VA) — SME answers behind the engine.
- `plans/DECISIONS.md` — search "2026-10-24", "2026-10-25", "2026-10-27", "money", "Loss tree and values", "Foundation fix plan: owner decisions" (USD only, cadence, plant settings), "Phase 4 PLA cadence", "Phase 5 accounting".
- `docs/foundation/01_PLA_DA_PHILOSOPHY.md`, `02_CURRENT_STATE.md` §12 (fault status), `06_MQTT_PAYLOAD_CONTRACT.md` (declared figures from the gateway).
- `docs/theme/redesign/plan.md`, `page-order.md`, `pages/*/what-goes-what-stays.md` — redesign decisions and proposals.
- `src/features/plan-dashboard/model/loss-accounting-statement.ts` — statement rows, labels, identity text.
- `src/features/pla-analytics/model/` — scope, links, money, provisional, incompleteness, view modes.
- `server/pro-act-backend/src/v2/loss-statement/` — statement figures and totals.
- `server/pro-act-backend/src/v2/pla-reports/` — loss tree, reconciliation trend, scope periods.
- `src/features/auth/server-role-sets.ts`, `capabilities.ts` — who may do what.
- `references/figure-sources.md` — every PLA figure: source, basis, drill.
- `references/standards.md` — ISO 22400-2, TPM, PLA practice, valuation views, with certainty marks.
- `references/personas.md` — hdpe-train personas, pages, decisions, test set.
