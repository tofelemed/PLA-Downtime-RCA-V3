# Build tasks — page 17 (Reliability (MTBF/MTTR), `/downtime/reliability`)

Approved under D12: rulings 1–25 in `what-goes-what-stays.md`, SME check in `sme-check.md`.

Rules:
- Test first.
- Files ≤ 400 lines (hard stop 500), components ≤ 150 lines, functions ≤ 40 lines, ≤ 4 parameters.
- Tokens only; no hex, no px font sizes.
- Nothing added or removed beyond the rulings. No file is deleted (`data-coverage-note.tsx` stays with its helper).
- No business number in the browser: every figure is the server's (`exposureSeconds`, `failures`, `mtbf`, `mttr`, `meanDowntimeToRestore`, `coverage`, `dataCoverage`), formatted only (`DurationText`, `formatDuration`, `formatCount`, `formatRatio`). The help's example line formats one row's shown figures; it computes nothing.
- The request, its query key and every URL parameter stay as they are (`useReliabilityReport(reportBase(filters), tz)`; `units`, `window` / `from` / `to`, `approved`; carried `products`, `shifts`, `crews`, `class`, `micro` stay in the URL and are not sent).
- Run Vitest from `D:/` (uppercase), by folder.
- Tick each task when its tests pass.

## Depends on

- **Page 13 build** (all of it is shared here): `DowntimeHeader({ title })`, the band (`PageBand` in `downtime-filters-bar.tsx`), `PlaFootStrip` with `scope: { from, to }` and `testId="downtime-foot-strip"` (no "Next" after the last tab: `PlaFootStrip` already ends there), `FigureStatus` as a status badge with `approvedOnly`, `ReportCard` with `help`, `status`, `sharedStatus`, `incompleteExtra`, `INCOMPLETE_EXTRA`, `components/summary-note.tsx` (`SummaryNote`), `hasUnknownStateTime` exported from `data-coverage-note.tsx`.
- **Page 14 build**: `model/carried-filters.ts` (`notAppliedKinds`, `notAppliedText`) and `components/carried-filters-note.tsx` (`CarriedFiltersNote`).
- **Page 15 build**: `ReportCard titleHidden`, `model/empty-text.ts` (`noPeriodText`).
- **Page 3 build** (committed): `ux-kit/card-help` (`CardHelp`, `CardHelpContent`), `snapshotBasisText`, `snapshotNoteText`, `isIncomplete` (`pla-analytics/model/snapshot-basis.ts`).

Page 17 is built after pages 13, 14 and 15 are committed; never a copy of their pieces.

## Files to change

