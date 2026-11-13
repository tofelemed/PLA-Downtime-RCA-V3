### SME & functional check — Reports (`/reports`, every report it offers)

Question the page answers: For the units and plant dates I choose, approved figures by default, what does each management report say — the day's production, the month's statement, reconciliation, loss value, rate loss, plan adherence, quality, transitions, OEE and downtime, the shift handover, chronic losses, coding compliance, the reliability trend, RCA follow-through, the twelve-month scorecard — and can I export it?

Readers and decisions:
- **reza** (manager_approver): the morning meeting (Daily production), the month before he closes quantities (Monthly statement), plan adherence and the scorecard.
- **sara** (production_accountant): the Monthly statement and its restatements, Reconciliation, Loss value, the exports of approved periods.
- **leila** (production_engineer): Rate loss, Grade transitions, Chronic vs sporadic, Coding compliance, the Shift handover (she writes notes).
- **farid** (reliability_engineer): Reliability trend, Chronic vs sporadic, RCA actions.
- **neda** (quality_approver): Quality and off-grade, its lot dispositions.
- **darya, kamran** (finance): Loss value, the scorecard's loss value, the Monthly statement's value cards.
- **omid** (operator): today no access; the Shift handover is written for him (Ask 3).
- **admin**: all of it.
- No maintenance-planner role exists, and none is assumed.

Basis:
- Scope: named units (all units sent when none is chosen), periods whose start falls on the chosen plant dates (whole production days), **Approved only** by default or "Include drafts" (DECISIONS 2026-10-25); the Monthly statement reads one financial month, the Shift handover one shift, the scorecard twelve plant months ending with the window's end month, RCA actions "Open now" today.
- Reads: `GET /v2/reports/oee`, `/reports/downtime`, `/reports/loss-tree`, `/reports/loss-value`, `/reports/reconciliation-status`, `/reports/scope-waterfall`, the R1–R12 reads (`/v2/ops-reports/*`: production by product, event status, shift handover and notes, restatements, quality dispositions, transitions, reliability trend, chronic vs sporadic, rate loss, coding compliance, RCA action tracker, plan adherence, monthly scorecard), `GET /v2/month-close`, report exports (`POST /exports`, worker PDF / Excel).
- Money: every role that reaches Reports may see money (`canViewMoney` excludes only the operator). Plant time: HDPE-TRAIN Asia/Tehran (declared, day grain); the demo plant UTC (computed, shifts).
- Checked against the code (files in `what-goes-what-stays.md`) and the before captures: `evidence/pages/40-reports/before/` (admin 1440 / 1000 / 390, day and night; sara, leila, farid, neda, omid; reza's capture caught the loading spinner) and `evidence/pages-demo/40-reports/before-demo/` (the demo plant's manager at 1440 and 390). Fifteen reports have no capture; they are read from the code and the test fixtures.

The page crosses three areas:
- **Table A**, pla-sme: Daily production, Monthly statement, Reconciliation, Loss value, Rate loss, Plan adherence, Quality and off-grade, Grade transitions, the OEE card of OEE and downtime, Executive scorecard, Exports.
- **Table B**, downtime-sme: Downtime by reason, Shift handover, Chronic vs sporadic, Coding compliance, Reliability trend, the coding table of Daily production, Rate loss's equivalent downtime.
- **Table C**, rca-sme: RCA actions.

#### Table A — pla-sme (§6), for the production loss reports, OEE, the scorecard and the exports

Basis: ledger — plan for the loss breakdowns, statement figures, plan adherence and the scorecard's plan attainment; capacity for OEE, the production table's Capacity, the Monthly statement's waterfall and the scorecard's Utilisation and Capacity lost · window — periods starting on the chosen plant dates, whole production days · revision — Approved only (default) · grain / basis — each period's own.

