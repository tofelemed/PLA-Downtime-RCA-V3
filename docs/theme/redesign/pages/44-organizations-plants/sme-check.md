### SME & functional check — Organizations & plants (`/setup/plants`, `/setup/plants/new`, `/setup/plants/:plantId/edit`, `/setup/plants/organizations/new`, `/setup/plants/organizations/:organizationId/edit`)

Question the page answers: Which organizations and plants exist, which time zone and week each plant runs on, and on which sites (time zone, production day start) the selected plant's units sit?
Readers and decisions: admin (SuperAdmin) → creates organizations and plants, fixes names, sets a new plant's time zone and week start, deletes empty records; OrgAdmin (no persona) → adds and edits the plants of their organization; TenantAdmin (no persona) → reads the plants and manages the selected plant's sites; reza, sara, leila, farid, neda, omid → no access (refusal). The decisions taken here set how every period, stop and report of the plant is dated: the time zone, the week start (weekly groups) and each site's production day start.
Basis: `GET /v2/organizations`, `GET /v2/tenants` (keyset), `GET /v2/sites` (the acting plant); writes as listed in `what-goes-what-stays.md`; time zone locked by the server (409 `TIMEZONE_LOCKED`) once the plant has events, signal samples, calculated periods, published calendars or generated shifts; week start "Automatic" = Saturday for Asia/Tehran, otherwise Monday (server); a site's blank zone and day start fall back to the plant's. No money, no ledger. Checked against the code and the before captures (`evidence/pages/44-organizations-plants/before/`, `plant-new/before/`, `plant-edit/before/`, `pages-demo/…/before-demo/`).

Plant and site time settings decide the production day of every loss figure (pla-sme §3.3) and every stop (downtime-sme invariant 12): table A runs pla-sme, table B downtime-sme.

#### Table A — pla-sme (§6)

