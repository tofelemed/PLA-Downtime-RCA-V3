### SME & functional check — Pending approvals (`/approvals`)

Question the page answers: Which records wait for my decision in this plant, oldest first, what changes in each, and can I decide it now — here, or on its approval page?

Readers and decisions (pla-sme `references/personas.md`):
- **reza** (manager_approver): approve or return plans; approve or retire master-data versions; approve or reject actuals adjustments, loss accounting and rules; open period reviews, change proposals, RCA closures and month materiality; decide duplicate stops (as an event writer).
- **sara** (production_accountant): source priority, source status rules, loss accounting, period reviews, change proposals, month materiality.
- **kamran** (finance_approver; not captured): valuation rates, FX, demand statuses, valuation policies, restatement postings, month finance sign-off and lock.
- **neda** (quality_approver): quality dispositions. **arman** (metrology_approver): uncertainty budgets.
- **leila, farid, omid** (event writers): duplicate stops only.
- **admin** (SuperAdmin): every record. It may decide its own requests (owner 2026-10-16), and the record then shows "Self-approved (SuperAdmin)".
- **shirin** (production_engineer, coding verifier) reaches the page through duplicate stops, as leila. **darya** (finance_maintainer), **mina** and **bahram** never reach it: their roles decide no inbox kind (`APPROVAL_DECIDERS`).

Basis:
- ledger none (the list shows changed values, not accounting figures);
- window: every pending record of the plant, no date window;
- revision: the pending record as it is now;
- grain / basis: each record's own (a period review is one period revision; HDPE-TRAIN days, declared; demo plant shifts, computed).

Request: `GET /v2/approval-inbox` (keyset, 20 per page, oldest first, `asOf`; role and unit scope, separation-of-duties actions and reasons, headlines per kind in one batch). Money only in the headlines of finance and change-proposal rows, which only money roles see.

Checked against:
- the code (files in `what-goes-what-stays.md`);
- the before captures: `evidence/pages/41-pending-approvals/before/` (admin 1440 / 1000 / 390, day and night; reza, sara, leila, farid, neda, omid) and `evidence/pages-demo/41-pending-approvals/before-demo/` (the demo manager, 1440 and 390).

