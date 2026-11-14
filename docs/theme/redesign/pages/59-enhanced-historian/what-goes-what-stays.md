# Page 59 — Enhanced historian (`/enhanced-historian`): what goes, what stays

Proposal, 14 Nov 2026. **Propose and STOP** (owner D23). Every owner-level choice is an **Ask** with a Recommended answer (list at the end); my own layout and wording calls are **Rulings**. Nothing is built.

- Sample: `sample.html`. Parameters: `?w=390` (phone width), `&state=empty` (no signal chosen: HDPE-TRAIN as captured) / `none` (no signal defined) / `error` / `long` (a period over 31 days), `&help=trend | samples`, `&theme=night`.
- SME & functional check: `sme-check.md`. Build list: `build-tasks.md`.

Figures: the before capture shows the page with no signal chosen (`evidence/pages/59-enhanced-historian/before/1440-day.png`, admin): "Choose a signal", "Add to trend" disabled, From 2026-11-13, To 2026-11-14, and "Choose one or more signals to trend.". `&state=empty` draws it. The trend, the samples and the signal names in the default sample are illustrative (an extruder throughput rate in t/h, with one gap in the samples). No figure was read from the app or the API for this proposal.

## What is there today (code)

Code:
- `src/features/integration-console/historian/historian-page.tsx` (`HistorianPage`: its own `canViewAnalysis` gate; `HistorianContent`; `TREND_INFO`; `download`);
- `signal-picker.tsx` (labelled "Signal" select + "Add to trend" + `DisabledReason`), `chosen-signals.tsx` (removable chips), `samples-table.tsx`, `trend-chart.tsx` (lazy Recharts, step lines, `hsl(var(--chart-1…5))`), `historian-model.ts` (`MAX_TREND_SIGNALS` 5, `MAX_TREND_DAYS` 31, `MAX_DRAWN_POINTS` 2000, `trendPoints`, `sampleDisplayValue`, `samplesCsv`, `tooLong`), `use-historian-params.ts`;
- shared: `components/integration-card.tsx`, `filter-field.tsx`, `native-select.tsx`, `ux-kit/date-inputs` (`DateRangeInput`), `ux-kit/chart-figure.tsx`, `ux-kit/data-table` (client pager of 20);
- route: `src/app/routes/integration.tsx` (`requires: 'canReachIntegration'` = SuperAdmin only, owner 18 Oct 2026); sidebar "Enhanced historian" under Integration (SuperAdmin). The connection page's Signals tab links each signal here (`historianPath`).

Server: `POST /v2/signals/{id}/preview` (read only; every plant member may call it) returns the stored samples of the window (newest revision of each, boundary neighbours marked `inWindow: false`), at most 31 days per request. `GET /v2/signals` returns the catalog (pages of 200, all read).

| Region | Controls and content |
|---|---|
| Header | h1 "Enhanced historian"; right: "Export CSV" (outline, export icon), only while at least one series has loaded |
| Card "Trend" | h2 + ⓘ ("Stored samples of up to 5 signals your connections deliver, over at most 31 days, on the plant clock. Signals are defined on a connection under Connectivity."). Filter row: labelled "Signal" native select ("Choose a signal" / "Loading…"; current signals not yet chosen; disabled at five), "Add to trend" (outline; disabled with no choice; at five it says "At most 5 signals per trend." under it), Period: "From" and "To" text dates with calendar buttons (last 24 h by default). `?signal=` repeated, `?from=`, `?to=`. Chosen signals as chips with "Remove <name>". "Choose a period of at most 31 days." (red text). A failed series shows `FriendlyErrorAlert` (no Retry). Empty: "Choose one or more signals to trend.", or "No signals are defined yet. Integration administrators define them on a connection under Connectivity." Loading. Chart: step lines per signal, legend, tooltip with date and time, a time axis (dates above two days), at most 2000 drawn points per series (thinned by stride), numeric samples only; caption "Step trend of the stored samples of 2 signals (…) on the plant clock." |
| Card "Samples" | Only when a series has loaded. h2 + ⓘ ("Stored samples in the period (newest revision of each), 20 per page. Export CSV carries every sample with UTC times."). With more than one series, a labelled "Samples of" select. Table (caption "Samples of <name>"): Time ("2026-11-13 10:05") · Value (unit in the heading, 2 decimals, or the state name, or "—") · Quality · Revisions; 20 per page with the pager. Empty "No samples" / "Nothing was stored for this signal in the period." |
| Export | `signal-samples.csv`: `signal, observed_at_utc, value, state, quality, revisions`, every sample in the window, values as stored |
| Page gate | Inside the page, `canViewAnalysis` (operators refused); the route gate (SuperAdmin) refuses everyone else first |
| No plant chosen | "Choose a plant to see its signals." |

