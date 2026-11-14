### SME & functional check — Source status rules (`/connectivity/source-status`)

Question the page answers: For each source system that sends production records, which of its statuses mark the released (authorised final) record, since when, and who drafted and approved that rule?

Readers and decisions:
- sara (production_accountant, the source owner): approves a draft written by someone else, so that imported daily reports with a released status can become period actuals; drafts a new version when the source's workflow changes.
- admin (SuperAdmin): reads, drafts, approves (self-approval marked).
- mina (integration_admin): a drafter on the server, refused by the page (Ask 57.2).
- reza, leila, farid, neda, omid: refused. They meet the effect on the period page's actuals: a report that is not released is not used.

Basis:
- `GET /v2/source-status-mappings`: every version, newest first per source, `inForce` decided by the server;
- eligibility is decided at import with the version in force then, and kept on the record (`status_mapping_id`); a later version never re-evaluates stored records (DECISIONS 2026-10-15 R13);
- no window and no money; the plant zone named once, in the shell.

Checked against the code (`status-mappings/*`, `approvals/inline/source-status-decision.tsx`, the server controller and entity) and the before captures (`evidence/pages/57-source-status-rules/before/`, `pages-demo/…/before-demo/`).

The page crosses into loss accounting (released records feed period actuals), so Table B runs the pla-sme checks.

#### Table A — downtime-sme (§6)

| # | Check | What the screen does | Verdict | Change |
|---|---|---|---|---|
| U1 | Primary user named | sara approves, admin drafts; mina refused | ask | Ask 57.2: integration administrators open the page? (Recommended: no, as today) |
| U2 | Decision in one line; first figure answers it | "Which status releases each source's records?" The versions come first, but each source is its own card | fix | One card, sources as parts (ruling 3) |
| U3 | Writer reaches Code / Close in one click | No stops | pass | n/a: not a stop page |
| U4 | Reliability page shows failures, exposure, repair | Not a reliability page | pass | n/a |
| O1 | Band before figures; scope once | No scope to set | pass | No band (ruling 2) |
| O2 | Headline first, breakdown next, records one click away | Version in force marked; drafts listed | pass | One state badge per version (ruling 7) |
| O3 | Definitions behind `?`; tabs only for distinct questions | ⓘ beside the title | fix | One card help (ruling 5); no tabs (ruling 18) |
| M1 | Unit and basis on every figure | No figure; intervals stated | pass | — |
| M2 | Availability denominator | None | pass | n/a |
| M3 | MTBF / MTTR basis | None | pass | n/a |
| M4 | Schedule classes separate | None | pass | n/a |
| M5 | Calendar vs scheduled vs period window | Effective from / until, half-open | pass | Kept; "no end" for an open version (ruling 8) |
| M6 | Micro-stop inclusion | None | pass | n/a |
| M7 | One duration format; plant zone | Effective dates in the full form | fix | Short plant form (ruling 12) |
| M8 | Glossary words | "import" shown as a code word in the title | fix | "API and file imports (import)" (ruling 6) |
| M9 | Lost quantity basis | None | pass | n/a |
| M10 | Equivalent downtime apart | None | pass | n/a |
| C1 | Nothing removed | Every version, rule, author, approver, note and control is listed in "what stays" | pass | — |
| C2 | Uncoded stops present | n/a | pass | n/a |
| C3 | Not-classified time present | n/a | pass | n/a |
| C4 | Ongoing and carry-in | n/a | pass | n/a |
| C5 | Totals include the absent | The empty state says a source without an approved version releases nothing | pass | Kept |
| C6 | Each fact once | Two badges per version; "→ released" on every line | fix | Rulings 7, 8 |
| D1 | KPI opens its rows | No KPI | pass | n/a |
| D2 | Drill list says its filters | n/a | pass | n/a |
| D3 | Stop row opens the event | n/a | pass | n/a |
| D4 | "Not coded" opens uncoded | n/a | pass | n/a |
| D5 | No fake failure list | n/a | pass | n/a |
| D6 | Loss → accounting | Not a loss page | pass | n/a |
| S1 | Loading keeps context | `DataState` loading | pass | Kept |
| S2 | Empty says why | "Without an approved version a source releases nothing." | pass | Kept, inside the card (ruling 4) |
| S3 | Error keeps panels, retry | Error with Retry | pass | Kept |
| S4 | Ongoing | n/a | pass | n/a |
| S5 | Uncoded / unverified / verified | n/a | pass | n/a |
| S6 | Null "—" with reason | "(open-ended)", "Built-in default (from the start)" | pass | "no end" (ruling 8) |
| S7 | Partial data | n/a | pass | n/a |
| S8 | MQTT feed gaps | The PLA feed writes production loss events, not external reports (D9), so these rules do not gate it | pass | Help says what the rules gate (ruling 5) |
| S9 | Declared plant explained | Not a figure page | pass | n/a |
| S10 | Provisional / Approved once | Version states | pass | One badge (ruling 7) |
| R1 | Operator: no access, no money | omid refused | pass | Eyebrow (ruling 14) |
| R2 | Accountant: no dead buttons | sara writes and approves here (source owner) | pass | — |
| R3 | Verifier: own work refused with the reason in words | The author reads a sentence, no disabled button | fix | `ApproveButton` with its reason (ruling 9) |
| R4 | Reliability engineer | farid refused | pass | — |
| R5 | Separation of duties with a non-admin persona | Server 403 `SEPARATION_OF_DUTIES`; checked with sara as author vs. another accountant in the test fixture | pass | Kept; a draft cannot be closed (Ask 57.1) |

