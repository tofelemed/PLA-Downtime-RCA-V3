### SME & functional check — Cause portfolio (`/reliability/portfolio`)
Question the page answers: For the investigations opened in this window, grouped by cause code: what did each cause cost, what are we doing about it, and is it working?
Readers and decisions: reza (manager_approver) → which causes deserve more effort or a different fix, whether claimed savings are backed by verified results, which cases wait for his closure review; farid (reliability_engineer) → which actions are overdue or not effective, which cases to re-evaluate; maryam (manager_approver, closure reviewer) → which causes have cases waiting in closure review; sara (production_accountant), darya and kamran (finance) → approved loss beside claimed avoided loss, never added (read); leila (production_engineer) → the actions she may own (read); neda (quality_approver) → read; omid (operator) → none (No access).
Basis: `GET /v2/reports/rca-portfolio` · investigations of the caller's units **opened** in the rolling window (30 / 90 / 180 / 365 days, default 90, minute-stable, ending now) · one cause kind (root default) grouping by catalogue code, plus the no-code row · keyset pages of 20 ("Show more causes") · approved loss = the investigation outcome's calculation (approved revisions only) in the display currency, policy default view · claims in the display currency, other currencies counted · verdicts and actions counted per action · realised difference per metric over each investigation's latest evaluated action · money gate `canViewMoney` · plant time zone. Checked against the code in `what-goes-what-stays.md` and the before captures `evidence/pages/23-cause-portfolio/before/` (admin 1440 / 1000 / 390 day and night; reza, farid, sara, leila, neda, omid). Demo plant not captured.

The rca-sme output contract is that skill's §5 (the brief calls it §6); every check ID is listed. "ask" points to an Ask in `what-goes-what-stays.md`.

#### Table A — rca-sme

| # | Check | What the screen does | Verdict | Change |
|---|---|---|---|---|
| U1 | Readers named with decisions | Above. | pass | — |
| U2 | First screenful answers | Filters, then a table whose rows are three to fifteen lines tall; at 1000 px the outcome columns are cut. | fix | One band line; the newest investigations folded; one column less (23.1, 23.3, 23.4). |
| U3 | Work actions where decided | No action here; cases are one click away. | pass | — |
| O1 | Why → know → do → did it work | Columns follow cause → loss → actions → effectiveness → claim → realised. | pass | Kept (23.3). |
| O2 | Header states the object once | Title only. | pass | Eyebrow + title (S1). |
| O3 | Foot strip hands on | None; last tab. | fix | Foot strip with the window, no Next (23.12). |
| M1 | Glossary words | "Investigations", "Actions"; "Uncoded (no catalogue cause of this kind)". | fix | "No root-cause code" (23.5). |
| M2 | Hypothesis vs verified cause | Rows group by typed causes, which carry no verification state (rca P3); not said. | fix | Help: "causes as recorded, verified or not" (23.14). |
| M3 | Absence is not a value | "None" for no claim; zeros are real counts. | fix | "No claim" (23.9). |
| M4 | Tones from one source; overdue warning | Overdue as warning text only (no glyph); "Retired" warning. | fix | Overdue status badge (23.6, D17); Retired neutral (S8). |
| M5 | Verdict words and reasons as sent; policy visible | "insufficient evidence", "pending" instead of the app's verdict words. | fix | "Not enough evidence yet", "Not verified yet" (23.7). |
| M6 | Approved loss names unit, currency, basis | Currency per cell; basis behind the ⓘ. | fix | Heading (S7); help Data basis (23.14). |
| M7 | No blame wording | Cause names are the library's. | pass | — |
| M8 | No violet | None. | pass | — |
| C1 | Everything kept | Yes (sample statuses unshown today stay unshown). | pass | — |
| C2 | Warnings visible | Overdue, retired, provisional exchange rate, "Not reported in USD". | pass | Overdue as a badge (23.6). |
| C3 | Evidence traceability | Not on this page. | pass | n/a. |
| C4 | Actions keep owner, due, status together | Aggregate counts only; the action list holds each action's fields. | pass | n/a (counts). |
| D1 | Case ↔ trigger ↔ events | Newest investigations → case, its Actions, its Links (events and loss lines). | pass | Kept in the disclosure (23.4). |
| D2 | Approved loss ↔ accounting; figure without target says why | Approved loss opens nothing; each case's Links tab lists the lines. | fix | Help names it (23.14). |
| D3 | Case ↔ actions ↔ recommendations | Each newest case's "Actions" link. | pass | — |
| D4 | Counts drill to filtered lists | Only the code's investigations, via a separate column; status, action and verdict counts open nothing. | ask | Ask 23-1 → status counts drill (`causeCodeId` + `status`); the count itself is the code's link (S9). |
| D5 | Drills keep scope | The drill drops window, unit and kind; not said. | fix | Help says what each carries (S10). |
| S1 | Case states read correctly | Status counts with the app's labels ("1 Closed", "1 Draft"). | pass | — |
| S2 | Overdue = warning | Warning text, no glyph. | fix | 23.6. |
| S3 | Missing says what | "No approved loss", "Not evaluated", "None". | fix | "No claim" (23.9). |
| S4 | Verification states | Pending and verdict counts; "pending" not the app's word. | fix | 23.7. |
| S5 | AI | None. | pass | n/a. |
| S6 | Loading, empty, error distinct | `DataState`; "Show more causes" shows "Loading…". | pass | Kept. |
| R1 | Checked as admin, reza, omid, sara, leila, farid, maryam | Before captures; maryam reads like reza. | pass | — |
| R2 | Writers vs readers | No write here. | pass | — |
| R3 | Owners see their own actions | Counts only; the case's Actions tab applies its own rules. | pass | n/a. |
| R4 | Independent approver | Not on this page (a closure-review count, with Ask 23-1, opens the cases; deciding stays in the case). | pass | — |
| R5 | omid no money | No access. | pass | — |

