# Page 15 — Causes & Pareto (`/downtime/causes`): what goes, what stays

Proposal, 2026-11-12, under standing approval D12 (the recommended option taken at every decision, each recorded as a ruling below). Nothing built. Sample: `sample.html` with `?plant=computed` (a computed plant; default is HDPE-TRAIN, declared), `&view=lost | reasons | assets`, `&level=mech` (one reason level down), `&list=1` (the stops list under the chart), `&metric=frequency`, `&value=1` (Lost value), `&more=1` (more than 20 reasons), `&state=empty` (nothing calculated), `&role=operator | accountant | engineer`, `&help=lost | reasons | assets | list`, `&theme=night`. SME & functional check: `sme-check.md`. Build list: `build-tasks.md`.

Figures: the Downtime reasons ranking (seven reasons, durations, shares, cumulative shares) is HDPE-TRAIN's as the Phase 0 baseline shows it (`docs/theme/redesign/evidence/baseline/light-1440/downtime__causes.png`, admin, 1440, day, production days 11 Oct – 10 Nov 2026, drafts included). The last reason's name is cut in that capture ("ELEC-TRIP Electri…"), so "Electrical trip" is illustrative. Everything else is illustrative and marked in the sample: the stop counts (Frequency), the sub-reasons of MECHANICAL, the stops in the list, the lost production of a computed plant (HDPE-TRAIN accounts declared losses, so its Lost production view is empty by construction), the money, the assets, the run count and as-of in the help dialogs. No figure was read from the app or the API for this proposal. Before screenshot: the baseline above (reason view only; it stops at the sixth row). Live captures at 1440 / 1000 / 390 come with the build.

## Shared: what this page takes from page 13 (not redefined here)

The header (eyebrow "Downtime analysis", title "Causes & Pareto"), the band card "Downtime scope" with its fields and their order, the foot strip, the status badge look (`FigureStatus`), the warning note look and wording ("Totals are incomplete: …"), the card help button in the downtime `ReportCard`, `model/downtime-links.ts` (`stopsToCodeHref`, the analysis context), "Export period summary" at the band end on the bundle view (here: Assets), and the micro-stop wording ("Include micro-stops"; threshold source, no value). Page 13 left the "Rank by" select labelled in the band "until page 15": this page decides it (ruling 1).

Pieces this page adds for the other Downtime pages to reuse, said once:

