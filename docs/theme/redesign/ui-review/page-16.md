# Post-build UI review: page 16, Trends & comparisons (owner D15)

| Field | Value |
|---|---|
| Date | 2026-11-13 |
| Build | `f357a05f` on `redesign/p16` (implementer agent, own worktree, built in parallel with page 17). Cherry-picked as `3fb2d1f0`; the one conflict, `summary-note.tsx`, was resolved by the controller, keeping page 17's `calendarClause` and page 16's `omit`. |
| Evidence | `evidence/pages/16-downtime-trends/`:<br>- `after/`: HDPE-TRAIN at 1440 / 1000 / 390, day and night, as admin; reza, sara, leila, farid, neda and omid at 1440; the help.<br>- `after-views/`: crew and previous-period comparison, plus Overview and Causes after the merge.<br>- `after-demo/`: the three views on the demo plant. |
| Answer to D15 | Nothing is congested. Three comparisons sit in the views row: Time trend, Crew comparison and Previous-period comparison. Each is one card with one help button, and the measure toggle (Duration / Frequency) sits in the card head. At 390 the badge, the toggle and the help fit on one line. No tab, sub-page or dialog is needed. |

## Findings

| # | Finding | Evidence | Severity | Decision | Outcome |
|---|---|---|---|---|---|
| 16.1 | The previous-period card's head holds only its help button, an empty row above the two columns. | after-views/calendar/1440-day.png | low | Kept: the same titleless card under a views row as pages 3, 14 and 15, where the view row names the card. | Kept. |
| 16.2 | `analysis-mode-select.tsx` and `FigureTile`'s `info` option have no caller left. | build report concern 3 | low | Left in place. Deleting files needs the owner's go (page 16 ruling 3); listed for the clean-up after the Downtime section. | Open (owner). |
| 16.3 | The shared trend changes the Overview too: "—" in the tooltip for a class with no value, a loading state while a new measure loads, and three help lines. | after-views/overview/1440-day.png | low | Intended (rulings); the Overview was checked after the merge. | Accepted. |

## Checked and right

- **Merge:** the combined branch (pages 13–17) typechecks, and the downtime-analysis, event-hub and analysis-navigation suites pass in chunks. The whole downtime folder in one run times out on the heavy page 13–15 suites, the known load-sensitive pattern.
- **Phones and theme:** no sideways scroll on any view, plant or width; night uses tokens only.
- **Crew comparison:** crew links carry the exit glyph, and "No crew" says why it has no filter. The crew table stacks below 640 px.
- **Help:** no plant-specific values (day start, week start) and no "server".
