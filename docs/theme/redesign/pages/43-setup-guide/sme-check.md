### SME & functional check — Setup guide (`/equipment-setup`, `/master-data/setup`, `/master-data`)

Question the page answers: What does setting up a production unit take, in which order, on which page, and how far is the chosen unit?
Readers and decisions: admin and bahram (master_data_admin) → which records and rules exist and which step comes next; reza (manager_approver) → which approvals of profiles, rates, rules and periods the unit still needs; sara (production_accountant) → whether calendars, profiles, valuation and source priority cover the window she will reconcile; leila (production_engineer) → whether the plan, calendar and profiles are ready to generate periods; farid (reliability_engineer) → whether codes, stop policy, unit state and impact rules are set before stops are coded; neda (quality_approver) → reads the guide, opens the steps her role reaches; omid (operator) → no access (refusal). mina (integration_admin) → the Connect the data steps are SuperAdmin-only pages (`canReachIntegration`), so she sees them disabled.
Basis: `SETUP_STEPS` (19 steps, 6 phases) with each step's capability; readiness `GET /v2/equipment-setup/readiness` (read-only, unit × product × operating mode × window of whole production days ≤ 31, default the last whole production day in the plant zone, refreshed every minute while visible, statuses `ready | missing | needs_attention | not_checked | optional`); record counts `GET /v2/master-data/summary` (active records of the acting plant). No money, no ledger, no revision selection. Checked against the code (files in `what-goes-what-stays.md`) and the before captures (`evidence/pages/43-setup-guide/before/`, `master-data/before/`, `pages-demo/43-setup-guide/before-demo/`).

The guide crosses every area: its steps set up loss accounting inputs (calendars, profiles and rates, valuation, plans, periods) and downtime inputs (codes, stop policy, unit state, impact rules, the MQTT feed). Table A runs pla-sme, table B downtime-sme. RCA appears only as a link in phase 6, so rca-sme does not apply.

#### Table A — pla-sme (§6)

