### SME & functional check — Measurement uncertainty (`/measurement-uncertainty`)
Question the page answers: For this unit, which measurement uncertainty budgets exist, which one is approved and in force, what is its expanded uncertainty U, is it due for review — and can it be approved, or adopted as the unit's absolute reconciliation tolerance?
Readers and decisions: arman (metrology_approver) → approve or reject a budget he did not write, from its inputs and evidence; sara (production_accountant) and reza (manager_approver) → propose budgets, and adopt an approved, in-force budget they did not write as the unit's tolerance; leila (production_engineer) and mina (integration_admin) → propose budgets for the unit's measurement boundaries (meters, scales, inventory, conversion, timing); farid, neda, darya, kamran → read why the tolerance has its size; admin → all of it; omid (operator) → no access.
Basis: no ledger figures — per unit and measurement boundary, the stored budgets newest effective first; u_c and U computed by Traverse Forge, never in the browser (GUM method, k default 2; DECISIONS 2026-10-15 E4); a budget's unit of measure as typed, not converted; adoption writes the unit's next tolerance version, absolute, value U, effective at once; periods already calculated keep their version.

Checked against the code (files in `what-goes-what-stays.md`) and the before captures (`evidence/pages/38-measurement-uncertainty/before/`: admin 1440 / 1000 / 390 day and night; reza, sara, leila, farid, neda, omid at 1440; `evidence/pages-demo/38-measurement-uncertainty/before-demo/`: 1440, 390).

| # | Check | What the screen does | Verdict | Change |
|---|---|---|---|---|
| U1 | Each persona named with the decision | See "Readers and decisions". arman (the only approver) and mina are not in the before captures. | pass | Capture arman at build (R1). |
| U2 | First screenful answers the question | Unit, then the budgets with their figures and state; on the demo plant the in-force budget and "Use as tolerance…" sit in the first screen. | pass | Kept; the unit moves into the band (ruling 2). |
| U3 | Every element serves a named reader | Every element does. Hidden: each component's u and c, the correlations, the proposal and decision times (arman needs them to check), the unit's tolerance in force (sara, arman), the adoption note (audit). | ask | Asks 1, 2, 3. |
| U4 | Work actions where the decision is made, by server role set | Approve / Reject on each budget (`BUDGET_APPROVERS`), Use as tolerance (`TOLERANCE_ADOPTERS`), New budget (`BUDGET_WRITERS`). But "Reject…" shows disabled with no reason to every role that cannot decide; "Use as tolerance…" disappears for its author and after the review date; "Approve" gives the author's reason only in a tooltip. | fix | One access rule per action, reasons beside the buttons (ruling 12). |
| O1 | Question → answer → drill | Budget head (state), result, components, evidence, decision, actions. | pass | Kept, regrouped (rulings 5–11). |
| O2 | Statement rows in the owner's order | No statement. | pass | Not on this page. |
| O3 | Scope stated once, before the figures | The unit is a labelled select above the card. | fix | The band's unit field (ruling 2). |
| O4 | Hands on in work order; back links keep context | One question, no foot strip. The approvals inbox lands on the budget (`?unitId=…#uncertainty-budget-…`); the unit is not kept in the address after a change. | fix | `?unitId=` written on change (ruling 2); no foot strip (ruling 3). |
| M1 | GLOSSARY words | "Tolerance", "Expanded uncertainty", "Combined standard uncertainty", "Coverage factor" (GUM terms, pla-sme §4). The form's "Unit" means unit of measure beside the band's production unit. The ⓘ says "server". | fix | "Unit of measure" (ruling 16); help without "server" (ruling 18). |
| M2 | Unit once per column or heading | Result values carry the unit; the contributions (\|c·u\|) carry none. | fix | Units in the table headings (ruling 8). |
| M3 | Signs as sent | A negative sensitivity (a reading subtracted, e.g. the scale) is never shown. | fix | With Ask 1, c shown with a true minus (ruling 8). |
| M4 | Basis on screen or in the help | The ⓘ names the method in one sentence; the formula, the share's whole and the adoption rules are said nowhere. | fix | Help "How the figures fit together" and "From budget to tolerance" (ruling 18). |
| M5 | Every percentage names its whole | "Share of variance" (whole = the combined variance u_c²); with correlations the shares do not add to 100 % and nothing says so. | fix | Said in the help (ruling 18). |
| M6 | Same word, same figure | The empty text says the tolerance "stays at zero until a budget is approved and adopted", a figure this page does not read (a tolerance version may hold another value). "Tolerance" here and on the period page's badge mean the same adopted value. | fix | Empty text states only the adoption rule (ruling 17); the tolerance in force is Ask 2. |
| M7 | OEE kind labelled | No OEE. | pass | Not on this page. |
| M8 | Dates and digits follow plant settings; zone once | "From 2026-10-13 02:30", "review due 2027-02-10 02:30" in the entry form. | fix | Short plant form (ruling 19). |
| C1 | Everything of today in "what stays" | Figures, states, evidence, decision, actions, dialogs, form fields, defaults, validation, anchors, test ids: listed. | pass | — |
| C2 | Warnings stay visible | "Review overdue" (warning with glyph, D17) beside the state; an approved budget a later one ended still reads "Approved". | fix | "Ended" (ruling 6). |
| C3 | Identity checkable | u_c = √Σ(c·u)² can be checked from the contributions when there is no correlation; with correlations the coefficients are hidden, so it cannot. | ask | Ask 1 (correlations and inputs); the formula in the help. |
| C4 | Optional rows when non-zero | "Covariance term" only when not 0. | pass | Kept (ruling 7). |
| C5 | Disabled reasons kept | Several disabled controls have none (Reject, Approve for the author, Remove, Add correlation); "Use as tolerance…" is hidden instead. | fix | Rulings 12, 14. |
| D1 | Every figure drills to its rows | The budget is the row; no drill expected. The tolerance in force has no place here. | ask | Ask 2 (backend). |
| D2 | The drill keeps the scope | The unit is lost from the address after a change. | fix | Ruling 2. |
| D3 | A figure without a target says why | Not on this page. | pass | Not on this page. |
| D4 | Target totals match | Not on this page. | pass | Not on this page. |
| D5 | Period ↔ budget links | The period page's tolerance badge shows the adopted budget's U, calibration and review, with no link to the budget; this page has no link to the periods. | pass | Not changed here; a link from the period badge to `#uncertainty-budget-<id>` is flagged for page 10's owner (`build-tasks.md`). |
| S1 | Incomplete | Not on this page. | pass | Not on this page. |
| S2 | Provisional | A budget waiting for approval cannot be adopted; its state badge says so. | pass | Status look (ruling 6). |
| S3 | Empty names what is missing | "No uncertainty budget for this unit" plus a sentence that claims the tolerance is zero. | fix | Ruling 17. |
| S4 | Unknown stated with a reason | An unavailable share of variance reads "—". | fix | "Not available" (ruling 8). |
| S5 | Mixed units | A budget's unit of measure is not checked against the unit's production quantity (engineering choice 3, DECISIONS 2026-10-15 E4); a "kg" budget adopted on a "t" unit would set a tolerance in the wrong unit. | fix | The help says the tolerance takes the budget's unit as typed (ruling 18); a server check is flagged. |
| S6 | Declared mode | The tolerance applies to every period that uses it, declared or computed; nothing on this page differs by mode. | pass | Not on this page. |
| S7 | Mixed-regime window | Not on this page. | pass | Not on this page. |
| S8 | Loading, one error with one Retry | Budgets: loading and error with Retry; preview and commands show their refusals in words. | pass | Kept; no empty text with an error (ruling 17). |
| R1 | Checked as admin, reza, omid, sara, leila, farid | Before captures: admin, reza, sara, leila, farid, neda, omid; the demo manager with a budget. | pass | Capture arman (approver) and a budget waiting for approval at build. |
| R2 | omid: no money, layout reads | omid gets "No access"; no money on the page. | pass | Kept. |
| R3 | Decisions follow the role sets and separation of duties | Approve / reject: metrology approver, never the author; adopt: production accounting or manager approver, never the author; SuperAdmin exception. | pass | Kept (ruling 21); reasons made visible (ruling 12). |
| R4 | Finance inputs not editable here | No finance inputs. | pass | Not on this page. |

