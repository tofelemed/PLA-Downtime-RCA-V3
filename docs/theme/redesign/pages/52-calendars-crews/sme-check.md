### SME & functional check — Calendars & crews (`/setup/calendars`, `/planning/calendars/new`, `/planning/calendars/:versionId`, `…/edit`)

Skill: `pla-sme` §6 (the calendar sets scheduled time and the production day, the basis of periods, sustained capacity, operational availability and time-based plan targets). Checked against the code (files in `what-goes-what-stays.md`) and the before captures (`evidence/pages/52-calendars-crews/before/`: admin 1440 / 1000 / 390, day and night; reza, sara, leila, farid, neda, omid; `version/before/` 1440 and 390; `evidence/pages-demo/52-calendars-crews/before-demo/` 1440 and 390).

Question the page answers: Which schedule (shifts, production day, holidays, exclusions) governs each unit on each day, which version of it is in force, who works which shift — and, for a calendar writer, how to prepare, check and publish the next version.

Readers and decisions:
- bahram (master_data_admin) and reza (manager_approver), calendar writers → draft a version, preview it against what is stored, publish it, add crews and rotations.
- leila (production_engineer) → which shifts and production days her plan's periods will have (time-based plans take schedule × rate).
- sara (production_accountant) → which calendar a period used, why a period is short or excluded (holiday, exclusion), whether the production day matches the accounting day.
- farid (reliability_engineer) → whether a stop fell inside scheduled time (it counts against availability) or in an exclusion.
- neda, darya, kamran, arman, mina → look-up only.
- admin → all of it.
- omid (operator) → no analysis page: the route gate.

Basis: no ledger figure on the page; scheduled time is the server's (preview `scheduledSeconds`, instance durations). Window: each version's production days `[effective from, effective to)`. Revision: not applicable (calendar versions: Draft → Published; published is frozen). Grain: shifts of the calendar; a declared day-grain unit (HDPE-TRAIN Extruder 1) runs on its own calendar (00:00 day start, one 24 h shift). Time: plant zone in the shell; the calendar's own zone for its local times and exclusions; week start from the plant setting (Saturday, HDPE-TRAIN).

