# Page 4 — PLA trends (`/pla-analytics/trends`): what goes, what stays

Proposal, 2026-11-12, under standing approval D12 (the recommended option taken at every decision, each recorded as a ruling below). Nothing built. Sample: `sample.html` with `?view=oee | residual | units | products`, `&plant=declared` (HDPE-TRAIN's layout), `&help=1` (the shown card's help dialog), `&theme=night`. Every figure in the sample is illustrative: HDPE-TRAIN is declared, so its OEE views go (ruling 2), and its Unaccounted trend was not captured. Before screenshot: `docs/theme/redesign/evidence/baseline/light-1440/pla-analytics__trends.png` (HDPE-TRAIN, admin, 1440, day, before page 1). Live captures at 1440 / 1000 / 390 come with the build. SME & functional check: `sme-check.md`. Build list: `build-tasks.md`.

Shared: the header, tab row, band and foot strip come from page 1 and are reused unchanged. Page 4 also takes these pieces from the page 3 build (`build-plan-02-03.md`, in the working tree at the time of writing) and adds no copy of them:
- T6: `components/view-row.tsx` (`ViewRow`), and `PlaFootStrip`'s `views` with `nextViewMode` / `viewHref` in `model/view-modes.ts`, so the foot strip steps through views.
- T8: `AnalyticsCard`'s `help` and `titleHidden`, the one warning note in `SnapshotStatus` (`model/snapshot-basis.ts`), and the automatic "Data basis" section.
- T11: "No approved plan · Plans ↗".
- T12: the pager rule. Four shared pieces change for this page, each as an opt-in that leaves other hosts as they are:
- `OeeGroupTable` gets an optional row link. Page 5 rules the same prop (05-oee ruling 6). The Reports production report does not pass it.
- `SeriesValuesTable` gets an optional first-column heading. Other charts keep "Bucket".
- `bucketLabel` gets an optional short date style. The Dashboard and Downtime trends keep theirs until their own phases.
- Page 1's "Show what is behind a bar:" row (`BarDrills` in `waterfall-tab.tsx`) moves to a shared `ChartDrills`. The waterfall looks and behaves as before.

## What is there today (code)

Code: `tabs/trends-tab.tsx` (`TrendsTab`, `OeeTrend`, `UnitComparison`, `ProductComparison`, `Comparison`), `components/residual-trend-card.tsx`, `components/view-picker.tsx` (`TrendFields`), `components/mode-field.tsx`, `components/oee-group-table.tsx`, `components/analytics-card.tsx`, `components/report-card.tsx`, `components/snapshot-status.tsx`, `charts/series-chart.tsx`, `charts/series-values-table.tsx`, `model/view-modes.ts` (`SERIES_MODES`, `TREND_POLICY_LABELS`), `model/display.ts` (`TREND_LABELS`, `OEE_METRIC_LABELS`, `kpiText`, `inSentence`), `model/series.ts`, `model/buckets.ts`, `model/oee-column-order.ts`, `model/oee-row-note.ts`, `model/report-text.ts`, `model/links.ts`, `model/money-access.ts`, `model/declared-access.ts`, `pla-analytics-page.tsx`, `components/scope-actions.tsx`, `components/pla-foot-strip.tsx`. Data: `useOeeReport` (`GET /v2/reports/oee`, `groupBy` = trend grain, `unit` or `product`), `useReconciliationTrend` (`GET /v2/reports/reconciliation-trend`), `useProducts`.

