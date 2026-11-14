# Post-build UI review: page 59, Enhanced historian (owner D15)

| Field | Value |
|---|---|
| Date | 2026-11-15 |
| Build | Built on `redesign/rest-integration` after pages 56–58 as `b070f068`. No backend change, no OpenAPI change and no migration. Merged on `feat/forge-redesign` as `29b632cf` (changes-tracker.md). Shared part it changed: `ObjectSearchSelect` gained the opt-in `max`. |
| Evidence | `evidence/pages/59-enhanced-historian/`:<br>- `after/`: admin at 1440, 1000 and 390, day and night, with no signal chosen;<br>- refusals `role-reza.png`, `role-sara.png`, `role-leila.png`, `role-farid.png`, `role-omid.png`;<br>- `before/`: the same set, plus `role-neda.png`.<br>`evidence/pages-demo/59-enhanced-historian/after-demo/` and `before-demo/`: the demo manager refused at 1440 and 390.<br>Capture notes: `sideways: false` everywhere. Image widths: after 390 shots are 390 px, before 390 shots are 397 px.<br>Code read: `historian/historian-band.tsx`, `use-historian-params.ts`, `ux-kit/date-inputs/date-range-input.tsx`. |
| Answer to D15 | Nothing is congested. The page reads in order:<br>- the eyebrow "Integration" and the title;<br>- one "Trend scope" band: "Choose signals", the two date fields, and "Export CSV" at the far end, disabled with "Choose a signal first." beside it;<br>- one framed Trend card with one help and the empty text.<br>"Add to trend", the chips and the labels are gone. Nothing needs a tab, view, sub-page or dialog. **The sideways scroll at 390 is gone, as far as the shots can show.** The old 390 shots are 397 px wide, with the To field's calendar button cut at the edge. The new ones are 390 px wide in day and night, with the band folded into "No signal chosen · 14 Nov 00:27 – 15 Nov 00:27", and the capture notes record `sideways: false`. That was proven only for the empty page. A trended signal, the stacked samples and the open sheet were not captured (59.2). One real fault: the date fields say "2026-11-14" and "2026-11-15", while the period is the last 24 hours from 00:27, as the phone summary says (59.1). Every non-admin role is refused under the "Integration" eyebrow, as the owner's SuperAdmin-only answer says (Ask 59.1 (a)). |

## Findings

