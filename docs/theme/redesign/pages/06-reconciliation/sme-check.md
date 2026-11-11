### SME & functional check — Reconciliation & data quality (`/pla-analytics/reconciliation`)
Question the page answers: Which periods of the window are not yet closed — by workflow state, by the state of their Unaccounted balance, by age and against the reconciliation SLA — and are the actuals behind the figures complete enough to trust?

Readers and decisions:
- sara (production_accountant): which periods to review and approve, which balances are not closed (Unaccounted, Over-accounted, Conflict), and whether the actuals are defensible.
- reza (manager_approver): which periods are overdue or escalated and whom to chase, and what he must approve before certifying days and closing month quantities.
- leila (production_engineer): which of her periods are still draft, or stale ("In review (inputs changed)"), and must be submitted.
- mina (integration_admin): where measured coverage is low or missing, which is a source-intake fault.
- arman (metrology_approver): how much output is estimated rather than measured.
- neda (quality_approver): reaches each period's Actuals & quality through the `?periods=quality` list (lot dispositions).
- kamran / darya (finance): how many periods are approved before the financial close. Read only, no money on the page.
- omid (operator): whether his periods wait for data and which are overdue. He can open a period page to record a disposition. No money, no exit link.
- farid and shirin: not primary readers.

Basis:
- Ledger: plan, for the Unaccounted state (`residualStateOf` uses the plan-ledger balance). The other figures are not ledger figures.
- Window: periods whose UTC start is in [from, to). Default rolling "Last 30 days".
- Revision: the status counts, the overdue list and the period list use each period's **current** revision whatever the Revision field says. Actuals quality uses the shown revision (approved, else the open draft; "Approved only" optional).
- Grain / basis: server counts per period (status) and per product slice (quality). Overdue and escalation follow the `reconciliation_sla` policy in force at "as of"; time waiting for data is not counted.
- Declared plants: the page is available. Their actual comes from the production loss event.

Method: checked against the code only (reconciliation-view, reconciliation-tab, quality-tab, period-list, model/period-list, period-label, links, analytics-card, snapshot-status, view-picker, pla-analytics-page, server reconciliation-status-report, reconciliation-status, actuals-quality, pla-reports-v2.service, report envelope) and the HDPE-TRAIN baseline screenshot of 10 Nov. The app was not run, so R1 is a code read.

Only pla-sme applies: no stop, cause or investigation is shown on the page, so downtime-sme and rca-sme have nothing to check. An "ask" row is resolved by D12 with the recommended answer and marked **Ruling (D12)**. Ruling numbers refer to `what-goes-what-stays.md`.

#### Table A — pla-sme (§6)

