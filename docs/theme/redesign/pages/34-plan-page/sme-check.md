### SME & functional check — Plan page (`/planning/plans/:planId`)
Question the page answers: What does this plan's version set as the target of its periods, are those periods right, where does the version stand in approval, and how did the plan change from version to version?
Readers and decisions: leila (production_engineer, prepares the plan) and shirin → check the version's products and target, preview the periods, generate them, submit; reza (manager_approver) and maryam → approve or return a version they did not draft, knowing which version it supersedes and what that does to reconciled periods; sara (production_accountant) → which version is the plan of record of the periods she reconciles, why a plan-change proposal arrived and what changed; farid (reliability_engineer), neda (quality_approver), arman, darya, kamran, bahram → read-only lookup; admin → all of it, including a SuperAdmin self-approval; omid (operator) → the route gate.
Basis: ledger plan (the version's period targets are the plan-ledger targets) · window: the version's validity `[validFrom, validTo)` on the plant clock · revision: plan versions (Draft → Submitted for approval → Approved → Superseded); approved versions are frozen, a change is a new version that supersedes on approval · grain/basis: the unit's (shift or day; declared units with `targetSource = declared` take the OT planned figure, DECISIONS 2026-10-27 D1; one product per period in declared mode, D4). Every target, capacity, total and the Σ match are the server's (preview and generated periods). No money. Checked against the code (files in `what-goes-what-stays.md`), the server rules (`plans/plan-approval.service.ts`, `plan-versions.service.ts`, `plan-content.ts`, `plan-events.ts`) and the before captures (`evidence/pages/34-plan-page/before/`: admin 1440 / 1000 / 390, day and night; reza, sara, leila, farid, neda, omid; `evidence/pages-demo/34-plan-page/before-demo/`: 1440 and 390).

| # | Check | What the screen does | Verdict | Change |
|---|---|---|---|---|
| U1 | Each persona named with the decision | See "Readers and decisions". | pass | — |
| U2 | First screenful answers the question | The version's state, basis, target, window and products come first, under a header that holds a breadcrumb, a description and an action. | fix | Band, then the version card (rulings 1–6). |
| U3 | Every element serves a named reader | Distribution override for the preview (leila), approval controls (reza), history (sara). | pass | — |
| U4 | Work actions where the decision is made, by server role set | "Edit draft" offered on a submitted version (server: drafts only); "Approve" offered before periods are generated (server 409); the own-version reason only as a tooltip. | fix | Disabled with reasons beside them; controls in the Periods and Approval cards (rulings 9, 11). |
| O1 | Question → answer → drill | One unordered row of edit, preview, generate, submit; approval below the preview. | fix | Cards in work order: Version → Periods → Approval → History (ruling 18). |
| O2 | Statement rows in the owner's order | No statement. | pass | Not on this page. |
| O3 | Scope stated once, before the figures | Plan in breadcrumb and h1, unit and version in the description, version again in the section title. | fix | Object band: plan, unit, version, state once (rulings 2, 3). |
| O4 | Hands on; back links keep context | "Period accounting" (header) and the breadcrumb "Plans" (bare list, filters lost). | fix | "Period accounting ↗" and "All plans ↗" with `back` (ruling 2). |
| M1 | Labels match GLOSSARY | "Header target" (a data-structure word), "Product slices", "Slice target" (brief: no "slice"). | fix | "Plan target", "Products", "Product target" (rulings 7, 8). |
| M2 | Unit once per column or heading | "672.00 t" in the summary but "header 672" in the history. | fix | Plan target with its unit in the card; history "plan target 672.00" with the unit rule in the help (rulings 6, 14). |
| M3 | Signs as sent | No signed figure. | pass | Not on this page. |
| M4 | Each figure's basis on screen or in the help | Scenario and author hidden; an approval reason silently replaces the change reason; a declared unit's target source unsaid. | ask | Ask 34.1 (keep both reasons), Ask 34.2 (author, scenario, in force); declared note (ruling 15). |
| M5 | Every percentage names its whole | None. | pass | Not on this page. |
| M6 | Same word, same server field | Preview "Target" = the period target the generation stores; Σ = the server's per-unit totals. | pass | — |
| M7 | Capacity kinds labelled | "Planning capacity" and "Sustained capacity" labelled apart in the preview. | pass | See S6 for declared units. |
| M8 | Dates in plant settings; zone once | Entry format with "(+03:30 Asia/Tehran)" after every date. | fix | Short plant form, zone in the shell (ruling 13). |
| C1 | Everything of today in "what stays" | Actions, dialogs, refusals, figures, preview, history, anchors, test ids: listed. | pass | — |
| C2 | Warnings stay visible | Returned alert, not-generated line, refused generation, preview warnings: visible. What approval does to reconciled periods (plan-change proposals) is said nowhere. | fix | Approval dialog names the superseded version and the proposals (ruling 12); warnings as notes (rulings 9, 10). |
| C3 | Identity checkable | The plan's identity: Σ of the period targets = plan target, compared on the server's decimals. | pass | Kept, as a shared status badge (ruling 10). |
| C4 | Optional rows when non-zero | No statement. | pass | Not on this page. |
| C5 | Export rules and disabled reasons | No export; disabled Approve says why only on hover; Generate gives no reason while busy. | fix | `DisabledReason` beside; "Generating…" (rulings 9, 11). |
| D1 | Every figure links to its rows | "Period accounting" → the grid; preview rows are not stored (no link); earlier versions cannot be opened. | ask | Ask 34.3 (open an earlier version). |
| D2 | The drill keeps the scope | Back to the list drops its filters. | fix | `back` (ruling 2). |
| D3 | A figure without a target says why | Preview rows: "nothing stored" in the summary line. | pass | — |
| D4 | Target total matches its source | Σ against the plan target from the server. | pass | — |
| D5 | Accounting ↔ input links survive | The approval inbox's `#plan-version-<n>` lands on a history row, unmarked; a plan-change proposal on a period cannot show what changed in the plan. | ask | Highlighted landing row (ruling 14); what changed → Ask 34.3. |
| S1 | Incomplete stated once | Preview warnings for unscheduled time, missing rates, excluded shifts. | pass | One warning note (ruling 10). |
| S2 | Provisional / not in force | An open version reads "Draft" or "Submitted for approval"; that version 1 stays in force is said only in the history. | ask | Ask 34.2 (in-force line). |
| S3 | Empty names what is missing | "No product slices.", "No versions yet.", "Periods not generated yet". | fix | "No products." (ruling 8); the rest kept. |
| S4 | Unknown stated with a reason | "—" for approval, replaced version and change reason. | fix | "Not approved", "None", "Not stated" (ruling 14). |
| S5 | Mixed units or currencies | Σ per unit; "(unit unknown)" for a total without one; a plan target without one shared unit reads bare with its note. | pass | Kept (ruling 6). |
| S6 | Declared mode | Declared units: the preview shows Sustained capacity (invariant 14) and nothing says period accounting takes the OT planned figure. | ask | Ask 34.4 (keep, explained); declared note (ruling 15). |
| S7 | Mixed-regime window | Not on this page. | pass | Not on this page. |
| S8 | Loading and errors | Plan error without Retry; header only. | fix | Band stays; Retry; not-found line (ruling 16). |
| R1 | Checked as admin, reza, omid, sara, leila, farid | Before captures (approved version): admin, reza, leila with "Create new version"; sara, farid, neda without; omid gated. Open-version states from the code and tests. | pass | Checked again on screen at build (an open version needs test data, owner's go). |
| R2 | omid: no money, layout reads | Route gate. | pass | Gate eyebrow (page 33 ruling 13). |
| R3 | Submit / approve / return follow the server sets and separation of duties | `canWritePlans` / `canApprovePlans`; `approvalAccess` (own → disabled, SuperAdmin allowed, self-approval badge in history); return needs a reason. | pass | Kept; reasons beside disabled buttons (ruling 11). |
| R4 | Finance inputs not editable from analysis pages | None. | pass | Not on this page. |

#### Owner decisions (one per "ask")

1. **Ask 34.1 (M4): Keep the approval reason apart from the author's change reason?** — Recommended: **yes**, a server field of its own and a history column, because an audit trail keeps each person's statement under their name and the change reason travels into the restatement of reconciled periods; until built, the dialog says the reason replaces it.
2. **Ask 34.2 (M4, S2): Show who drafted the version and when, its scenario, and which approved version stays in force?** — Recommended: **yes**, one head line, because separation of duties is checkable only with the author named, the scenario decides whether the plan drives period accounting, and the version in force is the plan of record.
3. **Ask 34.3 (D1, D5): Let an earlier version open read-only (band version select, `?version=`, "Open" in the history)?** — Recommended: **yes**, because a plan-change proposal on a reconciled period is reviewed against what changed in the plan (pla-sme D5), and the read already exists.
4. **Ask 34.4 (S6): Keep "Sustained capacity" in the preview of a declared unit?** — Recommended: **keep it, explained**, because the preview checks what generation stores and its missing-rate warning points at that column; invariant 14 guards accounting views, and the help says declared accounting does not use it.

No point remains where no option could be recommended.
