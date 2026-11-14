### SME & functional check — Plant structure (`/master-data/hierarchy`, `/master-data/plant-flow`)

**Questions the pages answer:**
- What does the plant hold: organization → plants → units → assets?
- Which unit feeds which, through which buffer, so that an upstream stop is charged correctly when it starves the unit downstream?

**Readers and decisions:**
- admin, bahram (master_data_admin), TenantAdmin:
  - keep the tree right (add units and assets where they belong);
  - propose routes and their buffers.
- reza (manager_approver):
  - decides draft routes (never his own) and retires approved ones; records buffer levels;
  - is refused on the hierarchy (Ask 47.2).
- leila (production_engineer), sara (production_accountant): would record silo levels the server already accepts from them; refused today (Ask 48.3). They also read starvation losses on the units downstream, but not on this page.
- farid, neda, omid: no access.
- The demo plant's manager decides Charlotte Evans's draft.

**Basis:**
- Hierarchy: the plant directory, plus the header plant's active units and assets.
- Routes: every version touching the caller's units, keyset on effective start ascending, 20 per page. Maker-checker (writers `PROFILE_WRITERS`, approvers `PROFILE_APPROVERS`, both units in scope, separation of duties, no loop, no overlap).
- Buffer levels: newest first (writers `PERIOD_WRITERS`).
- Effect:
  - in `period-accounting.ts` / `flow-propagation.ts`: on computed units only, an upstream stop starves the downstream unit after the buffer's cover, as an external availability loss caused by the upstream stop;
  - declared units are not touched;
  - the site loss counts each stop once (`GET /v2/reports/site-loss`, no screen).
- No money. The plant zone is named once in the shell.

Checked against the code (files in `what-goes-what-stays.md`) and the captures:
- `evidence/pages/48-plant-structure/before/`: admin at three widths, day and night; reza, farid, sara, leila, neda, omid refused;
- `plant-flow/before/`: HDPE-TRAIN, no routes;
- `evidence/pages-demo/48-plant-structure/before-demo/`: the demo manager refused on the hierarchy;
- the demo draft route as captured on page 42.

Both skills apply:
- downtime-sme for assets and origin, and for starvation as an external stop of the downstream unit;
- pla-sme for the availability loss lines the routes create and for the site total.

#### Table A — downtime-sme (§6)

