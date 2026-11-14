# Build tasks — page 59 (Enhanced historian, `/enhanced-historian`)

**This list assumes the Recommended answer to every Ask** in `what-goes-what-stays.md`:
- Ask 59.1 (a): SuperAdmin only, the page's own gate and words aligned.
- Ask 59.2 (a): the line breaks at gaps longer than the signal's longest bridged gap.

With those answers, rulings 1–15 and the SME check (`sme-check.md`) are the build. There is no backend change.
- If Ask 59.1 is (b), change the route's `requires` to `canViewAnalysis` and the menu entry's capability; the empty text then reads "Signals are defined on a connection under Connectivity.". If it is (c), add a capability set first (its own task, with the server's preview staying open to every member).
- If Ask 59.2 is (b), drop H5 and T1 `gaps`, and the help says the line holds the last value across gaps.

Rules:
- Test first.
- Files ≤ 400 lines (hard stop 500); components ≤ 150 lines; functions ≤ 40 lines with ≤ 4 parameters.
- Tokens only; the chart keeps its design (D4-C) apart from Ask 59.2.
- Nothing is added or removed beyond the rulings and the answered Asks.
- No business number in the browser: gaps compare stored timestamps with the stored `maxGapSeconds` for drawing only; thinning stays display only.
- The catalog and preview requests and their query keys, the URL keys (`signal`, `from`, `to`) and the CSV stay as they are.
- Run Vitest from `D:/` (uppercase), by folder.
- No file is deleted. `chosen-signals.tsx` and `signal-picker.tsx` lose their callers and go on the clean-up list, which needs the owner's go.

## Depends on

- Page 56: C1 (`IntegrationCard` → `Section framed` + `help`) and C32 (gate eyebrows).
- Shared: `PageBand` (`summary`), `ObjectSearchSelect` (multi; opt-in `max`, H1), `DateRangeInput`, `StackedCell`, `DisabledReason`, `useMediaQuery`, `ChartFigure`, `DataTable`.

## Files to change

| # | File | Lines now → est. | Change |
|---|---|---:|---|
| H1 | `src/features/ux-kit/band/object-search-select.tsx` (+ `use-object-search.ts`) | — → +~15 | Opt-in `max?: { count: number; reason: string }` (multi mode): once `count` are ticked, the others are disabled and the list shows the reason; no other caller passes it (ruling 15) |
| H2 | `historian/historian-band.tsx` (new) | — → ~70 | `PageBand label="Trend scope" summary=…`: `ObjectSearchSelect` multi `label="Signals" allLabel="Choose signals" manyLabel={(n) => \`${n} signals\`}` over current signals, `max={{ count: 5, reason: 'At most 5 signals per trend.' }}`, `testId="trend-signal"`; `DateRangeInput` without visible labels (`aria-label` From / To), danger border when `tooLong`; end: "Export CSV" (`trend-export`) or disabled with `DisabledReason` "Choose a signal first."; the 31-day alert under the band (rulings 2–4) |
| H3 | `historian/historian-page.tsx` | 110 → ~95 | `PageHeader eyebrow="Integration" title="Enhanced historian"` without actions; band H2; cards "Trend" and "Samples" with `help` (H6); error with Retry per failed series; empty texts of ruling 11; the doc comment says the route gate decides (rulings 1, 5, 9, 11, 13) |
| H4 | `historian/samples-table.tsx` | 50 → ~70 | "Samples of" as an unlabelled select in the card head (passed up as `actions`); times "13 Nov 10:05:12"; stacked columns below 640 px (rulings 7, 8, 10) |
| H5 | `historian/historian-model.ts` | 77 → ~100 | `trendSegments(samples, maxGapSeconds, max)`: numeric in-window samples split where consecutive gaps exceed `maxGapSeconds`, each segment thinned without bridging a gap; the gap list for the tooltip (ruling 12) |
| H6 | `historian/historian-help.ts` (new) | — → ~60 | `trendHelp()`, `samplesHelp()` → `CardHelpContent` with the parts of ruling 6; today's ⓘ words kept |
| H7 | `historian/trend-chart.tsx` | 49 → ~60 | One `<Line>` per segment of a signal (same colour and name; the legend shows each signal once); tooltip names a gap "No samples 10:05 – 11:30"; nothing else changes |
| H8 | `src/app/routes/integration.tsx` | — | `gateEyebrow: 'Integration'` (page 56 C32) |

Every touched component stays under 150 lines.

## Tests to write first

T1 — `src/features/integration-console/historian/page59-historian.test.tsx` (new; set up like `historian-page.test.tsx`: `actAs('SuperAdmin')`, stubbed fetch; fixtures: three current signals, one with `maxGapSeconds: 600`; preview samples every 60 s with one 85-minute gap; a quality `bad` sample; a state signal)
- `header`: the eyebrow "Integration" and the h1 "Enhanced historian"; no button in the header.
- `band`: a group "Trend scope" holding a combobox named "Signals" reading "Choose signals", and fields named "From" and "To" showing the default 24-hour dates; no visible label "Signal"; no button "Add to trend".
- `choose up to five`: ticking two signals writes two `signal` keys to the URL and the field reads "2 signals"; with five ticked, the others are disabled and the list shows "At most 5 signals per trend.".
- `export`: with nothing chosen, "Export CSV" is disabled and described by "Choose a signal first."; once a series loads it is enabled and downloads the unchanged CSV (`signal,observed_at_utc,…`).
- `31 days`: a 40-day period sets the danger border on both date fields, shows the alert "Choose a period of at most 31 days.", and sends no preview request.
- `one help per card`: "About this card: Trend" and, once loaded, "About this card: Samples"; the trend help mentions thinning, state signals and gaps; no "server".
- `samples`: the Samples card head holds a combobox named "Samples of"; the first row's time reads "13 Nov 10:05:12" (Asia/Tehran fixture); the Value heading carries the unit.
- `gaps`: `trendSegments` returns two segments for the 85-minute gap with `maxGapSeconds` 600, and one for a 5-minute gap; no segment joins across a gap after thinning.
- `error`: a failed series shows its error with "Retry"; the other series stay drawn; no empty text.
- `phone`: with `(min-width: 640px)` false, the band is one summary button ("2 signals · …") and the samples table has one column.
- `empty texts`: an empty catalog reads "No signals are defined yet. A SuperAdmin defines them on a connection under Connectivity.".

T2 — `src/features/ux-kit/band/object-search-select.test.tsx` (extend)
- `max`: at the limit the unticked options are disabled and the reason is shown; without `max` nothing changes.

T3 — `src/app/routes/route-gates.test.tsx` (extend)
- farid at `/enhanced-historian` gets the gate with the eyebrow "Integration", one heading "Enhanced historian", no breadcrumb.

## Existing tests and e2e specs to update

| Test | Change |
|---|---|
| `historian/historian-page.test.tsx` | describe "… (matches the menu: canViewAnalysis)" → "… (the route gate decides; the page keeps its own analysis gate)"; "refuses an operator …" unchanged; "cleanup: no header description; Trend card with ⓘ; Signal, Add and the compact From / To on one h-9 row" → the band's signals field and dates, help button |
| `connectivity-cleanup.test.tsx` "historian picker: the full-trend reason sits under Add to trend" | → the field's `max` reason in the list |
| `integration-console-qa-fixes.test.ts` L25 | Unchanged (2 decimals, state names); run it |
| `e2e/personas/*` and `e2e/a11y.spec.ts` touching `/enhanced-historian` | Field and button names. Run only with the owner's go on the shared plant |

## Shared pieces reused (no copies)

`PageBand`, `ObjectSearchSelect` (opt-in `max`), `DateRangeInput`, `IntegrationCard` (page 56 C1), `CardHelp`, `DisabledReason`, `StackedCell`, `DataTable`, `ChartFigure`, `useMediaQuery`, `useHistorianParams` (unchanged), `samplesCsv`, `sampleDisplayValue`.

Shared change, said once: `ObjectSearchSelect` gains the opt-in `max`; no other page passes it.

## Out of scope — needs the backend, another page or the owner (flagged, not built)

- **No backend change.**
- **Marking bad-quality samples on the chart**: a chart change not asked; the table names each quality.
- **Drawing state signals** (a state lane): a chart addition, not proposed.
- **Who opens the page** beyond SuperAdmin: Ask 59.1 (b) / (c), not assumed.
- **Clean-up after the section** (owner's go): `chosen-signals.tsx`, `signal-picker.tsx`.
- **Records** at the records step: `word-changes.md`, `changes-tracker.md`, the `page-order-rest.md` tick.
- **Live captures with a trend** need a signal with stored samples in the window on HDPE-TRAIN (the before capture chose none). If none has samples, tests prove the drawn states. No seeding without the owner's go.

## Close

- [ ] Lint, typecheck, build. Unit tests by folder: `integration-console/historian`, `ux-kit/band`, `app/routes`, plus `integration-console` root (cleanup and QA fixes).
- [ ] Screenshots on the :8071 preview, HDPE-TRAIN:
  - admin at 1440 / 1000 / 390, day and night: the empty state, and one signal trended if stored samples exist;
  - the phone sheet open;
  - both help dialogs;
  - reza, sara, leila, farid, neda and omid at 1440 (the refusal with the eyebrow).
- [ ] **No sideways scroll at 390** (the before captures are 397 px wide).
- [ ] Records:

  | Where | Was | Now |
  |---|---|---|
  | Header | "Enhanced historian" + "Export CSV" | eyebrow "Integration", title; "Export CSV" at the band end, "Choose a signal first." when disabled |
  | Signals | label "Signal", select, "Add to trend", chips | band field "Choose signals" / "2 signals", tick boxes, "At most 5 signals per trend." |
  | Period | labels "From", "To" | unlabelled dates (accessible names kept) |
  | Times | "2026-11-13 10:05" | "13 Nov 10:05:12" |
  | Empty text | "… Integration administrators define them on a connection under Connectivity." | "… A SuperAdmin defines them on a connection under Connectivity." |
  | Chart | flat step across missing samples | line breaks at gaps, "No samples 10:05 – 11:30" (Ask 59.2) |

- [ ] A `changes-tracker.md` entry; a local commit on `feat/forge-redesign`.