| # | Check | What the screen does | Verdict | Change |
|---|---|---|---|---|
| U1 | Each persona named with the decision | See "Readers and decisions". | pass | — |
| U2 | First screenful answers the question | Opens on OEE and downtime; on HDPE-TRAIN its OEE card is 20 rows of "No approved plan …" and, under Ask 1, capacity figures are not available there. | ask | Ask 2 → open on Daily production (ruling 22). |
| U3 | Every element serves a named reader | Each report serves the reader named in its R-number (DECISIONS 2026-10-20). | pass | — |
| U4 | Work actions where the decision is made | Exports sit apart from the band; nothing approved or certified here. | fix | Export at the band end (ruling 17). |
| O1 | Question → answer → drill | Reports read top-down; rows with ids open nothing. | fix | Drills (ruling 15). |
| O2 | Statement rows in the owner's order | The Monthly statement shows the waterfall and breakdowns, not the statement rows; page 1's waterfall keeps its order. | pass | — |
| O3 | Scope once, before the figures | The top bar shows dates the Monthly statement and Shift handover ignore; their own pickers sit inside. | fix | The band shows only what the report reads (ruling 4). |
| O4 | Hands on in work order; back links keep context | No foot strip; month, shift and Group by not in the URL. | fix | Foot strip (ruling 5); URL keys (ruling 4). |
| M1 | Labels match GLOSSARY and the statement | Statement words appear only through shared cards (waterfall, loss tables); the scorecard's "Capacity lost" and "Utilisation" are R12's own named figures. | pass | — |
| M2 | Unit once per heading; currency named | Production rows name the unit beside the product; loss tables in the heading; money in the display currency. | pass | — |
| M3 | Signs as sent | Transition excess signed; restatement change signed; no abs(). | pass | Excess keeps its sign in neutral text (ruling 12). |
| M4 | Each figure's basis on screen or in help | Six cards have an ⓘ; the others nothing; R1–R12 rules nowhere. | fix | Help per card with the report's rule and the data basis (rulings 7, 8). |
| M5 | Percentages name their whole | Plan attainment, prime yield, share, on-time rate — the whole is in the help only for some. | fix | Each whole in the help (ruling 8). |
| M6 | Same word, same figure | "OEE" is the operational OEE (the title drops "Operational" on Reports, by design 24 Oct); the help names the policy. | pass | — |
| M7 | OEE kind labelled | The card title reads the server's label without "Operational … (ISO 22400)" (Reports look); the help names it. | pass | Policy label in the help (ruling 8). |
| M8 | Plant dates, digits; zone once | "2026-10-17" in tables. | fix | Short plant form (ruling 10). |
| C1 | Everything of today in "what stays" | Sixteen reports, their cards, columns, words, exports, truncation notes. | pass | — |
| C2 | Warnings stay visible | Provisional markers kept; the incomplete warning is missing; "Actuals are incomplete …" stays as a badge. | fix | Incomplete note (ruling 7); badge (ruling 14). |
| C3 | Identity checkable | Page 1's waterfall in the Monthly statement keeps its steps. | pass | — |
| C4 | Optional rows when non-zero | The waterfall's optional steps as page 1. | pass | — |
| C5 | Export rules kept | Approved-only for the Exports report and its reason; the money rule; formats. | pass | Moved to the band end (ruling 17). |
| D1 | Every KPI, row links its rows | No report row opens anything. | fix | Ruling 15. |
| D2 | Drill keeps scope | No drills today. | fix | Drills carry the band's scope and revision (ruling 15). |
| D3 | A figure without a target says why | No figure says. | fix | Help names the page with the detail (ruling 15). |
| D4 | Target total matches the source | No drills today. | pass | Same revision carried (ruling 15). |
| D5 | Event ↔ accounting links survive | Transitions and handover events hold event ids, unlinked. | fix | `/events/:id` (ruling 15). |
| S1 | Incomplete said once with the count | Not said under Approved only. | fix | Ruling 7. |
| S2 | Provisional marker rules | Per row or figure with Include drafts, none with Approved only. | pass | Kept. |
| S3 | Empty names what is missing | Every card reads "No data for these dates"; the demo OEE rows say "no calculated periods" for calculated drafts. | fix | Own words (ruling 6); "No approved period on these dates yet." with periods left out (rulings 6, 7). The row reason word is the server's (backend item). |
| S4 | Unknown stated with a reason | "—" in money, product, unit cells. | fix | Absence words (ruling 20). |
| S5 | No cross-unit totals | The scorecard says "Several units of measure"; loss tables one unit or currency at a time. | pass | — |
| S6 | Declared mode: capacity views hidden | OEE, Capacity, the capacity waterfall, Utilisation and Capacity lost show on HDPE-TRAIN. | ask | Ask 1 → not available; the statement's waterfall on the plan ledger (ruling 21). |
| S7 | Mixed-regime rows keep their wording | Each period's own day or shift in tables. | pass | — |
| S8 | Loading and errors: one Retry per request | Each card its error with Retry. | pass | — |
| R1 | Checked as admin, reza, omid, sara, leila, farid (+ darya / kamran for money) | Captures for all but reza (spinner); money roles read from the code. | pass | reza rechecked at build. |
| R2 | omid: no money, layout reads | No access today; under Ask 3 only the Shift handover, which carries no money. | ask | Ask 3 (ruling 23). |
| R3 | Approve / certify / submit follow role sets | None here; the certification card reads the month's sign-offs. | pass | — |
| R4 | Finance inputs not editable here | None. | pass | — |

