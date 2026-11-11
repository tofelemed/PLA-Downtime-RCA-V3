### SME & functional check — Capacity gap (`/pla-analytics/capacity-gap`)
Question the page answers: Which production rates are approved and in force for each unit and product at a given moment (nameplate, demonstrated, sustained and planning, with budget and forecast as references)? How far does each step of the capability chain fall, and which kinds are missing?

Readers and decisions:
- leila (production_engineer) → is the planning rate realistic against sustained capability (Planning ÷ Sustained)? Is a planning or sustained rate missing, which plans need?
- sara (production_accountant) → does the capacity ledger have its basis: an approved sustained rate in force for every unit and product? Where it is "not set", capacity figures read "capacity not applicable".
- reza (manager_approver, the profile approver) → which steps are worth closing (nameplate − demonstrated for debottlenecking, demonstrated − sustained for reliability)? Does a plan ask more than the approved capability? Then he approves rate versions on the profile page.
- bahram (master_data_admin, profile writer) → which kinds are "not set" or in mismatched timebases, to prepare the rate versions that are missing.
- farid (reliability_engineer) → whether the demonstrated − sustained step points to sustainability losses worth an investigation.
- omid (operator) → what his unit is expected to make per hour for each grade. Read only, with no link to the profiles.
- darya, kamran, neda, shirin: not primary readers (no money, no quality and no coding on the page).

Basis:
- Ledger: none applies. The page lists master data: the sustained rate behind the capacity ledger and the planning rate behind the plan ledger, side by side and never added.
- Window: none. One instant: As of, 00:00 plant time of the chosen date, else now.
- Revision: none. Approved profile and rate versions only; drafts, retired and superseded versions never show.
- Grain: one row per approved profile (unit × product × operating mode), at most 200, ordered by unit, product and mode. Gaps and ratios are computed on the server (`domain/profiles/capacity-gap.ts`, decimal.js), and only between rates of the same unit and timebase.

Method:
- Checked against the code only: capacity-gap-page, capacity-gap-filters, capacity-gap-table, capacity-gap-model, use capacity-gap query and types, pla-analytics-page (`bandOf`), declared-access, declared-unavailable, analytics-card, report-card, scope-actions, links (`capacityGapLink`), profile-page and rate-table, route-gates, capabilities, use-loss-accounting-mode; server capacity-gap-v2 controller, dto, service and view, and domain capacity-gap.
- Also the baseline capture `evidence/baseline/light-1440/pla-analytics__capacity-gap.png`, and one read-only look at the dev database: HDPE plant is the only tenant with profiles, and its loss policy v3 is declared, with Extruder 1 as accounting unit.
- The app was not run, so R1 is a code read.
- Only pla-sme applies. The page shows no stop, duration or availability figure, so downtime-sme has nothing to check.
- "ask" rows are resolved by D12 with the recommended answer and marked **Ruling (D12)**. Ruling numbers refer to `what-goes-what-stays.md`.

#### Table A — pla-sme (§6)

