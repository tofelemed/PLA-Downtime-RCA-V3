# Build tasks — page 40 (Reports, `/reports`, every report)

**Assumes the Recommended answer of every Ask** in `what-goes-what-stays.md`:
- Ask 1 (a): on a declared plant every capacity figure gives way to page 5's not-available line, and the Monthly statement's waterfall reads the plan ledger (same answer as page 39 Ask 2);
- Ask 2 (a): Reports opens on Daily production;
- Ask 3 (a): operators reach Reports with the Shift handover as their only report.

With those answers, rulings 1–28 and the SME check (`sme-check.md`) are the build. If an Ask is answered otherwise:
- Ask 1 (b): each capacity card keeps its figures and adds "From the computed periods only"; (c): drop W13 and test "declared capacity".
- Ask 2 (b): `DEFAULT_VIEW` stays `production` (drop test "default view"); (c): a per-viewer `localStorage` key (try/catch), default `daily` when empty.
- Ask 3 (b): drop W17, the route-gate change and test "operator shift only"; (c): its own proposal (a new route under Daily operations).

Rules:
- Test first.
- Files ≤ 400 lines (hard stop 500), components ≤ 150 lines, functions ≤ 40 lines, ≤ 4 parameters.
- Tokens only; no hex, no px font sizes.
- Nothing added or removed beyond the rulings and the answered Asks. No file is deleted.
- **No business number in the browser.** Every figure, share, count, median, total and incomplete count is the server's; the "Actuals incomplete" badge compares a row's own two server counts and prints no number (ruling 14).
- Every request and query key stays, except the capacity requests on a declared plant (Ask 1, not sent) and the Monthly statement's waterfall ledger (plan on a declared plant). URL keys added: `groupBy` (chronic), `date` and `shift` (handover), `month` (monthly statement); the old component-state defaults apply when absent.
- Run Vitest from `D:/` (uppercase), by folder (`pla-analytics/reports`, then `ops-reports` in chunks).
- Tick each task when its tests pass.

## Depends on

- **Shared pieces already built:**
  - layout: `PageHeader` `eyebrow`; `AnalyticsFilters` (the PLA band: `SiteFilter`, `ObjectSearchSelect` units, `WindowRangeControl`, the revision toggle) and `PageBand` (`summary`, `second`, `end`); `BandSelect` `widthClass`; `PageFootStrip`; `ReportCard` / `AnalyticsCard` (help, badge, basis); `CardHelp`; `ReportChrome` (`ownEmpty`); `AnalysisSnapshotContext` + `SnapshotStatus`; `FormPart`;
  - cells and badges: `DataTable`, `StackedCell`, `useMediaQuery`, `StatusBadge` + `toneIcon`, `ExitGlyph`, `DurationText`, `formatShortDate` / `formatShortDateTime`, `useCalendarPreference`, `PlantTime`;
  - month and date entries: `PlantMonthInput` (pages 21 and 37, close calendar opt-in), `DateInput` (plant format, X23);
  - drills: `eventsByReasonLink`, `periodPath`, `RCA_LIST_LINKS`, `assetStopsHref` / `stopsToCodeHref` (`dashboard-links.ts`), `withAnalysisContext`;
  - declared: `useLossAccountingMode`, `DECLARED_NOT_AVAILABLE`, `DeclaredUnavailable` (page 5);
  - tones: the month-close tone map (plan.md §11), the RCA status words and tones (`rca-labels.ts`, `status-tones.ts`), page 29's "Not coded" warning.