#### Table B — downtime-sme (§6), for the downtime and reliability reports and the shift handover

| # | Check | What the screen does | Verdict | Change |
|---|---|---|---|---|
| U1 | Primary user and persona named | leila (chronic, compliance, handover), farid (reliability), reza (downtime by reason); omid shut out of the handover. | ask | Ask 3. |
| U2 | Decision in one line; first figure answers it | Each report's first card answers its R-question. | pass | — |
| U3 | Writer reaches Code / Close in one click | Handover events and Not coded rows open nothing. | fix | Handover events → event page; Not coded → To code (ruling 15). |
| U4 | Reliability shows failures, exposure, repair | The trend shows MTBF, restore and repair by month; failures and exposure live on page 17. | pass | Help names page 17 (ruling 15). |
| O1 | Band before figures; scope once | Handover's own date and shift inside; band dates unused. | fix | Ruling 4. |
| O2 | Headline, breakdown, records | Handover: output, events, notes; chronic: one table. | pass | — |
| O3 | Definitions behind ?; foot strip | ⓘ on some cards; no foot strip. | fix | Rulings 5, 8. |
| M1 | Unit and basis on every figure | Durations via `DurationText`; counts plain; shares with %. | pass | — |
| M2 | Availability names its denominator | The OEE card's availability is the OEE component (help). | pass | Help (ruling 8). |
| M3 | MTBF / MTTR basis and full names | "MTTR (repair evidence)", "Mean time to restore". | fix | Page 17's names (ruling 13). |
| M4 | Schedule classes apart | Chronic counts unplanned and unknown-class stops (R7), said nowhere. | fix | Help (ruling 8). |
| M5 | Calendar vs period window | Report figures sum periods starting in the window; handover events overlap the shift window. | pass | Help says which (ruling 8). |
| M6 | Micro-stop inclusion stated | Chronic includes micro-stops (R7); Downtime by reason follows the report's rule; not said. | fix | Help (ruling 8). |
| M7 | One duration format; plant zone | `DurationText`; handover times on the plant clock; dates in entry form elsewhere. | fix | Ruling 10. |
| M8 | Glossary words; one word for uncoded | "No reason yet" in the handover, "Not coded" elsewhere. | fix | "Not coded" (ruling 20). |
| M9 | Lost quantity basis | Rate loss and transitions show loss-line quantities. | pass | — |
| M10 | Equivalent downtime apart | Rate loss shows it in its own column, never added to stopped time. | pass | — |
| C1 | Nothing removed | Nothing removed. | pass | — |
| C2 | Uncoded stops present | "Not coded" rows (Downtime by reason, chronic), counts (coding table). | pass | — |
| C3 | Not-classified time present | Chronic counts unknown-class stops; the downtime report keeps its classes. | pass | — |
| C4 | Ongoing and carry-in present | Open events read "running". | fix | "Ongoing" (ruling 11). |
| C5 | Totals include the absent | Periods left out by Approved only are not said. | fix | Ruling 7. |
| C6 | Each fact once | "Plans ↗" 20 times on the OEE card. | fix | Ruling 9. |
| D1 | Each KPI opens its stops | Downtime by reason and chronic rows open nothing. | fix | Ruling 15. |
| D2 | Drill states its filters | None today. | fix | Drills carry units, window and revision (ruling 15). |
| D3 | Stop row opens the event page | Handover and transition rows do not. | fix | Ruling 15. |
| D4 | "Not coded" opens the uncoded stops | No link. | fix | To code (ruling 15). |
| D5 | No fake failure list | Reliability rows open nothing; no stop list posing as failures. | pass | — |
| D6 | Loss → accounting; Start investigation | Not here; Start investigation lives on pages 15 and 21. | pass | — |
| S1 | Loading keeps context | The band stays while a report loads. | pass | — |
| S2 | Empty says why | Generic empty text. | fix | Own words (ruling 6). |
| S3 | Error keeps the other panels | Per card. | pass | — |
| S4 | Ongoing | "running". | fix | Ruling 11. |
| S5 | Uncoded / unverified / verified distinct | Handover coding: "Not coded" red, "Verified" outline. | fix | Warning and success badges (ruling 12). |
| S6 | Null with a reason | "—" for asset and unit. | fix | Ruling 20. |
| S7 | Partial data | Compliance shows "Known state"; no incomplete note. | fix | Ruling 7. |
| S8 | MQTT feed gaps | Known state share in compliance; feed status on Integration pages. | pass | — |
| S9 | Declared plant: lost production basis | Loss cards on HDPE-TRAIN read the declared reasons, said nowhere. | fix | Help (ruling 8). |
| S10 | Provisional / Approved once | Per row or card. | pass | — |
| R1 | Operator: Code / Close, no money, no export | No access today. | ask | Ask 3: the handover only, no money. |
| R2 | Accountant: read-only, no dead buttons | sara: no note form. | pass | One line says who adds notes (ruling 19). |
| R3 | Verifier | Not here. | pass | Not on this page. |
| R4 | Reliability engineer | farid: reliability trend, chronic. | pass | — |
| R5 | Separation of duties | No decisions here. | pass | Not on this page. |

