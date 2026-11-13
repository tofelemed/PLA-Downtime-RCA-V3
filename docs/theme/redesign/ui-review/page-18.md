# Post-build UI review: page 18, RCA analysis list (owner D15)

| Field | Value |
|---|---|
| Date | 2026-11-13 |
| Build | `4ae7f4fd` on `feat/forge-redesign` (implementer agent, main checkout), then `c3de820d`: one tab look app-wide (design system §13 rule 7) for pages 10, 18 and 19. |
| Evidence | `evidence/pages/18-rca-list/`:<br>- `after/`: HDPE-TRAIN at 1440 / 1000 / 390, day and night, as admin; reza, sara, leila, farid, neda and omid at 1440.<br>- `after-actions/`, `after-recommended/`: the other two tabs.<br>- `after-myqueue/`: My work, which shares the action table.<br>- `after-page10/`: page 10's tab row after the rule-7 change.<br>`evidence/pages-demo/18-rca-list/after-demo/`: the demo plant at 1440 and 390. |
| Answer to D15 | Nothing is congested. Three tabs (Investigations · Actions · Recommended) in the URL, each with a band, one framed card and the foot strip "Next: …". The count chips, the table and one help button sit in one card. At 390 the band folds into one summary button, and the table stacks. No sub-page or dialog is needed. |

## Findings

| # | Finding | Evidence | Severity | Decision | Outcome |
|---|---|---|---|---|---|
| 18.1 | The build took page 10's underline tab row for `tabLinkClass`. `build-tasks.md` named the PLA / Downtime pill look, and design system §13 rule 7 asks for `surface.selected` with `action.primary` text. | build report concern 1; after/1440-day.png (before c3de820d) | medium | Rule 7 wins: `tabLinkClass` changed once, so pages 10, 18 and 19 share the pill look. | Fixed (`c3de820d`). |
| 18.2 | On phones the Actions band folds New investigation into its sheet. The sample kept the button beside the fold button. | after-actions/390-day.png | low | Kept: the shared `PageBand summary` behaviour that `build-tasks.md` specifies. The Investigations band keeps the button on screen. | Kept. |
| 18.3 | My work (`/my-queue`) changes too: an open action is neutral instead of blue, rows stack on phones, and a row click opens the actions. | after-myqueue/ | low | Intended: the shared action table, per `build-tasks.md`, not opt-in. Checked on screen as admin at 1440, 1000 and 390, and through omid's "My RCA actions". | Accepted. |
| 18.4 | R-1 is not finished on page 19: the case header still prints "Medium" for an empty priority, and the event-diagram node draws Critical and High severity in red. | build report concern 4 | medium | Page 19's own files, so it goes to page 19 (Phase A: header; Phase C or D: event diagram). | Open (page 19). |
| 18.5 | `docs/GLOSSARY.md`, the rca-sme skill and two e2e specs still said "RCA Analysis". | build report concern 5 | low | Controller fix in the records commit. The e2e text changes, but the run waits for the owner's go. | Fixed. |
| 18.6 | The "Overdue: 0" and "Open critical: 0" chips print zeros. | after/1440-day.png | low | Kept: the chips are filters, not facts, and a fixed set keeps the row stable. "Overdue: 0" answers whether any action is overdue. | Kept. |

## Checked and right

- **Header:** eyebrow "Asset reliability" and the title "RCA analysis" only (C-1, Ask 1).
- **R-1 tones:** "Closure review" is warning; priority is one neutral badge, and an empty priority reads "Not set". "Closed" is success with its glyph.
- **Drill (Ask 4):** "2/2 done" opens the investigation's actions; "Stop 17 Oct 08:00" opens the cause stop.
- **Roles:**
  - admin, reza and farid get New investigation;
  - leila, neda and sara see the same list and tabs without it;
  - omid, an operator, is sent to "My RCA actions", his own actions, with its empty state ("No open RCA actions.").
- **Phones and theme:** no sideways scroll at 390 on either plant; night uses tokens only.
- **Words:** no "Showing 1–n of N"; dates in the short plant form; "No lead", "No linked stop" and "No actions" name the absence.
