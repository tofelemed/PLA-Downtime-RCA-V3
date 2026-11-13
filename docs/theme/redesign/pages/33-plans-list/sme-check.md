### SME & functional check — Plans list (`/planning`)
Question the page answers: Which production plans does the plant have, which version of each stands where in approval, and where do I open a plan or its period accounting?
Readers and decisions: leila (production_engineer, prepares the plan) and shirin (production_engineer) → find the plan of the coming period, create the next plan, open a draft to finish it; reza (manager_approver) and maryam (manager_approver) → which plan versions wait for approval ("Submitted for approval"), open them to approve or return; sara (production_accountant) → which plan, and which version, is the target of the periods she reconciles, then open its period accounting; farid (reliability_engineer), neda (quality_approver), arman, darya, kamran, bahram → look up a plan's window and basis (read-only); admin → all of it; omid (operator) → no analysis pages: the route gate.
Basis: ledger plan (a plan sets the plan-ledger target) · window: each version's validity `[validFrom, validTo)`, plant time · revision: not applicable (plan versions: Draft → Submitted for approval → Approved → Superseded; the latest version per plan) · grain/basis: per unit; on a declared unit with `targetSource = declared` the accounting target is the OT planned figure, not the plan (DECISIONS 2026-10-27 D1). Server: `GET /v2/production-plans` (keyset on the latest version's creation, oldest first, 20 per page; filters unit and the latest version's state). No money. Checked against the code (files in `what-goes-what-stays.md`) and the before captures (`evidence/pages/33-plans-list/before/`: admin 1440 / 1000 / 390, day and night; reza, sara, leila, farid, neda, omid; `evidence/pages-demo/33-plans-list/before-demo/`: 1440 and 390).

