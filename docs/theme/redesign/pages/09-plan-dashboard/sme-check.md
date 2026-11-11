### SME & functional check — Period accounting: plan dashboard (`/period-accounting` → `/plans/:planId`)
Question the page answers: For the periods of this plan, where does each one stand — its plan-ledger figures (target, actual, gap, attributed, unaccounted and the balance state), the quality of its inputs, its workflow state and its deadline — and which period must I open next?

Readers and decisions:
- sara (production_accountant): which balances are not closed (Unaccounted, Over-accounted, Conflict) and which periods are in review for her approval; she opens the period to review, approve or reject (never her own work).
- reza (manager_approver): which periods are overdue or escalated to him; whether every shift of a day is approved before he certifies the day (period page) and before he closes month quantities ("Next: Month close →").
- leila / shirin (production_engineer): which periods are draft or "In review (inputs changed)" and must be submitted or recomputed, and whether the actuals are covered.
- neda (quality_approver): which periods show missing or estimated actuals (Data quality), to open their Actuals & quality section for lot dispositions.
- mina (integration_admin), arman (metrology_approver): where actuals are partly measured or missing.
- farid (reliability_engineer), darya / kamran (finance): read only; farid opens periods with large attributed loss to reach their loss lines and events, finance checks that the month's periods are approved before the financial close. No money is on the page.
- omid (operator): cannot open the page (route gate `canViewAnalysis`; no sidebar entry). He reaches a period's Actuals & quality only from other pages.

Basis: ledger **plan** (the grid has no capacity figures) · window = the plan version's validity `[validFrom, validTo)`, periods overlapping it (server overlap semantics); "Go to date" starts the window at 00:00 plant time of that date · revision = **current** (the open revision, draft or in review, else the approved one; DECISIONS 2026-10-10 "3.5 Period grid"), option "Approved revision only" · grain/basis = each row its own run's regime (shift or day, computed or declared); the header wording ("Declared (OT)", the declared note, "one plant day") only when every listed row shares it (`listRegime`).

Checked against code only: `plan-dashboard-page.tsx`, `components/period-grid.tsx`, `period-grid-columns.tsx`, `period-grid-filters.tsx`, `plan-summary.tsx`, `sla/sla-badges.tsx`, `model/period-grid-params.ts`, `grid-notes.ts`, `period-row-label.ts`, `period-regime.ts`, `display.ts`, `sla-labels.ts`, `shell/period-accounting/*`, `auth/navigation-items.ts`, `app/routes/route-gates.ts`, server `v2/period-overview/period-summary.view.ts`, `domain/reconciliation/reconcile.ts`, `v2/loss-statement/loss-statement.ts`; baseline screenshot `evidence/baseline/light-1440/plans__planId.png` (admin, 10 Nov). The app was not run, so R1 is a code read.

Only pla-sme applies: the page shows no stop, cause or investigation (stops, coding and the stops cross-check are on the period page), so downtime-sme and rca-sme have nothing to check. An "ask" row is resolved by D12 with the recommended answer and marked **Ruling (D12)**. Ruling numbers refer to `what-goes-what-stays.md`.

#### Table A — pla-sme (§6)

