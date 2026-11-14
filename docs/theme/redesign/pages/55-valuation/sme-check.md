### SME & functional check — Valuation (`/finance`, `/finance/policies/new`, `/finance/policies/:policyId`, `/finance/fx/:fxId`)

Skill: `pla-sme` §6 (the valuation policy sets the default valuation view, the reporting currencies and the economic rules; exchange rates convert every valued loss; demand statuses decide lost sales). Checked against the code (files in `what-goes-what-stays.md`) and the before captures (`evidence/pages/55-valuation/before/`: admin 1440 / 1000 / 390, day and night; reza, sara, leila, farid, neda, omid; `fx/before/` 1440 and 390; `evidence/pages-demo/55-valuation/before-demo/` 1440 and 390). The dispatch makes every change to what is approved or recorded an Ask.

Question the page answers: Which valuation policy, exchange rates and demand statuses value the plant's losses — which version applies now, what each setting says, who drafted and who approved it — and, for finance, how to draft the next version and sign it off.

Readers and decisions:
- darya (finance_maintainer) → draft policy versions, exchange rates and demand statuses.
- kamran (finance_approver) → sign off policy versions, approve or retire exchange rates and demand statuses (never his own drafts); later sign off the month (page 37).
- sara (production_accountant) → which view and rate valued a period's losses, why a loss reads "Not valued".
- reza (manager_approver) → which view the Dashboard and Reports show money in; read-only here.
- leila, farid, neda, bahram, arman, mina → look-up.
- admin → all of it.
- omid (operator) → no analysis page and no money: the route gate.

Basis: valuation views (contribution margin, standard cost, operational cost, economic impact), one at a time, never summed (§3.7, invariant 8); every valued loss stored in IRR and USD through an approved, dated exchange rate; display USD by default with the user's IRR switch, never converted in the browser (invariant 13). Window: each version's validity `[from, to)`. Revision: not applicable (Draft / Not approved → Approved → Retired; approving revalues the covered periods, approved periods get change proposals). Money on this page: the exchange rate itself; no valued amount.