| # | Check | What the screen does | Verdict | Change |
|---|---|---|---|---|
| U1 | Each persona named with the decision | See "Readers and decisions". | pass | — |
| U2 | First screenful answers the question | Header, labelled filters, then the list; but the list runs oldest first, so the plan of the coming period ends on the last page as plans accumulate. | ask | Band then list (rulings 2, 5); order → Ask 33.3. |
| U3 | Every element serves a named reader | Filters (leila, reza), New plan (writers), Periods link (sara), state (reza). The two Setup pages share the component (`/setup/profiles`, `/setup/calendars`), outside this phase's readers. | ask | Ask 33.1 (the Setup views stay as they are). |
| U4 | Work actions where the decision is made, by server role set | "New plan" in the header for `PLAN_WRITERS`; Read-only hint for read-only roles. | fix | Into the list card's head, same gate (ruling 5). |
| O1 | Question → answer → drill | List → plan page (row) or period grid ("Periods"). | pass | Kept (rulings 4, 8). |
| O2 | Statement rows in the owner's order | No statement. | pass | Not on this page. |
| O3 | Scope stated once, before the figures | Labelled filters above the card, not in a band. | fix | Band, unlabelled, URL (rulings 2–4). |
| O4 | Hands on in work order; back links keep context | Rows open the plan; coming back loses the filters (component state). | fix | Filters in the URL; rows hand `?back=` (ruling 4). |
| M1 | Labels match GLOSSARY and statement words | Version states in words (`VERSION_STATE_LABELS`); "Quantity-based"; no statement figure. | pass | — |
| M2 | Unit of measure once; currencies named | No quantity on the list (targets are on the plan page). | pass | Not on this page. |
| M3 | Signs as sent | No signed figure. | pass | Not on this page. |
| M4 | Each figure's basis on screen or in the help | State shows the latest version, not the version in force; the help is missing; that a declared unit's target can come from OT is said nowhere. | ask | In-force version → Ask 33.2; help states the latest-version rule and the declared target source (ruling 9). |
| M5 | Every percentage names its whole | None. | pass | Not on this page. |
| M6 | Same word, same server field | "Current version" = the plan's `currentVersion` (latest), the same as page 9's band meta "Version 1". | pass | — |
| M7 | OEE kind labelled | None. | pass | Not on this page. |
| M8 | Dates in plant settings; zone once | Window in the entry format "2026-10-17 06:00 → 2026-10-18 06:00"; zone suppressed (shell names it). | fix | "17 Oct 06:00 – 18 Oct 06:00", full instants in `title` (ruling 7). |
| C1 | Everything of today in "what stays" | Filters, columns, links, row opening, prefetch, pager, states, redirects, gate: listed. "Superseded" option removed with its reason. | pass | Ruling 12. |
| C2 | Warnings stay visible | Draft and Submitted states visible on each row. | pass | Kept in "Current version" (ruling 6). |
| C3 | Identity checkable | No statement. | pass | Not on this page. |
| C4 | Optional rows when non-zero | No statement. | pass | Not on this page. |
| C5 | Export rules and disabled reasons | No export; no disabled control. | pass | Not on this page. |
| D1 | Every row links to its rows | Row → plan page; "Periods" → `/plans/:planId`. | pass | Exit glyph on "Periods" (ruling 8). |
| D2 | The drill keeps the scope | Filters lost on Back and in a shared link. | fix | URL keys `unitId`, `state` (ruling 4). |
| D3 | A figure without a target says why | No figure. | pass | Not on this page. |
| D4 | Target total matches its source | No total. | pass | Not on this page. |
| D5 | Event ↔ accounting links | None here. | pass | Not on this page. |
| S1 | Incomplete stated once | No total. | pass | Not on this page. |
| S2 | Provisional markers | Versions, not revisions: an open version is shown by its state badge. | pass | — |
| S3 | Empty names what is missing | "No versioned plans match these filters." even with no filter; "Superseded" always empty. | fix | Empty text by filters (ruling 11); option dropped (ruling 12). |
| S4 | Unknown stated with a reason | "Unknown unit" for an id outside the loaded list. | pass | — |
| S5 | Mixed units or currencies | No totals. | pass | Not on this page. |
| S6 | Declared mode | Nothing on the list depends on the mode; a declared unit's plan may not be the accounting target (D1), unsaid. | fix | Help sentence (ruling 9). |
| S7 | Mixed-regime window | No window total. | pass | Not on this page. |
| S8 | Loading and errors | Shared table states; error with Retry. | pass | Kept; no empty text with an error (ruling 11). |
| R1 | Checked as admin, reza, omid, sara, leila, farid | Before captures: admin, reza, leila with New plan; sara, farid, neda without; omid gated. | pass | Checked again on screen at build. |
| R2 | omid: no money, layout reads | Route gate, no eyebrow. | fix | Gate eyebrow "Daily operations" (ruling 13). |
| R3 | Submit / approve follow server sets and separation of duties | Only "New plan" here, for `PLAN_WRITERS`. | pass | Kept (ruling 16). |
| R4 | Finance inputs not editable from analysis pages | None. | pass | Not on this page. |

#### Owner decisions (one per "ask")

1. **Ask 33.1 (U3): Do Profiles & rates and Calendars & crews, which share this page's component, stay as they are until the Configuration pass?** — Recommended: **yes**, because D2-3 places Configuration in a later pass and their master-data rules are not inventoried here; page 33's changes apply to the plans view only.
2. **Ask 33.2 (M4): Should the list name the version in force when a plan's latest version is still open?** — Recommended: **yes**, a second line "Version 1 in force" from an additive server field, because the approved version is the plan of record (pla-sme §3.4, M4) and filtering "Approved" today misses plans whose approved version still governs; until the field exists, the help says the column shows the latest version.
3. **Ask 33.3 (U2): Should the list run newest first?** — Recommended: **yes** (backend keyset descending), because plans are made every period and the newest is the one looked for; page 35's copy list, which claims to list the most recent plans, lists the oldest.

No point remains where no option could be recommended.
