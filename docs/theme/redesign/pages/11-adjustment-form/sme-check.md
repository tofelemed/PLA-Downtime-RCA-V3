### SME & functional check — Propose an actuals adjustment (`/plans/:planId/periods/:periodId/adjustments/new`)
Question the page answers: Which correction of one product's measured actuals in this period do I propose, how much and in which direction, on what basis and evidence, for a manager approver who is not me to decide?

Readers and decisions:
- leila / shirin (production_engineer): propose a correction after a weighbridge recount, a lab result or a found counter fault.
- sara (production_accountant): propose a correction found while reconciling the period (she never approves adjustments).
- reza / maryam (manager_approver): propose; they decide other people's adjustments on the period page (page 10), never their own.
- admin (SuperAdmin): proposes; may decide its own later (separation of duties bypassed and recorded).
- farid, neda, mina, arman, darya, kamran, bahram, omid, viewer: no button on the period page; a typed URL gives the no-access state. The approver reads the proposal on the period page, not here.

Basis: ledger **not applicable** (actuals are inputs to both ledgers; nothing is valued or attributed here) · window = the period `[utcStart, utcEnd)`, one unit, one product slice; the optional measurement window lies inside the slice (half-open) · revision **none** (an adjustment has its own workflow: proposed → approved or rejected; approval requests a recalculation that the period's next run picks up) · grain/basis = the period's own run (HDPE-TRAIN: day + declared, so the statement's actual is the OT actual of the production loss event; `declared-ledger.ts` `actualOf`).

Checked against code only: `adjustments/propose-adjustment-page.tsx`, `adjustments/adjustment-form.tsx`, `adjustments/adjustments-section.tsx`, `adjustments/adjustment-actions.tsx`, `model/adjustment-form.ts`, `model/actuals-labels.ts`, `hooks/use-adjustment-commands.ts`, `ux-kit/form-field.tsx`, `decimal-input.tsx`, `date-inputs/date-time-input.tsx`, `errors/friendly-error-alert.tsx`, `errors/describe-error.ts`, `errors/messages-accounting.ts`, `errors/messages-common.ts`, `use-unsaved-changes-guard.ts`, `page-layout/header-trail.tsx`, `route-trail.ts`, `auth/server-role-sets.ts`, `auth/capabilities.ts`; server `v2/periods/actuals-adjustments-v2.controller.ts`, `period-v2.dto.ts`, `period-roles.ts`, `periods/actuals-adjustments.service.ts`, `periods/adjustment-guard.ts`, `domain/actuals/period/adjustment-check.ts`, `domain/actuals/period/slice-actuals.ts` (`applyAdjustments`), `domain/accounting/declared-ledger.ts`; baseline `evidence/baseline/light-1440/plans__planId__periods__periodId__adjustments__new.png` (admin, 10 Nov, 29 Oct day period). The app was not run, so R1 is a code read.

pla-sme applies (actuals of a period, separation of duties, declared basis). downtime-sme: no stops, codes or durations on this page; nothing to check. rca-sme: nothing on this page. An "ask" row is resolved by D12 with the recommended answer and marked **Ruling (D12)**. Ruling numbers refer to `what-goes-what-stays.md`.

#### Table — pla-sme (§6)

| # | Check | What the screen does | Verdict | Change |
|---|---|---|---|---|
| U1 | Personas named with decision | See "Readers and decisions". | pass | — |
| U2 | First screenful answers the question | Today the first field is at about 200 px, the whole form fits at 1440 × 1024 (baseline). Proposal: header, band, the declared note, then the card; the first field at about 300 px, the buttons at about 840 px, still inside the first screen. | pass | Rulings 1, 2, 4, 6. |
| U3 | Every element serves a named reader | Every field serves the proposer and, on the period page, the approver. Missing for the proposer: the figure being corrected (the product's current actuals), which the period page shows one step back. | ask | **Ruling (D12)**: see Ask 3 — not added (ruling 15). |
| U4 | Work actions where the decision is made, role-correct | "Propose adjustment" ends the form; it posts to `PERIOD_WRITERS`; the period page shows the entry button only to `canWritePeriods`; approval stays with the row on the period page (`ADJUSTMENT_APPROVERS`). Kept. | pass | — |
| O1 | Question → answer → drill | Form order: object (band) → what changes → why → when it was measured → submit. Today the reason and evidence sit between the change and the optional window in two crossed columns. | fix | Titled parts in that order (ruling 6). |
| O2 | Statement rows in owner's order | No statement on this page. | pass | Not on this page. |
| O3 | Scope stated once, before the figures | The period is stated once, in the description, as two instants each with the zone; the unit is not named anywhere on the page. | ask | **Ruling (D12)**: see Ask 1. Band = the period read-only "29 Oct · Day" and the unit name (ruling 2); the window as the product's time in the Measurement window part (ruling 9). |
| O4 | Hands on in work order; back links keep context | Cancel and saving return to Actuals & quality with the period page's query (`view`, `ledger`); the navigation state (event origin, grid filters) is dropped, so page 10's exits forget "Back to the event". No feedback where the new row is. | ask / fix | Fix: state passed in and handed back (ruling 12). **Ruling (D12)**: see Ask 4 — the return lands on the new row `#adjustment-<id>`. No foot strip: one question (ruling 16). |
| M1 | Labels match GLOSSARY and statement labels | "Corrects": Gross output, Good output, Rejects, Rework; "Basis": Measured, Estimated; "Change". Same words as the period page's adjustments table and the Actuals card. "Adjustment" here is an actuals correction, never the statement's "Tolerance adjustment" or a loss-line "Adjust" decision; the title says "actuals adjustment". | pass | — |
| M2 | Unit once per heading; currency named | The unit in every product option and again in "Change (t)". No money. | fix | Unit once, in "Change (t)", following the chosen product (ruling 8). |
| M3 | Signs as the server sends them | The change is typed signed (negative lowers the figure), sent as typed text; no abs() or clamping; zero refused on both sides. Kept. | pass | Sign rule in the placeholder, the error and the help (rulings 5, 7). |
| M4 | Basis on screen or in the dialog | What an approved adjustment changes is said nowhere: a separate component of the actuals, a recalculation after approval, raw data unchanged, rework never good output (SME E3), gross corrections only move good on gross-measured actuals; on declared periods the statement takes the OT actual. | fix / ask | Help "What it does", "Fields", "Declared periods" (ruling 5); declared note on screen (Ask 2, ruling 4). |
| M5 | Every percentage names its whole | No percentage. | pass | Not on this page. |
| M6 | Same word, same server field | "Change" is the proposal's `quantity` (the period page's column "Change" shows the same field). "Good output" / "Gross output" / "Rejects" are the actuals components (`good`, `gross`, `reject`), not the statement's "Actual good production" row, which on declared periods is the OT actual. | pass | The declared note and help separate the two (ruling 4). |
| M7 | OEE kind / availability scope | None. | pass | Not on this page. |
| M8 | Dates and digits follow plant settings | Inputs in the plant calendar, digits and zone; the description prints "2026-10-29 00:00 (+03:30 Asia/Tehran)" for each end. | fix | Short form, zone once (ruling 14). |
| C1 | Everything of today is in "what stays" | Every field, default, id, validation message, required marker, both buttons, the guard, the payload, the states. Two texts move into the help (the approver sentence, the label examples); the breadcrumb leaves (its link duplicated Cancel). | pass | Rulings 1, 5, 7, 17. |
| C2 | Warnings stay visible | Field errors under their fields; the server's refusal in an alert (its reason hidden by a fixed title today); no declared-basis warning. | fix / ask | Reason as the title (ruling 11); declared note (Ask 2, ruling 4). |
| C3 | Identity checkable | No statement. | pass | Not on this page. |
| C4 | Optional rows when non-zero | No statement. | pass | Not on this page. |
| C5 | Export rules and disabled reasons kept | No export. Disabled reasons: the submit while sending (none today), the time field (none today). | fix | "Proposing…"; "No product in this period to adjust."; "Choose the date first" (rulings 9, 10). |
| D1 | Every KPI, tile, bar, row drills | No figure on the page. | pass | Not on this page. |
| D2 | Drills keep the scope | The return keeps the period page's query; Cancel too. | pass | Plus the navigation state (ruling 12). |
| D3 | A figure without a target says why | No figure. | pass | Not on this page. |
| D4 | Target total matches the source basis | No total. | pass | Not on this page. |
| D5 | Event ↔ accounting links survive | A period opened from an event loses "Back to the event" after a round trip through the form. | fix | Navigation state handed back (ruling 12). |
| S1 | Incomplete: share and periods left out, once | No total. | pass | Not on this page. |
| S2 | Provisional marker rules | No accounting figure; the proposal itself is "Waiting for approval" on the period page. | pass | Not on this page. |
| S3 | Empty names what is missing | A period without a product slice shows an empty Product list and only "Choose the product" on submit. | fix | Submit disabled with "No product in this period to adjust." (ruling 10). |
| S4 | Unknown is stated | Product names fall back to "Unknown product" (resolver). Kept. | pass | — |
| S5 | Mixed units / currencies | Each slice keeps its unit; the Change label follows the chosen product; no cross total. | pass | Ruling 8. |
| S6 | Declared mode | On a declared period an approved adjustment does not move the statement's actual good production (OT actual first, `declared-ledger.ts` `actualOf`); the form says nothing. | ask | **Ruling (D12)**: see Ask 2 — one warning note on declared periods, detail in the help (rulings 4, 5). |
| S7 | Mixed-regime window | One period, one regime (its own run's `lossBasis`, not the policy in force). | pass | Ruling 4 reads the period's own basis. |
| S8 | Loading keeps labels; one error per request with Retry | Loading: skeleton under the header. Period error: the shared error, no Retry; the declared read must not add a second error. | fix | Band skeleton; Retry; 404 → "Back to Period accounting"; the declared read fails silently (no note) (rulings 4, 13). |
| R1 | Checked as admin, reza, omid, sara, leila, farid (+ darya / kamran) | Code read per role (map, "By role"): admin, reza, sara, leila get the form; omid and farid get the no-access state; darya / kamran: no money on this page, no-access state. Live check at build on HDPE-TRAIN. | pass | Live check at build. |
| R2 | omid: no money, layout reads without it | No money on the page; omid sees the no-access state with "Actuals & quality ↗" at the band end. | pass | Ruling 3. |
| R3 | Approve / certify / submit follow role sets | Propose follows `PERIOD_WRITERS`; but the no-access text names only engineers and manager approvers, leaving production accountants out. Separation of duties is enforced at approval (period page) and stated nowhere on the form. | fix | Role words of the server set (ruling 13); "Who decides" in the help (ruling 5). |
| R4 | Finance inputs not editable from analysis pages | No finance input. | pass | Not on this page. |

#### Owner decisions (one per "ask"), resolved by D12

1. **O3 — Name the unit on the form?** (today only the period's two instants are shown) — Recommended: **yes**, once, in the band after the read-only period ("29 Oct · Day · HDPE Extruder 1"), because a correction names its object (a period is one unit × one day or shift) and page 10's band shows the same words in the same place. **Ruling (D12)**: taken (ruling 2).
2. **S6 — Say on screen that a declared period's statement takes its actual from the production loss event?** — Recommended: **yes**, one warning note under the band on periods whose own run is declared, the fallback rule in the help, because the proposer would otherwise expect the shortfall to move (invariants 1, 19; `actualOf`). **Ruling (D12)**: taken (ruling 4).
3. **U3 — Show the product's current actuals on the form?** — Recommended: **no**, because the Actuals card stands directly above "Propose adjustment" on the period page (page 10 ruling 20), the server refuses impossible results and now says why (ruling 11), and the owner's rule is to add nothing that the reader already has one step back. **Ruling (D12)**: taken (ruling 15).
4. **O4 — Return to the new row?** — Recommended: **yes**, `…/actuals<query>#adjustment-<id>` with the period page's navigation state, because the proposer needs to see the proposal landed (state "Waiting for approval") and the existing anchor and highlight do it without a toast or any new element (D5, G07). **Ruling (D12)**: taken (ruling 12).

#### SME notes for the period page and the backend (no change on this page)

- **Separation of duties** holds: author ≠ approver (server 403 `SEPARATION_OF_DUTIES`, a table CHECK; SuperAdmin override recorded). The form states it in "Who decides".
- **Governed manual actuals (ACT06)**: reason and evidence required, raw data never change, the adjustment is its own component of the next actuals run. Kept and stated in the help.
- **Basis "Estimated"**: recorded with the adjustment and shown to the approver; it does not change how the quantity is applied (`applyAdjustments`). Help says only that.
- **Declared periods**: whether adjustments should be offered there at all, or the user sent to correct the production loss event's declared figures, is a product decision (`build-tasks.md`, out of scope). The note of ruling 4 is the screen's honest answer meanwhile.
- **Month state**: the propose call does not check whether the period's month is closing or locked, and the form shows no month-lock note; SME R4 routes corrections of approved periods in a closing or locked month through a correction proposal. Flagged for the backend (`build-tasks.md`).
- **Lengths**: the server caps reason and evidence at 2000 characters; the form has no limit. With ruling 11 the server's field message names the form's field. Nothing added.
