# Page 6 — Reconciliation & data quality (`/pla-analytics/reconciliation`): what goes, what stays

Proposal, 2026-11-12, under standing approval D12. The recommended option is taken at every decision and recorded as a ruling below. Nothing is built yet.

Sample: `sample.html`. Use `?view=status | quality | list` to pick the state, `&help=status | overdue | quality | list` to open a card's help dialog, `&role=operator` for omid's layout and `&theme=night` for Night.

Figures in the sample:
- Live: the status counts and the overdue rows. They come from the HDPE-TRAIN baseline (admin, 11 Oct – 10 Nov 2026, captured 10 Nov before page 1).
- Illustrative: the actuals quality figures, the period-list rows, the SLA hours and the data-basis line.

Before screenshot: `docs/theme/redesign/evidence/baseline/light-1440/pla-analytics__reconciliation.png`. Live captures at 1440 / 1000 / 390 come with the build. SME & functional check: `sme-check.md`. Build list: `build-tasks.md`.

Shared pieces come from pages 1 and 3 and are reused unchanged: the header, tab row, band and foot strip (page 1), and the page 3 build already in the working tree:
- T6 `ViewRow`, with `PlaFootStrip` `views`.
- T8 `AnalyticsCard` / `ReportCard` `help` and `titleHidden`, the `SnapshotStatus` warning note and the automatic "Data basis".
- T11 `NoPlanLink` "Plans ↗".
- T12 the pager rule.

Page 5 is planning an `AnalyticsCard` option (its O2) that leaves out the in-card note. This page uses the same option, and whichever page builds first creates it.

Six shared pieces change, each said once here:
- `ViewRow` / `PlaFootStrip` get an optional list of parameters to drop when the view changes. Other pages pass none.
- `periodLabel` uses the plant short date. Its other host is page 3's lines-without-event card.
- `formatShortDate` gets an opt-in for leaving out the year.
- A new shared residual tone map goes in `status-tones.ts`.
- One glyph per tone.
- `ReconciliationTab` is also the Reports page's "Reconciliation" view.

## What is there today (code)

Code:
- Page and tabs: `tabs/reconciliation-view.tsx`, `tabs/reconciliation-tab.tsx` (`ReconciliationTab`, `CountRow`, `CountBadge`, `OverdueTable`), `tabs/quality-tab.tsx`, `tabs/period-list.tsx`.
- Models: `model/period-list.ts`, `model/period-label.ts`, `model/view-modes.ts` (`INSPECTION_MODES`), `model/analytics-scope.ts` (`statusQuery`, `qualityQuery`), `model/links.ts` (`reconciliationLink`, `dispositionsLink`), `model/display.ts` (`ageText`, `QUALITY_STATE_LABELS`).
- Components: `components/view-picker.tsx`, `components/mode-field.tsx`, `components/analytics-card.tsx`, `components/report-card.tsx`, `components/snapshot-status.tsx`, `components/scope-actions.tsx`, `components/pla-foot-strip.tsx`, `pla-analytics-page.tsx`.
- Reports host: `reports/report-view-body.tsx`.
- Data: `useReconciliationStatus` (`GET /v2/reports/reconciliation-status`), `useActualsQuality` (`GET /v2/reports/actuals-quality`), `usePeriodSummaryList` (`GET /v2/period-summaries`, keyset, "Show more").
- Server: `v2/pla-reports/reconciliation-status-report.ts`, `reconciliation-status.ts`, `actuals-quality.ts`, `pla-reports-v2.service.ts`.

