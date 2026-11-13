### SME & functional check — Event page (`/events/:eventId`)

Question the page answers: What is this event, is it recorded, coded and verified right, what loss does it carry in accounting, is it investigated, and what is its record — values, decisions owed on the source, deliveries, changes, repair and links?

Readers and decisions:
- **omid** (operator) → code the stop (Edit / code), close it while it runs, split it in time; read its loss in tonnes.
- **shirin**, **leila** (production engineers), **reza** (manager approver) → verify someone else's coding (Verify coding); leila and reza split it across reasons on the edit page.
- **farid** (reliability engineer) → validate the failure detail; start or link an investigation, dismiss a recommendation; read the repair evidence (active repair, waiting) and the repeats.
- **reza** → is the day's accounting approved; is an investigation warranted.
- **sara** (production accountant), **neda** (quality approver) → read the attributed loss and the day's statement, open the accounting; no write.
- **admin** → all of it; never used to prove separation of duties.

Basis: `GET /v2/production-events/{id}` (states, verification, source ownership, accounting period), `…/revisions` (revisions, coding, review items, relations), `…/attributed-losses` (plan-ledger lines per period, approved or provisional, values per currency, value basis), the production day's statement (server sums), `GET /v2/rca-recommendations`, `GET /v2/rca-knowledge/similar` (own investigation left out), repair evidence and operations by event, duplicates and incident by event, `GET /v2/period-summaries` (overlapping periods). Money only with `canViewMoney` (the server redacts it too). Plant time; exports and URLs UTC. Evidence: the before captures (HDPE-TRAIN's closed, derived gearbox stop as every role; its Repair tab; the demo plant's manual stop) and the code for the other states.

#### Table A — downtime-sme (§6), the main check

