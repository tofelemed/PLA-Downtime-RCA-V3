### SME & functional check — Period page (`/plans/:planId/periods/:periodId` and `/actuals`, `/review`, `/value`, `/history`)
Question the page answers: For this one production period, is the shortfall explained (statement, checks, loss lines), are its inputs right (actuals, adjustments, dispositions), may it be submitted, approved and its day certified, what is the loss worth, and what happened to it?

Readers and decisions:
- leila / shirin (production_engineer): are the loss lines complete and coded; recompute; submit for approval; propose an actuals adjustment; shirin verifies the shift's (day's) coding.
- sara (production_accountant): is the balance defensible (Unaccounted with its state, tolerance, bridges); write bridges; approve or reject (never her own work); propose a correction of a locked month.
- reza / maryam (manager_approver): approve or reject; certify the day (not if they submitted a shift of it); approve adjustments; verify coding; reopen for revision.
- neda (quality_approver): record and decide lot dispositions on Actuals & quality.
- mina (integration_admin), arman (metrology_approver): actuals provenance (sources, coverage, substitution); tolerance and its uncertainty budget.
- farid (reliability_engineer): which loss lines justify an investigation ("Start investigation for this loss line"); the stops behind the cross-check.
- kamran (finance_approver): restatement posting; darya / kamran: the period's value in the policy view.
- omid (operator): Actuals & quality only (redirected there); records dispositions; no money, no Review & close.

Basis: ledger **plan** for the statement and loss lines always; the band's Ledger choice switches the raw calculation highlight, the waterfall and the Value query (capacity not computed on declared periods) · window = the period `[utcStart, utcEnd)`, one unit · revision = **current** (the open draft or review, else the approved one), option "Approved revision" (`view=approved`) · grain/basis = the period's own run (HDPE-TRAIN: day + declared; the coding gate then counts production loss events and the stops give the cross-check only).

Checked against code only: every file listed in `what-goes-what-stays.md` › "What is there today", `model/display.ts` (gates), `model/workflow-blockers.ts`, `model/month-lock.ts`, `model/loss-accounting-statement.ts`, `model/statement-help.ts`, `model/residual-state.ts`, `model/coding-gate-text.ts`, `coding/verify-reason.ts`, `coding/period-stops-href.ts`, `hooks/use-workflow-actions.ts`, `auth/server-role-sets.ts`, `auth/capabilities.ts`, `auth/approval-gate.ts`, `pla-analytics/model/declared-access.ts`; baseline screenshot `evidence/baseline/light-1440/plans__planId__periods__periodId__.png` (admin, 10 Nov, 29 Oct day period); demo record of 29 Oct. The app was not run, so R1 is a code read.

pla-sme and downtime-sme both apply: the page accounts the period (pla-sme) and shows its stops through the coding gate, verification counts, the uncoded and not-verified drills and the stops cross-check (downtime-sme). rca-sme: only the "Start investigation for this loss line" link and the RCA chip, unchanged; nothing to check. An "ask" row is resolved by D12 with the recommended answer and marked **Ruling (D12)**. Ruling numbers refer to `what-goes-what-stays.md`.

#### Table A — pla-sme (§6)