| # | Check | What the screen does | Verdict | Change |
|---|---|---|---|---|
| U1 | Each persona named with the decision | See "Readers and decisions". | pass | — |
| U2 | First screenful answers the question | Today: a "Guide options" bar, then phase 1 of a 4,000 px list; the readiness card appears only with a unit. Proposal: band, record counts (administrators), readiness (unit chosen), then the phase. | fix | Band, then cards in reading order; one phase per view (rulings 2, 5, 6). |
| U3 | Every element serves a named reader | "Expand all / Collapse all" only serve the length; `/master-data` serves no reader the sidebar does not already serve. | ask | Phase views make the two buttons moot (ruling 6); `/master-data` → **Ask 43.1**. |
| U4 | Work actions where the decision is made, by server role set | The guide saves nothing; each step opens its page, disabled by capability with a reason. | pass | Reason shortened and kept beside the button (ruling 8). |
| O1 | Question → answer → drill | Steps → their pages; readiness checks → their pages. | pass | — |
| O2 | Statement rows in the owner's order | No statement. | pass | Not on this page. |
| O3 | Scope stated once, before the figures | The unit sits above; product, mode and window sit inside the readiness card, below its title. | fix | All scope in the band, line 2 for the readiness filters (rulings 2, 3). |
| O4 | Hands on in work order; back links keep context | No foot strip; the phases are in work order on one long page. | fix | Phase view row with "Next: <phase> →" (ruling 6). |
| M1 | Labels match GLOSSARY | "Production loss analysis (PLA)", "Period accounting", "Plans" match the menu names (`pageNameOf`). | pass | — |
| M2 | Unit once per column; currency named | No figures with units; step 4 tells to use one quantity unit across profiles, signals and valuation rates. | pass | — |
| M3 | Signs as sent | No signed figures. | pass | Not on this page. |
| M4 | Each figure's basis on screen or in help | The readiness basis (records, approvals, telemetry, window) sits behind an ⓘ. | fix | Into the readiness help, word for word (ruling 12). |
| M5 | Every percentage names its whole | "Coverage: 98.5 %" — the share of the chosen window the check's records cover (server detail). | pass | Kept; the help names the whole (ruling 12). |
| M6 | Same word, same field | "Passed" refers to the named check only (today's ⓘ). | pass | Kept in the help. |
| M7 | OEE kind and availability scope labelled | No OEE. | pass | Not on this page. |
| M8 | Dates, digits and calendar per plant settings; zone once | "Last checked" in the long form; the window is the plant-format range. | fix | "As of 14 Nov 10:42" (ruling 11); the band range shows its dates (ruling 3). |
| C1 | Everything of today in "what stays" | Steps, words, links, statuses, filters, defaults, refresh, error and loading states, `/master-data` content (moved by Ask 43.1). | pass | — |
| C2 | Warnings stay visible | The invalid-window alert, the refusal reason, Missing / Needs attention badges. | pass | The window warning moves under its field with the danger border (ruling 3). |
| C3 | Identity checkable | No statement. | pass | Not on this page. |
| C4 | Optional rows when non-zero | Step 7 "Optional" and the Optional readiness status stay. | pass | — |
| C5 | Export rules and disabled reasons kept | No export; disabled reasons kept. | pass | — |
| D1 | Every KPI links to its rows | Today's tiles on `/master-data` link to their lists; the readiness counts are plain text above the list they count. | pass | Tiles keep their links on the guide (ruling 5); counts head their own list (ruling 11). |
| D2 | Drills keep scope | Unit steps carry `?unitId=` (`linksToUnit`). | pass | Kept. |
| D3 | A figure without a target says why | A check whose page the role cannot open shows no link (today); the step says why. | pass | Kept. |
| D4 | Target total matches the source basis | No totals. | pass | Not on this page. |
| D5 | Event ↔ accounting links | Not on this page. | pass | Not on this page. |
| S1 | Incomplete said with count | Checks with partial coverage say it in their detail and coverage. | pass | — |
| S2 | Provisional marker rules | Not on this page. | pass | Not on this page. |
| S3 | Empty names what is missing | No unit chosen: no readiness card, the links open lists (today). A check "Missing" says what to create (server detail). | pass | — |
| S4 | Unknown shown as "—" / "Not available" with reason | `/master-data` tiles read "—" beside the error on a failed request. | fix | Error and Retry replace the tiles (ruling 5). |
| S5 | Mixed units: no cross total | No totals. | pass | Not on this page. |
| S6 | Declared mode | The guide's steps are the same for declared units; declared accounting itself is set in Plant settings › Loss accounting (page 62). | pass | Not on this page. |
| S7 | Mixed-regime window | Not on this page. | pass | Not on this page. |
| S8 | Loading keeps context; one error, one Retry | "Reading saved configuration and telemetry…"; one error alert with Retry; badges cleared on error. | pass | Kept (ruling 11). |
| R1 | Checked as admin, reza, omid, sara, leila, farid | Before shots for all, plus neda; disabled step sets read from `role-reza.png` and `role-sara.png`. | pass | — |
| R2 | omid: no money; layout reads without it | omid has no access (route gate). | pass | Refusal gets the eyebrow (ruling 18). |
| R3 | Approve / certify follow server role sets | The guide only links; step 18 names separation of duties ("may perform every role personally" is SuperAdmin only). | pass | Word fix (ruling 13). |
| R4 | Finance inputs not editable from analysis pages | Step 14 links to Valuation; nothing is edited here. | pass | — |

#### Table B — downtime-sme (§6)

| # | Check | What the screen does | Verdict | Change |
|---|---|---|---|---|
| U1 | Primary user named with persona | farid (codes, stop policy, unit state, impact rules), reza (approves rules), admin (MQTT steps). | pass | — |
| U2 | Decision in one line; first figure answers it | "Which setup step is next for this unit?" — answered by the phase view and the readiness list. | fix | Band and one phase per view (rulings 2, 6). |
| U3 | Code / Close in one click where stops show | No stops listed. | pass | n/a: no stops. |
| U4 | A reliability page shows failures, exposure, repair evidence | Not a reliability page. | pass | n/a. |
| O1 | Band before figures; scope once | Unit above, readiness scope inside the card. | fix | One band (rulings 2, 3). |
| O2 | Headline first; records last | Readiness counts, then checks. | pass | — |
| O3 | Definitions behind ?, tabs for distinct questions, foot strip | Four kinds of ⓘ; no foot strip. | fix | One help per card (rulings 5, 9, 12); phase views with "Next" (ruling 6). |
| M1 | Every figure has unit and basis | Coverage % of the window. | pass | — |
| M2 | Availability names its denominator | No availability. | pass | n/a. |
| M3 | MTBF / MTTR basis | Step 19 names "MTBF/MTTR evidence" by its page. | pass | n/a. |
| M4 | Schedule classes separate | Not on this page. | pass | n/a. |
| M5 | Calendar window vs scheduled time | The readiness window is whole production days (help). | pass | In the help (ruling 12). |
| M6 | Micro-stop threshold source | Step 6 points to Stop and plan policy, where the threshold lives. | pass | — |
| M7 | One duration format; plant zone | No durations; "As of" in the plant zone. | fix | Short plant form (ruling 11). |
| M8 | Glossary words | "derived stops", "stop coding", "events" used correctly; "Event Hub" for mixed kinds. | pass | — |
| M9 | Lost quantity basis | Not on this page. | pass | n/a. |
| M10 | Equivalent downtime apart | Not on this page. | pass | n/a. |
| C1 | Nothing removed | Expand / Collapse all go because nothing collapses; every step, check and link stays; `/master-data` content moves (Ask 43.1). | ask | **Ask 43.1**. |
| C2 | Uncoded stops present | Step 17 tells to code derived stops; no stop list here. | pass | n/a. |
| C3 | Not-classified time present | Not on this page. | pass | n/a. |
| C4 | Ongoing stops present | Not on this page. | pass | n/a. |
| C5 | Totals include the absent | "Known physical state coverage" counts unknown state time as not covered (server check; step 12 says bad or stale data stays unknown, never a stop). | pass | Kept word for word. |
| C6 | Each fact once | Disabled reason repeated per step; "Go to" on every link; zero parts. | fix | Rulings 8, 11. |
| D1 | KPIs open their rows | Readiness checks open their pages. | pass | — |
| D2 | Drill lists say which filters they carry | Unit steps open the unit (`?unitId=`); others open the page unfiltered. | pass | Kept. |
| D3 | Stop row opens the event | No stop rows. | pass | n/a. |
| D4 | "Not coded" opens uncoded stops | Not on this page. | pass | n/a. |
| D5 | Failures never linked as unplanned stops | Not on this page. | pass | n/a. |
| D6 | Loss → accounting link; Start investigation | Phase 6 links PLA, Month close and RCA analysis by name. | pass | Flat links with ↗ (ruling 8). |
| S1 | Loading keeps context | The unit stays chosen; the loading line is labelled. | pass | — |
| S2 | Empty says why | No unit: no readiness card; the band's first option says "No unit chosen". | pass | — |
| S3 | Error keeps the other panels, with retry | Readiness error with Retry; the steps stay; badges are cleared (no stale green). | pass | Kept. |
| S4 | Ongoing | Not on this page. | pass | n/a. |
| S5 | States distinguishable | Passed / Missing / Needs attention / Not checked / Optional, tone + glyph + word. | pass | — |
| S6 | Null figures "—" with reason | A check without coverage omits the line (today). | pass | — |
| S7 | Partial data | Coverage % per check; "Usable output telemetry", "Known physical state coverage". | pass | — |
| S8 | MQTT feed gaps; who publishes | Steps 10–13 and 15 speak of the subscription side (broker access, subscription counters, signal binding, staleness). Nothing says Forge publishes PI to MQTT. | pass | The phase help says the data engineering team publishes the feed and Forge subscribes (ruling 9). |
| S9 | Declared plant | Not on this page. | pass | n/a. |
| S10 | Provisional / Approved once | Not on this page. | pass | n/a. |
| R1 | Operator: Code / Close, no money | omid: no access. | pass | — |
| R2 | Production accountant read-only, no dead buttons | sara: 10 disabled steps with reasons; "Open Pending approvals" shows to every role. | fix | Link only for roles that reach the inbox (ruling 4). |
| R3 | Verifier | Not on this page. | pass | n/a. |
| R4 | Reliability engineer | farid opens the rule pages his role writes. | pass | — |
| R5 | Separation of duties proven with a non-admin | Not on this page (no decisions). | pass | n/a. |

Owner decisions (one per "ask"):
- U3, C1 → **Ask 43.1** (`/master-data` merged into the guide) — Recommended: (a) redirect, the counts as the guide's "Plant records" card, because no menu or link reaches the page and its only own fact is the counts.

Doc-code gaps the page touches:
- The guide's step 1 sends the reader to Admin panel › Plant settings for calendar, digits and reporting week; page 44 Ask 44.1 keeps that placement (Recommended). If the owner chooses otherwise there, step 1's related link follows.
- `canReachMasterData` admits operators who write the standby log; the guide refuses them (`canReachSetupGuide`). With Ask 43.1 (a) their typed `/master-data` meets that refusal.
