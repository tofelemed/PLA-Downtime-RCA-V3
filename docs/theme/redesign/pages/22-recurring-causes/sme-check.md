### SME & functional check — Recurring causes (`/reliability/causes`)
Question the page answers: Which catalogue causes do our investigations name most often (or, among those, which carry the most approved loss) — the causes that keep coming back?
Readers and decisions: farid (reliability_engineer) → which cause deserves a cross-case fix or a standard (procedure, inspection plan), and which past investigations to read; reza (manager_approver) → where systemic causes cost the most, what to sponsor; maryam (manager_approver) → reads before closure reviews (is this cause recurring?); sara (production_accountant) → the approved loss behind each cause (read); leila (production_engineer), neda (quality_approver) → read; omid (operator) → none (No access).
Basis: `GET /v2/reports/rca-causes` · every investigation to date of the caller's units (no window), any status · one unit or all · one cause kind or all · top 20 by number of investigations; `sort=approvedLoss` re-orders those 20 by approved loss · approved loss = the investigation outcome's calculation over linked events and loss lines, approved revisions only, in the display currency (USD default, IRR by the header switch), policy default view · money gate `canViewMoney` · no dates on screen. Checked against the code in `what-goes-what-stays.md` and the before captures `evidence/pages/22-recurring-causes/before/` (admin 1440 / 1000 / 390 day and night; reza, farid, sara, leila, neda, omid). Demo plant not captured.

The rca-sme output contract is that skill's §5 (the brief calls it §6); every check ID is listed. "ask" points to an Ask in `what-goes-what-stays.md`.

#### Table A — rca-sme

| # | Check | What the screen does | Verdict | Change |
|---|---|---|---|---|
| U1 | Readers named with decisions | Above; no maintenance planner assumed. | pass | — |
| U2 | First screenful answers | Filter row, then the table. | pass | One band line, then the table (22.1). |
| U3 | Work actions where decided | No action on this page (a ranking); the drill opens the investigations. | pass | — |
| O1 | Why → know → do → did it work | A ranking of causes; "do" and "did it work" live on Cause portfolio. | pass | Foot strip hands on to it (22.9). |
| O2 | Header states the object once | Title only. | pass | Eyebrow + title (S1). |
| O3 | Foot strip hands on in work order | None. | fix | "Next: Cause portfolio →" (22.9). |
| M1 | Glossary words | "Investigations", "Cause", "Root / Direct / Contributing causes"; "Open investigations" reads like the "open" state. | fix | The count is the link; the phrase goes (22.4). |
| M2 | Hypothesis vs verified cause | Typed causes have no verification state; the page counts them as named, not as verified (rca P3). Not said. | fix | Help: "counts causes as recorded in the investigations, verified or not" (22.12). |
| M3 | Absence is not a value | "No approved loss", "Not valued"; no zero. | pass | — |
| M4 | Tones; classes neutral | "Retired" is warning. | fix | Neutral (S8). |
| M5 | Rules as the server applies them | The top-20 rule behind the ⓘ; "Approved loss" ranking re-orders the top 20, not said. | fix | Help (22.6, 22.7). |
| M6 | Approved loss names unit, currency, basis | Currency per cell; value basis behind the ⓘ. | fix | Heading "Approved loss (USD)" (S7); basis in the help (22.12). |
| M7 | No blame wording | Cause names are the library's (HDPE-TRAIN's name conditions, not people). | pass | — |
| M8 | No violet | None. | pass | — |
| C1 | Everything kept | Yes. | pass | — |
| C2 | Warnings visible | "provisional exchange rate", "Retired" kept. | pass | — |
| C3 | Evidence traceability | Not on this page. | pass | n/a. |
| C4 | Actions together | Not on this page. | pass | n/a. |
| D1 | Case ↔ trigger ↔ events | Not on this page. | pass | n/a. |
| D2 | Approved loss ↔ accounting; figure without target says why | Approved loss opens nothing; the investigations it comes from are one click away. | fix | Help: "the loss comes from the linked events and loss lines of those investigations; each investigation's Links & outcome lists them" (22.12). |
| D3 | Case ↔ actions ↔ recommendations | Not on this page. | pass | n/a. |
| D4 | Counts drill to filtered lists (`causeCodeId=`) | "Open investigations" → `/rca?causeCodeId=`. | pass | Moves onto the count (22.4). |
| D5 | Drills keep scope | The drill drops the unit and the cause kind; not said. | fix | Help says what it carries (22.10); list filters are a backend / page 18 item. |
| S1 | Case states | Any status counted; not said. | fix | Help (22.12). |
| S2 | Overdue warning | Not on this page. | pass | n/a. |
| S3 | Missing says what | Empty text; investigations without a code not ranked, not said. | fix | Help (22.8). |
| S4 | Verification states | Not on this page. | pass | n/a. |
| S5 | AI | None. | pass | n/a. |
| S6 | Loading, empty, error distinct | `DataState`. | pass | Kept (S13). |
| R1 | Checked as admin, reza, omid, sara, leila, farid, maryam | Before captures; maryam reads like reza. | pass | — |
| R2 | Writers vs readers | No write on this page. | pass | — |
| R3 | Owners' actions | Not on this page. | pass | n/a. |
| R4 | Independent approver | Not on this page. | pass | n/a. |
| R5 | omid no money | No access. | pass | — |

