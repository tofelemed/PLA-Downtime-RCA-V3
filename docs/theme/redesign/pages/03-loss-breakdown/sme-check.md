### SME & functional check — Loss breakdown (`/pla-analytics/losses`)
Question the page answers: Which causes, assets and events account for the lost quantity (or its value) in this window, and which repeat?
Readers and decisions: leila (production_engineer) → which losses to attack first; reza (manager_approver) → where to focus improvement; farid (reliability_engineer) → which repeat causes justify an investigation; neda (quality_approver) → whether quality loss needs lot dispositions; darya / kamran (finance) → what the largest losses are worth in the policy view (Top opportunities, money roles only); omid (operator) → what happened and which events carry loss (quantities only, no Top opportunities, no value metrics); sara (production_accountant) → whether the tree's lines match the statement.
Basis: ledger plan (loss lines) · window = periods whose UTC start is in [from, to) for the tree, opportunities and repeat causes; events overlapping the window for Loss events · revision = approved else the open draft, and the tree reads the run's lines before decisions for draft periods (`lossLinesNote`) · grain/basis = loss lines per period, any regime. Checked against code only (losses-tab, loss-tree-tab, opportunities-tab, repeat-causes-tab, loss-events, lines-without-event, loss-table, loss-breakdown-fields, snapshot-status, report-card, data-table-pager, links.ts, scope-actions.tsx); the app was not run, so R1 is a code read.

#### Table A — pla-sme (§6)

