# Post-build UI review: page 21, Bad actors (owner D15)

| Field | Value |
|---|---|
| Date | 2026-11-13 |
| Build | `42ce3699`: built on `redesign/rca-analysis` (implementer agent, own worktree, in parallel with pages 18 and 24–25) and cherry-picked. The screenshot-check fix round is `3f6ea035` (from `3a96e082`). Page 21 also built the shared 21–23 frame (C-2): tab row, band and foot strip. |
| Evidence | `evidence/pages/21-bad-actors/`:<br>- `after/`: HDPE-TRAIN at 1440 / 1000 / 390, day and night, as admin; reza, sara, leila, farid, neda and omid at 1440.<br>- `after-page15/`: Downtime › Causes & Pareto with its view renamed "Assets" (S2).<br>- `after-fix/`: the one-line band, at 1440 / 1000 / 390, day and night.<br>`evidence/pages-demo/21-bad-actors/after-demo/`, `after-fix-demo/`: the demo plant at 1440 and 390. |
| Answer to D15 | Nothing is congested after the fix round. One tab row joins the three reliability pages. One band line holds the review month, the grouping and Top N. One card holds the rank toggle (Approved lost quantity · Approved value · Incidents) and one help button. The foot strip gives the window and "Next: Recurring causes". At 390 the band is one summary button and the rows stack. |

## Findings

| # | Finding | Evidence | Severity | Decision | Outcome |
|---|---|---|---|---|---|
| 21.1 | The band put the review month alone on line 1 and "By asset" and "Top 5" on line 2, though all three fit one line at 1440. | after/1440-day.png | low | One band line with period, grouping and Top N; the phone summary button stays. Test: one band row at 1440 holding all three controls. | Fixed (`3f6ea035`). |
| 21.2 | The badge reads "Triggered" while its own line reads "2 h 55 min of 8 h same-mode downtime". | after-fix/1440-day.png | medium | Read-only data check, 13 Nov: the cumulative rule fired on 26 Oct 15:33 (plant time) with 122,199 s, about 33.9 h, in its own 90-day window back from the stop, against 28,800 s (8 h). The figure on screen is today's largest same-mode downtime in the review window, after the stops were corrected. The firing and today's figure are two facts. The help already says so ("after a firing the figure can read below the limit"). | Checked; no change. |
| 21.3 | A dismissed recommendation still shows "Triggered" and the "Investigation recommended" link. That link leads to a Recommended list without that recommendation. | build report concern 2 | low | The report's firings ignore the recommendation's state: a backend item. | Open (backend). |

## Checked and right

- **Header and frame:** eyebrow "Asset reliability"; the tab row Bad actors · Recurring causes · Cause portfolio, in the pill look of design system §13 rule 7.
- **21-1 "Incidents":** the column, the rank toggle and the Start investigation prefill say "Incidents", and the help defines them.
- **21-2:** "Investigation recommended ↗" opens RCA analysis › Recommended; Start investigation stays beside it.
- **S2:** page 15's view is now "Assets", and each help names the other page and how its figures differ.
- **Absence and warnings:** "Totals are incomplete: 41 periods not included because no approved plan covers them." is one warning note inside the card.
- **Roles:** omid gets the page's refusal; the others read the same page.
- **Phones and theme:** no sideways scroll at 390 on either plant; night uses tokens only.