#### Table B — downtime-sme (no stops on this page; checked because RCA causes often explain stops)

| # | Check | What the screen does | Verdict | Change |
|---|---|---|---|---|
| U1 | Primary user | farid, reza. | pass | — |
| U2 | Decision in one line | "Which cause keeps coming back?"; the table. | pass | — |
| U3 | Code / Close in one click | No stops listed. | pass | n/a. |
| U4 | Failures, exposure, repair | Not a reliability page. | pass | n/a. |
| O1 | Band before figures; scope once | Filter row; the scope (every investigation to date) never said. | fix | Band (22.1); foot strip "All investigations to date" (22.9). |
| O2 | Headline, breakdown, records one click away | Investigations one click away. | pass | — |
| O3 | Definitions behind `?`; tabs; foot strip | ⓘ; no tabs; no foot strip. | fix | Help (S14), tab row (Ask S1), foot strip (22.9). |
| M1 | Unit and basis on every figure | Counts and money; money basis behind the ⓘ. | fix | S7, 22.12. |
| M2 | Availability | None. | pass | n/a. |
| M3 | MTBF / MTTR | None. | pass | n/a. |
| M4 | Schedule classes | None. | pass | n/a. |
| M5 | Windows | No window (all to date); said nowhere. | fix | Foot strip and help (22.9, 22.12). |
| M6 | Micro-stops | None. | pass | n/a. |
| M7 | Duration format; zone | No durations or dates. | pass | n/a. |
| M8 | Glossary words | "Investigation", not "case". | pass | — |
| M9 | Lost quantity basis | Money only (approved loss), no tonnes. | pass | n/a. |
| M10 | Equivalent downtime | None. | pass | n/a. |
| C1 | Nothing removed | Yes. | pass | — |
| C2 | Uncoded stops | Not stops; investigations without a code are not ranked, not said. | fix | Help (22.8). |
| C3 | Not-classified time | None. | pass | n/a. |
| C4 | Ongoing, carry-in | None. | pass | n/a. |
| C5 | Totals include the absent | No total. | pass | — |
| C6 | Each fact once | Title, pill, "Open investigations" per row, code and name split, USD per cell. | fix | S6, S7, S8, 22.4. |
| D1 | Each KPI opens its rows | Count → investigations; approved loss → none. | fix | Help names where the loss lines are (22.12). |
| D2 | Drill says which filters it carries | Not said. | fix | 22.10. |
| D3 | Stop row → event | Not on this page. | pass | n/a. |
| D4 | Not coded → Code | Not on this page. | pass | n/a. |
| D5 | No fake failure list | None. | pass | n/a. |
| D6 | Loss → accounting; Start investigation | The investigations exist already; no Start here. | pass | n/a. |
| S1 | Loading keeps context | Skeleton in the card. | pass | — |
| S2 | Empty says why | Own empty text. | pass | — |
| S3 | Error with retry | Yes. | pass | — |
| S4 | Ongoing | None. | pass | n/a. |
| S5 | States distinguishable | None. | pass | n/a. |
| S6 | Null "—" with reason | "Not valued", "No approved loss". | pass | — |
| S7 | Partial data | Not applicable (no periods). | pass | n/a. |
| S8 | MQTT gaps | None. | pass | n/a. |
| S9 | Declared plant | Approved loss is the outcome calculation on both plants; no stop tonnes. | pass | — |
| S10 | Provisional / Approved once | Approved revisions only, said in the basis sentence. | pass | Data basis (22.12). |
| R1 | Operator | No access. | pass | — |
| R2 | Accountant read-only | No write here. | pass | — |
| R3 | Verifier | n/a. | pass | n/a. |
| R4 | Reliability engineer | Reads; drills to investigations. | pass | — |
| R5 | Separation of duties | n/a. | pass | n/a. |

