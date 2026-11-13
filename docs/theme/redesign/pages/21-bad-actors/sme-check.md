### SME & functional check — Bad actors (`/reliability/bad-actors`)
Question the page answers: Which assets (or asset failure modes) cost the plant the most approved loss, or failed most often, over the review window — has the bad-actor rule fired on them, and is an investigation open?
Readers and decisions: farid (reliability_engineer) → which asset to investigate next, start or open its investigation; reza (manager_approver) → the monthly review: which bad actors need a case or a decision, and approve the spend; maryam (manager_approver, closure reviewer) → reads only; sara (production_accountant) → which assets carry the approved loss she reconciled, in tonnes and value (read only); leila (production_engineer) → which assets and modes to attack in the plan; neda (quality_approver), darya and kamran (finance) → read the value; omid (operator) → none (No access; no money for operators); admin → all.
Basis: `GET /v2/reports/bad-actors` · window = the RCA policy's rolling window (CA8 pilot 90 days) ending at the end of the review month (plant calendar, Jalali on a Persian plant), both days included · approved periods only (`valuationStatus` provisional = some periods left out) · quantity in the unit with the most approved loss · value in the display currency (USD default, IRR by the header switch), in the view frozen at approval or the policy default · incidents and unplanned downtime live from events · top 5 / 10 / 20 · money gate `canViewMoney` (every role that opens the page) · plant time zone. Checked against the code listed in `what-goes-what-stays.md` and the before captures `evidence/pages/21-bad-actors/before/` (admin 1440 / 1000 / 390 day and night; reza, farid, sara, leila, neda, omid at 1440). The demo plant (computed) was not captured; the build checks it.

The rca-sme output contract is that skill's §5 (the brief calls it §6); every check ID is listed. "ask" points to an Ask in `what-goes-what-stays.md`.

#### Table A — rca-sme

| # | Check | What the screen does | Verdict | Change |
|---|---|---|---|---|
| U1 | Readers named with decisions | See "Readers and decisions"; facilitator farid, approvers reza / maryam, sara for approved loss. No maintenance planner is assumed. | pass | — |
| U2 | First screenful answers the question | Today a labelled filter row, then the card; the table is the first figure. | pass | Band then the table directly (Ruling 21.1); nothing above the table but one warning note when periods are left out (21.4). |
| U3 | Work actions where the decision is made, by server role set | "Start investigation" in the row for RCA writers when no case is linked; "Investigation recommended" leads nowhere, and starting a case leaves the recommendation open. | ask | Ask 21-2 → the chip opens RCA Analysis › Recommended; Start investigation stays (Ruling 21.5). |
| O1 | Why → what we know → what we do → did it work | A ranking page: loss → trigger → investigation, left to right. | pass | Trigger and investigation in their own columns, in that order (21.5). |
| O2 | Header states the object once | No case header here; the page header is title only. | pass | Eyebrow + title (S1). |
| O3 | Blockers near the move; foot strip hands on | No foot strip. | fix | "Next: Recurring causes →" (21.15). |
| M1 | Glossary words | "Investigation" used; "Stops" counts failure work orders too (glossary: Stop = event of kind downtime). | ask | Ask 21-1 → "Incidents". |
| M2 | Hypothesis vs verified cause | Not on this page (no causes). | pass | n/a. |
| M3 | Absence is not a value | "—" for no quantity, "Not valued", "No approved value"; no zeros invented. | pass | Kept. |
| M4 | Tones from one source; overdue warning; classes neutral | Trigger "Bad actor (triggered)" is danger red; others are shadcn variants with no glyph. | fix | Status badges from `BAD_ACTOR_TRIGGER_TONES`: warning / warning / neutral / neutral (21.6). |
| M5 | Verdicts and reasons as sent; policy visible | Trigger state as sent; the line gives the figure and limit; the policy is named only in the basis sentence behind the ⓘ; when it fired is not shown. | fix | Help "Bad-actor trigger" part names the RCA policy rule; "Fired <date>" from `firedAt` (21.6, 21.11). |
| M6 | Approved loss names unit, currency, basis | "28.00 t", "4,200.00 USD" per cell; value basis behind the ⓘ without its source. | fix | Unit and currency in the headings (S7); basis with its source in the help (21.10). |
| M7 | No blame wording | None. | pass | — |
| M8 | No violet unless labelled AI | None; the trigger is rule-based. | pass | — |
| C1 | Everything of today in "what stays" | Yes, including the ⓘ texts, the excluded line, hidden fields. | pass | — |
| C2 | Warnings stay visible | Excluded periods drawn as a muted footnote; "provisional exchange rate" in warning text. | fix | Warning note "Totals are incomplete:" (21.4); hints kept. |
| C3 | Evidence traceability | Not on this page. | pass | n/a. |
| C4 | Actions keep owner, due, status together | Not on this page. | pass | n/a. |
| D1 | Case ↔ trigger event ↔ linked events | "Investigation linked" opens the case; the asset opens its unplanned stops. | pass | Exit glyph (21.7). |
| D2 | Case ↔ approved loss ↔ accounting; figure without target says why | Quantity and value open nothing, no reason. | fix | Help says why and where attributed losses are (21.8). |
| D3 | Case ↔ actions ↔ recommendations | "Investigation recommended" opens nothing. | ask | Ask 21-2. |
| D4 | Counts and tiles drill to filtered lists | The asset (and through it the count and downtime) opens the asset's unplanned stops. | pass | — |
| D5 | Drills keep scope | The asset link carries the window, the asset and the unplanned class; it lists stops overlapping the window and no work orders; not said. | fix | Help "Where the rows lead" (S10). |
| S1 | Case states read correctly | Not on this page (chip only: linked / recommended). | pass | n/a. |
| S2 | Overdue = warning | Not on this page. | pass | n/a. |
| S3 | Missing says what is missing | Empty text; excluded periods; "Not valued". | pass | Kept. |
| S4 | Verification states | Not on this page. | pass | n/a. |
| S5 | AI unavailable | No AI. | pass | n/a. |
| S6 | Loading, empty, error distinct | `DataState`: skeleton, error + Retry, own empty. | pass | Kept in the frame (S13). |
| R1 | Checked as admin, reza, omid, sara, leila, farid, maryam | Before captures for all but maryam (reads like reza without independence questions on this page). | pass | Build recaptures each role. |
| R2 | Writers vs readers | Start investigation hidden for non-writers (sara, leila, neda). | pass | — |
| R3 | Owners see only their own action | Not on this page. | pass | n/a. |
| R4 | Approve / reopen only for independent approver | Not on this page. | pass | n/a. |
| R5 | omid: no money, layout reads | omid gets No access. | pass | — |

