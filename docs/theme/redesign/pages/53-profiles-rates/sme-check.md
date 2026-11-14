### SME & functional check — Profiles & rates (`/setup/profiles`, `/planning/profiles/new`, `/planning/profiles/:profileId`, `…/edit`, `/planning/profiles/import`)

Skill: `pla-sme` §6 (profiles hold the rates behind plan targets, sustained capacity and performance loss, the grade-transition allowances and the valuation rates per quantity). Checked against the code (files in `what-goes-what-stays.md`) and the before captures (`evidence/pages/53-profiles-rates/before/`: admin 1440 / 1000 / 390, day and night; reza, sara, leila, farid, neda, omid; `profile/before/` 1440 and 390; `evidence/pages-demo/53-profiles-rates/before-demo/` 1440 and 390).

Question the page answers: What can each unit make of each product, at which approved rates (planning, sustained and others), with which grade-transition allowances and streams, and what is each tonne worth to finance — which version of each applies, and who drafted and approved it.

Readers and decisions:
- bahram (master_data_admin) → draft profiles, rate versions, transition standards and streams.
- reza (manager_approver) → approve or retire them (never his own), import budget, forecast and MPC rates, record stream runs.
- leila (production_engineer) → the planning rate behind her plan's targets; record and end stream runs.
- sara (production_accountant) → which rate a period's planned rate and capacity used, why a transition loss is an allowance or an overrun, which valuation rate values a loss; record stream runs.
- darya (finance_maintainer) → draft valuation rates; kamran (finance_approver) → approve or retire them.
- farid (reliability_engineer), neda (quality_approver) → look-up (performance basis, downgrade values).
- admin → all of it.
- omid (operator) → no analysis page: the route gate.

Basis: plan ledger (the planning rate sets the planned rate) and capacity ledger (the sustained rate × scheduled time), never added (§3.1); valuation views per quantity (§3.7). Window: each version's validity `[effective from, effective to)`. Revision: not applicable (versions: Draft → Approved → Retired; supersede ends the predecessor). Grain: per unit × product × operating mode; rates per kind; valuation rates per basis. Money: valuation rates in IRR or USD as recorded; no valued loss on the page.