| # | Check | What the screen does | Verdict | Change |
|---|---|---|---|---|
| U1 | Personas named with decision | See "Readers and decisions". | pass | — |
| U2 | First screenful answers the question | Today: band, a warning note, then four count rows and the first overdue rows. Proposal: views row, band, the four count rows, then the Overdue card. | pass | — |
| U3 | Every element serves a named reader | **Status card:** Workflow and Age serve reza, sara and leila. Unaccounted serves sara. Held up serves reza and omid. Overdue serves reza and sara. **Period list:** every reader of a count. **Quality card:** mina and arman (coverage and estimated output), sara (defensible actuals). **`?periods=quality` list:** neda. Nothing is left without a reader. | pass | — |
| U4 | Work actions where the decision is made, role-correct | No action on this page. Each period opens its period page, where submit and approve sit under the server role sets. "Reports & exports ↗" for money roles as today. | pass | — |
| O1 | Question, answer, drill | Views row → counts (answer) → Overdue rows or a count's period list → period page. Quality: rows → "Periods ↗" → period Actuals & quality (ruling 16). | pass | — |
| O2 | Statement rows in owner's order | Not on this page. | pass | — |
| O3 | Scope stated once, before the figures | The band holds units, window and revision; the foot strip repeats the window as on page 1 (approved). The revision's limited reach on the status view is said in the help (M4). | pass | — |
| O4 | Hands on in work order; back links keep context | Foot strip "Next: Actuals quality coverage →", then the next tab (ruling 20). "Back to the counts" keeps every other parameter (`withPeriodList`). The views row and the foot strip close an open period list (ruling 2; today a stale `?periods=` survives a view switch). | fix | Opt-in `reset` of `?periods=` on `ViewRow` / `PlaFootStrip` views (ruling 2). |
| M1 | Labels match GLOSSARY and statement labels | "Unaccounted" row and column heading follow GLOSSARY (count row and column say "Unaccounted"). Workflow words come from `GRID_WORKFLOW_LABELS`, residual words from `RESIDUAL_LABELS`. Exception: the overdue table prints a terse "no plan" where the shared wording is "No approved plan covers this period" (owner 2026-10-19). The column heading "Plan dashboard" names the wrong target (the link opens the period page). | fix | `NoPlanLink` wording, once above the table when no row has a plan (ruling 10). The link moves into the period cell and the column goes (ruling 9). |
| M2 | Unit once per heading; currency named | Quality output reads "Measured 1,826.40 t · estimated 41.20 t" per unit of measure, the unit after each figure. No currency on the page. | fix | Row label "Output (t)", one row per unit of measure, figures without a unit; "(unit unknown)" when `uom` is null (ruling 15). |
| M3 | Signs as the server sends them | Counts, quantities and ratios are non-negative; nothing is clamped. | pass | — |
| M4 | Basis on screen or in the dialog | The status counts, overdue list and period list use each period's **current** revision (`slaPeriodsCte`, `residualCounts` selector `current`, `periodListQuery` `view: 'current'`). The Revision field changes only the envelope (coverage wording, Provisional), and nothing says so. Unaccounted is the plan-ledger state, and the page has no Ledger field. The quality card's help holds only the data basis. | fix | Status, overdue and list helps state "current revision" and "plan ledger"; the quality help states `revisionSelectionLabel` and the window rule (rulings 13, 17). The Revision field stays (ruling 13). |
| M5 | Every percentage names its whole | "Lowest coverage 62 %" and the coverage bands have no named whole on screen; their whole is the slice's period time. | fix | The quality help names it: share of each slice's period time backed by measured data (ruling 17). |
| M6 | Same word, same server field | "Coverage" means two sums on the quality view. The card's Coverage row is the measured share of each slice's period time (`actuals_results.coverage_ratio`). The note's share ("98 % of periods calculated") is the envelope's periods with a run ÷ periods. "Unaccounted" here is a residual **state** count, not the statement's Unaccounted loss quantity. GLOSSARY allows it for count rows, and the two are not on one screen. | fix | Quality help: "This is not the share of periods calculated in the note above." Status help: "Unaccounted: the state of each period's plan-ledger balance, counted in periods" (ruling 17). |
| M7 | OEE kind / availability scope | Not on this page. | pass | — |
| M8 | Dates and digits follow plant settings | Period labels read "2026-10-18 A · 06:00". `formatOperationalDate` follows the plant calendar and digits, but prints the ISO form, not the owner's "7 Nov 11:45" form. Age "22 d 22 h" follows digits. The zone is named once in the shell. | fix | "18 Oct A · 06:00" from the plant short-date formatter, year added when the window crosses a year (ruling 12). Age format waits for Phase F (C1-17, ruling 19). |
| C1 | Everything of today is in "what stays" | Every count, row, column with information, link, state, empty text, the pager, "Show more", "Back to the counts" and the Provisional marks are kept. Moved: the period count (title → Workflow label), the truncation sentence (→ Overdue title), the link column (→ period cell), the Inspect select (→ views row), the ⓘ (→ help). Hidden only when fixed by the scope: Unit with one unit. | pass | Rulings 3, 5, 9, 11. |
| C2 | Warnings stay visible | Provisional per card, the quality incomplete note, "In review (inputs changed)" (stale), and Unaccounted, Over-accounted and Conflict states stay. Blocking residual states gain the danger badge (ruling 8). The no-plan warning stays once. The status card's incomplete note goes, because the fact it carries stays on screen as "Not calculated: n" (see S1). | pass | Rulings 4, 8, 10. |
| C3 | Identity checkable | No statement identity on this page. The count identity (Workflow and Unaccounted each add up to the period count; Age adds up to the periods not approved) is a server sum. The help states it with the server's period count, no browser total. | pass | Help "How the figures fit together" (ruling 17). |
| C4 | Optional rows when non-zero | Not on this page. Every state shows its count, zero included, as today. | pass | — |
| C5 | Export rules and disabled reasons kept | No export. "Reports & exports ↗" for money roles unchanged (ruling 21). | pass | — |
| D1 | Every KPI, tile, bar and row drills | Workflow and Unaccounted counts open their period list. Overdue rows open the period page. Age, held-up and zero counts open nothing. The actuals quality figures open nothing. | ask | **Ruling (D12)**: see Ask 1. The quality card gets "Periods ↗" to `dispositionsLink(scope)`; the other counts say why (rulings 14, 16). |
| D2 | Drills keep the scope | `withPeriodList` keeps every parameter. `dispositionsLink` builds on `plaPage(scopeToParams(scope))`. Period pages are absolute links. | pass | — |
| D3 | A figure without a target says why | Nothing says why Age, Held up, zero counts or overdue rows past the 50 oldest have no list. | fix | Status and overdue helps, "Where the figures lead": the period list filters only by workflow and Unaccounted state; no list exists for age, waits or overdue (ruling 14). |
| D4 | Target total matches or difference stated | The status counts and the period list both read the current revision, the same window rule and units. A count equals its list's rows (e2e AN02: Draft 2 → 2 rows). `?periods=quality` lists every period, so it is not a sum. | pass | Keep the AN02 assertion. Verify on HDPE-TRAIN at build. |
| D5 | Event ↔ accounting links survive | Not on this page. | pass | — |
| S1 | Incomplete: share and periods left out, once | **Status card:** the note "Totals are incomplete: 98 % of periods calculated (1 period missing)." sits above counts that include that period as "Not calculated: 1", so the fact is said twice and the counts are wrongly called incomplete. With Approved only the note says "approved" and counts every unapproved period, all of which the Workflow row already lists. **Quality card:** the note says "calculated" under Approved only (`approvedOnly` not passed). | ask | **Ruling (D12)**: see Ask 2. No note on the status counts (ruling 4). The quality card keeps one note with `approvedOnly` passed (defect 1). |
| S2 | Provisional marker rules | One `ProvisionalMark` per card from its own `isProvisional`, only with drafts included. Status: drafts or open periods in scope. | pass | Kept per card; none on the Overdue card (ruling 6). |
| S3 | Empty names what is missing | "No production periods in this scope." (both cards), "Nothing overdue.", "No production periods in this state." When the status card is empty, the Overdue card is not shown, so "Nothing overdue." does not double the message. | pass | — |
| S4 | Unknown stated with reason | "—" for an unknown residual state, "—" for lowest coverage without actuals, "Unknown unit" for a missing unit name, "Not recorded" for a slice without coverage. | pass | — |
| S5 | Mixed units or currencies | Measured and estimated output come one line per unit of measure from the server, never summed. | pass | Kept as one Output row per unit (ruling 15). |
| S6 | Declared mode | The page shows; nothing capacity-based is on it. Residual states and workflow apply to declared periods the same way. Actuals: in declared mode the actuals run is bypassed and the actual comes from the production loss event (`PLA_DECLARED_MODE_PLAN.md`), so the quality card may count those periods "without actuals". | fix | The quality help says so; verify on HDPE-TRAIN at build (ruling 22). Server treatment flagged out of scope. |
| S7 | Mixed-regime window | Rows are periods with their own label: a shift period has its shift name, a day period has none. Counts are by state, not by regime. | pass | — |
| S8 | Loading keeps labelled figures; one error per request | Each card has its own loading, refreshing bar and one error with Retry. The Overdue card renders only with the status data, so a failed status request shows one error. The period list has its own status. | pass | — |
| R1 | Checked as admin, reza, omid, sara, leila, farid (+ darya) | Code read: the same cards for every role. Only "Reports & exports ↗" and "Plans ↗" differ. | pass | Live check at build on HDPE-TRAIN as the six personas. |
| R2 | omid: no money, layout reads without it | No money anywhere. omid has no exit link, and the no-plan note has no "Plans ↗" (`canViewAnalysis`). Period links open the period page, which he may reach as a disposition writer (`canReachPeriodQuality`). On HDPE-TRAIN this is his last tab, so the quality view has no "Next". | pass | — |
| R3 | Approve / certify / submit follow role sets | Not on this page. They are on the period page each row opens. | pass | — |
| R4 | Finance inputs not editable | Not on this page. | pass | — |