| Region | Controls and content |
|---|---|
| Header, tabs | Shared (page 1): eyebrow "Production loss analysis", title "Trends". Tabs: Overview · Accounting statement · Loss breakdown · Trends · OEE · Reconciliation & data quality · Loss valuation (money roles) · Capacity gap. OEE and Capacity gap are hidden on a declared plant |
| Band | Units search field. Then "Show" (OEE over time · Unaccounted over time · OEE by unit · OEE by product; `?series=`; the first one is the default). "Trend by" (Shift · Day · Week · Month; `?trend=`; default Day; only on the two "over time" modes). "OEE" (OEE · Reconciled PLA OEE; `?policy=`; not on Unaccounted). Then window preset, From / To, Revision. Show, Trend by and OEE have visible labels above them. At the far end: "Reports & exports ↗", money roles only |
| OEE over time | Card "OEE by day" (the server label through `reportText`; "Reconciled PLA OEE by day" for the reconciled policy). ⓘ "Buckets are the plant's production dates and shifts; each value is the sum of numerators over the sum of denominators." "Provisional" badge. "Incomplete data: only calculated periods are counted (98 % of periods calculated)." "Details" (runs · policy versions · coverage · as of). Line chart of OEE, Availability, Performance and Quality (chart-1, chart-8, chart-2, chart-warning), Y axis 0–100 %, X axis bucket labels "2026-10-17"; a null value breaks its line. "View values" table: Bucket · OEE · Availability · Performance · Quality, with "Not available" for a missing value |
| Unaccounted over time | Card "Unaccounted / over-accounted by day (plan ledger)", a long ⓘ, Provisional badge, the same note and Details. One grouped bar chart per unit of measure (Unaccounted red, Over-accounted amber, Overproduction green). Under it a table: Bucket · Unaccounted · Over-accounted · Overproduction · Unaccounted / gap · Unaccounted / plan · Periods. Every amount carries its unit ("60.00 t"). Unaccounted / gap turns red above the tolerance policy's improvement target, with a hover title "Unaccounted loss / gap (target < 5 %)". 20 rows a page, shared pager |
| OEE by unit / by product | Card "OEE by unit" / "OEE by product", with the note and Details. No card badge (`provisionalRows`): rows the server marks provisional say "Provisional". Table: Unit (or Product) · OEE · Availability · Performance · Quality, showing "92.4 %" or "Not available: <reason>". Row notes: "No approved plan · Open Plans" (`NoPlanLink`), or one shared "Not available: …" with "—" cells. Products: "No product", "Unknown product". No ⓘ. Rows do not link |
| States | Each card: skeleton while loading, a refreshing bar over kept figures, empty "No data for these dates · Try other dates or units", error with Retry |
| Declared plant | HDPE-TRAIN hides the OEE tab, yet Trends offers the three OEE modes. The baseline shows "OEE by day" with one point near 100 % on 17 Oct and no line elsewhere, on a plant whose window shortfall is 140 t |

Drills today: none on this page (`references/figure-sources.md` §3: "None in the code today").

By role: every role reaches the page and all four modes. Nothing on it is money. omid (operator) has no "Reports & exports ↗". reza, sara, leila, farid, darya and kamran see the admin layout.

### Items hidden today

- The "Details" disclosure on every card.
- "View values" under the OEE chart.
- The improvement target, which lives only in a hover title.
- "Trend by" on the two by-group modes, and "OEE" on Unaccounted (by design).
- Rows past 20, behind the pager.

### Repetitive text

- The card title repeats the band ("OEE by day" under OEE + Day; "OEE by unit" under Show = OEE by unit).
- Coverage appears twice per card: in the note and again in Details.
- "t" follows every amount in the Unaccounted table.
- The pager shows "1–20 of 31" beside "Page 1 of 2" (T12).

### Defects found while reading

1. The cards do not receive `approvedOnly`, so under "Approved only" the note still says "calculated" (same defect as page 3).
2. The above-target state is colour only (design system G05). The hover title is the same on flagged and unflagged cells.
3. A declared plant still shows OEE on Trends although the OEE tab is hidden (pla-sme invariant 14; `docs/PLA_DECLARED_MODE_PLAN.md` §4.6, §4.8).
4. The "Unaccounted / gap" numerator is not the "Unaccounted" column: it also holds tolerance adjustments and classified lines, capped per slice. "Gap" means the sum of the slices' positive gaps (`reconciliation-trend-bucket.ts`), but the heading reads like a division of two neighbouring columns (pla-sme M6).
5. Nothing on the page states Availability's denominator or how micro-stops count (downtime-sme invariants 9 and 11).
6. Days where no period has a calculation are left out of the chart and the table altogether (`trendUnits`). The ⓘ says such buckets "show —", which is true only for days whose periods lack a target or actual.
7. The chart axis is categorical, so days with no period are dropped and the window looks compressed (design system §13 rule 11). Kept: charts keep their design (ruling 16).

## What goes