- **Page 39** builds the `OeeTiles` change (no tile ⓘ) and the declared OEE branch; page 40 reuses both (build 39's W5 first, or the same branch).
- **Page 37's** coverage rule (backend, D21) changes the Monthly statement's certification counts with no frontend change here.
- No backend change is needed for the three Asks. Ask 3 changes a route gate (frontend) and relies on the server's existing rules (event writers write notes; unit readers read them; the handover read carries no money). The build confirms with a Jest read that `GET /v2/ops-reports/shift-handover` answers an operator, and stops to ask if it does not.

## Files to change

| # | File | Lines now → est. | Change |
|---|---|---:|---|
| W1 | `src/features/pla-analytics/reports/reports-page.tsx` | 79 → ~90 | `PageHeader eyebrow="Overview" title="Reports"` (W1 folds `reports-header.tsx`); `AnalysisSnapshotContext.Provider` (scope words, plant zone) and `ReportChrome approvedOnly ownEmpty` around the body (rulings 6, 7); the band (W2); `ReportExportProvider` (W5) so the band's far end shows the report's export; `PageFootStrip next` from `nextReportOf(view)` (ruling 5). The `?view=activity` redirect and the 100-unit rule stay |
| W2 | `src/features/pla-analytics/reports/report-band.tsx` (new) | — → ~80 | `AnalyticsFilters showLedger={false} label="Report scope"` with `second={{ children: <report type + report BandSelects + ReportOwnControls view />, end: <ReportExportSlot /> }}` and `summary` "<units> · <dates> · <revision> · <report>"; line 1 drops the window for `shift` and `monthly` (ruling 4). Test ids `report-units`, `report-type`, `report-view`, `report-revision` |
| W3 | `src/features/pla-analytics/components/analytics-filters.tsx` | 48 → ~60 | Opt-in `second?: BandSecondLine`, `label?`, `hideWindow?` passed to `PageBand`; PLA pages unchanged (shared, said once) |
| W4 | `src/features/pla-analytics/reports/report-own-controls.tsx` (new) | — → ~90 | Per view, URL-backed: `chronic` → `BandSelect id="chronic-group"` "By reason" / "By asset" (`?groupBy=`); `shift` → `DateInput` (accessible name "Plant date", `?date=`, default the window's last production date) and `BandSelect id="handover-shift"` (`?shift=`, default the first shift); `monthly` → `PlantMonthInput` + ‹ newer / › older (`?month=`, default current). Reads and writes with `replace` |
| W5 | `src/features/ops-reports/components/report-export-context.tsx` (new) | — → ~45 | `ReportExportProvider`, `useReportExport({ kind, query, formats })` (a report publishes its export), `ReportExportSlot` (the band renders `ReportExportBar` for it) |
| W6 | `src/features/ops-reports/components/report-export-bar.tsx` | 88 → ~90 | Rendered in the band's far end; the failure alert below the band (ruling 17). No behaviour change |
| W7 | `src/features/pla-analytics/reports/report-catalog.ts` | 52 → ~60 | `DEFAULT_VIEW = 'daily'` (Ask 2); `nextReportOf(view)` (same type, next in order, else null); `reportsFor({ canViewAnalysis })` → operators: `shift` only (Ask 3) |
| W8 | `src/features/pla-analytics/reports/production-report.tsx` | 69 → ~95 | OEE by day: short plant dates; a no-plan row keeps "No approved plan covers this period" (muted) and loses "Plans ↗" (the card note carries it, ruling 9); declared → `DeclaredUnavailable` (Ask 1); stacked rows below 640 px. Downtime by reason: rows open `eventsByReasonLink` / To code (ruling 15), stacked rows; help (W16) |
| W9 | `src/features/ops-reports/daily/*.tsx` (`daily-report.tsx`, `daily-oee-card.tsx`, `production-table.tsx`, `production-rows.tsx`, `event-status-card.tsx`, `event-status-rows.tsx`) | 40 + 22 + 20 + 40 + 22 + 20 → ~45 + 30 + 22 + 55 + 25 + 35 | Section headings name their window once ("Chosen days · 12 Nov", "Month to date · 23 Oct – 12 Nov"), card titles "OEE", "Production by product" (ruling 18); `useReportExport` in place of the inline bar; OEE card declared branch (Ask 1); production rows: the "Actuals incomplete" warning badge per row, the sentence goes (ruling 14), the Capacity column leaves on a declared plant with the line once under the table (ruling 21); coding table: "Ongoing" (was "Still running", ruling 11); both tables stack below 640 px |
| W10 | `src/features/ops-reports/shift/*.tsx` (`shift-handover-report.tsx`, `handover-events-table.tsx`, `shift-notes-card.tsx`) | 102 + 36 + 81 → ~80 + 60 + 90 | The report reads `?date` / `?shift` (W4) and drops its `ShiftPicker` (kept in the file for its test until the owner says, or moved to W4 — no copy); Time "07:00 – ongoing", Duration "Ongoing"; Reason "Not coded" (was "No reason yet"); Unit and Asset "Not recorded" / "No asset recorded"; coding as warning "Not coded" and success "Verified" `StatusBadge`s (ruling 12); rows open `/events/:id`; stacked below 640 px; the truncation note "The first 100 events of the shift; Event Hub ↗ lists all of them."; notes: author "Author not recorded", dates short; form in `FormPart` "Note for the next shift", 40 px controls, "Add note" primary; non-writers read "Roles that record events add handover notes." (ruling 19) |
| W11 | `src/features/ops-reports/monthly/*.tsx` (`monthly-statement.tsx`, `month-status-card.tsx`, `restatements-card.tsx`) | 60 + 66 + 46 → ~55 + 70 + 60 | Reads `?month` (W4), drops the inline `MonthNav`; the waterfall's ledger is `plan` on a declared plant (Ask 1), else `capacity` as today; Certification badge → `StatusBadge` from the month-close tones; "not yet" → "Not yet"; restatement rows: "Not recorded" unit, short dates, the period link when the row carries its plan; stacked below 640 px |
| W12 | `src/features/ops-reports/{quality,transitions,rate,plan,chronic,compliance,reliability,rca,scorecard}/*.tsx` | each +5 to +25 | Per ruling: `useReportExport` instead of the inline bar; own empty words kept (ruling 6); short dates (ruling 10); stacked rows (ruling 16). Quality: product "Not recorded". Transitions: "Not recorded" for an unknown grade, "Ongoing", the excess sign in neutral text, rows → `/events/:id`. Rate loss: Performance column per Ask 1. Chronic: `?groupBy=` (W4), Pattern as one neutral badge, the medians and advice in the help, rows → stops. Compliance: help. Reliability: page 17's names (ruling 13), "MTBF falling" warning badge, the failure definition in the help. RCA actions: investigation words (ruling 28), counts → `RCA_LIST_LINKS`, statuses with RCA words and tones. Scorecard: capacity columns per Ask 1, "Not valued" for a month without a value, basis line "Twelve months to <month>" |
| W13 | `src/features/pla-analytics/reports/declared-capacity.tsx` (new) | — → ~40 | `useDeclaredCapacity()` → `{ declared, loading }` from `useLossAccountingMode(header unit)`; `CapacityUnavailableNote` (the shared line once under a table whose capacity columns left) (Ask 1, ruling 21) |
| W14 | `src/features/pla-analytics/tabs/reconciliation-tab.tsx` | 86 → ~80 | On Reports the snapshot context now holds, so the card takes page 6's look; the `report`-only ⓘ branch (`info: report ? note : undefined`) goes (ruling 24) |
| W15 | `src/features/pla-analytics/reports/report-exports.tsx`, `loss-value-card.tsx`, `economic-breakdown-card.tsx` | 43 + 82 + 61 → ~45 + 85 + 65 | Help per card (W16); exports keep their card and disabled reason (ruling 17); no other change |
| W16 | `src/features/pla-analytics/reports/report-help.ts` (+ `ops-report-help.ts`) (new) | — → ~220 + ~220 | `CardHelpContent` per card, eyebrow "Reports": "What it shows" (each ⓘ text word for word), columns, the R-rule of DECISIONS 2026-10-20 in plain words, the declared lines, where rows lead (ruling 15) and the data basis (from the snapshot context). Two files keep each under 400 lines |
| W17 | `src/app/routes/overview.tsx` + `src/features/auth/navigation-items.ts` | 11 + — → ~13 | Ask 3: the Reports route requires `canViewOperations`; the page limits operators to `shift` (W7) and shows "Your roles in this plant include only the Shift handover." with a link for any other `?view=`; the menu entry shows for operators. The route-guard test and `page-names` test follow |
| W18 | `src/features/pla-analytics/reports/reports-filters.tsx`, `report-view-picker.tsx`, `reports-header.tsx` | — | Lose their callers (W2, W1); kept until the owner says to delete them |

Every touched component stays under 150 lines; the two help files are the largest (~220 each).

Not changed: every query hook and its keys, `useAnalyticsScope` (whole production days, approved by default), `OPS_VIEWS` order and labels, `REVISION_OPTIONS`, `LossTable`, the waterfall, `LossBreakdownCards` (only its table stacks through page 3's rule: it keeps its own scroll box), the export job flow, the `?view=activity` redirect.

## Tests to write first

**T1 — `src/features/pla-analytics/reports/page40-reports.test.tsx`** (new; `ReportsV2Page` at `/reports`, `stubV2Fetch`, `actAs`; `vi.setSystemTime('2026-11-13T09:30:00Z')`; plant zone Asia/Tehran; day start 06:00)

Fixtures as in `sample.html`: OEE by day (17 Oct with figures, 18 Oct – 5 Nov `no_slices`), the downtime report (8 reasons with "Not coded"), production by product (one row with `completeSlices < slices`), event status, a shift handover with an open stop and a coded, verified transition, notes, the month-close view, the accounting mode computed or declared.

- `header`: eyebrow "Overview" above h1 "Reports".
- `band`: a group "Report scope" holds the units field (`report-units`), the window with its dates shown, the combobox "Revision" (`report-revision`), then on a second line the comboboxes `report-type` and `report-view`; no visible `label` reads "Report type", "Report" or "Revision"; at `matchMedia('(min-width: 640px)')` false a summary button reads "All units · 14 Oct – 12 Nov · Approved only · Daily production".
- `default view (Ask 2)`: `/reports` with no `view` shows the Daily production report (`daily-report`) and `report-view` reads "Daily production"; `/reports?view=production` keeps OEE and downtime.
- `own empty`: an empty downtime report → "No downtime in these periods." and "Try other dates or units."; no "No data for these dates"; an empty RCA tracker → "No open investigations or actions, and none closed on these dates." without the hint; a failed read → Retry and no empty text.
- `incomplete note`: Approved only with `dataQuality.missingCount = 20` → one "Totals are incomplete:" note in the OEE card naming 20 and holding a link "Plans" (`/planning`); no row holds a "Plans" link; Include drafts → no incomplete note, Provisional markers as today.
- `help per card`: every report card has one button "About this card: …" with eyebrow "Reports"; the Rate loss help holds "Equivalent downtime: the rate lost by slowdowns as time at the reference rate."; no "server"; no ⓘ toggletip (`About Rate loss`-style buttons) remains.
- `dates`: OEE by day reads "17 Oct"; no table cell matches `/\d{4}-\d{2}-\d{2}/` in OEE by day, prime yield or transitions.
- `drills`: a Downtime by reason row links to `/events?…reasons=<id>` with `approved=1`; "Not coded" to `…coding=uncoded`; a transition row to `/events/e1`; RCA "Open investigations" to `/rca?open=true`.
- `export at band end`: on Daily production the band's far end holds buttons "PDF" and "Excel" (`report-export-pdf`, `report-export-xlsx`); no export bar inside the report body; on Shift handover only "PDF".
- `own controls`: `?view=chronic` shows a combobox "Group by" reading "By reason" in the band and choosing "By asset" sets `?groupBy=asset` and the request's `groupBy`; `?view=shift` shows "Plant date" and "Shift" in the band and no window field; `?view=monthly` shows the month field and ‹ › and no window field; `?month=1405-08` is read.
- `foot strip`: Daily production → "Next: Monthly statement →"; Grade transitions (last PLA report) → none.
- `declared capacity (Ask 1)`: with the mode declared: the OEE card and the daily OEE card show "Not available: this plant declares its losses, so capacity figures are not computed" and no `/reports/oee` request; the production table has no "Capacity" column and the line appears once under it; the Monthly statement's waterfall request carries `ledger=plan`; the scorecard has no OEE / Utilisation / Capacity lost columns; Plan attainment and Loss value stay.
- `operator shift only (Ask 3)`: `actAs('operator')` at `/reports` shows the Shift handover, `report-view` has one option "Shift handover", no money anywhere, the note form present; `/reports?view=daily` as operator shows "Your roles in this plant include only the Shift handover." with a link to `?view=shift`.

**T2 — `src/features/ops-reports/report-words.test.tsx`** (new)
- Handover: "07:00 – ongoing", "Ongoing", "Not coded" as `StatusBadge` warning, "Verified" success, "Not recorded" for a null unit; non-writer line "Roles that record events add handover notes.".
- Chronic: Pattern "Major" has `data-tone="neutral"`.
- Reliability: headings "Mean active repair time (MTTR) by month", "Mean time to restore production by month"; "MTBF falling" warning badge.
- Production rows: an incomplete row holds "Actuals incomplete" (`data-tone="warning"`), no text "Actuals are incomplete for".
- Certification: `StatusBadge` tones for open, quantities closed, locked; "Not yet".
- RCA actions: "Open investigations", "Investigations past target date"; a status count reads the RCA word ("Closure review"), not a raw key.
- Scorecard: a month without a loss value reads "Not valued".

**T3 — `src/features/pla-analytics/reports/report-catalog.test.ts`** (new or extended): `DEFAULT_VIEW`, `nextReportOf` at each position, `reportsFor` for operators.

**T4 — `src/features/pla-analytics/reports/report-help.test.ts`** (new): one help per card id, eyebrow "Reports", the ⓘ texts verbatim, R-rule sentences present (R5 "the standard the calculation applied", R7 "medians", R11 "only up to that day's plan"), no "server", "slice", "bucket", "payload".

**T5 — `src/features/pla-analytics/reports/report-own-controls.test.tsx`** (new): URL read and write with `replace` for `groupBy`, `date` / `shift`, `month`; defaults when absent.

## Existing tests to update

| Test | Change |
|---|---|
| `pla-analytics/reports/reports-top-bar.test.tsx` | The labelled top bar → the band (T1); `report-type` / `report-view` stay native selects with the same ids |
| `pla-analytics/reports/reports-text-cleanup.test.tsx` | Reads the report look's text: the generic empty text → own words; header eyebrow |
| `pla-analytics/reports/reports-tables.test.tsx` | Dates short; no-plan rows without "Plans"; stacked rows |
| `pla-analytics/reports/loss-value-card.test.tsx`, `economic-breakdown-card.test.tsx` | Help button; otherwise run |
| `pla-analytics/qa-reports-window.test.tsx` | Whole production days unchanged; the dates now show in the band's window control |
| `ops-reports/*.test.tsx` (14 suites: `daily-report`, `production-table`, `handover-events-table`, `transition-tables`, `transitions-report`, `dispositions-card`, `chronic-sporadic-report`, `reliability-trend-report`, `rca-action-tracker-report`, `report-export-bar`, `report-notes`, `report-tables`, `month-to-date`, `month-window`) | Words per T2 ("running" → "Ongoing", "Not coded" badge, "MTTR (repair evidence)" → full names, "Open cases" → "Open investigations", "Actuals are incomplete for one product" → badge); the export bar mocked through the context; month and shift from the URL |
| `pla-analytics/page6-reconciliation.test.tsx` | Unchanged on page 6; the Reports branch of `reconciliation-tab` loses its ⓘ |
| `app/routes/route-gates.test.tsx`, `features/auth/page-names.test.ts`, `features/shell/app-sidebar.test.tsx` | Ask 3: Reports reachable for operators |
| `e2e/reports.spec.ts` | `selectOption` on `report-type` / `report-view` unchanged; the default report (Ask 2) and the band summary at 390 |
| `e2e/personas/engineer-events-analytics.spec.ts`, `manager-6-analytics.spec.ts`, `viewer-3-allowed-and-boundary.spec.ts`, `pla-analytics-an02.spec.ts` | `report-type` / `report-view` unchanged; export buttons now at the band end (same test ids) |
| `e2e/personas/operator-scope-and-roles.spec.ts` | Ask 3: the operator now reaches Reports › Shift handover only |
| None of the e2e specs runs on the shared plant without the owner's go |

## Shared pieces reused (no copies)

- Layout: `PageHeader`, `AnalyticsFilters`, `PageBand`, `BandSelect`, `PageFootStrip`, `ReportCard`, `AnalyticsCard`, `CardHelp`, `ReportChrome`, `AnalysisSnapshotContext`, `SnapshotStatus`, `FormPart`.
- Tables and badges: `DataTable`, `StackedCell`, `StatusBadge`, `toneIcon`, `ExitGlyph`, `DurationText`, `PlantTime`, `formatShortDate(Time)`.
- Entries: `PlantMonthInput`, `DateInput`.
- Drills: `eventsByReasonLink`, `periodPath`, `RCA_LIST_LINKS`, `assetStopsHref`, `stopsToCodeHref`.
- Declared: `useLossAccountingMode`, `DeclaredUnavailable`, `DECLARED_NOT_AVAILABLE`.
- Page 39: `OeeTiles` (no tile ⓘ, declared branch).

Shared changes, said once (owner rule "change everywhere and say so"):
- `AnalyticsFilters`: opt-in `second`, `label`, `hideWindow` (PLA pages unchanged).
- `EventStatusRows`, `ProductionRows`, `HandoverEventsTable`, `TransitionsTable`: stacked rows on phones and the word changes wherever they are used (Daily, Quality, Plan adherence, Shift handover, Coding compliance, Grade transitions).
- `ReconciliationTab`: its Reports-only ⓘ branch goes; page 6 unchanged.
- **Files left without a caller:** `reports-filters.tsx`, `report-view-picker.tsx`, `reports-header.tsx` (if folded), the handover's `ShiftPicker` and the statement's `MonthNav` use. Kept, deleted only with the owner's go.

## Out of scope — needs the backend, another page or the owner (flagged, not built)

- **The OEE row reason under Approved only** reads "no calculated periods" for calculated drafts (`reasonText` of the server's code); the server should say "no approved period". The incomplete note says the truth meanwhile.
- **"Ongoing" with its elapsed time** in the handover: the handover read sends no elapsed seconds for an open event (downtime-sme invariant 2 asks "Ongoing <elapsed>"); a server field.
- **Restatement rows without their plan id:** the period link shows only when the row carries one; a server field otherwise.
- **Age buckets and statuses in RCA actions** have no list filter on RCA analysis; their help says so (a filter is a new capability).
- **The chronic report's micro-stop rule and the downtime report's class rule** are said in the help only; no change to the reads.
- **The scorecard's targets and budget** (T1, not decided).
- **Records outside this folder** at the records step: `word-changes.md`; `changes-tracker.md`; the `page-order.md` tick for page 40; `plans/DECISIONS.md` (Asks 1–3); the pla-sme `references/figure-sources.md` Reports lines; the downtime-sme `references/page-checks.md` (Reports, handover for operators).
- **Live captures and plant e2e** on the :8071 preview: HDPE-TRAIN (declared lines, Daily production by default), the demo plant (incomplete notes), reza at 1440 (his before capture caught the spinner), omid on the Shift handover. No seeding or note writing on a shared plant without the owner's go.

## Close

- [ ] Lint, typecheck, build. Unit tests by folder: `pla-analytics/reports`, `ops-reports` (in chunks), `pla-analytics` page 6 and `qa-reports-window`, `app/routes`, `auth`, `shell`.
- [ ] Screenshots on the :8071 preview:
  - HDPE-TRAIN as admin at 1440 / 1000 / 390, day and night, on Daily production; reza, sara, leila, farid, neda at 1440; omid on the Shift handover;
  - every report once at 1440 (sixteen) and the help of one card per report;
  - the demo plant's manager at 1440 and 390 (incomplete notes, own empty words).
  - No sideways scroll at 390 on any report.
- [ ] Records:

  | Where | Was | Now |
  |---|---|---|
  | Header | "Reports" | eyebrow "Overview", title "Reports" |
  | Top bar | "Units: All", "Report type", "Report", "From", "To", "Revision" labels | the PLA band, unlabelled; report type and report on line 2 |
  | Empty cards | "No data for these dates · Try other dates or units" | each report's own sentence (+ "Try other dates or units." where it helps) |
  | OEE by day | "2026-10-17"; "No approved plan covers this period · Plans ↗" per row | "17 Oct"; "No approved plan covers this period" per row, "Plans ↗" once in the note |
  | Handover | "07:00 – running", "No reason yet", red "Not coded" | "07:00 – ongoing", "Not coded" (warning badge) |
  | Coding table | "Still running" | "Ongoing" |
  | Reliability | "MTTR (repair evidence)", "Mean time to restore", red "MTBF falling" | "Mean active repair time (MTTR)", "Mean time to restore production", warning "MTBF falling" |
  | Chronic | red "Major" | neutral "Major" |
  | RCA actions | "Open cases", "Cases past target date" | "Open investigations", "Investigations past target date" |
  | Production rows | "Actuals are incomplete for one product: …" | "Actuals incomplete" badge on the row |
  | Default report | OEE and downtime | Daily production |

  - A `changes-tracker.md` entry; the `page-order.md` tick for page 40.
  - A local commit on `feat/forge-redesign`.