| # | Finding | Evidence | Severity | Decision | Outcome |
|---|---|---|---|---|---|
| 59.1 | **The band and its own summary state different periods.**<br>- At 1440 and 1000 the fields read "2026-11-14" and "2026-11-15", which reads as two whole days.<br>- At 390 the summary of the same band reads "14 Nov 00:27 – 15 Nov 00:27": the default last 24 hours, minute-stable.<br>The date fields are date-only (`DateRangeInput`, default `mode="date"`), so they cannot show the times the request uses. The chart's axis would start at 00:27 under fields that say 14 Nov. The before page had the same date-only fields, but the new fold summary now shows the contradiction on screen. | after/1440-day.png, 1000-day.png against 390-day.png; `historian/historian-band.tsx`, `use-historian-params.ts` ("defaults to the last 24 hours") | medium | The fields show what the request uses. Use the shared plant-format date and time fields (`DateRangeInput mode="datetime"`, as on Plan form and Source status rules), so From reads "2026-11-14" "00:27" and To reads "2026-11-15" "00:27", the same period as the summary. The band has room at 1000 and 1440, and it folds at 390. The default and the URL keys are unchanged. File: `historian/historian-band.tsx`. Test: `page59-historian.test.tsx` › band. The From field shows the default start's time, and the folded summary equals the fields. | Open (fix round). |
| 59.2 | No signal was trended. The empty text is "Choose one or more signals to trend.", not "No signals are defined yet", so the plant has signals. These are proven by tests only:<br>- the chart;<br>- the line breaking at long gaps and its "No samples …" tooltip (Ask 59.2);<br>- the Samples card with "Samples of" in its head, and times with seconds;<br>- the stacked samples table at 390;<br>- the five-signal cap and its reason;<br>- the 31-day danger border and alert;<br>- Export enabled;<br>- both helps;<br>- a failed series with Retry;<br>- the phone sheet open.<br>"No sideways scroll at 390" is therefore confirmed only for the folded empty page. | after/ (empty only); page 59 report, "Screenshot states" and concern 1 | medium | Recapture on HDPE-TRAIN as admin:<br>- a current signal with stored samples, for example `EXT1-Throughput`, the signal page 58 names, over a day where its Signals preview on page 56 lists samples;<br>- at 1440, 1000 and 390, day and night, with the sheet open at 390 and both helps;<br>- a period with a pause in samples longer than the signal's longest bridged gap, for the gap break;<br>- a 40-day period, for the alert.<br>No new data is needed if such samples exist. If none exist, seeding them needs the owner's go. Until then: `page59-historian.test.tsx` (gaps, band, choose up to five, 31 days, samples, error, phone), `historian-page.test.tsx`, `object-search-select.test.tsx`. Update the e2e lines the report lists before recapturing. | Open (fix round): recapture. |
| 59.3 | The folded summary wraps inside a date: "No signal chosen · 14 Nov 00:27 – 15 Nov" on one line and "00:27" alone on the next. | after/390-day.png, 390-night.png | low | The same shared fix as 58.5: `useShortForms` keeps each short date and time whole with no-break spaces. File: `src/features/ux-kit/format/use-short-forms.ts`. Test: its unit test, plus `page59-historian.test.tsx` › phone. | Open (fix round), with 58.5. |

## Checked and right

- **The sideways scroll at 390 is gone (the defect the proposals fixed).** The after shots are 390 px wide in day and night, against 397 px before, where the To calendar button was cut. The band folds into one summary button. The capture notes say `sideways: false` at 390 in both themes. This holds for the empty page; see 59.2 for the rest.
- **Header (ruling 1):** eyebrow "Integration" and the title. "Export CSV" has left the header.
- **Band (rulings 2, 3):**
  - "Choose signals" is a search field;
  - the two date fields are unlabeled and have no separator, the same look as the Reports band on page 40, whose entry fields use the plant's date format (UI review 40.9);
  - "Export CSV" is outlined with its icon at the far end, disabled with its reason "Choose a signal first." visible beside it.
- **Card (rulings 5, 6):** one framed Trend card with one help as the head row's last child. The Samples card waits for a loaded series, as ruled. The ⓘ is gone.
- **Empty text (ruling 11):** "Choose one or more signals to trend." is kept. The disabled reason and the empty text both say to choose a signal: one is the button's reason and the other is the card's state, and both are required.
- **Night:** the band, the disabled button and its reason, and the empty state are legible.
- **Rail:** "Enhanced historian" is highlighted and in view (no prefix clash, unlike 57.1).
- **Roles (Ask 59.1 (a), X-2):** reza, sara, leila, farid, omid and the demo manager get "No access · Your roles in this plant do not include Enhanced historian." under the "Integration" eyebrow and the title. None of them has an Integration sidebar entry (X-1), and Integration has no area tab row to keep.

## Not captured

- One or more signals trended: the chart, the legend, the gap break with its tooltip, and thinning above 2000 samples.
- The Samples card with "Samples of", times with seconds, quality and revisions, and the stacked table at 390.
- The signals list at its five-signal cap with the reason, an ended signal kept because it is chosen, and the 31-day alert with the danger borders.
- Export enabled and its file.
- Both help dialogs, a failed series with Retry, the loading state, and the "No signals are defined yet …" empty text.
- The phone sheet open (the controls inside the fold).
- A refusal at 390 on HDPE-TRAIN. The demo plant's refusal at 390 is captured.