#### Table B — pla-sme (§6)

| # | Check | What the screen does | Verdict | Change |
|---|---|---|---|---|
| U1 | Each persona named with the decision | sara (approve as source owner), admin; others refused | pass | — |
| U2 | First screenful answers the question | The sources and their version in force | pass | — |
| U3 | Every element serves a reader | Every element serves the source owner or the drafter | pass | — |
| U4 | Work actions where the decision is made; server role sets | Approve on the draft; drafting in the dialog; `STATUS_MAPPING_AUTHORS`, `SOURCE_OWNERS` | ask | Ask 57.1: a draft can be retired (Recommended: yes, backend) |
| O1 | Question → answer → drill | Source → version in force → its rules | pass | — |
| O2 | Statement order | No statement | pass | Not on this page |
| O3 | Scope once before figures | No scope | pass | Not on this page |
| O4 | Hands on; back links keep context | The approvals inbox links in by anchor | pass | Highlight the named version (ruling 15) |
| M1 | Labels match GLOSSARY | "Released (authorised final record)" | pass | Kept |
| M2 | Unit of measure once | n/a | pass | Not on this page |
| M3 | Signs | n/a | pass | Not on this page |
| M4 | Basis on screen or in help | "Imports use the approved version in force when the record arrives …" in the ⓘ | pass | Moves into the help word for word, plus what the rules gate (ruling 5) |
| M5 | Percentages | n/a | pass | Not on this page |
| M6 | Same word, same field | n/a | pass | Not on this page |
| M7 | OEE kind | n/a | pass | Not on this page |
| M8 | Dates per plant settings | Full-form effective dates | fix | Ruling 12 |
| C1 | Everything kept | Yes | pass | — |
| C2 | Warnings stay visible | The empty state warns that nothing is released; refusals shown | pass | Kept on screen |
| C3 | Identity | n/a | pass | Not on this page |
| C4 | Optional rows | n/a | pass | Not on this page |
| C5 | Disabled reasons kept | The author's approval has no disabled reason | fix | Ruling 9 |
| D1 | KPI drills | n/a | pass | Not on this page |
| D2 | Drill keeps scope | n/a | pass | Not on this page |
| D3 | Figure without target says why | n/a | pass | Not on this page |
| D4 | Target total matches the basis | n/a | pass | Not on this page |
| D5 | Event ↔ accounting links | n/a | pass | Not on this page |
| S1 | Incomplete | n/a | pass | Not on this page |
| S2 | Provisional | A draft is never used; the state badge says "Waiting for the source owner" | pass | Ruling 7 |
| S3 | Empty names what is missing | Yes | pass | Kept |
| S4 | Unknown | "Built-in default (from the start)" for an epoch start | pass | Kept |
| S5 | Mixed units | n/a | pass | Not on this page |
| S6 | Declared mode | The PLA feed books production loss events, not reports; no regime difference on this page | pass | Help states what the rules gate |
| S7 | Mixed regimes | n/a | pass | Not on this page |
| S8 | Loading / one error, one Retry | Yes | pass | Kept |
| R1 | Checked as admin, reza, omid, sara, leila, farid | Captures: admin and sara read; the others are refused | pass | — |
| R2 | omid: no money | Refused | pass | — |
| R3 | Approve follows role sets and separation of duties | `SOURCE_OWNERS`, author refused, SuperAdmin marked | pass | Disabled reason (ruling 9); retire (Ask 57.1) |
| R4 | Finance inputs not editable here | n/a | pass | Not on this page |

#### Owner decisions (one per "ask")

1. **Ask 57.1 (pla U4, downtime R5): Add a way to close a draft?** — Recommended: **yes, "Retire…" with a required reason, for the author and source owners (backend endpoint and an additive migration)**. Maker-checker practice records a declined or withdrawn draft with its reason; the `retired` state exists; the approvals help already promises it; without it, a wrong draft sits in every source owner's inbox.
2. **Ask 57.2 (downtime U1): Integration administrators open the page to draft?** — Recommended: **no, as today**. The owner set the section's reach on 18 Oct 2026, and the source owner already drafts here.

#### Doc-code gaps this page touches

| Gap | Effect here | Handling |
|---|---|---|
| Approvals help (`approvals/model/detail-help.ts`): "The author of a draft cannot approve it, but may retire it." No retire endpoint exists | A promise no control keeps | Ask 57.1; ruling 16 |
| DECISIONS 2026-10-15 R13: "existing plants got `import` v1 … the source owner should replace it" | HDPE-TRAIN has no version at all (before capture); the demo plant was not captured as a source owner | Help names the seeded version (ruling 5); data, not layout |
| DECISIONS 2026-10-15 R13 "Open: no UI for mappings yet" | Superseded by the page built on 15 Oct (Area 3 leftovers) | None |
| Entity states `draft`, `approved`, `retired`; the UI labels `retired` but nothing sets it | A dead label | Ask 57.1 (a) uses it |

No point remains where no option could be recommended.