| # | Check | What the screen does | Verdict | Change |
|---|---|---|---|---|
| U1 | Each persona named with the decision | See "Readers and decisions". | pass | — |
| U2 | First screenful answers the question | The rows sit under one filter line. But the header count ("5" for reza) counts only what he can decide, and the page opens on every record of his roles, his own requests included. | ask | Ask 41.1 → open on "Only what I can decide" (ruling 4). |
| U3 | Every element serves a reader | Group counts "(5)" count one loaded page; "Review & decide" repeats the title link; State repeats the group in every row; the dialog's raw record dump shows ids and key names. | fix / ask | Counts go (ruling 5); the title is the one link (ruling 9); State once per group (ruling 6); the dump → Ask 42.2. |
| U4 | Work actions where the decision is made, by role set | Quick decisions come from the row's server actions, each with a confirm dialog. Review-form workflows are decided on page 42. | pass | Kept; outline buttons, destructive apart (ruling 10). |
| O1 | Question → answer → drill | Groups → rows → approval page → record's own page. | pass | Kept. |
| O2 | Statement rows in the owner's order | No statement. | pass | Not on this page. |
| O3 | Scope stated once, before what it governs | Workflow and switch sit above the rows, but labelled; the switch is not in the URL. | fix | The band; the switch in the URL (rulings 2, 4). |
| O4 | Work order; back links keep context | "Period preparation & escalations" → My work. Page 42 returns to a bare `/approvals`, losing the workflow and page. | fix | "My work ↗" (ruling 3); `?back=` (ruling 18). My work links back (Ask 36.3). |
| M1 | Labels match GLOSSARY | "Stale" for a revision whose inputs changed, against the app's "In review (inputs changed)". | fix | Shared workflow words (ruling 7). |
| M2 | Unit once, currency named | Headlines carry their unit ("t", "t/h") and currency. | pass | — |
| M3 | Signs as sent | Values as sent; no derived sign. | pass | — |
| M4 | Each figure's basis on screen or in help | The headline's basis (against the approved version, or the leading value without one) is said nowhere on the list. | fix | The help's "What it shows" and page 42's What changes (ruling 16). |
| M5 | Percentages name their whole | None. | pass | Not on this page. |
| M6 | Same word, same figure | "Attributed" in change-proposal headlines is the proposal's attributed loss of the period, the server's figure (`review-changes.ts`). | pass | — |
| M7 | OEE kind labelled | None. | pass | Not on this page. |
| M8 | Plant dates, digits; zone once | "2026-10-18 19:39"; "(+03:30 Asia/Tehran)" per headline; "15.00 t → 56.0667 t". | fix | Short plant form, zone once, one digit count per change (rulings 13, 14). |
| C1 | Everything of today in "what stays" | Request, filters, groups, every row fact, every quick decision and dialog rule, workspace links, pager, states, Refresh. | pass | — |
| C2 | Warnings stay visible | The blocked reason stays on the row. The stale-record guard stays in the dialog. "In review (inputs changed)" (warning) replaces the grey "Stale". | pass | Ruling 7. |
| C3 | Identity checkable | No statement. | pass | Not on this page. |
| C4 | Optional rows when non-zero | No statement. | pass | Not on this page. |
| C5 | Export rules kept | No export. | pass | Not on this page. |
| D1 | Every row links its record | The title opens the approval page; the workspace link opens the record's own page at the item. Loss accounting's workspace link is the approval page itself. | fix | One title link; destination names; no self-link for loss accounting (rulings 9, 11). |
| D2 | Drill keeps scope | The approval page does not keep the inbox's filters. | fix | `?back=` (ruling 18). |
| D3 | A figure without a target says why | Every row has a target. | pass | — |
| D4 | Target total matches the source | The header and sidebar count (decidable) ≠ the page's default list (all). | ask | Ask 41.1. |
| D5 | Event ↔ accounting links survive | Duplicate stops → "Event ↗" (the kept stop, `?tab=related#stop-merge-…`); period kinds → their period sections. | pass | Kept, renamed (ruling 11). |
| S1 | Incomplete said once | No totals; the page counts go (U3). | pass | — |
| S2 | Provisional marker rules | No accounting figures. | pass | Not on this page. |
| S3 | Empty names what is missing | Two texts by switch. The second sends the reader to User management, which approvers cannot open. | fix | The reason only, with the workflow when chosen (ruling 17). |
| S4 | Unknown stated with a reason | A headline side with no value reads "—". | fix | "Not set" (ruling 14). |
| S5 | No cross-unit totals | No totals. | pass | Not on this page. |
| S6 | Declared mode | Nothing differs; HDPE-TRAIN's restatements and proposals list like the demo's. | pass | — |
| S7 | Mixed regime keeps row wording | Each period title keeps its own day or shift. A day period review would end in " · " (code read). | fix | `approvalTitleText` drops the trailing separator (ruling 9); backend flag. |
| S8 | Loading and errors: one Retry per request | One request, one error with Retry. "Refresh" silently disabled while refreshing. | fix | Inside the card; "Refreshing…" (rulings 5, 20). |
| R1 | Checked as admin, reza, omid, sara, leila, farid | Captures for all, plus neda; the demo manager. | pass | kamran's finance rows checked at build with test data only with the owner's go. |
| R2 | omid: no money, layout reads | Duplicate stops only; no money; the same layout. | pass | — |
| R3 | Approve follows role sets and separation of duties | The server's actions and reasons; own requests offer Retire only (drafts) or nothing; "Only what I can decide" mirrors the requester rule in SQL. | pass | Kept; the help states the rules (ruling 16). |
| R4 | Finance inputs not editable here | FX, valuation rates and policies are approved or retired here by finance approvers (their approval workflow), never edited. | pass | — |

#### Owner decisions (one per "ask")

1. **Ask 41.1 (U2, D4): Which records should the page open on?** — Recommended: **"Only what I can decide" on by default, off in the URL as `?decidable=0`**, because the count a reader clicks must be the list they get (pla-sme D4), and an inbox answers "what waits for my decision".
2. **Ask 42.2 (U3, shared with page 42): the raw record dump in the quick decision dialog.** — Recommended: **show What changes (the server's named fields) instead**, because the dump prints ids and key names, and repeats what the change table states with names.

#### Doc-code gaps this page touches

| Gap | Effect here | Handling |
|---|---|---|
| Guide §1 says separation of duties "also applies to SuperAdmin"; owner 2026-10-16 exempts SuperAdmin, with the self-decision flag (DECISIONS) | admin sees and may decide its own requests | The code is the behaviour; the help says it (ruling 16). The guide is out of date: flagged, not changed here |
| DECISIONS 2026-10-19: the Dashboard tile opens the single record when one waits (`pendingApprovalsHref`) | No product code calls `pendingApprovalsHref` today | Kept; page 39 decides the tile (ruling 23) |
| Page 37 (month close coverage for declared units, D21) | The inbox has no period count; month steps appear when the month reaches them | Nothing counted here; no rule to follow |
| `approval-workflows.ts`: loss accounting's `reviewHref` is the approval page | A workspace link to itself | No link (ruling 11); backend flag |

No point remains where no option could be recommended.
