# Page 17 — Reliability (MTBF/MTTR) (`/downtime/reliability`): what goes, what stays

Proposal, 2026-11-12, under standing approval D12 (the recommended option taken at every decision, each recorded as a ruling below). Nothing built. Sample: `sample.html` with `?nofail=1` (a unit with no failure in the window), `&state=empty` (no calculated period), `&carried=1` (products and shifts carried from another page), `&role=operator`, `&help=1` (the card's help dialog), `&theme=night`. It was checked in a headless Chromium at 1440, 1000 and 390, day and night, in every state: the page never scrolls sideways; at 1000 and 390 the table scrolls inside its own box. The shots are in the session scratchpad, not in `evidence/`. SME & functional check: `sme-check.md`. Build list: `build-tasks.md`.

Figures: HDPE-TRAIN as the Phase 0 baseline capture shows them (`docs/theme/redesign/evidence/baseline/light-1440/downtime__reliability.png`, admin, 1440, day, Last 30 days = production days 11 Oct – 10 Nov 2026, drafts included): HDPE Extruder 1 MTBF 22 h 30 min, Failures 1, Mean active repair time (MTTR) 30 min, Mean time to restore production 1 h; "Data covers 5 % of the window"; "40 periods in this window: No approved plan covers this period". The exposure (22 h 30 min) is the one MTBF and one failure imply; the server sends it as `exposureSeconds`. Illustrative and marked in the sample: the coverage clause "98 % of periods calculated (1 period missing)" and the runs, policy and as-of of the help (page 13's live figures of a neighbouring window), and the zero-failure row. No figure was read from the app or the API for this proposal. Before screenshot: the baseline above. Live captures at 1440 / 1000 / 390 come with the build.

## Shared: what this page takes from pages 13–15 (not redefined here)

From page 13: the header (eyebrow "Downtime analysis", the tab label as title), the band card "Downtime scope" with its fields, order and scope rules, the foot strip (`PlaFootStrip` with `scope: { from, to }` and `testId`; none after the last tab), the status badge look (`FigureStatus` with tone, glyph and word, nothing under "Approved only"), the warning note look and wording ("Totals are incomplete: …", `INCOMPLETE_EXTRA`), the card help button in the downtime `ReportCard` (`help`, `status`, `sharedStatus`), `SummaryNote` (the one note with the coverage clauses and the no-plan link), and the micro-stop wording (threshold source, no value).
From page 14: the carried-filters note (`model/carried-filters.ts`, `components/carried-filters-note.tsx`).
From page 15: `titleHidden` on the downtime `ReportCard` and `noPeriodText` (`model/empty-text.ts`).

This page adds, said once: a `reliability` view in page 14's `notAppliedKinds` / `notAppliedText`, and a `calendarClause` prop on page 13's `SummaryNote` (the Overview passes its own words, so it reads as before). Nothing else shared changes. Reliability is the last Downtime page: the section's Docker rebuild (D7) follows it.

## What is there today (code)

Code:
- `pages/reliability-page.tsx` (`DowntimeReliabilityPage`, 6 lines), `components/reliability-card.tsx` (`ReliabilityCard`, `InfoHeader`, `MtbfCell`, `columnsFor`, 77 lines);
- `components/report-card.tsx` (`ReportCard`, `ReportMeta`, `CardBody`), `figure-status.tsx`, `data-coverage-note.tsx` (`DataCoverageNote`, `UNKNOWN_TIME_INFO`), `model/kpi-display.ts` (`REPAIR_COLUMNS`, `REASONS`, `reasonText`, `formatCount`, `INCOMPLETE_TEXT`);
- `downtime-page.tsx` (shell; this page is not a bundle page, so the header shows no status and no export), `model/page-settings.ts` (filter scope `reliability`), `components/downtime-filters-bar.tsx`;
- `month-close/components/no-plan-notice.tsx` (`NoPlanLink`), `pla-analytics/dashboard/kpi-info.tsx`, `ux-kit/data-table`, `ux-kit/duration-text`, `ux-kit/data-state.tsx`;
- `api/v2/queries/reports.ts` (`useReliabilityReport`), `api/v2/types/reports.ts` (`ReliabilityReportView`, `ReliabilityRowView`).

Server: `v2/reports/reliability-report.ts` (`reliabilityReport`, `FAILURE_DEFINITION`, `MTTR_NOTE`, `assetTerms`), `domain/kpi/reliability.ts` (`eligibleFailures`, `countedFailures`, MTBF, restore mean, MTTR), `domain/kpi/aggregate.ts` (`combine`, `ZERO_REASON`), the view `failure_events_v` (migration `1793921000000-FailureDetail`), `v2/reports/data-coverage.ts`.

Data: one `GET /v2/reports/reliability` with units, window and `approvedOnly` (products, shifts, crews, class and micro-stops are not sent: `analysis-page-flows.test.tsx` "loads reliability alone"). The response holds `units[]` (one row per unit with a calculated period), `assets[]` (assets with a failure), `failureDefinition`, `dataCoverage`, `calculationRunIds`, and in its envelope `isProvisional`, `coverage`, `dataQuality.notes` (the MTTR note while a row lacks repair evidence).

| Region | Controls and content |
|---|---|
| Header | h1 "Downtime analysis · Reliability (MTBF/MTTR)"; no status badge and no export (not a bundle page) |
| Tabs | Overview · Stops & timeline · Causes & Pareto · Trends & comparisons · Reliability (MTBF/MTTR) (shared) |
| Filter row | `role=group` "Downtime filters", labels above: "Units: All" checklist (Clear inside, applied on close); "Window" (Last 24 h · Last 7 days · Last 30 days · Last 90 days); "From" / "To" in the plant date format with calendar buttons; "Revision" (Approved only · Include drafts). URL `units`, `window` / `from` / `to`, `approved` |
| Reliability card | h2 "Reliability" with an ⓘ holding the server's failure definition ("A failure is a failure work order, or an unplanned stop with a failure code that lasts at least the micro-stop threshold"); badge "Provisional" (secondary) with an ⓘ "Coverage 98 % · 42 calculation runs · OEE policy v2". Then the alert "Incomplete data · Only calculated periods are counted here. Units/days without a plan or calendar are shown separately on calendar basis in the downtime summary."; "Data covers 5 % of the window" with an ⓘ ("Time without state data is not counted as scheduled or available time, nor in MTBF."); "40 periods in this window: No approved plan covers this period · Plans ↗". Table (caption "Reliability by unit", no pager): Unit · MTBF ⓘ ("Mean time between failures: operating time ÷ number of failures (SMRP 3.5.1)") · Failures (right-aligned) · Mean active repair time (MTTR) ⓘ ("Active repair from work orders") · Mean time to restore production ⓘ ("Full outage, failure to production resumed"). A unit without a failure reads "No failures in the window · exposure <duration>" in the MTBF cell; a missing mean reads its server reason ("No repair evidence", "No restored failures in the window") |
| Foot strip | None |
| States | Card loading skeleton; error with Retry; empty: the report look's "No data for these dates"; no plant: "Choose a plant to analyse its downtime." |
| Declared plant (HDPE-TRAIN) | Reads as any plant: stops give every reliability figure; no tonnes on this page |

Baseline (HDPE-TRAIN, 11 Oct – 10 Nov): Provisional; one row, HDPE Extruder 1: MTBF 22 h 30 min · Failures 1 · Mean active repair time (MTTR) 30 min · Mean time to restore production 1 h. EXT-Line2 has no calculated period in the window, so it has no row (its stops are on calendar basis on the Overview). Data covers 5 % of the window; 40 periods without an approved plan.

By role:
- Every role with a grant opens the page (`canViewOperations`); the server limits units to the caller's scope.
- omid (operator): the same page without "Plans ↗" (analysis roles only).
- sara, reza, leila, farid, shirin, admin and the read-only personas: the same page with "Plans ↗". No write, no money, no export here, so no other difference (page-checks: check as farid, leila, reza for the repair columns).

### Items hidden today

- The failure definition (title ⓘ) and what MTBF and the two repair means measure (three column ⓘ).
- The runs, policy and coverage (badge ⓘ); what "Data covers …" means (coverage ⓘ).
- The exposure of every unit that had a failure: MTBF's basis is printed only for units without one.
- The server's note "MTTR needs active-repair evidence from work orders; until then see the mean time to restore production" (`dataQuality.notes`): shown nowhere.
- The per-asset rows the server sends (`assets[]`): fetched, never shown.
- "Plans ↗" for operators (role gate, kept).

### Repetitive text

- "Downtime analysis" in the h1 beside the selected tab (the section and the page in one string).
- The card title "Reliability" right under the page title "… Reliability (MTBF/MTTR)".
- The "Incomplete data" alert and the coverage lines under it: two blocks about the same incomplete basis.
- Labels the options already say: "Window" over "Last 30 days", "Revision" over "Include drafts", "Units:" before "All".

### Defects found while reading

1. The failure definition on screen is the older rule (DECISIONS 2026-10-09 "2.7"): "a failure work order, or an unplanned stop with a failure code …". The count follows `failure_events_v`: an unplanned stop with severity critical or degraded, or with a failure mode and no severity yet; an incipient finding is not a failure; repeat stops of one incident count once (G12 on screen; the server's `FAILURE_DEFINITION`, also used by the reliability trend report).
2. MTBF's basis, the exposure, is on screen only for a unit with no failure; a row with failures shows MTBF without the run time it is measured over (downtime-sme invariant 7, U4).
3. A unit with no calculated period in the window has no row; the alert sends the reader to "the downtime summary" in lower case, a card on another page. Page 13's ruling 16 also says the calendar MTBF has no link because "Reliability shows MTBF by unit", which does not hold for those units.
4. With no calculated period the card says "No data for these dates" (the generic report empty), not why (design system §13.2 rule 12).
5. A unit with no restored failure reads "No repair evidence" in the MTTR column (the server's `ZERO_REASON` for MTTR) beside "No restored failures in the window": an evidence gap where there was nothing to repair.
6. The server's MTTR note arrives with every response that lacks evidence and is shown nowhere.
7. Values are aligned two ways: Failures right, the durations left (design system tables: values right-aligned, tabular).
8. Products, shifts, crews, a schedule class or micro-stops carried from another page are left out of the request, correctly, with nothing on screen saying so.

## What goes

| # | Thing | Where its content goes |
|---|---|---|
| 1 | "Downtime analysis · " in the h1 | The eyebrow (ruling 1) |
| 2 | Visible labels Window, From, To, Revision; "Units: All" checklist and its in-list Clear | Page 13's band: screen-reader names, the "All units" search field (ruling 2) |
| 4 | The visible card title "Reliability" | A screen-reader heading "Reliability by unit" (ruling 4) |
| 5 | The badge's ⓘ | The help's "Data basis" (rulings 5, 6) |
| 6 | The title ⓘ, the three column ⓘ, the coverage ⓘ | The card's one help button, word for word (ruling 6) |
| 7 | "Incomplete data" alert and the two coverage lines as separate blocks | One warning note (ruling 7) |
| 8 | "· exposure <duration>" inside the MTBF cell | The Exposure column on the same row (ruling 8) |

## What moves or changes look

| # | Thing | From → to |
|---|---|---|
| 2 | Filters | Loose labelled row → page 13's band card, units first, nothing at the far end (ruling 2) |
| 3 | Carried filters | Silent → one note naming what is not applied here (ruling 3) |
| 5 | Provisional / Approved | Plain badge → status badge with tone, glyph and word; none under Approved only (ruling 5) |
| 7 | Coverage facts | Alert + lines → "Totals are incomplete: 98 % of periods calculated (1 period missing); units and days without a plan or calendar are on calendar basis in the Downtime summary; 40 periods in this window: No approved plan covers this period · Plans ↗; data covers 5 % of the window." (ruling 7) |
| 8 | Exposure | Only in zero-failure MTBF cells → its own column on every row; the MTBF cell then holds the value or the reason alone (ruling 8) |
| 9 | Column titles | Title + ⓘ → title alone, full names kept (ruling 9) |
| 10 | Values | Left-aligned durations → every value right-aligned, tabular; Unit on one line; the table scrolls in its own labelled box (ruling 10) |
| 11 | Empty | "No data for these dates" → "No calculated period in this window." when nothing is calculated (ruling 15) |
| 12 | Foot strip | None → "11 Oct – 10 Nov 2026", no "Next" (ruling 21) |

## What stays

- The one card under the band, its size and density; one row per unit with a calculated period; Unit, MTBF, Failures, Mean active repair time (MTTR) and Mean time to restore production, the two means side by side, never one for the other.
- Every server value and reason through `DurationText`, `formatCount` and `reasonText` ("No failures in the window", "No restored failures in the window", "No repair evidence", "No state data covers this window", "No calculated periods"); "—" for a null value.
- No total row: MTBF is never averaged over units.
- Every definition word for word (server failure definition, the MTBF text with "(SMRP 3.5.1)", both `REPAIR_COLUMNS` notes, `UNKNOWN_TIME_INFO`), now in the help.
- The coverage facts, the shared wording "No approved plan covers this period" and "Plans ↗" for analysis roles.
- The band's fields, options, defaults (Last 30 days, Include drafts) and scope rule (no products, shifts, crews, schedule class or micro-stops here); every URL parameter.
- The one request, its cache key and its placeholder; no business number computed in the browser.
- Loading and error with Retry; role rules; declared-plant behaviour; routes; the tab row; test ids read by tests and e2e (`downtime-view-reliability`, `reliability`, `reliability-row` with `data-unit-id`, `mtbf`, `mttr-title`, `restore-title`, `data-coverage`, `data-coverage-no-plan`, `figure-status`).
- Sizes and density (D2-2).

## Rulings (D12: recommended options taken)

1. **Ruling: the header is the eyebrow "Downtime analysis" and the title "Reliability (MTBF/MTTR)"; the tab label keeps its abbreviations.** — Page 13 ruling 1 (owner pattern, eyebrow + title only). The skill forbids a bare "MTTR" on a tile or axis; the title is the shared tab and sidebar label, and every column prints the full name. — Cost if wrong: one label in `analysis-pages.ts`, shared with the tab row and the sidebar.
2. **Ruling: the band is page 13's band for this page's scope: the Units search field, the window, its dates and Revision, unlabelled; nothing at the far end (no export: not a bundle page; no exit link); no products, shifts, crews, schedule class or micro-stops, as today.** — Page 13 rulings 3–5; "the band must not offer a filter the figures ignore" (page-checks, shared band); page 14 ruling 3. — Cost if wrong: none.
3. **Ruling: when the URL carries products, shifts, crews, a schedule class or "Include micro-stops", one warning note sits above the card: "Not applied to these figures: the product and shift choices carried from another page. They cover every failure and all run time of the units and window.", naming only the kinds carried; page 14's note with a `reliability` view.** — Page 14 ruling 6; downtime-sme invariant 6 and page-checks ("a filter that one page ignores must not silently apply"). The filters stay in the URL for the next page. — Cost if wrong: one line when arriving from a filtered page.
4. **Ruling: the card's title becomes the screen-reader heading "Reliability by unit" (`titleHidden`, page 15); the help button reads "About this card: Reliability by unit".** — Each fact once: the page title already says Reliability; "by unit" is the table caption's wording and says what a row is. — Cost if wrong: the card carries no visible heading; the page title sits right above it.
5. **Ruling: the card states its own read once with page 13's status badge: "Provisional" (warning, pending glyph) while any period is a draft, "Approved" (success) when drafts are included and none is left, none under "Approved only"; no ⓘ beside it.** — D6, page 13 ruling 8, downtime-sme invariant 14. — Cost if wrong: none.
6. **Ruling: one help button on the card (D10) with the parts What it shows · How the figures fit together · Figures · Where the figures lead · Micro-stops · When figures are missing · Data basis. Word for word: the server's `failureDefinition`, the MTBF text "Mean time between failures: operating time ÷ number of failures (SMRP 3.5.1)", both `REPAIR_COLUMNS` notes, `UNKNOWN_TIME_INFO`, and the server's MTTR note from `dataQuality.notes`. "How the figures fit together" takes its example from the first row that shows an MTBF value ("HDPE Extruder 1 22 h 30 min ÷ 1 = 22 h 30 min"), as formatted on screen; no figure the screen does not show.** — D10; downtime-sme invariants 7 and 8 (basis and failure definition one tap away), M3; the MTTR note is server text for a reader, not shown today. — Cost if wrong: a long dialog; nothing else moves.
7. **Ruling: one warning note on the card through page 13's `SummaryNote`, with a new `calendarClause` prop: the coverage facts ("98 % of periods calculated (1 period missing)", `snapshotNoteText`), the calendar clause `INCOMPLETE_EXTRA` ("units and days without a plan or calendar are on calendar basis in the Downtime summary", only while periods are missing), "40 periods in this window: No approved plan covers this period · Plans ↗" and "data covers 5 % of the window"; each clause only when it applies, nothing when none does. The card passes `sharedStatus` so `ReportCard` shows no second note. The `DataCoverageNote` component leaves `data-coverage-note.tsx` (its last caller goes); `hasUnknownStateTime` and `UNKNOWN_TIME_INFO` stay there; no file is deleted.** — Owner text rule (one note instead of several panels), D11-3b (share and missing count), page 13 ruling 11 and its build note ("the component stays for Reliability until page 17"). — Cost if wrong: one sentence in a box; the clauses are the same facts.
8. **Ruling (Ask 1, taken): "Exposure" becomes its own column after Failures on every row (server `exposureSeconds`, `DurationText`, test id `exposure`); the MTBF cell then holds the value or the server reason alone, so a unit without a failure reads "No failures in the window" with its exposure in the next cell. Column order: Unit · MTBF · Failures · Exposure · Mean active repair time (MTTR) · Mean time to restore production.** — Downtime-sme invariant 7 and U4 ("failures, exposure and repair evidence, not only durations"); the exposure is on screen today for zero-failure rows only, so this regroups a shown fact rather than adding a figure; each fact once (no exposure inside the MTBF cell beside the column). MTBF stays the first figure (the page's question). — Cost if wrong: one column; the e2e line "No failures in the window · exposure" changes (build tasks).
9. **Ruling: the column titles lose their ⓘ and keep their words: "MTBF", "Failures", "Exposure", "Mean active repair time (MTTR)", "Mean time to restore production"; `InfoHeader` goes; `mttr-title` and `restore-title` stay on the titles.** — D10 (no ⓘ per column inside a card that has a help button). — Cost if wrong: none.
10. **Ruling: every value column is right-aligned with tabular digits (MTBF, Failures, Exposure, both means), a reason text included; the Unit cell does not wrap; the table gets `scrollable` so its sideways scroll at narrow widths is a labelled, keyboard-reachable region.** — Design system table rule (values right-aligned, tabular) and §13.1 one look per table; owner rule (no sideways page scroll). — Cost if wrong: alignment of four columns.
11. **Ruling (Ask 2, answered: no link): Failures, MTBF and the two means get no drill. The help's "Where the figures lead" says: "No list of failures yet: the event list cannot filter by failure severity or failure mode, so Failures, MTBF and the two means open nothing, and a unit's unplanned stops are not its failures." A failure list is backend item B2.** — Downtime-sme D5 ("never link unplanned stops as failures") and D11-1 (a figure without a target says why); on HDPE-TRAIN one failure sits among a month of unplanned stops, so that list would not show it. — Cost if wrong: a reader opens the event page of each stop to see its failure detail until B2 lands.
12. **Ruling (Ask 3, not taken): no "Start investigation" on unit rows; the help names Causes & Pareto (Downtime reasons, Assets / bad actors), where it is.** — Nothing added (owner); page 15 ruling 22; an investigation starts from a reason or an asset, not from a whole unit. — Cost if wrong: farid switches tab to start a case.
13. **Ruling (Ask 4, not taken): the per-asset rows the server already sends stay off this page; recorded as open point O1 for the owner.** — Nothing added (owner). The list holds only assets that had a failure (no complete asset list), and in this report an asset's MTBF is its unit's run time over the asset's own failures (`assetTerms`), which a new table would have to explain. Which assets stop the units most is on Causes & Pareto › Assets / bad actors and Reliability › Bad actors (page 21). — Cost if wrong: asset-level MTBF stays unseen until the owner asks; the data is already fetched, so showing it later needs no new request.
14. **Ruling: no total row; the help says MTBF of several units is never the mean of their rows.** — Page-checks §17 ("no scope total on purpose"); no business number in the browser. — Cost if wrong: none.
15. **Ruling: with no calculated period in the window (`coverage.ratio` 0) the card says "No calculated period in this window." (`noPeriodText`, page 15); otherwise today's empty stays.** — Defect 4; design system §13.2 rule 12; page 13 ruling 25, page 15 ruling 18. — Cost if wrong: a word change.
16. **Ruling (Ask 7): the help shows the server's failure definition word for word; correcting that sentence to the rule `failure_events_v` applies (critical or degraded severity, or a failure mode with no severity yet; incipient not a failure; repeat stops of one incident once) is backend item B1, flagged and not part of this frontend build.** — One source for the definition (the server's, used by this page, the reliability trend report and its export); the browser does not write a second, competing definition; doc-code gap G12. — Cost if wrong: until B1 lands the help omits that a critical stop without a failure mode counts and an incipient one does not.
17. **Ruling: "Mean active repair time (MTTR)" and "Mean time to restore production" stay side by side under those names; the help says MTTR here is repair time and the full outage is the next column. The server's cohort label "mean downtime to restore" stays off screen; the stale guide §7.3 wording (one repair column) goes to the records step.** — Downtime-sme invariant 8, G3; standards.md marks the IEC meaning of MTTR as [check], so the help states Forge's meaning without citing IEC. — Cost if wrong: none.
18. **Ruling (Ask 6): the micro-stop threshold value is not printed; the help names its source (the unit's OEE policy, per unit and asset class; process trips never micro-stops) and says "Include micro-stops" on other pages does not change these figures.** — Page 13 ruling 27; downtime-sme G4, M6. — Cost if wrong: a reader asks for the number; Configuration holds it.
19. **Ruling: the Unit column stays when one unit is chosen.** — It is the row's identity and no other column names the unit; page 14 ruling 10 changed a column that combined unit and asset. — Cost if wrong: none.
20. **Ruling: a unit with no restored failure keeps the server's "No repair evidence" in the MTTR column; the help adds "Also shown when no failure was restored at all." Sending `no_restored_failures` for MTTR in that case is backend item B3.** — The browser shows the server's reason, never its own (invariant 13, rule "no business number in the browser"); defect 5. — Cost if wrong: an evidence gap reads where there was nothing to repair, explained in the help.
21. **Ruling: the foot strip shows the window once ("11 Oct – 10 Nov 2026") and no "Next": Reliability is the last Downtime tab and the page order names no link into the RCA section.** — Page 13 ruling 2 ("none after Reliability"); `PlaFootStrip` already ends at the last tab. — Cost if wrong: one link later.
22. **Ruling: an open failure is counted in Failures and in neither mean until restored; the help says so, the screen does not mark it.** — Downtime-sme invariant 2 and C4; the server censors open repairs (`restoredIn`) and counts failures by start; nothing to add on screen. — Cost if wrong: none.
23. **Ruling (Ask 5): no filter-reset button in the empty state; the band sits right above.** — Nothing added; page 13 ruling 28. — Cost if wrong: one button later.
24. **Ruling: role gates stay: every operations role reads the page; "Plans ↗" in the note for analysis roles; nothing money-gated or written here. A declared plant reads as any plant (stops give every reliability figure; no tonnes).** — Downtime-sme invariant 21; S9 not applicable. — Cost if wrong: none.
25. **Ruling: page 13's calendar-basis MTBF keeps no link, and its reason should read "no list of failures yet" without "Reliability shows MTBF by unit": Reliability lists only units with a calculated period, so a calendar-basis unit has no row here. Recorded for page 13's build (`summaryHelp`), not edited from this folder.** — Defect 3; each fact right once across the section. — Cost if wrong: page 13's help points to a row that does not exist for those units.

Open point for the owner (recommendation given, not a question that blocks the build):
- **O1 — asset rows.** The reliability response already lists the assets that had a failure, with MTBF (their unit's run time over the asset's own failures), failures and both means. Recommended: leave them off until the owner asks; if wanted, an "Assets of <unit>" disclosure under each unit row, with a sentence that only assets with a failure are listed.
