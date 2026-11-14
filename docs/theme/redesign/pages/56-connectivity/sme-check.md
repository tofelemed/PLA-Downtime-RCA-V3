### SME & functional check — Connectivity (`/connectivity` and its sub-pages)

Question the page answers: Which plant sources feed Traverse Forge, are they receiving, what did they deliver that could not be placed or decoded, and where does each source record land?

Readers and decisions:
- admin (SuperAdmin), the only reader today:
  - whether each connection and its MQTT feed is live;
  - binding an unmapped source (`Pelletizer1`) to a unit and replaying it;
  - closing a message that can never be recovered;
  - changing a feed's topic or field mapping when the data engineering team changes the message;
  - defining signals.
- reza (manager_approver) and mina (integration_admin): writers on the server, refused by the page (Ask 56.1).
- omid, sara, leila, farid, neda: refused. They meet the consequences elsewhere: an uncoded MQTT stop in the Event Hub; a stop that never arrived as unknown time; a production loss event from the PLA feed.

Basis:
- connections, jobs, quarantine items, source mappings and signals from `v2/connections`, `v2/ingestion-jobs`, `v2/ingestion-exceptions`, `v2/source-mappings`, `v2/signals`, in keyset pages of 20;
- subscription health from the subscribe job's heartbeat; counters since the last restart of the data intake;
- no money and no period figure; the plant zone named once, in the shell.

Checked against the code (files in `what-goes-what-stays.md`), the before captures (`evidence/pages/56-connectivity/before/`, `pages-demo/56-connectivity/before-demo/`) and `docs/DOWNTIME_MQTT_E2E_REPORT.md`.

Project rule: the MQTT feed belongs to the data engineering team; Traverse Forge only subscribes. This check confirms that the proposal names them wherever a message has to be published again (ruling 14).

#### Table A — downtime-sme (§6)