Seen in the before captures (HDPE-TRAIN):
- 1440 and 1000 (admin, day and night): the Trend card with the filter row on one line, and the empty text.
- **390 (admin, day and night): the page scrolls sideways.** The captures are 397 px wide (`results.json`: `sideways: true`); the "To" field's calendar button overflows the card.
- reza, sara, leila, farid, neda, omid: "No access · Your roles in this plant do not include Enhanced historian.", no eyebrow.
- Demo plant: the manager persona is refused at 1440 and 390.

### By role (code read; the captures confirm the six personas)

- **admin (SuperAdmin):** the whole page.
- **reza, sara, leila, farid, neda:** refused by the route gate, although the page's own gate (`canViewAnalysis`) and its doc comment were written for them, and the server lets every plant member read samples (Ask 59.1).
- **omid (operator):** refused by both gates.
- No money on the page.
- Plants: nothing depends on the accounting mode. The signals are whatever each plant's connections deliver (HDPE-TRAIN: MQTT measurement signals; the demo plant: no SuperAdmin shot).

### Items hidden today

- **Gaps in the samples.** A step line runs flat across a period without samples, so a feed outage reads as a steady value (Ask 59.2).
- **Sample quality on the chart.** Bad or substituted samples are drawn like good ones; only the table names the quality.
- **State signals** (machine state) are not drawn: only numeric samples are; their states appear only in the table.
- **Thinning.** Above 2000 samples the line is thinned for drawing; this is said only in a code comment.
- **Boundary neighbours** sent with the window are left out of the chart, the table and the export: not said.
- **The export's time zone** (UTC): said only in the Samples ⓘ, which is not there until a series loads.

### Repetitive text

- "Signal" label over a select whose first option reads "Choose a signal".
- The chosen signals as chips, again in the chart legend, again in the "Samples of" select.
- "Trend" as a card title on a page whose only figure is the trend.

### Defects found while reading

1. "Export CSV" sits in the header (owner header rule), and it is hidden rather than disabled with a reason.
2. The filters sit inside the Trend card with labels above them (owner band rule: scope before the figures, controls named by their options).
3. Two ⓘ (D10).
4. At 390 the page scrolls sideways (X16; before `390-day.png`, `390-night.png`).
5. A failed series shows an error without Retry (§13 rule 12).
6. The 31-day message is red text, and the date fields get no danger border (X24).
7. Sample times are in the entry form "2026-11-13 10:05" and drop the seconds, so samples a few seconds apart read the same.
8. The empty text names "Integration administrators", who cannot open the page.
9. The refusal page has no eyebrow.
10. The page's own `canViewAnalysis` gate, its doc comment and its test ("matches the menu: canViewAnalysis") disagree with the route gate (SuperAdmin only).

## What goes

| # | Thing | Where its content goes |
|---|---|---|
| 1 | "Export CSV" in the header | The band's far end (ruling 3) |
| 2 | Labels "Signal", "From", "To" above the controls | Accessible names; the controls are named by their options and dates (ruling 2) |
| 2 | "Add to trend" and the chips | The band's signal search field with tick boxes (at most five): ticked signals are the trend, unticking removes one (ruling 2) |
| 3 | The two ⓘ | One help button per card (ruling 6) |

## What moves or changes look

| # | Thing | From → to |
|---|---|---|
| 1 | Header | h1 + Export → eyebrow "Integration" + "Enhanced historian" (ruling 1) |
| 2 | Filters | Inside the Trend card → the band: signals, period; Export at its end; one summary button below 640 px (rulings 2, 3) |
| 3 | 31-day limit | Red text → danger border on the dates and the message under the band (ruling 4) |
| 4 | Cards | `IntegrationCard` + ⓘ → report cards "Trend" and "Samples", one help each (rulings 5, 6) |
| 5 | "Samples of" | Labelled select → unlabelled, in the Samples card head (ruling 7) |
| 6 | Times | "2026-11-13 10:05" → "13 Nov 10:05:12" (ruling 8) |
| 7 | Error | Alert without Retry → error with Retry (ruling 9) |
| 8 | Phones | Sideways scroll → band sheet, full-width chart, stacked samples (ruling 10) |
| 9 | Empty texts | Name integration administrators → follow Ask 59.1 (ruling 11) |
| 10 | Gaps | A flat step across missing samples → the line breaks at gaps (**Ask 59.2**, ruling 12) |
| 11 | Refusal | Title only → eyebrow + title (ruling 13) |

