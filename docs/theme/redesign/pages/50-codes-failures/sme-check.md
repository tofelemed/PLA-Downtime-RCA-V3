### SME & functional check — Codes & failures (`/master-data/codes-rules`, code and rule pages, `/master-data/failure-dictionary`, its import)

Question the page answers: which codes a stop can be given, what each code and rule makes of a new stop (schedule class, OEE component, impact, an investigation recommendation), who changed that and when, and which failure terms maintenance may use.

Readers and decisions:
- reza (manager_approver) → keeps the reason tree and its defaults right; activates, restores and retires rules; a second pair of eyes on rule drafts.
- bahram (master_data_admin) → maintains codes, default mappings and the failure dictionary; drafts and simulates rules.
- farid (reliability_engineer) → reads the failure dictionary he validates stops against; reads codes and rules.
- omid (operator) → reads the codes he picks on shift.
- sara (production_accountant), leila (production_engineer), neda (quality_approver) → read which reason means what, and which defaults and rules shape the figures they reconcile.
- admin → all of it.

Basis:
- `GET /v2/<library>` (keyset, 20 top-level codes, sub-codes per node), the code reads (versions, references, mapping preview over 30 days), `GET /v2/code-mapping-rules`;
- `GET /v2/rules` (20 per page), `/rules/schema`, `/rules/validate`, `/rules/:id/simulate` (recorded run), versions;
- `GET /v2/failure-dictionary` (20 per page, server filters), its import (dry run, all or nothing);
- money: cost per hour and valuation rates withheld from operators;
- plant time zone named once in the shell.

Checked against the code (files in `what-goes-what-stays.md`) and the before captures (`evidence/pages/50-codes-failures/before/`: admin at 1440 / 1000 / 390, day and night; reza, sara, leila, farid, neda, omid; `failure-dictionary/before/`; `pages-demo/50-codes-failures/before-demo/` as the demo manager approver).

#### Table A — downtime-sme (§6)

