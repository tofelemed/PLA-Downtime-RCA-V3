### SME & functional check — Downtime overview (`/downtime`), with the shared downtime band
Question the page answers: How much did the units stop in this window, how much of that stop time is coded, how available were they, and what is stopped right now?
Readers and decisions: omid (operator) → what is stopped now, close or code it on shift; shirin (production_engineer, verifier) → whether coding is far enough along to start verifying; reza (manager_approver) → whether the window's downtime and coding are fit to approve periods and certify days; leila (production_engineer) → where availability goes (classes, schedule) and whether the trend is rising; farid (reliability_engineer) → whether unplanned stop time calls for the Causes and Reliability pages; sara (production_accountant) → whether the periods are calculated and planned before reconciling (read only); admin → all of it.
Basis: report figures sum periods whose UTC start is in [from, to) (production days 06:00–06:00 on HDPE-TRAIN), default Last 30 days · revision default Include drafts (`approved` absent) · one page snapshot (`GET /reports/downtime-bundle`, 42 runs, OEE policy v2) for summary and trend · current stops live, not windowed · drill lists show events overlapping the window. Checked against the code (files listed in `what-goes-what-stays.md`) and HDPE-TRAIN's live bundle (read once as admin, 13 Oct – 11 Nov 2026, as of 12 Nov 02:28); the page was not opened in a browser, so the role rows are code reads, checked live at build.

#### Table A — downtime-sme (§6)

