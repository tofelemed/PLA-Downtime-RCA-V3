### SME & functional check — Loss valuation (`/pla-analytics/valuation`)
Question the page answers: What are the window's production losses worth on one valuation view, and in which unit (contribution margin, standard cost or operational cost) or which economic part (economic impact) does the money go, with what is not valued or only provisionally valued stated?
Readers and decisions:
- darya (finance_maintainer): is the valuation complete? A "Not valued" reason, a partly valued row or a provisional FX rate points to a policy, rate, FX or demand input she must prepare.
- kamran (finance_approver): are the values approved and complete enough to sign off and lock the month? This needs draft periods (Provisional), provisional FX and the incomplete note.
- reza (manager_approver): where the money is lost, by unit, to set the improvement focus.
- leila (production_engineer): which unit's losses cost most, to set the order of attack.
- sara (production_accountant): whether the valued figures rest on approved periods (stored at approval) or on drafts, and whether plan and capacity ledgers are kept apart.
- farid (reliability_engineer): whether a unit's lost value justifies an investigation (the drill to its loss events).
- neda (quality_approver): what scrap, downgrade and rework cost (the economic quality parts lead to the dispositions).
- omid (operator): no access (no tab, route gated by `canViewMoney`, server 403 `MONEY_NOT_VISIBLE`).
- shirin: not a primary reader.

Basis:
- Ledger: plan by default, capacity by the band toggle on computed plants; plan only on declared plants. Approved periods on the plan ledger read the valuation stored at approval (`approved_valuation_totals` / `approved_loss_line_valuations`). Other periods, and every capacity-ledger period, read the calculation run's valuation.
- Window: the periods whose UTC start is in [from, to). Default rolling Last 30 days.
- Revision: approved revision, else the open draft ("Include drafts", the PLA default); "Approved only" optional.
- Grain/basis: stored valuation totals per period, one view per request, never summed across views. Every value is stored in USD and IRR; USD is shown, nothing is converted in the browser. Loss kinds valued: availability, performance, quality, transition, classified as unaccounted, bridge. Recovery, tolerance and the open unaccounted remainder are not valued (`LOSS_VALUE_KINDS`).

Checked against the code only (valuation-page, loss-value-card, economic-breakdown-card, economic-breakdown-table, breakdown-model, view-picker, mode-field, analytics-card, report-card, snapshot-status, scope-actions, pla-foot-strip, pla-analytics-page, money-access, display-currency, links, display; server loss-value-report, loss-value-components, loss-value-default, economic-view, rework-parts) and the baseline capture `evidence/baseline/light-1440/pla-analytics__valuation.png`. The app was not run, so R1 is a code read. Only pla-sme applies. Operational cost prices stopped hours, but the page shows no stop, duration or availability figure, so downtime-sme has nothing to check. "ask" rows are resolved by D12 with the recommended answer and marked **Ruling (D12)**. Ruling numbers refer to `what-goes-what-stays.md`.

#### Table A — pla-sme (§6)