#### Table B — downtime-sme (realised differences can be downtime)

| # | Check | What the screen does | Verdict | Change |
|---|---|---|---|---|
| U1 | Primary user | reza, farid. | pass | — |
| U2 | Decision in one line | "Is our work on each cause paying off?"; the table. | pass | — |
| U3 | Code / Close | No stops listed. | pass | n/a. |
| U4 | Failures, exposure, repair | Recurrence differences come from verification (exposure-based); exposure itself is on the case. | pass | Help names the basis (23.14). |
| O1 | Band before figures; scope once | Filter row; the window only as "Last 90 days". | fix | Band (23.1); window dates once in the foot strip (23.12). |
| O2 | Headline, breakdown, records one click away | Cases one click away. | pass | — |
| O3 | Definitions behind `?`; tabs; foot strip | ⓘ; no tabs; no foot strip. | fix | Help, tab row, foot strip. |
| M1 | Unit and basis on every figure | "s downtime" raw; recurrences without their basis. | fix | 23.8; help. |
| M2 | Availability | None. | pass | n/a. |
| M3 | MTBF / MTTR | None (effectiveness rates live on the case). | pass | n/a. |
| M4 | Schedule classes | Verification counts unplanned same-mode incidents (on the case); not shown here. | pass | n/a. |
| M5 | Windows | Opened-in window vs each action's verification window; not said. | fix | Help: "the window chooses investigations by their opening; each action is verified over its own window" (23.14). |
| M6 | Micro-stops | n/a here. | pass | n/a. |
| M7 | One duration format; zone | "3600 s downtime". | fix | `DurationText` (23.8). |
| M8 | Glossary words | "Investigation", "action". | pass | — |
| M9 | Lost quantity basis | Money only. | pass | n/a. |
| M10 | Equivalent downtime | n/a. | pass | n/a. |
| C1 | Nothing removed | Yes. | pass | — |
| C2 | Uncoded present | The no-code row stays. | pass | Reworded (23.5). |
| C3 | Not classified | n/a. | pass | n/a. |
| C4 | Ongoing | n/a. | pass | n/a. |
| C5 | Totals include the absent | No total. | pass | — |
| C6 | Each fact once | Title, pill, the code repeated in the drill column, USD per cell. | fix | S6, S7, S9, 23.3. |
| D1 | Each KPI opens its rows | Counts mostly do not. | ask | Ask 23-1. |
| D2 | Drill says what it carries | Not said. | fix | S10. |
| D3 | Stop row → event | n/a. | pass | n/a. |
| D4 | Not coded → Code | n/a (cause codes, not stop reasons). | pass | n/a. |
| D5 | No fake failure list | n/a. | pass | n/a. |
| D6 | Loss → accounting; Start investigation | The cases exist. | pass | n/a. |
| S1 | Loading keeps context | Skeleton; "Loading…" on the button. | pass | — |
| S2 | Empty says why | Own empty text. | pass | — |
| S3 | Error with retry | Yes. | pass | — |
| S4 | Ongoing | n/a. | pass | n/a. |
| S5 | States distinguishable | Verdicts by word. | pass | 23.7. |
| S6 | Null "—" with reason | "Not evaluated", "Not reported in USD". | pass | — |
| S7 | Partial data | Verification coverage lives on each action; not here. | pass | n/a. |
| S8 | MQTT gaps | n/a. | pass | n/a. |
| S9 | Declared plant | Approved loss as outcome on both bases. | pass | — |
| S10 | Provisional / Approved once | Approved only, in the note and basis. | pass | Help Data basis. |
| R1 | Operator | No access. | pass | — |
| R2 | Accountant read-only | No write. | pass | — |
| R3 | Verifier | n/a. | pass | n/a. |
| R4 | Reliability engineer | Reads; opens cases. | pass | — |
| R5 | Separation of duties | n/a. | pass | n/a. |

