# Post-build UI review: page 15, Causes & Pareto (owner D15)

| Field | Value |
|---|---|
| Date | 2026-11-13 |
| Build | `56297c60` (implementer agent), fix round `815e8396`, controller word fix (help titles) |
| Evidence | `evidence/pages/15-causes-pareto/`:<br>- `after/`: HDPE-TRAIN at 1440 / 1000 / 390, day and night, as admin; reza, sara, leila, farid, neda and omid at 1440; the help.<br>- `after-views/`: Assets / bad actors and Lost production.<br>- `after-demo/`: the three views on the demo plant.<br>- `after2*`: after the fix round, including the Lost production help. |
| Answer to D15 | Nothing is congested. Three questions sit in the views row (Downtime reasons · Assets / bad actors · Lost production), each one card with one help button. The Pareto has its table under it. No tab, sub-page or dialog is needed: rows drill to the stops, sub-reasons open their level in place. |

## Findings

| # | Finding | Evidence | Severity | Decision | Outcome |
|---|---|---|---|---|---|
| 15.1 | On HDPE-TRAIN (declared) Lost production lists 121.00 t over three reasons, the availability loss lines of the OT-declared production loss events. Yet the help said "stops create no loss lines, so this card is empty by construction", and the declared empty text implied the same. | after-views/lost/1440-day.png; page 10 "Declared · from production loss event" | high (SME correctness) | Words follow pla-sme: "the loss lines here come from the production loss events the OT system declares, by their reasons; stops add no loss line of their own …". The empty text reads "No declared availability loss in this window. …". The other help parts follow the declared case. The downtime-sme skill's three statements of "empty by construction" were corrected too. | Fixed (`815e8396`; skill corrected). |
| 15.2 | The Pareto tooltip read "value : 14 h 59 min / cumulative : 94.6 %" (raw data keys, the chart library's " : "). | after/causes-1440-day.png | medium | The app's tooltip look: "Downtime 14 h 59 min" (or "Stops 37"), "Cumulative share 94.6 %". | Fixed. |
| 15.3 | At 390 the bar value labels wrapped into tall stacks over the bars. | after/base-390-day.png | medium | Below 640 px no value labels on the bars; the stacked table under the chart carries every figure. | Fixed. |
| 15.4 | Help titles "About Lost production by stop reason", "About Downtime by reason" (capital mid-phrase). | after2-lost/lost-help-1440-day.png | low | Sentence case, as batch B2: "About lost production by stop reason", "About downtime by reason" / "About stops by reason". | Fixed by the controller (tests first). |
| 15.5 | On a declared plant a Lost production row opens the stops coded in that reason, while its tonnes come from the declared production loss events. | report concern 2 | medium | Product decision recorded in `plans/DECISIONS.md` (recommended: on declared plants open the production loss events of that reason). | Open (owner). |
| 15.6 | Lost production shows the server's "CODE Name" while Downtime reasons shows "CODE · Name". | after-views/lost/1440-day.png | low | Backend follow-up (ruling 12's stated cost). | Deferred. |
| 15.7 | Lost production keeps page 3's `LossTable`. On phones it scrolls sideways inside its own box, behind a sticky reason column. | after-views/lost/390-day.png | low | Kept: the shared table of page 3 (UI review batch B1), and the page itself does not scroll. | Kept. |

## Checked and right

- **Views and header:** Downtime reasons leads on HDPE-TRAIN (declared) and Lost production on the demo plant (computed); "Provisional" badges; one note "Totals are incomplete:".
- **Phones:** the reason table stacks at 390 with Start investigation on each row.
- **Roles:** Start investigation only for investigation writers, never on "Not coded"; Lost value for the money roles only.