| # | Check | What the screen does | Verdict | Change |
|---|---|---|---|---|
| U1 | Primary user named | bahram / admin (tree, routes), reza (decides routes, records levels), leila / sara (levels, refused). | pass | Ask 48.3 for levels |
| U2 | Decision in one line; first figure answers it | Hierarchy: "Where does this unit or asset sit?": the tree comes first. Plant flow: "Which unit feeds which, through what cover?": routes first; usable inventory and draw are shown, the operating levels hidden. | ask | Ask 48.1 (show levels, yield, notes) |
| U3 | Writer reaches Code / Close in one click | No stops listed. | pass | n/a |
| U4 | Reliability page shows failures, exposure, repair evidence | Not a reliability page. | pass | n/a |
| O1 | Band before figures; scope once | Hierarchy search inside the card. Plant flow: no scope control. | fix | Hierarchy band (ruling 3); plant flow no band (ruling 13) |
| O2 | Headline first, breakdown next, records one click away | Units and assets open their pages ("Open"). Routes open nothing, but each draft has an approval record. | fix | The name is the link (ruling 5); drafts link to their decision (Ask 48.2) |
| O3 | Definitions behind `?`; tabs only for distinct questions | Five ⓘ (three cards, two dialogs); no tabs. | fix | One help per card (rulings 10, 23); the two pages stay separate (ruling 12) |
| M1 | Unit and basis on every figure | Usable inventory and draw carry the inventory unit ("40 t", "2 t" per hour in the heading). Nothing says how cover turns into starvation, or that declared units ignore routes. | fix | "About plant flow routes" (ruling 23) |
| M2 | Availability names its denominator | No availability figure here; the help says starvation is an external availability loss of the downstream unit. | pass | Ruling 23 |
| M3 | MTBF / MTTR / restoration basis | n/a. | pass | n/a |
| M4 | Schedule classes separate | Starvation is classed external (said nowhere on the page). | fix | Help (ruling 23) |
| M5 | Calendar vs scheduled vs period window | Routes are effective-dated ("→ open-ended"). | fix | "From 26 Nov 02:30" / "26 Nov 02:30 – 1 Dec 06:00" (ruling 16) |
| M6 | Micro-stop threshold source | n/a. | pass | n/a |
| M7 | One duration format; plant zone | Effective and Read at in the plant zone without the zone (the shell names it). No durations shown. | pass | Short plant form (rulings 16, 19) |
| M8 | Glossary: Stop / Event; Origin / Source | "a stop upstream" (glossary-correct). The level's "Source" is a data source ("manual"), shown as a code. | fix | "Manual" / "Signal" / "Import" (ruling 19); the help says the cause stays the upstream stop (Origin) (ruling 23) |
| M9 | Lost quantity basis | No quantity here; the starvation loss appears on the downstream unit's statement. | pass | Help names it (ruling 23) |
| M10 | Equivalent downtime apart | n/a. | pass | n/a |
| C1 | Nothing removed | Every node, action, column, field and message stays; Approve moves to its decision page (Ask 48.2). | ask | Ask 48.2 |
| C2 | Uncoded stops present | n/a. | pass | n/a |
| C3 | Not-classified time present | n/a. | pass | n/a |
| C4 | Ongoing and carry-in present | An open-ended route reads as such ("From …"). | pass | Ruling 16 |
| C5 | Totals include the absent | No totals. | pass | n/a |
| C6 | Each fact once | "Open" beside names; "Retired" twice; "Search" over "Search units and assets…". | fix | Rulings 3, 5, 17 |
| D1 | KPI opens its rows | No KPI. | pass | n/a |
| D2 | Drill list says its filters | Opened from an approval link: "Showing routes from the one in your link; earlier ones are not listed." | pass | Kept (ruling 14) |
| D3 | Stop row opens the event | n/a. | pass | n/a |
| D4 | "Not coded" opens uncoded | n/a. | pass | n/a |
| D5 | No fake failure list | n/a. | pass | n/a |
| D6 | Loss → accounting | The starvation loss lives on the downstream unit's accounting; no link from a route (none exists). | pass | n/a: no figure here to drill from |
| S1 | Loading keeps context | Tree lines "Loading units…"; tables' skeletons. | pass | — |
| S2 | Empty says why | "Without routes no stop propagates between units: each unit counts its own losses only."; "The configured usable inventory of each buffer applies."; "No active units". | pass | Kept |
| S3 | Error keeps panels, retry | Search error without Retry; tree error "Try again" as a link. | fix | Ruling 8 |
| S4 | Ongoing | n/a. | pass | n/a |
| S5 | Uncoded / unverified / verified | n/a. | pass | n/a |
| S6 | Null "—" with reason | Usable inventory and draw "—" on direct and buffered routes alike. | fix | "Not set" on buffered routes; empty on direct ones, with the Buffer cell saying why (ruling 15) |
| S7 | Partial data | A buffered route without usable inventory uses highest − lowest level; the levels are hidden. | ask | Ask 48.1 |
| S8 | Feed gaps | Levels may come from a signal ("signal") or an import; shown as codes. | fix | Ruling 19 |
| S9 | Declared plant explained | Routes do nothing on a declared unit (HDPE-TRAIN); not said. | fix | Help (ruling 23) |
| S10 | Provisional / Approved once | Route states Draft / Approved / Retired as badges. | pass | — |
| R1 | Operator | omid refused (no reason to see the map). | pass | Eyebrow on the refusal (ruling 1) |
| R2 | Accountant read-only, no dead buttons | sara refused; with Ask 48.3 she reads routes (no Add route, no decisions) and records levels. | ask | Ask 48.3 |
| R3 | Verifier | n/a. | pass | n/a |
| R4 | Reliability engineer | farid refused; not his record. | pass | n/a |
| R5 | Separation of duties with a non-admin persona | reza cannot approve his own draft (disabled with the reason); the demo manager approves Charlotte Evans's. The decision moves to page 42, which keeps the same rule. | pass | Ruling 25 |

#### Table B — pla-sme (§6)