| # | Check | What the screen does | Verdict | Change |
|---|---|---|---|---|
| U1 | Primary user and persona named | See "Readers and decisions". | pass | — |
| U2 | Decision in one line; first figure answers it | First screenful: breadcrumb, title, five commands, then five chips and a 4-column fact grid; accounting next; the coding verification after the statement. | fix | Band (the event), strip (four states), Event card beside Coding verification and Investigation (rulings 2, 5, 34). |
| U3 | Ongoing / uncoded: Code / Close in one click | "Edit / code" and "Close stop" in the header for writers. | pass | In the Event card's head (ruling 10). |
| U4 | Failures, exposure, repair evidence shown | Failure severity, failure detail validation, the Repair tab (active repair, waiting, operations), repeat incidents. | pass | Repair words and help (ruling 30). |
| O1 | Band before figures; scope once | No band; the title names kind and unit. | ask | Ask 1: the band states the event, no selector (ruling 2). |
| O2 | Headline, breakdown, records last | Summary, accounting, verification, RCA, then the record tabs: the order holds, in five looks. | fix | One card look in reading order (rulings 8, 34). |
| O3 | Definitions behind `?`; tabs for distinct questions; foot strip | Paragraph descriptions, a note in Values, ⓘ on Active repair; seven tabs, one with a count; no foot strip. | ask | Helps per card (ruling 8); plain view labels in work order (ruling 24); foot strip (ruling 7); Ask 2 (Periods). |
| M1 | Unit and basis on every figure | Durations; "Availability: 28.00 t"; "4,200.00 USD"; the statement in t. | pass | — |
| M2 | Availability names its denominator | Not on this page. | pass | n/a. |
| M3 | MTBF / MTTR basis | "Active repair" with an ⓘ; MTTR not named. | fix | Help names "Mean active repair time (MTTR)" and what counts (ruling 30). |
| M4 | Schedule classes separate | The event's own class. | pass | — |
| M5 | Calendar vs period window | The event's span vs the day's statement vs the periods touched: three bases, each labelled. | pass | Helps say which is which (rulings 20, 22, 23). |
| M6 | Micro-stop threshold stated | No micro-stop figure here. | pass | n/a. |
| M7 | One duration format; plant zone | `DurationText`; dates "2026-10-17 08:00". | fix | Short plant form (ruling 9). |
| M8 | Glossary words; one word for uncoded | "Uncoded" chip, "not coded yet" line; "Event type" (Values) vs "Event family" (Summary); "Event kind" vs "Kind". | ask | Page 29 Ask 2 ("Not coded"); "Kind", "Event family" (ruling 26). |
| M9 | Lost quantity basis | Attributed loss-line quantities, never the event's own quantity; a declared-plant stop says "No loss attributed to this event yet." | fix | Declared words (ruling 21). |
| M10 | Equivalent downtime apart | A slowdown's page shows its duration and impact basis (Values "Impact"); nothing added to stopped time. | pass | — |
| C1 | Nothing removed | Every command, fact, card, tab item, dialog and gate is in "What stays"; Periods moves (Ask 2). | pass | — |
| C2 | Uncoded present | Chip and reason. | pass | Strip "Not coded" (ruling 5). |
| C3 | Not-classified present | Schedule class "Not classified". | pass | — |
| C4 | Ongoing present | "Ongoing" end, "Elapsed", Close stop. | pass | Band "Ongoing 35 h 35 min" with the live glyph (ruling 2). |
| C5 | Totals include the absent | The statement's Unaccounted shown; attributed truncation said. | pass | — |
| C6 | Each fact once | Verification three times, investigation twice, three links to one statement, "Day accounting" twice, "Derived" twice, the tab count. | fix | Rulings 4, 5, 7, 19, 22, 24. |
| D1 | Each figure opens its rows | Period links open the period page; the statement opens through View accounting. | pass | One "View accounting ↗" (ruling 4). |
| D2 | Drill states its filters | Not on this page. | pass | n/a. |
| D3 | Back returns with the same filters | Breadcrumb and back link to the opener with its address. | pass | The band's exit (ruling 3). |
| D4 | Not coded → uncoded with Code | Edit / code on this page. | pass | n/a (one event). |
| D5 | No fake failure list | Repeat incidents named as such, counted once in MTBF (said). | pass | — |
| D6 | Loss → accounting; Start investigation where seen | View accounting; Create or link investigation (RCA writers). | pass | — |
| S1 | Loading keeps context | Title "Event" while loading; no band. | fix | Band skeleton and exit (ruling 32). |
| S2 | Empty says why | "No data / Nothing matches the current scope and filters." for similar investigations. | fix | "No similar past investigation found." (ruling 18). |
| S3 | Error keeps panels | Each section its own state. | pass | — |
| S4 | Ongoing reads "Ongoing <elapsed>" | End "Ongoing", "Elapsed" row. | pass | Band (ruling 2). |
| S5 | Uncoded / unverified / verified / pending distinguishable | Separate chips; "Investigation pending" line; "Not verified" neutral. | fix | "Not verified" unknown with glyph (ruling 5). |
| S6 | Null figures with reason | "—" for severity, description, failure severity, Values rows. | fix | Absence words; "Not recorded:" line (rulings 12, 26). |
| S7 | Partial data | "The day has no calculated period yet."; truncation note. | pass | — |
| S8 | MQTT feed gaps | Source conflicts (source re-coding, overrides), deliveries, source ownership — but a conflict hides its two values. | ask | Ask 4 (values on each item). |
| S9 | Declared plant | A production loss shows OT's declared figures and the day statement; a stop shows a misleading empty attributed loss. | fix | Rulings 13, 21. |
| S10 | Provisional / Approved once | Per attributed period and once for the day statement (different figure sets). | pass | Glyphs added (rulings 20, 22). |
| R1 | Operator | omid: Edit / code, Split, Close stop; no value, basis or toggle. | pass | — |
| R2 | Accountant read-only, no dead buttons | sara, neda: View accounting only; nothing says why the commands are absent. | fix | "Read only" chip with its reason (ruling 15). |
| R3 | Verifier | Verify coding on coded, unverified stops for verifiers; own coding refused after the click in words; uncoded: no Verify. | ask | Ask 3 (show the coder); the refusal kept. |
| R4 | Reliability engineer | farid: Validate failure detail after verification; Create or link; the work-order link. | pass | — |
| R5 | Separation of duties with a non-admin | Verify coding by shirin or reza on omid's coding; checked at build with shirin. | pass | — |

#### Table B — pla-sme (§6), for Attributed losses, Day accounting and Periods

Question: what loss does this event carry in the plan ledger, period by period, and what does the day's statement say? Basis: ledger plan; attributed lines from the selected revision of each period (approved → the published revision, provisional → an open revision); the day statement as the server sums the day's periods (D11 compact list with its own marker and help); value in the display currency, basis named; money roles only.