#### Table B — downtime-sme (the page counts stops and unplanned downtime per asset)

| # | Check | What the screen does | Verdict | Change |
|---|---|---|---|---|
| U1 | Primary user and persona | farid (reliability), reza (manager). | pass | — |
| U2 | Decision in one line; first figure answers it | "Which asset should we investigate?"; the ranked table. | pass | — |
| U3 | Writer reaches Code / Close in one click | No uncoded or ongoing stops listed here; the asset list in the Event Hub carries Code. | pass | n/a on this page. |
| U4 | Reliability page shows failures, exposure, repair | Not an MTBF page: incidents and downtime counts only; MTBF is Downtime › Reliability. | pass | n/a. |
| O1 | Band before figures; scope once | Labelled filter row; the window only behind the ⓘ. | fix | Band (21.1); window once in the foot strip (21.9). |
| O2 | Headline, breakdown, stop records one click away | The asset opens its stops. | pass | — |
| O3 | Definitions behind `?`; tabs for distinct questions; foot strip | ⓘ; no tabs; no foot strip. | fix | One help button (S6, S14); tab row (Ask S1); foot strip (21.15). |
| M1 | Unit and basis on every figure | "Stops" and "Unplanned downtime" carry no basis on screen (live, not allocated, work orders included). | fix | Help "How the figures fit together" (21.11); Ask 21-1. |
| M2 | Availability denominator | No availability. | pass | n/a. |
| M3 | MTBF / MTTR basis | None. | pass | n/a. |
| M4 | Schedule classes separate or labelled | "Unplanned downtime": one class, labelled. | pass | — |
| M5 | Calendar vs scheduled vs period window | The window is the policy's rolling plant-day window; loss lines from periods starting in it; incidents starting in it; downtime elapsed up to the window's end. Not said. | fix | Help states each (21.11). |
| M6 | Micro-stop inclusion and threshold source | The incident count does not exclude micro-stops by the OEE policy (CA8 incidents); not said. | fix | Help says micro-stops are not separated in this count (21.11). |
| M7 | One duration format; plant zone | `DurationText` compact; window in ISO dates. | fix | Short plant form (21.9). |
| M8 | Glossary words | "Stops" over a count that includes work orders. | ask | Ask 21-1. |
| M9 | Lost quantity basis | Approved plan loss lines by the asset of their cause event; declared plants: the declared production loss event. The server sentence says "cause stop". | fix | Help states both plants (21.11); backend wording item. |
| M10 | Equivalent downtime apart | Only full downtime events in "Unplanned downtime". | pass | Help says so. |
| C1 | Nothing removed | Yes. | pass | — |
| C2 | Uncoded stops present | Not a reason breakdown; uncoded stops count under their asset. | pass | n/a. |
| C3 | Not-classified time | Not shown (unplanned only), labelled. | pass | n/a. |
| C4 | Ongoing and carry-in | Open stops count to the window's end ("live"); not said. | fix | Help says it (21.11). |
| C5 | Totals include the absent | Excluded periods said in a footnote. | fix | Warning note (21.4). |
| C6 | Each fact once | Title repeats page; count pill; "Bad actor" in each badge; unit per cell. | fix | S6, S7, 21.3, 21.6. |
| D1 | Each KPI opens its stops | Asset → unplanned stops of the window. Quantity and value: no target. | fix | Say why (21.8). |
| D2 | Drill says which filters it carries | Not said. | fix | S10. |
| D3 | Stop row → event page; Back keeps filters | In the Event Hub (its own behaviour). | pass | — |
| D4 | "Not coded" → uncoded with Code | Not on this page. | pass | n/a. |
| D5 | No fake failure list | The count is "incidents" (stops and failure work orders), not "failures". | pass | With Ask 21-1 the word stays exact. |
| D6 | Loss → accounting; Start investigation where loss is seen | Start investigation on each row (writers). No accounting link. | pass | Help names where each stop's attributed loss is (21.8). |
| S1 | Loading keeps context | Skeleton inside the card; filters stay. | pass | S13. |
| S2 | Empty says why, filter reset | Own empty text; the band is above. | pass | No reset added (nothing added). |
| S3 | Error keeps other panels, retry | One card; error + Retry. | pass | — |
| S4 | Ongoing | Live elapsed time inside the downtime figure; no "Ongoing" label (aggregate). | pass | Help says it. |
| S5 | Uncoded / unverified / investigation distinguishable | The investigation chip only. | pass | — |
| S6 | Null "—" with reason | "—", "Not valued". | pass | — |
| S7 | Partial data | Excluded periods. | fix | Warning note (21.4). |
| S8 | MQTT feed gaps | Not relevant here (the feed's stops are counted like any other). | pass | n/a. |
| S9 | Declared plant explained | Not explained; the basis sentence says "cause stop". | fix | Help's declared line (21.11). |
| S10 | Provisional / Approved once | Approved only by construction; no badge; excluded periods said. | pass | No badge added; the help's Data basis says "approved figures only". |
| R1 | Operator | No access. | pass | — |
| R2 | Accountant read-only | sara: no Start investigation, no dead button. | pass | — |
| R3 | Verifier | Not on this page. | pass | n/a. |
| R4 | Reliability engineer investigates | farid: Start investigation. | pass | — |
| R5 | Separation of duties with a non-admin | No write here. | pass | n/a. |

#### Table C — pla-sme (approved lost quantity and value)

Basis: ledger plan · window the policy's rolling window, periods starting in it · approved revisions only · grain as each period (HDPE-TRAIN day, declared).

| # | Check | What the screen does | Verdict | Change |
|---|---|---|---|---|
| U1 | Personas with decisions | sara, reza, darya, kamran, farid, leila (above). | pass | — |
| U2 | First screenful answers | The table. | pass | — |
| U3 | Every element serves a reader | The trigger serves farid / reza; value serves finance; incidents serve farid. | pass | — |
| U4 | Work actions where decided | No accounting action here. | pass | n/a. |
| O1 | Question → answer → drill | Quantity and value do not drill. | fix | Say why (21.8). |
| O2 | Statement rows in order | Not on this page. | pass | n/a. |
| O3 | Scope once, before the figures | Month in the filter row; window and revision rule only behind the ⓘ. | fix | Band (21.1), foot strip (21.9), help data basis (21.10). |
| O4 | Hands on in work order | No foot strip. | fix | 21.15. |
| M1 | Labels match the glossary | "Approved lost quantity", "Approved value". | pass | — |
| M2 | Unit once per heading; currency named | Unit and currency in each cell. | fix | Headings (S7). |
| M3 | Signs as sent | Positive amounts as sent. | pass | — |
| M4 | Basis on screen or in help | View source not said. | fix | 21.10. |
| M5 | Every percentage names its whole | No percentage. | pass | n/a. |
| M6 | Same word, same server field | "Approved lost quantity" here = approved plan lines by asset; not the statement's gross attributed loss; not said. | fix | Help says it (21.11). |
| M7 | OEE kind | None. | pass | n/a. |
| M8 | Dates, digits, calendar per plant | Month list in the plant calendar; window ISO. | fix | Short form (21.9). |
| C1 | Everything kept | Yes. | pass | — |
| C2 | Warnings visible | Excluded periods as a footnote. | fix | Warning note (21.4). |
| C3 | Identity checkable | No statement here. | pass | n/a. |
| C4 | Optional rows | Not on this page. | pass | n/a. |
| C5 | Export rules | No export. | pass | n/a. |
| D1 | Every figure links to its rows | Quantity, value: none. | fix | Say why (21.8); a loss-line list by asset is a backend item. |
| D2 | Drill keeps scope | Asset link carries the window. | pass | — |
| D3 | Figure without target says why | Not said. | fix | 21.8. |
| D4 | Target total matches or difference stated | The stops list holds time, not tonnes; not said. | fix | Help (S10). |
| D5 | Event ↔ accounting links survive | From each stop its event page keeps its accounting links. | pass | — |
| S1 | Incomplete: share and periods left out, once | Counts said, muted. | fix | 21.4. |
| S2 | Provisional marker rules | Approved only; `RELIABILITY_LOOK` draws no Provisional marker; correct, the figures are approved. | pass | — |
| S3 | Empty names what is missing | "No approved loss or stops in this window." | pass | — |
| S4 | Unknown stated | "Not valued", "No approved value". | pass | — |
| S5 | Mixed units | One ranking unit; other units in `quantities` not shown and not added. | pass | Help says lines in other units are not shown (21.11). |
| S6 | Declared mode | Basis words wrong for declared plants. | fix | 21.11; backend wording item. |
| S7 | Mixed-regime window | Aggregates only. | pass | — |
| S8 | Loading keeps labels; one error per request | One request, one error. | pass | — |
| R1 | Checked as admin, reza, omid, sara, leila, farid (+ darya / kamran) | Before captures; darya / kamran read like sara. | pass | — |
| R2 | omid no money | No access. | pass | — |
| R3 | Approve / certify role sets | Not on this page. | pass | n/a. |
| R4 | Finance inputs not editable | None here. | pass | n/a. |

#### Owner decisions (one per ask)

1. **Ask 21-1 (rca M1, downtime M8).** Rename "Stops" to "Incidents"? — Recommended: **yes, "Incidents"** in the heading, the rank toggle and the prefill, defined in the help, because the glossary keeps "Stop" for downtime events and the count includes failure work orders (CA8 incidents).
2. **Ask 21-2 (rca U3, D3).** Should "Investigation recommended" open RCA Analysis › Recommended? — Recommended: **yes, keep Start investigation beside it**, because automation recommends and a person settles the recommendation where its attribution and Create / Link / Dismiss live (rca-sme invariant 4).
3. **Ask S1 (structure).** One page or three? — Recommended: **three pages with a shared tab row**, because three distinct scopes and questions, and no address changes.
4. **Ask S2 (overlap with page 15).** Rename page 15's "Assets / bad actors" to "Assets"? — Recommended: **yes**, because one name must mean one list (rca-sme M1, downtime-sme M8) and the two pages show different figures for the same asset by design.

#### Doc-code gaps this page touches

| Gap | Effect here | Handling |
|---|---|---|
| rca K1: `EventRcaChip` "Investigation recommended" is info while the Event Hub chip for `required` is warning | The chip here is info | Kept (shared chip; pages 29 / 30 own the decision); Ask 21-2 only adds a link |
| rca T2: severity colours | The trigger badge used danger red | Status badge tones (21.6) |
| downtime G4: micro-stop threshold per asset class | The incident count does not apply it | Help says micro-stops are not separated here; no value printed |
| Server basis sentence "cause stop" vs declared cause events | Data basis words | Kept word for word; backend item (`build-tasks.md`) |
| Browser subtraction for "not approved yet" periods (`excludedPeriodsNote`) | One count in the warning note | Kept as built (QA N7); backend item to send the count |

No point remains where no option could be recommended.