| # | Check | What the screen does | Verdict | Change |
|---|---|---|---|---|
| U1 | Each persona named with the decision | See "Readers and decisions"; the personas other than admin are refused. | pass | — |
| U2 | First screenful answers the question | Organizations, then plants, then sites, in one view at 1440; at 390 the tables scroll sideways and hide actions. | fix | Stacked rows (ruling 7). |
| U3 | Every element serves a named reader | Every column and action serves admin, OrgAdmin or TenantAdmin. | pass | — |
| U4 | Work actions where the decision is made, by server role set | Add / Edit / Delete from the server's row flags; sites from `SITE_WRITERS`. | pass | Kept (ruling 18). |
| O1 | Question → answer → drill | Lists → edit forms; Calendar and Week starts lead nowhere (set in the Admin panel). | ask | **Ask 44.1**: help names Plant settings and links it (Recommended (a)). |
| O2 | Statement rows in order | No statement. | pass | Not on this page. |
| O3 | Scope stated once | The sites card names the header's plant once in its title. | pass | — |
| O4 | Work order; back links keep context | Cards in work order; edit forms return to the list or Plant hierarchy (`?from=hierarchy`). | pass | Kept (ruling 12). |
| M1 | GLOSSARY labels | "Plant", "Site", "Organization"; the help says "Setup › Plant & equipment", "Users" (old menu words). | fix | Menu words fixed (ruling 4). |
| M2 | Unit once; currency named | No quantities. | pass | Not on this page. |
| M3 | Signs as sent | Not on this page. | pass | Not on this page. |
| M4 | Basis of each figure | "From its sites", "Automatic" week, blank site settings: meanings only in ⓘ or nowhere. | fix | One help per card and form (rulings 4, 10). |
| M5 | Percentages name their whole | None. | pass | Not on this page. |
| M6 | Same word, same field | "Time zone" means the plant's on the plant row and the site's on the site row. | pass | The help says which (ruling 4). |
| M7 | OEE kind | Not on this page. | pass | Not on this page. |
| M8 | Dates, digits, calendar per plant; zone once | Calendar and week start shown per plant; the day start "06:00" in 24-hour form, entered as "HH:MM". | pass | Kept; its ⓘ becomes its hint (ruling 8). |
| C1 | Everything of today in "what stays" | Columns, actions, dialogs, forms, payloads, lock, conflict, save dialogs, redirects. | pass | — |
| C2 | Warnings stay visible | Delete rules in the confirmation; the time-zone lock reason under the field; the 412 alert. | pass | Kept. |
| C3 | Identity checkable | Not on this page. | pass | Not on this page. |
| C4 | Optional rows | Not on this page. | pass | Not on this page. |
| C5 | Export rules, disabled reasons | The locked time zone says why; read-only users get a sentence. | pass | Kept. |
| D1 | Every KPI drills | No KPIs; the units count of a site is a plain number. | pass | Kept as text (a units list by site does not exist). |
| D2 | Drills keep scope | Not on this page. | pass | Not on this page. |
| D3 | A figure without a target says why | The units count has no target. | pass | — |
| D4 | Target total matches | Not on this page. | pass | Not on this page. |
| D5 | Event ↔ accounting links | Not on this page. | pass | Not on this page. |
| S1 | Incomplete said with count | Not on this page. | pass | Not on this page. |
| S2 | Provisional | Not on this page. | pass | Not on this page. |
| S3 | Empty names what is missing | "No organization you can see yet.", "No plant you administer yet.", "This plant has no sites yet." | pass | Kept. |
| S4 | Unknown with reason | A plant without a zone reads "From its sites" (its sites' zones apply); a missing organization name "—". | fix | "Not recorded" (ruling 6). |
| S5 | Mixed units | Not on this page. | pass | Not on this page. |
| S6 | Declared mode | Not set here (Plant settings › Loss accounting, page 62). | pass | Named in the Plants help through Ask 44.1 (a). |
| S7 | Mixed-regime window | Not on this page. | pass | Not on this page. |
| S8 | Loading, one error one Retry | Each card has its own loading and error with Retry. | pass | Kept. |
| R1 | Checked as admin, reza, omid, sara, leila, farid | Before shots: admin full; the six personas refused. OrgAdmin and TenantAdmin read from the code. | pass | — |
| R2 | omid no money | Refused; no money here. | pass | — |
| R3 | Separation of duties | No approvals here; who may change plants is the server's role sets. | pass | — |
| R4 | Finance inputs | Not on this page. | pass | Not on this page. |

#### Table B — downtime-sme (§6)

| # | Check | What the screen does | Verdict | Change |
|---|---|---|---|---|
| U1 | Primary user named | admin, OrgAdmin, TenantAdmin. | pass | — |
| U2 | Decision in one line | "Which zone, week and day start does each plant and site run on?" — the lists answer it. | pass | — |
| U3 | Code / Close in one click | No stops. | pass | n/a. |
| U4 | Reliability evidence | Not a reliability page. | pass | n/a. |
| O1 | Band before figures; scope once | No band; the sites card names its plant. | pass | Ruling 2. |
| O2 | Headline first | Lists only. | pass | — |
| O3 | Definitions behind ?; tabs for distinct questions | Five ⓘ. | fix | One help per card (ruling 4), dialog line (ruling 8). |
| M1 | Units and basis | Not on this page. | pass | n/a. |
| M2 | Availability denominator | Not on this page. | pass | n/a. |
| M3 | MTBF / MTTR basis | Not on this page. | pass | n/a. |
| M4 | Schedule classes | Not on this page. | pass | n/a. |
| M5 | Calendar vs scheduled time | The site's day start sets where each production day begins (06:00–06:00 on HDPE-TRAIN). | pass | In the sites help (ruling 4). |
| M6 | Micro-stop threshold | Not on this page. | pass | n/a. |
| M7 | Duration format; plant zone | The plant zone named per row; day start 24-hour. | pass | — |
| M8 | Glossary words | Not on this page. | pass | n/a. |
| M9 | Lost quantity basis | Not on this page. | pass | n/a. |
| M10 | Equivalent downtime | Not on this page. | pass | n/a. |
| C1 | Nothing removed | Every column, action and dialog stays; the count pill goes (the rows say it). | pass | — |
| C2 | Uncoded stops | Not on this page. | pass | n/a. |
| C3 | Not-classified time | Not on this page. | pass | n/a. |
| C4 | Ongoing stops | Not on this page. | pass | n/a. |
| C5 | Totals include the absent | Not on this page. | pass | n/a. |
| C6 | Each fact once | Count pill; back button beside the breadcrumb. | fix | Rulings 3, 12. |
| D1 | KPIs open their rows | Not on this page. | pass | n/a. |
| D2 | Drill filters said | Not on this page. | pass | n/a. |
| D3 | Stop row opens the event | Not on this page. | pass | n/a. |
| D4 | "Not coded" drill | Not on this page. | pass | n/a. |
| D5 | Failures vs unplanned stops | Not on this page. | pass | n/a. |
| D6 | Loss → accounting link | Not on this page. | pass | n/a. |
| S1 | Loading keeps context | Per card. | pass | — |
| S2 | Empty says why | Empty texts per card. | pass | — |
| S3 | Error keeps other panels | Each card fails on its own. | pass | — |
| S4 | Ongoing | Not on this page. | pass | n/a. |
| S5 | States distinguishable | "Default" site badge (classification, neutral). | pass | — |
| S6 | Null as "—" with reason | "—" for a missing organization name. | fix | "Not recorded" (ruling 6). |
| S7 | Partial data | Not on this page. | pass | n/a. |
| S8 | MQTT feed gaps | Not on this page; the plant and site zones decide how feed times read as local days. | pass | n/a. |
| S9 | Declared plant | Not on this page. | pass | n/a. |
| S10 | Provisional / Approved | Not on this page. | pass | n/a. |
| R1 | Operator | Refused. | pass | — |
| R2 | Accountant read-only, no dead buttons | sara refused; TenantAdmin sees no edit links the server would refuse (row flags). | pass | — |
| R3 | Verifier | Not on this page. | pass | n/a. |
| R4 | Reliability engineer | Refused. | pass | n/a. |
| R5 | Separation of duties with a non-admin | Not on this page. | pass | n/a. |

Owner decisions (one per "ask"):
- O1 → **Ask 44.1** (where plant settings live; the Admin panel overlap) — Recommended: (a) this page owns the organization and plant routes, the redirects stay with the 404 fixed, Plant settings stays in the Admin panel and is linked, because the owner placed them so on 22 Oct and their readers differ.
- (from the hidden items) **Ask 44.2** (editable site time zone and day start) — Recommended: (a) not now, the help says so, because they define the local days of the units' history (pla-sme §3.3).

Doc-code gaps the page touches:
- CLAUDE.md "Default the plant week start to Saturday": the server's "Automatic" gives Saturday for Asia/Tehran and Monday elsewhere; for Iranian plants the two agree. No change proposed.
- The page's own refusal text ("Only the plant's administrators can open organizations and plants.") is never reached: the route gate refuses first with its own words.