## What stays

- The route, the route gate (Ask 59.1 (a)), the page width (wide), the URL keys `signal` (repeated, up to five), `from`, `to`, and the default last 24 hours; the links from a connection's Signals tab.
- The catalog request (all pages) and the per-signal preview requests and their query keys; the five-signal and 31-day limits; thinning to 2000 drawn points (display only); every sample in the table and the export.
- The chart's design (D4-C): step lines, series colours from the chart tokens, legend, tooltip, time scale (dates above two days), the caption.
- The Samples table's columns (Time · Value with its unit · Quality · Revisions), 2 decimals with separators, state names, "—", the client pager of 20, its empty text.
- The CSV's name, columns, UTC times and stored values.
- The empty and loading states' words, apart from ruling 11.
- Sizes and density (D2-2): 36 px band controls, compact rows.
- Test ids: `historian`, `historian-filters` (on the band), `trend-signal` (on the signals field), `trend-add` (gone with the chips; see `build-tasks.md`), `trend-export`, `trend-samples`, `historian-trend-chart`, `signal-picker` (gone with the select).

## Asks for the owner (Recommended answers marked)

1. **Ask 59.1 (owner): The historian opens for SuperAdmin only (owner 18 Oct 2026). The page itself was written for every analysis reader (its own gate is `canViewAnalysis`), and the server lets every plant member read signal samples. Who should open it?** — Options: (a) SuperAdmin only, as today; the page's own gate, comment and test are aligned to say so, and the empty text says "A SuperAdmin defines them on a connection under Connectivity."; (b) every analysis reader (reza, sara, leila, farid, neda; not operators), read only, with the sidebar entry for them; (c) engineers and managers only (production engineer, reliability engineer, manager approver), which needs a new capability set. — **Recommended: (a).** — Why: the owner set least privilege for the whole Integration section on 18 Oct 2026. Signals are raw source samples, not the approved actuals (pla-sme: one approved source per boundary), and a reader may take a raw counter for the accounted output. Reversing that decision is a one-line gate change if the owner wants engineers to use trends as RCA evidence. — Cost if wrong: with (a), farid or leila ask a SuperAdmin for a trend link when investigating a stop; (b) is two lines (route gate and menu capability).
2. **Ask 59.2 (owner): The step line runs flat across periods without samples, so a feed outage looks like a steady value. Break the line at gaps?** — Options: (a) yes: where two consecutive samples are further apart than the signal's "Longest gap bridged" (its stored `maxGapSeconds`), the line breaks; the tooltip at the break reads "No samples 10:05 – 11:30"; the help says so. This is display only: no value is computed and every sample stays in the table and the export. (b) No, as today; the help says the line holds the last value across gaps. — **Recommended: (a).** — Why: design system §13 rule 11 (never fill gaps) and downtime-sme invariant 13 (a missing bucket is never drawn as a value). The signal already states how long a gap may be bridged, and an MQTT outage must not look like a steady process. The owner reserves chart changes (D4-C), so the decision is theirs. — Cost if wrong: one rule in the chart's point builder and one help sentence.

## Rulings

1. **Ruling: the header is the eyebrow "Integration" and the title "Enhanced historian"; no action.** — Owner header rule; defect 1. — Cost if wrong: one heading.
2. **Ruling: an analysis band (`PageBand label="Trend scope"`) on one line:**
   - The signals search field (`ObjectSearchSelect` multi, accessible name "Signals"): "Choose signals" when none is ticked, "EXT1 throughput" with one, "2 signals" with more; current signals only; it gets an opt-in `max` (5) whose reason "At most 5 signals per trend." shows in the list.
   - Then the period: the shared plant-format From and To fields, unlabelled, with accessible names "From" and "To" (`DateRangeInput` as today).
   - The URL keys are unchanged.
   - "Add to trend", the chips and the visible labels go; ticking adds and unticking removes.
   - Below 640 px the band folds into its summary ("2 signals · 13 Nov 10:00 – 14 Nov 10:00") with the controls in a sheet.
   - Rationale: owner band rule (scope before the figures, a search field, controls named by their options); X2; defects 2 and 4. — Cost if wrong: the select, Add button and chips come back.