| # | Check | What the screen does | Verdict | Change |
|---|---|---|---|---|
| U1 | Primary user and persona named | See "Readers and decisions". The page is set-up work (bahram, reza), read by the people who code and reconcile stops. | pass | — |
| U2 | Decision in one line; first figure answers it | "What will a stop coded with this reason become, and is the vocabulary complete?" The code tree is the first block; the code's effect (defaults, precedence) is spread across Details, Default mappings and a collapsed card. | fix | Details names the precedence line; the Effect card opens (rulings 18, 21). |
| U3 | Writer reaches Code / Close in one click | No stops listed here. | pass | n/a: no stop coding on this page. |
| U4 | Reliability page shows failures, exposure, repair evidence | The failure dictionary is the vocabulary behind failure detail and MTBF's failure modes, not a reliability figure. | pass | n/a: no reliability figure. |
| O1 | Band before figures; scope once | Labelled filter rows above each card. | fix | Bands, unlabelled fields named by options, phone summary (rulings 4–6). |
| O2 | Headline first, breakdown next, records one click away | Tree, then a code's page; rule list, then a rule's page; each row opens its record. | pass | Object bands on the code and rule pages (rulings 16, 25). |
| O3 | Definitions behind `?`; tabs only for distinct questions; foot strip | Six ⓘ; shadcn tabs on the code and rule pages; no foot strip. | fix | One help per card; view rows; foot strips (rulings 9, 15, 17, 26). |
| M1 | Unit and basis on every figure | Mapping preview counts are events in the user's units over the last 30 days; simulation counts name their window. Cost per hour names "plant currency". | pass | The Effect count's basis stays in its sentence and its help (ruling 21). |
| M2 | Availability names its denominator | No availability. | pass | n/a. |
| M3 | MTBF / MTTR / restoration basis | No repair measure. The failure dictionary feeds failure detail; failure counts are defined on page 17. | pass | n/a. |
| M4 | Schedule classes separate | A reason's default schedule class is one of Planned, Unplanned, External, Not classified; never summed. | pass | — |
| M5 | Calendar vs scheduled vs period window | The preview's "last 30 days" and the simulation's window are calendar windows over stored events. | pass | The help says the event list shows events overlapping the window (ruling 21). |
| M6 | Micro-stop threshold | Not here (page 51). A Coding default rule can set short stops to Performance (showcase seeder): that is the rule's own condition, not the micro-stop threshold. | pass | The rule help keeps the two apart (ruling 9). |
| M7 | One duration format; plant zone | No durations on screen (rule conditions take seconds as typed); dates in the entry form "2026-10-17", "2026-10-12 06:30 – ongoing". | fix | Short plant form (rulings 13, 22). |
| M8 | Glossary words | "Unknown", "Idle (not counted)", "Not an OEE loss" on the code screens vs "Not classified", "Idle", "No OEE impact" on events (G8); two names per rule kind. | fix | One word per class and per kind (rulings 12, 19). |
| M9 | Lost quantity basis | No quantity here. The impact code's cost per hour is a valuation fallback (pla-sme rows below). | pass | n/a. |
| M10 | Equivalent downtime apart | Not here. | pass | n/a. |
| C1 | Nothing removed | Every library, column, field, filter, view, dialog and write is in "what stays"; the six ⓘ sentences move into helps. | pass | — |
| C2 | Uncoded stops present | Not a stop list. Retiring a code keeps its coded stops, and the confirmation says so. | pass | n/a. |
| C3 | Not-classified time present | "Not classified" stays a choosable default; nothing hides it. | pass | Wording (ruling 19). |
| C4 | Ongoing and carry-in present | Not a stop list. | pass | n/a. |
| C5 | Totals include the absent | The preview's "Today's classification" lists "Not set" counts; the simulation lists "Not set". | pass | — |
| C6 | Each fact once | Breadcrumb repeats the title; "Draft waiting" column beside State; Status column constant while retired codes are hidden; "No rules yet / No rules yet." | fix | Rulings 1, 10, 11, 14. |
| D1 | KPI opens its rows | The Effect card's event count opens nothing; simulation sample events open nothing. | fix | "Open these events ↗" (`eventsByReasonLink`); sample "Event start" opens the event (rulings 21, 29). |
| D2 | Drill list says which filters it carries | The new Effect link carries the reason, your units and the last 30 days. | pass | Its help names them and the overlap rule (ruling 21). |
| D3 | Stop row opens the event; Back keeps filters | Simulation samples (ruling 29). | pass | — |
| D4 | "Not coded" opens uncoded with Code | Not here. | pass | n/a. |
| D5 | No fake failure list | The dictionary is a vocabulary, not a failure list. Failure code groups (class → problem → cause → remedy) are a second failure vocabulary that no stop screen reads (code search). | pass | The library help says the stop's failure detail uses the failure dictionary (ruling 9); no removal (ruling 36). |
| D6 | Loss → accounting; Start investigation | No loss here. RCA trigger hint rules recommend investigations (rca-sme rows below). | pass | n/a. |
| S1 | Loading keeps context | Tree, tables and the code and rule pages show skeletons under their headers. | pass | Bands stay while loading (rulings 16, 25). |
| S2 | Empty says why, filter reset | Codes empty text tells readers to create codes; rules empty title and text are the same. | fix | By reader and filter (ruling 14). |
| S3 | Error keeps panels, retry | `DataState` with Retry per list, per code read, per preview. | pass | A failed request never shows the empty text (ruling 14). |
| S4 | Ongoing | Not here. | pass | n/a. |
| S5 | Uncoded / unverified / verified distinguishable | Not here. | pass | n/a. |
| S6 | Null with reason | "—" for no category, no default, no reason, no class. | fix | "Not set", "Not stated", "Not applicable", "Not activated" (rulings 10, 11, 13, 18). |
| S7 | Partial data | The simulation says when only the latest events were evaluated and when evaluations were too complex. | pass | Kept as sent. |
| S8 | Feed gaps visible | Reason codes are what the MQTT feed's `reason_code` must match; an unknown code makes the stop uncoded and opens a quarantine item (owned by Connectivity, page 56). | pass | Not on this page; the help says a retired code is no longer offered (ruling 9). |
| S9 | Declared plant explained | Codes and rules do not depend on the accounting mode; declared production loss events are coded with the same reasons. | pass | n/a. |
| S10 | Provisional / Approved once | Rule state shown once per rule (band) and per row; "Draft (not in force)" names what the builder shows. | fix | Builder card title (ruling 27). |
| R1 | Operator: Code / Close, no money | omid reads codes and rules; cost per hour and valuation withheld. | pass | — |
| R2 | Accountant read-only, no dead buttons | sara (and every reader) gets "Move under" + "Move" on a code page; the server refuses it. The builder shows disabled pickers. | fix | Move for writers only; readers read the definition as lines (rulings 18, 27). |
| R3 | Verifier | Rule activation is the four-eyes act here: the draft's author gets Activate disabled with the separation-of-duties reason. Who drafted and who activated is never shown. | ask | Ask 50.2 → show who drafted and who activated. |
| R4 | Reliability engineer | farid reads the dictionary but the screen withholds the writes the server allows; reza, a writer by both rules, is refused the page. | ask | Ask 50.1 → master-data writers only, on both sides. |
| R5 | Separation of duties with a non-admin persona | Proven by the existing test with a manager approver as draft author (`codes-admin-flows.test.tsx`); admin bypasses. Restore and retire need no second person; code defaults none at all. | ask | Asks 50.5 (keep, record who and why) and 50.6 (not now). |

