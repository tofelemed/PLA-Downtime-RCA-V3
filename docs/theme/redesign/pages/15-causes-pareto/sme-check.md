### SME & functional check — Causes & Pareto (`/downtime/causes`)
Question the page answers: Which stop reasons cost the most production, which reasons stop the units longest or most often, and which assets stop them most — and which stops sit behind each?
Readers and decisions: farid (reliability_engineer) → which reason or asset to investigate (Start investigation); reza (manager_approver) → where the window's stop time went and what to raise or approve, which cases to open; leila (production_engineer) → which reasons to attack first and whether a reason level needs splitting; omid (operator) → which reasons his shift's stops fall under and which stops are still "Not coded" (code them); shirin (production_engineer, verifier) → how much stop time is still "Not coded" before verifying; sara (production_accountant) → which reasons the availability loss lines (tonnes, value) sit under, read only; darya, kamran (finance) → the value of those lines in one valuation view; admin → all of it.
Basis: report figures sum periods whose UTC start is in [from, to) (production days 06:00–06:00 on HDPE-TRAIN), default Last 30 days · revision default Include drafts (`approved` absent) · Lost production: plan-ledger availability loss lines by reason (`kinds=availability`, approved line where the period is approved, else its current calculation), 20 largest · Downtime reasons: `GET /reports/downtime`, allocated stop time (first-out) or stop count, calendar window, micro-stops out unless ticked · Assets: the page snapshot (`downtime-bundle`, asset views), allocated time · drill lists show events overlapping the window. Checked against the code (files listed in `what-goes-what-stays.md`) and the Phase 0 baseline capture (`evidence/baseline/light-1440/downtime__causes.png`, admin); role rows are code reads, checked on screen at build.

#### Table A — downtime-sme (§6)