#### Owner decisions (one per "ask")

1. **Ask 1 (U3, C3): Show the budget record in full (u and c per component, the correlations with r, proposal and decision times)?** — Recommended: **yes**, because a budget is checked from its inputs (GUM, JCGM 100:2008 §8; NIST TN 1297) and the approver must see what he signs; the maker–checker record is complete only with its times (owner 15 Oct 2026, ISO/IEC 17025 ownership).
2. **Ask 2 (U3, D1, M6): Show the unit's tolerance in force and the budget it was adopted from?** — Recommended: **yes, as a backend follow-up** (an additive read), because only an explicit adoption makes a budget the tolerance (E4) and the page's readers cannot tell today whether the tolerance is justified; until then the help points to the period page.
3. **Ask 3 (U3): Add an optional note to the adoption?** — Recommended: **yes**, because a tolerance change alters how every later period closes and its reason belongs in the record (invariant 19); the command already stores it.

#### Doc-code gaps and server items this page touches

| Item | Effect here | Handling |
|---|---|---|
| `api/v2/queries/uncertainty-budgets.ts` comment "Production accounting approves or rejects a proposed budget"; `navigation-items.ts` comment "accounting approves" | Stale since the metrology approver (owner 15 Oct 2026); behaviour is right (`BUDGET_APPROVERS = metrology_approver`) | Comments corrected at build (no behaviour change) |
| DECISIONS 2026-10-15 E4 engineering choice 1 ("production accounting approves") superseded the same day by the metrology role | The help names the metrology approver | Help wording (ruling 18) |
| No read of the unit's tolerance in force on this page | Ask 2 | Backend item in `build-tasks.md` |
| A budget's unit of measure is never checked against the unit (E4 choice 3) | S5 | Help sentence now; a server check flagged |
| The adopt command takes `notes`; the screen never sends it | Ask 3 | Built with Ask 3 (a) |
| pla-sme standards.md: "no universal 0.5–2 %"; "a percent tolerance is not derived from a budget" | The help says tolerance = U, absolute only | Help wording |

No point remains where no option could be recommended.