| Region | Controls and content |
|---|---|
| Header, tabs | Shared (page 1): eyebrow "Production loss analysis", title "Reconciliation & data quality". Tabs: Overview · Accounting statement · Loss breakdown · Trends · OEE · Reconciliation & data quality · Loss valuation (money roles) · Capacity gap. HDPE-TRAIN is declared, so OEE and Capacity gap are left out |
| Band | Site (only with several sites) and the Units search field. Then **"Inspect"**, a select with a visible label: Reconciliation status · Actuals quality coverage (`?inspection=`, the first is the default). Then the window preset, From / To and Revision (Include drafts / Approved only). No Ledger. At the far end, "Reports & exports ↗" for money roles |
| Status card | Title "Reconciliation status and age (43 periods)" and the "Provisional" badge. One help button ("What it shows": "Overdue = not submitted 12 h or not approved 24 h after the production day ended (time waiting for data not counted)."; then "Data basis"). The warning note "Totals are incomplete: 98 % of periods calculated (1 period missing)." when coverage is below 1. Four rows of count badges with a label column, listed below the table |
| Overdue block | Heading "Overdue (38)". Table: Unit · Period ("2026-10-18 A · 06:00") · State ("Draft", plus " · revision n" from the second revision) · Unaccounted (residual state or "—") · Age ("22 d 22 h") · Plan dashboard ("Open" to `/plans/:planId/periods/:periodId`, or "no plan"). 20 rows a page, client pager. "Listing the 50 oldest; the count covers all of them." when `overdueCount` > 50. Empty: "Nothing overdue." |
| Period list (`?periods=<state>`) | Opened by a count. Card "Periods · Draft" ("Periods · Unaccounted: Balanced"; with `?periods=quality`, "Periods · quality losses from lot dispositions"), with an ⓘ and "Back to the counts". Table: Unit · Period · State · Unaccounted · Period accounting ("Open", "Open dispositions" or "No approved plan covers this period · Plans ↗"). Keyset list with "Showing 20" and "Show more". Empty: "No production periods in this state." Other pages land here through `dispositionsLink` (Quality bars and tiles) and `reconciliationLink` |
| Actuals quality card (`?inspection=quality`) | Title "Actuals quality coverage" and "Provisional". One sentence: "40 product slices with actuals in 43 periods · 3 periods without actuals · lowest coverage **62 %**". Badge rows "Quality state" (Complete · Partial · Missing · Conflict) and "Coverage" (100 % · 90–99 % · 50–89 % · Under 50 % · Not recorded). One line per unit of measure: "Measured 1,826.40 t · estimated 41.20 t". The warning note when incomplete. Help: data basis only. Empty: "No production periods in this scope." |
| Foot strip | "11 Oct – 10 Nov 2026" · "Next: Loss valuation →" (money roles); operators on a computed plant get "Next: Capacity gap →" |
| States | Suspense skeleton while the page code loads. Per card: loading skeleton, a refreshing bar over the kept figures, and one error with Retry per request. The period list has its own loading, error and Retry |

The four count rows of the status card:

| Row | Counts | Links |
|---|---|---|
| Workflow | Not calculated: 1 · Draft: 37 · In review: 0 · In review (inputs changed): 0 · Approved: 5 | A non-zero count opens its period list |
| Unaccounted | Balanced: 6 · Within tolerance: 0 · Unaccounted: 0 · Over-accounted: 0 · Overproduction: 0 · Conflict (loss on overproduction): 0 · Not computable: 37 | A non-zero count opens its period list |
| Age (not approved) | Not ended yet: 0 · Under 24 h: 0 · 24–72 h: 0 · 3–7 days: 4 · Over 7 days: 34 | No links |
| Held up (PLA only) | Waiting for data: 0 · Escalated after rejections: 0 | No links |

By role: every role opens the page (it is an operations page). No money figure is on it.
- omid (operator) sees the same cards. He has no "Reports & exports ↗", and the no-plan notes show no "Plans ↗" (`canViewAnalysis`). The period links still open the period page: the route needs `canReachPeriodQuality`, which a disposition writer holds.
- On HDPE-TRAIN omid's tab row ends with this page, so the quality view has no "Next".
- reza, sara, leila, farid, darya, kamran and admin see the admin layout.

### Items hidden today

- The card help (overdue rule and data basis).
- The period list behind each count, reached only by clicking a count.
- Overdue rows past 20 (pager) and past the 50 oldest (count only).
- The Held up row on Reports (PLA only).
- Response fields shown nowhere: the SLA policy version, escalations per level and each overdue row's own SLA (due time, escalation, waits). This page adds none of them except the SLA version, which goes into the Overdue help's data basis (D10).

### Repetitive text