3. **Ruling: "Export CSV" sits at the band's far end (outline, export icon). With no series loaded it is disabled, with the reason "Choose a signal first." beside it. The file is unchanged.** — Page 2 precedent (export at the band end, reason given); owner rule (disabled buttons say why); defect 1. — Cost if wrong: the button moves back.
4. **Ruling: a period over 31 days marks both date fields with the danger border (X24) and shows "Choose a period of at most 31 days." under the band (`role="alert"`). No request is sent, as today.** — X24; defect 6. — Cost if wrong: none.
5. **Ruling: two report cards (X20): "Trend" (the chart, or its empty, loading or error state) and "Samples" (only once a series has loaded), each with one help button.** — X20; D10. "Trend" stays as a title: it tells the two cards apart, and the help buttons are named by their titles. — Cost if wrong: none.
6. **Ruling: one help button per card:**
   - "About the trend": today's ⓘ, "on the plant clock" kept; how lines are drawn (each line steps to the next stored sample; with Ask 59.2 (a) it breaks where the gap is longer than the signal's longest bridged gap); above 2000 samples per signal the line is thinned for drawing only, and every sample stays in the table and the export; state signals are not drawn, and the Samples table names their states; samples of every quality are drawn, and the table names each quality; where signals come from (a connection's Signals tab, defined by a SuperAdmin under Ask 59.1 (a)).
   - "About the samples": today's ⓘ word for word; Quality and Revisions explained; boundary samples sent just outside the period are left out; the export's columns and UTC times.
   - No "server" or code names. — D10; hidden items. — Cost if wrong: long dialogs.
7. **Ruling: with more than one series, the Samples card head holds the "Samples of" select, unlabelled, named by the chosen signal ("EXT1 throughput"), accessible name "Samples of".** — Owner rule (dropdowns named by their options); actions and controls in the card head (X20). — Cost if wrong: one label.
8. **Ruling: sample times read in the short plant form with seconds ("13 Nov 10:05:12"; the year only outside the current plant year), because a historian's samples can be seconds apart. The tooltip keeps its date and time; the zone is named once, in the shell; the export stays UTC.** — Owner date rule, with seconds kept because the samples need them; defect 7. — Cost if wrong: two characters.
9. **Ruling: a failed series shows the error with "Retry" (refetching the failed series only) in the Trend card. The other series stay drawn, and the empty text is never shown with it.** — §13 rule 12; defect 5. — Cost if wrong: none.
10. **Ruling: below 640 px the band folds (ruling 2), the chart takes the card's full width at its height, and the Samples table (four columns) stacks (`StackedCell`): line 1 the time and the value with its unit, line 2 the quality and "1 revision". Nothing scrolls sideways at 390.** — X16; defect 4. — Cost if wrong: none.
11. **Ruling (with Ask 59.1 (a)): the no-signal text reads "No signals are defined yet. A SuperAdmin defines them on a connection under Connectivity."; "Choose one or more signals to trend." stays.** — Defect 8. — Cost if wrong: see Ask 59.1.
12. **Ruling (with Ask 59.2 (a)): the chart's point builder starts a new line segment where two consecutive drawn samples of a signal are further apart than its `maxGapSeconds`, and the tooltip names the gap. Thinning never bridges a gap. Colours, line type, axis and legend are unchanged.** — See Ask 59.2. — Cost if wrong: see Ask 59.2.
13. **Ruling: the refusal shows the eyebrow "Integration" and the title, with words unchanged (route `gateEyebrow`, page 56 ruling 15). With Ask 59.1 (a), the page's own `canViewAnalysis` gate stays in code as a second line of defence; its doc comment and its test's name say the route gate decides.** — UI review 9.17; defects 9, 10. — Cost if wrong: none.
14. **Ruling: no tabs, no views row, no foot strip.** — One question: what did these signals do over this period. — Cost if wrong: none.
15. **Ruling: `ObjectSearchSelect` gets an opt-in `max` with its reason text. No other caller passes it, and its other behaviour is unchanged.** — Owner rule "change everywhere and say so". — Cost if wrong: one prop.