| Piece | File | Used by |
|---|---|---|
| A page's row of views on a Downtime page (`ViewRow` reused from PLA, no copy) and the foot strip stepping through it | `downtime-page.tsx`, new `model/page-views.ts` (downtime) | Causes now; Stops & timeline (page 14) and Trends (page 16) decide their own mode in their phase |
| `titleHidden` and `lead` on the downtime `ReportCard` (a card whose title repeats the views row; the level path in the title's place) | `components/report-card.tsx` | Causes; any downtime card later |
| "No calculated period in this window." when nothing is calculated, one helper | new `model/empty-text.ts` | Causes (three cards) and page 13's trend |
| Drill links to stops of one reason or one asset | `model/downtime-links.ts` (`reasonStopsHref`, `assetStopsHref`) | Causes |
| The truncation sentence "n smaller groups not listed; totals cover every group." as one helper | `pla-analytics/model/display.ts` (`truncationText`) | PLA Top opportunities (same words) and Lost production |

## What is there today (code)

Code:
- `pages/causes-page.tsx` (`DowntimeCausesPage`), `hooks/use-causes-mode.ts`, `hooks/use-drill-selection.ts`, `model/page-modes.ts` (`DOWNTIME_MODES.causes`), `model/page-settings.ts` (filter scope `output` for Lost production, `period` for reasons and assets), `downtime-page.tsx` (`ModeSelect`, `withAnalysis`);
- `components/lost-production-pareto.tsx` (`LostProductionPareto`, `LostProductionBody`), `model/lost-production.ts` (`lostProductionQuery`: loss tree, `kinds=availability`, plan ledger, by reason, `limit` 20), `pla-analytics/components/loss-table.tsx` (shared, built on page 3);
- `components/reason-pareto.tsx` (`ReasonPareto`, `MetricToggle`, `Breadcrumb`, `ReasonStartRca`), `components/charts/pareto-chart.tsx`, `model/reason-drill.ts` (`paretoQuery`, `barAction`, `barLabel`, `paretoAxisLabel`, `drillEventQuery`, `drillSelectionOf`), `model/start-rca-context.ts`, `hooks/use-rca-window-text.ts`;
- `components/drill-events.tsx` (`DrillEvents`), `event-hub/components/event-table.tsx`, `event-columns.tsx`;
- `components/bad-actors.tsx` (`BadActors`), `model/bundle-views.ts` (`pageViews`, asset tokens);
- `components/report-card.tsx` (`ReportCard`, `ReportMeta`, `CardBody`), `figure-status.tsx`, `rca/components/start-rca-link.tsx`.

Server: `v2/reports/downtime-report.ts` (reason labels `code || ' ' || name`, `REASON_LABELS`), `downtime-reason-tree.ts`, `report-sql.ts` (`breakdownGroups`: availability stops only unless micro-stops are included), `downtime-bundle-report.ts` (asset views), the loss-tree report; `domain/kpi/downtime-allocation.ts` (first-out allocation).

Data: Lost production `GET /v2/reports/loss-tree?groupBy=reason&metric=qty|value&ledger=plan&kinds=availability&limit=20`; Downtime reasons `GET /v2/reports/downtime?groupBy=reasonLevel1` (or `reasonChild&parentReasonId=…`), `metric=frequency` when chosen; Assets the page snapshot `GET /v2/reports/downtime-bundle` with the views `asset:duration` and `asset:frequency`; the stops list `GET /v2/production-events` (downtime, open and closed, the bar's reason subtree or uncoded, 100 per keyset page).

| Region | Controls and content |
|---|---|
| Header | h1 "Downtime analysis · Causes & Pareto". Right, on Assets only: "Export period summary" (money roles; disabled with its reason; page 13 moves it) |
| Tabs | Overview · Stops & timeline · **Causes & Pareto** · Trends & comparisons · Reliability (MTBF/MTTR) |
| Filter row | Units, then "Rank by" (Lost production · Downtime reasons · Assets / bad actors; `?analysis=`; a declared plant opens on Downtime reasons). Lost production: Window, From, To, Revision. Downtime reasons and Assets: + Products, Shifts, Crews, Schedule class, checkbox "Micro-stops" |
| Lost production | Card "Lost production by stop reason" with an ⓘ "Availability losses of the plan ledger: approved lines where the period is approved, else its current calculation.", the badge "Provisional" with an ⓘ (coverage, runs, policy). Right: toggle "Lost quantity · Lost value" (money roles). "Incomplete data" alert. One `LossTable` per unit of measure (value: the display currency's table, or every currency when none is in it): Reason · Amount (t) · Share · Cumulative · Lines, footer "Total (n groups)", badges "partly valued", "provisional rate", "Not valued (reason)". Rows open nothing. Empty: "No availability losses in this scope."; declared plant: "This plant accounts declared losses, so stops carry no lost production. Rank by downtime reasons to see stopped time and stop count." |
| Downtime reasons | Card "Downtime by reason", badge "Provisional" with its ⓘ; right: toggle "Duration · Frequency". Under the title the level path ("All reasons", disabled at level 1; "All reasons › MECHANICAL · Mechanical"). "Incomplete data" alert. Pareto chart (red bars, cumulative line, slanted ticks; a bar click acts as the row). A list "Reasons, largest first": each row one button (reason, value, share, "Σ" cumulative in mono figures) and "Start investigation" (RCA writers, not on "Not coded"). A row with sub-reasons opens their level; a leaf, a reason coded at its parent's level or "Not coded" opens the stops list. Empty: "No coded or uncoded downtime in the calculated periods." |
| Stops list | Under the reason card once a row is chosen (`drill=` in the URL, restored after Back): h2 "Stops · <reason>", the bar's figure ("19 h 20 min" or "498 stops"), an ⓘ "Stops of the same units, window and schedule class coded in this reason. Frequency counts stop occurrences starting in the window; durations are allocated, so an overlapping stop shares its time with the other causes.", "Close list". The Event Hub table (Start · Duration · Unit · asset · Type · Reason · States · Source), 20 per keyset page, a row opens the event page. No Code button |
| Assets | Card "Asset bad actors" (no badge; the header carries the snapshot's), ⓘ "Allocated: overlapping stops of several assets share each moment, so asset totals add up to the unit downtime. Stops without an asset are listed as “No asset”." Table Asset · Downtime · Share · Stops · Start investigation (RCA writers). Rows open nothing. Empty: "No asset downtime in this window." |
| Foot strip | None |
| States | Suspense skeleton; per card loading, error with Retry, own empty text; the stops list its own empty "No events" |

Seen in the baseline (HDPE-TRAIN, 11 Oct – 10 Nov, Downtime reasons by Duration): SPEED-LOSS Reduced extrusion rate 2 d 5 h (28.6 %, Σ 28.6 %), MECHANICAL Mechanical 39 h 40 min (21.5 %, Σ 50.1 %), GRADE-CHANGE Grade change 28 h 50 min (15.6 %, Σ 65.8 %), Not coded 19 h 20 min (10.5 %, Σ 76.3 %), QUALITY-DOWNGRADE Quality downgrade 18 h 47 min (10.2 %, Σ 86.5 %), FEED-STARVED No upstream feed 14 h 59 min (8.1 %, Σ 94.6 %), ELEC-TRIP … 9 h 57 min (Σ 100 %). Axis ticks read "SPEED-LOSS Reduce…", "MECHANICAL Mechan…", "GRADE-CHANGE Grad…". Micro-stops were 0 s in that window (page 13), so here the ranking adds up to Total downtime; with micro-stops it would not.

By role (code read; the build checks them on screen):
- omid (operator): all three views; Lost production in quantities only (no toggle); Duration · Frequency; no Start investigation; no export on Assets. Event writer.
- sara (production_accountant): Lost value toggle; export on Assets, disabled with its reason while drafts are included; no Start investigation; not an event writer.
- leila, shirin (production_engineer): Lost value; event writers; no Start investigation.
- reza (manager_approver), farid (reliability_engineer), admin: Lost value, export, Start investigation (RCA writers), event writers.
- bahram, mina, neda, arman, darya, kamran: Lost value and export; no Start investigation; not event writers.
- Every role with a grant opens the page (`canViewOperations`). The server limits units to the caller's scope and refuses the value metric to operators.

Declared plant (HDPE-TRAIN): without `analysis` in the URL the page opens on Downtime reasons; Lost production shows the declared text. The mode is read per first chosen unit (`useLossAccountingMode(unitIds[0])`), so a computed unit of the same plant opens on Lost production.

### Items hidden today

- What each card is made of: three ⓘ (Lost production ledger rule, the asset allocation rule, the stops list's filters and allocation rule).
- Coverage, calculation runs and policy versions behind each badge's ⓘ.
- Which reason rows open a deeper level and which open the stops: only a click tells.
- The stops behind a reason: only after a click; the list has no Code button, so an uncoded stop needs the event page.
- The valuation view the Lost value amounts are in (`data.view`, `defaultView`): not on screen.
- How many reasons the 20-row limit leaves out (`truncated`): never shown.
- Lost value for operators, Start investigation for non-RCA writers, export for operators (role gates, kept).

### Repetitive text

- "Rank by" over options that already say what is ranked.
- Each card title repeats the chosen analysis ("Lost production" → "Lost production by stop reason"; "Downtime reasons" → "Downtime by reason"; "Assets / bad actors" → "Asset bad actors").
- Coverage twice per card: in the badge's ⓘ ("Coverage 98 %") and in the "Incomplete data" alert, whose sentence also repeats on every downtime card.
- "Σ" before every cumulative figure, with no column heading.
- One reason named two ways on one card: "MECHANICAL Mechanical" in the list, "MECHANICAL · Mechanical" in the level path and in the stops list's Reason cells.

### Defects found while reading

1. Every axis tick is cut mid-name ("SPEED-LOSS Reduce…"). `paretoAxisLabel` keeps the code of "CODE · Name", but the server labels reasons "CODE Name" (`downtime-report.ts` `REASON_LABELS`), so it never finds " · " and cuts at 18 characters.
2. The same reason is named "MECHANICAL Mechanical" in the list and "MECHANICAL · Mechanical" in the level path and the stops list (G7-like mixed wording; one card).
3. At level 1 the level path is a disabled "All reasons" button with no reason (pale in the baseline).
4. Nothing tells a row that opens sub-reasons from a row that opens the stops.
5. Lost production rows and asset rows open nothing (owner rule: every figure drills down; downtime-sme invariant 16).
6. The stops list of "Not coded" lists uncoded stops without the Event Hub's inline Code: a writer needs the event page (downtime-sme U3, D4).
7. Lost value does not name its valuation view (pla-sme invariant 8).
8. The 20-row limit can leave reasons out silently (pla-sme invariant 12).
9. On a declared plant the page first renders Lost production and sends its loss-tree request while the accounting mode loads (`useLossAccountingMode` returns the computed default meanwhile), then switches to Downtime reasons.
10. With nothing calculated in the window the cards say "No availability losses in this scope." / "No coded or uncoded downtime in the calculated periods." / "No asset downtime in this window." (empty wins over incomplete in `dataStateOf`), so absence reads as health (design system §13.2 rule 12).
11. The list's figures have no headings, in mono type; the "Not coded" row's figures sit further right than the others because it has no Start investigation button (baseline).
12. The Pareto bars use the status-red chart colour (`--chart-danger`) as a series colour (downtime-sme red flag; kept under D4-C, ruling 13).

## What goes

| # | Thing | Where its content goes |
|---|---|---|
| 2 | The "Rank by" select and its label | A row of views under the tab row, same options, same `?analysis=` (ruling 1) |
| 4 | Visible card titles that repeat the view | Screen-reader headings; the help button keeps the name (ruling 5) |
| 5 | The badges' ⓘ (coverage, runs, policy) | Each card's help, "Data basis" (ruling 7) |
| 6 | "Incomplete data" alerts | One warning note per card (ruling 8) |
| 7 | Three card ⓘ | One help button per card (ruling 9) |
| 8 | The disabled "All reasons" button at level 1 | Plain current-level text (ruling 6) |
| 9 | "Σ" before each cumulative figure | The column heading "Cumulative" (ruling 10) |

## What moves or changes look

| # | Thing | From → to |
|---|---|---|
| 1 | Header | "Downtime analysis · Causes & Pareto" → eyebrow + "Causes & Pareto" (page 13) |
| 2 | Default view of a declared plant | First option shown by a fallback → first in the views row: Downtime reasons · Assets / bad actors · Lost production (ruling 2); the page waits for the accounting mode (ruling 3) |
| 3 | Filters | Loose row with "Rank by" → page 13's band without the mode select; export at the band end on Assets (ruling 4) |
| 5 | Provisional / Approved | Plain badge + ⓘ → status badge, tone + glyph + word, once per card (ruling 7) |
| 8 | Level path | A row under the title → the card's visible top line, in the title's place (ruling 6) |
| 9 | Reason list | Buttons with mono figures → the shared table: Reason · Downtime (Stops) · Share · Cumulative · Start investigation (ruling 10) |
| 10 | Rows with sub-reasons | No mark → "›" after the name; accessible names say what a click does (ruling 11) |
| 11 | Reason names | Server "CODE Name" → the library's "CODE · Name", as in the level path and the stops list; axis ticks show the code (ruling 12) |
| 12 | Stops list help | ⓘ → help button; text word for word plus the filters it carries (ruling 19) |
| 13 | Stops list, uncoded rows | No Code → the Event Hub's inline "Code" for event writers (ruling 20) |
| 14 | Lost production rows | No link → a reason opens its stops; "Not coded" opens "To code"; manual lines say why (ruling 14) |
| 15 | Lost value heading | "Amount (USD)" → "Amount (USD)" with "Economic impact (policy default)" under it (ruling 15) |
| 16 | Left-out reasons | Silent → "2 smaller groups not listed; totals cover every group." (ruling 16) |
| 17 | Declared empty text | "…Rank by downtime reasons to see stopped time and stop count." → "…Downtime reasons shows stopped time and stop count." (ruling 17) |
| 18 | Asset rows | No link → the asset opens its stops; "No asset" says why (ruling 21) |
| 19 | Empty with nothing calculated | The card's own text → "No calculated period in this window." (ruling 18) |
| 20 | Foot strip | None → "11 Oct – 10 Nov 2026" and "Next: <next view or page> →" (ruling 25) |

## What stays

- The three views, their order on computed plants (Lost production first, SME D14), their labels and the `analysis` values; the declared default; every request, query key and URL parameter (`analysis`, `metric`, `reasons`, `drill`, the band's filters).
- The filter scope of each view (Lost production: units, window, dates, revision; reasons and assets: + products, shifts, crews, schedule class, micro-stops), from `page-settings.ts`.
- Lost production: the toggle "Lost quantity · Lost value" for money roles, one `LossTable` per unit of measure or currency, the display-currency rule (USD by default, IRR by the header switch, never converted), every column, "Not valued (reason)", "partly valued", "provisional rate", the server footer "Total (n groups)", the ledger rule (now in the help).
- Downtime reasons: Duration · Frequency, the server ranking and cumulative share, the chart's drawing and colour (D4-C), the bar click, the level drill and the level path, "Not coded" in the ranking, Start investigation for RCA writers on every reason but "Not coded", its prefill.
- The stops list: where it opens, `drill=` in the URL and restored after Back, its title "Stops · <reason>", the bar's figure, "Close list", the Event Hub table, 20 per keyset page, row → event page with Back.
- Assets: Asset · Downtime · Share · Stops, "No asset", "—" for a missing count, Start investigation for RCA writers, the page snapshot.
- Every role gate; the declared-plant behaviour; no business number in the browser; sizes and density (D2-2).
- Test ids read by specs: `downtime-view-causes`, `lost-production`, `lost-production-qty`, `lost-production-value`, `lost-production-table-<unit>`, `loss-group`, `loss-total`, `reason-pareto`, `pareto-chart`, `pareto-bar` (with `data-key`, `data-value`, `data-cumulative`), `pareto-value`, `pareto-cumulative`, `pareto-breadcrumb`, `drill-events` (`data-reason-id`), `drill-event-list`, `drill-figure`, `bad-actors`, `bad-actor`, `start-rca`, `card-empty`, `report-meta`, `figure-status`.

## Rulings (D12: recommended options taken)

1. **Ruling: "Rank by" becomes a row of views under the tab row — Lost production · Downtime reasons · Assets / bad actors — reusing `ViewRow` with `param="analysis"` and the labels and values of `DOWNTIME_MODES.causes`; the band no longer holds a mode select on this page.** — Three distinct questions: which reasons cost the most production, which stop us longest or most often, which assets stop us most; each has its own data, filters and readers (owner rule: tabs or views only for distinct questions; page 3 ruling 1, page 4 ruling 1). — Cost if wrong: one row of controls; a select again is one component swap.
2. **Ruling: on a declared plant the row lists Downtime reasons first (its default, no `analysis` in the URL), then Assets / bad actors, then Lost production (`analysis=lost-production`); computed plants keep Lost production first. `causesViewsFor(isDeclared)` gives the order and `useCausesMode` resolves the view with `resolveView`, as page 4's `trendViewsFor`.** Lost production stays on declared plants: its text explains why stops carry no lost production there. — MQTT e2e F3 (declared opens on reasons), downtime-sme S9 (explain the empty view), nothing removed; `ViewRow` treats the first option as the default, so the order must follow it. — Cost if wrong: the row's order differs between plants; a link without `analysis` opens each plant's own default, as today.
3. **Ruling: when the URL has no `analysis`, the page shows its skeleton until the accounting mode is known, so a declared plant never shows Lost production or sends the loss-tree request first.** — Defect 9; page 5 ruling 14 (no capacity request on a declared plant). — Cost if wrong: a short skeleton on first visit (the mode is cached 5 minutes).
4. **Ruling: the band is page 13's, with each view's filters as today (`page-settings.ts` unchanged) and no mode select; "Export period summary" sits at the band end on Assets only (the bundle view), money roles, with page 13's reasons.** — Owner band rule; the band must not offer a filter the figures ignore (page-checks, shared band). — Cost if wrong: none.
5. **Ruling: the three card titles become screen-reader headings: "Lost production by stop reason", "Downtime by reason" (or "Stops by reason" with Frequency, as page 13 ruling 19 names a measure), "Asset bad actors". The stops list keeps its visible title "Stops · <reason>", which no control states.** — Each fact once: the views row, the toggles and the table headings already say them (page 3 T8, page 4 ruling 4). — Cost if wrong: cards without a visible heading; one prop brings it back.
6. **Ruling: the level path is the reason card's visible top line, in the title's place (`ReportCard lead`); the current level is plain text with `aria-current="location"`, earlier levels are links; at level 1 it reads "All reasons" as text, not a disabled button.** — Owner rule "disabled buttons say why"; a current level is not an action (defect 3). — Cost if wrong: none.
7. **Ruling: each card states its own read once with page 13's status badge (tone, glyph, word): Lost production and Downtime reasons their own request's "Provisional" / "Approved", Assets the page snapshot's (page 13 ruling 8); no badge under "Approved only"; no ⓘ beside it. Coverage, runs, policy and as-of move into each help's "Data basis" (`snapshotBasisText`).** — D6 ("Provisional once, as the card's badge"), D10, downtime-sme invariant 14; one card per view, so one badge per screen. — Cost if wrong: none.
8. **Ruling: the "Incomplete data" alert becomes page 13's one warning note on each card. Downtime reasons and Assets keep page 13's calendar clause ("units and days without a plan or calendar are on calendar basis in the Downtime summary"); Lost production drops it (`incompleteExtra={null}`), because loss lines have no calendar basis.** — Owner text rule (one note), D11-3b (share and missing count); a clause stays only where it is true. — Cost if wrong: one clause.
9. **Ruling: one help button per card (D10): Lost production, Downtime reasons, Asset bad actors and the stops list. Parts:**
    - Lost production: What it shows · How the figures fit together · Figures · Where the rows lead · Declared accounting (declared plants only) · When figures are missing · Data basis;
    - Downtime reasons: What it shows · How the figures fit together · Figures · Where the rows lead · Micro-stops · When figures are missing · Data basis;
    - Asset bad actors: What it shows · How the figures fit together · Figures · Where the rows lead · When figures are missing · Data basis;
    - Stops · <reason>: What it shows · Filters it carries · Coding from here.

    Every ⓘ text goes in word for word; the dialogs print no figure the screen does not show. — D10; downtime-sme invariants 6, 11; pla-sme M4, M5. — Cost if wrong: long dialogs; nothing else moves.
10. **Ruling: the reason list becomes the shared `DataTable`: Reason · Downtime (Stops with Frequency) · Share · Cumulative · and an "Investigate" column (screen-reader heading) holding Start investigation, as on Assets. The "Σ" glyph goes. A row is clickable, its reason button is the keyboard path (`rowsHaveLink`), every row shows (no pager), and the test ids stay on the same facts.** — Owner rules (aligned columns, unit in the heading, components only); the Reports page's "Downtime by reason" card and the Lost production table on the next view already use this table (defect 11). — Cost if wrong: `pareto-cumulative` reads "100.0 %" instead of "Σ 100.0 %" (two e2e assertions).
11. **Ruling: a reason with sub-reasons ends in "›"; the row's accessible name says "Show the sub-reasons of <reason>" or "List the stops of <reason>".** — Defect 4; `barAction` already decides it; the glyph is the level path's separator. — Cost if wrong: one glyph.
12. **Ruling: on the reason card a reason is named as the reason library names it, "CODE · Name" with "(retired)" (the form `drillCrumbs` and the Event Hub's `codeNameResolver` already use), in the table, the chart tooltip, the stops list title and the Start investigation prefill; the server label when the library lacks the code; "Not coded" for none. The axis tick then shows the code ("SPEED-LOSS"), as `paretoAxisLabel` intends; the full name stays in the tooltip.** — Defects 1 and 2; one name per card, matching the level path and the stops list's Reason cells; design system §13.3 rule 15 (a truncation exposes the full value). — Cost if wrong: the Lost production table (shared `LossTable`, page 3) keeps the server's "CODE Name", so the two views write one reason slightly differently.
13. **Ruling: the Pareto chart keeps its design: bars in today's chart colour, the cumulative line, slanted ticks, a bar click as the row's. The status-red series colour is recorded for a chart pass.** — D4-C ("a chart changes only when the owner asks"). — Cost if wrong: a status colour used as a series colour until the owner asks (defect 12).
14. **Ruling: Lost production rows drill (ask, taken): a reason row opens its stops in the Event Hub (`/events?kinds=downtime&reasons=<id>` with the band's units and window, new `reasonStopsHref`); "Not coded" opens Event Hub "To code" (`stopsToCodeHref`, page 13); a row whose lines explain no event (`eventLines` 0) has no link and reads "Manual loss lines with no event: nothing to open" (`noLinkReason` of the loss tree). The schedule class, products, shifts and crews are not carried: this card does not apply them.** — Owner rule (every figure drills down), D11-1 (existing routes and filters, a figure without a target says why), downtime-sme invariants 3 and 16, pla-sme D1/D3. — Cost if wrong: the list shows stop time, not tonnes, and lists stops overlapping the window; the help says so.
15. **Ruling: Lost value names its valuation view in the Amount heading, as Top opportunities: "Amount (USD)" with "Economic impact (policy default)" under it (`viewLabel={shownMetricLabel('value', data)}`).** — Pla-sme invariant 8 and M4; D11-5 (the view in use stays in the heading). — Cost if wrong: a second heading line.
16. **Ruling: when the 20-row limit leaves reasons out, the card says "2 smaller groups not listed; totals cover every group." under the table, the words of Top opportunities through one shared helper (`truncationText`).** — Pla-sme invariant 12 and C2 (a warning stays on screen); the footer "Total (22 groups)" already implies it. — Cost if wrong: one line, only when cut.
17. **Ruling: the declared empty text reads "This plant accounts declared losses, so stops carry no lost production. Downtime reasons shows stopped time and stop count."; the help's "Declared accounting" part names the stops cross-check.** — There is no "Rank by" on screen any more; downtime-sme S9 (cross-check named). — Cost if wrong: one sentence, in `word-changes.md`.
18. **Ruling: when nothing in the window is calculated (`coverage.ratio` 0) each card says "No calculated period in this window."; otherwise its own empty text stays; the declared text wins on Lost production. One helper (`noPeriodText`) serves these cards and page 13's trend.** — Defect 10; design system §13.2 rule 12; page 13 ruling 25. — Cost if wrong: a word change.
19. **Ruling: the stops list's ⓘ becomes its help button: the ⓘ text word for word, then the filters it carries (units, window, schedule class; not products, shifts, crews or "Include micro-stops"), that it lists stops overlapping the window, ongoing and ended, every coding state; "Close list" and the figure stay.** — D10; downtime-sme D2. — Cost if wrong: none.
20. **Ruling: the stops list gives event writers the Event Hub's inline "Code" on uncoded stops (ask, taken): `DrillEvents` passes the page's `onCode` (the `CodeEventDialog` `DowntimeScreen` already mounts) when `canWriteEvents`, as the Event Hub list does.** — Downtime-sme U3 and D4 ("Not coded" opens the uncoded stops with Code); defect 6; no new dialog or request. — Cost if wrong: one prop; the Pareto figure changes only when the period is recalculated, which the help says.
21. **Ruling: asset rows drill (ask, taken): the asset name opens its stops in the Event Hub (`/events?kinds=downtime&assets=<id>` with units, window and `classes=` when a schedule class is chosen; new `assetStopsHref`, the dashboard's pattern); "No asset" has no link and reads "Stops with no asset: no list of their own".** — Owner rule and downtime-sme invariant 16; page-checks "asset rows have no drill → ask". — Cost if wrong: the list does not carry products, shifts, crews or micro-stops, and asset time is allocated; the help says so.
22. **Ruling: no "Start investigation" and no statement link are added to Lost production rows (downtime-sme D6, ask, not taken); Start investigation stays on Downtime reasons and Assets rows, and the help says where.** — Nothing added; `LossTable` is shared and page 3 kept it without a row action; the same reasons are one view away. — Cost if wrong: a reader ranking by tonnes switches view to start an investigation.
23. **Ruling: no total row is added to the reason table; the help says that by Duration the rows add up to the scope's stop time without micro-stops, so the ranking is not Total downtime when micro-stops exist, and that the Cumulative column reaches 100 %.** — Page 4 ruling 5 (no total that is not on screen today); downtime-sme red flag "Pareto total ≠ Total downtime, unexplained" answered in words (G9). — Cost if wrong: the ranking's sum cannot be read off the page.
24. **Ruling: the micro-stop threshold value is not printed; the reason help names its source (the unit's OEE policy, per unit and asset class; process trips never micro-stops).** — Page 13 ruling 27; downtime-sme G4. — Cost if wrong: a reader asks for the number; Configuration holds it.
25. **Ruling: the foot strip (page 13 ruling 2) steps through the views, then the next tab: computed plants "Next: Downtime reasons →", "Next: Assets / bad actors →", "Next: Trends & comparisons →"; declared plants Downtime reasons → Assets / bad actors → Lost production → Trends & comparisons. Every role sees the same.** — Page 3 and 4 pattern (`PlaFootStrip views`); pla-sme O4. — Cost if wrong: none.
26. **Ruling: the stops list's rows are the shared Event Hub table and change nothing here (Start date form, the "—" Reason cell with the Uncoded chip, the keyset pager's range); they follow Stop records (page 14), which uses the same table.** — Shared component; one change everywhere, in its own phase. — Cost if wrong: until page 14 the list's dates read "2026-11-09 22:15".
27. **Ruling: no filter-reset button is added to empty states; the band sits right above.** — Nothing added; page 13 ruling 28. — Cost if wrong: one button later.
28. **Ruling: role gates stay: Lost value and the export for money roles; Start investigation for RCA writers, never on "Not coded" or "No asset"; Code for event writers (ruling 20); the drill links for every role that opens the page.** — Downtime-sme invariant 21; pla-sme invariant 18. — Cost if wrong: none.
