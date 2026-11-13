### SME & functional check — Plan form (`/planning/plans/new`, `…/versions/new`, `…/versions/:version/edit`)
Question the page answers: What does this plan (or this version of it) target — for which unit, window, products and basis — and why does it change the approved plan?
Readers and decisions: leila (production_engineer, prepares the plan) and shirin → write a new plan, a new version after an approval, or finish a draft; reza (manager_approver) and maryam → the same when they plan, knowing that a version they save is theirs and needs another approver; admin → all of it; sara (production_accountant), farid (reliability_engineer), neda (quality_approver), arman, darya, kamran, bahram → may open the addresses but cannot save (server `PLAN_WRITERS`); omid (operator) → the route gate.
Basis: ledger plan (the version's targets become the plan-ledger targets once approved and generated) · window: `[validFrom, validTo)` typed on the plant clock and calendar, sent as UTC instants · revision: a plan version (new plan → draft version 1; new version → draft n+1 while version n stays in force; edit → the open draft only) · grain/basis: per unit; declared units keep one product per period (DECISIONS 2026-10-27 D4) and may take the target from OT (D1). The browser checks the request's shape only; targets, period splits, capacities and totals come from the server preview (no default rate). No money. Checked against the code (files in `what-goes-what-stays.md`), the server (`plans/plan-versions.service.ts`, `plan-content.ts`) and the before captures (`evidence/pages/35-plan-form/new/before/`: admin 1440 / 1000 / 390, day and night; reza, sara, leila, farid, neda, omid; `…/new-version/before/` and `…/edit-version/before/`: 1440 and 390).

| # | Check | What the screen does | Verdict | Change |
|---|---|---|---|---|
| U1 | Each persona named with the decision | See "Readers and decisions". | pass | — |
| U2 | First screenful answers the question | A header with breadcrumb and description, a closed "Start from an existing plan", then the fields. | fix | Header, band (version modes), the card's parts (rulings 1–4). |
| U3 | Every element serves a named reader | "Start from an existing plan" serves leila, but lists only the first 200 plans, the oldest, under a hint that says "the most recent". | ask | Ask 35.2 (the shared plan search). |
| U4 | Work actions follow the server role set | sara, farid, neda and read-only roles get an enabled form the server refuses (`FORBIDDEN_ROLE`, `READ_ONLY_ROLE`). | fix | Refusal with who can (ruling 10). |
| O1 | Question → answer → drill | Sections Plan · Targets · Product slices · Manual targets, the change reason inside "Plan". | fix | Parts in work order: Plan · Window · Targets · Products · Manual · Change reason (ruling 4). |
| O2 | Statement rows in the owner's order | No statement. | pass | Not on this page. |
| O3 | Scope stated once | The plan name in breadcrumb, title and a disabled field. | fix | Read-only band in the version modes (ruling 2). |
| O4 | Hands on; back links keep context | Cancel to the bare list or plan page; saving opens the plan page. | fix | `back` from the opener (ruling 14). |
| M1 | Labels match GLOSSARY | "Header target", "slice", "server preview". | fix | "Plan target", "Product", no "server" (ruling 5). |
| M2 | Unit once | Plan target "Quantity in the profile unit" (hint); products' targets in the same unit. | pass | Hint kept (ruling 5). |
| M3 | Signs as sent | Manual targets must be non-negative (validation). | pass | — |
| M4 | Each figure's basis on screen or in the help | That targets come from approved rates and the published calendar is a description with "server"; the declared unit's target source and one-product rule are unsaid. | fix | Help "Targets" and "Declared units" (ruling 3). |
| M5 | Every percentage names its whole | None. | pass | Not on this page. |
| M6 | Same word, same field | "Plan target" = the version's `headerTarget`, the figure page 34 shows. | pass | — |
| M7 | OEE kind labelled | None. | pass | Not on this page. |
| M8 | Dates in plant settings; zone once | Shared plant-format date and time entries (X25); "(exclusive)" in the label. | pass | Hint "The window ends just before this time." (ruling 5). |
| C1 | Everything of today in "what stays" | Fields, ids, defaults, validations, payloads, copy rules, guard, confirmation: listed. | pass | — |
| C2 | Warnings stay visible | Saving a generated draft clears its periods without a word; editing a draft erases its stored change reason; a later draft's reason is optional. | ask | Warning note (ruling 12); prefill (ruling 13); required on later drafts → Ask 35.3. |
| C3 | Identity checkable | The Σ check runs in the preview on the plan page (help says so). | pass | Help (ruling 3). |
| C4 | Optional rows when non-zero | No statement. | pass | Not on this page. |
| C5 | Export rules and disabled reasons | Name, Scenario, "Copy into this plan", "Remove slice 1" disabled without a reason. | fix | Band for Name and Scenario; reasons (rulings 2, 6, 7, 9). |
| D1 | Every figure links to its rows | A form: no figures to drill. | pass | Not on this page. |
| D2 | The drill keeps the scope | Cancel loses the list's filters. | fix | `back` (ruling 14). |
| D3 | A figure without a target says why | Not on this page. | pass | Not on this page. |
| D4 | Target total matches its source | Plan target vs product targets: "A quantity plan needs a plan target (or a target on every product)"; totals checked by the server. | pass | — |
| D5 | Accounting ↔ input links | The change reason travels with the restatement message (`plan-events.ts`). | pass | See C2 and page 34 Ask 34.1. |
| S1 | Incomplete stated once | Not on this page. | pass | Not on this page. |
| S2 | Not in force | The new-version confirmation says version 1 stays in force until the new one is approved. | pass | Kept (ruling 15). |
| S3 | Empty names what is missing | No plan to copy: an empty select. | fix | The plan search says "No plans to copy yet." (ruling 6). |
| S4 | Unknown stated | Not on this page. | pass | Not on this page. |
| S5 | Mixed units | Products with different profile units are refused by the server's preview (`MIXED_UOM`). | pass | Not on this page. |
| S6 | Declared mode | One product per period and the OT target source unsaid. | fix | Help (ruling 3). |
| S7 | Mixed-regime window | Not on this page. | pass | Not on this page. |
| S8 | Loading and errors | Skeleton and error in version modes; the edit address of a submitted, approved or superseded version and the new-version address while one is open open a form the server refuses. | ask | Ask 35.1 (notice in place). |
| R1 | Checked as admin, reza, omid, sara, leila, farid | Before captures: admin, reza, leila and also sara, farid, neda get the form; omid gated. | pass | Checked again on screen at build. |
| R2 | omid: no money, layout reads | Route gate. | pass | Gate eyebrow (page 33 ruling 13). |
| R3 | Separation of duties | The saver becomes the version's author (`createdBy`), who cannot approve it; said nowhere on the form. | fix | Help "What saving does" (ruling 3). |
| R4 | Finance inputs not editable here | No rates or prices on the form (rates come from approved profiles). | pass | — |

#### Owner decisions (one per "ask")

1. **Ask 35.1 (S8): What should the edit address of a frozen or submitted version, and the new-version address while a version is open, show?** — Recommended: **a notice in place with the right link**, because the owner chose a note over a redirect for Period accounting (D17), and a form the server will refuse should not open.
2. **Ask 35.2 (U3): Replace the copy list (the oldest 200 plans, hint saying "most recent") with the shared plan search over every plan?** — Recommended: **yes**, page 9's search field, because the previous period's plan is the usual source and page 9 already loads every plan on demand.
3. **Ask 35.3 (C2): Keep the change reason required when a draft of version 2 or later is edited?** — Recommended: **yes**, prefilled with the stored reason, because it is the audit record of why the approved plan changes (QA P-3) and travels with the restatement.

No point remains where no option could be recommended.
