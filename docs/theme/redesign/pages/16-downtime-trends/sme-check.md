### SME & functional check — Trends & comparisons (`/downtime/trends`)
Question the page answers: Is stop time (or the number of stops) rising or falling, which crew carries it, and does this window differ from the one before?
Readers and decisions: reza (manager_approver) → is downtime trending up, does a crew or the last window differ, what to raise; leila (production_engineer) → whether an improvement shows in the trend, which class grows (unplanned vs not classified), which crew's reasons to look at; farid (reliability_engineer) → a rising stop count (chronic small stops) or rising unplanned time as an investigation candidate (he starts it on Causes & Pareto); omid (operator) → how his crew's stop time compares, read only; sara (production_accountant) → whether the window she reconciles is fully calculated and how it compares with the last, read only, export when approved; admin → all of it.
Basis: report figures sum periods whose UTC start is in [from, to) (production days 06:00–06:00 on HDPE-TRAIN), default Last 30 days · revision default Include drafts · Time trend and Crew: allocated stop time (first-out) or stop count of the page snapshot (`downtime-bundle`, views `<grain>:<metric>:<class>` and `crew:<metric>`), calendar window, micro-stops out unless ticked · Previous-period comparison: the summary of two bundle reads, the chosen window and the same length before it, same filters. Checked against the code (files listed in `what-goes-what-stays.md`), the server's breakdown cells (`report-sql.ts` `breakdownGroups`, `domain/kpi/downtime-breakdown.ts`: no group where no stop time exists) and the Phase 0 baseline capture (`evidence/baseline/light-1440/downtime__trends.png`, admin); role rows are code reads, checked on screen at build.

#### Table A — downtime-sme (§6)