| # | Check | What the screen does | Verdict | Change |
|---|---|---|---|---|
| U1 | Each persona named with the decision | See "Readers and decisions". | pass | — |
| U2 | First screenful answers the question | Header with a link and a button, tabs, the policy list; both HDPE-TRAIN versions read "Approved" and only "From" shows, so which one values today's losses is not on screen. | ask | Card first, validity in full (rulings 3, 4); in force → Ask 55.1. |
| U3 | Every element serves a named reader | Policies (all), exchange rates (darya, kamran, sara), demand (darya, kamran, sara); the link to profile valuation rates (finance). Empty Actions cells serve no one. | fix | Actions only for approvers (ruling 8). |
| U4 | Work actions where the decision is made, by server role set | Add buttons in the header per tab; approve on the record page (policies, rates) or in the row (demand), `FINANCE_APPROVERS`, never the author. | fix | Add buttons into card heads; one confirmation pattern (rulings 3, 7–9, 11, 13). |
| O1 | Question → answer → drill | List → version page → settings; tabs per record type. | pass | Kept. |
| O2 | Statement rows in the owner's order | No statement. | pass | Not on this page. |
| O3 | Scope stated once, before the figures | Exchange-rate filters are labelled fields outside a band; record pages name their object in breadcrumb and h1. | fix | Bands (rulings 7, 10, 13). |
| O4 | Hands on in work order; back links keep context | Back buttons and breadcrumbs; the tab row on sub-pages; no "Next". | fix | One exit per band; foot strips (rulings 2, 10, 13). |
| M1 | Labels match GLOSSARY and the valuation vocabulary | "Default basis" on the list, "Default management view" on the page and form; "Sold out (demand constrained)" (a phrase read the other way in some literature, §3.7). | fix | "Default valuation view"; plain demand words (ruling 15). |
| M2 | Unit of measure once; currencies named | Reporting currencies named; the rate "1 USD = 600,000 IRR" names both currencies. | pass | Kept (rate in tabular figures, ruling 7). |
| M3 | Signs as sent | No signed figure. | pass | Not on this page. |
| M4 | Each figure's basis on screen or in the help | The in-force rule behind an ⓘ; four stored policy settings not shown; what approval does behind the header ⓘ. | ask | Helps carry "What approval does" (ruling 6); in force → Ask 55.1; hidden settings → Ask 55.2. |
| M5 | Every percentage names its whole | The average-rate limit is a ratio ("0.05 = 5 % from the average"), its whole named in the hint. | pass | Kept. |
| M6 | Same word, same server field | "Default basis" and "Default management view" both read `body.defaultBasis`. | fix | One name (ruling 15). |
| M7 | OEE kind labelled | Not on this page. | pass | — |
| M8 | Dates, digits, calendar per plant settings; zone once | "2026-10-17 06:00", "2026-10-01 00:00 – ongoing" in the entry form; "ongoing" against "open-ended" elsewhere. | fix | Short form in lists, the year on record pages; "open-ended" (rulings 15, 17). |
| C1 | Everything of today in "what stays" | Every list, fact, action, dialog, refusal, anchor and test id: listed. | pass | — |
| C2 | Warnings stay visible | No-approved-policy alert visible (wrong approver named); "Provisional" badge visible, its meaning behind an ⓘ; the revaluation line after an approval. | fix | Alert words corrected and kept visible (ruling 3); provisional stays a badge, its text in the help (ruling 13). |
| C3 | The identity is still checkable | No statement identity. | pass | Not on this page. |
| C4 | Optional rows when non-zero | Not applicable. | pass | — |
| C5 | Export rules and disabled reasons | No export; the author's approve is disabled with a hover-only reason on some buttons. | fix | Reason beside the button (rulings 9, 11, 13). |
| D1 | Every KPI, tile, bar and row links to its rows | Policy and exchange-rate rows open their records; demand rows are the records. | pass | Kept. |
| D2 | The drill keeps the scope | `pair` and `state` kept on the exchange-rate tab; the record page's exit returns to its tab. | pass | Kept. |
| D3 | A figure without a target says why | Not applicable. | pass | — |
| D4 | Target's total matches the source basis | Not on this page. | pass | — |
| D5 | Event ↔ accounting links survive | The approval inbox links (`/finance/fx/:id`, `#demand-status-<id>`) kept. | pass | Kept. |
| S1 | Incomplete: share counted, left-out said once | Not applicable. | pass | — |
| S2 | Provisional marker | A provisional exchange rate is marked on the list and the page; values it converts are provisional on the PLA pages. | pass | Kept. |
| S3 | Empty names what is missing | "Create a policy version; losses stay unvalued until one is approved."; "Add an exchange rate draft; without an approved rate, amounts stay in the currency they were entered in."; "Without an approved status, the economic view of lost output stays unvalued." | pass | Kept. |
| S4 | Unknown: "—" / "Not available" with reason | "—" for a missing source. | fix | "Not stated" (ruling 15). |
| S5 | Mixed units or currencies | One rate per pair; no cross total. | pass | — |
| S6 | Declared mode | Valuation applies to declared loss lines the same way; nothing on the page depends on the mode. | pass | — |
| S7 | Mixed-regime window | Not on this page. | pass | — |
| S8 | Loading, refreshing, one error with one Retry | Each list and record its own error with Retry. | pass | Kept. |
| R1 | Checked as admin, reza, omid, sara, leila, farid, + darya / kamran (money) | Before captures for the six; darya and kamran not captured: by code and the seed's finance step. | pass | Sample `&role=maintainer | approver`. |
| R2 | omid: no money, layout reads without it | omid gets the gate, without an eyebrow. | fix | Gate eyebrow (ruling 16). |
| R3 | Approve follows server role sets and separation of duties | `FINANCE_APPROVERS`, never the author (SuperAdmin with the badge); a policy version never reaches the Pending approvals inbox (out of scope, page 41); an exchange rate can be approved with no stated source. | ask | Source → Ask 55.3; inbox gap flagged in build-tasks. |
| R4 | Finance inputs not editable from analysis pages | Policies, rates and statuses are edited only here (and valuation rates on the profile page, by finance roles). | ask | Where valuation rates live → Ask 55.4. |

Owner decisions (one per "ask"):
- U2, M4: Ask 55.1 — In force and who drafted? — Recommended: (a) an `inForce` server field and the drafter / approver names, because the policy in force sets every page's default view and separation of duties must be checkable (M4, invariant 19).
- M4: Ask 55.2 — Show every stored policy setting? — Recommended: (a) yes, because the finance sign-off covers the whole version and these settings decide how quality losses are valued (§3.7).
- R3: Ask 55.3 — Require the source of an exchange rate? — Recommended: (a) yes, on new drafts, because the rate converts every valued loss and its approver must see its evidence, as a demand status already requires.
- R4: Ask 55.4 — Valuation rates to a Valuation tab? — Recommended: (a) keep them on the profile pages with the link, because a rate belongs to its profile's quantity and validity and finance approvals already arrive through the inbox.
