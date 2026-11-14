### SME & functional check — Source priority (`/connectivity/source-authority`)

Question the page answers: For this unit, which measured source counts as its output, in what order the others stand in and under which conditions, since when, and which change is waiting for production accounting?

Readers and decisions:
- sara (production_accountant, the approver): approves or rejects a draft she did not write, knowing which source will feed the unit's actuals and when a substitute may stand in; drafts a version when a meter changes.
- admin (SuperAdmin): reads, drafts, decides (self-decision marked).
- mina (integration_admin): drafts on the server, refused by the page (Ask 58.2).
- reza (approves the periods whose actuals follow this priority), leila, farid, neda, omid: refused. They see the effect on the period page's actuals provenance and substitution flags.

Basis:
- `GET /source-authority?unitId=` (the version in force for the unit, its own or the plant-wide one);
- `GET /source-authority/versions?unitId=&includeTenantWide=true&limit=100`;
- maker-checker: drafts by `SOURCE_AUTHORITY_WRITERS`, decided by `SOURCE_AUTHORITY_APPROVERS`, never the author, SuperAdmin excepted;
- in force from approval, or from an approved commissioning backdate; calculated periods keep their version until recalculated;
- on a declared unit the declared actual comes first and this priority gives the measured output only when it is missing;
- no money; the plant zone named once, in the shell.