| # | Check | What the screen does | Verdict | Change |
|---|---|---|---|---|
| U1 | Each persona named with the decision | See "Readers and decisions" above. | pass | — |
| U2 | First screenful answers the question | The routes table, then levels. | pass | — |
| U3 | Every element serves a named reader | The supersede tick serves approvers, but outside a decision view. | ask | Ask 48.2 |
| U4 | Work actions where the decision is made, by server role set | Approve sits on this page and on Pending approvals, in two looks. "Record buffer level" is offered only to roles that also pass the page gate (period writers who are not manager approvers are refused). | ask | Asks 48.2, 48.3 |
| O1 | Question → answer → drill | Routes first, then levels. | pass | — |
| O2 | Statement rows in the owner's order | Not on this page. | pass | Not on this page |
| O3 | Scope stated once | The plant is the header's; routes touch the reader's units. Not said. | fix | Help "What it shows" (ruling 23) |
| O4 | Hands on in work order; back links keep context | Drafts → their approval and back (Ask 48.2); the approval detail's "Plant flow ↗" lands on the row (`#flow-route-<id>`). | pass | Ruling 17 |
| M1 | Labels match GLOSSARY | "Usable inventory", "Downstream draw / h", "Route", "Role". | pass | — |
| M2 | Unit of measure once | The inventory unit on each value ("40 t"). The heading names "/ h". | pass | — |
| M3 | Signs as sent | No signed figures. | pass | — |
| M4 | Basis on screen or in help | How a stop becomes a downstream availability loss, and that declared units are untouched: nowhere. | fix | Ruling 23 |
| M5 | Percentages name their whole | None (the yield is a factor, shown as sent). | pass | Ask 48.1 |
| M6 | Same word, same field | "Buffer" is both the heading and a value for an unnamed buffer. | pass | Kept: "Buffer" names a buffer without a name; nothing better without inventing one |
| M7 | OEE kind and availability scope | Starvation counts in scheduled availability as an external stop; said in help. | fix | Ruling 23 |
| M8 | Dates and zone follow plant settings | "→ open-ended"; times without the zone (shell names it). | fix | Ruling 16 |
| C1 | Every item of today in "what stays" | Listed, including the approval rules and the deep links. | pass | — |
| C2 | Warnings stay visible | The overlap and loop refusals in the dialog and in the decision; the disabled reason for levels. | pass | — |
| C3 | Identity checkable | Not a statement. The cover rule is explained in the help (usable ÷ draw, the 100 t / 20 t/h example). | pass | Ruling 23 |
| C4 | Optional rows when non-zero | n/a. | pass | Not on this page |
| C5 | Export rules and disabled reasons | No export. "Approve a route with a buffer first." kept. | pass | — |
| D1 | Every KPI links to its rows | No KPI. | pass | Not on this page |
| D2 | Drill keeps scope | The deep link `#flow-route-<id>` keeps the row; Back from the decision returns to it. | pass | — |
| D3 | Figure without a target says why | n/a. | pass | Not on this page |
| D4 | Target total matches source basis | The site loss counts a stop once at the plant's last units, but has no screen. | pass | Out of scope (build-tasks) |
| D5 | Event ↔ accounting links survive | n/a. | pass | Not on this page |
| S1 | Incomplete stated | n/a. | pass | Not on this page |
| S2 | Provisional | A draft route is not used in calculations until approved; the badge says Draft. | pass | Help says so (ruling 23) |
| S3 | Empty names what is missing | "Without routes no stop propagates between units: each unit counts its own losses only." | pass | Kept |
| S4 | Unknown "—" with reason | "—" for missing usable inventory or draw. | fix | Ruling 15 |
| S5 | Mixed units | A level's unit must equal the route's (refused otherwise); the dialog starts at "t". | fix | Prefill from the route (ruling 22) |
| S6 | Declared mode | Routes have no effect on declared units; not said. | fix | Ruling 23 |
| S7 | Mixed-regime window | A plant with declared and computed units: routes act only on computed ones. | fix | Ruling 23 |
| S8 | Loading, one error, one Retry | Search error has no Retry. | fix | Ruling 8 |
| R1 | Checked as admin, reza, omid, sara, leila, farid | Captures for all six on the hierarchy; plant flow by code for the five refused, as admin on screen; the demo manager via page 42's capture. | pass | Build captures every role (build-tasks) |
| R2 | omid: no money, layout reads | Refused; no money on either page. | pass | — |
| R3 | Approve follows role sets and separation of duties | `PROFILE_APPROVERS`, author refused, SuperAdmin exception, both units in scope. Unchanged; decided on page 42 with Ask 48.2. | pass | Ruling 25 |
| R4 | Finance inputs not editable here | No finance input. | pass | — |

#### Owner decisions (one per "ask")

1. **Ask 48.1 (A U2, A S7; B M5): Show the route's yield, operating levels and notes?** — Recommended: **show all four, no new entry field**.
   - The approver already sees the yield on the approval detail, and the record's page should show the same facts.
   - The levels set the usable inventory when none is configured.
   - No calculation uses the yield yet, which the help says.
2. **Ask 48.2 (A C1; B U3, U4): Where is a draft route decided?** — Recommended: **on the approval detail (page 42), with "Review and decide ↗" on the draft row**.
   - One decision in one place, with what changes in view (owner rule: no duplicate actions).
   - The approval rules and the shared `VersionActions` of the other workflows stay as they are.
3. **Ask 48.3 (A R2; B U4): Admit period writers (leila, sara) to record buffer levels?** — Recommended: **yes, with the routes read-only**. The server already lets them record levels, and actions should follow the server's role sets (pla-sme invariant 19).

Asks 47.2 (manager approvers on the hierarchy) and 47.4 (sidebar entry target) are answered on page 47.

#### Doc-code gaps this page touches

| Gap | Effect here | Handling |
|---|---|---|
| DECISIONS 2026-10-15 "conversion yield (recorded on the map)" vs code: no calculation reads `yieldFactor` | Showing the yield could suggest it changes losses | The help says it is recorded and not used yet (Ask 48.1) |
| `period-accounting.ts`: declared units skip propagation | The page implies routes always matter | Help (ruling 23) |
| `GET /v2/reports/site-loss` has no screen | The site consolidation the routes drive cannot be seen | Out of scope (build-tasks) |
| Page 41 build-tasks: "A flow route's second unit name is not sent" in the inbox | The decision page names one unit; this page names both | Unchanged here; the "Review and decide" link lands on page 42 as built |

No point remains where no option could be recommended.