| # | Check | What the screen does | Verdict | Change |
|---|---|---|---|---|
| U1 | Each persona named with the decision | See "Readers and decisions". | pass | — |
| U2 | First screenful answers the question | List: a labelled select, then the versions; but which version governs today, and that Extruder 1 runs on its own calendar, are not on screen (site view). | ask | Band, card (rulings 3–5); in force → Ask 52.1; own calendars → Ask 52.2. |
| U3 | Every element serves a named reader | Versions (all), crews (writers, sara for shift labels), preview (writers, sara, farid). The crew select under the calendar select serves crews but reads as scoped by the calendar. | fix | Two views (ruling 2). |
| U4 | Work actions where the decision is made, by server role set | "New calendar version" in the header; "Add crew / Add rotation" in a card head; "Publish" beside "Save draft"; all on `CALENDAR_WRITERS`. The drafter may publish alone. | ask | Actions into card heads (rulings 4, 10, 21); second person → Ask 52.3. |
| O1 | Question → answer → drill | List → version page (row) → shifts, holidays, preview. | pass | Kept; facts before tables (ruling 16). |
| O2 | Statement rows in the owner's order | No statement. | pass | Not on this page. |
| O3 | Scope stated once, before the figures | Labelled "Calendar of" outside a band; the version page states the scope in a description line. | fix | Bands (rulings 3, 15). |
| O4 | Hands on in work order; back links keep context | `?unitId=` and `?back=` kept; two ways back on the version page; no "Next". | fix | One exit "All calendars ↗" (ruling 15); views with "Next: Crews →" (ruling 2). |
| M1 | Labels match GLOSSARY and PLA words | "Operational day", "operational date" where the PLA pages say "production day"; "Shift templates", "override". | fix | Ruling 22. |
| M2 | Unit of measure once; currencies named | Durations through `DurationText`; no quantity, no money. | pass | Not on this page (money). |
| M3 | Signs as sent | No signed figure. | pass | Not on this page. |
| M4 | Each figure's basis on screen or in the help | The in-force rule and the reduced-holiday rule sit behind ⓘ toggletips; the reduced-holiday text is stale (says shifts are not shortened; `shift-generator.ts` keeps only the working windows). What scheduled time feeds is said nowhere. | ask | Corrected help (ruling 7); in force → Ask 52.1. |
| M5 | Every percentage names its whole | None. | pass | Not on this page. |
| M6 | Same word, same server field | "Shifts" = the version's shift count; preview "Scheduled" = server scheduled seconds. | pass | — |
| M7 | OEE kind labelled | No OEE; the help says scheduled time is the availability basis (operational OEE, stops inside the schedule count against it). | pass | Help (ruling 7). |
| M8 | Dates, digits, calendar per plant settings; zone once | Entry-form dates ("2026-10-17"); time zone on every row and in the shell; weekdays typed as ISO numbers with Monday = 1 on a Saturday-week plant. | fix | Short dates (rulings 5, 25); zone column only when it differs (ruling 5); weekday names and toggles in the plant week order (rulings 17, 19). |
| C1 | Everything of today in "what stays" | Fields, columns, crews, dialogs, preview, publish result, redirects, test ids: listed. The "Preview" step is merged into one button (ruling 20), not removed. | pass | — |
| C2 | Warnings stay visible | DST, reduced holiday without windows, crew conflict and time-zone fallback warnings shown in the preview. | pass | Kept as one warning note (ruling 20). |
| C3 | The identity is still checkable | No statement identity. Preview: scheduled total and instance durations are the server's; differences against what is stored kept. | pass | Not on this page (identity). |
| C4 | Optional rows when non-zero | Preview differences: today all four counts, zeros included. | fix | Only non-zero differences, "No change" at all zeros (ruling 20). |
| C5 | Export rules and disabled reasons | No export. "Run preview" says why it is disabled; "Publish" only in a `title`; "Add rotation" says why. | fix | Reasons beside the buttons (rulings 18, 20, 21). |
| D1 | Every KPI, tile, bar and row links to its rows | Version rows open the version; the shift count opens nothing (it is the version's). | pass | Kept. |
| D2 | The drill keeps the scope | `?unitId=` and `?back=` kept. | pass | Kept. |
| D3 | A figure without a target says why | Shift count: its rows are on the version page (the row's link). | pass | — |
| D4 | Target's total matches the source basis | Not on this page. | pass | — |
| D5 | Event ↔ accounting links survive | Not on this page (periods are linked from the plan pages). | pass | — |
| S1 | Incomplete: share counted, left-out said once | Preview over ≤ 62 days; the limit is a server refusal through `RefusalNotice`. | pass | Help names the limit (ruling 20). |
| S2 | Provisional marker | Not applicable: drafts are never used; only published versions generate shifts. | pass | Help (ruling 7). |
| S3 | Empty names what is missing | "No calendar versions for this calendar yet." does not say that the site calendar then applies; empty holidays and exclusions show nothing. | fix | Rulings 8, 16. |
| S4 | Unknown: "—" / "Not available" with reason | "open-ended" for no end; no "—". | pass | — |
| S5 | Mixed units or currencies | None. | pass | Not on this page. |
| S6 | Declared mode | A declared day-grain unit runs on its own 24 h calendar; nothing on the site view says so. | ask | Ask 52.2. |
| S7 | Mixed-regime window | Not on this page. | pass | — |
| S8 | Loading, refreshing, one error with one Retry | Version list error with Retry; version read error through `DataState`. | pass | Kept. |
| R1 | Checked as admin, reza, omid, sara, leila, farid (+ neda) | Before captures for each; bahram (calendar writer) not captured: same as reza by code. | pass | — |
| R2 | omid: no money, layout reads without it | omid gets the gate, without an eyebrow. | fix | Gate eyebrow (ruling 23). |
| R3 | Approve / publish follow server role sets and separation of duties | Publish by any calendar writer, the drafter included (no SoD check); the plant's guide uses two people. | ask | Ask 52.3. |
| R4 | Finance inputs not editable from analysis pages | Not on this page. | pass | — |

Owner decisions (one per "ask"):
- U2, M4: Ask 52.1 — Should the pages say which version governs today and who published it? — Recommended: (a) an `inForce` server field and the drafter / publisher line, because the in-force rule is the server's and scheduled time is the basis of capacity, availability and time-based targets (M4; page 33 Ask 33.2 precedent).
- U2, S6: Ask 52.2 — Name the units on their own calendar on the site view? — Recommended: (a) yes, from a server read, because a reader of the site view cannot otherwise know that the accounting unit runs on another day and shift pattern (§3.3).
- U4, R3: Ask 52.3 — A second person to publish? — Recommended: (b) separation of duties on publish (drafter ≠ publisher, SuperAdmin excepted), because every other baseline input needs a second person (R3, invariant 19) and exclusions decide what counts as loss.