| # | Check | What the screen does | Verdict | Change |
|---|---|---|---|---|
| U1 | Personas and decisions | sara reads lines and value; reza the day's state; omid the tonnes; farid the loss behind an investigation. | pass | — |
| U2 | First screenful answers it | Accounting sits under the facts; at 1440 below the first screen. | pass | Accounting row right after the event row (ruling 34). |
| U3 | Every element serves a reader | Yes; Periods duplicates the periods list. | ask | Ask 2. |
| U4 | Work actions where decided | None here (period pages decide). | pass | n/a. |
| O1 | Question → answer → drill | Lines per period → period page; the day → statement. | pass | — |
| O2 | Statement order | Compact list in the owner's order (recovery between gross and net). | pass | Kept (D11). |
| O3 | Scope once before the figures | Each period names itself and its revision; the day statement its marker. | pass | — |
| O4 | Back links keep context | Period links carry the event as back target; the statement link carries `eventId`. | pass | — |
| M1 | Statement labels | "Attributed losses" card (not the statement); statement labels kept. | pass | — |
| M2 | Unit once; currency named | "Availability: 28.00 t"; "4,200.00 USD"; statement unit in its column head. | pass | — |
| M3 | Signs as sent | "−1.19" recovery on the demo day. | pass | — |
| M4 | Basis on screen or in help | Value basis line; revision per period. | pass | Help adds approved vs provisional lines (ruling 20). |
| M5 | Percentages name their whole | None. | pass | n/a. |
| M6 | Same word, same field | Declared "Shortfall" beside the statement's "Production shortfall". | fix | "Declared loss" (ruling 13). |
| M7 | OEE kind labelled | OEE component per event; "Per reason (on the loss lines)" for a production loss. | pass | — |
| M8 | Plant dates and digits | "2026-10-17 · Shift A". | fix | "17 Oct · Shift A" (ruling 20). |
| C1 | Everything of today kept | Lines, values, basis, truncation, statement, periods, workflow, no-plan link, excluded. | pass | — |
| C2 | Warnings visible | Provisional, not valued, provisional exchange rate, truncation. | pass | Badges and notes keep them (ruling 20). |
| C3 | Identity checkable | Compact statement rows; its help. | pass | — |
| C4 | Optional rows when non-zero | The compact list's rule. | pass | — |
| C5 | Export rules | None here. | pass | n/a. |
| D1 | KPI → rows | Period link; View accounting. | pass | — |
| D2 | Drill keeps scope | `statementHref` (unit, window, period, event). | pass | — |
| D3 | Figure without a target says why | "No accounting period covers this event yet." | pass | — |
| D4 | Target total matches or says the difference | The event's lines are part of the day's loss kinds; not said. | fix | Help: "The day's figures include every event of the day; this event's lines are part of them." (ruling 22). |
| D5 | Event ↔ accounting links | View accounting; statement's way back. | pass | One link (ruling 4). |
| S1 | Incomplete stated | Day statement for complete periods; "The day has no calculated period yet." | pass | — |
| S2 | Provisional marker | Per period and per day. | pass | Glyphs (rulings 20, 22). |
| S3 | Empty names what is missing | "No loss attributed to this event yet." also on declared stops. | fix | Ruling 21. |
| S4 | Unknown with reason | "Not valued in USD (no line has a value yet)". | pass | — |
| S5 | Mixed units | Quantities per kind and unit, no cross total. | pass | — |
| S6 | Declared mode | Declared figures and the day statement; no capacity figure. | fix | Rulings 13, 21. |
| S7 | Mixed regime | Each period row keeps its own label ("Day" for a day period). | pass | — |
| S8 | Loading / error | Each card. | pass | — |
| R1 | Roles checked | admin, reza, omid, sara, leila, farid captured. | pass | — |
| R2 | Operator: no money | omid: no value, basis, toggle. | pass | — |
| R3 | Approve / certify rules | Not on this page. | pass | n/a. |
| R4 | Finance inputs not editable | None. | pass | n/a. |

#### Table C — rca-sme (§5), for the Investigation card

Question: does this event merit an investigation, is one linked, and has the plant met this before? Readers: farid and reza (create or link, dismiss), omid, leila, sara, neda (read the link). Basis: recommendations of the event (policy version, provisional while open), `event.rcaId`, similar knowledge entries ranked by the server (own investigation left out).

