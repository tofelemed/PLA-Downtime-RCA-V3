### SME & functional check — OEE (`/pla-analytics/oee`)
Question the page answers: How well did the selected units turn their scheduled time (OEE) and their capacity (Reconciled PLA OEE) into good output in this window, which component — availability, performance or quality — took it away, and on which unit?
Readers and decisions: reza (manager_approver) → where to focus improvement: which unit and which component drags OEE; leila (production_engineer) → which loss component to attack on which unit, and whether the time and rate basis is believable; farid (reliability_engineer) → whether availability loss justifies reliability work (drills to the stops); neda (quality_approver) → whether the quality ratio points to lots that need dispositions; sara (production_accountant) → whether the capacity ledger is fully classified (a reconciled card reading "Not available: loss basis incomplete" says it is not); omid (operator) → how his unit ran (no money on the page, no exit link); darya / kamran → no money here, read only; shirin → not a primary reader.
Basis: ledger — OEE on the time basis (scheduled time, run time, output at the sustained rate), Reconciled PLA OEE on the capacity ledger; no plan-ledger figure on the page · window = periods whose UTC start is in [from, to), default rolling Last 30 days · revision = approved revision, else the open draft ("Include drafts"), "Approved only" optional · grain/basis = stored KPI rows per period (shift or day), Σ numerators ÷ Σ denominators, never an average of percentages; declared plants: page not available. Checked against code only (oee-tab, oee-tile, oee-group-table, analytics-card, snapshot-status, report-card, pla-analytics-page, declared-access, links, server oee-report, report-sql, operational-oee, reconciled-oee, aggregate); the app was not run, so R1 is a code read. "ask" rows are resolved by D12 with the recommended answer and marked **Ruling (D12)**.

#### Table A — pla-sme (§6)