- "Not calculated: 1" and "Totals are incomplete: 98 % of periods calculated (1 period missing)." name the same period.
- "no plan" on all 38 overdue rows of HDPE-TRAIN.
- "HDPE Extruder 1" on every row, on a plant with one unit.
- "Open" in every row of the link column.
- "Reconciliation status" in the Inspect select and in the card title; "Actuals quality coverage" in the select and in the card title.
- "Listing the 50 oldest; the count covers all of them." beside "Overdue (n)".
- The slice count in the quality sentence is the whole of both badge rows below it.

### Defects found while reading

1. `QualityTab` does not pass `approvedOnly` to `AnalyticsCard`. Under "Approved only" its note still says "calculated" (the same defect as pages 3 and 5).
2. The status card's note calls the counts incomplete, but they cover every period. A period without a calculation is the "Not calculated" count, and its balance is "Not computable".
3. The overdue column is headed "Plan dashboard" but opens the period page. It prints a terse "no plan", while the period list already uses the shared "No approved plan covers this period" (QA re-test N7 fixed only the list).
4. The Revision field changes none of the status counts, the overdue list or the period list. All three use each period's current revision (`periodListQuery` sends `view: 'current'`). The field changes only the envelope's coverage wording and the Provisional mark, and nothing says so.
5. Switching to Actuals quality and back keeps `?periods=`, so a period list closed by the switch reopens.
6. On Reports (`/reports?view=reconciliation`) the count links add `?periods=` to the Reports URL, which Reports ignores, so the click does nothing. This belongs to page 40 and is flagged in `build-tasks.md`.
7. The e2e specs `pla-analytics-an02.spec.ts` and `personas/manager-6-analytics.spec.ts` still click `tab-reconciliation` and a button "Actuals quality coverage". The routed pages have neither, so the specs were stale before this page.

## What goes

| # | Thing | Where its content goes |
|---|---|---|
| 1 | "Inspect" select and its label | A row of two views under the tab row (ruling 1). Same `?inspection=` values, order and default |
| 2 | Visible card titles "Reconciliation status and age" and "Actuals quality coverage" | Screen-reader headings on the PLA page (rulings 3, 15). Reports keeps its visible title |
| 2 | "(43 periods)" in the title | The first row's label, "Workflow (43 periods)" (ruling 3) |
| 3 | The warning note on the status counts | Gone there: "Not calculated: 1" says it, and the coverage share is in the help's data basis (ruling 4). The quality card keeps its note |
| 6 | "Listing the 50 oldest; the count covers all of them." | The Overdue card title: "Overdue (120, the 50 oldest)" (ruling 5) |
| 7 | Unit column while the scope holds one unit | Hidden in the overdue table and the period list; the band names the unit (ruling 11) |
| 8 | "Plan dashboard · Open" and "Period accounting · Open / Open dispositions" columns | The period cell is the link (ruling 9) |
| 10 | "no plan" on each row | The shared no-plan wording, said once above the table when no row has a plan (ruling 10) |
| 13 | The period list's ⓘ | Its help dialog (ruling 17) |

## What moves or changes look

| # | Thing | From → to |
|---|---|---|
| 4 | Count badges | Shadcn secondary / outline badges → one neutral chip look. Non-zero workflow and Unaccounted counts look like links (same target and accessible name as today). Zero, age and held-up counts are plain (ruling 7) |
| 5 | Help | Status card: overdue rule only → four card helps (status, overdue, quality, list) with the six D10 parts (ruling 17) |
| 6 | Overdue block | A heading inside the status card → its own card "Overdue (38)" with its own help (ruling 5) |
| 8 | Period dates | "2026-10-18 A · 06:00" → "18 Oct A · 06:00", with the year added when the window crosses a year. The cell links to the period page (rulings 9, 12) |
| 9 | State and Unaccounted cells | Plain text → status badges with tone, glyph and word, from shared tone maps (ruling 8) |
| 11 | Actuals quality figures | The sentence and two badge rows → the status card's row look: "Periods (43)", "Quality state (40 slices)", "Coverage", "Lowest coverage", "Output (t)" (ruling 15) |
| 11 | Actuals quality drill | None → "Periods ↗" at the card's top right, to every period's Actuals & quality (ruling 16) |
| 12 | Quality note | "calculated" under Approved only → "approved" (defect 1) |
| 13 | Quality period-list title | "Periods · quality losses from lot dispositions" → "Periods · Actuals & quality" (ruling 16) |
| 14 | Foot strip | The window once, then "Next: Actuals quality coverage →", then the next tab of the role's list (ruling 20) |
| — | Switching views | Closes an open period list (ruling 2) |