| # | Check | What the screen does | Verdict | Change |
|---|---|---|---|---|
| U1 | Personas named with decision | See "Readers and decisions". | pass | — |
| U2 | First screenful answers the question | Filters, then the card and its table, which is the answer. Every rate, gap and ratio column is `nowrap`, so a reason ("different timebases (not converted)") widens the 13-column table past 1440 (code read): the chain cannot be read in one view. | fix | Reasons wrap inside their cell. Step and ratio headings break after their sign onto two lines (same words). Derived "not set" reads "—". The Unit column is hidden for one unit. The sample then fits 1440 (rulings 10, 16, 22). |
| U3 | Every element serves a named reader | Rates and steps serve leila, reza and bahram. Sustained serves sara. Budget and Forecast (references) serve leila and reza. The filters serve all. "Reports & exports ↗" serves money roles as the PLA section's exit (D11-7). | pass | — |
| U4 | Work actions where the decision is made, role-correct | No action on the page. Rate versions are written by `PROFILE_WRITERS` (master_data_admin, manager_approver) and approved by `PROFILE_APPROVERS` (manager_approver) on the profile page. Today nothing leads there. | fix | The product name opens its profile for analysis roles (ruling 11, from D1). |
| O1 | Question, answer, drill | Answer (the table) with no drill. | fix | Product → profile (ruling 11). |
| O2 | Statement rows in owner's order | Not on this page. | pass | — |
| O3 | Scope stated once, before the figures | Units, products and As of sit in a filter row before the table. The instant actually read (`at`) is not shown; with the field empty, "now" is implied only by an ⓘ. | fix | The band holds the controls before the figures. The foot strip states the instant once: "Approved rates in force at 12 Nov 2026 14:05" (rulings 2, 6). |
| O4 | Hands on in work order; back links keep context | Capacity gap is the last tab, and there is no foot strip. Arrival from the Overview's "Rates" drill keeps the units. The profile page's Back only returns to Profiles & rates (`useProfilesBack` accepts `/setup/profiles` only); the browser's Back returns here. | fix | Foot strip with the instant and no "Next" (last tab, ruling 6). The profile page's Back is out of scope (flagged in `build-tasks.md`). |
| M1 | Labels match GLOSSARY and statement labels | Kind labels are the shared `RATE_KIND_LABELS`. One rate version reads "28 t per hour" here and "28.00 t/h" on its profile page. "Sustained" is a rate here and "Sustained capacity" is a quantity on the Overview: two words for two figures, which is correct. | fix | Rates in the profile page's format `t/h` (ruling 13). |
| M2 | Unit once per heading; currency named | Rates carry their unit per cell, which is required: kinds of one row can differ in timebase, and rows can differ in unit. Steps carry **no unit at all** ("17.876543211"). No money on the page. | fix | Steps show the upper kind's unit from the response, "17.88 t/h" (ruling 14). Rates keep it per cell (ruling 13). |
| M3 | Signs as the server sends them | A step is negative when the lower kind is higher (server string); no abs(). | pass | Kept with the plant's minus (`formatDecimal`). |
| M4 | Basis on screen or in the dialog | "Only approved, effective-dated rate versions in force at the As of date" is in the help; "empty = now" is in the field's ⓘ. The 00:00 reading is stated nowhere. | fix | Help part "As of and approval" (00:00 plant time, empty = now, approved only, master data, nothing provisional) and the foot strip's instant (rulings 6, 8). |
| M5 | Every percentage names its whole | The gap ratio is a bare fraction under the word "ratio", with no whole. Ratio columns name the whole in the heading but print a fraction. | fix | Percentages from `formatRatio`. A step heading's second line names the whole, "% of Nameplate"; ratio headings already do (rulings 14, 15). |
| M6 | Same word, same server field | "Gap" here is a step between two rates. In the PLA vocabulary, "Gap" is target − actual (§4). The two never meet on one screen; the page name keeps the word. | fix | The help says it is not the production gap (ruling 21). |
| M7 | OEE kind and availability scope labelled | Not on this page. The help says that operational OEE measures performance against the sustained rate, without "ISO 22400" (05-oee ruling 11). | pass | — |
| M8 | Dates and digits follow plant settings | Rates, steps and ratios print raw Latin strings with up to nine decimals. The limit prints in Latin digits. The As-of field follows the plant calendar. The query reads 00:00 in the plant zone (`startOfPlantDayUtc`). | fix | `Quantity` and `formatRatio` in the plant's digits; the limit via `useNumberFormat`; the foot strip via `formatShortDateTime` in the plant zone and calendar (rulings 6, 9, 13–15). |
| C1 | Everything of today is in "what stays" | Every column, kind, reason, filter, URL parameter, state, the truncation note, the empty text, the exit, the declared rule and the Overview drill. Moved: filters into the band; the ⓘ into the help; truncation above the table. Removed only as repeats: derived "not set", "ratio", the constant Unit column, and the visible card title. | pass | Rulings 2–10, 16. |
| C2 | Warnings stay visible | "not set" stays in the kind's cell. Mismatch and zero-base reasons stay in their cells. Truncation stays on screen as the warning note. No provisional or incomplete state exists (master data). | pass | Ruling 9, 16. |
| C3 | Identity checkable | Gap = upper − lower; share = gap ÷ upper; utilisation = numerator ÷ denominator. All are on the server. Today the help states the first two in a sentence. | pass | "How the figures fit together" states all three (ruling 8). |
| C4 | Optional rows when non-zero | Not on this page. | pass | — |
| C5 | Export rules and disabled reasons kept | No export on the page. "Reports & exports ↗" is money-gated, as today. | pass | Ruling 18. |
| D1 | Every KPI, tile, bar and row drills | No link anywhere. | ask | **Ruling (D12)**: the product name opens its profile (`/planning/profiles/<profileId>`, new one-line `profileLink` over the existing route) for `canViewAnalysis` roles, and is plain text for operators. Steps and ratios have no rows of their own; the help says so (ruling 11). Owner rule "every KPI drills down", invariant 16. |
| D2 | Drills keep the scope | The profile link opens exactly the approved profile version of the row (its id). Units and product are inherent in it. | pass | — |
| D3 | A figure without a target says why | Steps, ratios, Budget and Forecast would have no link of their own. | fix | Help, "Where the figures lead": steps and ratios come from the two rates beside them; Budget and Forecast are versions of the same profile (ruling 8). |
| D4 | Target total matches or difference stated | The profile page lists every version (drafts, superseded and retired included), while this page shows the approved one in force. The Overview's "Rates" drill arrives with a window, but the waterfall used the sustained rate in force in each period, and this page shows one instant. | fix | The help says both (rulings 8, 20). |
| D5 | Event ↔ accounting links survive | Not on this page. | pass | — |
| S1 | Incomplete: share and periods left out, once | No coverage applies (no periods). The list is incomplete when truncated: "Only the first 200 profiles are shown: …", once. | pass | Moves above the table as the warning note (ruling 9). |
| S2 | Provisional marker rules | Not on this page: approved versions only, so nothing is provisional and no marker shows. | pass | The help says so (ruling 8). |
| S3 | Empty names what is missing | "No approved production profile is in force for these units and products at this date." | pass | Kept; where profiles are approved goes into the help (ruling 19). |
| S4 | Unknown stated with reason | "not set", "different units (not converted)", "different timebases (not converted)", "zero base". "not set" repeats in every step and ratio of a missing kind. | fix | Derived "not set" reads "—", and the kind's own cell keeps "not set" in the same row. The help defines "—" (ruling 16). |
| S5 | Mixed units or currencies | Different units or timebases are never converted: the step is null with its reason. Units are given per cell. | pass | — |
| S6 | Declared mode | The tab is left out and the note is shown. While the accounting mode loads, the computed layout and its request flash. The page is hidden plant-wide, although a declared policy applies to its accounting unit only (HDPE-TRAIN: Extruder 1; EXT-Line2 stays computed but has no profiles). | fix | Wait for the mode (page 5 ruling 14, shared). The plant-wide hiding is recorded as an open point (ruling 17). Invariant 14. |
| S7 | Mixed-regime window | Not on this page. | pass | — |
| S8 | Loading keeps labelled figures; one error per request | One request: skeleton, refreshing bar over the kept rows (same tenant), one error with Retry. The foot strip waits for data. | pass | — |
| R1 | Checked as admin, reza, omid, sara, leila, farid | Code read: one layout for every role. The exit shows for money roles; the profile link for analysis roles. | pass | Live check at build as admin, reza, omid, sara, leila, farid and bahram on HDPE-TRAIN (declared note). The computed layout is checked through the unit tests and the sample, because no computed tenant in the dev database has profiles. |
| R2 | omid: no money, layout reads without it | No money on the page. omid has no exit and no profile link, and the table reads the same. | pass | — |
| R3 | Approve / certify / submit follow role sets | Not on this page. Profile approval stays on the profile page (`PROFILE_APPROVERS`). | pass | — |
| R4 | Finance inputs not editable | No input is editable here. Rates are master data, edited on the profile page by profile writers. Budget and Forecast are imported references. | pass | — |

