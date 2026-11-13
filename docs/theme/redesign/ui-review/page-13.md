# Post-build UI review: page 13, Downtime overview, with the downtime band (owner D15)

| Field | Value |
|---|---|
| Date | 2026-11-13 |
| Build | `b0ed4eeb` (implementer agent), fix round `55c19df0` |
| Evidence | `evidence/pages/13-downtime-overview/`. `after/`: HDPE-TRAIN, admin at 1440 / 1000 / 390, day and night; reza, sara, leila, farid, neda and omid at 1440; summary help. `after-views/`: Stops, Causes, Trends, Reliability, `class=planned`, the Event Hub strip. `after-demo/`: the demo plant. `after2*`: the same after the fix round. |
| Answer to D15 | After the fix round nothing is congested. The summary reads as three titled rows of tiles under one note, the trend is one card, and the band is two lines (one button on phones). No tab, sub-page or dialog is needed: the deeper views are the four sibling pages, and the tiles drill into Stop records. |

## Findings

| # | Finding | Evidence | Severity | Decision | Outcome |
|---|---|---|---|---|---|
| 13.1 | Below 640 px every Downtime view scrolled sideways (397 px on 390): band line 1 stayed open on phones and the From / To pair with its calendar buttons overflowed. | after/notes.json (`base-390-*` sideways); after-views/results.json (stops, causes, trends, reliability at 390) | high | As the PLA pages 1–8: below 640 px the band is one summary button ("All units · Last 30 days · Include drafts", plus any filter that narrows the figures) that opens the "Downtime scope" sheet with every control and the export. | Fixed (`55c19df0`). No sideways scroll on any view at 390. |
| 13.2 | On Trends at 1440 line 2 wrapped and "Include micro-stops" fell to a third line. | after-views/trends/1440-day.png | medium | Fixed field widths on line 2 (`ObjectSearchSelect` and `BandSelect` `widthClass`), as page 10's band. | Fixed; line 2 is one line at 1440 on every view. |
| 13.3 | Tiles in a row had different heights, and the drill sat beside the value in 4-column rows but under it in 5- and 6-column rows. | after/overview-1440-day.png | medium | Every tile stretches to its row; the drill is always on its own line under the value (or the caption). | Fixed (`KpiTile` opt-in `stacked`). |
| 13.4 | "Current stops (0)" reserved an empty right column beside the summary when nothing was open. | after/overview-1440-day.png | medium | With no current stops the summary spans the full width and the panel is one quiet line above it, "Current stops: none open."; with open stops the column stays. Query and title unchanged (ruling 29). | Fixed (overview layout only; the Event Hub strip unchanged). |
| 13.5 | On the demo plant "Current stops (2)" lists two open ProductionLoss events (not stops), "Ongoing …", with "Close stop". | after-demo/overview-1440-day.png; database check (HDPE-TRAIN: no open event) | medium | Ruling 29 keeps the panel's query until page 29, which owns it; the evidence and the recommendation (stops only, or "Open events" with the kind and a fitting action) are in `plans/DECISIONS.md`. | Deferred to page 29. |
| 13.6 | Durations read "7 d 16 h" while design system §13 rule 13 asks for "7.7 d". | after/overview-1440-day.png | low | `DurationText` stays (downtime-sme invariant 5, the app's one format); the conflict is recorded in `plans/DECISIONS.md`, owner may override. | Kept. |
| 13.7 | The calendar-basis box is the page's one inner frame (dashed). | after/overview-1440-day.png | low | Kept: it marks a separate basis (no plan or calendar), not decoration. | Kept. |

## Checked and right

- Header: eyebrow "Downtime analysis" and the page name on all five views; foot strip with "Next: …" (none on Reliability).
- One note "Totals are incomplete:" with its clauses; Provisional badge on the summary; "Not available: different OEE policies: not combined." once under a row (demo).
- omid: no export, no Plans link; sara and the managers: the export disabled with its reason.
- Night: tokens only; the trend keeps its class colours.

**Correction, 13 Nov 2026 (page 29 proposal, database check):** the two open events in 13.5 are stops: kind `downtime`, event family "ProductionLoss". "Current stops" and "Close stop" are right for them; page 29 Ask 1 adds a downtime-only filter so another kind can never show there.
