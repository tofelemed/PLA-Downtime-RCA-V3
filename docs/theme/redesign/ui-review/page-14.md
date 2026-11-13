# Post-build UI review: page 14, Stops & timeline (owner D15)

| Field | Value |
|---|---|
| Date | 2026-11-13 |
| Build | `c6372ba0` (implementer agent), fix round `d8a72ff4` (built by the agent, verified and committed by the controller after the agent stopped on an API error) |
| Evidence | `evidence/pages/14-stops-timeline/`:<br>- `after/`: HDPE-TRAIN at 1440 / 1000 / 390, day and night, as admin; reza, sara, leila, farid, neda and omid at 1440; the help open.<br>- `after-views/`: the timeline, the Event Hub list, Causes.<br>- `after-demo/`: stop records and timeline on the demo plant.<br>- `after2/`: after the fix round. |
| Answer to D15 | Nothing is congested. Two views of one question ("which stops, and when?") sit in the view row. The list is one card with one help button, and the timeline is one card with its legend and note. No tab, sub-page or dialog is needed: a stop opens its own event page. |

## Findings

| # | Finding | Evidence | Severity | Decision | Outcome |
|---|---|---|---|---|---|
| 14.1 | On HDPE-TRAIN the timeline draws the 500 newest stops. The span before the drawn-from time (26 Oct 21:42) looked exactly like the days after 29 Oct, which really have no stops, so an undrawn interval read as "running, no stop" (design system §13 rule 11). | after-views/timeline/1440-day.png | medium | The not-yet-drawn span of each lane is hatched in the warning tone of its note, with a legend item "Not drawn yet" and help words. Nothing is hatched once everything is drawn. | Fixed (`d8a72ff4`). |
| 14.2 | On Stop records the band's second line held one control ("All classes"), a whole row for one select. | after/stops-1440-day.png | low | In the shared downtime band, a second line of one control is not drawn, and that control ends line 1, as on page 10's band. Overview and Trends keep their second line. | Fixed (`d8a72ff4`). |
| 14.3 | The Stop records card head carries only its help button, with no title. | after/stops-1440-day.png | low | Kept: the view row already names the view ("Stop records"), the same titleless card under a view row as page 3 (each fact once). | Kept. |
| 14.4 | The Event Hub list (shared stop columns) still shows the production day as "2026-10-30" in Duration on production-loss rows, and tonnes with 3 decimals. | after-views/events/1440-day.png | low | Not page 14's: recorded for the Event Hub list page (daily operations section). | Deferred. |

## Checked and right

- **Phones:** at 390 each stop stacks into lines that keep every fact (start · duration · unit, asset · class · source, reason, coding with Code, accounting state with its link). No sideways scroll on any view, day or night.
- **Dates and durations:** "29 Oct 09:30" and `DurationText` everywhere on the page; "Not coded" in warning with Code beside it; sources as neutral labels.
- **Demo plant:** the timeline draws every stop of both units; the two open production-loss events are outlined as ongoing at the end of each lane (the panel question stays with page 29).
- **Roles:** the Code action only for event writers; the accounting links for every role that reads them.