Owner decisions (one per "ask"), all resolved by D12:

1. **Ask 1 (pla D1 / D3).** Should the actuals quality figures, which drill nowhere today, get a link, and should the counts without a list say why?
   - Recommended and taken (**Ruling (D12)**): yes, with an existing builder only. "Periods ↗" on the quality card goes to `dispositionsLink(scope)`: every period of the scope, each opening its Actuals & quality section, where each slice's quality state, coverage and quantities are listed. That list's title becomes "Periods · Actuals & quality" so it fits both ways in.
   - Age, held-up and zero counts, and overdue rows past the 50 oldest, get no link. The help says the period list filters only by workflow and Unaccounted state.
   - Because every KPI drills down (owner rule; invariant 16), D11-1 approved the same kind of drill with existing builders, and a new filter would be backend work.

2. **Ask 2 (S1; changes how D11-3b's note is applied).** Should the status counts drop the "Totals are incomplete" note?
   - Recommended and taken (**Ruling (D12)**): yes. The quality card keeps its note, now saying "approved" under Approved only.
   - Because the counts leave no period out: the period the note calls missing is on screen as "Not calculated: n", and its balance as "Not computable: n". Each fact is said once (owner text rule), and invariant 20 holds because the fact stays visible. D11-3b's note is for totals that leave periods out, which these counts do not.

Doc-code gaps touched:
- `references/figure-sources.md` §3 lists the page's drills as "Period → period page; `periods=quality` → Actuals & quality section". It does not say that the Revision field leaves the status counts unchanged (current revision). The help now says it.
- The envelope's `policyVersion` lists only `oee_policy` versions, so the automatic "Data basis" line names the OEE policy. The basis of "overdue" is the reconciliation SLA policy, whose version is in the status data; the Overdue help adds it. Changing the envelope is backend work, out of scope.

Approved decisions changed: none for pages 1–3. Ask 2 narrows where D11-3b's note shows (not on counts that leave no period out). Page 5's O2 option is reused for it.
