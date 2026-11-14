### SME & functional check — Units list (`/master-data/units`)

Question the page answers: Which production units does the plant have, under which code and quantity unit, and which are retired?
Readers and decisions: admin and bahram (master_data_admin) → whether a unit exists before creating it, which to open, change or retire; TenantAdmin → reads the units of the plant; reza (manager_approver) → reaches the page from his sidebar today and is refused (Ask 45.2); sara, leila, farid, neda, omid → no access (refusal); they meet units on every analysis page through the unit selectors, not here.
Basis: `GET /v2/units` (keyset pages of 20, the caller's unit scope, `q` on code and name, `status` active by default, sort by code by default); no figures, no money, no ledger; each row carries its site (`siteName`), which sets the unit's time zone and production day start. Checked against the code (files in `what-goes-what-stays.md`) and the before captures (`evidence/pages/45-units-list/before/`, `pages-demo/45-units-list/before-demo/`).

Units are the scope of every loss figure (pla-sme: periods are one unit × one shift or day) and of every stop (downtime-sme: stops belong to a unit and its assets). Table A runs pla-sme, table B downtime-sme.

#### Table A — pla-sme (§6)

| # | Check | What the screen does | Verdict | Change |
|---|---|---|---|---|
| U1 | Each persona named with the decision | See "Readers and decisions". | pass | — |
| U2 | First screenful answers the question | The list is the first card; at 390 it scrolls sideways. | fix | Band above, stacked rows (rulings 3, 7). |
| U3 | Every element serves a named reader | The sidebar entry serves reza nothing (a refusal). | ask | **Ask 45.2**. |
| U4 | Work actions where the decision is made, by server role set | "Add unit" in the header for `canWriteCodes`; the server's writers include manager approvers, who cannot open the page. | fix | "Add unit" in the card head (ruling 4); the role gap → Ask 45.2 and build-tasks backend list. |
| O1 | Question → answer → drill | List → unit page. | pass | Rows hand the list's address (ruling 8). |
| O2 | Statement rows in order | No statement. | pass | Not on this page. |
| O3 | Scope stated once | The search, status and sort sit inside the card under its title. | fix | One band (ruling 3). |
| O4 | Work order; back links keep context | No foot strip; returning from a unit loses the filters. | fix | `?back=` (ruling 8); "Next: Assets →" (ruling 10). |
| M1 | GLOSSARY labels | "Production unit", "Unit of measure". | pass | — |
| M2 | Unit once per column | "Unit of measure" is a column of its own. | pass | — |
| M3 | Signs as sent | No figures. | pass | Not on this page. |
| M4 | Basis on screen or in help | What a unit is for and what its unit of measure governs: said nowhere. | fix | One help (ruling 5). |
| M5 | Percentages | None. | pass | Not on this page. |
| M6 | Same word, same field | "Unit" means the production unit; "Unit of measure" is named in full. | pass | — |
| M7 | OEE kind | Not on this page. | pass | Not on this page. |
| M8 | Dates, digits per plant; zone once | No dates on the list; a unit's production day comes from its site, not shown. | ask | **Ask 45.1** (Site column on multi-site plants). |
| C1 | Everything of today in "what stays" | Columns, filters, defaults, empty texts, pager, gates. | pass | — |
| C2 | Warnings stay visible | None on the list. | pass | — |
| C3 | Identity checkable | Not on this page. | pass | Not on this page. |
| C4 | Optional rows | The Status column only with "Active and retired units" (kept). | pass | — |
| C5 | Export rules; disabled reasons | No export; no disabled control. | pass | — |
| D1 | Every KPI drills | No KPI. | pass | Not on this page. |
| D2 | Drills keep scope | The unit page does not get the list's address. | fix | Ruling 8. |
| D3 | A figure without a target says why | Not on this page. | pass | Not on this page. |
| D4 | Target total matches | Not on this page. | pass | Not on this page. |
| D5 | Event ↔ accounting links | Not on this page. | pass | Not on this page. |
| S1 | Incomplete said with count | Not on this page. | pass | Not on this page. |
| S2 | Provisional | Not on this page. | pass | Not on this page. |
| S3 | Empty names what is missing | "This plant has no units with this status yet." / "No unit matches the search." | fix | Three exact reasons (ruling 9). |
| S4 | Unknown with reason | "—" for an empty unit of measure or description. | fix | "Not set" / "No description" (ruling 6). |
| S5 | Mixed units: no cross total | No totals. Units with different units of measure sit in one list without a sum. | pass | — |
| S6 | Declared mode | Declared accounting is set per unit in Plant settings › Loss accounting (page 62), not here. | pass | Not on this page. |
| S7 | Mixed-regime window | Not on this page. | pass | Not on this page. |
| S8 | Loading; one error, one Retry | Skeleton; error with Retry. | pass | Kept. |
| R1 | Checked as admin, reza, omid, sara, leila, farid | Before shots: admin lists; the six personas refused (reza through his sidebar). | pass | — |
| R2 | omid no money | Refused; no money here. | pass | — |
| R3 | Separation of duties | No approvals. | pass | Not on this page. |
| R4 | Finance inputs | Not on this page. | pass | Not on this page. |

#### Table B — downtime-sme (§6)

| # | Check | What the screen does | Verdict | Change |
|---|---|---|---|---|
| U1 | Primary user named | admin, bahram; farid meets the refusal. | pass | — |
| U2 | Decision in one line | "Which unit do I open or create?" — the list. | pass | — |
| U3 | Code / Close in one click | No stops. | pass | n/a. |
| U4 | Reliability evidence | Not a reliability page. | pass | n/a. |
| O1 | Band before figures | Filters inside the card. | fix | Band (ruling 3). |
| O2 | Headline first | The list. | pass | — |
| O3 | Definitions behind ?; foot strip | No help; no foot strip. | fix | Rulings 5, 10. |
| M1 | Units and basis | Unit of measure per row. | pass | — |
| M2 | Availability denominator | Not on this page. | pass | n/a. |
| M3 | MTBF / MTTR basis | Not on this page. | pass | n/a. |
| M4 | Schedule classes | Not on this page. | pass | n/a. |
| M5 | Calendar vs scheduled time | Not on this page. | pass | n/a. |
| M6 | Micro-stop threshold | Not on this page. | pass | n/a. |
| M7 | Duration format; plant zone | A unit's zone comes from its site, not shown (Ask 45.1). | ask | **Ask 45.1**. |
| M8 | Glossary words | Not on this page. | pass | n/a. |
| M9 | Lost quantity basis | Not on this page. | pass | n/a. |
| M10 | Equivalent downtime | Not on this page. | pass | n/a. |
| C1 | Nothing removed | Every column, filter and action stays. | pass | — |
| C2 | Uncoded stops | Not on this page. | pass | n/a. |
| C3 | Not-classified time | Not on this page. | pass | n/a. |
| C4 | Ongoing stops | Not on this page. | pass | n/a. |
| C5 | Totals include the absent | Not on this page. | pass | n/a. |
| C6 | Each fact once | "Units" under "Production units"; labels over self-naming selects. | fix | Rulings 3, 4. |
| D1 | KPIs open rows | Not on this page. | pass | n/a. |
| D2 | Drill filters said | Not on this page. | pass | n/a. |
| D3 | Row opens its record; Back keeps filters | A row opens the unit; Back loses the filters. | fix | Ruling 8. |
| D4 | "Not coded" drill | Not on this page. | pass | n/a. |
| D5 | Failures vs stops | Not on this page. | pass | n/a. |
| D6 | Loss → accounting | Not on this page. | pass | n/a. |
| S1 | Loading keeps context | The band stays during loading. | pass | — |
| S2 | Empty says why | See table A S3. | fix | Ruling 9. |
| S3 | Error with retry | Kept. | pass | — |
| S4 | Ongoing | Not on this page. | pass | n/a. |
| S5 | States distinguishable | Active (success) / Retired (neutral) badges with words. | pass | — |
| S6 | Null as a word | "—". | fix | Ruling 6. |
| S7 | Partial data | Not on this page. | pass | n/a. |
| S8 | MQTT feed gaps | Not on this page (a unit's source mappings are on its page). | pass | n/a. |
| S9 | Declared plant | Not on this page. | pass | n/a. |
| S10 | Provisional / Approved | Not on this page. | pass | n/a. |
| R1 | Operator | Refused. | pass | — |
| R2 | Accountant read-only, no dead buttons | sara refused by typed address only; reza meets a refusal from his sidebar. | ask | **Ask 45.2**. |
| R3 | Verifier | Not on this page. | pass | n/a. |
| R4 | Reliability engineer | Refused; farid has no write on units. | pass | — |
| R5 | Separation of duties with a non-admin | Not on this page. | pass | n/a. |

Owner decisions (one per "ask"):
- M8 (A), M7 (B) → **Ask 45.1** (Site column) — Recommended: (a) shown when the plant has more than one site, because the site sets each unit's production day and a constant column is dropped.
- U3 (A), R2 (B) → **Ask 45.2** (the sidebar target for manager approvers) — Recommended: (a) the first page of the group the role may open (Plant flow), because a menu entry should open a usable page and access stays unchanged.

Doc-code gaps the page touches:
- The server lets manager approvers write units (`MASTER_DATA_WRITERS`), the frontend gate does not let them open the page; recorded in `build-tasks.md` (backend list), not changed.
- The help names the code as the key rate import files use (`domain/profiles/rate-import-rows.ts`, `unitCode`): changing a code on the unit page breaks a saved import file (page 46 Ask 46.1).