| # | Check | What the screen does | Verdict | Change |
|---|---|---|---|---|
| U1 | Primary user and persona named | See "Readers and decisions". | pass | — |
| U2 | Decision in one line; first figure answers it | "Is this window's downtime under control and coded, and what is down now?" First row: Total downtime 7 d 16 h, Stops 2,223, Scheduled availability 93.6 %, Stop time coded 89.5 %; current stops beside it. | pass | The 11 other figures come out of the disclosure below the headline row (ruling 12); the headline row stays first. |
| U3 | Writer reaches Code / Close in one click | Each current-stop card has Close stop and Code for event writers. Uncoded stops are not listed here, only their share. | pass | "To code ↗" on Stop time coded opens them (D4). |
| U4 | Reliability page shows failures, exposure, repair | Not a reliability page; the only MTBF is the calendar-basis tile. | pass | n/a: Reliability is page 17. |
| O1 | Band before figures; scope once | Today a loose labelled row; the window again in no strip. | fix | Band card with units first (rulings 3–5); the foot strip states the window once, as page 1 (ruling 2). |
| O2 | Headline first, breakdown next, stop records one click away | Headline tiles, then (hidden) the rest, then the trend; no records link. | fix | Headline row → "Stop time split" → "Other figures" → trend; every tile with a list drills to it (rulings 12, 16). |
| O3 | Definitions behind `?`; tabs for distinct questions; foot strip "Next" | 21 tile ⓘ, three more ⓘ, a header ⓘ; no foot strip. The overview is one question set (no views row). | fix | One help button per card (rulings 10, 20); "Next: Stops & timeline →" (ruling 2). |
| M1 | Unit and basis on every figure | Durations, counts and ratios carry their format. The trend shows stop counts under "Trend by day" when `metric=frequency` came from Causes (defect 1). | fix | Title names the measure: "Downtime by day" / "Stops by day" (ruling 19). |
| M2 | Availability names its denominator | "Scheduled availability" (run ÷ scheduled time), "Controllable availability", "Onstream factor" (calendar time), "Calendar availability" (not ISO 22400) — definitions in ⓘ. | pass | Definitions word for word in the help (ruling 10). |
| M3 | MTBF / MTTR basis and failure definition | Calendar MTBF: "Calendar run time ÷ confirmed functional failures" (ⓘ); zero failures → "—", reason in the ⓘ, no exposure (defect 9). | fix | Reason on screen under the tile (ruling 14); exposure needs a server field (build-tasks, out of scope). |
| M4 | Schedule classes separate or the combination labelled | "Total downtime" is labelled a total; the classes sit inside "More downtime figures" (one tap). | pass | The classes now sit in the row under it, which adds up to it (ruling 12). |
| M5 | Calendar vs scheduled vs period window | Not said anywhere: figures sum periods starting in the window, Total downtime is calendar time including outside the schedule, current stops are live, drill lists overlap. | fix | The summary help says each (rulings 10, 16). |
| M6 | Micro-stop inclusion and threshold source | Checkbox "Micro-stops", meaning on hover only; no threshold source; Total downtime includes micro-stops while the trend leaves them out (G9). | fix | Label "Include micro-stops" (ruling 6); the help names the OEE-policy source, not a value (ruling 27); the trend help says what it leaves out (ruling 20). |
| M7 | One duration format; plant zone | `DurationText` everywhere; "Since 2026-10-23 19:41" on current stops. | fix | "Since 23 Oct 19:41" (ruling 22). Zone named once in the shell. |
| M8 | Glossary words; one word for uncoded | "Stops not classed planned/unplanned" vs "Not classified" (G8); an uncoded current stop reads "—" (G7); "Current stops" lists any open event (G5). | ask | G8 and G7 fixed as words (rulings 13, 23). G5 → Ask 3. |
| M9 | Lost quantity basis | No tonnes on this page. | pass | n/a: Causes › Lost production (page 15). |
| M10 | Equivalent downtime apart from stopped time | Own tile with "(not stopped time)"; never in the total. | pass | Placed in "Other figures", apart from the split that adds up to Total downtime (ruling 12). |
| C1 | Nothing removed | Disclosure tiles move onto the card; every ⓘ text moves into a help dialog; hover text becomes the label; header status and runs move to the card; export to the band end; role gates unchanged. | pass | — |
| C2 | Uncoded stops present | Stop time coded (89.5 %) shows the uncoded share; uncoded current stops read "—". | fix | "To code ↗" (ruling 16) and "Not coded" (ruling 23). |
| C3 | Not-classified time present | Tile and warning line; trend series "Not classified". | pass | Tile renamed "Not classified" (ruling 13); the line joins the note (ruling 11). |
| C4 | Ongoing and carry-in present | Current stops (live) and the Carry-in stops tile (22). | pass | — |
| C5 | Totals include the absent | Coverage alert, "Data covers 5 %", 40 periods without a plan, the calendar-basis section. | pass | Kept, in one note (ruling 11). |
| C6 | Each fact once | "Incomplete data" twice (summary and trend); "Provisional" per tile ⓘ and in the header; micro-stop label twice; section in the h1. | fix | Rulings 1, 6, 8, 11, 15. |
| D1 | Each KPI opens its stops with the same filters | No tile and no trend bar opens anything. | ask | Ask 1 (tiles), Ask 2 (trend bars). |
| D2 | Drill list says which filters it carries and why it can differ | No drills today. | fix | The help says Stop records carries units, window and class (not products, shifts, crews, micro-stops) and lists stops overlapping the window (ruling 16). |
| D3 | Stop row opens the event; Back keeps filters | Current-stop "Open" passes `listSearch`; Back returns with the URL filters. | pass | — |
| D4 | "Not coded" opens the uncoded stops; "To code" carries units and window | Nothing opens them. | fix | "To code ↗" on Stop time coded → Event Hub `kinds=downtime&coding=uncoded` with units and window (part of Ask 1). |
| D5 | MTBF and failure counts: no fake failure list | Calendar MTBF has no list. | ask | Ask 1: no link, reason in the help. |
| D6 | Loss → accounting; Start investigation where loss is seen | No loss on this page. | pass | n/a. |
| S1 | Loading keeps the selected context | Band and tab row stay; each card shows its skeleton; previous figures kept while filters change (`placeholderData`). | pass | — |
| S2 | Empty says why and offers the filter reset | Trend: "No downtime in this window." even when nothing is calculated (defect 2); no reset button. | ask | Text by coverage (ruling 25); summary message (ruling 17). Reset button → Ask 5. |
| S3 | Error keeps other panels, with retry | Each card has its own error and Retry; current stops separate. | pass | — |
| S4 | Ongoing | "Ongoing <elapsed>" from `elapsedSeconds`. | pass | — |
| S5 | Uncoded / unverified / verified / investigation distinguishable | No such chips on this page. | pass | n/a: Event Hub and Stops pages. |
| S6 | Null "—" with the server reason; no zero fill | Tiles "—", reason only in an ⓘ; trend tooltip "0 s" for a missing class and days without figures dropped from the axis (G11). | ask | Tiles: reason on screen (ruling 14). Chart: Ask 4. |
| S7 | Partial data | Coverage alert, "Data covers 5 % of the window", no-plan periods, calendar-basis section. | pass | One note (ruling 11); calendar ranges (ruling 18). |
| S8 | MQTT feed gaps visible where relevant | Unknown state time shows as "Data covers …"; an MQTT stop with an unknown reason arrives uncoded and counts in Stop time coded and "To code". Feed health and quarantine belong to Integration (the data engineering team owns the feed; Forge subscribes). | pass | Nothing added. |
| S9 | Declared plant explained | No lost production on this page; HDPE-TRAIN reads as any plant. | pass | n/a (ruling 32). |
| S10 | Provisional / Approved once | Header badge plus "Provisional: …" in every tile ⓘ. | fix | One status badge on the summary, none repeated (rulings 8, 15). |
| R1 | Operator: Code / Close, no money, no export | omid: Close stop and Code on current stops; no export; no "Plans ↗". | pass | Live check at build. |
| R2 | Accountant read-only, no dead buttons | sara: Open only; export shown, disabled with its reason on hover and focus. | pass | — |
| R3 | Verifier | No verification on this page. | pass | n/a. |
| R4 | Reliability engineer: validate, investigate | Not on this page. | pass | n/a. |
| R5 | Separation of duties with a non-admin persona | No write that needs it here (Close / Code are the event page's rules). | pass | n/a. |

#### Table B — pla-sme (§6), for the shared band and its Revision / Provisional rules (they also govern Causes › Lost production, the one Downtime view with tonnes)

| # | Check | What the screen does | Verdict | Change |
|---|---|---|---|---|
| U1 | Personas named with decision | As Table A; finance roles do not use this page. | pass | — |
| U2 | First screenful answers the question | Headline row and current stops. | pass | — |
| U3 | Every element serves a named reader | The 11 "other" figures serve leila and reza; calendar basis serves sara. | pass | — |
| U4 | Work actions where the decision is made | Export (money roles) at the band end; no approve or certify here. | pass | Moved, not changed (ruling 7). |
| O1 | Question → answer → drill | Drills added (Ask 1). | fix | Ruling 16. |
| O2 | Statement rows in order | Not on this page. | pass | — |
| O3 | Scope once, before the figures | Band before the cards; window once more in the foot strip (page 1 precedent). | pass | — |
| O4 | Hands on in work order | No foot strip today. | fix | "Next: Stops & timeline →" (ruling 2). |
| M1 | Labels match GLOSSARY | "Not classified" (G8), "Not coded" (G7). | fix | Rulings 13, 23. |
| M2 | Unit once per heading; currency | No amounts. | pass | Not on this page. |
| M3 | Signs as sent | Durations and ratios non-negative; nothing clamped. | pass | — |
| M4 | Basis on screen or in the help | Revision in the band; runs, policy, coverage in the help (ruling 9). | pass | — |
| M5 | Every percentage names its whole | Scheduled availability (scheduled time), Stop time coded (all stop time), Onstream (calendar time), Calendar availability (calendar time) — in the help. | pass | Ruling 10. |
| M6 | Same word, same server field | "Total downtime" in the summary (period KPI) and in the calendar basis (calendar stops) are different sums; they sit in separate sections under the calendar badge. | pass | The help says so (ruling 10). |
| M7 | OEE kind and availability scope labelled | Scheduled vs controllable vs calendar availability named. | pass | — |
| M8 | Dates, digits, calendar per plant | Short dates from `lib/dates` (calendar and digits); date fields in the plant format. | fix | Rulings 18, 22, 24. |
| C1 | Everything of today in "what stays" | Yes. | pass | — |
| C2 | Warnings stay visible | Provisional badge, incomplete facts, no-plan periods, unclassified time stay on screen. | pass | Ruling 11. |
| C3 | Identity checkable | Total downtime = the five split tiles, stated in the help with the live figures. | pass | Ruling 10. |
| C4 | Optional rows when non-zero | Not on this page. | pass | — |
| C5 | Export rules and disabled reasons kept | Gate, request, both reasons kept; one reason reworded (no visible "Revision" label). | pass | Ruling 7. |
| D1 | Every KPI, tile, bar, row links to its rows | None today. | ask | Ask 1, Ask 2. |
| D2 | The drill keeps the scope | `analysisHref` keeps every downtime filter; the Event Hub link carries units and window (`withAnalysisContext`). | pass | — |
| D3 | A figure without a target says why | Micro-stops, Equivalent downtime, Maintenance overrun, calendar MTBF: reason in the help. | fix | Ruling 16. |
| D4 | Target total matches or difference stated | Stop records overlaps the window and ignores products, shifts, crews; the help says so. | fix | Ruling 16. |
| D5 | Event ↔ accounting links survive | Current-stop "Open" unchanged. | pass | — |
| S1 | Incomplete: share and periods left out, once | Today in an alert without the share; again on the trend. | fix | "98 % of periods calculated (1 period missing)" once (ruling 11). |
| S2 | Provisional marker rules | Drafts included by default; one badge; none under Approved only. | pass | Ruling 8. |
| S3 | Empty names what is missing | "No downtime in this window." also when nothing is calculated. | fix | Rulings 17, 25. |
| S4 | Unknown stated | "—" with the reason on screen. | fix | Ruling 14. |
| S5 | Mixed units | Not on this page. | pass | — |
| S6 | Declared mode | Nothing capacity-based here. | pass | — |
| S7 | Mixed-regime window | Aggregates only. | pass | — |
| S8 | Loading keeps labels; one error per request | Unchanged. | pass | — |
| R1 | Checked as admin, reza, omid, sara, leila, farid | Code read; live at build. | pass | — |
| R2 | omid: no money; layout reads without it | No money figures; no export; the band end is empty for omid and the band still reads. | pass | — |
| R3 | Approve / certify follow role sets | Not on this page. | pass | — |
| R4 | Finance inputs not editable | Not on this page. | pass | — |

#### Owner decisions (one per ask) — resolved under D12, recommended option taken (marked "Ruling")

1. **Ask 1 (downtime D1 / D4 / D5, pla D1 / D3). Should the tiles drill to their stops, and say why when no list exists?** — Recommended and **taken (ruling 16)**: yes, with existing routes and filters only — "Stop records ↗" (Stops & timeline with the same units, window and class; class-narrowed for the four class tiles and the calendar Unplanned; unit-narrowed for the calendar tiles), "To code ↗" (Event Hub uncoded downtime) for Stop time coded; no link for Micro-stops, Equivalent downtime, Maintenance overrun (no such list filter) and the calendar MTBF (no failure list; never unplanned stops as failures), each reason in the help. Because every KPI drills down (owner rule, invariant 16, D11-1), and a new list filter would change the Event Hub, not a layout.
2. **Ask 2 (downtime D1). Should trend bars drill?** — Recommended and **taken (ruling 21)**: yes, as page 1's drill row under the chart, one link per class to Stop records for the whole window; a per-day drill (bucket bounds) waits for page 16. Because it uses the existing pattern and builders, and the owner rule asks for a drill per figure.
3. **Ask 3 (M8, G5). "Current stops" lists every open event: filter to stops or rename?** — Recommended and **taken (ruling 29)**: no change on this page; page 29 decides for the shared panel, after the build has checked HDPE-TRAIN for open non-stop events. Because the panel is the Event Hub's, a filter removes rows (a capability), and nothing open could be checked on 12 Nov.
4. **Ask 4 (S6, G11). Should the trend stop drawing a missing class as 0 and stop dropping days without figures?** — Recommended and **taken (ruling 26)**: not on this page; the help states both now, and page 16 (the chart's own page) changes the drawing — no segment and "—" in the tooltip for a missing class. Because D4-C keeps charts as they are until the owner asks, and the skill assigns G11 to phase 16.
5. **Ask 5 (S2). Should empty states offer a filter reset?** — Recommended and **taken (ruling 28)**: no; the band is directly above. Because nothing is added (owner), as on page 3.
6. **Ask 6 (M6, shared band). Should the micro-stop threshold value be shown?** — Recommended and **taken (ruling 27)**: no value; the help names the source (OEE policy, per unit and asset class; trip reasons never micro). Because the threshold differs per unit and asset class (SME D6, G4), so one number would be wrong for some stops.

#### Doc-code gaps this page touches (`.claude/Skills/downtime-sme/references/doc-code-gaps.md`)

| Gap | Effect here | Handling |
|---|---|---|
| G1 default window 30 d vs 7 d | Band default Last 30 days | Kept; record in DECISIONS (ruling 30) |
| G4 one 60 s threshold vs per asset class | Micro-stop help | Source named, no value (ruling 27) |
| G5 "Current stops" lists any open event | Current stops column | Page 29 (ruling 29) |
| G7 three words for uncoded | Current-stop reason | "Not coded" (ruling 23) |
| G8 two labels for unknown class | Tile title | "Not classified" (ruling 13) |
| G9 Total downtime includes micro-stops, breakdowns do not | Summary vs trend | Said in both helps (rulings 10, 20) |
| G11 trend zero fill | Trend tooltip and axis | Help now, drawing on page 16 (ruling 26) |
| G13 `no_downtime` has no text | Stop time coded "—" reason | Entry added (ruling 31) |

No point remains where no option could be recommended.