| # | Check | What the screen does | Verdict | Change |
|---|---|---|---|---|
| U1 | Personas named with decision | See "Readers and decisions". | pass | — |
| U2 | First screenful answers the question | Band, one note, then both cards with the four tiles first and the per-unit rows under them. | pass | — |
| U3 | Every element serves a named reader | Tiles serve reza and leila; per-unit rows serve leila and reza; the reconciled card serves sara (ledger closure); the drills serve farid and neda. The per-unit table is also on Trends ("OEE by unit") — another page, both kept. | pass | — |
| U4 | Work actions where the decision is made, role-correct | No work action on the page; "Reports & exports ↗" for money roles, as today. | pass | — |
| O1 | Question, answer, drill | Tiles (answer) → per-unit rows (breakdown) → loss events or dispositions (rows). | pass | — |
| O2 | Statement rows in owner's order | Not on this page. | pass | — |
| O3 | Scope stated once, before the figures | Band holds units, window, revision; the note sits under the band; the foot strip repeats the window (page 1, approved). | pass | — |
| O4 | Hands on in work order; back links keep context | "Next: Reconciliation & data quality →". Declared state: no foot strip, the tab row hands on (Ruling 13). | pass | — |
| M1 | Labels match GLOSSARY and statement labels | Titles "OEE" / "Reconciled PLA OEE" and A / P / Q follow `TREND_POLICY_LABELS` and `OEE_METRIC_LABELS`. The tile toggletip prints the server label "Operational OEE (ISO 22400)" (`oee-tile.tsx` `info`). | fix | Help built from the page labels, never the raw server label; no "Operational", no "ISO 22400" (standards §1; Ruling 11). |
| M2 | Unit once per heading; currency named | Ratios with "%" per value, as page 3's Share column; no currency on the page. | pass | Kept (Ruling 15). |
| M3 | Signs as the server sends them | Ratios are non-negative; above 100 % is kept as an exception, never clamped. | pass | — |
| M4 | Basis on screen or in the dialog | Today the denominators sit in the toggletips and runs / policy / coverage / as of in "Details". | fix | Each card's help: "Figures" (each ratio and its denominator) and "Data basis" (`revisionSelectionLabel`, window rule, time basis or capacity ledger, runs, policy, coverage, as of) (D10). |
| M5 | Every percentage names its whole | Each ratio's whole is in the toggletip only (scheduled time, run time, total output; capacity, good + losses). | fix | Named in the help "Figures" and "How the figures fit together" (D10). |
| M6 | Same word, same server field | "Availability" means run time ÷ scheduled time on the OEE card and (good + LP + LQ) ÷ capacity on the reconciled card; they are separated by card and title (invariants 1 and 9). Downtime uses another word ("Scheduled availability", metric `scheduled_availability`); the statement's "Quality loss" is a quantity, not this ratio. | pass | — |
| M7 | OEE kind and availability scope labelled | Card titles name the kind. Availability scope (planned and external stops inside the schedule count) is written nowhere; the toggletip says only "run time ÷ scheduled time". | fix | The OEE help's Availability term states the scheduled-time denominator and the planned / external rule; Performance states that micro-stops and slowdowns stay in run time (Ruling 11). |
| M8 | Dates and digits follow plant settings | Only the as-of time, in "Details" with date and time; digits follow `useCalendarPreference`. | fix | "as of 11 Nov 23:01" in the help via `formatShortDateTime` with the plant zone and calendar. |
| C1 | Everything of today is in "what stays" | Both cards, eight tiles, two tables, row notes, pager, Provisional per card, Above 100 % flag, exit link, states, declared note kept. Moved: Details → help; toggletips → help and visible reasons. Removed only as repeats: the one-row table, the empty-window double message. | pass | Repeats resolved by Rulings 8 and 9. |
| C2 | Warnings stay visible | Provisional per card, incomplete note, "Above 100 %", no-plan notes stay. The "Not available" reason is only in a toggletip today. | fix | Reason on screen: one line under the tiles when shared, tile caption otherwise (Ruling 7). |
| C3 | Identity checkable | No identity anywhere today. | fix | "How the figures fit together": OEE = Availability × Performance × Quality and each component's formula (reconciled: T = G + LA + LP + LQ …), with the four live figures listed, no printed product (Ruling 10). |
| C4 | Optional rows when non-zero | Not on this page. | pass | — |
| C5 | Export rules and disabled reasons kept | No export; "Reports & exports ↗" for money roles unchanged. | pass | — |
| D1 | Every KPI, tile, bar and row drills | No tile and no row links anywhere on the page. | ask | **Ruling (D12)**: yes, with existing builders: A / P → `lossEventsLink(scope, { eventOee })`, Q → `dispositionsLink(scope)`, unit rows → `lossEventsLink(scope, { unitIds })`; OEE tiles say why they have none (Rulings 5, 6). Because every KPI drills down (owner rule; invariant 16) and page 2 approved the same targets (D11-1). |
| D2 | Drills keep the scope | `lossEventsLink` and `dispositionsLink` build on `plaPage(scopeToParams(scope))`: units, window, from, to, revision carried. | pass | — |
| D3 | A figure without a target says why | OEE tiles would have no link. | fix | Help, "Where the figures lead": OEE — its rows are the table below, OEE over time is on Trends; Reconciled PLA OEE — its quantities are the Overview waterfall with Ledger "Capacity" (no builder for either). |
| D4 | Target total matches or difference stated | Loss events list events overlapping the window; these figures sum periods starting in it. Their "Lost quantity (attributed)" is plan-ledger lines, while reconciled ratios use capacity-ledger quantities. Dispositions list periods, not a ratio. | fix | The help says all three. |
| D5 | Event ↔ accounting links survive | Not on this page; the loss events rows keep their links. | pass | — |
| S1 | Incomplete: share and periods left out, once | Twice (one per card), share only, and "calculated" even with Approved only (`approvedOnly` not passed). | fix | One note above both cards: "Totals are incomplete: 98 % of periods calculated (3 periods missing)." with "approved" under Approved only, from `coverage.ratio` and `dataQuality.missingCount` (D11-3b; Ruling 3). |
| S2 | Provisional marker rules | One `ProvisionalMark` per card from its own `isProvisional`, only with drafts included. | pass | Kept per card (Ruling 4). |
| S3 | Empty names what is missing | Empty window: four "—" tiles and "No groups in this scope." in each card. | fix | One message per card: "No calculated period in this window." (Ruling 9). |
| S4 | Unknown stated with reason | "—" and "Not available"; the reason only in the toggletip. | fix | Same as C2. |
| S5 | Mixed units or currencies | Ratios; no cross total of units of measure on screen. Server note: reconciled terms are quantities in each unit's own unit of measure and `kpiGroups` sums them across units with no unit-of-measure guard seen (`report-sql.ts`); a scope mixing units of measure would combine them. | pass | Flagged as backend, out of scope (build-tasks). |
| S6 | Declared mode | The page shows only "Not available: this plant accounts declared losses"; the OEE tab is left out of the tab row. While the accounting mode loads, the OEE cards render and two OEE requests go out. | fix | Wait for the mode on capacity-based pages (Ruling 14); declared state otherwise unchanged (Ruling 13). |
| S7 | Mixed-regime window | Not on this page (ratios per period summed by the server; the page-level declared switch comes from the policy in force). | pass | — |
| S8 | Loading keeps labelled figures; one error per request | Each card has its own loading, refreshing bar and one error with Retry. | pass | — |
| R1 | Checked as admin, reza, omid, sara, leila, farid (+ darya) | Code read: identical cards for every role; only the exit link differs. HDPE-TRAIN: declared note for every role. | pass | Live check at build on a computed tenant and on HDPE-TRAIN. |
| R2 | omid: no money, layout reads without it | No money figure on the page; no exit link; drills lead to Loss breakdown and Reconciliation & data quality, both operations pages. | pass | — |
| R3 | Approve / certify / submit follow role sets | Not on this page. | pass | — |
| R4 | Finance inputs not editable | Not on this page. | pass | — |

