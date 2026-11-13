# Post-build UI review: page 11, Propose an actuals adjustment (owner D15)

| Field | Value |
|---|---|
| Date | 2026-11-13 |
| Build | `01df8f3b` (implementer agent), check fixes by the controller |
| Evidence | `evidence/pages/11-adjustment-form/after/` (HDPE-TRAIN 29 Oct · Day, declared: admin at 1440 / 1000 / 390, day and night; reza, sara, leila, farid, neda and omid at 1440; help, invalid, time hover), `after-demo/` (demo plant 3 Nov · Morning, computed) |
| Answer to D15 | Nothing is congested. The page is one card with three titled parts; at 1440 × 1024 the buttons sit at about 985 px, inside the first screen. No tab, sub-page or dialog is needed: the form is one decision, and its explanations are already in the one help dialog. |

## Findings

| # | Finding | Evidence | Severity | Decision | Outcome |
|---|---|---|---|---|---|
| 11.1 | Cancel after typing, then "Leave and discard", dropped the period page's context (the way back to the event, the grid filters): the shared unsaved-changes guard held the click and then navigated to the bare address. Ruling 12 says Cancel keeps it too. | Implementer concern 1; `ux-kit/use-unsaved-changes-guard.ts` | medium | Fix in the shared guard: after the user chooses to leave, the held link is followed again, so its own navigation (state, replace) runs. | Fixed test-first (`use-unsaved-changes-guard.test.tsx`, +1). Every guard consumer folder green. |
| 11.2 | In the Measurement window part the label sat 4 px closer to its field than in the other parts (the date-time legend had line height 1; form labels sit on the 20 px text line). | after/adjustment-1440-day.png (Measured from) | low | Shared fix: the `DateTimeInput` legend takes `leading-5`. | Fixed test-first (`date-inputs.test.tsx`, +1). Shared by every date-time field. |
| 11.3 | The date and time fields show the browser's native format ("dd/mm/yyyy", 12-hour "--:-- --"), while the hint above them and the band date fields of pages 9 and 10 use the plant format and a 24-hour clock (M8; CLAUDE.md: a plant date setting applies everywhere). | after/adjustment-1440-day.png | medium | **X23, shared:** `DateTimeInput` in the plant date format (text entry with the calendar button, as the band fields) and a 24-hour text time. It has 35 callers, so it is built once after page 12 (which uses the same field) and checked in the full recapture. | Deferred to X23. |
| 11.4 | Invalid fields show their message, but the field border stays neutral (design system §8: invalid = danger border + message). App-wide `FormField` behaviour. | after/invalid-1440-day.png | low | **X24, shared:** `aria-invalid` fields take the danger border app-wide; built with X23. | Deferred to X24. |
| 11.5 | The card title "Actuals adjustment" sits under the page title "Propose an actuals adjustment". | after/adjustment-1440-day.png | low | Kept: the framed card needs a head for its one help button, and the title names what the help explains ("About actuals adjustments"). | Kept. |
| 11.6 | The read-only period field is a tab stop (`role="textbox"`, `aria-readonly`). | Implementer concern 3 | low | Kept: valid ARIA; a screen-reader user reaches the period the form corrects. | Kept. |

## Checked and right

- Band: the period once ("29 Oct · Day", "3 Nov · Morning") with the unit; no exit while the form shows; "Actuals & quality" with the exit glyph for farid, neda and omid (no access, role words).
- The declared note on HDPE-TRAIN only (the demo period is computed).
- One help button; five sections; the "Corrects" terms.
- Field errors in the form's words; "Change (t)" from the product's unit; the window hint follows the product's time ("Within 3 Nov 02:30 – 10:30").
- Phone (390): one column, no sideways scroll; night: tokens only.