| File | Lines now (after pages 13–15) → est. | Change |
|---|---:|---|
| `src/features/downtime-analysis/components/reliability-card.tsx` | 77 → ~55 | `ReportCard titleHidden title="Reliability by unit" testId="reliability" sharedStatus help={reliabilityHelp({ definition, example, basis, mttrNote })} emptyText={noPeriodText(query.data, undefined)}`; no `info` (rulings 4–6, 15). Children: `SummaryNote response={query.data} coverage={data.dataCoverage} calendarClause={isIncomplete(query.data) ? INCOMPLETE_EXTRA : null}` (ruling 7), then `DataTable caption="Reliability by unit" columns={reliabilityColumns(env.unitName, digits)} pager="none" scrollable` (ruling 10). `InfoHeader`, `MtbfCell`, `columnsFor` and the `KpiInfo` / `DataCoverageNote` imports leave the file. `ReportMeta` (status badge, page 13) stays through `ReportCard` |
| `src/features/downtime-analysis/components/reliability-columns.tsx` (new) | — → ~55 | `reliabilityColumns(unitName, digits)`: Unit (`nowrap`, `reliability-row` with `data-unit-id`) · MTBF (`align: 'right'`, `mtbf`: `DurationText` or `reasonText(mtbf.reason)` alone) · Failures (`align: 'right'`, `formatCount`) · Exposure (`align: 'right'`, `exposure`: `DurationText seconds={row.exposureSeconds}`) · `REPAIR_COLUMNS` (`align: 'right'`, header the title with `data-testid` `mttr-title` / `restore-title`, cell `DurationText` or `reasonText`) (rulings 8–10, 19) |
| `src/features/downtime-analysis/model/reliability-help.ts` (new) | — → ~115 | `reliabilityHelp({ definition, example, basis, mttrNote })` → `CardHelpContent` with eyebrow "Downtime analysis" and the parts of `sample.html`: What it shows · How the figures fit together · Figures · Where the figures lead · Micro-stops · When figures are missing · Data basis (rulings 6, 11, 14, 16–18, 20, 22). `MTBF_TEXT` (moved word for word from the card), the `REPAIR_COLUMNS` notes, `UNKNOWN_TIME_INFO` and the server's `definition` and `mttrNote` are used, never retyped. `mtbfExample(rows, unitName, digits)`: the first row with an MTBF value → "HDPE Extruder 1 22 h 30 min ÷ 1 = 22 h 30 min" (`formatDuration`, `formatCount`), else `null` (the line then reads the formula alone). `basis` = `snapshotBasisText(response, { approvedOnly, asOf, digits })`; `mttrNote` = `response.dataQuality.notes?.[0] ?? null` (the "No repair evidence" term carries it only when sent) |
| `src/features/downtime-analysis/components/summary-note.tsx` (page 13) | ~60 → ~66 | New prop `calendarClause?: string \| null`: the Overview passes its own words ("units and days without a plan or calendar are on calendar basis below", unchanged); Reliability passes `INCOMPLETE_EXTRA` while periods are missing. The unclassified clause becomes an optional prop the Overview keeps passing. Test ids `snapshot-incomplete`, `data-coverage`, `data-coverage-no-plan` unchanged (ruling 7). Shared: the Overview reads exactly as before |
| `src/features/downtime-analysis/components/data-coverage-note.tsx` | ~44 → ~16 | The `DataCoverageNote` component goes (its last caller is the reliability card); `hasUnknownStateTime` and `UNKNOWN_TIME_INFO` stay exported (ruling 7) |
| `src/features/downtime-analysis/model/carried-filters.ts` (page 14) | ~45 → ~58 | View `'reliability'`: kinds `products`, `shifts`, `crews`, `class` (`scheduleClass !== 'all'`), `micro` (`includeMicroStops`); text lead "Not applied to these figures:", end "They cover every failure and all run time of the units and window." (ruling 3) |
| `src/features/downtime-analysis/components/carried-filters-note.tsx` (page 14) | ~25 → ~26 | `view` type widened to `'list' \| 'timeline' \| 'reliability'` |
| `src/features/downtime-analysis/pages/reliability-page.tsx` | 6 → ~13 | `<CarriedFiltersNote filters={filters} view="reliability" />` above `ReliabilityCard`; test id `downtime-view-reliability` kept (ruling 3) |