#### Table C — pla-sme (approved loss and claimed avoided loss)

Basis: ledger plan · investigations opened in the window; their linked loss of any date · approved revisions only · policy default valuation view.

| # | Check | What the screen does | Verdict | Change |
|---|---|---|---|---|
| U1 | Personas with decisions | sara, reza, darya, kamran. | pass | — |
| U2 | First screenful answers | The table (cut at 1000). | fix | 23.3, 23.4. |
| U3 | Every element serves a reader | Claimed avoided serves finance and reza; realised serves farid. | pass | — |
| U4 | Work actions | None. | pass | n/a. |
| O1 | Question → answer → drill | Money figures open nothing. | fix | Help names each case's Links & outcome (23.14). |
| O2 | Statement rows | n/a. | pass | n/a. |
| O3 | Scope once | Window as a select only. | fix | 23.12. |
| O4 | Hands on | No foot strip. | fix | 23.12. |
| M1 | Glossary labels | "Approved loss", "Claimed avoided", "Realised difference". | pass | — |
| M2 | Unit once per heading; currency | Currency per cell. | fix | S7. |
| M3 | Signs as sent | Realised difference signed as sent. | pass | Minus as "−" (23.8). |
| M4 | Basis on screen or in help | Behind the ⓘ. | fix | 23.14. |
| M5 | Every percentage names its whole | None. | pass | n/a. |
| M6 | Same word, same field | "Approved loss" = the investigation outcome's figure, as on page 22 and the case header. | pass | Help says so. |
| M7 | OEE | n/a. | pass | n/a. |
| M8 | Dates, digits, calendar | No dates shown. | fix | Window dates (23.12). |
| C1 | Everything kept | Yes. | pass | — |
| C2 | Warnings visible | Kept. | pass | — |
| C3 | Identity | n/a; the three figures are never added (server note). | pass | — |
| C4 | Optional rows | The no-code row stays. | pass | — |
| C5 | Export rules | No export. | pass | n/a. |
| D1 | Every figure links to its rows | Money: no. | fix | O1. |
| D2 | Drill keeps scope | Drops window, unit, kind. | fix | S10. |
| D3 | Figure without target says why | Not said. | fix | 23.14. |
| D4 | Target total matches or difference stated | The list can hold more investigations. | fix | S10. |
| D5 | Event ↔ accounting links | Case → Links → events and loss lines. | pass | — |
| S1 | Incomplete stated | Not applicable: unapproved periods add nothing (basis sentence). | pass | — |
| S2 | Provisional marker | None needed. | pass | — |
| S3 | Empty names what is missing | Yes. | pass | — |
| S4 | Unknown stated | "Not valued", "Not reported in USD". | pass | — |
| S5 | Mixed currencies | Claims in other currencies counted, never converted. | pass | — |
| S6 | Declared mode | No capacity figure. | pass | — |
| S7 | Mixed regime | n/a. | pass | n/a. |
| S8 | One error per request; loading keeps labels | One query; "Show more causes" fetches pages. | pass | — |
| R1 | Checked as the roles | Before captures. | pass | — |
| R2 | omid no money | No access. | pass | — |
| R3 | Approve / certify | n/a. | pass | n/a. |
| R4 | Finance inputs | n/a. | pass | n/a. |

#### Owner decisions (one per ask)

1. **Ask 23-1 (rca D4, downtime D1).** Should the portfolio's counts drill? — Recommended: **the status counts open the code's investigations of that status through the existing list filters; action and verdict counts stay plain with the reason in the help**, because every count drills where an existing list can show its rows (rca-sme invariant 19, D11-1).
2. Shared **Asks S1, S2** (page 21) and **Ask 22-1** (page 22) also shape this page.

#### Doc-code gaps this page touches

| Gap | Effect here | Handling |
|---|---|---|
| rca P3: typed causes carry no verification state | Rows group by causes as recorded | Help says so (23.14) |
| Verdict "insufficient evidence" (portfolio) vs "Not enough evidence yet" (action verdict, rca-sme §3) | Two words for one verdict | 23.7 |
| Server note says "downtime seconds" | Help shows it word for word | Backend wording item |
| RCA list has no unit / window / kind filter; action list has no cause-code filter | Drills carry the code (and status) only | S10; backend / page 18 items |

No point remains where no option could be recommended.
