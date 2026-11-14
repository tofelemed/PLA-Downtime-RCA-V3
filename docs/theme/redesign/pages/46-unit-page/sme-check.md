### SME & functional check — Unit page and form (`/master-data/units/:unitId`, `/master-data/units/new`)

Question the page answers: What is this production unit (code, site, quantity unit), what hangs off it (assets, custom attributes, source mappings), and how is it created, changed, retired or restored?
Readers and decisions: admin and bahram (master_data_admin) → create the unit, set its site and quantity unit, fix its name or code, add its assets, retire or restore it; TenantAdmin → reads it; admin also checks which source rules point at it (Connectivity is SuperAdmin-only); reza, sara, leila, farid, neda, omid → no access (refusal; reza is a server writer of units, page 45 Ask 45.2).
Basis: `GET /v2/units/:id` (row version), PATCH of changed fields with If-Match, retire refused while active assets exist; the site (`GET /v2/sites`) sets the unit's time zone and production day start; active assets of the unit (keyset 20); custom attributes of `Unit`; source mappings with inactive ones. Legacy capacity and ideal cycle time are stored and never read by calculations (DECISIONS 3.4; profiles carry rates). No money, no ledger. Checked against the code (files in `what-goes-what-stays.md`) and the before captures (`evidence/pages/46-unit-page/before/`, `new/before/`, `pages-demo/46-unit-page/before-demo/`).

