# Build tasks — page 21 (Bad actors, `/reliability/bad-actors`)

**This list assumes the Recommended answer of every Ask** in `what-goes-what-stays.md`: S1 = A (three pages, shared tab row), S2 = B (page 15's view renamed "Assets"), 21-1 = A ("Incidents"), 21-2 = B ("Investigation recommended" opens RCA Analysis › Recommended). Nothing is built until the owner says yes; if an answer differs, the tasks marked with its Ask change and nothing else. Rulings S1–S16 and 21.1–21.15 apply. SME check: `sme-check.md`.

Page 21 is built first: it carries the shared frame that pages 22 and 23 reuse (never copied).

Rules:
- Test first; tick each task when its tests pass.
- Files ≤ 400 lines (hard stop 500), components ≤ 150 lines, functions ≤ 40 lines, ≤ 4 parameters.
- Tokens and shared components only; no hex, no px font sizes.
- No business number in the browser: rows in the server's order, figures as sent. The one browser subtraction today (`excludedPeriodsNote`, "not approved yet") stays as built and is flagged below.
- Every request, query key and URL parameter stays (`month`, `groupBy`, `rankBy`, `limit`; `useBadActorReport`, `badActorQuery`); the server's `rankBy=stops` value stays.
- Run Vitest from `D:/` (uppercase drive), by folder (`src/features/rca/reliability`, `src/features/rca/bad-actors`, then the others listed in Close).
- No file is deleted (owner rule); files left without callers are listed at the end.

## Depends on

- Shared, already built: `AnalysisPageNav` (`analysis-navigation/analysis-page-nav.tsx`), `PageBand` / `PageFootStrip` / `ObjectSearchSelect` (`ux-kit/band`), `BandSelect` (`pla-analytics/components/band-select.tsx`), `ReportCard` with `help`, `titleHidden`, `actions` (`pla-analytics/components/report-card.tsx`), `CardHelp` / `CardHelpContent`, `WarningNote` (`ux-kit/report-look`), `StatusBadge`, `toneIcon` / `toneOf` and the tone maps (`ux-kit/labels/status-tones.ts`), `DataTable` + `StackedCell`, `useMediaQuery`, `ExitGlyph`, `DurationText`, `formatShortDateRange`, `valueBasisLabel` (with its `note`), `ToggleGroup` (`components/ui/toggle-group`), `StartRcaLink flat`, `EventRcaChip`.
- Pages 22 and 23 are built after this page (they reuse the frame).

## Files to change

Shared frame (new folder `src/features/rca/reliability/`):

| File | Lines now → est. | Change |
|---|---:|---|
| `reliability-pages.ts` (new) | — → ~25 | `RELIABILITY_PAGES = [{ key: 'bad-actors', path: '/reliability/bad-actors', label: 'Bad actors' }, { key: 'causes', path: '/reliability/causes', label: 'Recurring causes' }, { key: 'portfolio', path: '/reliability/portfolio', label: 'Cause portfolio' }] as const`; `nextReliabilityPage(path)` → the following entry or `undefined` (S1 = A, Ruling S12) |
| `reliability-frame.tsx` (new) | — → ~45 | `ReliabilityFrame({ title, foot, children })`: `Page width="wide"`, `PageHeader eyebrow="Asset reliability" title={title}` (S1), `AnalysisPageNav label="Reliability analysis pages" pages={RELIABILITY_PAGES}` (S2), children, then `foot` |
| `reliability-band.tsx` (new) | — → ~35 | `ReliabilityBand({ summary, second?, children })` → `PageBand label="Reliability scope" testId="reliability-band" summary={summary} second={second}` (S3) |
| `reliability-foot-strip.tsx` (new) | — → ~30 | `ReliabilityFootStrip({ scope? })` → `PageFootStrip testId="reliability-foot-strip" summary={scope} next={…}` from `nextReliabilityPage(location.pathname)` (S12) |
| `unit-search-field.tsx` (new) | — → ~40 | `UnitSearchField({ value, onChange })`: the `UnitField` lookup (`useRecordLookup(UNITS, { status: 'active', sort: 'code' })`), `ObjectSearchSelect mode="single" label="Units" allLabel="All units"` with an "All units" option (value `''`) first, `widthClass="sm:w-56"`; disabled-free (the list loads into the field) (S4). Used by pages 22 and 23 |
| `rank-toggle.tsx` (new) | — → ~30 | `RankToggle<T>({ value, options: { value: T; label: string }[], onChange })`: `ToggleGroup type="single" size="sm" aria-label="Rank by"` (S5), the `MetricToggle` pattern |
| `src/features/ux-kit/labels/status-tones.ts` | 167 → ~175 | `BAD_ACTOR_TRIGGER_TONES = { fired: 'warning', over_threshold: 'warning', below: 'neutral', off: 'neutral' }` (Ruling 21.6) |
| `src/features/rca/components/event-rca-chip.tsx` | 51 → ~60 | Opt-in `recommendedHref?: string`: the `required` chip renders as a `Link` with `ExitGlyph` and the accessible name "Investigation recommended: open the recommendations"; without the prop nothing changes for its other callers (Ask 21-2 = B) |

Page 21 (`src/features/rca/bad-actors/`):

| File | Lines now → est. | Change |
|---|---:|---|
| `bad-actor-page.tsx` | 133 → ~95 | `ReliabilityFrame title="Bad actors" foot={<ReliabilityFootStrip scope={windowText} />}`; `BadActorBand` instead of `Controls`; `ReportCard title="Top bad actors" titleHidden actions={<RankToggle … />} help={badActorHelp(…)}`, no `info`, no `badge` (S6, 21.2, 21.3); `ExcludedNote` → `WarningNote lead="Totals are incomplete:" testId="bad-actor-excluded"` above `DataState` (21.4); `ReportInfo` goes (its text moves into the help, test ids `bad-actor-window` and `bad-actor-basis` move with it) |
| `bad-actor-band.tsx` (new) | — → ~55 | Line 1: `PlantMonthInput id="bad-actor-month"` with an `sr-only` `Label` "Review month" in a `w-44` field; line 2 (`second`, label "Filters"): `BandSelect id="bad-actor-group" label="Group by"` ("By asset" · "By asset and failure mode", `widthClass="sm:w-56"`) and `BandSelect id="bad-actor-limit" label="Top"` ("Top 5" · "Top 10" · "Top 20", `sm:w-28`); summary "November 2026 · By asset · Top 5" from the month's own option text (21.1) |
| `bad-actor-model.ts` | 122 → ~140 | `GROUP_LABELS` → "By asset" / "By asset and failure mode"; `RANK_LABELS` → `stops: 'Incidents'` (Ask 21-1); `TRIGGER_LABELS` → "Triggered", "Over the limit", "Below the limit", "Trigger off" (21.6); `assetText` → "CODE · Name" (S8); `badActorStartRca` description "… with 8 incidents" (Ask 21-1); `excludedPeriodsNote` words: "n of N periods not approved yet, so their loss is not included" and "n periods not included because no approved plan covers them" (21.4); `reviewWindowText(report, opts)` → short plant form via `formatShortDateRange` of the plant days of `from` and `to − 1 ms` (21.9), `reviewWindowDates` kept for its callers until they move; `firedText(trigger, opts)` → "Fired 9 Nov 14:20" (`formatShortDateTime`) or `null` (21.6); `bandSummary(filters, monthText)` |
| `bad-actor-table.tsx` | 118 → ~70 | `DataTable caption="Bad actors" scrollable density="compact"` with `wide ? wideColumns : stackedColumns` (`useMediaQuery('(min-width: 640px)', true)`) (S11, 21.13); `useFailureModeName` unchanged |
| `bad-actor-columns.tsx` (new) | — → ~120 | `wideColumns(ctx)`: # · Asset (link + `ExitGlyph`, `bad-actor-asset`, `data-key`, accessible name kept) · Failure mode (by failure mode only) · "Approved lost quantity (t)" (`unitHeading(name, report.uom)`; bare `NumberText`, "—") · "Approved value (USD)" (bare amount; hints) · "Incidents" · "Unplanned downtime" · "Bad-actor trigger" · "Investigation" (S7, 21.5); `stackedColumns(ctx)`: one `StackedCell` per row, lines as Ruling 21.13, the investigation as `action` |
| `bad-actor-cells.tsx` (new) | — → ~90 | `ValueCell` (bare amount, `data-status`, "Not valued", "No approved value", "(partly valued)", "(provisional exchange rate)"), `TriggerCell` (`StatusBadge tone={toneOf(BAD_ACTOR_TRIGGER_TONES, state)} icon={toneIcon(tone)}` + the figure line + `firedText`, `bad-actor-trigger` `data-state`), `InvestigationCell` (`EventRcaChip … recommendedHref="/rca?tab=recommended"` + `StartRcaLink flat` when no `rcaId`) |
| `bad-actor-help.ts` (new) | — → ~120 | `badActorHelp({ report, windowText, viewNote })` → `CardHelpContent` `{ eyebrow: 'Asset reliability', title: 'About top bad actors', sections }`: What it shows · How the figures fit together · Figures · Bad-actor trigger · Where the rows lead · Downtime › Causes & Pareto › Assets · When figures are missing · Data basis (S14, 21.8–21.11); the old ⓘ text ("Rolling 90 days: … (both included). Value basis: …") and `basisSentence(report.basis)` go into Data basis word for word, `valueBasisLabel(view, viewSourceNote)` with "the view frozen when the periods were approved" / "the policy default" |

Page 15 (Ask S2 = B; one label, no other change):

| File | Lines now → est. | Change |
|---|---:|---|
| `src/features/downtime-analysis/model/page-modes.ts` | 56 → 56 | `ASSETS.label` "Assets / bad actors" → "Assets" |
| `src/features/downtime-analysis/components/bad-actors.tsx` | 133 → 133 | hidden title "Asset bad actors" → "Downtime by asset" (the `bad-actors` test id stays) |
| `src/features/downtime-analysis/model/bad-actors-help.ts` | 69 → ~72 | title "About downtime by asset"; one line in "How the figures fit together": "Asset reliability › Bad actors is a different list: approved loss and unplanned incidents over the RCA policy's window, with the bad-actor trigger." |
| `src/features/downtime-analysis/model/lost-production-help.ts` | 106 → 106 | "On Downtime reasons and Assets / bad actors" → "On Downtime reasons and Assets" |

Every file stays far under 400 lines; the largest is `bad-actor-model.ts` at ~140. `bad-actor-qa-retest` helpers keep their names.

## Tests to write first

T1 — `src/features/rca/reliability/reliability-frame.test.tsx` (new; frame alone, `MemoryRouter` at each path)
- `header`: eyebrow "Asset reliability" above the h1 "Bad actors" (and "Recurring causes", "Cause portfolio" on their paths); no other text in the header.
- `tab row`: nav "Reliability analysis pages" holds links "Bad actors", "Recurring causes", "Cause portfolio" in that order with hrefs `/reliability/bad-actors`, `/reliability/causes`, `/reliability/portfolio`; the current one has `aria-current="page"`; no query string is carried.
- `foot strip`: on `/reliability/bad-actors` `reliability-foot-strip` holds the given scope and "Next: Recurring causes →"; on `/reliability/causes` "Next: Cause portfolio →"; on `/reliability/portfolio` no "Next".
- `band folds`: with `matchMedia('(min-width: 640px)')` false, `reliability-band` is one button whose name holds the summary; with it true, the band's fields are shown and no summary button.
- `unit search field`: `UnitSearchField` shows "All units" for `''`; choosing "EXT1 — Extruder1" calls `onChange('<id>')`; choosing "All units" calls `onChange('')`; the combobox is named "Units".
- `rank toggle`: a radio group named "Rank by"; the chosen option is checked; clicking another calls `onChange` with its value.

T2 — `src/features/rca/bad-actors/page21-bad-actors.test.tsx` (new; `BadActorPage` at `/reliability/bad-actors?month=2027-03`, fetch stubbed as in `bad-actor.test.tsx`; `actAs` per test; fixture: the existing `REPORT` — a1 "EXT-1 Extruder" 100 t · 30,000 USD (provisional rate) · 10 · over_threshold 9 h of 8 h; p1 "P-101 Feed pump" 60 t · unvalued · 2 · fired 5 h 30 min of 4 h, critical, fired 21 Mar 13:00 UTC, case c9 — plus `viewSource: 'approved_snapshot'`, a third item `state: 'below'` with `rcaId: null, outcome: 'recommended'`, a fourth `state: 'off'` with `thresholdSeconds: null`)
- `band`: group "Reliability scope" holds the combobox "Review month" (line 1) and, in group "Filters", "Group by" with options "By asset", "By asset and failure mode" and "Top" with "Top 5", "Top 10", "Top 20"; no visible text "Group by", "Rank by", "Top", "Review month" (labels are `sr-only`); no element `bad-actor-controls`.
- `rank toggle in the card head`: radio group "Rank by" inside the card holds "Approved lost quantity" (checked), "Approved value", "Incidents"; clicking "Incidents" sends `rankBy=stops`; no select named "Rank by".
- `one card, one help, no pill`: heading "Top bad actors" has `sr-only`; exactly one `/^About this card: /` button, "About this card: Top bad actors"; no `bad-actor-count`; no `KpiInfo` button "About Top bad actors"; the help dialog (opened) contains "Rolling 90 days:" and "(both included)", "Value basis: Economic impact (the view frozen when the periods were approved)" and the basis sentence; its title is "About top bad actors".
- `warning note`: with `valuationStatus: 'provisional', periods: 30, approvedPeriods: 10, uncoveredPeriods: 20` → `bad-actor-excluded` has `role="status"`, starts "Totals are incomplete:" and contains "20 periods not included because no approved plan covers them"; no "included: No approved"; with every period excluded and no items, the note and "No approved loss or stops in this window." both show; with `valuationStatus: 'approved'` no note.
- `headings carry the unit`: column headers "Approved lost quantity (t)", "Approved value (USD)", "Incidents", "Unplanned downtime", "Bad-actor trigger", "Investigation"; `bad-actor-value` of row 1 reads "30,000.00" with no "USD"; the quantity cell reads "100.00" with no "t"; "(provisional exchange rate)" and "Not valued" still show.
- `asset names`: `bad-actor-asset` text "EXT-1 · Extruder" with an exit glyph (`svg[aria-hidden]`), href contains `assets=a1` and `classes=unplanned`, accessible name "EXT-1 · Extruder: open its unplanned stops of the review window".
- `trigger badges`: `bad-actor-trigger` per row has `data-state`; its `StatusBadge` reads, row by row, "Over the limit" (`data-tone="warning"`, svg glyph), "Triggered" (warning, glyph), "Below the limit" (neutral, no glyph), "Trigger off" (neutral); no element with the `destructive` badge class; row 2's line contains "5 h 30 min of 4 h same-mode downtime (critical asset: limit halved)" and "Fired 21 Mar 16:30" (plant zone); row 4 has no figure line.
- `investigation column`: row 2 (`rcaId` c9) → `event-rca-chip` link `/rca/c9`, no `start-rca` in that row; row 3 (`outcome: 'recommended'`, no case) → `event-rca-chip` is a link to `/rca?tab=recommended` named "Investigation recommended: open the recommendations", with `start-rca` beside it in the Investigation cell, none in the trigger cell.
- `roles`: `actAs('production_accountant')` → no `start-rca`, the recommended chip still a link; `actAs('reliability_engineer')` → `start-rca` on rows without a case.
- `phones`: with `(min-width: 640px)` false, each row is one `StackedCell` (`bad-actor-stacked`) whose lines contain "#1", "EXT-1 · Extruder", "Approved 100.00 t · 30,000.00 USD", "10 incidents", the trigger word and, last, the investigation action.
- `foot strip`: `reliability-foot-strip` contains the window in the short form (fixture `2027-01-01` – `2027-04-01` → "1 Jan – 31 Mar 2027") and "Next: Recurring causes →".
- `states`: error → the message and "Retry", no empty text; loading → skeleton with the band and tab row present.

T3 — `src/features/rca/bad-actors/bad-actor-help.test.ts` (new)
- `parts in order`: What it shows, How the figures fit together, Figures, Bad-actor trigger, Where the rows lead, Downtime › Causes & Pareto › Assets, When figures are missing, Data basis.
- `words`: contains "declared plant it is the production loss event", "a repeat incident counted once", "not shared with overlapping stops", "approved loss lines are not listed by asset", "every open recommendation, not only this asset's"; Data basis contains the old ⓘ sentence word for word and the server basis sentence; `viewSource: 'policy_default'` → "(the policy default)"; no "server", no "slice", no "engine".

T4 — `src/features/rca/bad-actors/bad-actor-qa-retest.test.ts` (extend)
- `reviewWindowText`: `2026-08-02T20:30:00Z` – `2026-10-31T20:30:00Z` in Asia/Tehran → "3 Aug – 31 Oct 2026"; Persian calendar → the Jalali short form.
- `excludedPeriodsNote`: the new words (5 uncovered → "5 periods not included because no approved plan covers them"; mixed → both phrases joined by "; ").
- `assetText`: "EXT-1 · Extruder"; code only → "EXT-1"; neither → "Unknown asset".
- `firedText`: a `firedAt` → "Fired 21 Mar 16:30" (plant zone); null → null.

T5 — `src/features/ux-kit/labels/status-tones.test.ts` (extend, or `ux-kit.test.tsx`)
- `BAD_ACTOR_TRIGGER_TONES`: fired and over_threshold warning, below and off neutral; an unknown state → neutral via `toneOf`.

T6 — `src/features/rca/rca-u2b-components.test.tsx` or a new `event-rca-chip.test.tsx`
- `recommendedHref`: `required` + href → a link with that href, `ExitGlyph`, name "Investigation recommended: open the recommendations"; without it → the plain info chip as today; `linked` unchanged.

T7 — page 15 (Ask S2 = B): `src/features/downtime-analysis/model/page-modes.test.ts` labels `assets: 'Assets'`; `page15-causes.test.tsx` views row texts "Assets", foot strip "Next: Assets →", headings "Downtime by asset"; `bad-actors-help.test.ts` title "About downtime by asset" and the new line contains "Asset reliability › Bad actors is a different list".

## Existing tests and specs to update

| Test | Change |
|---|---|
| `src/features/rca/bad-actors/bad-actor.test.tsx` | `getByLabelText('Rank by')` select → the radio "Incidents" in group "Rank by"; "cleanup" case: no `bad-actor-controls` labels (the band's comboboxes by name instead), no `bad-actor-count`, the help button is "About this card: Top bad actors", the window text is in the help dialog; `bad-actor-excluded` texts follow Ruling 21.4; `columnheader` "Approved value (USD)" (the old assertion that it is absent is reversed, Ruling S7) |
| `src/features/rca/bad-actors/bad-actor-table.test.tsx` | `bad-actor-value` "4,200.00" (no "USD"); "28.00" (no " t"); the region stays focusable (`scrollable`) |
| `src/features/rca/bad-actors/bad-actor-qa-retest.test.ts` | see T4 (words of `excludedPeriodsNote`) |
| `src/features/rca/start-rca.test.tsx` | the bad-actor prefill reads "… with 10 incidents" (Ask 21-1) |
| `src/features/rca/rca-u2b-model.test.ts` | `rcaStateOfTrigger` unchanged; run it |
| `src/features/auth/page-names.test.ts`, `navigation-items.test.ts`, `src/app/routes/route-gates.test.tsx` | unchanged (h1, menu, gate); run them |
| `src/features/analysis-navigation/analysis-page-flows.test.tsx` (line 128) | link "Assets / bad actors" → "Assets" (Ask S2) |
| `src/features/downtime-analysis/downtime-cleanup.test.tsx` (line 217) | "About this card: Asset bad actors" → "About this card: Downtime by asset" (Ask S2) |
| `e2e/downtime-analysis-an01.spec.ts` (line 81) | "About Asset bad actors" → "About this card: Downtime by asset" (runs on its own fixture world; not run on the shared plant without the owner's go) |

## Shared pieces reused (never copied)

`AnalysisPageNav`, `PageBand`, `PageFootStrip`, `ObjectSearchSelect` (single mode), `BandSelect`, `ReportCard` (`help`, `titleHidden`, `actions`), `CardHelp` / `CardHelpContent`, `WarningNote`, `StatusBadge` + `toneIcon` + `toneOf`, `DataTable` + `StackedCell` + `useMediaQuery`, `ExitGlyph`, `DurationText`, `NumberText`, `formatShortDateRange`, `formatShortDateTime`, `valueBasisLabel`, `basisSentence`, `PlantMonthInput`, `StartRcaLink flat`, `EventRcaChip`, `DataState` / `dataStateOf`, `RELIABILITY_LOOK`, `useFailureDictionary`.

Shared changes, said once (owner rule "change everywhere and say so"):
- `EventRcaChip`: opt-in `recommendedHref`; its other callers (loss lines, drill lists, the event page) are unchanged.
- `status-tones.ts`: one more map; no existing map changes.
- Page 15: one view label, one hidden title, two help strings (Ask S2).

## Out of scope — backend, another page or the owner (flagged, not built)

- **Basis sentence wording** (`bad-actor-v2.service.ts` `BASIS`): "attributed to the asset (and failure mode) of their cause stop" → "cause event"; on a declared plant the cause event is the production loss event. Until then the help says it right and the sentence stays word for word.
- **"Not approved yet" count**: `excludedPeriodsNote` subtracts `periods − approvedPeriods − uncoveredPeriods` in the browser; the report should send `waitingPeriods` (rca-sme invariant 20).
- **Trigger figure vs firing (data check on HDPE-TRAIN)**: "Triggered" with "2 h 55 min of 8 h". The firing is the latest cumulative firing on an event that started in the window; the figure is today's largest same-mode unplanned downtime. Confirm with a read-only query why they differ (recoded or retracted stops, a policy change, a critical-asset halving) before the help's sentence is final.
- **The firing's event** is not in the report, so "Investigation recommended" opens every open recommendation, not this one; sending `eventId` would let it open the event's recommendation panel.
- **Approved loss lines by asset**: no list filters loss lines by asset (`lossEventsLink` has no asset filter); the quantity and value drill would need one (pla-sme D1).
- **A Units field on Bad actors**: the API takes `unitIds`; the page does not offer it (Ruling S4). The owner may add it.
- **Event RCA chip tone** (rca K1: `required` info here, warning in the Event Hub): pages 29 / 30.
- **Files left without callers after pages 21–23** (not deleted without the owner's go): `src/features/rca/components/select-field.tsx`, `unit-field.tsx` and `unit-field.test.tsx`.
- **Records outside this folder at the records step**: `word-changes.md` (table below), `changes-tracker.md`, the `page-order.md` tick, `.claude/Skills/rca-sme/references/page-checks.md` §21 (trigger tones, the Investigation column, "Incidents"), and `plans/DECISIONS.md` for Asks S1, S2, 21-1 and 21-2 once answered.
- **Live captures and plant e2e**: on the :8071 preview with existing data; no seeding and no full-plant e2e without the owner's go (CLAUDE.md).

## Close

- [ ] Lint, typecheck, build. Unit tests by folder: `rca/reliability`, `rca/bad-actors`, `rca` (start-rca, u2b), `ux-kit` (status tones, card-help, data-table, band), `auth` (page names, navigation), `app/routes` (gates), `downtime-analysis` (page-modes, page15, cleanup, help), `analysis-navigation`.
- [ ] Screenshots on the :8071 preview, HDPE-TRAIN (declared) and the demo plant (computed):
  - as admin, reza, farid, sara, leila, neda and omid (No access);
  - by asset and by asset and failure mode; each rank; Top 20; a month with every period approved and one with periods left out; the help;
  - widths 1440 / 1000 / 768 / 390, day and night; no sideways scroll of the page.
- [ ] Records — `word-changes.md`:

  | Where | Was | Now |
  |---|---|---|
  | Header | "Bad actors" | eyebrow "Asset reliability", title "Bad actors" |
  | Filters | "Group by: Asset / Asset and failure mode", "Top: 5", "Review month" (labels above) | "By asset" / "By asset and failure mode", "Top 5", the month (labels for screen readers) |
  | Rank by | select "Approved lost quantity / Approved value / Stops" | toggle "Approved lost quantity · Approved value · Incidents" |
  | Card | "Top bad actors ⓘ (1)" | heading for screen readers; one help button |
  | Note | "41 periods not included: No approved plan covers these periods." | "Totals are incomplete: 41 periods not included because no approved plan covers them." |
  | Headings | "Approved lost quantity", "Approved value", "Stops", "Bad-actor trigger" | "Approved lost quantity (t)", "Approved value (USD)", "Incidents", "Bad-actor trigger", "Investigation" |
  | Asset | "EXT1-Main Main drive and gearbox" | "EXT1-Main · Main drive and gearbox" |
  | Trigger | "Bad actor (triggered)", "Over the bad-actor limit" | "Triggered", "Over the limit"; "Fired 9 Nov 14:20" |
  | Window | "Rolling 90 days: 2026-09-02 – 2026-11-30 (both included)" | foot strip "2 Sep – 30 Nov 2026" |
  | Prefill | "… with 8 stops" | "… with 8 incidents" |
  | Page 15 | "Assets / bad actors", "Asset bad actors" | "Assets", "Downtime by asset" |

- [ ] A `changes-tracker.md` entry; the `page-order.md` tick for page 21; a local commit on `feat/forge-redesign`.
- [ ] Post-build UI review (D15) recorded in `docs/theme/redesign/ui-review/page-21.md`.