Owner decisions (one per "ask"), all resolved by D12:
1. Ask 1 (D1). Should rows, which drill nowhere today, lead to the rate versions behind them?
    - Recommended and taken (**Ruling (D12)**): yes. The product name opens its profile (`/planning/profiles/<profileId>`), whose page lists every rate version with its effective dates and state.
    - The link comes from a one-line `profileLink` added to `model/links.ts` over the existing route.
    - It shows for every role that can open Profiles & rates (`canViewAnalysis`); operators get plain text.
    - Steps and ratios get no link, and the help says why.
    - Why: every KPI drills down (owner rule, invariant 16). The name-cell link is the pattern of pages 3, 5 and 7. No builder existed, so the new one is flagged.

Open points (a recommendation is taken; the product question stays with the owner):
- **As-of instant.** A chosen date is read at 00:00 plant time (`startOfPlantDayUtc`), while the PLA window reads plant dates from the policy's production-day start. HDPE-TRAIN's profiles took effect at 06:00 on 17 Oct, so "As of 17 Oct" finds none. Kept as is (ruling 5): a redesign changes no behaviour. The foot strip now shows "00:00", so the reader can see the reason.
- **Declared plant-wide.** The page is hidden when the plant's loss policy is declared, although that policy applies to its accounting unit only and other units keep capacity figures (ruling 17). Kept as is: invariant 14 and the guide name this page as not available on a declared plant.

Doc-code gaps touched:
- `figure-sources.md` §3 says Capacity gap has no drill; it gains the profile link (ruling 11).
- `KIND_DEFINITIONS` says the planning rate belongs to the "plan ledger". The guide (§3.2, §3.3) says plan periods split the target over shift instances × approved rates, while pla-sme §3.1 prices plan-ledger losses at "target ÷ eligible planned time". The help keeps the code's words and says the plan uses the planning rate to split its target, which is what both say.
- The e2e journey `marun-hdpe-tiers-readonly.spec.ts` still expects the computed page and the definitions box on HDPE-TRAIN (defect 8); it is updated in the build.

Nothing here changes anything the owner approved for pages 1–7. Rulings 10 and 16 follow page 3's constant-column rule and page 7's each-fact-once wording.