| # | Check | What the screen does | Verdict | Change |
|---|---|---|---|---|
| U1 | Personas named with decision | See "Readers and decisions". | pass | — |
| U2 | First screenful answers the question | Today at 1440 the statement starts at about 520 px, after breadcrumb, h1, description, the h2 window, a scope line, a badge row, the toolbar, the strip, the section links and an h2 (baseline). Proposal: header, band, strip, tabs, then the statement at about 330 px. | fix | Rulings 1, 4, 8, 10, 11. |
| U3 | Every element serves a named reader | Every region serves a reader above, except the calculation engine version ("Details"), which serves no decision on this page. | ask | **Ruling (D12)** within C1 (engine version leaves; ruling 10). |
| U4 | Work actions where the decision is made, role-correct | Submit (strip and Approval card, never both on screen), Approve / Reject / Reopen / Cancel on Review & close, Certify on the day card, adjustments and dispositions on Actuals & quality, export on History & exports. Gates follow `PERIOD_WRITERS`, `REVISION_APPROVERS`, `DAY_CERTIFIERS`, `ADJUSTMENT_APPROVERS`, `DISPOSITION_*`, `BRIDGE_WRITERS`, `CORRECTION_PROPOSERS`, `POSTING_DECIDERS`. Kept. | pass | — |
| O1 | Question → answer → drill | Statement (answer) → checks and flags → loss lines (rows) → waterfall. Kept; the band and strip shrink so the answer leads. | pass | Ruling 11 (Reconciliation first). |
| O2 | Statement rows in owner's order | Page 2's statement, unchanged: 10 rows, optional rows when non-zero, totals bold, recovery between gross and net. | pass | — |
| O3 | Scope stated once, before the figures | Today the period four times, the unit three, the plan three, the revision five; no way to choose another period except two neighbour links. | ask | **Ruling (D12)**: see Ask 1. Band = period selector, ‹ › steppers, unit, revision and ledger selects; window and plan once in the foot strip (rulings 2–5, 12). |
| O4 | Hands on in work order; back links keep context | No foot strip. Back returns to the unfiltered grid; the event origin ("Back to the event") works. | ask / fix | **Ruling (D12)**: see Ask 2 (foot strip per tab, ruling 12). Fix: "Period accounting ↗" restores the grid's filters from `gridSearch`, steps carry it (rulings 3, 6). |
| M1 | Labels match GLOSSARY and statement labels | Statement labels from `statementRows`. The residual badge says "Within tolerance" / "Above tolerance" where the grid row says "Balanced" / "Unaccounted" for the same flag (defect 2). | fix | Grid words (`RESIDUAL_LABELS`) on the badge (ruling 14). |
| M2 | Unit once per heading; currency named | Statement: unit in the heading (page 2). Scope line "Unit: t" and waterfall "Unit: t" repeat it; the waterfall table has the unit per cell; candidates per row (one slice unit). Money names its currency. | fix | "Unit: t" badges go; "Change (t)", "Running total (t)" (rulings 10, 19). |
| M3 | Signs as the server sends them | Recovery "−" when non-zero, shortfall and unaccounted signed, waterfall deltas signed, restatement change signed. Kept. | pass | — |
| M4 | Basis on screen or in the dialog | The statement help states window texts of the PLA page (defect 1); "as of" and the policies sit in the header and "Details"; the capacity note is on screen. | fix | Period help with Checks, Stops cross-check, Raw calculation, Ledger and Data basis (ruling 13); "as of" and policies into Data basis (ruling 10). |
| M5 | Every percentage names its whole | "coverage 100 %" (share of the slice's time with measured actuals), "Coded stop time 96 %" / "coded share of the shortfall" (gate names it), "62.5 % of the shortfall" (derivation). Coverage names no whole on screen. | fix | The Actuals help names it (ruling 20). |
| M6 | Same word, same server field | "Attributed" in the approve dialog and the day certify dialog is the slice / roll-up `attributed` (bridges included), the statement's row is "Net accounted loss": different words already. "Unaccounted" = statement row = slice residual (same revision). "Residual" in the certify dialog roll-up ("residual 0.00 t"). | pass | "residual" in the certify dialog is listed in Doc-code gaps; no change (dialog unchanged, ruling 25). |
| M7 | OEE kind / availability scope | No OEE or availability on this page; the ledger comparison labels "Availability / Performance / Quality" as loss kinds per ledger. | pass | Not on this page. |
| M8 | Dates and digits follow plant settings | Plant date format and digits, but "2026-10-29 10:33 (+03:30 Asia/Tehran)" on every time. | fix | Short form, zone once (ruling 24). |
| C1 | Everything of today is in "what stays" | Listed region by region. Two items leave: the calculation engine version (behind "Details") and the strip's "Review & close" link (the tab is the same target). Paragraphs move into help dialogs; the window, plan and run time into the foot strip. | ask | **Ruling (D12)**: see Ask 3 (rulings 8, 10). |
| C2 | Warnings stay visible | Provisional (statement marker, strip badge), stale (note under the strip on every tab), returned (note), month lock (note), declared flags (warning badges, today grey text), identity mismatch (warning badge), budget failed (danger tolerance badge in the Checks line), waterfall not closing (danger badge), excluded slices (warning note), "Not coded" (warning badge), "Provisional value". | fix | Rulings 8, 9, 14, 18, 19, 22. |
| C3 | Identity checkable | Statement rows in order and the identity lines with figures in its help. Kept. | pass | — |
| C4 | Optional rows when non-zero | Transition, classified unaccounted, tolerance adjustment (`OPTIONAL_ROWS`). Kept. | pass | — |
| C5 | Export rules and disabled reasons kept | Export only for an approved shown revision; otherwise the export section is absent, so nobody is told why. | ask | **Ruling (D12)**: see Ask 4. Card always shown; disabled with "Exports carry approved figures only: …" (ruling 23). |
| D1 | Every KPI, tile, bar, row drills | Statement rows: their lines are below on the same tab. Loss lines: cause event links, "How was this calculated?", Start investigation. Coding gate: uncoded and not-verified lists. Stops cross-check: opens nothing. Waterfall bars: no link (rows are the loss lines above). | ask | **Ruling (D12)**: see Ask 5. Cross-check → `periodStopsHref(view, 'all')` (ruling 15); the waterfall help says its rows are the loss lines (ruling 19). |
| D2 | Drills keep the scope | Section links, steps and the selector keep `view`, `ledger` and other parameters; event links carry the period as their back target; the stops lists carry unit and period window. | pass | — |
| D3 | A figure without a target says why | Waterfall bars and statement rows: the help says the loss lines on the same tab make them up. | pass | Rulings 13, 19. |
| D4 | Target total matches the source basis or the difference is stated | The raw calculation is labelled "before loss-line decisions"; the statement is after decisions; the day statement and the roll-up state their revision rules ("approved shifts", provisional marker). | pass | Raw-calculation sentence into help (ruling 16). |
| D5 | Event ↔ accounting links survive | "Back to the event" (event's Periods tab, `listSearch`), event links with `listSearch`, the statement's `source=event:` links elsewhere. Kept at the band end. | pass | Ruling 6. |
| S1 | Incomplete: share and periods left out, once | Waterfall "Totals are incomplete — Slices left out: …"; day statement "n periods of this day are not in the statement yet …". | pass | One warning-note look for the waterfall (ruling 19); the day statement keeps its note (D11). |
| S2 | Provisional marker rules | The statement marker "Provisional" unless the revision is approved; the strip badge says the lifecycle; the scope line said "Provisional" again. | fix | One marker per card plus the strip (ruling 8). |
| S3 | Empty names what is missing | "No automatic candidates in this run (no planning rate over the scheduled time, or no loss events).", "No calculated slices yet (recompute the period).", "No adjustments …", "No dispositions recorded …", "No valuation …". Kept. | pass | — |
| S4 | Unknown is stated | Null figures "—"; "Not valued (<reason>)"; "Unknown code"; "No actuals calculated for this product yet."; "Not calculated yet". Kept. | pass | — |
| S5 | Mixed units / currencies | Per slice figures with their unit; the statement is the server's (null with `uom_mixed`); one currency tile at a time. | pass | — |
| S6 | Declared mode | Declared lines show the OT shortfall and share; cross-check beside the checks; recovery shares; "Capacity figures not available (declared basis)" status; but the Ledger control offers Capacity (defect 3). | fix | Capacity option disabled with the reason (ruling 5; invariant 14). |
| S7 | Mixed-regime window | One period, one regime; the day panel lists the day's periods with their own shift names. | pass | Not on this page (single period). |
| S8 | Loading keeps labels; one error per request with Retry | Plan error: header "Period", no Retry. Period error: the "no revision" detail for any failure, no Retry. Section reads (SLA, day, history) keep their own error states. | fix | Band stays, Retry, 404-only detail (ruling 7). |
| R1 | Checked as admin, reza, omid, sara, leila, farid (+ darya / kamran) | Code read per role (see the map's "By role"). Live check at build. | pass | Live check at build on HDPE-TRAIN. |
| R2 | omid: no money, layout reads without it | omid reaches Actuals & quality only; no money there; band end "Events ↗"; no Next link. | pass | Ruling 12 (no Next for omid). |
| R3 | Approve / certify / submit follow role sets | Server role sets mirrored; separation of duties by `reviewGate` / `approveGate` / `bridgeGate` / day submitter rule; but Submit (Approval card), Reject and Certify disabled without a reason. | fix | Reasons wired (ruling 21). |
| R4 | Finance inputs not editable | Valuation view toggle is a display choice; the posting decision is finance's own action (POSTING_DECIDERS). No policy, rate or FX edit. | pass | — |

#### Table B — downtime-sme (§6)

| # | Check | What the screen does | Verdict | Change |
|---|---|---|---|---|
| U1 | Primary user and persona named | shirin / reza / leila verify coding; omid codes on the Event Hub (reached from the uncoded link); farid investigates; sara reads. | pass | — |
| U2 | Decision fits one line, first figure answers | Stops on this page answer "is the period's stop coding complete enough to submit / certify": the coding verdict leads its card. | pass | Verdict as a badge (ruling 21). |
| U3 | Writers reach Code / Close in one click | "n stops uncoded" opens the Event Hub with exactly those stops, where Code is inline. | pass | — |
| U4 | Reliability page shows failures, exposure, repair | Not a reliability page. | pass | n/a: no MTBF / MTTR here. |
| O1 | Band before figures; scope once | Band with the period, unit and view; the stop counts belong to this period. | pass | Rulings 2–5. |
| O2 | Headline first, breakdown, then stops | Verdict → counts → failed rules → verification → Verify; stop records one click away. | pass | — |
| O3 | Definitions behind `?`; tabs for distinct questions; foot strip | Gate rules (95 % shift, 99 % day, verification never gates) are not stated on screen; tabs kept; foot strip added. | fix | "Stop coding" help (ruling 21); foot strip (ruling 12). |
| M1 | Unit and basis per figure | Stop counts, "coded stop time 96 %" with target, cross-check in tonnes with "recorded in stops". | pass | — |
| M2 | Availability names its denominator | No availability here. | pass | n/a. |
| M3 | MTBF / MTTR basis | None here. | pass | n/a. |
| M4 | Schedule classes separate or labelled | No class totals here; the cross-check is the union of stop time (all classes) × planned rate. | pass | The cross-check help names the union (ruling 13). |
| M5 | Calendar vs scheduled vs period window | The period window throughout; the stops list uses the period window as explicit bounds ("This period"). | pass | — |
| M6 | Micro-stop inclusion stated | Not shown here. | pass | n/a. |
| M7 | One duration format; plant zone | `DurationText` for derivation windows and SLA ages; zone on every time today. | fix | Zone once, short dates (ruling 24). |
| M8 | Glossary words, one word for uncoded | "uncoded" in the gate, "Not coded" chip on lines (two words, as across the app, G7); "this shift's stops" on day / declared periods (defect 7). | fix | Regime wording for verify (ruling 21); G7 kept as listed. |
| M9 | Lost quantity basis | Computed: candidates from recorded events with rate; declared: lines from OT shares, stops give only "Stops cross-check". | pass | — |
| M10 | Equivalent downtime apart | Fractional stops become performance candidates; not added to stop time here. | pass | — |
| C1 | Nothing removed | Every coding, verification and cross-check item stays. | pass | — |
| C2 | Uncoded stops present | Uncoded count, link to the uncoded list, "Not coded" on lines. | pass | Warning badge (ruling 18). |
| C3 | Not-classified time present | No class split on this page. | pass | n/a. |
| C4 | Ongoing and carry-in | Not shown; the coding gate counts the period's stops. | pass | n/a. |
| C5 | Totals include the absent | Periods without a plan: out of scope here (defect 10, flagged). | pass | — |
| C6 | Each fact once | Day coding gate shown in the day card and again in the certify dialog (by design: what is signed). | pass | Dialog unchanged (ruling 25). |
| D1 | Each KPI opens its stops | Uncoded → list; waiting for verification → list; cross-check → nothing. | ask | **Ruling (D12)**: Ask 5 (ruling 15). |
| D2 | Drill list says which filters it carries | The Event Hub opens with "This period", the unit and the window bounds; a list of overlapping events can include a stop that began in the previous period. | fix | The "Stop coding" help says so (ruling 21). |
| D3 | Stop row opens the event; Back returns | Event links carry `listSearch`; the event's back returns to the period. | pass | — |
| D4 | "Not coded" opens uncoded stops with Code | Yes, `periodStopsHref(view, 'uncoded')`. | pass | — |
| D5 | MTBF / failures never linked to unplanned stops | Not on this page. | pass | n/a. |
| D6 | Loss → accounting; Start investigation | Loss lines have "Start investigation for this loss line" (RCA writers) and the RCA chip. | pass | — |
| S1 | Loading keeps context | Band stays while loading (ruling 7). | fix | Ruling 7. |
| S2 | Empty says why | Gate card hidden without stops; certify dialog says "No stops on this day." / "No production loss events on this day.". | pass | — |
| S3 | Error keeps other panels, Retry | Each section read has its own state; period error gets Retry. | fix | Ruling 7. |
| S4 | Ongoing | Not shown. | pass | n/a. |
| S5 | Uncoded, unverified, verified, pending distinct | Counts: with a reason, investigation pending, uncoded; verified / waiting; failure detail validated. | pass | — |
| S6 | Null figures "—" with reason | Kept. | pass | — |
| S7 | Partial data | Actuals coverage and findings on Actuals & quality. | pass | — |
| S8 | MQTT feed gaps visible where relevant | Feed gaps are on the Event Hub and integration pages; a quarantined stop never reaches the period. | pass | n/a here. |
| S9 | Declared plant explained; cross-check named | "Production loss coding" wording, "Stops cross-check: … recorded in stops", the declared derivation rows. | pass | Cross-check help (ruling 13). |
| S10 | Provisional / Approved once | Strip badge and statement marker (ruling 8). | fix | Ruling 8. |
| R1 | Operator: Code visible, no money, no export | omid codes on the Event Hub, not here; on this page only Actuals & quality, no money, no export. | pass | — |
| R2 | Accountant read-only, no dead buttons | sara sees no Verify (not a verifier) and no coding controls. | pass | — |
| R3 | Verifier rules | Verify for `STOP_VERIFIERS`; disabled with "Code the n uncoded stops first: …"; the server skips own coding and reports "skipped (… coded by you)". | pass | Regime wording (ruling 21). |
| R4 | Reliability engineer | farid: Start investigation on loss lines; failure validation is on the event page. | pass | — |
| R5 | Separation of duties with a non-admin | Live check at build as shirin / reza on someone else's coding (admin bypasses). | pass | Live check at build. |

Owner decisions (one per "ask"), all resolved by D12:

1. **Ask 1 (O3).** Should the period page get a period selector with ‹ › steppers in a band, which adds a way to choose a period that today exists only on the grid and through two neighbour links?
   - Recommended and taken (**Ruling (D12)**): yes. `ObjectSearchSelect` single mode lists the unit's periods in the plan, newest first; ‹ newer / › older use today's exact neighbour queries; disabled steppers say why (rulings 2, 3).
   - Because the owner's object-page rule asks for the selector first with ‹ › steppers, and page 9 took the same answer for the plan.

2. **Ask 2 (O4).** Should each tab get a foot strip with a forward link, and where to?
   - Recommended and taken (**Ruling (D12)**): yes; Next is the following tab, and "Month close" after History & exports; no Next for an operator (ruling 12).
   - Because the owner's foot strip rule asks for the selected item once and the next step in work order; approved periods lead to month close (pla-sme §3.4), as page 9's foot strip says.

3. **Ask 3 (C1).** May two items leave the screen: the calculation engine version (behind "Details") and the strip's "Review & close" link?
   - Recommended and taken (**Ruling (D12)**): yes (rulings 8, 10).
   - Because the owner's dialog rule excludes build and engine metadata, and the engine version serves no reader's decision; the link duplicates the tab directly below it (owner: no duplicate actions). Run time and policies stay (foot strip, help).

4. **Ask 4 (C5).** Should the export card show disabled with a reason on non-approved revisions instead of being absent?
   - Recommended and taken (**Ruling (D12)**): yes (ruling 23).
   - Because invariant 19 says disabled actions say why and exports carry approved content only; today a writer on a draft has no way to learn why there is no export.

5. **Ask 5 (D1, both tables).** Should the stops cross-check figure link to the period's stops?
   - Recommended and taken (**Ruling (D12)**): yes, with the existing `periodStopsHref(view, 'all')` (ruling 15).
   - Because every figure drills to its rows (pla-sme D1, downtime-sme D1) and D11 approved drills through existing builders; the cross-check is stop time × planned rate, so its rows are those stops.

Doc-code gaps touched:
- `model/period-neighbours.ts` says the previous query is exact; the disabled reason in `period-neighbour-nav.tsx` still says "within the 7 days before this one" (defect 4).
- The day certify dialog says "residual" for the roll-up's unaccounted figure (`certify-day-button.tsx`), a word GLOSSARY avoids; the dialog is left unchanged under ruling 25 and the word is listed for a later word pass.
- `references/figure-sources.md` lists the period page's statement as `GET …/reconciliation` field `statement` — matches. It does not list the raw calculation (run totals before decisions) as another basis; the help now says it (ruling 16).
- `docs/PLA_DECLARED_MODE_PLAN.md` §4.8: declared planned = OT planned unless the policy says TF plan. The page labels the plan version as "Baseline" even on declared periods; the foot strip keeps the plan as context and the help says where the planned figure comes from (ruling 13). A period outside its plan's window (defect 10) is a data case, flagged in `build-tasks.md`.
- `route-inventory.md` lists approve / reject / correction dialogs and the waterfall under `/plans/:planId`; they live on this page (page 9 defect 5).

Approved decisions changed: none. D8 (statement look, unit in heading), D10 (one help per card), D11 (drills with existing builders; the day statement keeps its own badge and help) apply as written; page 9's rulings (selector, steppers, `gridSearch`, glyphs) are reused.
