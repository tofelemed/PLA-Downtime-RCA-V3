# Page 39 — Dashboard (`/dashboard`): what goes, what stays

Proposal, 2026-11-13. **Propose and STOP:** the Overview pages go to the owner as proposals first (owner, 13 Nov 2026: "Overview 39–42, then the rest (Recommended)", plan.md D21). Every owner-level choice is an **Ask** with a Recommended answer (list at the end); my own layout and wording calls are **Rulings**. Nothing is built.

- Sample: `sample.html`, with `?w=390` (phone width), `&plant=demo` (Demo Org › HDPE, computed, every period still a draft), `&role=omid` (operator), `&asset=1` (an asset chosen in the header), `&help=production | oee | downtime | reliability | reconciliation | events`, `&theme=night`.
- SME & functional check: `sme-check.md` (pla-sme for production, OEE and reconciliation; downtime-sme for downtime, the latest events and the most stopped assets; rca-sme for the investigation counts).
- Build list: `build-tasks.md`.

Figures:
- **HDPE-TRAIN** (declared, day grain; the sample's default), read from `evidence/pages/39-dashboard/before/` (admin at 1440 / 1000 / 390, day and night; reza, sara, leila, farid, neda and omid at 1440), 30 days: Operational OEE 92.4 %, Availability 93.8 %, Performance 99.4 %, Quality 99.2 %, Reconciled PLA OEE 92.4 % (one computed period, 17 Oct, before the plant turned declared); Plan 1,152.00 t, Actual 1,037.00 t, Shortfall 115.00 t, Explained loss 115.00 t, Unexplained 0.00 t; Total downtime 19 h 30 min, Planned 2 h 56 min, Unplanned 10 h 33 min, Stops 220, Scheduled availability 93.8 %; Open investigations 1, the other four counts 0; Not calculated 1, Draft 40, In review 0, In review (inputs changed) 0, Approved 5, Overdue 40; five latest events (30 Oct production loss 24 h, four stops of 29 Oct).
- **Demo plant** (`&plant=demo`), from `evidence/pages-demo/39-dashboard/before-demo/` (the manager approver at 1440 and 390): every OEE and downtime tile "—", five "No data" boxes ("No losses recorded …", "No planned production …", "No downtime …", "No unplanned stops …", "No stops on assets …"), Open investigations 4, Open critical 1, Effectiveness pending 1, Draft 180, Overdue 174, two ongoing stops in Latest loss events. The demo plant runs on UTC (D16).
- Everything the captures do not show (help texts with live figures, the incomplete note's count, the reconciliation counts under Ask 3, the tile drills) is **illustrative**, built from the code and the test fixtures, and marked in the sample. No figure was read from the app or the API for this proposal; nobody signed in.

## What is there today (code)

Code:
- route `src/app/routes/overview.tsx` (`/dashboard`, lazy `AnalyticsDashboard`; gate from the menu: `canViewOperations`, every role); sidebar `src/features/auth/navigation-items.ts` ("Dashboard", section Overview, "Key figures of the selected plant");
- `src/features/pla-analytics/dashboard/`: `analytics-dashboard.tsx` (`AnalyticsDashboard`, `DashboardScreen`), `dashboard-header.tsx`, `time-period-control.tsx`, `use-dashboard-scope.ts`, `kpi-section.tsx` (`KpiSection`), `kpi-tile.tsx` (the shared `KpiTile`, also used by pages 2, 3, 13 and 27), `kpi-info.tsx`, `kpi-unavailable.ts`, `oee-section.tsx` + `oee-tile-model.ts` + `availability-captions.ts`, `production-plan-section.tsx` + `plan-tile-model.ts` + `plan-trend-chart.tsx` + `top-loss-reasons.tsx` + `uom-picker.tsx`, `downtime-section.tsx` + `downtime-tiles.tsx` + `downtime-tile-model.ts` + `downtime-series-model.ts` + `use-downtime-series.ts` + `downtime-trend-chart.tsx` + `downtime-pareto.tsx`, `reliability-section.tsx` + `reliability-links.ts` + `reliability-model.ts` + `rca-tiles.tsx` + `mtbf-trend-chart.tsx` + `top-assets-table.tsx`, `reconciliation-tiles.tsx`, `latest-events.tsx`, `dashboard-links.ts`;
- `src/features/pla-analytics/model/dashboard-scope.ts` (`DASHBOARD_PRESETS`, `dashboardScope`: **approved revisions only**, owner 24 Oct 2026); charts `pla-analytics/charts/oee-trend-chart.tsx`, `oee-loss-chart.tsx`, `plan-trend-bars.tsx`, `downtime-trend-bars.tsx`, `downtime-pareto-bars.tsx`, `mtbf-trend-lines.tsx`.

Server reads (each one per card, same scope): `GET /v2/reports/oee` (`groupBy=unit`, `policy=operational` and `reconciled`), `GET /v2/reports/oee` by step (trend), `GET /v2/reports/loss-tree` (`groupBy=oee` and `groupBy=reason&limit=5`), `GET /v2/reports/reconciliation-trend`, `GET /v2/reports/downtime-bundle` (summary, steps by class, unplanned Pareto, asset views), `GET /v2/rcas/summary` (plant-wide counts, not windowed), `GET /v2/ops-reports/reliability-trend` (monthly; the last 6 months for a window under 3 months), `GET /v2/reports/reconciliation-status` (`plan-coverage` not applied), `GET /v2/production-events` (5 newest loss events).

| Region | Controls and content |
|---|---|
| Header | h1 "Dashboard"; right: segmented radio group "Time period": 24 h · 7 days · 30 days · 3 months · 6 months · 1 year (`?window=`, default 30 days, the history entry replaced). For an organization without a plant, a meta line "Showing <plant> — organisation-wide figures are not available yet" |
| Card "OEE" | `KpiSection` h2 "OEE"; link "OEE and downtime report →" (`canViewAnalysis`) to `/reports?view=production` with the dashboard context. With an asset chosen: "OEE is calculated per unit — showing the selected asset's unit." Five tiles, each with an ⓘ: Operational OEE (highlighted), Availability ("OEE component of the calculated periods (not the downtime scheduled availability)"), Performance, Quality, Reconciled PLA OEE; a missing value is "—" and the reason sits in the ⓘ. Tiles open nothing. "OEE trend" (lazy chart, legend chips OEE / Availability / Performance / Quality, "View values" disclosure). "Where production was lost · t" (loss tree by OEE category, one bar chart per unit of measure, bars in the danger, chart-2 and warning colours) |
| Card "Production vs plan" | h2; link "Production loss analysis →" (`canViewOperations`) to `/pla-analytics/losses`. Asset note. Unit-of-measure picker (2+ units). Tiles with ⓘ: Plan · Actual · Shortfall (highlighted) · Explained loss · Unexplained, the last with "x % of plan", "x % of shortfall" and, when the server flags it, "above target" in red text. Tiles open nothing. "Plan trend" (stacked bars Actual / Explained loss / Unexplained per step). "Top loss reasons" (5, quantity, "Not categorised" for a group without a reason). Empty "No planned production in this window." |
| Card "Downtime" | h2; switch "Show controllable view" (adds a Controllable availability tile); link "Downtime analysis →" (`canViewOperations`). Tiles with ⓘ: Total downtime (highlighted) · Planned · Unplanned · Stops · Scheduled availability ("Run time ÷ scheduled time, from the stop records of the window (not the OEE availability)"). Tiles open nothing. "Downtime trend" (stacked by class with the stop count line; External and Not classified only when present). "Top unplanned causes" (Pareto of 5 with the cumulative line, "Not categorised"). With an asset: Total downtime and Stops from the asset's rows, the others "Not available for a single asset"; subtitles "Downtime is reported per unit — …". Empties "No downtime in this window.", "No unplanned stops in this window." |
| Card "Asset reliability" | h2; links "Cause portfolio →" (`canViewAnalysis`) and "Investigations →" (`canViewOperations`) to `/rca`. With a unit or asset: "Investigation counts cover every unit of the plant." Tiles with ⓘ: Open investigations · Overdue investigations · Open critical · Overdue actions (each value an underlined link to `/rca?open=true`, `?due=overdue`, `?open=true&priority=Critical`, `?tab=actions&mine=false&overdue=true`) · Effectiveness pending (no link, "effectiveness checks have no filterable list yet"). "MTBF and MTTR" (monthly lines, subtitle "monthly" or "monthly · last 6 months", warning chip "MTBF falling 3 months in a row"). "Most stopped assets (top 5)": Asset (link to the asset's stops in the Event Hub; "No asset recorded" plain) · Stops · Downtime ("—" when none); link "All repeat causes" (`canViewOperations`) to `/pla-analytics/losses?breakdown=repeat-causes`. Empty "No stops on assets in this window." |
| Card "Reconciliation" | h2; link "Details →" to `/pla-analytics/reconciliation`. One tile per workflow state of the window's periods (Not calculated, Draft, In review, In review (inputs changed), Approved) and Overdue (highlighted when above 0); each value links to the same unfiltered page. ⓘ per tile. Empty "No production periods in the 30 days." |
| Card "Latest loss events" | h2; link "All events →" to `/events` with the context. Compact table: Start ("2026-10-29 09:30", plant time, no zone) · Unit · Type · Reason ("Not coded") · Duration ("Ongoing" for an open event). A row opens `/events/:id`. Empty "No loss events in this window." |
| Foot strip | None |

Seen in the before captures:
- **HDPE-TRAIN at 1440 / 1000:** six cards, 25 tiles, 22 ⓘ; the OEE trend is one dot on 17 Oct (its only computed period); no sideways scroll.
- **HDPE-TRAIN at 390, day and night:** the page is 405 px wide (`results.json`: `sideways: true`); the segmented control wraps to two lines; Latest loss events scrolls inside its box with the Reason column cut.
- **reza, sara, leila, farid, neda:** the same page as admin.
- **omid:** the same figures; no "OEE and downtime report →" and no "Cause portfolio →".
- **Demo plant:** every OEE and downtime figure "—", five "No data" boxes and "No downtime in this window." while 180 draft periods and two ongoing stops exist (the page reads approved revisions only and says nothing about the drafts left out).

### By role (code read; the captures confirm the personas)

| Persona (role) | What differs |
|---|---|
| admin (SuperAdmin) | Every card and link |
| reza (manager_approver), sara (production_accountant), leila (production_engineer), farid (reliability_engineer), neda (quality_approver) | The same page as admin: every link (`canViewAnalysis` and `canViewOperations` hold) |
| omid (operator) | Every card and figure (the page shows no money); no "OEE and downtime report" (Reports is an analysis page) and no "Cause portfolio"; "Investigations", "Production loss analysis", "Downtime analysis", "Details", "All events", "All repeat causes" stay |
| viewer (read-only; no persona) | As reza; the page writes nothing |

- The dashboard follows the header's hierarchy selection (organization, plant, unit, asset; DECISIONS 2026-10-24); selecting an organization keeps the acting plant.
- No money on the page; operators read it the same way.
- Plants: HDPE-TRAIN declares its losses (Extruder 1, day grain); the demo plant computes them per shift.

### Items hidden today

- **That every figure is an approved figure** (`dashboardScope` `approvedOnly: true`; the owner removed the badge on 24 Oct 2026) and that unapproved periods are left out (DECISIONS 2026-10-25 says "the 'Incomplete data' note says so"; no note shows).
- The window's real bounds (a rolling window ending now, re-read every minute) and the chart step (shifts for 24 h, days to 30 days, weeks for 3 months, months beyond).
- What each tile means: 22 ⓘ toggletips, each a hover away.
- The OEE trend's values (behind "View values").
- That the reconciliation counts include periods no approved plan covers, which My work, Month close and the reminders leave out (`server/…/v2/pla-reports/reconciliation-status-report.ts` has no coverage filter; `close/plan-coverage-sql.ts` is applied by the queue, month close and the SLA notifier).
- That the plan tiles are not the accounting statement's figures: "Shortfall" sums each period's gap only where it missed the plan; "Unexplained" is the positive residual plus tolerance adjustment plus classified Unaccounted lines, capped at the period's shortfall (`reconciliation-trend-bucket.ts`; pla-sme §3.10).
- That the investigation counts are not windowed and cover the whole plant (said only when a unit is chosen).
- `stopsToCodeHref`, `RCA_LIST_LINKS.myOverdueActions` and `RCA_LIST_LINKS.recommended` exist in `dashboard-links.ts` with no caller.

### Repetitive text

- An ⓘ on every tile (22), each repeating "of the window" or "over the same periods".
- Three notes say the same with an asset chosen: "OEE is calculated per unit …", "Production vs plan is reported per unit …", "Downtime is reported per unit — the trend and causes show the selected asset's unit." (twice: under the trend and the causes).
- On the demo plant: ten "—" tiles and five "No data" boxes for one reason (no approved period in the window).
- "Not categorised" in three places for one absence.
- Link names that say nothing of their target: "Details", "All events".

### Defects found while reading

1. The time period sits in the header, and the organization note under it (owner header rule: eyebrow and title only); no eyebrow.
2. Two card looks: `KpiSection` (title and links) is not the framed report card with its help button (X20); 22 ⓘ toggletips instead of one help per card (D10).
3. **Tiles that drill to nothing:** the five OEE tiles, the five plan tiles and the five downtime tiles open no rows (owner rule; pla-sme D1, downtime-sme D1); the six reconciliation counts all open the same unfiltered page; Effectiveness pending opens nothing and says nothing (rca-sme invariant 19).
4. The links carry no revision: a tile shows approved figures, its target opens with drafts (PLA and Downtime open with "Include drafts"), so the target's total differs without a word (pla-sme D4).
5. **No incomplete note** although the page reads approved revisions only (DECISIONS 2026-10-25; pla-sme invariant 4). On the demo plant this reads as health: "No downtime in this window." while every period is a draft (design system §13 rule 12).
6. **OEE on a declared plant:** HDPE-TRAIN shows Operational OEE 92.4 % and Reconciled PLA OEE 92.4 %, while PLA › OEE (page 5, approved) says "Not available: this plant declares its losses, so capacity figures are not computed" (pla-sme invariant 14). **Ask 2.**
7. **Plan tiles under statement words:** "Shortfall" and "Unexplained" are other sums than the statement's Production shortfall and Unaccounted loss (pla-sme §3.10–3.11, invariant 17; GLOSSARY lists "Unexplained" under "Do not use"). **Ask 1.**
8. **Overdue 40 on HDPE-TRAIN while My work says "Nothing waiting for you":** the counts include periods no approved plan covers (hidden items). **Ask 3.**
9. Colour carries state: the headline tiles and the Overdue tile are highlighted (the highlight marks a list in force elsewhere, page 27); "above target" is red text, not a status badge (design system §13 rule 4).
10. A tile without a value shows "—" with its reason only in a tooltip.
11. "Not categorised" for a reason group without a reason; the Event Hub, Causes & Pareto and Loss breakdown say "Not coded" (downtime-sme M8; page 29 Ask 2).
12. "MTTR" without its full name (downtime-sme invariant 8; page 17 says "Mean active repair time (MTTR)").
13. Latest loss events: dates in the entry form ("2026-10-29 09:30"); five columns scroll sideways inside the box at 390 (X16).
14. At 390 the page scrolls sideways (405 px wide).
15. Card links read "→" instead of the shared exit glyph, and "Details" / "All events" do not name their page.

## What goes

| # | Thing | Where its content goes |
|---|---|---|
| 1 | The time period in the header | The band (ruling 2) |
| 1 | The organization meta line under the header | The band's note line (ruling 3) |
| 2 | The 22 ⓘ toggletips on tiles | Each card's one help dialog, word for word (rulings 6, 18) |
| 9 | The highlight on Operational OEE, Shortfall, Total downtime and Overdue | Nowhere: values stay neutral; the word "Overdue" carries its meaning (ruling 12) |
| — | The three "reported per unit" asset notes | One band note (ruling 3) |
| 13 | Horizontal scroll of Latest loss events at 390 | Stacked rows (ruling 16) |

## What moves or changes look

| # | Thing | From → to |
|---|---|---|
| 1 | Header | h1 + period control → eyebrow "Overview" + "Dashboard" (ruling 1) |
| 2 | Period control | Segmented radio group in the header → the band's window select, same options and `?window=` (ruling 2) |
| 3 | Card order | OEE · Production vs plan · Downtime · Asset reliability · Reconciliation + Latest loss events → **Production vs plan** · OEE · Downtime · Asset reliability · Reconciliation + Latest loss events (ruling 4) |
| 4 | "Where production was lost" | OEE card → Production vs plan card, above Top loss reasons (ruling 5) |
| 5 | Cards | `KpiSection` → framed report cards, one help button each, tiles as the shared `KpiTile` (stacked) (ruling 6) |
| 6 | Card links | "Details →", "All events →", "Investigations →" … → "Reconciliation & data quality ↗", "Event Hub ↗", "RCA analysis ↗" … (ruling 7) |
| 7 | Tile drills | None (or one unfiltered page) → every tile opens its rows through the existing link builders (ruling 8), carrying "Approved only" (ruling 9) |
| 8 | Plan tile words | Plan · Actual · Shortfall · Explained loss · Unexplained → Plan · Actual · **Below plan** · **Explained by causes** · **Not explained by a cause** (**Ask 1**, ruling 21) |
| 9 | OEE on a declared plant | Five tiles and the trend → one line "Not available: this plant declares its losses, so capacity figures are not computed" (**Ask 2**, ruling 22) |
| 10 | Reconciliation counts | Every period of the window → the periods the work lists count; the others named once (**Ask 3**, ruling 23) |
| 11 | Effectiveness pending | No drill → opens the actions waiting for their result (**Ask 4**, ruling 24) |
| 12 | Incomplete data | Not said → one warning note per card that reads periods, with the count (ruling 10) |
| 13 | Absence | "—" + tooltip → "—" with the reason as the tile's caption, once per row when shared (ruling 11) |
| 14 | "above target", "MTBF falling 3 months in a row" | Red text, a home-made chip → danger and warning status badges, same words (ruling 12) |
| 15 | "Not categorised" | → "Not coded" on reason groups (ruling 13) |
| 16 | MTTR | "MTBF and MTTR" → "MTBF and mean active repair time (MTTR)" (ruling 14) |
| 17 | Dates | "2026-10-29 09:30" → "29 Oct 09:30" (ruling 15) |
| 18 | Phones | Sideways scroll → band folded, tables stacked, no sideways scroll (rulings 16, 17) |

## What stays

- The route, the menu entry and its gate (`canViewOperations`), the page width (wide), "Choose a plant to see its dashboard."
- The scope rule: the header's hierarchy node (whole plant, a unit, an asset), the rolling window presets and `?window=` (default 30 days, not written to the URL), the minute refresh, approved revisions only (owner 24 Oct 2026: no Provisional badge, no As-of line, no previous-period line, no For you row).
- Every server read, its query keys and its order of arrival (each card shows as soon as its own figures arrive).
- Every figure of today, under today's names except the plan words of Ask 1 and the OEE tiles of Ask 2 on a declared plant: five OEE tiles, five plan tiles with the two ratio notes and the above-target flag, five downtime tiles plus Controllable availability behind its switch, five investigation counts, the six reconciliation counts, the five latest events.
- Every chart and its design (D4-C; axes wait for the chart pass, D16): OEE trend with its chips and "View values", Where production was lost (one chart per unit of measure), Plan trend, Downtime trend, Top unplanned causes, MTBF chart with its "last 6 months" rule.
- The unit-of-measure picker (units are never added), the asset rules ("Not available for a single asset", the asset's own rows), the plant-wide investigation note.
- Most stopped assets: its five rows, asset links, "No asset recorded".
- Latest loss events: five newest, every column, "Not coded", "Ongoing", the row opening the event.
- Every card link and its role gate (names change, ruling 7).
- Loading skeletons per card; each failed card shows its error with Retry while the others stay.
- Sizes and density (D2-2): compact tables, 36 px band controls.
- Names read by tests: `analytics-dashboard`, `dashboard-oee-*-tile`, `dashboard-plan-*-tile`, `dashboard-downtime-*-tile`, `dashboard-rca-*`, `dashboard-workflow*`, `dashboard-overdue*`, `dashboard-latest-events`, `dashboard-top-assets`, `dashboard-controllable-switch`, `dashboard-window` (on the select), `dashboard-org-note`, the link test ids.

## Asks for the owner (Recommended answers marked)

1. **Ask (owner): The Production vs plan tiles say "Shortfall", "Explained loss" and "Unexplained", but they are not the accounting statement's figures. How should the card name them?**
   - Today: "Shortfall" sums each period's gap only where it missed the plan (overproduction elsewhere is not netted); "Unexplained" is the positive residual plus tolerance adjustment plus classified Unaccounted lines, capped at each period's shortfall; "Explained loss" is the rest (DECISIONS 2026-10-25). The statement's Production shortfall is signed and its Unaccounted loss is the residual. On HDPE-TRAIN they agree; on a plant with overproduction days they do not.
   - Options:
     - (a) keep the dashboard's figures and charts, and rename: **Plan · Actual · Below plan · Explained by causes · Not explained by a cause** (the two ratio notes read "x % of plan", "x % of below plan"; the trend legend takes the same words), with the formula in the card's help;
     - (b) show the statement's window total instead (Planned production · Actual good production · Production shortfall · Net accounted loss · Unaccounted loss, the PLA overview's tile set, `GET /reports/loss-statement`); the plan trend would then show planned and actual only, and the "above target" flag and the two ratios would go, because the statement does not send them;
     - (c) keep today's words.
   - **Recommended: (a).**
   - Why: pla-sme invariant 17 (Shortfall and Unaccounted mean the statement's figures; any other sum carries another name or a basis note) and the GLOSSARY ("Unexplained" is a word not to use). (a) keeps every figure, the trend chart as designed and the above-target warning (invariant 20; owner rule "charts keep their design"); (b) would make the dashboard agree with the PLA overview figure for figure, but changes a chart and drops a warning. Words on a management page are the owner's.
   - Cost if wrong: five tile titles and three legend words; (b) later is one hook and a chart change.
2. **Ask (owner): HDPE-TRAIN declares its losses, yet the Dashboard shows Operational OEE 92.4 % and Reconciled PLA OEE 92.4 % (from one computed period before the switch), while PLA › OEE says capacity figures are not computed. What should the OEE card show on a declared plant?**
   - Options:
     - (a) as PLA › OEE (page 5): one line in the card, "Not available: this plant declares its losses, so capacity figures are not computed", and no OEE request (the shared `DECLARED_NOT_AVAILABLE`, `useLossAccountingMode` of the dashboard's unit); the card keeps its help and its report link;
     - (b) keep the computed periods' OEE, with a note "From the computed periods only";
     - (c) as today.
   - **Recommended: (a).**
   - Why: pla-sme invariant 14 (declared mode shows no capacity figure; OEE and the reconciled OEE stand on the sustained rate and the capacity ledger) and page 5's approved rule (D16): one plant, one answer. Scheduled availability in the Downtime card is run time ÷ scheduled time from the stop records, not a capacity figure, so it stays. The same question arises on Reports (page 40 Ask 1); one answer serves both. It removes figures from a plant's screen, so it is the owner's.
   - Cost if wrong: a declared plant's old computed OEE is visible nowhere (page 5 already hides it); the rule is one condition.
3. **Ask (owner): The Reconciliation card counts every period of the window, while My work, Month close and the reminders count only the periods an approved plan covers (and, by D21, a declared unit's periods by their declared target). HDPE-TRAIN reads "Overdue 40" here and "Nothing waiting for you" in My work. Which periods should the card count?**
   - Options:
     - (a) the status report counts the periods the work lists count (the shared coverage rule, `planCoveredSql` with D21's declared-target rule), and the card names the others once: "12 periods no approved plan covers are not counted · Plans ↗"; page 6 (Reconciliation & data quality), which reads the same report, follows (**backend**);
     - (b) the same, for the Dashboard only (an opt-in query value), page 6 unchanged (**backend**);
     - (c) as today, and the card's help says the counts include periods no plan covers.
   - **Recommended: (a).**
   - Why: D21 and the brief: any figure about periods to close follows the month-close coverage rule, never another count. A period no work list shows and no reminder chases cannot read "Overdue" (pla-sme invariant 17, same word same figure). One report, one rule, so page 6 changes with it; that changes an approved page, so it is the owner's.
   - Cost if wrong: one server filter and its tests; page 6's counts move with it.
4. **Ask (owner): "Effectiveness pending" (actions waiting for their effectiveness result) opens nothing, because no list filters those actions. Give it a list?**
   - Options:
     - (a) a filter on the actions list for "waiting for its effectiveness result" (**backend**: `GET /v2/rca-actions?effectiveness=pending`, the same condition as the count), shown as one more chip on RCA analysis › Actions (page 18); the tile then opens `/rca?tab=actions&mine=false&effectiveness=pending`; until it ships, the help says where the checks are;
     - (b) no drill: the help says that each investigation's Links & outcome shows its pending checks.
   - **Recommended: (a).**
   - Why: rca-sme invariant 19 and its page check for the Dashboard ("each tile must drill to its list"); the count already exists on the server, so the list is the same condition. It adds a filter and a chip on an approved page, so it is the owner's.
   - Cost if wrong: one server filter and one chip.

## Rulings

1. **Ruling: the header is the eyebrow "Overview" and the title "Dashboard"; the time period and the organization note leave it.**
   - Why: owner header rule; the eyebrow is the sidebar section.
   - Cost if wrong: one word.
2. **Ruling: the band (`PageBand` "Dashboard scope") is one line: the scope in words from the header's selection ("HDPE plant · whole plant", "HDPE Extruder 1", "Main drive and gearbox · HDPE Extruder 1"), then the window as `BandSelect` (id and test id `dashboard-window`, accessible name "Time period", options as today "24 h" … "1 year", `sm:w-36`).** `?window=` and the replaced history entry stay. Below 640 px the band folds into one summary button ("HDPE plant · 30 days") that opens the window in a sheet.
   - The scope is words, not a field: the dashboard follows the header's hierarchy (DECISIONS 2026-10-24), so a second unit field would contradict the header.
   - Why: band rule for analysis pages (line 1 the scope; a one-control line 2 joins line 1); one window control look with the PLA and Downtime bands; X2 phone fold.
   - Cost if wrong: the segmented control returns in the band; the operator e2e reads a combobox instead of a radio group.
3. **Ruling: one note line under the band, only when it applies:** "Organization-wide figures are not available yet: showing HDPE plant." (test id `dashboard-org-note` kept) and "OEE, production and downtime are reported per unit: they show HDPE Extruder 1, the selected asset's unit." The investigation counts' plant-wide note stays in its own card (it concerns that card only).
   - Why: each fact once (three asset notes today); scope said once, before the figures (pla-sme O3).
   - Cost if wrong: the notes return to their cards.
4. **Ruling: the cards read Production vs plan · OEE · Downtime · Asset reliability, then Reconciliation beside Latest loss events.**
   - Why: the first screenful answers the plant's question, "did we make the plan?" (pla-sme U2); on a declared plant the OEE card is one line (Ask 2), so it no longer opens the page.
   - Cost if wrong: order only.
5. **Ruling: "Where production was lost" moves from the OEE card into Production vs plan, above Top loss reasons, unchanged (one chart per unit of measure).** On a declared plant its help says the three bars are reason-code labels, not measured components (D11 (3)).
   - Why: it shows lost tonnes by loss category on the plan ledger, which belongs with plan, actual and the loss reasons; the OEE card keeps the ratios, so on a declared plant nothing tonnage-based is lost with the OEE card.
   - Cost if wrong: placement only.
6. **Ruling: each card is the framed report card (`Section framed`): a `text-base` title, the card's links and controls, and one help button as the head row's last child. Tiles are the shared `KpiTile` with `stacked` (the drill on its own line at the tile's foot), two per row at 390, five per row at 1440.** No ⓘ on tiles.
   - Why: X20, D10; page 13 F3 (stacked tiles line up their drills).
   - Cost if wrong: none.
7. **Ruling: card links are flat links with the shared `ExitGlyph`, named by their page:** "OEE and downtime report ↗" (analysis roles), "Production loss analysis ↗", "Downtime analysis ↗", "Cause portfolio ↗" (analysis roles), "RCA analysis ↗" (was "Investigations", the page's name, GLOSSARY), "Reconciliation & data quality ↗" (was "Details"), "Event Hub ↗" (was "All events"); in Most stopped assets "Repeat causes ↗" (was "All repeat causes"). Targets and role gates as today.
   - Why: owner rule (links that leave the page carry ↗; names, not "Details").
   - Cost if wrong: link words.
8. **Ruling: every tile drills to its rows through the existing link builders, as a "<label> ↗" link on the tile's foot:**
   - Plan, Actual, Below plan → "Per day ↗": the Accounting statement's per-day rows (`statementLink`, `#per-day`), with a help line saying the statement's shortfall is signed (Ask 1);
   - Explained by causes → "Loss breakdown ↗" (`/pla-analytics/losses`);
   - Not explained by a cause → "Reconciliation ↗": the Unaccounted period list (`/pla-analytics/reconciliation?periods=<residual state>`, `withPeriodList`);
   - OEE tiles → "OEE ↗" (`/pla-analytics/oee`); none on a declared plant (Ask 2);
   - downtime tiles → "Stop records ↗" through page 13's `tileDrill` (Planned and Unplanned with their class; Scheduled availability and Controllable availability to the stop records, as page 13);
   - investigation counts → today's targets (`RCA_LIST_LINKS`), now as the tile's drill instead of an underlined value; Effectiveness pending per Ask 4;
   - reconciliation counts → each state's period list (`?periods=<state>`), Overdue → the page's overdue card (`#overdue`);
   - Top loss reasons rows → their events (`lossGroupLink`, reason grouping; a manual-only reason says why it has no link, `noLinkReason`);
   - Top unplanned causes → one drill line under the chart (page 4's `ChartDrills`, "Show what is behind a bar:"): each reason → its stops (`reasonStopsHref`), "Not coded" → To code (`stopsToCodeHref`, which today has no caller).
   - Why: shared drill rule; pla-sme D1, downtime-sme D1 and D4, rca-sme D4.
   - Cost if wrong: one link per tile.
9. **Ruling: tile drills carry "Approved only" (`approved: true` in the analysis context), so the target's figures are the tile's; card links keep each target's own default, as today.**
   - Why: pla-sme D2 and D4 (the drill keeps the scope; the target's total matches the source); DECISIONS 2026-10-25 keeps the working pages' default for plain navigation.
   - Cost if wrong: one URL key.
10. **Ruling: the page states incomplete data once per card that reads periods (Production vs plan, OEE, Downtime, the MTBF chart): the shared warning note "Totals are incomplete: 180 periods are not approved yet and are left out.", from each response's own counts (`SnapshotStatus`, the dashboard providing `AnalysisSnapshotContext`).** No Provisional badge (the page shows approved figures only). When a card has no figure because every period of the window is a draft, its empty text reads "No approved period in this window yet." instead of "No downtime in this window."
    - Why: DECISIONS 2026-10-25 ("unapproved periods are left out and the 'Incomplete data' note says so"); pla-sme invariant 4 and S1; design system §13 rule 12 (absence is not health: the demo plant's "No downtime" today).
    - Cost if wrong: one line per card.
11. **Ruling: a tile without a value shows "—" with the server's reason as its caption ("No calculated periods", "No approved plan covers these periods", "Not available for a single asset"); when every tile of a row shares one reason, it is said once under the row (`sharedUnavailableReason`).**
    - Why: no "?" on tiles (D10), so the reason must be visible; never a bare "—"; each fact once (ten "—" on the demo plant).
    - Cost if wrong: none.
12. **Ruling: values stay neutral and state lives in labelled badges:** no highlight on the headline tiles or on Overdue (the word carries it, as page 27); "above target" becomes the danger `StatusBadge` "Above target" (red stays for above tolerance, D17); "MTBF falling 3 months in a row" becomes the warning `StatusBadge` with the same words.
    - Why: design system §13 rules 4 and 5; D17.
    - Cost if wrong: the highlight returns as one prop.
13. **Ruling: a reason group without a reason reads "Not coded" (Top loss reasons, Top unplanned causes), the word the Event Hub, Causes & Pareto and Loss breakdown use; "Where production was lost" keeps "Not categorised" for lines without a loss category.**
    - Why: one word for uncoded (downtime-sme M8, page 29 Ask 2); a missing category is not a missing reason.
    - Cost if wrong: one word.
14. **Ruling: the reliability chart reads "MTBF and mean active repair time (MTTR)", legend "MTBF" · "Mean active repair time (MTTR)", subtitle "Monthly" / "Monthly · last 6 months".**
    - Why: downtime-sme invariant 8 (full name for repair measures; page 17's words); sentence case.
    - Cost if wrong: words.
15. **Ruling: dates read the short plant form ("29 Oct 09:30"; the year when not the current plant year), the zone named once by the shell. Chart axes keep their labels until the chart pass (D16).**
    - Why: owner date rule.
    - Cost if wrong: none.
16. **Ruling: below 640 px Latest loss events stacks (`StackedCell`): line 1 the start and the duration ("29 Oct 09:30 · 12 min", or "Ongoing"); line 2 the unit and the type; line 3 the reason ("Not coded" in the Event Hub's own look). The row still opens the event.** Most stopped assets keeps its three columns.
    - Why: X16 (a table of more than three columns stacks); defect 13.
    - Cost if wrong: none.
17. **Ruling: no sideways scroll at 390, day and night.** The band folds, tables stack, tiles sit two by two, charts take the full width; the build measures what makes today's page 405 px wide and fixes it inside the card that causes it.
    - Why: X16; defect 14.
    - Cost if wrong: none.
18. **Ruling: one help per card, all under the eyebrow "Dashboard" (pages 27 and 36 use the page's name):**
    - "About production vs plan": what it shows; how the figures fit together (Explained by causes + Not explained by a cause = Below plan, with the live figures); each figure, the formula of Below plan and Not explained (Ask 1), and that they are not the statement's Production shortfall and Unaccounted loss; Where production was lost (declared: reason-code labels); Top loss reasons; data basis ("Approved revisions only · 14 Oct 13:00 – 13 Nov 13:00 · by day · as of 13 Nov 13:00"); where the tiles lead.
    - "About OEE": today's tile texts word for word (operational OEE with its policy label, the availability caption, performance, quality, reconciled OEE); A × P × Q = OEE over the same periods; the trend; data basis; declared plants (Ask 2).
    - "About downtime": the five tile texts; the controllable view; the trend's classes (External and Not classified only when present); that the causes exclude micro-stops unless the Downtime pages tick them (downtime-sme invariant 11); the asset rule; data basis.
    - "About asset reliability": the five counts (today's texts), plant-wide and not windowed; the MTBF chart, its 6-month rule and the falling rule; Most stopped assets.
    - "About reconciliation": each workflow state, Overdue (the plant's reconciliation deadlines, time waiting for data not counted), which periods are counted (Ask 3).
    - "About latest loss events": the five newest stops, slowdowns, quality losses and production loss events of the window; Ongoing; where a row leads.
    - No "server", no code names; sentence case; "About …" in lower case mid-phrase.
    - Why: D10; hidden items listed above.
    - Cost if wrong: long dialogs.
19. **Ruling: the Downtime card keeps "Show controllable view" in its head, before its link; the Controllable availability tile appears as today.** The unit-of-measure picker sits in the Production vs plan head.
    - Why: a card's own view control belongs with the card (X20 actions in the head).
    - Cost if wrong: none.
20. **Ruling: Most stopped assets keeps its rows and links; a missing downtime reads "No downtime recorded" instead of "—".**
    - Why: absence words.
    - Cost if wrong: none.
21. **Ruling (with Ask 1 (a)): the plan tiles read Plan · Actual · Below plan · Explained by causes · Not explained by a cause; the notes "0 % of plan", "0 % of below plan"; the trend legend Actual · Explained by causes · Not explained by a cause.** Test ids stay.
    - Why: see Ask 1.
    - Cost if wrong: see Ask 1.
22. **Ruling (with Ask 2 (a)): on a declared plant the OEE card holds the shared not-available line (`DeclaredUnavailable`), its help and its report link; it sends no OEE request, and it waits for the accounting mode before drawing (page 5 ruling 14).**
    - Why: see Ask 2.
    - Cost if wrong: see Ask 2.
23. **Ruling (with Ask 3 (a)): the Reconciliation card shows the counts the server sends under the coverage rule and, when there are any, one muted line "n periods no approved plan covers are not counted · Plans ↗" (`NoPlanLink`). The tiles keep their fixed set, zeros included.**
    - Why: see Ask 3; a fixed set keeps the row stable and each tile is a drill (pages 18.6, 27.2).
    - Cost if wrong: see Ask 3.
24. **Ruling (with Ask 4 (a)): Effectiveness pending drills to the actions list with the new filter once the server has it; until then the tile carries no drill and its help says "Each investigation's Links & outcome shows its pending checks."**
    - Why: see Ask 4; a figure without a target says why (pla-sme D3).
    - Cost if wrong: see Ask 4.
25. **Ruling: no tabs, views row or foot strip.**
    - Why: one question (how is the plant doing, and what needs attention), read in one scan; the sections' depth lives on the pages they link.
    - Cost if wrong: none.
26. **Ruling: role gates stay as today (link gates by `canViewAnalysis` / `canViewOperations`); omid sees every card, because the page shows no money.**
    - Why: pla-sme R2, rca-sme R5; nothing added.
    - Cost if wrong: none.
27. **Ruling: shared changes reach their other callers and are said once:**
    - `KpiTile`: no API change (the dashboard opts into `stacked` and `caption`);
    - `dashboard-links.ts`: drills gain `approved: true`; no other caller;
    - page 13's `tileDrill` and page 6's `withPeriodList` are reused, not copied;
    - `plan-trend-bars.tsx` and `mtbf-trend-lines.tsx` legend words (Ask 1, ruling 14), no other caller;
    - files that lose their last caller stay until the owner says to delete them: `kpi-section.tsx`, `time-period-control.tsx`, and the unused `RCA_LIST_LINKS.myOverdueActions` and `RCA_LIST_LINKS.recommended` (`stopsToCodeHref` gets its caller back, ruling 8).
    - Why: owner rule "change everywhere and say so"; never delete files without asking.
    - Cost if wrong: none.
