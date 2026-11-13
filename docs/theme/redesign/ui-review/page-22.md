# Post-build UI review: page 22, Recurring causes (owner D15)

| Field | Value |
|---|---|
| Date | 2026-11-13 |
| Build | `e23d784e`: built on `redesign/rca-analysis` after page 21, and cherry-picked. It uses page 21's shared frame (tab row, band, foot strip). |
| Evidence | `evidence/pages/22-recurring-causes/after/`: HDPE-TRAIN at 1440 / 1000 / 390, day and night, as admin; reza, sara, leila, farid, neda and omid at 1440.<br>`evidence/pages-demo/22-recurring-causes/after-demo/`: the demo plant at 1440 and 390. |
| Answer to D15 | Nothing is congested. The page has one band line, one card with the rank toggle and one help button, and the foot strip "Next: Cause portfolio". At 390 the band is one summary button and the rows stack. |

## Findings

| # | Finding | Evidence | Severity | Decision | Outcome |
|---|---|---|---|---|---|
| 22.1 | The report cuts at 20 codes, but sends no figure for how many it left out, so the page cannot say how many are cut. | build report concern | low | A truncation figure is a backend field. The help says the list holds the 20 largest. | Open (backend). |

The screenshot check found nothing else.

## Checked and right

- **Header and frame:** eyebrow "Asset reliability"; the shared tab row, band and foot strip of page 21.
- **22-1:** both pages are kept. Recurring causes covers every investigation to date and the Cause portfolio those opened in a window; each help names the other.
- **Drill:** a count opens that code's investigations.
- **Roles:** omid gets the page's refusal; the others read the same page.
- **Phones and theme:** no sideways scroll at 390 on either plant; night uses tokens only.