Checked against the code (`source-authority/*`, `policy-backdate/*`, the server's `source-authority-roles.ts` and view) and the before captures (`evidence/pages/58-source-priority/before/`, `pages-demo/…/before-demo/`).

The page decides an accounting input (actuals), so Table B runs the pla-sme checks. Table A covers the downtime-sme rows: source and feed, and how they affect events.

#### Table A — downtime-sme (§6)

| # | Check | What the screen does | Verdict | Change |
|---|---|---|---|---|
| U1 | Primary user named | sara decides, admin drafts; mina refused | ask | Ask 58.2: integration administrators open the page to draft? (Recommended: no, as today) |
| U2 | Decision in one line; first figure answers it | "Which source counts for this unit?" Answered twice (two cards), with two "In force" badges | fix | One card, first line "Applies to …"; overridden plant version said (rulings 4, 8) |
| U3 | Writer reaches Code / Close | No stops | pass | n/a |
| U4 | Reliability page shows failures, exposure, repair | Not a reliability page | pass | n/a |
| O1 | Band before figures; scope once | Labelled unit select above the cards | fix | Unit search field in the band (ruling 2) |
| O2 | Headline first, breakdown next | In force first, then versions | pass | Kept as the card's first line (ruling 4) |
| O3 | Definitions behind `?`; tabs only for distinct questions | ⓘ beside the title | fix | One card help (ruling 6); no tabs (ruling 19) |
| M1 | Unit and basis on every figure | No figure; a cross-boundary lag in seconds (editor) | pass | Lag through `DurationText` in the block (ruling 9) |
| M2 | Availability denominator | None | pass | n/a |
| M3 | MTBF / MTTR basis | None | pass | n/a |
| M4 | Schedule classes | None | pass | n/a |
| M5 | Calendar vs scheduled vs period window | Effective from / until; the backdate stated | pass | Kept |
| M6 | Micro-stop | None | pass | n/a |
| M7 | One duration format; plant zone | Full-form dates | fix | Ruling 11 |
| M8 | Glossary words | Class words as enum text ("calibrated primary") | fix | Editor labels (ruling 10) |
| M9 | Lost quantity basis | Not a loss figure. On a declared unit stops add no loss line, and this priority matters only for a missing declared actual — not said | fix | Declared note (ruling 3) |
| M10 | Equivalent downtime | None | pass | n/a |
| C1 | Nothing removed | Every version, fact and control listed in "what stays" | pass | — |
| C2 | Uncoded stops | n/a | pass | n/a |
| C3 | Not-classified time | n/a | pass | n/a |
| C4 | Ongoing and carry-in | n/a | pass | n/a |
| C5 | Totals include the absent | "No version yet / The plant default applies." | pass | Kept |
| C6 | Each fact once | The version in force twice; scope said as badge and in words | fix | Ruling 4 |
| D1 | KPI opens its rows | No KPI | pass | n/a |
| D2 | Drill list says its filters | n/a | pass | n/a |
| D3 | Stop row opens the event | n/a | pass | n/a |
| D4 | "Not coded" | n/a | pass | n/a |
| D5 | No fake failure list | n/a | pass | n/a |
| D6 | Loss → accounting | Not a loss page; periods keep their version until recalculated (help) | pass | Kept in the help |
| S1 | Loading keeps context | The unit select stays while the cards load | pass | The band stays (ruling 2) |
| S2 | Empty says why | "The plant default applies." | pass | Kept |
| S3 | Error keeps panels, retry | Error with Retry per card | pass | Kept: the in-force line and the list keep their own errors |
| S4 | Ongoing | n/a | pass | n/a |
| S5 | Uncoded / unverified / verified | n/a | pass | n/a |
| S6 | Null with reason | "Built-in default (from the start)" | pass | Kept |
| S7 | Partial data | Substitution is flagged on the period page, not here | pass | Help says where (ruling 6) |
| S8 | MQTT feed gaps | An MQTT signal is rank 1 on HDPE-TRAIN; missing or stale samples step down only under the stated conditions, which are hidden | ask | Ask 58.1: show the conditions and boundary (Recommended: yes) |
| S9 | Declared plant explained | Not said | fix | Ruling 3 |
| S10 | Provisional / Approved once | Version states | pass | One badge (ruling 7) |
| R1 | Operator | omid refused | pass | Eyebrow (ruling 15) |
| R2 | Accountant: no dead buttons | sara is the approver here; Approve disabled with its reason on her own draft | pass | Kept |
| R3 | Verifier: own work refused with its reason | `approvalAccess` "own": Approve disabled with the reason in a tooltip only; Reject… disabled with no reason | fix | The shared reason visible beside both (ruling 18) |
| R4 | Reliability engineer | farid refused | pass | — |
| R5 | Separation of duties with a non-admin persona | HDPE-TRAIN's version 1: drafted by Mina, approved by Sara; the server refuses the author | pass | Decision time shown (Ask 58.1) |

#### Table B — pla-sme (§6)

| # | Check | What the screen does | Verdict | Change |
|---|---|---|---|---|
| U1 | Each persona named with the decision | sara, admin; reza refused although he approves the periods that use it | pass | — |
| U2 | First screenful answers the question | In force first | pass | "Applies to …" line (ruling 4) |
| U3 | Every element serves a reader | Yes | pass | — |
| U4 | Work actions where the decision is made; role sets | Approve / Reject… on the block; New version; `SOURCE_AUTHORITY_*` | pass | Kept; "New version" in the card head (ruling 5) |
| O1 | Question → answer → drill | Unit → version that applies → its sources | pass | — |
| O2 | Statement order | No statement | pass | Not on this page |
| O3 | Scope once before figures | Unit select | pass | Band (ruling 2) |
| O4 | Hands on; back links keep context | Inbox deep link with `?unitId=` and the anchor | pass | Highlight (ruling 13) |
| M1 | Labels match GLOSSARY | "Source priority" (menu), "measurement source" | pass | Class labels (ruling 10) |
| M2 | Unit once | n/a | pass | Not on this page |
| M3 | Signs | n/a | pass | Not on this page |
| M4 | Each figure's basis on screen or in help | The boundary and step-down conditions decide which value is used but are hidden; the declared case is not said | ask | Ask 58.1 (Recommended: show them); ruling 3 |
| M5 | Percentages | n/a | pass | Not on this page |
| M6 | Same word, same field | "In force" on two versions for one unit | fix | Ruling 8 |
| M7 | OEE kind | n/a | pass | Not on this page |
| M8 | Dates per plant settings | Full form | fix | Ruling 11 |
| C1 | Everything kept | Yes | pass | — |
| C2 | Warnings stay visible | The STALE_DRAFT refusal, the backdate overlap list, the decision refusal | pass | Kept on screen |
| C3 | Identity | n/a | pass | Not on this page |
| C4 | Optional rows | Cross-boundary adjustment shown only when present (Ask 58.1) | pass | — |
| C5 | Disabled reasons kept | Approve "own" reason kept; editor move / remove without reasons | fix | Ruling 12 |
| D1 | KPI drills | n/a | pass | Not on this page |
| D2 | Drill keeps scope | `?unitId=` | pass | Kept |
| D3 | Figure without target says why | n/a | pass | Not on this page |
| D4 | Target total vs basis | n/a | pass | Not on this page |
| D5 | Event ↔ accounting links | n/a | pass | Not on this page |
| S1 | Incomplete | n/a | pass | Not on this page |
| S2 | Provisional | A waiting draft is never used; one badge says so | pass | Ruling 7 |
| S3 | Empty names what is missing | "The plant default applies." | pass | Kept |
| S4 | Unknown | n/a | pass | Not on this page |
| S5 | Mixed units | n/a | pass | Not on this page |
| S6 | Declared mode: cross-check and declared figures named | Declared unit not mentioned | fix | Ruling 3 |
| S7 | Mixed regimes | Periods keep their version until recalculated: in the ⓘ | pass | Kept in the help |
| S8 | One error, one Retry per failed request | Two cards, two errors | pass | One card, two requests, each with its own error line and Retry (ruling 4) |
| R1 | Checked as admin, reza, omid, sara, leila, farid | Captures | pass | — |
| R2 | omid: no money | Refused; no money here | pass | — |
| R3 | Approve follows role sets and separation of duties | `approvalAccess`, server 403 for the author, SuperAdmin marked | pass | Kept; decision time shown (Ask 58.1) |
| R4 | Finance inputs not editable here | n/a | pass | Not on this page |

#### Owner decisions (one per "ask")

1. **Ask 58.1 (pla M4, downtime S8): Show each version's boundary, step-down conditions, cross-boundary adjustments, decision time and the version it was drafted from?** — Recommended: **yes**. The approver decides on exactly these facts: one source per boundary, and every substitution conditional and flagged (SME E7, pla-sme standards). The separation-of-duties record needs the decision time. The server already sends them.
2. **Ask 58.2 (downtime U1): Integration administrators open the page to draft?** — Recommended: **no, as today**. The owner set the section's reach on 18 Oct 2026 and kept their API rights for automation; production accounting already drafts and approves here.

#### Data note for the owner (not a layout question)

HDPE-TRAIN's plant-wide version is the built-in default "Primary PI output events, fallback PI counter", while the plant's only active connections are MQTT and its PI sample connection is deactivated (`docs/DOWNTIME_MQTT_E2E_REPORT.md` §1). A unit without its own version would find no usable output source. Extruder1 has its own MQTT version, so nothing is affected today. A new unit needs its own version or a new plant-wide version, drafted and approved on this page. This is recorded in `build-tasks.md` as out of scope.

#### Doc-code gaps this page touches

| Gap | Effect here | Handling |
|---|---|---|
| DECISIONS 2026-10-15 (measurement-source hierarchy) says the hierarchy API is "single-step … (no maker-checker), effective now"; DECISIONS 2026-10-15 (source authority maker-checker) and the code store a draft that production accounting approves | The page follows the code (drafts, approve / reject) | None; the help states the maker-checker |
| Sidebar description "… and the versions waiting for approval" is SuperAdmin-only; approvers reach the page from the inbox | — | Gates unchanged (Ask 58.2 (a)) |

No point remains where no option could be recommended.