#### Table B — downtime-sme (§6), for Availability and the stops behind it

| # | Check | What the screen does | Verdict | Change |
|---|---|---|---|---|
| U1 | Primary user and persona named | farid (availability loss), reza (focus), leila (component to attack). | pass | — |
| U2 | Decision in one line; first figure answers | "Which component and unit lose the most": the four tiles first. | pass | — |
| U3 | Writer reaches Code / Close in one click | n/a: no stop list on this page; the Availability drill opens Loss events, whose rows open the event. | pass | — |
| U4 | Reliability page shows failures, exposure, repair | n/a: not a reliability page. | pass | — |
| O1 | Band before figures; scope once | Yes. | pass | — |
| O2 | Headline, breakdown, records last | Tiles, per-unit rows, then the drill to records. | pass | — |
| O3 | Definitions behind `?`; tabs for distinct questions; foot strip | Definitions move to one help per card; no tabs (Ruling 1); foot strip kept. | pass | — |
| M1 | Unit and basis on each figure | Ratios in "%"; basis in the help. | pass | — |
| M2 | Availability names its denominator | Only "run time ÷ scheduled time" in a toggletip; the planned / external rule is missing. | fix | Help states scheduled time and that planned and external stops inside the schedule count (invariant 9). |
| M3 | MTBF / MTTR basis | n/a: not shown. | pass | — |
| M4 | Schedule classes separate or labelled | Availability combines planned, unplanned and external stops inside the schedule. | fix | Same help line names the classes it counts (invariant 1). |
| M5 | Calendar vs scheduled vs period window | Scheduled time per period, periods starting in the window; the Loss events drill lists events overlapping it. | fix | Help says both (D4 of Table A). |
| M6 | Micro-stop inclusion and threshold source | Micro-stops below the `oee_policy` threshold stay in run time and lower Performance; written nowhere. | fix | Performance term names the OEE policy's micro-stop threshold (invariant 11). |
| M7 | One duration format; plant zone | No durations on the page; as-of in plant zone (Table A M8). | pass | — |
| M8 | Glossary words | No stop list here; "Loss events" is the Loss breakdown view's own name. | pass | — |
| M9 | Lost quantity basis | n/a here; the drill's list shows "Lost quantity (attributed)" from plan-ledger lines, said in the help. | pass | — |
| M10 | Equivalent downtime kept apart | Slowdowns sit in Performance, not in Availability (server time model). | pass | — |
| C1 | Nothing removed | As Table A C1. | pass | — |
| C2 | Uncoded stops present | n/a: no reason breakdown on this page. | pass | — |
| C3 | Not-classified time present | n/a: no class breakdown. | pass | — |
| C4 | Ongoing and carry-in present | n/a: stored period KPIs only. | pass | — |
| C5 | Totals include the absent | Periods with no calculation are counted in the note; units with no approved plan say so; unknown state time never counts as available (`no_known_time` reason). | pass | — |
| C6 | Each fact once | One note above both cards; one help per card; repeats removed (Rulings 3, 8, 9). | pass | — |
| D1 | Each KPI opens its stops | Availability opens nothing. | ask | **Ruling (D12)**: yes, `lossEventsLink(scope, { eventOee: 'availability' })` (Ruling 5); same answer as Table A D1. |
| D2 | Drill states carried filters and why it can differ | The link carries units, window, revision and the component; the list covers overlapping events. | fix | Help states the carried filters and the edge difference. |
| D3 | Stop row opens the event; Back keeps filters | On the Loss events view, unchanged. | pass | — |
| D4 | "Not coded" opens the uncoded stops | n/a: no "Not coded" figure here. | pass | — |
| D5 | MTBF and failure counts | n/a. | pass | — |
| D6 | Loss shown links to accounting; Start investigation | n/a on this page; available on the Loss events rows. | pass | — |
| S1 | Loading keeps context | Card titles stay while loading. | pass | — |
| S2 | Empty says why | Fix as Table A S3. | fix | Same change. |
| S3 | Error keeps other panels, with retry | Each card fails alone with its own Retry. | pass | — |
| S4 | Ongoing | n/a: stored period figures. | pass | — |
| S5 | Uncoded / unverified / investigation distinguishable | n/a. | pass | — |
| S6 | Null is "—" with the reason | "—"; the reason moves on screen (Table A C2). | fix | Same change. |
| S7 | Partial data | Incomplete note with share and missing count. | pass | — |
| S8 | MQTT feed gaps | n/a: no live data on this page. | pass | — |
| S9 | Declared plant explained | The declared note names the reason. | pass | — |
| S10 | Provisional once | One per card. | pass | — |
| R1 | Operator: no money, no export | omid: no exit link, no money. | pass | — |
| R2 | Accountant read-only | No write control on the page. | pass | — |
| R3 | Verifier | n/a. | pass | — |
| R4 | Reliability engineer: Start investigation | Reached through the Availability drill (Loss events rows). | pass | — |
| R5 | Separation of duties | n/a. | pass | — |

