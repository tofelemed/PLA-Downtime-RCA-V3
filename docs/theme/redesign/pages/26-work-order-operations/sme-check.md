### SME & functional check — Work-order operations (`/master-data/work-orders`)
Question the page answers: Which CMMS operations (diagnosis, repair, test and the waiting between them) sit behind each stop's active repair time, and how do new ones get in?
Readers and decisions: farid (reliability_engineer) → whether each repaired stop has its diagnosis, repair and test operations and its waiting recorded, so "Mean active repair time (MTTR)" can be trusted, and which stops have none; imports the CMMS export; reza (manager_approver) → how much of a repair was waiting for parts, permits or crew; imports; mina (integration_admin) → imports the export and fixes the refused rows; TenantAdmin / master-data administrators → read the list; sara, leila, neda, omid → no access (refusal page), each stop's operations on its Repair tab; admin → all of it. No maintenance-planner role exists: the page assumes work-order writers import the CMMS export, not a planner.
Basis: `GET /v2/work-order-operations` scoped to the caller's units, keyset pages of 20, oldest first (`startedAt` ascending), filters `assetIds` and `eventIds`; `POST /v2/work-order-operations/import` (work-order writers, all or nothing, idempotent), which asks for a reliability recalculation of the linked stops' periods; no money; plant zone named once in the shell. Checked against the code (files in `what-goes-what-stays.md`) and the before captures (`evidence/pages/26-work-order-operations/before/`: admin 1440 / 1000 / 390, day and night; reza, farid, sara, leila, neda, omid).

The page crosses into downtime (stops, repair measures), so Table B runs the downtime-sme checks. It touches no loss accounting figure, so pla-sme does not apply.

#### Table A — rca-sme (§5)