| # | Check | What the screen does | Verdict | Change |
|---|---|---|---|---|
| U1 | Readers with decisions | See above. | pass | — |
| U2 | First screenful answers it | The box sits under the statement, without a heading. | fix | Side card beside the Event card (rulings 18, 34). |
| U3 | Work actions where decided | Create or link, Dismiss in the box. | pass | In the card head and rows (ruling 18). |
| O1 | Why → what we know → … | Not an investigation page. | pass | n/a. |
| O2 | Case stated once | The chip and the link both name "investigation". | fix | Strip chip plain, one named link (ruling 19). |
| O3 | Workflow near the move | Create or link beside the recommendation. | pass | — |
| M1 | Glossary words | "Investigation", "Investigation recommended". | pass | — |
| M2 | Hypothesis / verified apart | Not on this page. | pass | n/a. |
| M3 | No absent value as a value | "No data / Nothing matches the current scope and filters." | fix | "No similar past investigation found."; "No investigation linked." (ruling 18). |
| M4 | Tones from one source; class neutral | Recommendation info; quality neutral (page 24); match badges secondary. | fix | Match badges neutral `StatusBadge` (ruling 18). |
| M5 | Verdict words as sent | Lesson status as page 24. | pass | — |
| M6 | Approved loss with unit, currency, basis | Attributed losses card (Table B). | pass | — |
| M7 | No blame wording | None. | pass | — |
| M8 | No violet unless AI | None; similar entries are a server rule, not AI. | pass | — |
| C1 | Everything of today kept | Recommendations, dismiss, re-evaluate link, create or link, linked case, similar list. | pass | — |
| C2 | Warnings stay visible | Re-evaluate badge; provisional recommendation detail. | pass | — |
| C3 | Evidence traceability | The evidence package is taken at link time on page 20. | pass | n/a here. |
| C4 | Actions together | Not on this page. | pass | n/a. |
| D1 | Case ↔ trigger ↔ events | "Open the linked investigation" (generic). | fix | Named link (ruling 19). |
| D2 | Case ↔ approved loss | Not on this page. | pass | n/a. |
| D3 | Case ↔ actions ↔ tasks | Not on this page. | pass | n/a. |
| D4 | Counts drill | None. | pass | n/a. |
| D5 | Drills keep scope | Create or link opens `/rca/new?eventId=` and returns to the event. | pass | — |
| S1 | Case states read correctly | The event's investigation state (linked / completed) in the strip. | pass | — |
| S2 | Overdue warning | Not on this page. | pass | n/a. |
| S3 | What is missing is said | Empty similar list worded as a filter result. | fix | Ruling 18. |
| S4 | Verification states | Not on this page. | pass | n/a. |
| S5 | AI unavailable | No AI. | pass | n/a. |
| S6 | Loading, empty, error distinct | Similar list: error with Retry, never the empty text. | pass | — |
| R1 | Checked as each persona | Captures as admin, reza, omid, sara, leila, farid, neda. | pass | — |
| R2 | Writers vs readers | Others see the link only; nothing says who starts investigations. | fix | "Reliability engineers and manager approvers start investigations." (ruling 18). |
| R3 | Owners update their own action | Not on this page. | pass | n/a. |
| R4 | Approve / reopen independent | Not on this page. | pass | n/a. |
| R5 | omid: no money; layout reads | omid sees the card without money. | pass | — |

#### Owner decisions (one per "ask")

1. **Ask 1 (O1): The band without a selector?** — Recommended: **yes**, the event stated once with "View accounting ↗" and "Event Hub ↗"; steps through the opener's list later, as a backend read, because events have no searchable identity and an exact neighbour in the list's order needs a cursor the API lacks.
2. **Ask 2 (O3, U3 of Table B): Periods beside Attributed losses?** — Recommended: **yes**, one place for "which accounting does this event touch", which a declared-plant stop needs most.
3. **Ask 3 (R3): Show who coded the stop?** — Recommended: **yes, the line only**; the server keeps refusing one's own coding, with its words.
4. **Ask 4 (S8): Show both values on a source conflict?** — Recommended: **yes**, from the revision facts the page already loads.
5. **Ask 5: Delete `event-header-card.tsx`?** — Recommended: **yes**, no caller since page 20.
- The "Not coded" word (M8) is page 29's Ask 2.

#### Doc-code gaps this page touches

| Gap | Effect here | Handling |
|---|---|---|
| downtime-sme G5 | Not here (the current-stops panel is on pages 13 and 29) | Page 29 Ask 1 |
| downtime-sme G7 three words for uncoded | Strip chip, verification line | Page 29 Ask 2 |
| downtime-sme G3 two names for restoration | Repair help names "Mean active repair time (MTTR)" only (the event shows repair, not restoration) | Ruling 30 |
| downtime-sme page-checks "own coding refused after the click → ask" | Coding verification | Ask 3 |
| DECISIONS 2026-10-28 parked "the review item does not show the delivered code" | Source conflicts | Ask 4 |
| Page 20 review 20.3 "Similar past investigations finds nothing" | The server leaves the event's own investigation out by design; HDPE-TRAIN has one entry, this event's | Help says so (ruling 18); not a defect |
| rca-sme T-row "Investigation recommended" tone | Warning in the event summary chips, info in the shared chip | One chip, the shared one (ruling 5) |

No point remains where no option could be recommended.