A unit is the scope of loss accounting (periods are unit × shift or day, at the site's production day) and of stops (assets under the unit, the MQTT feed mapped to it). Table A runs pla-sme, table B downtime-sme.

#### Table A — pla-sme (§6)

| # | Check | What the screen does | Verdict | Change |
|---|---|---|---|---|
| U1 | Each persona named with the decision | See "Readers and decisions". | pass | — |
| U2 | First screenful answers the question | The form is first; the unit's name is the h1; assets below. | fix | Band names the unit with its status and actions; the form card first under it (rulings 2, 4). |
| U3 | Every element serves a named reader | Every field and card serves admin or bahram. | pass | — |
| U4 | Work actions where the decision is made, by server role set | Save, Retire / Restore, Add asset for `canWriteCodes`; Retire in the header. | fix | Retire / Restore at the band's far end (ruling 2); gates kept (ruling 17). |
| O1 | Question → answer → drill | Assets open their pages and return here. | pass | — |
| O2 | Statement rows in order | No statement. | pass | Not on this page. |
| O3 | Scope stated once | The plant twice on the edit form (shell and "Plant: …"). | fix | The line goes (ruling 4). |
| O4 | Work order; back links keep context | Cancel and the back button return to the list or Plant hierarchy. | pass | Kept through the band's "Production units ↗" and Cancel (rulings 2, 12). |
| M1 | GLOSSARY labels | "Production unit", "Unit of measure", "Site". | pass | — |
| M2 | Unit once per column | "Unit of measure" is one field. | pass | — |
| M3 | Signs as sent | No figures. | pass | Not on this page. |
| M4 | Basis on screen or in help | "Calculations do not use them" behind an ⓘ (legacy values). | fix | Into the part's hint and the help (rulings 5, 7). |
| M5 | Percentages | None. | pass | Not on this page. |
| M6 | Same word, same field | "Capacity" here is the legacy v1 value, not the approved sustained rate of the capacity ledger. | pass | Kept inside "Legacy values" with "Calculations do not use them" (ruling 5). |
| M7 | OEE kind | Not on this page. | pass | Not on this page. |
| M8 | Dates, digits per plant; zone once | The site's time zone and production day start are not shown. | ask | **Ask 46.2** (the Site hint). |
| C1 | Everything of today in "what stays" | Fields, validation, payloads, row version, dialogs, guard, lists, links. | pass | — |
| C2 | Warnings stay visible | The retire refusal (active assets) in the confirmation and as a toast; the refusal alert above the form. | pass | Kept. |
| C3 | Identity checkable | Not on this page. | pass | Not on this page. |
| C4 | Optional rows | Not on this page. | pass | Not on this page. |
| C5 | Export rules; disabled reasons | "No changes to save." under the disabled Save. | pass | Beside it (ruling 12). |
| D1 | Every KPI drills | No KPI. | pass | Not on this page. |
| D2 | Drills keep scope | Assets keep the way back to the unit (`withReturnTo`). | pass | Kept. |
| D3 | A figure without a target | Not on this page. | pass | Not on this page. |
| D4 | Target total matches | Not on this page. | pass | Not on this page. |
| D5 | Event ↔ accounting links | Not on this page. | pass | Not on this page. |
| S1 | Incomplete | Not on this page. | pass | Not on this page. |
| S2 | Provisional | Not on this page. | pass | Not on this page. |
| S3 | Empty names what is missing | "This unit has no active assets."; "No custom attribute is defined for units."; "No data source rule points at this record." | pass | Two empty panels become one note (ruling 9). |
| S4 | Unknown with reason | "—" for type, criticality and attribute values. | fix | "Not set" (rulings 8, 9). |
| S5 | Mixed units | Not on this page. | pass | Not on this page. |
| S6 | Declared mode | Declared accounting is a per-unit policy in Plant settings, not on this page. | pass | Not on this page. |
| S7 | Mixed-regime window | Not on this page. | pass | Not on this page. |
| S8 | Loading; one error, one Retry | Loading state; the error with Retry under the h1 "Production unit". | pass | Kept under the band (ruling 13). |
| R1 | Checked as admin, reza, omid, sara, leila, farid | Before shots: admin edits; the six personas refused. | pass | — |
| R2 | omid no money | Refused; no money here. | pass | — |
| R3 | Separation of duties | No approvals on units. | pass | Not on this page. |
| R4 | Finance inputs | Not on this page. | pass | Not on this page. |

#### Table B — downtime-sme (§6)

| # | Check | What the screen does | Verdict | Change |
|---|---|---|---|---|
| U1 | Primary user named | admin, bahram; farid refused (he meets units through assets and stops). | pass | — |
| U2 | Decision in one line | "Is this unit set up right, and what hangs off it?" | pass | — |
| U3 | Code / Close in one click | No stops. | pass | n/a. |
| U4 | Reliability evidence | The assets list (type, criticality); not a reliability page. | pass | n/a. |
| O1 | Band before figures; scope once | No band; the name is the h1. | fix | Object band (ruling 2). |
| O2 | Headline first; records last | Form, then assets, attributes, mappings. | pass | — |
| O3 | Definitions behind ?; tabs for distinct questions | Four ⓘ; no tabs (one unit). | fix | One help per card (rulings 7–10); no tabs (ruling 16). |
| M1 | Units and basis | Unit of measure; legacy values marked unused. | pass | — |
| M2 | Availability denominator | Not on this page. | pass | n/a. |
| M3 | MTBF / MTTR basis | Not on this page. | pass | n/a. |
| M4 | Schedule classes | Not on this page. | pass | n/a. |
| M5 | Calendar vs scheduled time | The site's production day start is not shown. | ask | **Ask 46.2**. |
| M6 | Micro-stop threshold | Not on this page (Stop and plan policy, page 51). | pass | n/a. |
| M7 | Duration format; plant zone | The unit's zone comes from its site, not shown. | ask | **Ask 46.2**. |
| M8 | Glossary words | Not on this page. | pass | n/a. |
| M9 | Lost quantity basis | Not on this page. | pass | n/a. |
| M10 | Equivalent downtime | Not on this page. | pass | n/a. |
| C1 | Nothing removed | Everything stays; the edit form's plant line goes (the shell names it). | pass | Ruling 4. |
| C2 | Uncoded stops | Not on this page. | pass | n/a. |
| C3 | Not-classified time | Not on this page. | pass | n/a. |
| C4 | Ongoing stops | Not on this page. | pass | n/a. |
| C5 | Totals include the absent | Not on this page. | pass | n/a. |
| C6 | Each fact once | The name four times; back button beside the breadcrumb; the plant twice. | fix | Rulings 1, 2, 4. |
| D1 | KPIs open rows | Not on this page. | pass | n/a. |
| D2 | Drill filters said | Not on this page. | pass | n/a. |
| D3 | A row opens its record; Back returns | Asset rows open the asset and come back here. | pass | Kept. |
| D4 | "Not coded" drill | Not on this page. | pass | n/a. |
| D5 | Failures vs stops | Not on this page. | pass | n/a. |
| D6 | Loss → accounting | Not on this page. | pass | n/a. |
| S1 | Loading keeps context | The band's frame stays while loading. | pass | Ruling 13. |
| S2 | Empty says why | Per list; one note when both extras are empty. | pass | Ruling 9. |
| S3 | Error keeps other panels | Each list fails on its own; the form's error replaces the form. | pass | — |
| S4 | Ongoing | Not on this page. | pass | n/a. |
| S5 | States distinguishable | Active / Retired with words; mapping Active / Inactive as plain badges. | fix | One status source (ruling 10). |
| S6 | Null as a word | "—". | fix | "Not set" (rulings 8, 9). |
| S7 | Partial data | Not on this page. | pass | n/a. |
| S8 | MQTT feed: mappings visible; who publishes | The data source mappings (exact id, path, pattern, AF binding) that resolve feed and PI identities to this unit, inactive ones too; folded today. Nothing says Forge publishes to the broker. | fix | Unfolded, help kept (rulings 9, 10). |
| S9 | Declared plant | Not on this page. | pass | n/a. |
| S10 | Provisional / Approved | Not on this page. | pass | n/a. |
| R1 | Operator | Refused. | pass | — |
| R2 | Accountant read-only, no dead buttons | sara refused; TenantAdmin reads without write controls. | pass | — |
| R3 | Verifier | Not on this page. | pass | n/a. |
| R4 | Reliability engineer | Refused. | pass | n/a. |
| R5 | Separation of duties with a non-admin | Not on this page. | pass | n/a. |

Owner decisions (one per "ask"):
- M8 (A), M5 and M7 (B) → **Ask 46.2** (the Site field shows what the site sets) — Recommended: (a) a hint "Asia/Tehran · production day starts 06:00", because the site moves every future production day boundary of the unit.
- (from the hidden items) **Ask 46.1** (the unit code stays editable; a hint names rate import files) — Recommended: (a), because history and mappings refer to the unit by its identity, while rate import files match its code (`domain/profiles/rate-import-rows.ts`).

Doc-code gaps the page touches:
- Plant and organization codes are locked after creation ("referenced by history and integrations"); unit codes are not (Ask 46.1).
- The server's unit writers include manager approvers, whom the page refuses (page 45 Ask 45.2; build-tasks backend list).