## What stays

**Status and overdue**
- Every count and its words, every non-zero workflow and Unaccounted drill to its period list, and the Held up row (PLA only).
- The overdue rows with Period, State (with "revision n" from the second revision), Unaccounted and Age, the 20-row pager, and "Nothing overdue.".
- "Waiting for data" and "Escalated after rejections".

**Period list**
- Its title per state, "Back to the counts", the keyset list with "Showing 20" and "Show more", and "No production periods in this state.".

**Actuals quality**
- Every figure: slices, periods, periods without actuals, the quality states, the coverage bands, lowest coverage, and measured and estimated output per unit of measure, never summed.

**Card states and markers**
- The Provisional mark on the status and quality cards.
- The quality card's warning note.
- Loading, refreshing and error states with Retry, and the empty texts.

**Page frame**
- The band and its Revision field, "Reports & exports ↗" for money roles, the foot strip.
- Role rules, routes and URLs (`?inspection=`, `?periods=`), sizes and density.
- Every `data-testid` the tests and specs read: `pla-reconciliation`, `reconciliation-status`, `workflow-count(-link)`, `residual-count(-link)`, `age-count`, `held-count`, `overdue-period`, `overdue-link`, `pla-quality`, `quality-coverage`, `quality-state`, `coverage-band`, `pla-period-list`, `period-list-row`, `period-list-link`, `period-list-back`, `no-plan`.

No chart is on this page.

## Rulings (D12: recommended options taken)

1. **Ruling: "Inspect" becomes a row of two views, "Reconciliation status · Actuals quality coverage". The `?inspection=` values, order, default and labels are kept, and the row is T6's `ViewRow`.**
   - Why: they are two distinct questions: are the periods closed, and can the actuals behind them be trusted. The page name names both. This is the owner's rule for tabs, and the same move as page 3 (D8) and page 4 (ruling 1).
   - Cost if wrong: one row of controls; going back is a select again.

2. **Ruling: the period list stays a drill of the status view, not a third view.**
   - The views row and the foot strip drop `?periods=` when they change the view. This is an opt-in `reset` on `ViewRow` and on `PlaFootStrip`'s `views`; other pages pass none.
   - "Back to the counts" stays in the list card.
   - Why: the list answers "which periods are these" for one count. It is also reached from other pages' Quality drills (`dispositionsLink`) and Unaccounted drills (`reconciliationLink`). Today a switch to quality and back reopens a list the user has left (defect 5).
   - Cost if wrong: one optional prop.

3. **Ruling: on the PLA page the status card's title is read by screen readers only, and the period count moves to the first row's label, "Workflow (43 periods)".**
   - Why: the title repeats the view (page 3 T8). The count is the whole of the Workflow and Unaccounted rows, and it is still stated once on screen.
   - Reports, which has no views row, keeps its visible title.
   - Cost if wrong: a card without a visible heading; the views row names it.

4. **Ruling: the status counts show no incomplete note; the quality card keeps it.**
   - The status card uses the `AnalyticsCard` option that leaves out the in-card note (page 5 O2).
   - Why: the counts cover every period. The period a note would call "missing" is the "Not calculated" count, and its balance is "Not computable". The note named the same period twice and called complete counts incomplete (defect 2). The share stays in the help's data basis.
   - This is the SME "ask" S1, resolved by D12.
   - Cost if wrong: under Approved only, the "x % of periods approved" share is only in the help. The Workflow row still shows every unapproved period.