| # | Check | What the screen does | Verdict | Change |
|---|---|---|---|---|
| U1 | Each reader named with the decision | See "Readers and decisions". No planner role is assumed. | pass | — |
| U2 | First screenful answers the reader's question | The operations table is the first block under the header; the import is below it. At 390 the table scrolls sideways inside its box (before `390-day.png`). | fix | Band before the list (ruling 2); stacked rows at 390 (ruling 13). |
| U3 | Work actions where the decision is made, by server role set | Import for `WORK_ORDER_WRITERS` only, in its own card; Check and Import disabled with no reason when empty. | fix | Disabled reason "Paste the rows first." (ruling 17). Gate unchanged (ruling 24). |
| O1 | Why → what we know → what we do → did it work → history | Not an investigation page: evidence of repair time per stop. | pass | Not on this page. |
| O2 | Header states the object once; body does not repeat it | h1 "Work-order operations", card "Operations", table caption "Work-order operations". | pass | Card title kept to tell the two cards apart (ruling 6); header gets the eyebrow (ruling 1). |
| O3 | Workflow near the move; foot strip in work order | Import card under the list; no foot strip. | pass | No foot strip: one question (ruling 23). |
| M1 | Glossary words | "Stop" for the linked downtime event (correct: work orders repair stops); "Work-order operations", "active repair", "Waiting". | pass | — |
| M2 | Hypothesis / verified / root, direct, contributing apart | No causes on this page. | pass | Not on this page. |
| M3 | No absent value shown as a value | "Still running", "—" for no waiting, "Not linked", "—" / "Asset not in the active list"; never 0. Empty text tells non-writers to import (defect 7). | fix | Empty text by role and filter (ruling 14). |
| M4 | Tones from one source; overdue warning; classification neutral | No status badges; Kind and Source are plain text. | pass | Kept as text (ruling 8). |
| M5 | Verdict words and coverage as the server sends them | No verdict here; the import's row problems are the server's words. | pass | Row problems unchanged (ruling 18). |
| M6 | Approved loss names unit, currency, basis | No loss on this page. | pass | Not on this page. |
| M7 | No blame wording | Operation kinds and reasons only; no person named as a cause. | pass | — |
| M8 | No violet unless labelled AI | No AI, no violet. | pass | — |
| C1 | Everything of today in "what stays" | Columns, values, filters, the stop scope, import behaviour, gates, the Repair tab: all listed. | pass | — |
| C2 | Warnings stay visible | Import refusal alert with row problems; "Fix the rows below first." | pass | Refusal title without "server" (ruling 18). |
| C3 | Evidence keeps its traceability | Each operation keeps work order and operation numbers, source system, actual times, waiting reason and its stop; the operation's own text is hidden. | ask | Ask 1 → show the description (ruling 9). |
| C4 | Actions keep owner, due, status, verifier together | No RCA actions here. | pass | Not on this page. |
| D1 | Case ↔ trigger ↔ linked events | Each operation opens its stop's Repair tab; the stop's Repair tab opens this page filtered to it. | pass | "Open" with the exit glyph (ruling 12). |
| D2 | Case ↔ approved loss lines | No loss here. | pass | Not on this page. |
| D3 | Case ↔ actions ↔ recommendations ↔ tasks | Operations are not RCA records (an RCA "Work order" link reads the event's work-order number, not this table). | pass | Not on this page. |
| D4 | Counts and tiles drill | No counts or tiles. | pass | Not on this page. |
| D5 | Drills keep scope in the URL | `?assetId=` and `?eventId=` in the URL; Back keeps them. | pass | Kept. |
| S1 | Case states read correctly | No case. | pass | Not on this page. |
| S2 | Overdue warning, not alarm | No due dates. | pass | Not on this page. |
| S3 | What is missing is said | "No operations" for every filter; no "running" or "no stop" explanation beyond the cell. | fix | Empty text names the filter (ruling 14); help "When values are missing" (ruling 7). |
| S4 | Verification states | None here. | pass | Not on this page. |
| S5 | AI unavailable | No AI. | pass | Not on this page. |
| S6 | Loading, empty, error distinct | Shared table: skeleton, own empty, error with Retry. | pass | A failed request never shows the empty text (ruling 14). |
| R1 | Checked as admin, reza, omid, sara, leila, farid | Before captures: admin, reza, farid see list and import; sara, leila, neda, omid see the refusal. | pass | Refusal gets the eyebrow (ruling 20). |
| R2 | Writers vs readers | TenantAdmin / master-data administrators read without the import card; nothing dead is shown. | pass | Empty text for readers (ruling 14). |
| R3 | Owners update only their own action | No actions. | pass | Not on this page. |
| R4 | Approve / reject / reopen only for an independent approver | No approvals. | pass | Not on this page. |
| R5 | omid: no money, layout reads | omid has no access; no money on the page. | pass | — |

#### Table B — downtime-sme (§6)

| # | Check | What the screen does | Verdict | Change |
|---|---|---|---|---|
| U1 | Primary user named | farid (reliability), reza (managing), mina (import). | pass | — |
| U2 | Decision in one line; first figure answers it | "Is each stop's active repair time backed by its operations?" The list comes first. | pass | Band first, list next (ruling 2). |
| U3 | Writer reaches Code / Close in one click | No ongoing or uncoded stops listed; the stop link opens its page. | pass | n/a: no stop coding here. |
| U4 | Reliability page shows failures, exposure, repair evidence | This page is the repair evidence itself (active repair vs waiting per operation). | pass | Help says where it counts (ruling 7). |
| O1 | Band before figures; scope once | Filter inside the list card, under its title. | fix | Band above the cards (ruling 2). |
| O2 | Headline first, breakdown next, stop records one click away | Each row opens its stop. | pass | — |
| O3 | Definitions behind `?`; tabs only for distinct questions | Two ⓘ; no tabs. | fix | One help button per card (ruling 7). |
| M1 | Unit and basis on every figure | Waiting is a duration; times are actual operation times (help only via ⓘ). | pass | Help states "actual operation times, never the work order's creation or closure" (ruling 7). |
| M2 | Availability names its denominator | No availability. | pass | n/a. |
| M3 | MTBF / MTTR / restoration basis | The page feeds "Mean active repair time (MTTR)"; today the link to that measure is only in a code comment. | fix | Help names "Mean active repair time (MTTR)" in full and "Mean time to restore production" apart (ruling 7; invariant 8). |
| M4 | Schedule classes separate | No class figures. | pass | n/a. |
| M5 | Calendar vs scheduled vs period window | No window; the list is all time, oldest first. | ask | Ask 2 → not now; the help says "oldest first" (ruling 19). |
| M6 | Micro-stop threshold | Not on this page. | pass | n/a. |
| M7 | One duration format; plant zone | Waiting without `DurationText`; dates in entry form "2026-10-17 08:10". | fix | `DurationText` (ruling 11); "17 Oct 08:10" (ruling 10). |
| M8 | Glossary: Stop / Event | "Stop" for linked downtime events; "Open the stop". | pass | "Open" + exit glyph, accessible name "Open the stop" (ruling 12). |
| M9 | Lost quantity basis | No quantity. | pass | n/a. |
| M10 | Equivalent downtime apart | Not on this page. | pass | n/a. |
| C1 | Nothing removed | Every column, value, filter and the import stay. | pass | — |
| C2 | Uncoded stops present | Not a stop list. | pass | n/a. |
| C3 | Not-classified time present | Not a stop list. | pass | n/a. |
| C4 | Ongoing and carry-in present | An operation still running reads "Still running" (never an end time or 0). | pass | Kept, also on phones (ruling 13). |
| C5 | Totals include the absent | No totals. | pass | n/a. |
| C6 | Each fact once | "Open the stop" on every row; label "Asset" over "Every asset". | fix | Rulings 3, 12. |
| D1 | KPI opens its rows | No KPI here; the Reliability page's MTTR has its own drill (page 17). | pass | n/a. |
| D2 | Drill list says which filters it carries | Opened from a stop: "Operations of one stop" with "Show every stop". | pass | Kept in the band (ruling 4). |
| D3 | Stop row opens the event; Back keeps filters | "Open the stop" → `/events/:id?tab=repair`; Back returns with `assetId` / `eventId`. | pass | — |
| D4 | "Not coded" opens uncoded with Code | Not on this page. | pass | n/a. |
| D5 | No fake failure list | Operations are not presented as failures. | pass | — |
| D6 | Loss → accounting; Start investigation | No loss here. | pass | n/a. |
| S1 | Loading keeps context | Band stays; the table shows its skeleton. | pass | — |
| S2 | Empty says why, filter reset | One text for every reader and filter. | fix | By role and filter (ruling 14); no reset button (ruling 15). |
| S3 | Error keeps panels, retry | Table error with Retry; the import card stays. | pass | — |
| S4 | Ongoing | "Still running". | pass | — |
| S5 | Uncoded / unverified / verified distinguishable | Not on this page. | pass | n/a. |
| S6 | Null "—" with reason | "—" for no waiting or no asset; "Asset not in the active list" for a retired asset. | pass | — |
| S7 | Partial data | A stop without diagnosis, repair or test operations gives no active repair time; said on its Repair tab, not here. | pass | Help repeats the rule (ruling 7). |
| S8 | Feed gaps visible | CMMS import is manual (paste); no feed health here. | pass | n/a. |
| S9 | Declared plant explained | Repair evidence does not depend on the accounting mode. | pass | n/a. |
| S10 | Provisional / Approved once | Not on this page. | pass | n/a. |
| R1 | Operator: Code / Close, no money | omid: refusal. | pass | Eyebrow on the refusal (ruling 20). |
| R2 | Accountant read-only, no dead buttons | sara: refusal. | pass | — |
| R3 | Verifier | Not on this page. | pass | n/a. |
| R4 | Reliability engineer: validate, investigate | farid reads and imports. | pass | — |
| R5 | Separation of duties with a non-admin persona | No four-eyes write here. | pass | n/a. |

#### Owner decisions (one per "ask")

1. **Ask 1 (rca C3): Show each operation's own text under its work-order number?** — Recommended: **yes**, a muted second line, here and on the stop's Repair tab, because evidence stays traceable to its source in its own words (rca-sme invariant 11) and the owner's text rule asks for names, not ids; the server already sends it.
2. **Ask 2 (downtime M5): Oldest first with no window — change now?** — Recommended: **not now**; the help says "oldest first" and newest-first is recorded as a backend item, because this phase moves and regroups (a window adds a capability, the order lives in the API) and the asset filter and the stop scope already narrow the list.

#### Doc-code gaps this page touches

| Gap | Effect here | Handling |
|---|---|---|
| rca-sme app model §9: "No maintenance-planner role exists. Work orders: `/master-data/work-orders` (work-order roles)" | The page is for work-order writers and master-data administrators; production engineers and accountants are refused | Gates unchanged (ruling 24) |
| downtime-sme invariant 8 (repair measures by full name) | The page never names the measure it feeds | Help names "Mean active repair time (MTTR)" and keeps "Mean time to restore production" apart (ruling 7) |
| `plans/DECISIONS.md` 2026-11-13 one duration format | Waiting used the long text without the tooltip | `DurationText` (ruling 11) |

No point remains where no option could be recommended.