#### Table C — pla-sme (approved loss per cause)

Basis: ledger plan · no window (every investigation's linked loss) · approved revisions only · valuation policy default view.

| # | Check | What the screen does | Verdict | Change |
|---|---|---|---|---|
| U1 | Personas with decisions | sara, reza, darya, kamran (read the value). | pass | — |
| U2 | First screenful answers | The table. | pass | — |
| U3 | Every element serves a reader | "Causes recorded" serves farid (a code named twice in one case). | pass | — |
| U4 | Work actions | None. | pass | n/a. |
| O1 | Question → answer → drill | Approved loss has no drill. | fix | Help names the investigation's Links & outcome (22.12). |
| O2 | Statement rows | Not on this page. | pass | n/a. |
| O3 | Scope once | Unit and kind in the row; window absent and unsaid. | fix | Foot strip (22.9). |
| O4 | Hands on in work order | No foot strip. | fix | 22.9. |
| M1 | Glossary labels | "Approved loss". | pass | — |
| M2 | Unit once per heading; currency | Currency per cell. | fix | S7. |
| M3 | Signs as sent | Positive amounts. | pass | — |
| M4 | Basis on screen or in help | Value view and basis behind the ⓘ. | fix | Help Data basis (22.12). |
| M5 | Every percentage names its whole | None; the ranking's whole (top 20) only behind the ⓘ. | fix | 22.6, 22.7. |
| M6 | Same word, same field | "Approved loss" = the investigation outcome's approved loss, the same figure as the case header and the portfolio. | pass | Help says so. |
| M7 | OEE kind | None. | pass | n/a. |
| M8 | Dates, digits, calendar | Digits through `useNumberFormat`. | pass | — |
| C1 | Everything kept | Yes. | pass | — |
| C2 | Warnings visible | Kept. | pass | — |
| C3 | Identity | n/a. | pass | n/a. |
| C4 | Optional rows | n/a. | pass | n/a. |
| C5 | Export rules | No export. | pass | n/a. |
| D1 | Every figure links to its rows | Count yes; money no. | fix | O1. |
| D2 | Drill keeps scope | Drops unit and kind. | fix | 22.10. |
| D3 | Figure without target says why | Not said. | fix | 22.12. |
| D4 | Target total matches or difference stated | The list can hold more investigations. | fix | 22.10. |
| D5 | Event ↔ accounting links | From each investigation its links lead to events and loss lines. | pass | — |
| S1 | Incomplete stated | Not applicable: only approved revisions count; a draft period simply adds nothing; the basis sentence says it. | pass | Data basis. |
| S2 | Provisional marker | None needed (approved only). | pass | — |
| S3 | Empty names what is missing | Yes. | pass | — |
| S4 | Unknown stated | "Not valued". | pass | — |
| S5 | Mixed units / currencies | One currency asked; other currencies not converted (`entriesInCurrency`). | pass | — |
| S6 | Declared mode | Approved lines of either basis; no capacity figure. | pass | — |
| S7 | Mixed regime | n/a. | pass | n/a. |
| S8 | One error per request | Yes. | pass | — |
| R1 | Checked as the roles | Before captures. | pass | — |
| R2 | omid no money | No access. | pass | — |
| R3 | Approve / certify | n/a. | pass | n/a. |
| R4 | Finance inputs | n/a. | pass | n/a. |

#### Owner decisions (one per ask)

No check above is an "ask": the page's own owner question is structural.
1. **Ask 22-1 (overlap with Cause portfolio).** Keep both pages? — Recommended: **keep both, distinct by scope and question, each help naming the other**, because recurrence is read over the whole history while the portfolio judges recent work, and nothing is removed.
2. Shared **Asks S1 and S2** (page 21): three pages with a tab row; page 15's "Assets" rename.

#### Doc-code gaps this page touches

| Gap | Effect here | Handling |
|---|---|---|
| rca P3: typed causes carry no verification state | The ranking counts causes as named, verified or not | Help says so (22.12); no verdict added |
| No truncation count in the report | The top-20 cut cannot be said with a number | Help words; backend item |
| RCA list has no unit / kind filter | Drill scope differs | Help words; backend / page 18 item |

No point remains where no option could be recommended.
