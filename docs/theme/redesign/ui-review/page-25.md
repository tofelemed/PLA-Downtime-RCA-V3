# Post-build UI review: page 25, Knowledge entry (owner D15)

| Field | Value |
|---|---|
| Date | 2026-11-13 |
| Build | `dda82c89` on `redesign/rca-kb`, after page 24. Cherry-picked as `8d9db5e2`; the one conflict, `ObjectSearchSelect` `widthClass`, was resolved by the controller with one implementation (`cn(widthClass ?? 'w-80', 'max-w-full')`) and both tests (pages 21 and 25). |
| Evidence | `evidence/pages/25-knowledge-entry/after/`: HDPE-TRAIN at 1440 / 1000 / 390, day and night, as admin; reza, sara, leila, farid, neda and omid at 1440.<br>The demo plant has no knowledge entry, so there is no demo shot (see page 24's empty state). |
| Answer to D15 | Nothing is congested. An object band (entry search, ‹ newer / › older, Source investigation ↗, Knowledge base ↗), then two columns: the Lesson card (facts, problem, root cause, recommendations), and Publication, Record quality and "Was this helpful?" beside it. Each card has one help button. At 390 the columns stack in that order. |

## Findings

| # | Finding | Evidence | Severity | Decision | Outcome |
|---|---|---|---|---|---|
| 25.1 | ‹ newer / › older read the list by written time to the millisecond, so two entries written in the same millisecond would skip each other. | build report concern 2 | low | Exact neighbours by id need a server field; listed as a backend item. | Open (backend). |
| 25.2 | At 1440 the Lesson card ends well above the right column, leaving space below it. | after/1440-day.png | low | Kept: the lesson is the entry's content and stays first; stretching the card would add an empty frame. | Kept. |
| 25.3 | No link leads from the investigation to its knowledge entry. | build report, not built | low | Page 19's workspace (its Outcome tab), not this page. | Open (page 19). |

## Checked and right

- **Object band (Ask 1):** the entry search follows the list's filters; a neighbour that is loading or failed to load says so ("Looking for the newer entry in this list", "The newer entry could not be looked up"), never "No newer entry".
- **Names (Ask 2):** "Closed 18 Oct 2026 by Maryam", "Published 20 Oct 2026 by HDPE-TRAIN administrator", "Shared with other plants 20 Oct 2026".
- **Drill (Ask 3):** "2 done of 2" opens the source investigation's actions.
- **Record quality:** one table, with the server's score in the title (90 / 100), not a sum worked out in the browser.
- **Tones:** "Not verified" lesson and "Shared with other plants" are neutral; "Published" is info; the investigation's "Closed" is success.
- **Roles:** omid reads the entry and can vote. In place of Unpublish and Stop sharing, his Publication card says who may use them: "Reliability engineers and manager approvers publish entries; manager approvers share them with other plants."
- **Not found:** a neutral notice, with the band's "Knowledge base ↗" kept.
- **Phones and theme:** no sideways scroll at 390; night uses tokens only.