| # | Check | What the screen does | Verdict | Change |
|---|---|---|---|---|
| U1 | Primary user and persona named | See "Readers and decisions". | pass | — |
| U2 | Decision in one line; first figure answers it | "Is downtime rising or falling, and where does it differ?" The stacked trend is the first thing under the band. | pass | The trend keeps its place; the views row names the three questions (ruling 1). |
| U3 | Writer reaches Code / Close in one click | No stop rows and no ongoing or uncoded stop shown on this page. | pass | n/a: aggregates only. |
| U4 | Reliability page shows failures, exposure, repair | Not a reliability page. | pass | n/a: page 17. |
| O1 | Band before figures; scope once | "Compare" in the loose filter row; no foot strip; the chosen window repeated as a column heading. | fix | Page 13's band without a mode select (ruling 2); views row (ruling 1); foot strip (ruling 20); "This window" heading (ruling 15). |
| O2 | Headline first, breakdown next, stop records one click away | Trend first, split by class; crew rows, comparison tiles and bars open nothing. | fix | Class drills kept (page 13); crew rows → reasons of the crew (ruling 13, Ask 5); comparison tiles → Stop records (ruling 14, Ask 6). |
| O3 | Definitions behind `?`; tabs for distinct questions; foot strip "Next" | Trend ⓘ, crew ⓘ, 8 tile ⓘ, 3 status ⓘ; a select for three distinct questions. | fix | One help button per card (ruling 9); views row (ruling 1); "Next: …" through the views (ruling 20). |
| M1 | Unit and basis on every figure | The trend's title "Trend by day" names neither stop time nor stop count; after "Frequency" on Causes the page shows counts with no control to switch back here. | ask | Ask 3 → "Duration · Frequency" on the trend and crew cards (ruling 5); hidden title names the measure (ruling 4); crew caption follows it (ruling 19). |
| M2 | Availability names its denominator | Comparison tile "Scheduled availability"; its definition "Run time ÷ scheduled time" is behind an ⓘ. | pass | Definition word for word in the comparison help, with "planned and external stops inside the schedule count as stops" (ruling 9). |
| M3 | MTBF / MTTR basis and failure definition | None on this page. | pass | n/a. |
| M4 | Schedule classes separate or the combination labelled | Trend: four separate series, stacked; no stack total printed (the browser adds nothing). Crew and comparison: all classes unless one is chosen in the band; "Total downtime" labelled as total. | pass | Help says a bar is the shown classes' stop time and the crew figure covers all classes unless one is chosen (ruling 9). |
| M5 | Calendar vs scheduled vs period window | Comparison mixes calendar-window Total downtime and scheduled availability; the windows print instants, not production days; not said that figures sum periods starting in the window. | fix | Help states each basis (ruling 9); column dates in production days (ruling 15). |
| M6 | Micro-stop inclusion and threshold source | Band checkbox; no threshold source; trend and crew leave micro-stops out by default, the comparison's Total downtime holds them (G9). | fix | Help names the OEE-policy source, no value, and says which figure holds them (ruling 21). |
| M7 | One duration format; plant zone | `formatDuration` long on the chart, `DurationText` in the table and tiles; axis "2026-10-17"; comparison bounds as instants. | fix | Short dates (page 13 ruling 24, shared); production-day range in the column heading (ruling 15). |
| M8 | Glossary words; one word for uncoded | "Not classified" in legend and table; "Stops"; one view named "Previous-period comparison" and "Window comparison". | fix | One name (ruling 4). |
| M9 | Lost quantity basis | No tonnes on this page. | pass | n/a. |
| M10 | Equivalent downtime apart from stopped time | Not on this page; partial-impact events are not in the trend or crew figures. | pass | Help says rate losses are not in them (ruling 9). |
| C1 | Nothing removed | Select → views row; ⓘ texts → help; titles → screen-reader headings; every view, filter, column, figure and gate kept. | pass | — |
| C2 | Uncoded stops present | Trend is by class, not reason: uncoded stops sit in their class. | pass | n/a: no reason breakdown here. |
| C3 | Not-classified time present | Its own series, legend and table column. | pass | Kept. |
| C4 | Ongoing and carry-in present | Stop time is clipped to each bucket from the calculated periods; no stop rows here. | pass | n/a. |
| C5 | Totals include the absent | Trend and crew: "Incomplete data" alert. Comparison: no warning at all; coverage behind each column's ⓘ; periods without a plan and state-data coverage not shown. | ask | Ask 7 → a note per column with the share calculated, the no-plan periods and the data coverage (ruling 8). |
| C6 | Each fact once | "Compare" over its options; titles repeat the views row and the band; chosen window as a heading; alert sentence. | fix | Rulings 1, 2, 4, 8, 15. |
| D1 | Each KPI opens its stops with the same filters | Nothing opens: no bar, crew or tile drill. | ask | Ask 4 (per bar: not taken, ruling 12; page 13's class drills stand), Ask 5 (crew, ruling 13), Ask 6 (tiles, ruling 14). |
| D2 | Drill list says which filters it carries and why it can differ | No drills today. | fix | Helps say what each target carries: Stop records units, window, class, overlapping; Causes all band filters plus the crew (rulings 9, 13, 14). |
| D3 | Stop row opens the event; Back keeps filters | No stop rows. | pass | n/a. |
| D4 | "Not coded" opens uncoded stops with Code | No "Not coded" figure here. | pass | n/a. |
| D5 | MTBF and failure counts: no fake failure list | None. | pass | n/a. |
| D6 | Loss → accounting; Start investigation where loss is seen | No loss figure; investigations start on Causes & Pareto, one click from a crew row. | pass | n/a. |
| S1 | Loading keeps the selected context | Band, tabs and views stay; card skeletons; previous figures kept while filters change; each comparison column loads apart. | pass | — |
| S2 | Empty says why and offers the filter reset | "No downtime in this window." also when nothing is calculated; no reset. | ask | Text by coverage (ruling 18); reset → Ask 9 (ruling 22). |
| S3 | Error keeps other panels, with retry | Each card and each comparison column its own error and Retry. | pass | — |
| S4 | Ongoing | No stop rows. | pass | n/a. |
| S5 | Uncoded / unverified / verified / investigation distinguishable | Not on this page. | pass | n/a. |
| S6 | Null "—" with the server reason; no zero fill | A class without a figure is drawn as 0 and read "0 s" in the tooltip (G11); buckets without figures leave the axis; comparison "—" reasons only in ⓘ; a column with no period reads "Approved". | ask | Ask 1 → no segment, "—" (ruling 10); Ask 2 → axis kept, help says (ruling 11); tile reasons on screen (ruling 14); one message and no badge on an empty column (rulings 7, 16). |
| S7 | Partial data | Trend and crew alert; comparison none. | fix | Page 13's note on trend and crew; per-column note (ruling 8). |
| S8 | MQTT feed gaps visible where relevant | State-data coverage qualifies Scheduled availability in the comparison but is not shown there; feed health belongs to Integration. | fix | "data covers n % of the window" in the column note (ruling 8). |
| S9 | Declared plant explained | No tonnes; stop time and counts read the same on a declared plant. | pass | n/a. |
| S10 | Provisional / Approved once | One header badge (trend, crew); one badge per comparison column, "Approved" even with no period. | fix | Card badge, one per column, none under Approved only or without a run (rulings 6, 7). |
| R1 | Operator: Code / Close, no money, no export | omid: no export; no write controls on the page. | pass | — |
| R2 | Accountant read-only, no dead buttons | sara: export disabled with its reason on hover and focus. | pass | — |
| R3 | Verifier | No verification here. | pass | n/a. |
| R4 | Reliability engineer: validate, investigate | No investigation action here; a crew row leads to Causes, where farid starts one. | pass | n/a. |
| R5 | Separation of duties with a non-admin persona | No write here. | pass | n/a. |

Page-checks §16 points: gap shown as zero → Ask 1 (ruling 10); classes stay separate series, the stack total is not printed and the help names it as the shown classes' stop time (M4); weeks start on the plant week start (server `weekKeySql`, "Week from 17 Oct 2026"); no trend bar drills → page 13's class drills, no per-bar drill (Ask 4).

#### Owner decisions (one per ask) — resolved under D12, recommended option taken (marked "Ruling")

1. **Ask 1 (S6, G11, red flag "trend bucket with no data drawn as 0"). How should a class without a figure in a bucket be drawn?** — Recommended and **taken (ruling 10)**: no segment and "—" in the tooltip, as "View values" already shows; never 0. Because the server sends no group there (`breakdownGroups`), invariant 13 forbids a made-up 0, and the PLA dashboard's downtime chart already draws it so. Shared with the Overview's trend.
2. **Ask 2 (S6, design system §13.2 rule 11). Should the axis become a time scale with every bucket of the window?** — Recommended and **taken (ruling 11)**: not now; the categorical axis stays and the help says which buckets are not drawn. Because a time scale without a per-bucket coverage from the server would draw a day with no calculated period exactly like a day with no stop time, an empty slot that reads as health, and charts keep their design (D4-C, page 4 ruling 16). The time scale and the server coverage go to one chart pass with PLA trends.
3. **Ask 3 (M1; page 13 ruling 19). Should this page get its own measure control?** — Recommended and **taken (ruling 5)**: yes, Causes' "Duration · Frequency" on the trend and crew cards, same `metric=` in the URL. Because the page shows whichever measure was last chosen elsewhere and offers no way back; the control exists and is reused. The Overview's trend keeps page 13 ruling 19 (open point: one prop gives it the toggle).
4. **Ask 4 (D1). Should each bar open its own bucket's stops?** — Recommended and **taken (ruling 12)**: no; page 13's class drills stay the chart's drills. Because a bucket's bounds need shift times, plant weeks and months that the browser does not have (page 4 ruling 8); bucket bounds from the server are flagged.
5. **Ask 5 (D1). Should crew rows drill?** — Recommended and **taken (ruling 13)**: yes, to Causes & Pareto › Downtime reasons with the crew added to the band; "No crew" says why. Because no stop list filters by crew, while the reasons view applies crews and adds up to the crew's figure.
6. **Ask 6 (D1). Should the comparison tiles drill?** — Recommended and **taken (ruling 14)**: yes, "Stop records ↗" with each column's window, page 13's targets for the same figures.
7. **Ask 7 (C5, S7, S8). Should each comparison column state its coverage, the periods no plan covers and the state-data coverage?** — Recommended and **taken (ruling 8)**: yes, one note per column from page 13's `SummaryNote`, without the calendar and unclassified clauses. Because a half-calculated window must not compare like a full one, and Scheduled availability needs its data coverage beside it (invariant 10).
8. **Ask 8 (U2). Should the comparison show the difference between the windows?** — Recommended and **taken (ruling 17)**: no. Because the server sends no difference and the browser never computes one (invariant 20).
9. **Ask 9 (S2). Should empty states offer a filter reset?** — Recommended and **taken (ruling 22)**: no; the band is directly above (page 13 ruling 28).
10. **Ask 10 (M6, shared band). Should the micro-stop threshold value be shown?** — Recommended and **taken (ruling 21)**: no value; the help names the source (G4, page 13 ruling 27).
11. **Ask 11 (red flag "status red used as a series colour"). Should the Unplanned series change colour?** — Recommended and **taken (ruling 23)**: not now; recorded for a chart pass (D4-C).

#### Doc-code gaps this page touches (`.claude/Skills/downtime-sme/references/doc-code-gaps.md`)

| Gap | Effect here | Handling |
|---|---|---|
| G1 default window 30 d vs 7 d | Band default Last 30 days; the earlier window is 30 days too | Kept; recorded with page 13 (its ruling 30) |
| G4 one 60 s threshold vs per asset class | Micro-stop wording in the helps | Source named, no value (ruling 21) |
| G9 Total downtime includes micro-stops, breakdowns do not | Trend and crew figures vs the comparison's Total downtime | Said in the helps (ruling 21) |
| G11 trend draws a missing class value as 0 | The chart's tooltip "0 s"; the Overview's trend shares the chart | Resolved: no segment, "—" (ruling 10) |

No point remains where no option could be recommended.