5. **Ruling: Overdue becomes its own card, titled "Overdue (38)". With more than 50 it reads "Overdue (120, the 50 oldest)", which replaces "Listing the 50 oldest; the count covers all of them."**
   - Why: it is a separate block with its own rule (the reconciliation SLA), and D10 gives one help per calculation block. Page 3's "Loss lines with no event (120, the 50 largest)" keeps count and truncation in the title the same way.
   - Cost if wrong: one more card border.

6. **Ruling: one Provisional mark per card from its own response, on the status and quality cards; none on the Overdue card.**
   - Why: pla-sme invariant 3; page 5 ruling 4. The overdue rows show each period's workflow state themselves.
   - Cost if wrong: none.

7. **Ruling: the count chips keep their text ("Draft: 37") in one neutral chip look.**
   - Non-zero workflow and Unaccounted counts look like links: action colour, underline on hover, the same `?periods=` target and the same accessible name ("List the 37 periods: Draft").
   - Zero counts are muted. Age and held-up counts are plain. No count takes a status colour.
   - Why: design system §13 rules 4 and 6: values and counts stay neutral, and state lives in the labelled badge. A link must look like one.
   - Cost if wrong: counts of alarming states (Unaccounted, Over-accounted) read neutral. The rows behind them carry the danger badge.

8. **Ruling: the State and Unaccounted cells of the overdue table and the period list become `StatusBadge`s: tone, glyph and word.**
   - Workflow tones come from `GRID_WORKFLOW_TONES`, the period grid's map.
   - Residual tones come from a new shared `RESIDUAL_STATE_TONES` in `ux-kit/labels/status-tones.ts`, the same tones as `ResidualStateBadge`: Balanced and Within tolerance success; Unaccounted, Over-accounted and Conflict danger; Overproduction and Not computable neutral.
   - The glyph comes from one shared tone-to-glyph helper. "revision n" stays as text beside the badge, and "—" stays plain.
   - Why: the owner's visual rule (status badges from one shared source); plan.md §11 and C1-11; blocking residuals are red in the period grid today.
   - Cost if wrong: until page 9 adopts the map, the period grid shows red text where this page shows a badge.

9. **Ruling: the period cell becomes the link to the period page. The "Plan dashboard · Open" column (overdue) and the "Period accounting · Open / Open dispositions" column (list) go, and `overdue-link` / `period-list-link` move onto the cell link.**
   - Why: the owner's text rule "drop columns constant across rows"; page 3's lines card uses the same pattern. The old heading also named the wrong target (defect 3).
   - Cost if wrong: the word "Open" goes; the underlined period label is the link.

10. **Ruling: "no plan" becomes the shared "No approved plan covers this period · Plans ↗" (`NoPlanLink`). When no listed row has a plan, one line above the table, "No approved plan covers these periods · Plans ↗", replaces the per-row notes, and the period labels stay as plain text.**
    - Why: the owner's no-plan wording (2026-10-19, QA P-0), each fact once (38 rows on HDPE-TRAIN), and the warning stays visible (invariant 20).
    - Cost if wrong: one plural wording variant, recorded in `word-changes.md`.

11. **Ruling: the Unit column is hidden while the scope holds one unit (chosen, or the plant has one), in the overdue table and in the period list.**
    - Why: page 3 T11; the band names the unit.
    - Cost if wrong: none.

12. **Ruling: period labels read "18 Oct A · 06:00", from the plant short-date formatter (calendar and digits), with the year added when the window crosses a year.**
    - The change is in the shared `periodLabel`, so page 3's lines-without-event card and the Reports view follow.
    - Why: the owner's date rule ("7 Nov 11:45"), as in page 3's event dates.
    - Cost if wrong: one opt-in on `formatShortDate`, one test expectation (`qa-pla-fixes.test.tsx`).

13. **Ruling: the Revision field stays on both views.**
    - The status and overdue helps say that counts and lists use each period's current revision, and that the Revision choice sets only the Provisional mark there.
    - Why: the band is the page-wide scope that the foot strip and drills carry, and it governs Actuals quality. Hiding it on one view would hide a scope still in force (an `approved=1` carried in from another page). Page 3 hid it only on a view where no revision exists at all.
    - Cost if wrong: a reader may expect Approved only to drop drafts from the counts. The Draft count shows they are there, and the help says why (defect 4).