#### Table C — rca-sme (§5), for the RCA actions report

| # | Check | What the screen does | Verdict | Change |
|---|---|---|---|---|
| U1 | Each reader named | farid and reza (follow-through), the continuous-improvement lead (no such role). | pass | — |
| U2 | First screenful answers the question | "Open now" first, "Closed on these dates" beside. | pass | — |
| U3 | Work actions where the decision is made | None here. | pass | — |
| O1 | Why → what → do → did it work | Counts only. | pass | Not on this page. |
| O2 | Header states the case once | No case. | pass | Not on this page. |
| O3 | Workflow near the move; foot strip | No foot strip. | fix | Ruling 5 ("Next" within Reliability & RCA: none, it is last). |
| M1 | GLOSSARY words | "Open cases", "Cases past target date", "Cases closed" — GLOSSARY says "investigation". | fix | "Open investigations", "Investigations past target date", "Investigations closed", "Investigations by age / by status" (ruling 8 help and card words; word-change table). |
| M2 | Hypothesis / verified apart | No causes. | pass | Not on this page. |
| M3 | No absent value as a value | "Mean days to close" with no closed case: the server's null shows "—". | fix | "No investigation closed on these dates" (ruling 20). |
| M4 | Tones; overdue warning; priority neutral | "Cases by status" prints raw keys, no tone. | fix | RCA status words and tones (ruling 12). |
| M5 | Verdicts as sent | On-time rate is the server's. | pass | — |
| M6 | Approved loss with unit, currency, basis | Not shown; savings link to the portfolio. | pass | — |
| M7 | No blame wording | None. | pass | — |
| M8 | No violet unless AI | None. | pass | — |
| C1 | Everything in "what stays" | Every count and the portfolio link. | pass | — |
| C2 | Warnings stay visible | Past target date and Overdue counts on screen. | pass | — |
| C3 | Evidence traceable | Not here. | pass | Not on this page. |
| C4 | Actions keep owner, due, status together | Counts only. | pass | Not on this page. |
| D1 | Case ↔ trigger ↔ events | Not here. | pass | Not on this page. |
| D2 | Case ↔ approved loss | Not here. | pass | Not on this page. |
| D3 | Case ↔ actions ↔ tasks | Counts open nothing. | fix | RCA list links (ruling 15). |
| D4 | Counts drill to filtered lists | None drill. | fix | `RCA_LIST_LINKS` for open, past target and overdue actions; age buckets and statuses without a list filter say so in the help (ruling 15). |
| D5 | Drills keep scope in the URL | The RCA lists keep their filters in the URL. | pass | — |
| S1 | Case states | Statuses as raw keys. | fix | Ruling 12. |
| S2 | Overdue: warning | No tone; the word carries it. | pass | — |
| S3 | What is missing is said | The empty state is generic. | fix | Own words: "No open investigations or actions, and none closed on these dates." (ruling 6). |
| S4 | Verification states | Not here. | pass | Not on this page. |
| S5 | AI unavailable | No AI. | pass | Not on this page. |
| S6 | Loading, empty, error distinct | Yes, with Retry. | pass | — |
| R1 | Checked as admin, reza, omid, sara, leila, farid | Every analysis role reads it; omid no access (unchanged by Ask 3: only the handover). | pass | — |
| R2 | Writers vs readers | No writes. | pass | — |
| R3 | Owners update only their action | Not here. | pass | Not on this page. |
| R4 | Approve / reopen independent | Not here. | pass | Not on this page. |
| R5 | omid: no money | No access. | pass | — |