| # | Check | What the screen does | Verdict | Change |
|---|---|---|---|---|
| U1 | Primary user and persona named | See "Readers and decisions". | pass | — |
| U2 | Decision in one line; first figure answers it | "Which reason (or asset) costs the most, and what is behind it?" The first thing under the band is the ranked chart and table, largest first. | pass | The ranking keeps its place; the views row names the three questions (ruling 1). |
| U3 | Writer reaches Code / Close in one click | "Not coded" opens the uncoded stops, but the list has no Code: the writer goes through the event page. | ask | Ask 3 → inline Code for event writers (ruling 20). |
| U4 | Reliability page shows failures, exposure, repair | Not a reliability page: allocated stop time and counts only. | pass | n/a: Reliability is page 17. |
| O1 | Band before figures; scope once | "Rank by" sits in the loose filter row; no foot strip. | fix | Page 13's band without a mode select (ruling 4); views row (ruling 1); foot strip with the window once (ruling 25). |
| O2 | Headline first, breakdown next, stop records one click away | Ranking first; reasons drill a level or list their stops; Lost production and asset rows open nothing. | fix | Lost production and asset rows drill (rulings 14, 21, via Asks 1 and 2). |
| O3 | Definitions behind `?`; tabs for distinct questions; foot strip "Next" | Three card ⓘ and three badge ⓘ; a select for three distinct questions; no foot strip. | fix | One help button per card (ruling 9); views row (ruling 1); "Next: …" through the views (ruling 25). |
| M1 | Unit and basis on every figure | The reason list's figures have no headings ("2 d 5 h 28.6 % Σ 28.6 %"); the hidden title "Downtime by reason" stays with Frequency; Lost production "Amount (t)". | fix | Table headings Downtime / Stops, Share, Cumulative (ruling 10); the hidden title names the measure (ruling 5). |
| M2 | Availability names its denominator | No availability figure on this page. | pass | n/a. |
| M3 | MTBF / MTTR basis and failure definition | None on this page. | pass | n/a. |
| M4 | Schedule classes separate or the combination labelled | The ranking mixes all classes unless the band's class is set; no total of mixed classes is printed; the class filter is one tap away. | pass | The help says "all schedule classes unless one is chosen in the band" (ruling 9). |
| M5 | Calendar vs scheduled vs period window | Not said: the ranking is calendar-window stop time (incl. outside the schedule, DT-07), figures sum periods starting in the window, lists overlap it. | fix | Reason and assets help say each (ruling 9); the stops list's help (ruling 19). |
| M6 | Micro-stop inclusion and threshold source | Band checkbox; no threshold source; the ranking leaves micro-stops out by default, so its sum is not Total downtime (G9). | fix | Help names the OEE-policy source, no value (ruling 24), and says the ranking is Total downtime minus micro-stops (ruling 23). |
| M7 | One duration format; plant zone | `DurationText` in the list, `formatDuration` long on the chart; the stops list's Start reads "2026-11-09 22:15" in the plant zone. | pass | Durations unchanged. The list's date form follows page 14 (shared table, ruling 26). |
| M8 | Glossary words; one word for uncoded | "Not coded" on both rankings and the list title; the list's Reason cell shows "—" with the Uncoded chip (shared table, G7); "Stops · <reason>" on a downtime-only list (correct noun); one reason written two ways on one card. | fix | One reason name per card (ruling 12). The shared table's cell wording stays with page 14 / 29 (ruling 26). |
| M9 | Lost quantity basis | "Lost production by stop reason" = attributed availability loss lines of the plan ledger; declared plant: empty by construction, cross-check not named. | fix | Help states the basis and, on declared plants, the stops cross-check (rulings 9, 17). |
| M10 | Equivalent downtime apart from stopped time | Partial-impact (fractional) stops and micro-stops are performance, not in either ranking (`breakdownGroups`, `kinds=availability`). | pass | Help says rate losses and micro-stops are not in them (ruling 9). |
| C1 | Nothing removed | Select → views row; ⓘ texts → help; titles → screen-reader headings; "Σ" → column heading; every view, toggle, column, link and gate kept. | pass | — |
| C2 | Uncoded stops present | "Not coded" row in both rankings, opens the uncoded stops (reasons); no link on Lost production. | fix | Lost production "Not coded" → "To code" (ruling 14); Code in the list (ruling 20). |
| C3 | Not-classified time present | Rankings are by reason, not class; the band's class filter offers "Not classified". | pass | Kept. |
| C4 | Ongoing and carry-in present | The stops list shows ongoing stops ("Ongoing <elapsed>"), open and closed. | pass | — |
| C5 | Totals include the absent | "Incomplete data" alert on each card (coverage). | pass | One note with the share and missing count (ruling 8). |
| C6 | Each fact once | "Rank by" over its options; titles repeating the view; coverage in badge ⓘ and alert; "Σ" per cell; one reason in two spellings. | fix | Rulings 1, 5, 7, 8, 10, 12. |
| D1 | Each KPI opens its stops with the same filters | Reason rows and bars open their level or stops; Lost production rows and asset rows open nothing. | ask | Ask 1 (Lost production rows), Ask 2 (asset rows). |
| D2 | Drill list says which filters it carries and why it can differ | The list's ⓘ says units, window, class and allocation; not that products, shifts, crews and micro-stops are not carried, nor overlap vs start. | fix | Help adds both (ruling 19); the new drills' carried filters in the card helps (rulings 14, 21). |
| D3 | Stop row opens the event; Back keeps filters | Row → event page with `listSearch`; `drill=` restores the list (QA L15). | pass | — |
| D4 | "Not coded" opens the uncoded stops with Code; "To code" carries units and window | Opens them without Code (reasons); Lost production's "Not coded" opens nothing. | ask | Ask 3 (Code in the list); Lost production → `stopsToCodeHref` with units and window (ruling 14). |
| D5 | MTBF and failure counts: no fake failure list | None on this page. | pass | n/a. |
| D6 | Loss → accounting; Start investigation where loss is seen | Start investigation on reason and asset rows (RCA writers); none on Lost production rows; no accounting link. | ask | Ask 4 → not added (ruling 22); the help says where to start one. |
| S1 | Loading keeps the selected context | Band, tabs and views stay; each card its skeleton; previous figures kept while filters change. On a declared plant Lost production shows first while the mode loads (defect 9). | fix | Wait for the accounting mode when the URL has no view (ruling 3). |
| S2 | Empty says why and offers the filter reset | Own empty texts, also when nothing is calculated (defect 10); no reset. | ask | Text by coverage (ruling 18); reset → Ask 7 (ruling 27). |
| S3 | Error keeps other panels, with retry | Each card its own error and Retry; the list its own. | pass | — |
| S4 | Ongoing | "Ongoing <elapsed>" in the stops list (shared table). | pass | — |
| S5 | Uncoded / unverified / verified / investigation distinguishable | The stops list's state chips (shared table) keep them apart. | pass | — |
| S6 | Null "—" with the server reason; no zero fill | Unvalued amounts "Not valued (reason)", never 0; a missing asset count "—"; one bar per group, no gaps to fill; a null cumulative is not drawn. | pass | — |
| S7 | Partial data | "Incomplete data" alert; no-plan periods and calendar basis live on the Overview. | pass | One note; the calendar clause where true (ruling 8). |
| S8 | MQTT feed gaps visible where relevant | An MQTT stop with an unknown reason arrives uncoded and ranks under "Not coded"; feed health belongs to Integration (the feed is the data engineering team's; Forge subscribes). | pass | Nothing added. |
| S9 | Declared plant explained | Opens on Downtime reasons; Lost production empty with a text that names a control the redesign removes; cross-check not named. | fix | Reworded text, Declared accounting part with the cross-check (ruling 17); declared order of views (ruling 2). |
| S10 | Provisional / Approved once | One badge per card, plus coverage in its ⓘ. | fix | Status badge once per card, none under Approved only (ruling 7). |
| R1 | Operator: Code / Close, no money, no export | omid: quantities only, no export, no Start investigation; no Code in the list today. | pass | Code for writers (ruling 20); no money (ruling 28). |
| R2 | Accountant read-only, no dead buttons | sara: no Code, no Start investigation; export disabled with its reason on hover and focus. | pass | — |
| R3 | Verifier | No verification on this page. | pass | n/a. |
| R4 | Reliability engineer: validate, investigate | farid: Start investigation on reasons and assets. | pass | — |
| R5 | Separation of duties with a non-admin persona | No write here that needs it (Code follows the event's own rules). | pass | n/a. |

#### Table B — pla-sme (§6), for the Lost production view (tonnes and value) and the shared revision rules

Question: which stop reasons hold the most availability loss in the plan ledger, in tonnes or in one valuation view? Basis: ledger plan · window production days, default Last 30 days · revision Include drafts · grain as each period.

| # | Check | What the screen does | Verdict | Change |
|---|---|---|---|---|
| U1 | Personas named with decision | sara, reza, farid, leila, darya, kamran, omid (quantities) — see above. | pass | — |
| U2 | First screenful answers the question | The ranked table directly under the band. | pass | — |
| U3 | Every element serves a named reader | Lines column (sara), value toggle (finance, reza), badges (all). | pass | — |
| U4 | Work actions where the decision is made | No export or approval on this view (export only on Assets, money roles). | pass | — |
| O1 | Question → answer → drill | Rows open nothing. | ask | Ask 1 (ruling 14). |
| O2 | Statement rows in order | Not on this page. | pass | — |
| O3 | Scope once, before the figures | Band before the card; ledger not in the band (only the plan ledger is offered here). | pass | Ledger in the help (ruling 9). |
| O4 | Hands on in work order | No foot strip. | fix | "Next: Downtime reasons →" (ruling 25). |
| M1 | Labels match GLOSSARY | "Lost production", "Lost quantity", "Lost value", "Not coded", "Not valued". | pass | — |
| M2 | Unit once per heading; currency | "Amount (t)" / "Amount (USD)" (page 3); the valuation view is not named. | fix | View under the currency in the heading (ruling 15). |
| M3 | Signs as sent | Amounts as the server sends them; nothing clamped. | pass | — |
| M4 | Basis on screen or in the help | Ledger rule in an ⓘ; coverage and runs in the badge's ⓘ; valuation view nowhere. | fix | Help "What it shows" and "Data basis"; view in the heading (rulings 9, 15). |
| M5 | Every percentage names its whole | Share and Cumulative of the listed unit's or currency's total — not said. | fix | Help says it (ruling 9). |
| M6 | Same word, same server field | The footer total is the sum of these availability lines, not the statement's gross attributed loss; not said. | fix | Help says it, as page 3's loss tree (ruling 9). |
| M7 | OEE kind and availability scope labelled | Availability lines only; no OEE figure. | pass | Help says "availability loss lines". |
| M8 | Dates, digits, calendar per plant | Digits through `useNumberFormat`; no dates. | pass | — |
| C1 | Everything of today in "what stays" | Yes. | pass | — |
| C2 | Warnings stay visible | Badge, incomplete, "partly valued", "provisional rate", "Not valued (reason)" stay; the left-out groups are never said. | ask | Ask 5 → truncation sentence (ruling 16). |
| C3 | Identity checkable | No statement identity here; the help states rows add to the footer total. | pass | — |
| C4 | Optional rows when non-zero | Not on this page. | pass | — |
| C5 | Export rules and disabled reasons kept | No export on this view; the Assets export keeps page 13's gate and reasons. | pass | — |
| D1 | Every KPI, tile, bar, row links to its rows | None. | ask | Ask 1 (ruling 14). |
| D2 | The drill keeps the scope | The new links carry units and window (`withAnalysisContext`), not the revision (stops are facts). | pass | Help says so (ruling 9). |
| D3 | A figure without a target says why | — | fix | "Manual loss lines with no event: nothing to open" (ruling 14). |
| D4 | Target total matches or difference stated | The stops list holds time, not tonnes, and overlaps the window. | fix | Help states it (ruling 9). |
| D5 | Event ↔ accounting links survive | From each stop the event page keeps "View accounting". | pass | — |
| S1 | Incomplete: share and periods left out, once | Alert without the missing count, plus coverage in the badge ⓘ. | fix | One note "98 % of periods calculated (1 period missing)"; no calendar clause here (ruling 8). |
| S2 | Provisional marker rules | Drafts included by default; one badge. | pass | Status badge look; none under Approved only (ruling 7). |
| S3 | Empty names what is missing | "No availability losses in this scope." even when nothing is calculated. | fix | "No calculated period in this window." then (ruling 18). |
| S4 | Unknown stated | "Not valued (reason)". | pass | — |
| S5 | Mixed units | One table per unit of measure or currency, never a cross total. | pass | — |
| S6 | Declared mode | Empty by construction, explained; no capacity figure. | fix | Reworded; cross-check named in the help (ruling 17). |
| S7 | Mixed-regime window | Aggregates only. | pass | — |
| S8 | Loading keeps labels; one error per request | Unchanged. | pass | — |
| R1 | Checked as admin, reza, omid, sara, leila, farid (+ darya, kamran for money) | Code read; on screen at build. | pass | — |
| R2 | omid: no money; layout reads without it | No toggle, quantities only; the card reads the same. | pass | — |
| R3 | Approve / certify follow role sets | Not on this page. | pass | — |
| R4 | Finance inputs not editable | Not on this page. | pass | — |

#### Owner decisions (one per ask) — resolved under D12, recommended option taken (marked "Ruling")

1. **Ask 1 (downtime D1 / D4, pla O1 / D1 / D3). Should Lost production rows drill?** — Recommended and **taken (ruling 14)**: yes, with existing routes and filters: a reason to its stops in the Event Hub (`kinds=downtime&reasons=<id>`, units and window), "Not coded" to "To code", rows of manual lines say "Manual loss lines with no event: nothing to open". Because every figure drills down (owner rule, downtime-sme invariant 16, pla-sme invariant 16, D11-1) and the page 3 loss tree rows already lead to coded events.
2. **Ask 2 (downtime D1; page-checks "asset rows have no drill"). Should asset rows drill?** — Recommended and **taken (ruling 21)**: yes, the asset name to its stops in the Event Hub (`kinds=downtime&assets=<id>`, units, window, class when chosen), the dashboard's "most stopped assets" pattern; "No asset" says why. Because the owner rule asks it and the filter exists.
3. **Ask 3 (downtime U3 / D4). Should the stops list offer Code on uncoded stops?** — Recommended and **taken (ruling 20)**: yes, for event writers, the Event Hub's own inline Code and the dialog the page already mounts. Because "Not coded opens the uncoded stops with Code" (D4) and a writer should reach Code in one click (U3); nothing new is built.
4. **Ask 4 (downtime D6). Should Lost production rows get "Start investigation" or an accounting link?** — Recommended and **taken (ruling 22)**: no. Start investigation stays on Downtime reasons and Assets rows; the help says where. Because nothing is added beyond the drills, `LossTable` is shared and page 3 kept it without a row action, and every stop reached from a row keeps "View accounting".
5. **Ask 5 (pla C2, invariant 12). Should the card say when the 20-row limit leaves reasons out?** — Recommended and **taken (ruling 16)**: yes, with Top opportunities' sentence. Because a share must name its whole and a warning stays on screen; the server sends the count.
6. **Ask 6 (downtime red flag "Pareto total ≠ Total downtime, unexplained", G9). Should the reason table get a total row?** — Recommended and **taken (ruling 23)**: no row; the help explains in words that the ranking leaves micro-stops out unless ticked. Because page 4 kept totals that are not on screen today off, and the gap is explained.
7. **Ask 7 (downtime S2). Should empty states offer a filter reset?** — Recommended and **taken (ruling 27)**: no; the band is directly above (page 13 ruling 28).
8. **Ask 8 (downtime M6, shared band). Should the micro-stop threshold value be shown?** — Recommended and **taken (ruling 24)**: no value; the help names the source (page 13 ruling 27). Because the threshold differs per unit and asset class (G4).
9. **Ask 9 (downtime red flag "status red used as a series colour"). Should the Pareto bars change colour?** — Recommended and **taken (ruling 13)**: not now; recorded for a chart pass. Because D4-C keeps chart colours until the owner asks.

#### Doc-code gaps this page touches (`.claude/Skills/downtime-sme/references/doc-code-gaps.md`)

| Gap | Effect here | Handling |
|---|---|---|
| G1 default window 30 d vs 7 d | Band default Last 30 days | Kept; recorded with page 13 (its ruling 30) |
| G4 one 60 s threshold vs per asset class | Micro-stop wording in the reason help | Source named, no value (ruling 24) |
| G7 three words for uncoded | "Not coded" rows and list title; the list's Reason cell "—" with the Uncoded chip | "Not coded" kept on this page; the shared table's cell with page 14 / 29 (ruling 26) |
| G9 Total downtime includes micro-stops, breakdowns do not | The ranking's sum vs Total downtime (Overview) | Said in the reason help (rulings 9, 23) |
| G14 DT-07 "Pareto basis waits for D14" still open | The duration ranking stays on the calendar window | Help says "calendar window, including stop time outside the schedule" (ruling 9); the open row is not a defect |

No point remains where no option could be recommended.