| # | Check | What the screen does | Verdict | Change |
|---|---|---|---|---|
| U1 | Primary user named | admin runs the console; mina and reza write on the server but are refused | ask | Ask 56.1: who opens Connectivity (Recommended: SuperAdmin only, words corrected) |
| U2 | Decision in one line; first figure answers it | "Is every feed delivering, and is anything stuck?" The list does not show feed health | ask | Ask 56.2: a Feed column (Recommended: yes, from a new list field) |
| U3 | Writer reaches Code / Close in one click | No stops listed. An unknown-code item's suggestion sends the reader to code the stop in the Event Hub | pass | n/a: no stop coding here; suggestion kept |
| U4 | Reliability page shows failures, exposure, repair | Not a reliability page | pass | n/a |
| O1 | Band before figures; scope once | Filters inside the cards with labels; the connection page's facts sit in the header | fix | Tab bands (ruling 3); object band (ruling 5) |
| O2 | Headline first, breakdown next, records one click away | Tabs open on Connections; each row opens its record | pass | Tab order kept (ruling 2) |
| O3 | Definitions behind `?`; tabs for distinct questions; foot strip | Ten ⓘ; pill tabs; a links-only tab; no foot strip | fix | One help per card (ruling 9); tab row and order, foot strip (rulings 2, 7) |
| M1 | Unit and basis on every figure | Counters are "since the worker started" only in labels and ⓘ; ages "(3 min ago)" | fix | The card help states the basis, in words without "worker" (rulings 9, 13) |
| M2 | Availability names its denominator | No availability | pass | n/a |
| M3 | MTBF / MTTR basis | None | pass | n/a |
| M4 | Schedule classes separate | None | pass | n/a |
| M5 | Calendar vs scheduled vs period window | Signal preview and coverage periods are plain windows, labelled "Period" / "Coverage period" | pass | Kept |
| M6 | Micro-stop inclusion | Not on this page | pass | n/a |
| M7 | One duration format; plant zone | Ages through `DurationText`; dates "2026-10-28 16:30" | fix | Short plant form (ruling 11) |
| M8 | Glossary words | "Stop" never misused; "Production loss events" correct; "payload", "server", "worker" on screen | fix | Ruling 13 |
| M9 | Lost quantity basis | No quantity. The PLA feed's "OT shortfall" is labelled as OT's figure | pass | Kept |
| M10 | Equivalent downtime apart | Not on this page | pass | n/a |
| C1 | Nothing removed | Every tab, column, command and disclosure is listed in "what stays"; the links tab moves to the band end | pass | Ruling 7 |
| C2 | Uncoded stops present | An unknown reason creates the stop uncoded plus an "Unknown reason / impact code" item; the item and its suggestion stay | pass | Kept |
| C3 | Not-classified time present | Not on this page | pass | n/a |
| C4 | Ongoing and carry-in present | Not a stop list. "Ongoing" stops come from feed messages without an end, which is shown elsewhere | pass | n/a |
| C5 | Totals include the absent | The quarantine state defaults to Open; counters show zero only as counted values from the intake | pass | Kept; help says what each counter counts (ruling 9) |
| C6 | Each fact once | Tab, card and caption named alike; the problem said twice on the item; Settings version twice | fix | Rulings 2, 17, 5 |
| D1 | KPI opens its rows | Counters open nothing | fix | The two open counts drill to the Quarantine tab; the others say why not (ruling 16) |
| D2 | Drill list says its filters and why it can differ | The Quarantine tab of a connection shows a disabled Connection select | fix | The band names the open state and the problems; the pinned connection is in the object band (ruling 23) |
| D3 | Stop row opens the event | An unknown-code item names its stop in its facts; the console has no stop rows | pass | Kept |
| D4 | "Not coded" opens uncoded with Code | Not on this page | pass | n/a |
| D5 | No fake failure list | None | pass | n/a |
| D6 | Loss → accounting | PLA feed → "Production loss events" tab of links | fix | "Production loss events ↗" at the band end (ruling 7) |
| S1 | Loading keeps context | Header falls back to "Connection" while loading | fix | The band renders with the selector while the connection loads (ruling 5) |
| S2 | Empty says why, filter reset | Empty texts name the next step; the quarantine says "for these filters" | pass | Kept; the band above holds the filters (no reset button added) |
| S3 | Error keeps panels, retry | `DataState` error with Retry per list | pass | Kept |
| S4 | Ongoing | n/a | pass | n/a |
| S5 | Uncoded / unverified / verified | n/a | pass | n/a |
| S6 | Null "—" with reason | "—" for an absent client id; "never", "none yet" for unseen facts | pass | Kept; "None" credential reads "Not stored" (ruling 22) |
| S7 | Partial data | "Stored state coverage" says where coverage starts and the unknown duration | pass | Kept |
| S8 | MQTT feed gaps visible | Disconnected, parked, persist-failed and source-unavailable states are visible only per connection; quarantine visible | ask | Ask 56.2 (Feed column); republish wording names the data engineering team (ruling 14) |
| S9 | Declared plant explained | PLA feed note explains that each message becomes a production loss event | pass | Note moves into the Message profile help (ruling 7) |
| S10 | Provisional / Approved once | n/a | pass | n/a |
| R1 | Operator: Code / Close, no money | omid refused | pass | Eyebrow on the refusal (ruling 15) |
| R2 | Accountant read-only, no dead buttons | sara refused; the read-only paths are dead today | pass | Words corrected (ruling 15) |
| R3 | Verifier | n/a | pass | n/a |
| R4 | Reliability engineer | farid refused; quarantine fixes are admin work | pass | — |
| R5 | Separation of duties with a non-admin persona | No four-eyes write here; every command is audited with a reason | pass | n/a |

#### Table B — pla-sme (§6), for the PLA feed and the setup links