#### Owner decisions (one per "ask")

1. **Ask 1 (A-S6): What do the capacity figures show on a declared plant?** — Recommended: **page 5's not-available line, and the Monthly statement's waterfall on the plan ledger**, because declared mode computes no capacity figure (pla-sme invariant 14) and one plant must give one answer (same as page 39 Ask 2).
2. **Ask 2 (A-U2): Which report opens first?** — Recommended: **Daily production**, because the first screenful must answer the reader's question and the current default is empty of OEE on a declared plant.
3. **Ask 3 (A-R2, B-U1, B-R1): Should operators reach the Shift handover?** — Recommended: **yes, as their only report**, because the report and its notes are written for the shift, the server already lets event writers write and unit readers read, and it holds no money.

#### Doc-code gaps this page touches

| Gap | Effect here | Handling |
|---|---|---|
| DECISIONS 2026-10-25 "unapproved periods are left out and the 'Incomplete data' note says so" | No note on Reports | Ruling 7 |
| DECISIONS 2026-10-20 R2 "operators and shift supervisors" vs the Reports gate `canViewAnalysis` | The handover's writers cannot open it | Ask 3 |
| Page 6 ruling 18 ("the counts sentence as the ⓘ, until its own phase") | Reports showed page 6's card in the old look | Ruling 24 |
| pla-sme §3.3 / red flag "Same 'Last 7 days' on PLA and Reports compared" | Reports snaps rolling windows to whole production days | The band shows the real dates (ruling 2) |
| pla-sme §3.11 "Statement CSV offered to every role" | Not on this page (the statement page's CSV) | — |
| Page 36 defect 3 (the generic empty text leaked onto My work) | The generic text belongs to Reports | Ruling 6: own words first on Reports too |
| GLOSSARY "Investigation" (not "case") | R10's "Open cases" | Table C M1 |

No point remains where no option could be recommended.