Not changed: `downtime-page.tsx` (page 13's header, band and foot strip already serve this page), `model/page-settings.ts` (scope `reliability`), `model/kpi-display.ts` (`REPAIR_COLUMNS`, `REASONS`, `INCOMPLETE_EXTRA` as page 13 leaves them), `downtime-filters-bar.tsx`, `report-card.tsx`, `api/v2/queries/reports.ts`, `api/v2/types/reports.ts`. Every file stays far under 400 lines; the largest is `reliability-help.ts` at ~115.

## Tests to write first

G1 — `src/features/downtime-analysis/page17-reliability.test.tsx` (new; `DowntimeAnalysisPage` at `/downtime/reliability`, set up like `downtime-cleanup.test.tsx`; auth through `@/test/acting-user`; fixture = the baseline: unit `u1` "HDPE Extruder 1", `exposureSeconds: '81000'`, `failures: '1'`, `mtbf` 81000, `mttr` 1800, `meanDowntimeToRestore` 3600; envelope `coverage.ratio` 0.98, `dataQuality.missingCount` 1, `notes` [the server MTTR note], `isProvisional: true`, 42 run ids, `policyVersion`; `dataCoverage` `periodsWithStateData` 3, `unknownSeconds` > 0, `ratio` '0.05', `periodsWithoutPlan` 40; a zero-failure fixture `failures: '0'`, `mtbf` null `no_failures`, `mttr` null `repair_evidence_missing`, restore null `no_restored_failures`)
- `header is the eyebrow and the title`: h1 "Reliability (MTBF/MTTR)"; "Downtime analysis" above it; no badge or button in the header.
- `band for this page`: group "Downtime scope" holds, in DOM order, combobox "Units", "Window", "From", "To", "Revision"; no "Products", "Shifts", "Crews", "Schedule class", checkbox "Include micro-stops" or `downtime-export`.
- `carried filters said once`: `products=p1&micro=1` → one `carried-filters-note` starting "Not applied to these figures:" that names the product choices and "Include micro-stops"; the request still has no `productIds` and no `includeMicroStops`; none without carried filters.
- `card heading for screen readers`: heading "Reliability by unit" (level 2) has `sr-only` and labels the `reliability` section; no visible heading "Reliability".
- `one status badge`: one `figure-status` "Provisional" with `data-tone="warning"` inside the section; with `approved=1` and a non-provisional response none; with drafts and a non-provisional response "Approved", `data-tone="success"`; no `/^About (Provisional|Approved) figures/` button.
- `one help button`: exactly one `/^About this card: /` button, "About this card: Reliability by unit"; no "About Reliability", "About MTBF", "About Mean active repair time (MTTR)", "About Mean time to restore production", "About Data coverage".
- `help parts and words`: h3 order What it shows, How the figures fit together, Figures, Where the figures lead, Micro-stops, When figures are missing, Data basis; the dialog contains the fixture's `failureDefinition`, "Mean time between failures: operating time ÷ number of failures (SMRP 3.5.1)", "Active repair from work orders", "Full outage, failure to production resumed", "Time without state data is not counted as scheduled or available time, nor in MTBF.", the server MTTR note, "HDPE Extruder 1 22 h 30 min ÷ 1 = 22 h 30 min", "No list of failures yet"; "Data basis" reads "42 calculation runs · OEE policy v2 · 98 % of periods calculated · as of …".
- `one note with its clauses`: one `snapshot-incomplete` containing "98 % of periods calculated (1 period missing)", "calendar basis in the Downtime summary", `data-coverage-no-plan` "40 periods in this window: No approved plan covers this period", `data-coverage` "data covers 5 % of the window"; no text "Incomplete data"; with coverage 1, no missing period, no unknown time and no period without a plan: no note.
- `columns in order, values right-aligned`: column headers Unit, MTBF, Failures, Exposure, Mean active repair time (MTTR), Mean time to restore production; `mttr-title` and `restore-title` keep their text; the MTBF, Failures, Exposure and both mean cells carry the table's right-align class; the Unit cell does not wrap; the table region is named "Reliability by unit (scrolls sideways)".
- `exposure once`: `exposure` reads "22 h 30 min", `mtbf` "22 h 30 min"; zero-failure fixture: `mtbf` reads exactly "No failures in the window" (no "exposure"), Failures "0", `exposure` "22 h 30 min", MTTR cell "No repair evidence", restore cell "No restored failures in the window"; no "∞" anywhere.
- `no drills, no total`: no link inside the `reliability` table; no `tfoot`; no `start-rca`.
- `nothing calculated`: `coverage.ratio` 0 and `units: []` → `card-empty` "No calculated period in this window."; `coverage.ratio` 0.5 and `units: []` → "No data for these dates".
- `foot strip without next`: `downtime-foot-strip` shows the window's short date range and no link starting "Next:".
- `roles`: `actAs('operator')` → the note keeps "No approved plan covers this period" and has no link "Plans ↗"; `actAs('production_accountant')` and `actAs('reliability_engineer')` see the same table and "Plans ↗"; no button other than the help button and the band's controls for any role.
- `one request`: one read to `/reports/reliability` with `unitIds`, `approvedOnly`, the window; no `productIds` (as `analysis-page-flows`).

G2 — `src/features/downtime-analysis/model/reliability-help.test.ts` (new)
- `parts in order` as in G1.
- `words kept word for word`: `MTBF_TEXT`, both `REPAIR_COLUMNS` notes, `UNKNOWN_TIME_INFO`, the `definition` and `mttrNote` passed in appear verbatim.
- `example`: `mtbfExample` takes the first row with an MTBF value; rows without one → `null` and the line reads "MTBF = Exposure ÷ Failures, on each row" alone; digits follow the plant setting.
- `no MTTR note, no claim`: `mttrNote: null` → the "No repair evidence" term has no server sentence, only "Also shown when no failure was restored at all."
- `standards wording`: contains "per unit and asset class", "process trips", "never the mean of their rows", "a unit's unplanned stops are not its failures"; no "60 s", no "IEC", no "ISO 22400".

G3 — `src/features/downtime-analysis/model/carried-filters.test.ts` (page 14's, extend)
- `reliability view`: `scheduleClass: 'planned'` → kinds include `class`; `includeMicroStops` → `micro`; products, shifts, crews as on the list; text starts "Not applied to these figures:" and ends "They cover every failure and all run time of the units and window."; nothing carried → `null`.

G4 — `src/features/downtime-analysis/components/summary-note.test.tsx` (page 13's, extend)
- `calendar clause from the caller`: `calendarClause="units and days without a plan or calendar are on calendar basis in the Downtime summary"` prints those words; `null` prints no calendar clause; the Overview's default words unchanged.
- `moved from DataCoverageNote (N5)`: full coverage, no period without a plan and complete figures → renders nothing; one period without a plan reads "1 period in this window: …".

## Existing tests to update

| Test | Change |
|---|---|
| `src/features/downtime-analysis/downtime-cleanup.test.tsx` (Reliability block, lines 246–256) | "About Reliability" → "About this card: Reliability by unit"; the two column buttons are now absent (`queryByRole` null); the "Active repair from work orders" / "Full outage …" text is still absent from the page until the help opens; "one Provisional label" unchanged |
| `src/features/downtime-analysis/downtime-round3.test.tsx` (N5, lines 79–86) | Renders `SummaryNote` instead of `DataCoverageNote` with the same two cases (nothing when full; "1 period in this window" singular); the KPI summary case (lines 70–76) follows page 13's note |
| `src/features/analysis-navigation/analysis-page-flows.test.tsx` (lines 110–118) | Assertions unchanged; add: `carried-filters-note` is shown for `products=p1` |
| `src/features/downtime-analysis/downtime-model.test.ts` (lines 101–111) | Unchanged; run it (`REPAIR_COLUMNS` titles and views kept) |
| `src/features/downtime-analysis/calendar-basis.test.tsx` | Unchanged; run it (calendar MTBF tile untouched here) |
| `src/features/downtime-analysis/downtime-hygiene.test.ts` | Unchanged; run it (no client aggregation) |
| `e2e/downtime-analysis-an01.spec.ts` (line 88) | `reliability.getByTestId('mtbf')` `toContainText('No failures in the window · exposure')` → `toHaveText('No failures in the window')`, and `reliability.getByTestId('exposure')` is not empty. Line 87 and `e2e/personas/manager-6-analytics.spec.ts` line 84 (`restore-title`) unchanged. These specs run on their own fixture world, not on the shared plant without the owner's go |

## Shared pieces reused (no copies)

- `DowntimeHeader`, `PageBand` band, `PlaFootStrip`, `FigureStatus`, `ReportCard` (`titleHidden`, `help`, `sharedStatus`, `emptyText`), `SummaryNote`, `INCOMPLETE_EXTRA` (page 13, 15).
- `CarriedFiltersNote`, `notAppliedKinds`, `notAppliedText` (page 14).
- `noPeriodText` (page 15).
- `CardHelp` / `CardHelpContent`, `snapshotBasisText`, `isIncomplete`, `DataTable` (`align`, `nowrap`, `scrollable`, `pager="none"`), `DurationText`, `formatDuration`, `formatCount`, `reasonText`, `REPAIR_COLUMNS`, `UNKNOWN_TIME_INFO`, `NoPlanLink` (inside `SummaryNote`).

Shared changes, said once (owner rule "change everywhere and say so"):
- `SummaryNote` (page 13): a `calendarClause` prop; the Overview passes today's words and reads as before.
- `DataCoverageNote` component removed from `data-coverage-note.tsx` (no caller left); the file and its helper stay.
- `carried-filters` (page 14): a `reliability` view; the list and timeline texts unchanged.

## Out of scope — needs the backend, another page or the owner (flagged, not built)

- **B1 — failure definition text** (ruling 16): `server/pro-act-backend/src/v2/reports/reliability-report.ts` `FAILURE_DEFINITION` still reads "A failure is a failure work order, or an unplanned stop with a failure code that lasts at least the micro-stop threshold", the older DECISIONS 2.7 rule. The count follows `failure_events_v` (migration `1793921000000-FailureDetail`): a failure work order, or an unplanned stop with severity critical or degraded, or with a failure mode and no severity yet; an incipient finding is not a failure; at least the unit's micro-stop threshold; repeat stops of one incident once. One string, shared with the reliability trend report (`v2/ops-reports/reliability-trend.ts`) and its export; its spec fixtures follow.
- **B2 — a list of failures** (ruling 11): the event list has no failure filter. A `failures=confirmed` filter on `GET /v2/production-events` backed by `failure_events_v` (window by failure start, units, asset) would let Failures, MTBF and both means drill (and page 13's calendar MTBF). A new API filter and an OpenAPI snapshot update: owner's call.
- **B3 — MTTR reason when nothing was restored** (ruling 20): `domain/kpi/aggregate.ts` `ZERO_REASON.mttr` and `domain/kpi/reliability.ts` `mttr()` send `repair_evidence_missing` when no failure was restored at all; `no_restored_failures` would say it. Server reason change; the help covers it until then.
- **O1 — asset rows** (ruling 13): the response's `assets[]` stays unused on this page; the owner decides whether to show them (recommended form: an "Assets of <unit>" disclosure per unit row, saying only assets with a failure are listed).
- **Page 13 cross-page note** (ruling 25): page 13's `summaryHelp` calendar-MTBF line should read "no list of failures yet" without "Reliability shows MTBF by unit"; fixed in page 13's build or its follow-up, not from this folder.
- **Records outside this folder** at the records step: `word-changes.md`, `changes-tracker.md`, the `page-order.md` tick (17), `.claude/Skills/downtime-sme/references/page-checks.md` §17 (exposure column ruled; "no drill to failures" answered by ruling 11; failure definition text → B1), `doc-code-gaps.md` (G3 handled on screen, G12 on-screen sentence → B1, the new MTTR-reason row → B3), `docs/PROACT_APPLICATION_GUIDE.md` §7.3 stale repair-column wording (G3).
- **Section end (D7)**: Reliability is the last Downtime page; the frontend Docker image is rebuilt once the five Downtime pages are committed (frontend only, `--no-deps`, with the dev-db override per the Docker memory note).
- **Live captures and plant e2e**: screenshots on the :8071 preview with the owner's existing data; no seeding and no full-plant e2e without the owner's go (CLAUDE.md).

## Close

- [ ] Lint, typecheck, build. Unit tests by folder: `downtime-analysis`, `analysis-navigation`, `ux-kit/card-help`, `ux-kit/data-table`, `pla-analytics` (snapshot-basis, foot strip).
- [ ] Screenshots on the :8071 preview, HDPE-TRAIN (HDPE Extruder 1 has calculated periods; EXT-Line2 has none, so it has no row):
  - as admin, reza, omid, sara, leila, farid;
  - default (Include drafts), Approved only, one unit, a window with no calculated period, products carried from the Overview, the help open;
  - widths 1440 / 1000 / 768 / 390, day and night; no sideways scroll of the page (the table scrolls in its own box).
- [ ] Records:
  - `word-changes.md`:

    | Where | Was | Now |
    |---|---|---|
    | Header | "Downtime analysis · Reliability (MTBF/MTTR)" | eyebrow "Downtime analysis", title "Reliability (MTBF/MTTR)" (page 13) |
    | Card title | "Reliability" visible, with an ⓘ | screen readers only: "Reliability by unit"; one help button "About this card: Reliability by unit" |
    | Notes | "Incomplete data · Only calculated periods are counted here. Units/days without a plan or calendar are shown separately on calendar basis in the downtime summary." + "Data covers 5 % of the window" + "40 periods in this window: …" | "Totals are incomplete: 98 % of periods calculated (1 period missing); units and days without a plan or calendar are on calendar basis in the Downtime summary; 40 periods in this window: No approved plan covers this period · Plans ↗; data covers 5 % of the window." |
    | MTBF cell, no failure | "No failures in the window · exposure 22 h 30 min" | "No failures in the window" (exposure in its own column) |
    | Columns | Unit · MTBF ⓘ · Failures · Mean active repair time (MTTR) ⓘ · Mean time to restore production ⓘ | Unit · MTBF · Failures · Exposure · Mean active repair time (MTTR) · Mean time to restore production |
    | Empty | "No data for these dates" | "No calculated period in this window." (when nothing is calculated) |
    | Carried filters | — | "Not applied to these figures: … They cover every failure and all run time of the units and window." |
    | Foot strip | — | "11 Oct – 10 Nov 2026" |

  - `changes-tracker.md` entry (why, what, services: none; migration / config / script: none; tests G1–G4 and the updates above).
  - `page-order.md`: tick 17.
- [ ] Commit locally on `feat/forge-redesign`; report screenshots, rulings and open points (B1–B3, O1, page 13 cross-page note).