| # | Check | What the screen does | Verdict | Change |
|---|---|---|---|---|
| U1 | Each persona named with the decision | Only admin; accountants meet the PLA feed's events on the period pages | pass | — |
| U2 | First screenful answers the question | Connections first | pass | With Ask 56.2, feed health in the first table |
| U3 | Every element serves a reader | Setup readiness links serve the person commissioning a unit | pass | Kept |
| U4 | Work actions where the decision is made | Profile save, bind, replay sit with their records | pass | Kept |
| O1 | Question → answer → drill | List → record → fix | pass | — |
| O2 | Statement order | No statement | pass | Not on this page |
| O3 | Scope stated once before figures | Filters inside cards | fix | Bands (ruling 3) |
| O4 | Hands on in work order; back links keep context | Back targets keep the list's filters (`useBackTarget`) | pass | Exits at the band end keep them (rulings 5, 17) |
| M1 | Labels match GLOSSARY | "OT actual", "OT planned", "OT shortfall" label OT's figures, never the statement's | pass | Kept |
| M2 | Unit once per column | Signal unit of measure in its column; sample values carry the unit | pass | Kept |
| M3 | Signs as the server sends them | No signed figure | pass | Not on this page |
| M4 | Basis on screen or in help | The feed help says the PLA message becomes a production loss event booked to the feed's unit and product | pass | Kept in the Message profile help |
| M5 | Percentages name their whole | None | pass | Not on this page |
| M6 | Same word, same field | No statement words | pass | Not on this page |
| M7 | OEE kind labelled | None | pass | Not on this page |
| M8 | Dates in plant settings, zone once | Entry-form dates | fix | Ruling 11 |
| C1 | Everything of today kept | Listed in "what stays" | pass | — |
| C2 | Warnings stay visible | "Persist failed", "restart pending", refusals, sample-validation warnings ("a PLA message without declared figures will be quarantined") | pass | Kept on screen, not moved into help |
| C3 | Identity checkable | No statement | pass | Not on this page |
| C4 | Optional rows when non-zero | n/a | pass | Not on this page |
| C5 | Export rules, disabled reasons | Disabled controls without reasons | fix | Ruling 18 |
| D1 | Every KPI links to its rows | Counters | fix | Ruling 16 |
| D2 | Drill keeps scope | Event Hub link carries `kinds=production_loss&units=` | pass | Kept at the band end |
| D3 | Figure without target says why | Counters since restart | fix | Help says why (ruling 16) |
| D4 | Target total matches the source | n/a | pass | Not on this page |
| D5 | Event ↔ accounting links | Production loss events link kept | pass | Ruling 7 |
| S1 | Incomplete | n/a | pass | Not on this page |
| S2 | Provisional | n/a | pass | Not on this page |
| S3 | Empty names what is missing | "No feeds yet. Add the PLA feed and the downtime feed OT publishes." | pass | Kept |
| S4 | Unknown | "never", "none since …", "unknown" for session | pass | Words without "worker" (ruling 13) |
| S5 | Mixed units | n/a | pass | Not on this page |
| S6 | Declared mode | PLA feed → production loss events, D9 (no external report) | pass | Kept |
| S7 | Mixed regimes | n/a | pass | Not on this page |
| S8 | Loading and errors keep labels; one error, one Retry | Per list | pass | Kept |
| R1 | Checked as admin, reza, omid, sara, leila, farid | Captures: admin full; the others refused | pass | — |
| R2 | No money for omid | No money | pass | — |
| R3 | Approve / submit follow role sets | No approval here | pass | Not on this page |
| R4 | Finance inputs not editable here | "Valuation and FX" is a link only | pass | Kept |

#### Owner decisions (one per "ask")

1. **Ask 56.1 (downtime U1): Who opens Connectivity?** — Recommended: **SuperAdmin only, as decided on 18 Oct 2026, with the texts corrected**. Connection settings decide what reaches accounting, the owner chose least privilege for the section, and the server keeps its API rights for automation.
2. **Ask 56.2 (downtime U2, S8): Show each connection's feed health in the list?** — Recommended: **yes, from a new additive list field (backend)**. A feed that stops delivering leaves unknown time and missing stops, and the list is where an administrator looks. Reading each connection's jobs from the list would add up to 20 requests per page (N+1).

#### Doc-code gaps this page touches

| Gap | Effect here | Handling |
|---|---|---|
| DECISIONS 2026-10-19 #2: rules are edited in place; append-only versions recommended, open | "Save as next version" reads like a kept history | Help says what happens (ruling 25); the item stays open |
| Page texts name integration administrators and manager approvers as writers; the gate is SuperAdmin only (owner 18 Oct 2026) | Dead promises | Ask 56.1, ruling 15 |
| `IntegrationPageGate` refusal "available to SuperAdmin only" never shows (the route gate refuses first) | Two refusal texts for one rule | Route gate words stay; both get the eyebrow (ruling 15) |
| downtime-sme §3 "MQTT feed": "unknown unit → quarantine, bind, replay" | Matches the item page's Resolve flow | Kept |

No point remains where no option could be recommended.