| # | Check | What the screen does | Verdict | Change |
|---|---|---|---|---|
| U1 | Personas named with decision | See "Readers and decisions". | pass | — |
| U2 | First screenful answers the question | Today: header, tabs, then a card whose first 80 px are four labelled filters before the first row. Proposal: header, band (plan, version, filters), then the grid's rows at once; at 1440 the three HDPE-TRAIN rows and a 20-row page start in the first screenful. | pass | Rulings 7, 8 (tabs go, filters into the band). |
| U3 | Every element serves a named reader | Target / Actual / Gap / Attributed / Unaccounted serve sara and leila; Data quality serves neda, mina, arman; Inputs serves leila; Workflow and Due serve reza and sara; Calculated serves sara (fresh figures). The Plan tab's facts serve everyone opening a plan (which plan, which version, which window). | pass | — |
| U4 | Work actions where the decision is made, role-correct | No submit, approve, certify or export on this page; they sit on the period page (page 10) behind `PERIOD_WRITERS`, `REVISION_APPROVERS`, `DAY_CERTIFIERS`. The row opens that page. | pass | — |
| O1 | Question → answer → drill | Band (scope) → rows → row opens the period. No headline figures exist today and none are added. | pass | — |
| O2 | Statement rows in owner's order | Not a statement, but the grid's columns follow its order: planned (Target), actual, shortfall (Gap), net (Attributed), Unaccounted. Kept. | pass | — |
| O3 | Scope stated once, before the figures | Today the plan name sits in the breadcrumb and the h1, the version in the meta line and again in the Plan tab title, and the filters inside the card. There is no way to change the plan on the page. | ask | **Ruling (D12)**: see Ask 1. Band = plan selector with ‹ › steppers, version + state, the four filters; plan name and version said once (rulings 1, 3, 4, 6, 8). |
| O4 | Hands on in work order; back links keep context | No foot strip and no forward link. A row opens the period without the grid's filters, so Back returns to the unfiltered grid. | ask / fix | **Ruling (D12)**: see Ask 2 ("Next: Month close →", ruling 20). Fix: the row hands the grid's search to the period page in the navigation state (ruling 19; page 10 reads it). |
| M1 | Labels match GLOSSARY and statement labels | "Gap" (GLOSSARY: target − actual), "Unaccounted" (GLOSSARY), workflow words from `GRID_WORKFLOW_LABELS`, residual words from `RESIDUAL_LABELS`. No "Total loss", "Residual" or "Unexplained". | pass | — |
| M2 | Unit once per heading; currency named | "224.00 t" in every figure cell, five columns per row. No money. Rows of one period never mix units (the server returns null with `uom_mixed`). | fix | Unit in the headings while every row on the page has one unit; per cell otherwise (ruling 11; invariant 13). |
| M3 | Signs as the server sends them | Gap and Unaccounted are printed signed through `formatDecimal`; no `abs()` or clamping. Kept. | pass | — |
| M4 | Basis on screen or in the dialog | The ⓘ says "Plan ledger …" only; the revision rule sits in a long option text; the window is only in the hidden Plan tab. | fix | One help dialog (D10) with the plan ledger, the revision rule, the window, the regime and the time zone (ruling 10); the window also in the foot strip (ruling 20). |
| M5 | Every percentage names its whole | "100 % covered" names no whole. It is the server's lowest coverage ratio of the period's product slices. | fix | The help's "Figures" names it: the lowest share of a product slice's time with measured actuals (ruling 10). |
| M6 | Same word, same server field | "Attributed" in the grid is `plan.attributed` (`reconcile.ts`: candidates and lines after recovery, **bridge lines included**); the statement's "Net accounted loss" leaves bridges out and adds them to "Tolerance adjustment" (`loss-statement.ts`). Different words already, so no clash; renaming it "Net accounted" would create one. "Unaccounted" is the same residual on both. | pass | Keep "Attributed"; the help says how it maps to the statement (ruling 16). |
| M7 | OEE kind / availability scope | No OEE or availability on this page. | pass | Not on this page. |
| M8 | Dates and digits follow plant settings | Period "2026-10-17 · A" (plant date format, here ISO), Due "2026-10-18 06:00", Calculated "2026-10-18 19:39 (+03:30 Asia/Tehran)" with the zone on every row. | fix | "17 Oct · A", "18 Oct 06:00", "18 Oct 19:39" from the plant calendar and digits (`formatShortDate` / `formatShortDateTime`), year when the plan window crosses a year, zone once in the shell (ruling 15). |
| C1 | Everything of today is in "what stays" | Every column, filter, option, URL parameter, empty and error text, row link, the Plan tab's facts and link, the back target and every test id are listed in "What stays" or moved ("What goes", "What moves"). "Plan periods generated." is dropped only when rows show it; "not generated yet" stays as the empty state. | pass | Rulings 7, 9, 20. |
| C2 | Warnings stay visible | Blocking residual states (red text today) become danger badges; "In review (inputs changed)" stays a warning badge; Overdue stays a danger badge; the plan version state moves from the meta line into the band (top of the page); the outside-plan notice stays under the filters. Declared flags and identity mismatch were never on the grid (they are on the period page) and are not added. | pass | Rulings 6, 12, 13. |
| C3 | Identity checkable | The grid shows Gap, Attributed and Unaccounted but not the tolerance adjustment, so Gap = Attributed + Tolerance adjustment + Unaccounted cannot be checked from the row when the adjustment is non-zero. Adding a column adds a figure. | ask | **Ruling (D12)**: see Ask 3. No column; the identity in the help's "How the figures fit together"; the period page's statement shows every term (ruling 17). |
| C4 | Optional rows when non-zero | No statement rows on this page. | pass | Not on this page. |
| C5 | Export rules and disabled reasons kept | No export on this page (period exports are on the period page's History & exports). The disabled steppers say why (ruling 4). | pass | — |
| D1 | Every KPI, tile, bar, row drills | Every row opens its period page (click, Enter, accessible name "Open period …"). No tiles or bars. | pass | — |
| D2 | Drills keep the scope | The row link drops the grid's revision choice: with "Approved revision only" the period page opens on the current revision (defect 4). | fix | `?view=approved` carried while the grid shows approved figures (ruling 19). |
| D3 | A figure without a target says why | Every row has a target. | pass | — |
| D4 | Target total matches the source basis or the difference is stated | Same revision → same figures on the period page; today not guaranteed (D2). The grid's Attributed vs the statement's Net accounted differ by bridges. | fix | Ruling 19 (same revision); the help states the bridge difference (ruling 16). |
| D5 | Event ↔ accounting links survive | Not on this page; the period page keeps "View accounting", `focus=` and `source=event:`. | pass | Not on this page. |
| S1 | Incomplete: share and periods left out, once | No totals on the page; every period of the window is a row ("Not calculated" rows included). | pass | Not on this page. |
| S2 | Provisional marker rules | Each row's Workflow badge (Draft, In review, In review (inputs changed), Approved, Not calculated) marks its own revision; with "Current revision" drafts are included by default, as the PLA rule wants. No card-level badge today (`GRID_LOOK.provisional = false`). | pass | Kept; the per-row badge is the marker (ruling 21). |
| S3 | Empty names what is missing | "No production periods match these filters." / "No production periods in the plan window yet: generate and approve the plan first." Kept; when the plan's periods were never generated the empty state says so (it was a hidden Plan tab line). | pass | Ruling 7. |
| S4 | Unknown is stated | Missing figures read "—", Actual reads "no actuals", the state "Not computable"; the reason (no target, no actuals, units differ, no run) is nowhere on screen. | fix | The help's "When figures are missing" gives each reason; cells keep "—" (ruling 18; invariant 10). |
| S5 | Mixed units / currencies | A period whose slices have different units has every figure null (`uom_mixed`); rows of different units keep their own unit per cell; no total. | pass | Ruling 11 keeps per-cell units when rows differ. |
| S6 | Declared mode | "Declared (OT)" header and the declared note only when every listed row is declared; "Day" rows; no capacity figure on the grid. The stops cross-check and recovery shares are on the period page. | pass | Declared note moves into the help (ruling 10). |
| S7 | Mixed-regime window | Each row keeps "Day" or its shift name; the header falls back to "Inputs" when rows mix (`declared-mode.test.tsx` covers it). | pass | — |
| S8 | Loading keeps labels; one error per request with Retry | Grid: skeleton, error with Retry. Plan: error **without Retry** (defect 1), and the whole page is replaced, so the user cannot pick another plan. | fix | Retry on the plan error; the band stays above loading and error (ruling 5). |
| R1 | Checked as admin, reza, omid, sara, leila, farid (+ darya / kamran) | Code read only. Every analysis role sees the same page; omid gets the route gate. | pass | Live check at build on HDPE-TRAIN. |
| R2 | omid: no money, layout reads without it | omid cannot open the page; no money on it for anyone. | pass | Not on this page. |
| R3 | Approve / certify / submit follow role sets | Not on this page (period page). The Due column shows the server's stage and escalation target, not a client guess. | pass | Not on this page. |
| R4 | Finance inputs not editable | Not on this page. The plan itself is edited on its own page ("Plan ↗"), not here. | pass | — |

Owner decisions (one per "ask"), all resolved by D12:

1. **Ask 1 (O3).** The owner's object-page pattern asks for a band with the object selector first. Should the plan dashboard get a plan selector with ‹ › steppers, which adds a way to change plans that today exists only on the plan list?
   - Recommended and taken (**Ruling (D12)**): yes. `ObjectSearchSelect` in an opt-in single-choice mode lists the plant's plans; ‹ newer / › older step through the same unit's plans by window start, and disabled steppers say why. Choosing keeps the grid's filters except the date (rulings 3, 4).
   - Because the owner's page rule says object pages get a band with the selector first and ‹ › steppers, and the plan is this page's object. The plan list stays one click away ("Plans ↗").

2. **Ask 2 (O4).** Should the page get a foot strip with a forward link, and where to?
   - Recommended and taken (**Ruling (D12)**): yes, "Next: Month close →", with the plan stated once on the left (ruling 20).
   - Because the owner's foot strip rule asks for the selected item once and the next step, and in the accounting work periods are approved and days certified before month quantities close (pla-sme §3.4; reza's next decision). Month close has the same gate as this page.

