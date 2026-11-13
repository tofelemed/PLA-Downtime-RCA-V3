### SME & functional check — Dashboard (`/dashboard`)

Question the page answers: How is the plant doing over the chosen window — did it make the plan and where was production lost, how much did it stop, which investigations and actions are late, which periods still need closing — and where do I go next?

Readers and decisions:
- **reza** (manager_approver): is the plant on plan; where to focus improvement; which periods are late to close (he approves and certifies); which investigations are overdue.
- **sara** (production_accountant): is the shortfall explained; which periods are draft or overdue (she prepares and reviews them).
- **leila** (production_engineer): downtime by class, top unplanned causes, most stopped assets; her units' periods to prepare.
- **farid** (reliability_engineer): investigation and action counts, MTBF and repair time, most stopped assets; where to start an investigation.
- **neda** (quality_approver): quality loss in "Where production was lost"; Quality in OEE.
- **omid** (operator): the latest loss events of his units and the downtime figures; no money anywhere on the page, so nothing is hidden from him.
- **admin** (SuperAdmin): all of it.
- No maintenance-planner role exists, and none is assumed.

Basis:
- Every figure is the server's, one read per card, for the header's hierarchy node (whole plant, a unit or an asset) over a rolling window ending now (default 30 days; 24 h to 1 year), **approved revisions only** (owner 24 Oct 2026). The investigation counts are plant-wide and not windowed; the MTBF chart covers the last 6 months for a window under 3 months.
- Reads: `GET /v2/reports/oee` (operational and reconciled), `GET /v2/reports/loss-tree`, `GET /v2/reports/reconciliation-trend`, `GET /v2/reports/downtime-bundle`, `GET /v2/rcas/summary`, `GET /v2/ops-reports/reliability-trend`, `GET /v2/reports/reconciliation-status`, `GET /v2/production-events` (5 newest).
- No money on the page. Plant time: HDPE-TRAIN Asia/Tehran (declared, day grain, Extruder 1); the demo plant UTC (computed, shifts).
- Checked against the code (files in `what-goes-what-stays.md`) and the before captures: `evidence/pages/39-dashboard/before/` (admin 1440 / 1000 / 390, day and night; reza, sara, leila, farid, neda, omid) and `evidence/pages-demo/39-dashboard/before-demo/` (the demo plant's manager at 1440 and 390).

The page crosses three areas:
- **Table A**, pla-sme: OEE, Production vs plan, Where production was lost, Reconciliation.
- **Table B**, downtime-sme: Downtime, Latest loss events, Most stopped assets, the MTBF chart.
- **Table C**, rca-sme: the investigation and action counts.

#### Table A — pla-sme (§6), for OEE, Production vs plan and Reconciliation

Basis: ledger — plan for Production vs plan and Where production was lost (reconciliation trend, loss tree), capacity for the reconciled OEE, operational OEE from stored KPI terms · window — rolling, ending now, periods starting in it, default 30 days · revision — approved only · grain / basis — each period's own (HDPE-TRAIN day + declared; demo shifts + computed).

| # | Check | What the screen does | Verdict | Change |
|---|---|---|---|---|
| U1 | Each persona named with the decision | See "Readers and decisions". | pass | — |
| U2 | First screenful answers the question | OEE opens the page; on HDPE-TRAIN (declared) its figures come from one computed day and page 5 hides them; plan vs actual sits second. | fix | Production vs plan first (ruling 4); OEE on a declared plant per Ask 2. |
| U3 | Every element serves a named reader | 22 ⓘ toggletips; three identical asset notes. | fix | One help per card (ruling 18); one band note (ruling 3). Nothing removed. |
| U4 | Work actions where the decision is made | The dashboard submits, approves and exports nothing; it routes to the pages that do. | pass | — |
| O1 | Question → answer → drill | Tiles, then charts and lists; tiles open nothing (plan, OEE), reconciliation counts open one unfiltered page. | fix | Tile drills (ruling 8). |
| O2 | Statement rows in the owner's order | No statement on the page (the plan tiles are not statement rows; Ask 1). | pass | Not on this page. |
| O3 | Scope stated once, before the figures | Window in the header, units implied by the header, approved-only said nowhere, asset notes three times. | fix | The band states node and window (ruling 2), one note (ruling 3), approved-only in each card's help and the incomplete note (rulings 10, 18). |
| O4 | Hands on in work order; back links keep context | Card links carry the dashboard context (B-8); tile drills carry no revision. | fix | Drills carry "Approved only" (ruling 9). |
| M1 | Labels match GLOSSARY and the statement | "Shortfall", "Explained loss", "Unexplained" name other sums than the statement's; GLOSSARY lists "Unexplained" as a word not to use. | ask | Ask 1 → "Below plan", "Explained by causes", "Not explained by a cause" (ruling 21). |
| M2 | Unit once per heading; currency named | Tonnes on each plan tile (the unit-of-measure picker keeps units apart); no money. | pass | — |
| M3 | Signs as sent | Below plan is clamped per period by the server (a different figure, Ask 1); nothing re-signed in the browser. | pass | The help says it is clamped (ruling 18). |
| M4 | Each figure's basis on screen or in help | Bases sit in 22 tooltips; approved-only nowhere. | fix | Data basis in each card's help (ruling 18). |
| M5 | Percentages name their whole | "x % of plan", "x % of shortfall" name theirs; OEE components name theirs in tooltips. | pass | "x % of below plan" with Ask 1. |
| M6 | Same word, same figure | "Shortfall" ≠ statement shortfall; "Unexplained" ≠ Unaccounted loss (§3.10); "Overdue" here counts periods the work lists do not (Ask 3). | ask | Ask 1 and Ask 3. |
| M7 | OEE kind labelled | "Operational OEE" (policy label in the tooltip) and "Reconciled PLA OEE" apart; two availabilities each say what they are not. | pass | Kept in the OEE help (ruling 18). |
| M8 | Plant dates, digits; zone once | Latest loss events "2026-10-29 09:30". | fix | "29 Oct 09:30" (ruling 15). |
| C1 | Everything of today in "what stays" | Every tile, chart, list, link, the picker, the switch, the asset rules, the states. | pass | — |
| C2 | Warnings stay visible | "above target" (red text) stays; "MTBF falling" stays; the incomplete warning is missing. | fix | Badges (ruling 12); incomplete note (ruling 10). |
| C3 | Identity checkable | Explained + Unexplained = Shortfall said in one tooltip. | pass | In the help with live figures (ruling 18). |
| C4 | Optional rows when non-zero | No statement. | pass | Not on this page. |
| C5 | Export rules kept | No export. | pass | Not on this page. |
| D1 | Every KPI, tile, bar and row links its rows | Plan and OEE tiles open nothing; reconciliation counts open one page; Top loss reasons open nothing. | fix | Ruling 8 (statement per day, loss breakdown, reconciliation lists, OEE page); top reasons through `lossGroupLink`. |
| D2 | Drill keeps scope | Units and window carried; revision not. | fix | Ruling 9. |
| D3 | A figure without a target says why | No figure says why it has no link. | fix | Ruling 8; OEE on declared plants needs none (Ask 2). |
| D4 | Target total matches the source or says why | Below plan (clamped) drills to the statement's signed shortfall; drafts on the target. | fix | Help line on the drill (ruling 8); approved-only carried (ruling 9). |
| D5 | Event ↔ accounting links survive | Latest loss events open their event page. | pass | — |
| S1 | Incomplete said once with the count | Not said. | fix | One warning note per card (ruling 10). |
| S2 | Provisional marker rules | Approved only, no marker (owner 24 Oct 2026). | pass | Kept. |
| S3 | Empty names what is missing | Demo plant: "No planned production in this window." while every period is a draft. | fix | "No approved period in this window yet." when the count says so (ruling 10). |
| S4 | Unknown stated with a reason | "—" with the reason in a tooltip. | fix | Reason as the tile caption (ruling 11). |
| S5 | No cross-unit totals | The picker shows one unit of measure at a time; Where production was lost draws one chart per unit. | pass | — |
| S6 | Declared mode: capacity views hidden | OEE and the reconciled OEE show on HDPE-TRAIN; page 5 hides them. | ask | Ask 2 → `DECLARED_NOT_AVAILABLE` (ruling 22). Where production was lost: reason-code labels in the help (ruling 5). |
| S7 | Mixed-regime window keeps row wording | No period rows. | pass | Not on this page. |
| S8 | Loading and errors: one Retry per request | Each card its skeleton and its error with Retry; the others stay. | pass | — |
| R1 | Checked as admin, reza, omid, sara, leila, farid | Captures for all, plus neda; the demo plant as manager. | pass | Rechecked at build. |
| R2 | omid: no money, layout reads | No money on the page; omid loses only the analysis links. | pass | — |
| R3 | Approve / certify / submit follow role sets | None on the page. | pass | Not on this page. |
| R4 | Finance inputs not editable here | None. | pass | Not on this page. |

#### Table B — downtime-sme (§6), for Downtime, Latest loss events, Most stopped assets and the MTBF chart

| # | Check | What the screen does | Verdict | Change |
|---|---|---|---|---|
| U1 | Primary user and persona named | leila (causes, assets), farid (MTBF, repair), reza (downtime by class), omid (latest events). | pass | — |
| U2 | Decision in one line; first figure answers it | "How much did we stop, and why" — Total downtime first in its card. | pass | — |
| U3 | Writer reaches Code / Close in one click | Latest loss events: a row opens the event page (Code and Close there); "Not coded" shown. | pass | — |
| U4 | Reliability shows failures, exposure, repair | The MTBF chart shows MTBF and repair time by month; failures and exposure live on page 17. | pass | Its help names page 17 (ruling 18). |
| O1 | Band before figures; scope once | Window in the header, node implied. | fix | Band (ruling 2). |
| O2 | Headline, breakdown, records | Tiles → trend and causes → latest events. | pass | — |
| O3 | Definitions behind ?, tabs only for distinct questions | ⓘ on every tile. | fix | One help per card (ruling 18); no tabs (ruling 25). |
| M1 | Unit and basis on every figure | Durations through `DurationText`, ratios with %, Stops a count. | pass | — |
| M2 | Availability names its denominator | "Run time ÷ scheduled time, from the stop records of the window (not the OEE availability)"; controllable behind its switch. | pass | Kept in the help. |
| M3 | MTBF / MTTR basis and full names | "MTBF and MTTR", bare "MTTR". | fix | "Mean active repair time (MTTR)" (ruling 14). |
| M4 | Schedule classes apart | Planned and Unplanned tiles apart; the trend stacks the classes with a legend. | pass | — |
| M5 | Calendar vs scheduled vs period window | The tiles sum periods starting in the window; Latest loss events lists events of the window. | pass | The help says which (ruling 18). |
| M6 | Micro-stop inclusion stated | Total downtime includes micro-stops; the causes leave them out; not said. | fix | One help line (ruling 18). |
| M7 | One duration format; plant zone | `DurationText`; dates "2026-10-29 09:30". | fix | Short plant form (ruling 15). |
| M8 | Glossary words; one word for uncoded | "Not categorised" in the Pareto, "Not coded" in the events. | fix | "Not coded" (ruling 13). |
| M9 | Lost quantity basis | Lost tonnes are on the plan ledger (Production vs plan), not on stops. | pass | — |
| M10 | Equivalent downtime apart | Not shown. | pass | Not on this page. |
| C1 | Nothing removed | Nothing removed; the switch, the asset rules and the sixth tile stay. | pass | — |
| C2 | Uncoded stops present | "Not coded" bar in the Pareto (today "Not categorised"), "Not coded" reason in the events. | pass | Word per ruling 13. |
| C3 | Not-classified time present | The trend draws Not classified when present. | pass | — |
| C4 | Ongoing and carry-in present | "Ongoing" in Latest loss events (demo). Carry-in lives on page 13. | pass | — |
| C5 | Totals include the absent | Periods not approved are left out silently. | fix | Incomplete note (ruling 10). |
| C6 | Each fact once | Asset notes twice in the downtime card alone. | fix | Ruling 3. |
| D1 | Each KPI opens its stops | Downtime tiles open nothing. | fix | Page 13's `tileDrill` (ruling 8). |
| D2 | Drill states its filters | Asset rows carry units and window. | pass | The approved-only flag added (ruling 9). |
| D3 | Stop row opens the event page | Latest loss events and asset rows do. | pass | — |
| D4 | "Not coded" opens the uncoded stops | The Pareto's bars open nothing. | fix | The causes' drill line under the chart (page 4's `ChartDrills`, "Not coded" → To code), as part of ruling 8. |
| D5 | No fake failure list | MTBF is not linked to unplanned stops. | pass | — |
| D6 | Loss → accounting; Start investigation | Start investigation lives on page 15; the dashboard links "Downtime analysis ↗". | pass | — |
| S1 | Loading keeps context | Card skeletons; the band stays. | pass | — |
| S2 | Empty says why | Demo: "No downtime in this window." while drafts hold stops. | fix | Ruling 10. |
| S3 | Error keeps the other panels | One error per card with Retry. | pass | — |
| S4 | Ongoing | "Ongoing" from the server's open event. | pass | — |
| S5 | Uncoded / verified distinct | Only "Not coded" shows here; verification lives on the event page. | pass | — |
| S6 | Null with a reason | "—" with a tooltip reason; Downtime "—" in Most stopped assets. | fix | Rulings 11, 20. |
| S7 | Partial data | No coverage note; no-plan periods are named by the tiles' reason only. | fix | Incomplete note (ruling 10). |
| S8 | MQTT feed gaps | Not shown here; Integration pages. | pass | Not on this page. |
| S9 | Declared plant: lost production basis | Lost tonnes come from the declared reasons (loss tree), said nowhere. | fix | Production vs plan help (rulings 5, 18). |
| S10 | Provisional / Approved once | Approved only, no marker (owner). | pass | — |
| R1 | Operator: no money, no export | omid: no money, no export on the page. | pass | — |
| R2 | Accountant: no dead buttons | sara: no write control on the page. | pass | — |
| R3 | Verifier | Not on this page. | pass | — |
| R4 | Reliability engineer | farid: MTBF chart and counts. | pass | — |
| R5 | Separation of duties | No decisions here. | pass | Not on this page. |

#### Table C — rca-sme (§5), for the investigation and action counts

| # | Check | What the screen does | Verdict | Change |
|---|---|---|---|---|
| U1 | Each reader named | farid (triage), reza (overdue, critical), leila and omid (overdue actions, their own on My work). | pass | — |
| U2 | First screenful answers that reader's question | The counts are the fourth card; farid's question also lives on RCA analysis. | pass | — |
| U3 | Work actions where the decision is made | None here; counts route to RCA analysis. | pass | — |
| O1 | Why → what → do → did it work | Counts only. | pass | Not on this page. |
| O2 | Header states the case once | No case. | pass | Not on this page. |
| O3 | Workflow near the move; foot strip | No workflow. | pass | Not on this page. |
| M1 | GLOSSARY words | "Investigations", "actions"; the link "Investigations" names the list, not the page. | fix | "RCA analysis ↗" (ruling 7). |
| M2 | Hypothesis / verified apart | No causes. | pass | Not on this page. |
| M3 | No absent value as a value | Counts are real zeros. | pass | — |
| M4 | Tones; overdue warning; priority neutral | Counts neutral; no tone. | pass | — |
| M5 | Verdicts as sent | "Effectiveness pending" is the server's count. | pass | — |
| M6 | Approved loss with unit, currency, basis | Not shown. | pass | Not on this page. |
| M7 | No blame wording | None. | pass | — |
| M8 | No violet unless AI | None. | pass | — |
| C1 | Everything of today in "what stays" | Five counts, two links, the plant-wide note. | pass | — |
| C2 | Warnings stay visible | Overdue counts stay on screen. | pass | — |
| C3 | Evidence traceable | Not on this page. | pass | Not on this page. |
| C4 | Actions keep owner, due, status together | Counts only; the lists do. | pass | Not on this page. |
| D1 | Case ↔ trigger ↔ events | Not on this page. | pass | Not on this page. |
| D2 | Case ↔ approved loss | Not on this page. | pass | Not on this page. |
| D3 | Case ↔ actions ↔ tasks | Overdue actions opens the actions list (`mine=false`). | pass | — |
| D4 | Counts drill to filtered lists | Four counts open their lists (underlined values); Effectiveness pending opens nothing. | ask | Ask 4 → a server filter and an Actions chip (ruling 24); the drills move to the tile foot (ruling 8). |
| D5 | Drills keep scope in the URL | The list filters are in the URL. | pass | — |
| S1 | Case states | Not shown. | pass | Not on this page. |
| S2 | Overdue: warning, not alarm | No tone on the counts; the word carries it. | pass | — |
| S3 | What is missing is said | Counts of 0 are real. | pass | — |
| S4 | Verification states | "Effectiveness pending" counts actions whose verification window has a baseline and no result. | pass | Defined in the help (ruling 18). |
| S5 | AI unavailable | No AI. | pass | Not on this page. |
| S6 | Loading, empty, error distinct | Skeleton, counts, error with Retry. | pass | — |
| R1 | Checked as admin, reza, omid, sara, leila, farid | All see the counts; omid without "Cause portfolio". | pass | — |
| R2 | Writers vs readers | No writes here. | pass | — |
| R3 | Owners update only their action | Not on this page. | pass | Not on this page. |
| R4 | Approve / reopen only for an independent approver | Not on this page. | pass | Not on this page. |
| R5 | omid: no money, layout reads | No money. | pass | — |

#### Owner decisions (one per "ask")

1. **Ask 1 (A-M1, A-M6): How should the Production vs plan tiles be named?** — Recommended: **rename to Plan · Actual · Below plan · Explained by causes · Not explained by a cause, keeping the figures and the chart**, because pla-sme invariant 17 reserves Shortfall and Unaccounted for the statement's figures and the GLOSSARY bars "Unexplained", while keeping every figure, chart and warning.
2. **Ask 2 (A-S6, A-U2): What does the OEE card show on a declared plant?** — Recommended: **the page-5 line "Not available: this plant declares its losses, so capacity figures are not computed"**, because declared mode shows no capacity figure (pla-sme invariant 14) and one plant must give one answer.
3. **Ask 3 (A-M6): Which periods does the Reconciliation card count?** — Recommended: **the periods the work lists count (the shared coverage rule with D21's declared targets), the others named once; page 6 follows**, because D21 forbids counting periods to close differently, and "Overdue" must mean the same everywhere.
4. **Ask 4 (C-D4): Should Effectiveness pending open a list?** — Recommended: **yes, a server filter on the actions list and one chip on RCA analysis › Actions**, because every count drills to its list (rca-sme invariant 19).

#### Doc-code gaps this page touches

| Gap | Effect here | Handling |
|---|---|---|
| pla-sme §3.11 "Dashboard plan tiles and plan trend still say Shortfall, Explained loss, Unexplained" | The tile words | Ask 1 |
| pla-sme `references/figure-sources.md` Dashboard row ("Drill targets: —") | No tile drilled | Ruling 8; the reference row is updated at the records step |
| downtime-sme `references/page-checks.md` "Dashboard downtime card … 'Stops to code' count" | The dashboard has no Stops to code tile today (`stopsToCodeHref` unused) | Not added (nothing added without the owner); the reference line is corrected at the records step |
| rca-sme `references/page-checks.md` Dashboard (39): "each tile must drill to its list" | Effectiveness pending has none | Ask 4 |
| DECISIONS 2026-10-25 "the 'Incomplete data' note says so" | No note on the dashboard | Ruling 10 |
| plan.md §13 item 14 "dashboard OEE trend draws axes with no visible line" | On HDPE-TRAIN the trend has one computed day (17 Oct), so one dot: an honest gap, not a rendering fault | Ask 2 removes it on declared plants; the chart pass keeps the rest (D16) |

No point remains where no option could be recommended.