| # | Check | What the screen does | Verdict | Change |
|---|---|---|---|---|
| U1 | Each persona named with the decision | See "Readers and decisions". | pass | — |
| U2 | First screenful answers the question | Header with buttons, labelled filters, then the list; which version applies is not on screen. | ask | Band, card (rulings 3–5); in force → Ask 53.1. |
| U3 | Every element serves a named reader | Profiles (all), transitions (sara, leila), streams and runs (leila, sara, reza), rates (leila, sara), valuation rates (darya, kamran, sara). Empty Actions columns serve no one. | fix | Actions only for those who act (ruling 9). |
| U4 | Work actions where the decision is made, by server role set | Header buttons per tab; approvals in table rows; import for `PROFILE_APPROVERS`; valuation rates for finance roles. Imported rates are approved by the importer alone. | ask | Actions into card heads (rulings 4, 7, 8, 12–14); imports → Ask 53.2. |
| O1 | Question → answer → drill | List → profile page → rates; tabs for the matrix and streams. | pass | Kept. |
| O2 | Statement rows in the owner's order | No statement. | pass | Not on this page. |
| O3 | Scope stated once, before the figures | Labelled filters above the card; the profile page names its object in breadcrumb, h1 and description. | fix | Bands (rulings 3, 11). |
| O4 | Hands on in work order; back links keep context | `?back=`, `?unitId=`, `?productId=` kept; tab row on sub-pages; no "Next". | fix | Foot strips "Next: …" (ruling 2); one exit "All profiles ↗" (ruling 11). |
| M1 | Labels match GLOSSARY and PLA words | Rate kinds and valuation bases as `RATE_KIND_LABELS` / `VALUATION_BASIS_LABELS`; "Unit × product", "time share", "any", "imported" as loose words. | fix | Ruling 19. |
| M2 | Unit of measure once; currencies named | Rate in "t/h", per second "t/s", value "USD/t"; the currency is named on every value. The dialog preselects IRR. | ask | Kept as recorded (Ask 53.4); entry currency → Ask 53.3. |
| M3 | Signs as sent | No signed figure. | pass | Not on this page. |
| M4 | Each figure's basis on screen or in the help | What each rate kind feeds and which version is in force are said nowhere; the decision note says "there is no default rate". | ask | Help (rulings 6, 13); in force → Ask 53.1. |
| M5 | Every percentage names its whole | "Share of the unit's rate" (streams) names its whole. | pass | Kept. |
| M6 | Same word, same server field | "Per second" = `ratePerSecond` (server, 8 dp); "Value" = the stored figure. | pass | — |
| M7 | OEE kind labelled | Not on this page; the help says the sustained rate is the capacity and performance basis. | pass | Help (ruling 6). |
| M8 | Dates, digits, calendar per plant settings; zone once | "2026-10-17 06:00 → open-ended" in the entry form; zone suppressed (shell names it). | fix | Short form in lists, year on the profile page (ruling 21). |
| C1 | Everything of today in "what stays" | Columns, filters, tabs, every action, dialog, anchor, import step and test id: listed. | pass | — |
| C2 | Warnings stay visible | "Unconfirmed earlier cost", earlier master-data values, the empty texts that say what is missing ("every grade change … counts as loss", "losses of this profile stay unvalued"). That imports approve at once is not said. | fix | Shared warning badge (ruling 14); visible import note (ruling 18). |
| C3 | The identity is still checkable | No statement identity. | pass | Not on this page. |
| C4 | Optional rows when non-zero | Import counts include zeros ("Errors: 0"). | fix | Only non-zero counts (ruling 18). |
| C5 | Export rules and disabled reasons | No export. "Record run" and "Import" say why they are disabled; "Add transition standard" / "Add stream" vanish without a reason. | fix | Disabled with "Choose a unit first." (rulings 7, 8). |
| D1 | Every KPI, tile, bar and row links to its rows | List rows open the profile; inbox anchors land on their rows. | pass | Kept. |
| D2 | The drill keeps the scope | `?back=` with the filters. | pass | Kept. |
| D3 | A figure without a target says why | Rates and values are the records themselves. | pass | — |
| D4 | Target's total matches the source basis | Not on this page. | pass | — |
| D5 | Event ↔ accounting links survive | Not on this page. | pass | — |
| S1 | Incomplete: share counted, left-out said once | Import report lists every refused line; a failed import stores nothing. | pass | Kept (ruling 18). |
| S2 | Provisional marker | Drafts are never used by plans or calculations; only approved versions. | pass | Help (ruling 6). |
| S3 | Empty names what is missing | Empty texts name the effect ("Plans need approved planning and sustained rates."); the matrix "choose a unit" state. | pass | Kept. |
| S4 | Unknown: "—" / "Not available" with reason | "—" for evidence, lot and earlier values. | fix | "Not stated", "Not recorded" (ruling 19). |
| S5 | Mixed units or currencies | Each valuation rate names its currency; no cross total. | pass | Kept (Ask 53.4 (a)). |
| S6 | Declared mode | Rates of a declared unit still set plan targets (when the target source is the plan) and price the stops cross-check; nothing on the page depends on the mode. | pass | Help names it (ruling 6). |
| S7 | Mixed-regime window | Not on this page. | pass | — |
| S8 | Loading, refreshing, one error with one Retry | Each table its own error and Retry. | pass | Kept. |
| R1 | Checked as admin, reza, omid, sara, leila, farid (+ darya / kamran where money shows) | Before captures for each; darya and kamran (valuation rates) and bahram not captured: by code. | pass | Sample `&role=finance`. |
| R2 | omid: no money, layout reads without it | omid gets the gate, without an eyebrow. | fix | Gate eyebrow (ruling 20). |
| R3 | Approve follows server role sets and separation of duties | Manual versions: another manager / finance approver (`approvalAccess`); imports approve themselves; the import and edit addresses open forms for roles the server refuses. | ask | Ask 53.2; gates (rulings 17, 18). |
| R4 | Finance inputs not editable from analysis pages | Valuation rates sit on a Configuration page and only finance roles can add or approve them. | pass | Kept; where they live → page 55 Ask 55.4. |

Owner decisions (one per "ask"):
- U2, M4: Ask 53.1 — In force and who drafted / approved? — Recommended: (a) an `inForce` server field and the names, because the in-force rule is the server's and the planning and sustained rates in force decide targets and capacity losses (M4, invariant 19).
- U4, R3: Ask 53.2 — Imports wait for a second person? — Recommended: (b) one batch approval by another manager approver, because the same records must not have two control levels and an MPC import replaces sustained rates (R3, §3.1).
- M2: Ask 53.3 — Entry currency? — Recommended: (a) no preselection, required, because a wrong-currency value misvalues every loss of the profile by the exchange rate until a new version replaces it.
- M2: Ask 53.4 — Display of recorded rates? — Recommended: (a) as recorded with the currency named, because an approved record keeps the figure the approver signed and the browser never converts (invariant 13, §3.7).