14. **Ruling: age counts, held-up counts, zero counts and overdue rows past the 50 oldest get no link. The help's "Where the figures lead" says why: the period list has no filter for age, waits or overdue.**
    - Why: pla-sme D3 and invariant 16. A filter would need backend work (`build-tasks.md`).
    - Cost if wrong: none.

15. **Ruling: on the PLA page the quality card's title is read by screen readers only. Its sentence and two badge rows move into the status card's row look.**
    - The rows: "Periods (43)" with "Without actuals: 3"; "Quality state (40 slices)" with its four counts; "Coverage" with its five bands; "Lowest coverage" with "62 %"; "Output (t)" with "Measured 1,826.40 · Estimated 41.20".
    - There is one Output row per unit of measure, and "(unit unknown)" when the server sends none.
    - No "with actuals" period count is shown: it would be a browser subtraction.
    - Why: one look for both views, the unit once per heading (pla-sme M2), each fact once (the slice count once).
    - Cost if wrong: a word change, recorded.

16. **Ruling: the quality card gets "Periods ↗" at its top right, before the help button, to `dispositionsLink(scope)`.**
    - That target lists every period of the scope, each opening its Actuals & quality section.
    - The `?periods=quality` list title becomes "Periods · Actuals & quality". The lot-disposition sentence stays in that list's help.
    - Why: every KPI drills down (owner rule; invariant 16), with an existing builder (D11-1). Its rows open exactly where each slice's quality state, coverage and quantities are listed, and the new title fits both ways in.
    - This is the SME "ask" D1, resolved by D12.
    - Cost if wrong: the OEE, statement and waterfall Quality drills land on a list titled by the section rather than "dispositions". Its help names the dispositions.

17. **Ruling: one help per card (D10). The status, overdue, quality and list cards each get "What it shows", "How the figures fit together", "Figures", "Where the figures lead", "When figures are missing" and "Data basis", as far as each card has them.**
    - The status help names the plan ledger for Unaccounted and the current revision.
    - The overdue help names the SLA hours and the SLA policy version.
    - The quality help separates "coverage" (the measured share of a slice's period time) from the note's share of periods calculated, and gives the server's rule for each quality state.
    - No help says "ISO 22400".
    - Why: D10; pla-sme M4, M5, M6.
    - Cost if wrong: none.

18. **Ruling: `ReconciliationTab` is shared with Reports.**
    - The look changes apply on both hosts: chips, badges, period link, dates, the Unit rule and the Overdue card.
    - What differs today by `onPla` stays PLA-only until Reports' own phase (page 40): title, period count, Held up row, quiet first revision and card help.
    - Reports' count links that lead nowhere (defect 6) are flagged for page 40.
    - Why: the owner's rule "shared component changed → change everywhere and say so". Reports is not on card help yet.
    - Cost if wrong: Reports shows the new look before its own review.

19. **Ruling: Age keeps "22 d 22 h" until Phase F.**
    - Why: the Traverse duration format ("22.9 d") comes app-wide through one formatter (plan.md C1-17).
    - Cost if wrong: none now.

20. **Ruling: the foot strip steps through the views. "Next: Actuals quality coverage →" comes first, then the next tab of the role's list:**
    - Loss valuation for money roles.
    - Capacity gap for an operator on a computed plant.
    - Nothing for an operator on a declared plant.
    - Why: page 3 T6; pla-sme O4.
    - Cost if wrong: none.

21. **Ruling: the band end stays as it is, with only "Reports & exports ↗" (money roles). No new exit.**
    - Why: D11-7; nothing is added.
    - Cost if wrong: none.

22. **Ruling: declared plants get the same page. The quality help says a declared period takes its actual from its production loss event, not from an actuals run.**
    - At build, check on HDPE-TRAIN whether the card counts those periods "without actuals". The server is not changed here.
    - Why: pla-sme S6; `docs/PLA_DECLARED_MODE_PLAN.md` (the actuals run is bypassed in declared mode).
    - Cost if wrong: HDPE-TRAIN may show a basis difference as a data gap. The help explains it until the backend decides (`build-tasks.md`).