Owner decisions (one per "ask"), all resolved by D12:
1. Ask 1 (pla D1 / D3, downtime D1). Should the tiles and unit rows, which drill nowhere today, get links? — Recommended and taken (**Ruling (D12)**): yes, existing builders only — A / P → `lossEventsLink` with the component, Q → `dispositionsLink`, unit rows → `lossEventsLink` with the unit, on both cards; OEE tiles get no link and the help says where their rows are. Because every KPI drills down (owner rule; pla-sme invariant 16; downtime invariant 16) and these are the targets page 2 already uses (D11-1).
2. Ask 2 (pla C1, owner text rule). Should the per-unit table disappear when it holds one row, since it repeats the tiles? — Recommended and taken (**Ruling (D12)**): yes, with a no-plan note on that row kept under the tiles. Because each fact is said once and the server's total and the unit row are the same sums; nothing is lost, the band names the unit.

Doc-code gaps touched: the server still labels the operational report "Operational OEE (ISO 22400)" (`oee-report.ts`, controller description) while the screen rule bans both words (owner 24 Oct; pla-sme standards §1) — the UI shortens it, the server text is out of scope. The guide calls operational OEE "ISO 22400-style"; the app's availability counts planned stops inside the schedule (SME Q6), so the help explains the denominator instead of citing a standard.

No fix here changes anything the owner approved for pages 1–3. Two points depart from a page-3 pattern on purpose: the Provisional badge stays per card (Ruling 4), and the shared table's empty text is not changed (Ruling 9).
