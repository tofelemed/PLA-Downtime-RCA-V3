# Post-build UI review: page 12, Record a product disposition (owner D15)

| Field | Value |
|---|---|
| Date | 2026-11-13 |
| Build | `6d22fc97` (implementer agent), check fixes by the controller |
| Evidence | `evidence/pages/12-disposition-form/after/`: HDPE-TRAIN 29 Oct · Day, declared. Captured as admin at 1440 / 1000 / 390, day and night; as reza, sara, leila, farid, neda and omid at 1440; plus help, invalid and recovery states. `after-correction/`: HDPE-TRAIN 17 Oct · A, correcting an approved downgrade. `after-demo/` and `after-demo-correction/`: demo plant 8 Nov · Afternoon, computed, new, recovery and correction. `after-fix/`: the alignment fix. |
| Answer to D15 | Nothing is congested. It is one card with three titled parts ("Lot", "Production interval", "Evidence (optional)") and one help button, in the same look as page 11. At 1440 × 1024 the buttons sit at about 1000 px. No tab, sub-page or dialog is needed: one lot, one decision. The recovery fields replace the disposition fields in place, and the correction reuses the same form under its own title. |

## Findings

| # | Finding | Evidence | Severity | Decision | Outcome |
|---|---|---|---|---|---|
| 12.1 | "Lab released" (a date-time field) sat 3–4 px above "Evidence" beside it. A form-field label is inline text on its parent's line (24 px in a form part, 20 px in a text-sm toolbar). The date-time legend had a fixed line height. Page 11's fix (`leading-5`) matched only the 20 px case. | after/new-1440-day.png (Evidence part) | low | Shared fix: the `DateTimeInput` legend is built like a form-field label, an unstyled legend around an inline label span, so it takes the same line in any form. | Fixed test-first (`date-inputs.test.tsx`, replaced test). Page 12 test 6 now reads the label from the span. Pages 11 and 12 checked level on screen (after-fix). |
| 12.2 | On a period without a product, "No product in this period to record." shows twice: under Product and beside the disabled button. | Implementer concern 4; sample | low | Kept: the first line explains the empty field and the second explains the disabled button. Each is wired to its own control (`aria-describedby`), and page 11 does the same. | Kept. |
| 12.3 | Date and time fields in the browser's native format ("29/10/2026", "12:00 AM"). | after/new-1440-day.png | medium | As 11.3: **X23** shared batch, next. | Deferred to X23. |
| 12.4 | The refusal "More than is left to recover" shows the server's sentence without a full stop. | Implementer concern 5 | low | Kept for now. The server's own sentence carries the remaining quantity; the shared formatter is left alone. | Kept. |
| 12.5 | The form has no `<form>` element, so Enter does not submit, as on page 11. | Implementer concern 1 | low | Kept: both forms behave alike. Submit is the visible primary button. | Kept. |

## Checked and right

- Band: the period once ("29 Oct · Day", "17 Oct · A", "8 Nov · Afternoon") with the unit. No exit while the form shows. farid gets "No access", the roles that may record (operators included), and "Actuals & quality" with the exit glyph.
- Declared note on HDPE-TRAIN's declared day only. None on the computed 17 Oct shift or on the demo period.
- Correction:
  - title "Correct a product disposition";
  - Product locked with "A correction keeps the product.";
  - the approved lot, quantity and interval filled in;
  - "Propose the correction".
- Recovery:
  - "Recovered from rework" swaps Disposition for "Recovers";
  - "Reprocessed through this unit's production meter" on its own line;
  - Quantity (t) stays beside Recovers.
- Field errors in the form's words. Phone at 390: one column, no sideways scroll. Night: tokens only.