| # | Thing | Where its content goes |
|---|---|---|
| 1 | "Show" select | A row of four views under the tab row (ruling 1). Same `?series=` values, same order, same default |
| 2 | Visible labels "Trend by" and "OEE" | Screen-reader names. The options read "By shift" … "By month" and "OEE" / "Reconciled PLA OEE" (ruling 3) |
| 3 | Card titles that repeat the band and the views row (OEE trend, OEE by unit, OEE by product) | Screen-reader headings (ruling 4) |
| 3 | "by day" in the Unaccounted title | Gone. The title keeps "Unaccounted / over-accounted (plan ledger)" (ruling 4) |
| 4 | ⓘ beside each title and the "Details" disclosure | One help button per card: runs, policy versions, coverage and as of, plus formulas, meanings, drills and the missing-data rules (ruling 5) |
| 5 | "Incomplete data: only calculated periods are counted (98 % …)" | The warning note "Totals are incomplete: 98 % of periods calculated (3 periods missing)", which says "approved" under Approved only (ruling 6). The Unaccounted card adds the slices left out (ruling 7) |
| 7 | "t" after every amount | The column headings: "Unaccounted (t)", "Over-accounted (t)", "Overproduction (t)" (ruling 10) |
| 7 | Column heading "Bucket" | The grain: "Day", "Shift", "Week" or "Month" (ruling 11) |
| — | Hover-only target title | The cell's accessible name and tooltip. The rule moves into the help |
| decl. | The three OEE views on a declared plant | Not offered, matching the hidden OEE tab (ruling 2) |
| — | "1–20 of 31" in the pager | Gone where "Page 1 of 2" exists (T12) |

## What moves or changes look

| # | Thing | From → to |
|---|---|---|
| 6 | Drills (none today) | "Show what is behind a line: Availability · Performance · Quality" under the OEE chart and "Show what is behind a bar: Unaccounted · Over-accounted" under the Unaccounted chart, using page 1's pattern and `waterfallBarLink` (ruling 8) |
| 10 | Unit rows of OEE by unit | Plain text → a link to that unit's loss events (`lossEventsLink`, ruling 9) |
| 8 | Unaccounted / gap above target | Red text → danger tone with the warning glyph and the words "above target" (ruling 12) |
| 9 | Bucket dates | "2026-10-17" → "17 Oct 2026", from the plant short-date formatter (calendar and digits); week and month labels follow (ruling 14) |
| — | Empty state | "No data for these dates · Try other dates or units" → "No calculated period in this window." (ruling 15) |
| 11 | Foot strip | The window once. "Next: Unaccounted over time →" → "OEE by unit" → "OEE by product" → "Next: OEE →". On a declared plant: "Next: Reconciliation & data quality →" (ruling 19) |
| — | "No approved plan · Open Plans" | → "No approved plan · Plans ↗" (T11, shared) |

## What stays

- Every view, its `?series=` value and its default.
- Trend by and its four grains, including "By shift" on day-grain plants (ruling 21).
- Both OEE policies, never mixed.
- Both charts unchanged: series, colours (D4-C), axes, broken lines over missing values, grouped bars. Only their placement and drill rows change.
- "View values".
- One chart and one table per unit of measure, never added together.
- All seven Unaccounted columns and their GLOSSARY names (ruling 13).
- Percent in every ratio cell (ruling 22).
- The OEE group tables with "Not available: <reason>" said once per row, the no-plan note, row Provisional marks (ruling 18), and "No product" / "Unknown product".
- The card Provisional badges.
- Every loading, refreshing and error state, and Retry.
- "Reports & exports ↗" for money roles (ruling 20).
- The role rules, sizes and density, routes and URLs, and every `data-testid` the e2e specs read (`trend-by`, `trend-policy`, `pla-oee-trend`, `pla-residual-trend`, `residual-bucket`, `oee-by-unit`, `oee-group`).

## Rulings (D12: recommended options taken)