#### Table B — pla-sme (rows that apply: code fields that drive accounting)

| # | Check | What the screen does | Verdict | Change |
|---|---|---|---|---|
| U3 | Every element serves a named reader | Loss categories' "Order in reports" serves sara; impact codes' cost per hour serves valuation. | pass | — |
| M2 | Every amount names its currency | "Cost per hour (plant currency)"; the valuation badge's "120/h" has no currency. | fix | "120.00 per hour" with "(plant currency)" kept on the field (ruling 20). |
| M4 | Each figure's basis on screen or in help | The cost per hour is used only where no approved valuation rate exists (field hint). | pass | Kept, and in the library help (ruling 9). |
| C2 | Warnings stay visible | "Not valued" is a grey badge in the header. | fix | Warning badge in the Valuation part (ruling 20). |
| D3 | A figure without a target says why | The valuation rate count links nowhere; Valuation (page 55) owns the rates. | pass | Not linked; flagged for page 55 (ruling 36). |
| R2 | omid: no money, layout reads | Cost column, field and badge withheld; the Valuation part is left out for him. | pass | — |
| R4 | Finance inputs not editable from analysis pages | The cost per hour is master data on the code, not a valuation rate. | pass | — |

#### Table C — rca-sme (rows that apply: RCA trigger hint rules, the cause library pointer)

| # | Check | What the screen does | Verdict | Change |
|---|---|---|---|---|
| M1 | Glossary words | "RCA recommendation" in the list vs "RCA trigger hint" in the builder; page 32 names these rules "RCA trigger hint". | fix | One name (ruling 12). |
| M8 | No violet unless AI | No AI, no violet; rules are deterministic server rules. | pass | — |
| C2 | Warnings stay visible | A hint rule recommends only (invariant 4); the help says so. | pass | Help (ruling 9). |
| R4 | Approve only for an independent approver | Activation follows `RULE_APPROVERS` with separation of duties; restore and retire are one approver's act. | ask | Ask 50.5. |

#### Owner decisions (one per "ask")

1. **Ask 50.1 (R4): who writes the failure dictionary?** Recommended: **master-data writers only, on both sides.** The page and its import admit manager approvers; the server drops reliability engineers (backend). Why: DECISIONS 2026-10-19 records "writing stays with master-data roles", and today a writer (reza) is refused the page while a reader (farid) can write through the API.
2. **Ask 50.2 (R3): show who made each version?** Recommended: **yes:** "By" on code and mapping histories, "Drafted by · Activated by" on rule versions, the draft's author on the rule band. Why: rca-sme invariant 13 (independence visible); page 34 Ask 34.2 (D21).
3. **Ask 50.3: ask for the reason the server already stores on activation and restore?** Recommended: **an optional "Why"**, because the approver's decision on what applies to every new stop should carry its reason; page 38 Ask 3 (D21).
4. **Ask 50.4: say that Status label and Validation flag rules are applied by nothing yet?** Recommended: **a neutral "Not applied yet" badge and a help line**, because an activated rule that does nothing misleads its approver; nothing is removed.
5. **Ask 50.5 (R5): restore and retire on one approver's word?** Recommended: **keep, with who and why recorded** (Asks 50.2, 50.3), because a restored definition was approved by two people and retiring is the safe direction.
6. **Ask 50.6 (R5): a second person for code defaults and default mappings?** Recommended: **not now; recorded as a product item**, because this pass moves and regroups, stored stops keep their classification, every version is kept and Ask 50.2 names the writer.

#### Doc-code gaps this page touches

| Gap | Effect here | Handling |
|---|---|---|
| G8 (two labels for the unknown class) | The code screens add a third and fourth word: "Unknown", "Not an OEE loss" | One word per class from `event-labels.ts` (ruling 19) |
| DECISIONS 2026-10-19 (dictionary writing stays with master-data roles) vs `DICTIONARY_WRITERS` (adds reliability engineers) | Screen and server disagree on who writes | Ask 50.1 |
| `rule-catalog.ts` `appliedBy` (Status label, Validation flag: no consumer) vs the screen offering them as working rules | An approver cannot tell a rule does nothing | Ask 50.4 |
| `server-role-sets.ts` has no `DICTIONARY_WRITERS` mirror, so its drift test cannot catch the gap | The UI's dictionary write rule rides on `canWriteCodes` | The mirror is added with Ask 50.1's build (build-tasks) |
| downtime-sme D11 (failure dictionary separate from reason codes) vs a second failure vocabulary (Failure code groups) read by no stop screen | Two failure code sets in one area | The help says which one stops use (ruling 9); removal is a product decision (flagged) |

No point remains where no option could be recommended.