| # | Check | What the screen does | Verdict | Change |
|---|---|---|---|---|
| U1 | Personas named with decision | See "Readers and decisions". | pass | — |
| U2 | First screenful answers the question | Band, then the one card: per-unit values with the total, or the economic parts. The economic view has no total, so it never states what the economic impact is. | fix | The server's economic total as the footer (Ruling 13, from the ask under C3). |
| U3 | Every element serves a named reader | Per-unit values serve reza and leila. The total serves kamran and reza. Flags and "Not valued" serve darya and kamran. Economic parts serve neda (quality parts), darya (inputs) and kamran. The Ledger toggle serves sara. "Reports & exports ↗" serves kamran (approved exports). | pass | — |
| U4 | Work actions where the decision is made, role-correct | No work action on the page. Exports sit on Reports (approved content only), reached by "Reports & exports ↗". | pass | — |
| O1 | Question, answer, drill | Rows first, then the total as a sentence under them. No drill. | fix | Total as the footer (Ruling 6); rows drill (D1). |
| O2 | Statement rows in owner's order | Not on this page. | pass | — |
| O3 | Scope stated once, before the figures | The band holds units, view, window, ledger and revision. The card title repeats the view in the server's words ("Commercial opportunity (contribution margin)"). | fix | Title read by screen readers only. The view is named once more with the figures, in the value heading (D11-5) (Rulings 4, 5). |
| O4 | Hands on in work order; back links keep context | "Next: Capacity gap →". On a declared plant, Loss valuation is the last tab: window only. | pass | Ruling 19. |
| M1 | Labels match GLOSSARY and statement labels | One view has three names: band "Contribution margin", server title "Commercial opportunity (contribution margin)", loss tree metric "Contribution margin". The same holds for standard cost ("Standard cost view") and operational cost ("Operational cost (cost per hour)", "Operational cost (per hour of downtime)"). The flag reads "provisional rate" on the loss tree and "provisional FX rate" in the economic Notes. | fix | On this page the band's words name the view: hidden title, heading, help (Ruling 4). The two flag wordings are kept and recorded for a shared pass (Ruling 20). |
| M2 | Unit once per heading; currency named | "USD" in the heading and after every figure, in both tables; "Not valued in USD (…)" under a USD column. | fix | "Value (USD)" heading, bare figures, "Not valued (<reason>)" (Rulings 5, 14). |
| M3 | Signs as the server sends them | Salvage arrives negative and is shown "−160.00"; no abs(). | pass | — |
| M4 | Basis on screen or in the dialog | The view, ledger and revision are in the band. Where values come from (stored at approval, or the run's valuation) is shown nowhere. The help says the currency "follows the choice in the page header", which is false (the switch is hidden app-wide). | fix | Help parts "Valuation view and currency", "Ledger and revisions" and the automatic "Data basis" (Rulings 15, 16). |
| M5 | Every percentage names its whole | Not on this page (no percentages). | pass | — |
| M6 | Same word, same server field | (1) "Provisional" reads the envelope's `isProvisional`. That also turns on for partly valued or provisional-FX totals (`provisionalData`, `loss-value-report.ts`), while "Provisional" means draft revisions everywhere else (§3.4). (2) "Total" here is the sum of the valued loss kinds (no recovery, no open unaccounted). It is not a statement figure, and it does not equal the loss tree total in value (draft decisions, kinds). | fix | (1) Mark from `valuationStatus`; FX and partial facts on the rows (Rulings 8, 9). (2) The help states what the total covers and that it is not the statement's or the loss tree's figure. |
| M7 | OEE kind and availability scope labelled | Not on this page. | pass | — |
| M8 | Dates and digits follow plant settings | Figures use `LocalizedNumber` / plant digits. The as-of time in the help uses `formatShortDateTime` with the plant zone (T8). | pass | — |
| C1 | Everything of today is in "what stays" | Both views and every option, the band, both tables and every column, the "Not broken down" and "Not valued" rows, Notes reasons, "Not valued" badge, Provisional badge, incomplete note, empty and error states, exit link, foot strip, declared rule. Moved: the total into a footer; the empty-text guess into the help. Removed only as repeats: currency after figures, the one-row footer. | pass | Rulings 6, 7, 17. |
| C2 | Warnings stay visible | "Not valued" is kept. A provisional FX rate and a partly valued row are not shown at all in the unit table: the type drops `fxProvisional`, and with Approved only no mark shows (guide §5.5 "flagged everywhere"). | ask | **Ruling (D12)**: flag both on unit rows and the total with the loss tree's badges (Ruling 8). Invariants 10 and 20; pla-sme §3.7. |
| C3 | Identity checkable | The unit rows add up to the total (server, same loss kinds), but nothing says so. The economic parts add up to the server total, which is not shown, so the identity cannot be read. | ask | **Ruling (D12)**: show the server's economic total as the footer (Ruling 13). "How the figures fit together" states both identities in words: units → total; lost contribution, scrap, downgrade, rework → economic impact (Ruling 15). |
| C4 | Optional rows when non-zero | Not on this page as statement rows. The economic "Not broken down" and "Not valued" rows appear when the server sends them. | pass | — |
| C5 | Export rules and disabled reasons kept | No export on the page; Reports keeps its approved-only exports. | pass | — |
| D1 | Every KPI, tile, bar and row drills | No row or total links. | ask | **Ruling (D12)**: existing builders only. Unit rows → `lossEventsLink(scope, { unitIds, eventOee: 'all' })`. Quality parts → `dispositionsLink`. Lost contribution → `lossEventsLink(scope, { eventOee: 'all' })`. Total, Not broken down and Not valued: no link, said in the help (Rulings 11, 12). Every KPI drills down (owner rule, invariant 16; D11-1 targets). |
| D2 | Drills keep the scope | Both builders use `plaPage(scopeToParams(scope))`: units, window, from, to and revision are carried. | pass | — |
| D3 | A figure without a target says why | The total, "Not broken down" and "Not valued" would have no link. | fix | Help, "Where the figures lead": the total's rows are the table above; values stored before the breakdown have no list of their own; unvalued lines give their reasons in Notes. |
| D4 | Target total matches or difference stated | Loss events list events overlapping the window, with attributed quantities (plan-ledger lines), not values. Loss lines with no event (manual, bridge, classified as unaccounted) are not in that list. Scrapped lots' lost sales are listed under dispositions. Dispositions list periods, not values. On the capacity ledger the values use capacity-ledger lines while the event list shows plan-ledger quantities. | fix | The help says all of these. |
| D5 | Event ↔ accounting links survive | Not on this page. | pass | — |
| S1 | Incomplete: share and periods left out, once | One note per card (one card at a time), with the missing count; "approved" with Approved only (`approvedOnly` passed). | pass | — |
| S2 | Provisional marker rules | The mark can show on a fully approved window because of a provisional FX rate or a partly valued total (defect 4). With Approved only, nothing marks provisional FX. | fix | Rulings 8, 9. |
| S3 | Empty names what is missing | "Nothing valued in these periods." The economic text adds a guess: "(the valuation policy may have no economic view)". | fix | "No economic value in these periods."; causes in the help (Ruling 17). |
| S4 | Unknown stated with reason | Unit table: "Not valued in USD (<reason>)". Economic: "— USD (FX rate missing)", "— USD (not valued)", with the reasons again in Notes. | fix | "Not valued (<reason>)" in the unit table; "Not valued" plus reasons once in Notes (Rulings 5, 14). |
| S5 | Mixed units or currencies | Currencies are never added: one column per currency when USD is absent. Quantities carry their unit per cell in the economic table. Nothing is converted. | pass | — |
| S6 | Declared mode | Page available (not capacity-based); Ledger hidden, so no capacity option. No help sentence on what a declared value prices. | fix | Help part "Declared accounting" (Ruling 18). |
| S7 | Mixed-regime window | Not on this page (no per-row regime wording; the server sums each period's stored values). | pass | — |
| S8 | Loading keeps labelled figures; one error per request | One request per view; skeleton, refreshing bar over kept figures, one error with Retry. | pass | — |
| R1 | Checked as admin, reza, omid, sara, leila, farid (+ darya, kamran) | Code read: one layout for every money role; omid is gated. | pass | Live check at build as all eight, on HDPE-TRAIN (declared) and a computed tenant. |
| R2 | omid: no money, layout reads without it | No tab (`plaPagesFor`), route gated by `canViewMoney` (`withMenuGates`), server 403. | pass | — |
| R3 | Approve / certify / submit follow role sets | Not on this page. | pass | — |
| R4 | Finance inputs not editable | No edit control. The help names, in words, where finance maintains policies, rates, FX and demand (Configuration › Valuation). | pass | — |

Owner decisions (one per "ask"), all resolved by D12:
1. Ask 1 (C2). Should provisional FX rates and partly valued rows, which the unit table never shows today, be flagged? — Recommended and taken (**Ruling (D12)**): yes. The loss tree's "partly valued" and "provisional rate" badges go on unit rows and the total, and the frontend type takes the server's existing `fxProvisional`. The application guide (§5.5) and pla-sme §3.7 say provisional FX is "flagged everywhere", and invariant 20 keeps warnings on screen.
2. Ask 2 (C3, U2). Should the economic view show the server's total, which comes in the same response but is not shown? — Recommended and taken (**Ruling (D12)**): yes, as the table footer, on every host of the card except the period page, whose tiles already state it. It is the only one of the four views with no answer figure; the server builds the parts to add up to it, and an integration test proves it; no browser sum (invariants 2 and 11).
3. Ask 3 (D1). Should rows, which drill nowhere today, get links? — Recommended and taken (**Ruling (D12)**): yes, existing builders only. Unit rows go to that unit's loss events, quality parts to the dispositions, lost contribution to all loss events. The total, Not broken down and Not valued get none, and the help says why. Every KPI drills down (owner rule, invariant 16), and these are the targets D11-1 approved.

Open points (a recommendation is taken; the product question stays with the owner):
- **Default view.** The page opens on Contribution margin (Ruling 3). SME V8 says reports open on the valuation policy's default (economic impact on HDPE-TRAIN), while the guide §5.5 says contribution margin. Changing the default changes behaviour and the meaning of a URL without `?valuation=`.
- **IRR display.** The switch stays hidden by the owner's 24 Oct decision (Ruling 16). CLAUDE.md's learned rule asks for a user option to show IRR. Re-enabling it is one flag (`DISPLAY_CURRENCY_SWITCH_ENABLED`) plus its place in the shell header.

Doc-code gaps touched:
- The guide (§5.5) says contribution margin is the default view; policy v3 and HDPE-TRAIN default to economic impact (pla-sme §3.11). This page opens on margin either way.
- The server's loss-value envelope marks figures provisional for valuation completeness as well as for drafts (`provisionalData`). The UI stops reading that for the mark (Ruling 9); the server stays as it is (out of scope).
- `VALUATION_INFO` points to a currency choice in the page header that no longer exists (defect 1).

Rulings 7 (no footer for one row) and 20 (two flag wordings kept) depart from page 3's `LossTable` pattern on purpose. Nothing here changes anything the owner approved for pages 1–5.