1. **Ruling: "Show" becomes a row of four views — OEE over time · Unaccounted over time · OEE by unit · OEE by product — with the same `?series=` values, today's order and default; it uses T6's views row.** — These are four distinct questions (how OEE moved, how the unaccounted remainder moved, which unit, which product), which is the owner's rule for tabs. Page 3 did the same (D8). Keeping the order keeps the default and old links. — Cost if wrong: one extra row of controls; going back is a select again.
2. **Ruling: a declared plant does not get the three OEE views, matching the OEE tab (`declaredPagesFor`).** With one view left there is no views row and no OEE policy field. An OEE `?series=` value falls back to Unaccounted over time, the same fallback the Loss breakdown uses for a role-hidden view (`breakdownModesFor`, `?? modes[0]`). The view waits for the accounting mode, so no OEE request is sent on a declared plant; this is page 5's shared skeleton rule (05-oee ruling 14). The Unaccounted card's help says why OEE is missing. — pla-sme invariant 14; `docs/PLA_DECLARED_MODE_PLAN.md` §4.6 hides OEE and §4.8 says A / P / Q are reason-code labels; the baseline shows a near-100 % OEE on a plant 140 t short. — Cost if wrong: HDPE-TRAIN loses an OEE trend it has today; undoing it is one filter.
3. **Ruling: "Trend by" and "OEE" lose their visible labels; the options read "By shift", "By day", "By week", "By month" and "OEE", "Reconciled PLA OEE"; their screen-reader names are "Trend by" and "OEE policy".** — Owner band rule (unlabelled dropdowns named by short options), as page 3's "By reason". The policy names come from the owner's 24 Oct naming. — Cost if wrong: a reader new to "Reconciled PLA OEE" has no field label; the help explains it.
4. **Ruling: the OEE trend, OEE by unit and OEE by product titles become screen-reader headings. The Unaccounted card keeps a visible title shortened to "Unaccounted / over-accounted (plan ledger)".** — Each fact once (page 3 T8). The OEE titles only repeat the views row and the band. The Unaccounted title carries the ledger, which this page's band does not show (pla-sme invariant 1, M4). — Cost if wrong: three cards without a visible heading; the views row and band name them.
5. **Ruling: one help button per card (D10) replaces the ⓘ and "Details".** The dialog's sections, in order: what it shows, how the figures fit together, figures, where the figures lead, policy (or ledger) and buckets with the revision selection, "Declared accounting" (declared plants, Unaccounted card), when figures are missing, and data basis. The data basis (runs · policy versions · coverage · as of) is added last by the shared `AnalyticsCard` from the response (`snapshot-basis.ts`). The dialog never says "ISO 22400" or "Operational" (05-oee ruling 11). It prints no window totals: the formulas are written out, and `report.total` and the trend's `totals`, which are not on screen today, stay off. — D10; nothing added beyond it; "View values" already holds every point. — Cost if wrong: a reader cannot check a point against the window inside the dialog.
6. **Ruling: every card shows the shared T8 note, "Totals are incomplete: 98 % of periods calculated (3 periods missing)", with `approvedOnly` passed on all four cards; trends get no wording of their own.** — D11-3: one note and one wording app-wide; this also fixes defect 1. — Cost if wrong: "Totals" reads slightly off above a trend.
7. **Ruling: the Unaccounted note adds the slices left out, "; 4 slices left out (target or actual unknown)".** The count comes from the server's window totals that carry a unit of measure (`totals[].excludedSlices`), listed per unit when there are several ("4 in t, 1 in m³") and omitted when zero. The no-unit total row is not used, because those are the periods with no calculation, already counted as missing. — pla-sme invariant 11 and S1 (share counted and slices left out, said once); page 1's waterfall note does the same; no browser sum. — Cost if wrong: one clause in a note.
8. **Ruling: drills come from page 1's pattern and the existing `waterfallBarLink`.** Under the OEE chart, "Show what is behind a line:" links Availability and Performance to their loss events (`lossEventsLink`, `eventOee`) and Quality to the periods' dispositions (`dispositionsLink`). Under the Unaccounted chart, "Show what is behind a bar:" links Unaccounted and Over-accounted to Reconciliation & data quality (`reconciliationLink`). The OEE line, Overproduction and single points have no target, and the help says why. No drill per point exists: it would need bucket bounds, and shift times and plant weeks or months are not in the browser. For the reconciled policy the help says the linked events carry plan-ledger quantities (05-oee ruling 5). — Every KPI drills down (owner rule, pla-sme invariant 16, downtime-sme invariant 16, D11-1). — Cost if wrong: a reader expecting one day's events gets the whole window; the help says so.
9. **Ruling: OEE by unit rows link to that unit's loss events (`lossEventsLink(scope, { unitIds: [key], eventOee: 'all' })`) through `OeeGroupTable`'s optional row link (05-oee ruling 6). Product rows do not link, and the help says the loss pages have no product filter.** — The target matches the loss tree's unit rows (`lossGroupLink`). A product filter would be a new capability. — Cost if wrong: one optional prop.
10. **Ruling: the Unaccounted table carries the unit of measure in its amount headings ("Unaccounted (t)"), or "(unit unknown)" when the server sends none, not after each figure. The unit keeps its own case inside the uppercase heading ("t", never "T").** — Pages 2 and 3 rule (unit once per heading, pla-sme M2); each table holds one unit of measure. The sample render showed the shared uppercase header turning "t" into "T", a different unit. — Cost if wrong: none.
11. **Ruling: the first column reads the grain ("Day", "Shift", "Week", "Month") instead of "Bucket", in the Unaccounted table and in this page's "View values" table (opt-in heading on `SeriesValuesTable`).** — Plain words; the band's "By day" names it. — Cost if wrong: a word change.
12. **Ruling: an Unaccounted / gap value above the target keeps today's danger tone and adds the warning glyph and the words "above target". The target figure stays in the cell's accessible name and tooltip, and the rule moves into the help.** — G05 colour independence; owner rule "tone + glyph + word" (05-oee ruling 12 does the same for "Above 100 %"). — Cost if wrong: two words on flagged rows only.
13. **Ruling: "Unaccounted / gap" and "Unaccounted / plan" keep their GLOSSARY names (owner 18 Oct). The help states that the numerator is the loss nobody explained (open remainder, tolerance adjustments and classified lines, capped at each slice's gap) and that "gap" is the sum of positive gaps, so the ratio is not the Unaccounted column divided by anything on screen.** — pla-sme M6 and invariant 17. Renaming would overrule a recorded owner decision. — Cost if wrong: a reader who skips the help may still divide columns.
14. **Ruling: bucket labels on this page use the plant short date ("17 Oct 2026", "17 Oct 2026 A", "Week from 17 Oct 2026", "1 – 31 Oct 2026"; Persian months as today) through an opt-in style of `bucketLabel`, built on `formatShortDate` / `formatShortDateRange`.** — Owner text rule for dates; page 2's day headers; CLAUDE.md "apply a date format everywhere it is displayed" is honoured for each host in its own phase. — Cost if wrong: axis labels change for one page until Dashboard and Downtime follow.
15. **Ruling: an empty card says "No calculated period in this window." (as page 5).** — pla-sme S3 (empty names what is missing); a word change. — Cost if wrong: a word change in `word-changes.md`.
16. **Ruling: the charts keep their design, including the categorical date axis that drops days with no period; the help says such days are not drawn.** — Owner rule "charts keep their design, only placement changes"; D4-C. Recorded as an open point for a chart pass (design system §13 rule 11). — Cost if wrong: a window with gap days looks compressed until then.
17. **Ruling: OEE by unit stays, although the OEE page shows a per-unit table too.** — Nothing removed; here it compares units on the chosen policy beside the other trends. — Cost if wrong: one duplicate view.
18. **Ruling: the row Provisional marks on OEE by unit and by product stay.** — Each row states its own server flag, not one fact repeated (pla-sme S2); the card has no badge. — Cost if wrong: the word repeats when every row is provisional.
19. **Ruling: the foot strip steps through the views, then "Next: OEE →". A declared plant shows "Next: Reconciliation & data quality →", taken from the tab list. Operators see the same.** — Page 3's pattern (T6); pla-sme O4. — Cost if wrong: none.
20. **Ruling: the band end keeps only "Reports & exports ↗" (money roles). The drill rows stay inside the cards, under their charts, as on page 1.** — They belong to a chart's series; the band end holds page exits (D11-7). — Cost if wrong: none.
21. **Ruling: "By shift" stays on day-grain plants, where its buckets read as dates.** — Nothing removed; a mixed-grain window needs it. — Cost if wrong: on HDPE-TRAIN "By shift" equals "By day".
22. **Ruling: the percent sign stays in every ratio cell.** — Percent is the value's format, as page 3's Share and page 5 (05-oee ruling 15) keep it. — Cost if wrong: one heading change.
