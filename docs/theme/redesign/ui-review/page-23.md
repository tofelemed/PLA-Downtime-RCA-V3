# Post-build UI review: page 23, Cause portfolio (owner D15)

| Field | Value |
|---|---|
| Date | 2026-11-13 |
| Build | `3509a698`: built on `redesign/rca-analysis` after page 21, and cherry-picked. Screenshot-check fixes:<br>- `3f6ea035`: non-zero counts and the realised-difference words;<br>- `90cd5f33`: the word carries the sign, with no minus (controller ruling F3b);<br>- `7f7efe7e`: the rule shared with page 19;<br>- `e18fb801`: "2 actions" on one line. |
| Evidence | `evidence/pages/23-cause-portfolio/`:<br>- `after/`: HDPE-TRAIN at 1440 / 1000 / 390, day and night, as admin; reza, sara, leila, farid, neda and omid at 1440.<br>- `after-fix/`: the fixed cells, at 1440 / 1000 / 390, day and night.<br>`evidence/pages-demo/23-cause-portfolio/after-demo/`, `after-fix-demo/`: the demo plant at 1440 and 390. |
| Answer to D15 | Congested before the fixes: the Actions and Effectiveness cells listed every count, zeros included, and wrapped to three or four lines. After the fixes, each cell shows only its non-zero counts, or "None". The page keeps one band line, one card with one help button, and the foot strip. At 390 the rows stack. |

## Findings

| # | Finding | Evidence | Severity | Decision | Outcome |
|---|---|---|---|---|---|
| 23.1 | Actions and Effectiveness listed every count: "0 open · 2 done · 0 cancelled · 0 overdue", "0 Effective · 0 Not effective · 1 Not enough evidence yet · 1 Not verified yet". | after/1440-day.png | medium | Each fact once: only the non-zero parts ("2 done"), "None" when every part is zero; Overdue stays a warning badge. | Fixed (`3f6ea035`). |
| 23.2 | Realised difference read "0.01 recurrences · 1 investigation", which does not say what the figure is. | after/1440-day.png | medium | It is the baseline's expected count, scaled to the verification window by its days, minus what was observed, summed over the row's investigations. It now reads "0.01 fewer recurrences than expected · 1 investigation", and the help says what it is. | Fixed (`3f6ea035`). |
| 23.3 | A negative figure read as a double negative ("−0.50 recurrences fewer than expected"). | page 23 report, F3 | low | Controller ruling F3b: the word carries the sign. "0.50 more recurrences than expected", "1 h 05 min more downtime than expected", "As expected" at zero. One shared rule (`rca/model/realized-difference.ts`, `RealizedFigure`) for page 23 and page 19's outcome card and action row. | Fixed (`90cd5f33`, `7f7efe7e`). |
| 23.4 | "2 actions" broke across two lines in the narrow Actions column. | after-fix/1440-day.png | low | The count stays on one line. | Fixed (`e18fb801`). |
| 23.5 | The realised difference scales the baseline by calendar days, while the effectiveness verdict for the same action compares rates per 1,000 run hours. On a unit that ran for only part of the window, the two can disagree. | page 23 report, F3 concern 1 | medium | The maths is not changed by the redesign. Whether "expected" should use run-hour exposure is for the owner or the backend. | Open (owner / backend). |
| 23.6 | Above 20 loaded rows ("Show more causes") the table shows its own pager under the keyset paging. | build report concern | low | Existing behaviour; neither plant has more than 20 codes yet. | Open (watch). |

## Checked and right

- **Header and frame:** eyebrow "Asset reliability"; the shared tab row, band (All units · Last 90 days · Root causes) and foot strip "Investigations opened 15 Aug – 13 Nov 2026".
- **23-1 drill:** "1 investigation ↗" opens that code's investigations; a status count opens those with that status; action and verdict counts stay plain, and the help says why.
- **Absence:** "No approved loss", "No claim", "Not evaluated", "None"; the no-code row says why it has no list.
- **Words:** no "3600 s downtime" (durations through `DurationText`); verdicts in the app's own words.
- **Roles:** omid gets the page's refusal; the others read the same page.
- **Phones and theme:** no sideways scroll at 390 on either plant; night uses tokens only.