3. **Ask 3 (C3).** Should a Tolerance adjustment column be added so the identity can be read on each row?
   - Recommended and taken (**Ruling (D12)**): no. The identity goes into the help, and the period page's statement shows every term one click away (ruling 17).
   - Because the owner's rule adds nothing outside the D-decisions, the tolerance defaults to zero (HDPE-TRAIN runs "Tolerance: none"), and the residual state badge already says when a balance is out of tolerance. With a non-zero adjustment, sara opens the period, which she does anyway to approve.

Doc-code gaps touched:
- `references/figure-sources.md` §3 lists the grid's figures as "figures, residual state, workflow state". It does not say that the grid's Attributed counts bridge lines while the statement's Net accounted does not. The help now says it (ruling 16).
- `route-inventory.md` lists approval dialogs and a waterfall for `/plans/:planId`; they are on the period page (defect 5 in the map).
- DECISIONS 2026-10-12 makes `/plans/…` part of the Plans menu item; the PLA entry Period accounting (2026-10-18 B-5) came later. Ruling 2 moves the paths to the entry the page belongs to.
- DECISIONS / QA re-test round 3 (2026-10-19) "one grid label for the grid h1 and the period page back link". The h1 becomes "Period accounting" under the owner's header rule (2026-11-11); the label survives as the browser tab title and the back link until page 10 (ruling 1).

Approved decisions changed: none. D8–D11 apply as written: D10 (one help button), D11 (pager range stays where no page count exists). The page 6 proposal's shared pieces are reused, not changed.
