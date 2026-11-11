### SME & functional check — PLA trends (`/pla-analytics/trends`)
Question the page answers: Over the selected window, how did OEE and its parts, and the plan ledger's unaccounted remainder, move from day to day (or shift, week, month), and which units and products perform worst?
Readers and decisions:
- reza (manager_approver) → is the plant improving, and where should improvement focus.
- leila (production_engineer) → which unit, product or period trend to work on.
- sara (production_accountant) → is the unaccounted remainder shrinking and under the tolerance policy's improvement target, and are causes over-claiming (over-accounted).
- farid (reliability_engineer) → is availability falling, and when.
- omid (operator) → how our days went (ratios and quantities only).
- neda (quality_approver) → whether quality is drifting.
- darya / kamran → nothing on this page is money; they read only.
Basis by view:
- OEE views: capacity basis through the OEE policy chosen in the band (OEE, or Reconciled PLA OEE from the capacity ledger, never mixed).
- Unaccounted: plan ledger, after each period's saved decisions.
- Window: periods whose UTC start is in [from, to), grouped by plant production date, shift, week (from the plant's week start) or month (plant calendar); default rolling Last 30 days, Trend by Day.
- Revision: approved, else the open draft (provisional), by default; "Approved only" optional.
- Grain / basis: OEE from stored KPI rows of the shown runs; Unaccounted from the waterfall's residual steps per slice. HDPE-TRAIN runs day + declared.
Checked against the code only (trends-tab, residual-trend-card, view-picker, mode-field, oee-group-table, analytics-card, report-card, snapshot-status, series-chart, series-values-table, series.ts, buckets.ts, display.ts, view-modes.ts, links.ts, declared-access.ts, money-access.ts, pla-analytics-page.tsx, scope-actions.tsx, pla-foot-strip.tsx; server `v2/pla-reports/reconciliation-trend*.ts`), plus the baseline screenshot `evidence/baseline/light-1440/pla-analytics__trends.png`. The app was not run, so R1 is a code read.

#### Table A — pla-sme (§6)

| # | Check | What the screen does | Verdict | Change |
|---|---|---|---|---|
| U1 | Personas named with decision | See "Readers and decisions". | pass | — |
| U2 | First screenful answers the question | Views row, band, one warning note, then the chart (OEE over time is the default). | pass | — |
| U3 | Every element serves a named reader | OEE trend: reza, farid, omid. Unaccounted trend and its ratios: sara, leila. OEE by unit: reza, leila (it repeats the OEE page's per-unit table, kept: ruling 17). OEE by product: leila, neda. "View values": anyone checking a point. | pass | — |
| U4 | Work actions where the decision is made, role-correct | No work action on this page. "Reports & exports ↗" for money roles stays at the band end. | pass | — |
| O1 | Question, answer, drill | Today the chart and table are reached through a mode select and nothing drills. Proposal: views row → note → chart → values / table → drill row to loss events, dispositions or reconciliation. | fix | Views row (ruling 1); drill rows (ruling 8, Ask 1). |
| O2 | Statement rows in owner's order | Not on this page. | pass | — |
| O3 | Scope stated once, before the figures | The band holds units, grain, policy, window and revision. Today the card titles repeat grain and policy ("OEE by day"); the foot strip states the window once (approved on page 1). | fix | Titles that repeat the band become screen-reader headings; the Unaccounted title keeps its ledger (ruling 4). |
| O4 | Hands on in work order; back links keep context | Proposal: the foot strip steps through the four views, then "Next: OEE →"; on a declared plant "Next: Reconciliation & data quality →". Drills keep the scope (`plaPage`). | fix | Ruling 19 (T6 mechanism). |
| M1 | Labels match GLOSSARY and the statement | "Unaccounted", "Over-accounted", "Overproduction", "Unaccounted / gap", "Unaccounted / plan" follow GLOSSARY (PLA rule). "Bucket" is a developer word. Nothing reads "Total loss", "Residual" or "Unexplained". | fix | "Bucket" → the grain ("Day" …) (ruling 11). |
| M2 | Unit once per heading; currency named | Every amount in the Unaccounted table repeats its unit ("60.00 t"). The table caption naming the unit is screen-reader only, so the cells are the only visible place. No currency on this page. | fix | Unit in the amount headings, "(unit unknown)" when null (ruling 10). |
| M3 | Signs as the server sends them | The server sends Unaccounted and Over-accounted as magnitudes, both ≥ 0 (positive and negative residuals summed apart), and the statement's Unaccounted loss is their signed net. The browser applies no abs() or clamping. | pass | Help says that the statement shows them as one signed figure. |
| M4 | Basis on screen or in the dialog | The policy shows in the band select. The ledger shows in the Unaccounted title. Revision selection, runs, policy versions, coverage and as of sit in "Details" today. Bucket rule is in an ⓘ. | fix | All of it goes into each card's help: "Policy and buckets" (policy or ledger, bucket rule, revision selection) and "Data basis" (runs, policy versions, coverage, as of) (ruling 5); the ledger stays in the visible title (ruling 4). |
| M5 | Every percentage names its whole | "Unaccounted / gap" and "Unaccounted / plan" name their wholes. OEE parts are ratios on a 0–100 % axis. | pass | The composition of the whole goes in the help (see M6). |
| M6 | Same word, same server field | "Unaccounted / gap" divides `unexplained` (positive residual + tolerance adjustment + classified Unaccounted lines, capped per slice at its gap) by `shortfall` (Σ max(gap, 0) per slice). Its "Unaccounted" is not the Unaccounted column (Σ positive residuals) and its "gap" is not the signed Gap (pla-sme §3.10, invariant 17). | ask | Ask 3 → **Ruling 13 (D12)**. |
| M7 | OEE kind / availability scope | One policy at a time ("OEE" or "Reconciled PLA OEE", band select). The two are never on one chart. `reportText` removes "Operational" and "(ISO 22400)". Nothing on the page says the OEE availability counts planned and external stops inside the schedule. | fix | The help names the policy, its denominators and the planned / external rule; no "ISO 22400" or "Operational" (ruling 5). |
| M8 | Dates and digits follow plant settings | `bucketLabel` follows the plant calendar and digits, Saturday weeks and Persian months; Gregorian days read "2026-10-17". The time zone is named once in the shell. | fix | Plant short date "17 Oct 2026" (opt-in style, ruling 14). |
| C1 | Everything of today is in "what stays" | Every view, field, option, chart, values table, column, row note, mark and state is listed in the map's "What stays". One removal: the three OEE views on a declared plant. | ask | Ask 2 → **Ruling 2 (D12)**. |
| C2 | Warnings stay visible | The incomplete note stays visible (shared T8 wording). Provisional stays on the card (OEE trend, Unaccounted) or on rows (by unit / product). "Not available: <reason>" stays in values and rows. The above-target flag is colour only today. | fix | Above target = tone + glyph + "above target" (ruling 12). |
| C3 | Identity checkable | Not on this page (no statement). The help states that Unaccounted, Over-accounted and Overproduction are the Overview waterfall's three closing steps per bucket. | pass | — |
| C4 | Optional rows when non-zero | Not on this page. | pass | — |
| C5 | Export rules and disabled reasons kept | No export on this page. "Reports & exports ↗" stays for money roles. | pass | — |
| D1 | Every KPI, tile, bar, row drills | Nothing drills today. Existing builders fit: `waterfallBarLink` (Availability / Performance → `lossEventsLink`, Quality → `dispositionsLink`, Unaccounted / Over-accounted → `reconciliationLink`) and `lossEventsLink(scope, { unitIds })` for unit rows. | ask | Ask 1 → **Rulings 8 and 9 (D12)**. |
| D2 | Drills keep the scope | Every builder uses `plaPage` / `scopeToParams` (units, window, revision, policy, grain); `?series=` is dropped. | pass | — |
| D3 | A figure without a target says why | The OEE line, Overproduction, single points or buckets, and product rows have no builder. | fix | Each card's help "Where the figures lead" says why (rulings 8, 9). |
| D4 | Target total matches or difference is stated | Loss events lists events overlapping the window, while the points sum periods starting in it. Under the reconciled policy the linked events carry plan-ledger lost quantities against capacity-ledger ratios. Reconciliation lists periods with the same window rule. | fix | The help states these differences (ruling 8). |
| D5 | Event and accounting links survive | Not on this page. | pass | — |
| S1 | Incomplete: share and left-out periods with reasons, once | Today the note gives the share only. The note and Details both repeat it. Slices left out per bucket (`excludedSlices`) are never shown. Days with no calculated period vanish from chart and table. | ask | Note with missing count (T8, ruling 6); slices left out: Ask 4 → **Ruling 7 (D12)**; the help says which days are not listed. |
| S2 | Provisional once, marker rules | OEE trend and Unaccounted have one card badge each; by unit / product use row marks only. With Approved only the badge hides (`ProvisionalMark`), but the note says "calculated" because `approvedOnly` is not passed. | fix | Pass `approvedOnly` on all four cards (ruling 6); row marks kept (ruling 18). |
| S3 | Empty names what is missing | "No data for these dates · Try other dates or units" (generic). | fix | "No calculated period in this window." (ruling 15). |
| S4 | Unknown is stated | "Not available" in values, "Not available: <reason>" in rows, "—" in cells whose row note says why, and broken lines (`connectNulls={false}`). Nothing is drawn as 0. | pass | — |
| S5 | Mixed units/currencies | One chart and table per unit of measure (`trendUnits`); units are never added together. | pass | Unit moves into each table's headings (ruling 10). |
| S6 | Declared mode | The OEE tab is hidden, but Trends still shows the three OEE views. The baseline shows a near-100 % point on a plant 140 t short. Invariant 14: no OEE on a declared plant. | ask | Ask 2 → **Ruling 2 (D12)**. |
| S7 | Mixed-regime window | Buckets aggregate periods; rows are buckets, not periods, and carry no regime words. "By shift" on day-grain periods gives date-only labels, which stay readable. | pass | "By shift" kept (ruling 21). |
| S8 | Loading keeps labels; one error per request | Each card has its own skeleton, refreshing bar, error and Retry, one request per card. | pass | — |
| R1 | Checked as admin, reza, omid, sara, leila, farid (+ darya) | Code read only; live check at build. The OEE views can be seen live only on a computed plant (HDPE-TRAIN is declared). | pass | Live check at build (build-tasks T-close). |
| R2 | omid: no money, layout reads without it | No money on the page. omid's band end is empty, which is fine. The drill rows, the unit links and the views carry no money. | pass | — |
| R3 | Approve / certify / submit follow role sets | Not on this page. | pass | — |
| R4 | Finance inputs not editable | Not on this page. | pass | — |

#### Table B — downtime-sme (§6), for the Availability and OEE figures and the drill to loss events

| # | Check | What the screen does | Verdict | Change |
|---|---|---|---|---|
| U1 | Primary user and persona named | farid (availability falling), reza (focus), omid (our days). | pass | — |
| U2 | Decision in one line; first figure answers | "Is availability or OEE getting worse, and when?" The chart is first. | pass | — |
| U3 | Writer reaches Code / Close in one click | n/a: no ongoing or uncoded stops on this page. | pass | — |
| U4 | Reliability page shows failures, exposure, repair | n/a: not a reliability page. | pass | — |
| O1 | Band before figures; scope once | Yes; the card titles that repeat it become screen-reader headings. | pass | Ruling 4. |
| O2 | Headline, breakdown, records one click away | No route from a dip to its events today. | fix | "Show what is behind a line:" → loss events (ruling 8). |
| O3 | Definitions behind the help button; tabs for distinct questions; foot strip | ⓘ plus "Details" today, and the modes sit in a select. | fix | Card help (ruling 5), views row (ruling 1), foot strip (ruling 19). |
| M1 | Unit and basis on each figure | Ratios in %, quantities with a unit, Periods a count. | pass | Unit to headings (ruling 10). |
| M2 | Availability names its denominator | Not stated anywhere on the page. | fix | Help: "run time ÷ scheduled time; planned and external stops inside the schedule count against it". Reconciled: "(good + performance loss + quality loss) ÷ capacity, from the capacity ledger". No "ISO 22400" (ruling 5). |
| M3 | MTBF / MTTR basis | n/a: no MTBF or MTTR here. | pass | — |
| M4 | Schedule classes separate or labelled | Availability combines planned, unplanned and external stops inside the schedule, and nothing says so. | fix | Help says so (ruling 5). |
| M5 | Calendar vs scheduled vs period window | Points sum periods starting in the bucket, and Availability's base is scheduled time. The drilled loss events overlap the window. | fix | Help says so (rulings 5, 8). |
| M6 | Micro-stop inclusion and threshold source | Not stated. Micro-stops stay in run time and lower Performance, with the threshold from the unit's OEE policy. | fix | Help says so (ruling 5). |
| M7 | One duration format; plant zone | No durations here. Bucket dates are plant-local; the zone is named once in the shell. | pass | — |
| M8 | Glossary words; one word for uncoded | The drill opens "Loss events" (mixed kinds, GLOSSARY "event"). No uncoded wording on this page. | pass | — |
| M9 | Lost quantity basis | Unaccounted quantities come from the plan ledger after decisions; no stop quantities are shown. | pass | — |
| M10 | Equivalent downtime kept apart | Slowdowns sit in Performance and are never added to Availability. | pass | — |
| C1 | Nothing removed | Only the declared plant's OEE views go (PLA C1). | pass | Covered by PLA Ask 2. |
| C2 | Uncoded stops present | n/a: no reason breakdown here. | pass | — |
| C3 | Not-classified time present | n/a: no class breakdown here. | pass | — |
| C4 | Ongoing and carry-in present | n/a: figures come from calculation runs of periods. | pass | — |
| C5 | Totals include the absent | Rows with no approved plan say so ("No approved plan · Plans ↗"); missing values show "Not available: <reason>". The OEE report carries no state-data coverage ("Data covers X %"). | pass | Coverage figure out of scope (backend); see build-tasks. |
| C6 | Each fact once | Today: titles repeat the band, coverage appears twice, the unit follows every amount. | fix | Rulings 4, 5, 6, 10. |
| D1 | Each KPI opens its stops | The Availability line has no drill today; `lossEventsLink(scope, { eventOee: 'availability' })` fits. | ask | Same as PLA Ask 1 → **Ruling 8 (D12)**. |
| D2 | Drill states carried filters and why it can differ | Nothing says it today. | fix | Help: units, window, revision and the part are carried; events overlap the window while points sum periods starting in it (ruling 8). |
| D3 | Stop row opens the event; Back keeps filters | n/a here: rows are on Loss events (page 3). | pass | — |
| D4 | "Not coded" opens uncoded stops | n/a: no Not coded row. | pass | — |
| D5 | MTBF and failure counts | n/a. | pass | — |
| D6 | Loss shown links to accounting; Start investigation | The Unaccounted and Over-accounted quantities get a link to Reconciliation & data quality (ruling 8). There is no investigation entry on a trend. | pass | — |
| S1 | Loading keeps context | The band stays and each card shows its own skeleton. | pass | — |
| S2 | Empty says why | The generic text gives no reason. | fix | "No calculated period in this window." (ruling 15). |
| S3 | Error keeps other panels, with retry | One card per view, with error and Retry. | pass | — |
| S4 | Ongoing | n/a. | pass | — |
| S5 | Uncoded / unverified / investigation distinguishable | n/a. | pass | — |
| S6 | Null is "—"; no zero fill | Lines break over null and the values table says "Not available". The categorical axis drops days with no period (kept, ruling 16). | pass | — |
| S7 | Partial data | The incomplete note (T8) and the no-plan row note are present; there is no state-coverage figure (see C5). | pass | — |
| S8 | MQTT feed gaps | n/a. | pass | — |
| S9 | Declared plant explained | Today OEE shows on a declared plant. Proposal: the OEE views are not offered and the Unaccounted help says why. | ask | Same as PLA Ask 2 → **Ruling 2 (D12)**. |
| S10 | Provisional once | One badge per card, or row marks; the Approved-only wording is fixed. | fix | Ruling 6. |
| R1 | Operator: no money, no export | omid sees the views and no export. | pass | — |
| R2 | Accountant read-only | No write controls on this page. | pass | — |
| R3 | Verifier | n/a. | pass | — |
| R4 | Reliability engineer | n/a on this page (Start investigation lives on Loss events). | pass | — |
| R5 | Separation of duties | n/a. | pass | — |

Owner decisions (one per "ask"), each taken as recommended under D12 and recorded as a ruling:

1. **Ask 1** (pla D1 / D3, downtime D1 / O2). Should the trends drill, and say why where they cannot? — Recommended: yes, using existing builders only. Under the OEE chart, "Show what is behind a line:" links Availability and Performance to `lossEventsLink(scope, { eventOee })` and Quality to `dispositionsLink(scope)`. Under the Unaccounted chart, "Show what is behind a bar:" links Unaccounted and Over-accounted to `reconciliationLink(scope)`. All come from `waterfallBarLink`, in page 1's "Show what is behind a bar:" pattern. OEE by unit rows link to `lossEventsLink(scope, { unitIds: [key], eventOee: 'all' })`. The OEE line, Overproduction, single points and product rows say why in the help. Reasons: every KPI drills down (owner rule, pla-sme invariant 16, downtime-sme invariant 16), and D11-1 already approved these targets. **Taken: rulings 8 and 9 (D12).**
2. **Ask 2** (pla S6 / C1, downtime S9). Should a declared plant stop seeing the three OEE views on Trends? — Recommended: yes, with the same rule as the OEE tab (`declaredPagesFor`). No views row (one view left), no OEE policy field, no OEE request until the accounting mode is known; an OEE `?series=` falls back to Unaccounted over time; the Unaccounted help says why. Reasons: pla-sme invariant 14, `docs/PLA_DECLARED_MODE_PLAN.md` §4.6 and §4.8, and the baseline's near-100 % OEE on a plant 140 t short. **Taken: ruling 2 (D12).**
3. **Ask 3** (pla M6). Should "Unaccounted / gap" and "Unaccounted / plan" be renamed, since their numerator is not the Unaccounted column and "gap" is the sum of positive gaps? — Recommended: keep the GLOSSARY names (owner decision 18 Oct, GLOSSARY "Per-module rules") and state the composition in the card's help. A rename would overrule a recorded owner decision, while the help meets invariant 17's "or a basis note". **Taken: ruling 13 (D12).**
4. **Ask 4** (pla S1, invariant 11). Should the Unaccounted card say how many slices are left out of its figures? — Recommended: yes, as a clause of the one note: "; 4 slices left out (target or actual unknown)". The count comes from the server's window totals that carry a unit of measure (`totals[].excludedSlices`), listed per unit when there are several, omitted at zero; the no-unit row is periods with no calculation, already counted as missing. Reasons: a total states how much is left out, said once, and page 1's waterfall note does the same; no browser sum is needed. **Taken: ruling 7 (D12).**

Doc-code gaps this page touches:
- pla-sme §3.10: the trend's "Unaccounted / gap" is not the statement's unaccounted ÷ gap (handled by ruling 13).
- `references/figure-sources.md` lists "None in the code today" for Trends drills (closed by rulings 8, 9).
- The `ResidualTrendCard` ⓘ says buckets without a computable slice show "—", but days with no calculated period are dropped entirely (`trendUnits`). The new help states both cases.
- `docs/PLA_DECLARED_MODE_PLAN.md` §4.6 lists Trends among the pages that "work from lines and totals". That holds for Unaccounted over time but not for its OEE views (ruling 2).
- The server still answers `GET /v2/reports/oee` with values on a declared plant (baseline point near 100 %); out of scope, flagged in build-tasks.