| # | Check | What the screen does | Verdict | Change |
|---|---|---|---|---|
| U1 | Personas named with decision | See "Readers and decisions". | pass | — |
| U2 | First screenful answers the question | View row, band, one warning note, then the Pareto table or treemap (default view) with the largest cause first. | pass | — |
| U3 | Every element serves a named reader | Treemap serves leila / reza at a glance, table serves finance and sara; repeat causes serve farid; lines with no event serve sara. | pass | — |
| U4 | Work actions where the decision is made, role-correct | "Start investigation" per event row for RCA writers is kept; no approve or export here. | pass | — |
| O1 | Question, answer, drill | View row → note → table → row link to its records. | pass | — |
| O2 | Statement rows in owner's order | Not on this page. | pass | — |
| O3 | Scope stated once, before the figures | The band holds units, window, revision; the foot strip repeats the window as on page 1 (approved). | pass | — |
| O4 | Hands on in work order; back links keep context | Foot strip steps through the views then "Trends"; the event row opens the event with `listSearch` state so Back returns here. | pass | — |
| M1 | Labels match GLOSSARY | On one screen (Loss events) an uncoded stop reads "Not coded" in the events table and "No reason code" in the lines-with-no-event card; the downtime skill asks for one word per screen. Band options "By reason" … are fine. | fix | Use "Not coded" in both (`lines-without-event.tsx` `reasonLabel ?? 'No reason code'`). D8: no. |
| M2 | Unit once per heading; currency named | Moving the unit to "Amount (t)" removes it from `amountText`, which also carries the fallbacks "unit unknown", "no currency" and "Not valued (reason)" inside the cell. A heading from the chosen unit cannot show "unit unknown", and if the only table is the "Not valued" one, dropping its sub-heading leaves nothing naming it. | fix | Heading = chosen unit/currency; when `unit` is null the heading says "Amount (unit unknown)" / "(no currency)"; keep the sub-heading when the only table is "Not valued". "Not valued (reason)" stays in the cell. D8 item 4 (unit in heading): implements it. |
| M3 | Signs as the server sends them | Loss amounts are non-negative; no abs() or clamping. | pass | — |
| M4 | Basis on screen or in the dialog | The card title ("Value (policy default view)" resolves to e.g. "Economic impact (policy default)", from the server's `data.metric` / `defaultView` via `shownMetricLabel`) becomes screen-reader only. The band select shows only the asked value, so the view actually used and the frozen view of approved figures leave the screen (invariant 8). `lossLinesNote` (run lines before decisions) also leaves the card. | fix | Keep the resolved view name visible: in the Amount heading ("Amount (USD) · Economic impact (policy default)") and put `lossLinesNote` in the dialog's data basis. Refines D8 / proposal item 4 (titles that repeat the band go): this title does not repeat the band when Value is "policy default". |
| M5 | Every percentage names its whole | Share and Cumulative have no named whole today. The Total row "100 %" in the sample is not a server field (`LossTreeTotalView` has no share), and with "Top 10" the listed shares sum to less than 100 (sample: 96.7 %) or a mixed total is not 100. | fix | Name the whole in the dialog ("share of the total of all groups in this unit"); leave the Total row's Share cell empty (no number printed that the server did not send). Repeat causes "Cumulative" is of stops: say so in the dialog. D8 item "total as last row" kept. |
| M6 | Same word, same server field | "Lost quantity" total (loss lines before decisions, includes bridge and schedule exclusion) is not the statement's Gross attributed loss. They are on different pages; the dialog must say so. | pass | Covered by D4. |
| M7 | OEE kind / availability scope | OEE component names are loss labels only; no OEE value or availability figure on this page. | pass | — |
| M8 | Dates and digits follow plant settings | "29 Oct 09:30" is literal in the sample; today `PlantTime` follows plant zone, calendar and digits. The year is dropped, which is ambiguous in a window crossing a year end; Gregorian month names break a Persian-calendar plant. | fix | Build the date with the same formatter as `PlantTime` / `lib/dates` (calendar, digits, plant date-format setting; year shown when the window crosses a year). Zone named once in the shell. D8: no. |
| C1 | Everything of today is in "what stays" | Lost: the group count in "Total (6 groups, 12 lines)" (the proposed last row "Total · 140.00 · 100 % · · 12" drops "6 groups"); the truncation "(the 50 largest)" that sits only inside the lines-with-no-event ⓘ and moves into the dialog. | fix | Total row label "Total (6 groups)" with `total.groups`; the lines card title reads "Loss lines with no event (120, the 50 largest)" so the truncation stays visible. D8: no. |
| C2 | Warnings stay visible | The Total row must keep "partly valued", "provisional rate" (`fxProvisional`) and "Not valued (reason)" that `LossTable` shows on the total line; incomplete note and Provisional badge stay. | fix | Render those badges in the Total row, and the total as a `tfoot` visible on every page (the table pages at 20 rows; a data-row total would sit only on the last page). D8: implements "total as the last row". |
| C3 | Identity checkable | Not on this page. | pass | — |
| C4 | Optional rows when non-zero | Not on this page. | pass | — |
| C5 | Export rules and disabled reasons kept | No export on this page; "Reports & exports ↗" for money roles as today. | pass | — |
| D1 | Every KPI, tile, bar, row drills | Table rows already drill through `lossGroupLink`. Gaps today: treemap tiles have no link; Repeat causes rows have none; impact rows and the "Not coded" group have none. | ask | See Ask 1. |
| D2 | Drills keep the scope | `lossGroupLink`, `eventsByReasonLink`, `lossEventsLink`, `dispositionsLink` and `downtimeLink` carry from, to, window, units (and approved for the downtime link). | pass | — |
| D3 | A figure without a target says why | `noLinkReason` covers only manual-only reasons; impact rows and "Not coded" show no reason. | ask | Part of Ask 1. |
| D4 | Target total matches or difference is stated | The loss tree and top opportunities read the run before decisions for draft periods; the statement reads after decisions; Loss events overlaps the window while the figures sum periods starting in it. Today this lives in the card ⓘ. | fix | The dialog says: tree total differs from the statement's Gross attributed loss (different lines, decisions); event lists can differ from the figures at window edges. D8: no (D10). |
| D5 | Event and accounting links survive | The event row opens the event page (with `listSearch` back state), which carries "View accounting" and the `source=event:` links; unchanged. | pass | — |
| S1 | Incomplete: share and left-out periods with reasons, once | One note "Totals are incomplete: 98 % of periods calculated." The share is stated, but not how many periods are missing or why (`dataQuality.missingCount` is in the envelope). Today's wording bug (says "calculated" under Approved only) is fixed by passing `approvedOnly` to `SnapshotStatus`. | ask | See Ask 2. |
| S2 | Provisional once, marker rules | One Provisional badge per card, one above both Repeat causes cards; "Approved only" plus missing periods reads incomplete. | pass | — |
| S3 | Empty names what is missing | "No loss lines in this scope.", "No stops in this scope.", "No loss events in this window: the loss is in the loss lines with no event below." kept. | pass | — |
| S4 | Unknown is stated | "Not valued (reason)", "—" for events with no attributed loss, kept. | pass | — |
| S5 | Mixed units/currencies | Unit/currency radio and one table per currency kept. | pass | — |
| S6 | Declared mode | Tree and opportunities work from loss lines (reason-code OEE labels). The OEE-component select filters by `oeeComponents`; on a declared plant the loss events are `production_loss` events, and it must be confirmed at build that they honour the filter, else the list is empty with no explanation. | pass | Verify on HDPE-TRAIN at build. |
| S7 | Mixed-regime window | Aggregates only; rows are loss groups, not periods. | pass | — |
| S8 | Loading keeps labels; one error per request | Unchanged: each card shows its own loading, error and Retry. | pass | — |
| R1 | Checked as admin, reza, omid, sara, leila, farid (+ darya) | Code read only (not run, per brief). omid: three views, quantity metrics only. | pass | Live check at build. |
| R2 | omid: no money, layout reads without it | The proposal moves "Downtime stops ↗" to the band end next to "Reports & exports ↗". `ScopeActions` returns null for `!canViewMoney`, so putting the link in that slot removes the downtime drill from omid, who has it today (it carries no money). Top opportunities and value metrics stay hidden. | fix | Gate only "Reports & exports ↗" on `canViewMoney`; show "Downtime stops ↗" (`downtimeLink(scope)`) for every role. D8: no. |
| R3 | Approve / certify / submit follow role sets | Not on this page; "Start investigation" follows RCA writer rules unchanged. | pass | — |
| R4 | Finance inputs not editable | Not on this page. | pass | — |
| P1 | Pager (shared `ListPager`, app-wide) | Not a pla-sme ID; listed because D8 changes it. `totalCount` and `pageCount` are null for keyset lists (`usePagedQuery`): Loss events shows "1–20" and "Page 1" with no "of N". The sample's "Page 1 of 3" is not what the live list can show. Dropping the range leaves no position on keyset pages and `Showing 40` (append mode) is the only count. | fix | Drop the range ("1–20 of 47") only when "Page x of y" is shown; keep the range when `pageCount` is null. Changes the D8 decision text (pager "app-wide, drop 1–20 of N"). |

#### Table B — downtime-sme (§6), for Repeat causes, Loss events and the "Downtime stops" link

| # | Check | What the screen does | Verdict | Change |
|---|---|---|---|---|
| U1 | Primary user named | farid (repeat causes), omid / shirin (events), reza (focus). | pass | — |
| U2 | Decision in one line; first figure answers | "Which repeat cause justifies an investigation": first rows of By reason / By asset. | pass | — |
| U3 | Writer reaches Code / Close in one click | Rows open the event page, where Code and Close sit (two clicks); no inline action today. Unchanged. | pass | — |
| U4 | Reliability page shows failures, exposure, repair | Not a reliability page (no MTBF). | pass | — |
| O1 | Band before figures | Yes. | pass | — |
| O2 | Headline, breakdown, records last | Repeat tables, then events. | pass | — |
| O3 | Definitions behind the help button; tabs for distinct questions | Four views are four questions. | pass | — |
| M1 | Unit and basis on each figure | Stops and Periods are counts; Duration uses `DurationText`. | pass | — |
| M2 | Availability names its denominator | Not on this page. | pass | — |
| M3 | MTBF / MTTR basis | Not on this page. | pass | — |
| M4 | Schedule classes separate or labelled | `repeatQuery` sends no class filter: Stops counts planned, unplanned, external and not classified together, unsaid. | fix | Dialog says which classes the count covers. D8: no. |
| M5 | Calendar vs scheduled vs period window | Repeat counts stops starting in periods in the window; Loss events lists events overlapping it. | fix | Dialog says so (same line as D2). D8: no. |
| M6 | Micro-stop inclusion and threshold source | Stop counts exclude micro-stops; the events list includes every downtime event. Neither says so. | fix | Dialog names the `oee_policy` threshold and that the list includes micro-stops. D8: no. |
| M7 | One duration format; plant zone | Duration cell prints bare "Ongoing" (loss-events.tsx); `event-columns.tsx` prints "Ongoing <elapsed>" from `elapsedSeconds`. | fix | Use `Ongoing <DurationText seconds={e.elapsedSeconds}/>` as the Event Hub does. D8: no. |
| M8 | Glossary words; one word for uncoded | "Not coded" vs "No reason code" on Loss events (see PLA M1). | fix | Same change. |
| M9 | Lost quantity basis | "Lost quantity (attributed)" from loss lines; on a declared plant stop rows show "—" with a hover-only `title`. | pass | Basis in the dialog (see S9). |
| M10 | Equivalent downtime kept apart | Slowdown rows show attributed quantity, not stopped time. | pass | — |
| C1 | Nothing removed | Same as PLA C1. | pass | Covered there. |
| C2 | Uncoded stops present | "Not coded" row in By reason; "Not coded" reason in events. | pass | — |
| C3 | Not-classified time present | No class is shown on this page. | pass | — |
| C4 | Ongoing and carry-in present | Events overlapping the window include both; repeat counts exclude carry-in by definition. | pass | — |
| C5 | Totals include the absent | Not on this page. | pass | — |
| C6 | Each fact once | One note and badge above both Repeat cards; coverage once. | pass | — |
| D1 | Each KPI opens its stops | Repeat causes rows open nothing. | ask | See Ask 1. |
| D2 | Drill states carried filters and why it can differ | The "Downtime stops ↗" link carries units, window, approved only; not the group, reason or class. | fix | Dialog states the filters carried and the window difference. D8: no. |
| D3 | Stop row opens the event; Back keeps filters | `navigate(/events/:id, { state: { listSearch } })`. | pass | — |
| D4 | "Not coded" opens the uncoded stops | The Not coded row opens nothing; no builder in links.ts filters uncoded stops. | ask | Part of Ask 1. |
| D5 | MTBF and failure counts | Not on this page. | pass | — |
| D6 | Loss shown links to accounting; Start investigation | Event page carries "View accounting"; rows keep Start investigation for RCA writers. | pass | — |
| S1 | Loading keeps context | Unchanged. | pass | — |
| S2 | Empty says why | Texts kept; no filter-reset button (unchanged). | pass | — |
| S3 | Error keeps other panels, with retry | Each card has its own. | pass | — |
| S4 | Ongoing | See M7. | fix | Same change. |
| S5 | Uncoded / unverified / investigation distinguishable | RCA chip and "Start investigation" kept; coding and verification chips are not on this list (unchanged). | pass | — |
| S6 | Null is "—" | Yes. | pass | — |
| S7 | Partial data | "Totals are incomplete: 98 %" note. | pass | — |
| S8 | MQTT feed gaps | Not on this page. | pass | — |
| S9 | Declared plant explained | Stop rows show "—" for attributed loss on a declared plant; the reason is a hover `title` only. | fix | Dialog (Loss events) says declared plants book no lines for stops and point to the Stops cross-check on the period page. D8: no. |
| S10 | Provisional once | Yes. | pass | — |
| R1 | Operator: Code / Close, no money, no export | omid sees Loss events and Repeat causes, no money; see PLA R2 for the downtime link. | pass | — |
| R2 | Accountant read-only | `StartRcaLink` and row click unchanged; no write buttons. | pass | — |
| R3 | Verifier | Not on this page. | pass | — |
| R4 | Reliability engineer: Start investigation | Kept. | pass | — |
| R5 | Separation of duties | Not on this page. | pass | — |

Owner decisions (one per "ask"):
1. Ask 1 (pla D1 / D3, downtime D1 / D4). Should the rows and tiles that have no drill today get one, and say why when they cannot? — Recommended: yes, using existing builders only: treemap tiles → `lossGroupLink(scope, groupBy, group)` (same target as the table row); Repeat causes By reason rows with a key → `eventsByReasonLink(scope, reasonId)` (Event Hub, events overlapping the window: say so in the dialog); impact rows and "Not coded" rows state a reason like `noLinkReason` ("no event filter for this group"); By asset rows and a "Not coded" drill to uncoded stops need a new Event Hub filter, so leave them for the Downtime phases. Because every KPI drills down (owner rule; invariant 16; downtime invariant 16), and a link that needs a new filter changes the Event Hub, not a layout.
2. Ask 2 (S1). Should the incomplete note say how many periods are missing, not only the share? — Recommended: yes, "Totals are incomplete: 98 % of periods calculated (3 periods missing)" from `dataQuality.missingCount`, because the skill states the share counted and the periods left out, once (invariant 11) and the figure is already on the envelope; the proposal's single sentence keeps only the share.

Fixes that change something owner-approved in D8: P1 (pager: keep the range when no page count exists; the D8 text said drop it everywhere), M4 (the approved item "card titles that repeat the band become screen-reader only" must keep the resolved valuation view visible), M5 and C2 (the approved "total as the last row" holds, with a blank Share cell, group count, badges and a footer that is visible on every page). All others implement D8/D10 or correct a statement in the proposal (the sample's "Page 1 of 3" for a keyset list; the 15 px `?` marks and `title` tooltip in sample.html are replaced by the D10 help button and dialog).
