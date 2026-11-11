# Page 11 — Propose an actuals adjustment (`/plans/:planId/periods/:periodId/adjustments/new`): what goes, what stays

Proposal, 2026-11-12, under standing approval D12. The recommended option is taken at every decision and recorded as a ruling below. Nothing is built yet.

Sample: `sample.html`. Use `?state=ready | invalid | refused | pending | saved | computed | noaccess | loading | error` for the state, `&select=open` to open the Product list (a two-product period), `&help=open` to open the help dialog and `&theme=night` for Night.

Figures in the sample:
- Live: the 29 Oct day period of HDPE Extruder 1 (HDPE-TRAIN, admin), as the baseline captured on 10 Nov shows it: description "Period 2026-10-29 00:00 (+03:30 Asia/Tehran) → 2026-10-30 00:00 (+03:30 Asia/Tehran). A manager approver who is not you approves it.", one product option "HDPE grade A (t)", defaults Good output and Measured, empty fields, buttons "Propose adjustment" and "Cancel" (`docs/theme/redesign/evidence/baseline/light-1440/plans__planId__periods__periodId__adjustments__new.png`). The period is accounted on the declared basis (HDPE-TRAIN runs day + declared on Extruder 1, DECISIONS 2026-10-27 D10). Product name from the training catalog (`HD5502`, "HDPE grade A").
- Illustrative: every typed value (−2.5, the reason, "WB-1029", 08:00–12:00), the refusal (−300 t), the second product "HDPE grade B" and the product times in the open list, the computed-basis state, the returned row on Actuals & quality, the load error and the no-access persona.

Before screenshot: the baseline above (admin, 1440, Day). Live captures at 1440 / 1000 / 390 in Day and Night come with the build. SME & functional check: `sme-check.md`. Build list: `build-tasks.md`.

This is a **form page**, opened from the period page's "Actuals adjustments" card (page 10, Actuals & quality). Its object, the period, is fixed by where it was opened: it is stated once, read-only, in the band; it is not selectable.

Shared pieces, said once (each changes everywhere it is used):
- `FormPart` (new, `ux-kit/form-part.tsx`): a titled part of a form (`fieldset` + `legend`, two aligned columns). Page 12 (Record a product disposition) uses it too.
- `DateTimeInput` (`ux-kit/date-inputs/date-time-input.tsx`): the time field, disabled until a date is chosen, says why ("Choose the date first"). Every caller gets it.
- `ADJUSTMENT_MESSAGES` (new map in `ux-kit/errors/messages-context.ts`): three error codes worded for this form only; the shared texts stay as they are elsewhere.
- From page 9 / 10 (reused, built there): `periodRowLabel` short form ("29 Oct · Day"), `PageBand`, `WarningNote`, `CardHelp`, the `gridSearch` and `listSearch` navigation state that page 10's band exits read, `formatShortDateTime`.

## What is there today (code)

Code:
- Route: `app/routes/production-planning.tsx` line 62 (`/plans/:planId/periods/:periodId/adjustments/new`, lazy `ProposeAdjustmentPage`, no route gate; it ranks ahead of the period wildcard, `period-workspace.test.tsx`).
- Page: `features/plan-dashboard/adjustments/propose-adjustment-page.tsx` (38 lines): `PageHeader` with title, description and `back`, the permission check, `DataState` for loading and errors, the form.
- Form: `adjustments/adjustment-form.tsx` (90 lines); model `model/adjustment-form.ts` (values, `emptyAdjustment`, `validateAdjustment`, `adjustmentBody`); command `hooks/use-adjustment-commands.ts` (`useProposeAdjustment`, `POST /v2/actuals/adjustments` with an idempotency key); labels `model/actuals-labels.ts` (`ADJUSTMENT_KIND_LABELS`, `ADJUSTMENT_BASIS_LABELS`).
- Shared: `ux-kit/form-field.tsx` (label, required marker, error, aria wiring), `decimal-input.tsx` (signed), `date-inputs/date-time-input.tsx` (plant calendar and zone), `errors/friendly-error-alert.tsx`, `use-unsaved-changes-guard.ts` (asks before any in-app link, Cancel included, and on reload), `page-layout/header-trail.tsx` (automatic breadcrumb).
- Entry: `adjustments/adjustments-section.tsx` "Propose adjustment" (`canWritePeriods`), link keeps the period page's query.
- Server: `v2/periods/actuals-adjustments-v2.controller.ts` (`@Roles(...PERIOD_WRITERS)`), `period-v2.dto.ts` `AdjustmentCreateDto` (sliceId, kind, quantity, basis, reason, evidenceRef, windowFrom?, windowTo?; reason and evidence ≤ 2000 characters), `periods/actuals-adjustments.service.ts` (active slice in scope, window inside the slice, non-zero quantity, `assertAdjustmentPossible`), `domain/actuals/period/adjustment-check.ts` (projection and the four refusal codes).

| Region | Controls and content |
|---|---|
| Header | Breadcrumb "Plans › Actuals & quality › Propose an actuals adjustment" (automatic trail: menu item, `back`, title). h1 "Propose an actuals adjustment" (also the tab title). Description "Period 2026-10-29 00:00 (+03:30 Asia/Tehran) → 2026-10-30 00:00 (+03:30 Asia/Tehran). A manager approver who is not you approves it." The `back` link "Actuals & quality" is folded into the trail |
| Form (no card, two columns) | Product * (select, one option per product slice, "HDPE grade A (t)", first slice preselected) · Corrects * (Gross output, Good output (default), Rejects, Rework) · Change (t), e.g. -5 * (signed decimal) · Basis * (Measured (default), Estimated) · Evidence (ticket, report, sample number) * · Reason * (two-row text area) · Measured from (optional) · Measured to (optional) (each a date in the plant calendar plus a 24-hour time, the time disabled until a date is chosen) |
| Validation (`validateAdjustment`) | "Choose the product" · "Enter the correction, e.g. -5 (not zero)" · "Enter a reason" · "Enter the evidence, e.g. the weighbridge ticket" · "Enter both ends of the measurement window, or neither" · "The end must be after the start" (under Measured to). Shown on "Propose adjustment"; the server checks the slice, the window and the resulting actuals |
| Buttons | "Propose adjustment" (primary; disabled while the request runs, no reason) · "Cancel" (outline link to Actuals & quality, the guard asks when anything was typed) |
| Refusal | `FriendlyErrorAlert` titled "The adjustment was not saved", the code's text (e.g. "Correct the adjusted quantities."), field messages, "Copy support reference" |
| After saving | `navigate` to `/plans/:planId/periods/:periodId/actuals` with the period page's query; no message; the new row shows in "Actuals adjustments" as "Waiting for approval" |
| States | No permission: "No access" + "Production engineers and manager approvers propose adjustments.". Period loading: skeleton. Period error: the shared error, no Retry |

By role (server role set `PERIOD_WRITERS`; the server decides, the screen hides what it would refuse):
- admin (SuperAdmin): the form; may later approve the same adjustment (separation of duties bypassed, recorded as an override).
- leila, shirin (production_engineer): the form. Approving is not theirs (`ADJUSTMENT_APPROVERS` = manager approver).
- sara (production_accountant): the form (she is in `PERIOD_WRITERS`, although today's no-access text leaves accountants out); she never approves adjustments.
- reza, maryam (manager_approver): the form; they approve other people's adjustments on the period page, never their own (403 `SEPARATION_OF_DUTIES`).
- farid, neda, mina, arman, darya, kamran, bahram, viewer: no button on the period page; a typed URL shows the no-access state.
- omid (operator): no button; a typed URL shows the no-access state (the route has no gate; the operator reaches Actuals & quality for dispositions). No money is on this page, for anyone.

### Items hidden today

- Nothing behind a menu or disclosure.
- The time fields stay disabled until a date is chosen, without saying why (grey "--:-- --" on the baseline).
- Response fields shown nowhere: each product slice's time in the period (`windowFrom`, `windowTo`; the server refuses a measurement window outside it), the slice's current actuals (`actuals.good`, `gross`, `reject`), the period warnings and readiness. The slice times are used by rulings 8 and 9; the actuals stay off this page (ruling 15).

### Repetitive text

- "Actuals & quality" twice as a way out: the breadcrumb crumb and Cancel go to the same address.
- The unit "t" in the product option and again in "Change (t)".
- The time zone after each end of the window in the description, and in the shell header.
- The date twice in the description for a day period ("2026-10-29 00:00 … → 2026-10-30 00:00").
- "(optional)" on each of the two window fields.

### Defects found while reading

1. The no-access text says "Production engineers and manager approvers propose adjustments."; the server's set also holds production accountants (`PERIOD_WRITERS`).
2. The refusal's fixed title "The adjustment was not saved" replaces the server's reason: a 422 `ADJUSTMENT_NEGATIVE_GOOD` shows only "Correct the adjusted quantities.", never "The adjustment makes good quantity negative" (`FriendlyErrorAlert` `title` wins over the code's title).
3. Shared texts that are wrong here: `INVALID_QUANTITY` says "Enter a positive number." on a field that takes negative numbers; `INVALID_RANGE` says "Make sure the start is before the end." when the server refused a window outside the product's time; `SLICE_SUPERSEDED` has no wording (the server's English sentence shows).
4. Refused fields are named from server paths (no `fields` vocabulary): "Evidence ref", "Window from" instead of "Evidence", "Measured from".
5. Two slices of the same product (a product can come back within one period; slices are cut at product changes) show the same option, "HDPE grade A (t)".
6. Rows out of line: the selects are 36 px beside 40 px inputs (Change beside Basis), and the 80 px Reason beside the 40 px Evidence (baseline).
7. The time field is disabled until a date is chosen without a reason (design system §13 rule 15).
8. A period error has no Retry (pla-sme S8; design system §9).
9. A period without a product slice shows an empty Product select, and "Propose adjustment" only answers "Choose the product".
10. Leaving the form drops the period page's navigation state: after Cancel or saving, page 10's band end shows "Period accounting ↗" instead of "Back to the event ↗", and the grid's filters are gone (once page 10 is built; today the period header's back link loses the event origin the same way).
11. On a declared period (all of HDPE-TRAIN's Extruder 1 days) the statement takes its actual from the production loss event (`domain/accounting/declared-ledger.ts` `actualOf`), so an approved adjustment changes the measured actuals, not the statement's actual good production. Nothing on the form says so (pla-sme S6, invariant 1).

## What goes

| # | Thing | Where its content goes |
|---|---|---|
| 1 | Breadcrumb "Plans › Actuals & quality › …" and the `back` link | Header = eyebrow "Production loss analysis" + title (ruling 1); the way back is Cancel (ruling 3) |
| 1 | Description "Period … → … ." | The period → band, short form (ruling 2); the window → the Measurement window part, as the product's time (ruling 9) |
| 5 | Description "A manager approver who is not you approves it." | The form's help, "Who decides" (ruling 5) |
| 7 | "e.g. -5" and "(ticket, report, sample number)" in the labels | Placeholders of the two fields and the help (ruling 7); the validation messages keep their examples |
| 7 | "(optional)" on each window field | Once, in the part title "Measurement window (optional)" (ruling 7) |
| 8 | "(t)" in the product option | "Change (t)" only, following the chosen product (ruling 8) |
| 11 | Refusal title "The adjustment was not saved" | The server's reason is the title (ruling 11) |
| 14 | "(+03:30 Asia/Tehran)" after each time | The shell names the zone once (ruling 14) |

## What moves or changes look

| # | Thing | From → to |
|---|---|---|
| 2 | Period | Description sentence → band: read-only field "29 Oct · Day", then the unit "HDPE Extruder 1" (ruling 2) |
| 3 | Way out | Breadcrumb crumb + Cancel → Cancel only while the form is on screen; "Actuals & quality ↗" at the band end only when it is not (no access, load error) (ruling 3) |
| 4 | Declared basis | Not said → one warning note under the band on declared periods (ruling 4) |
| 5 | Form | Bare fields on the page → one card with one help button at its top right (ruling 5) |
| 6 | Fields | One eight-field grid → three titled parts, aligned columns: "Correction" (Product · Corrects / Change (t) · Basis), "Reason and evidence" (Reason, full width / Evidence), "Measurement window (optional)" (Measured from · Measured to); the selects take the 40 px form height (ruling 6) |
| 8 | Product options | "HDPE grade A (t)" → "HDPE grade A"; with several product slices "HDPE grade A · 00:00 – 14:00" (ruling 8) |
| 9 | Window rule | Not on screen → "Within 29 Oct 00:00 – 30 Oct 00:00" under the part title (the chosen product's time); time field "Choose the date first" when disabled (ruling 9) |
| 10 | Submit | Silent disabled while sending → "Proposing…"; disabled with "No product in this period to adjust." on a period without a product slice (ruling 10) |
| 11 | Refusals | Generic title, server field paths → the reason as title, this form's words for three codes and for the field names (ruling 11) |
| 12 | Return | Actuals & quality, no feedback, context lost → Actuals & quality at the new row (scrolled to and highlighted), the period page's event origin and grid filters kept, for Cancel too (ruling 12) |
| 13 | States | Loading skeleton, error without Retry, wrong role list → band skeleton, Retry (404: "Back to Period accounting"), the real role list (ruling 13) |
| 14 | Dates | "2026-10-29 00:00 (+03:30 Asia/Tehran)" → "29 Oct 00:00" (ruling 14) |

## What stays

**Frame**
- Route and path, lazy loading, no route gate (the page's own no-access state), its place ahead of the period wildcard, `Page` width, the period page's query carried in and back (`view`, `ledger`, …).

**Fields and values** (ids, order of the DTO, defaults)
- Product (`adjSlice`, first slice preselected), Corrects (`adjKind`, Gross output · Good output · Rejects · Rework, default Good output), Change (`adjQuantity`, signed `DecimalInput`, the chosen product's unit in the label), Basis (`adjBasis`, Measured · Estimated, default Measured), Reason (`adjReason`, two-row text area), Evidence (`adjEvidence`), Measured from / Measured to (plant calendar and zone, a date without a time means 00:00), the required markers and `aria-required`.

**Validation and payload**
- `validateAdjustment` with its six messages, shown on submit; `adjustmentBody` sends exactly the DTO fields (window only with both ends); the idempotency key; the server's checks.

**Actions**
- "Propose adjustment" and "Cancel" (words, order, primary / outline), the unsaved-changes guard on every in-app link and on reload, "Copy support reference" on a refusal.

**Roles**
- `canWritePeriods` (server `PERIOD_WRITERS`) for the form and the period page's button; approval stays on the period page (`ADJUSTMENT_APPROVERS`, separation of duties).

**Test ids**
- `adjustment-form`, `adjustment-save`, `field-error-adjSlice`, `field-error-adjQuantity`, `field-error-adjReason`, `field-error-adjEvidence`, `adjustment-propose` (period page).

## Rulings (D12: recommended options taken)

1. **Ruling: the header is the eyebrow "Production loss analysis" and the title "Propose an actuals adjustment". No breadcrumb, no back link, no description (`breadcrumbs={false}`, no `back`). The tab title is the header's default, "Production loss analysis · Propose an actuals adjustment".**
   - Why: owner header rule (eyebrow + title only); page 10 ruling 1 (same eyebrow, no trail); the trail's only link duplicated Cancel (ruling 3).
   - Cost if wrong: none (no test reads the description or the trail).

2. **Ruling: a band (`PageBand label="Period"`) states the object once: the period as a read-only field "29 Oct · Day" (`periodRowLabel`, page 9's short form; the design system's read-only input look), then the unit name "HDPE Extruder 1". No selector, no steppers.**
   - Why: owner object rule (the object first, stated once); same place and words as page 10's band, so the hand-off from the period page reads as one object. The form belongs to the period it was opened from; switching periods would discard typed values. The unit is not named on today's page; a correction names what it corrects (unit × day).
   - This is the SME "ask" O3 (the unit name added), resolved by D12.
   - Cost if wrong: one line in the band.

3. **Ruling: while the form is on screen, "Cancel" is the one way back and the band end stays empty. When the form is not on screen (no access, the period failed to load), the band end holds "Actuals & quality ↗" (outlined).**
   - Why: owner dialog rule (no duplicate actions: today the breadcrumb crumb and Cancel lead to the same address) and page rule (exits at the band end, main exit outlined with ↗); a page without the form still offers a way back.
   - Cost if wrong: one conditional link.

4. **Ruling: on a period whose own run is declared (`lossBasis === 'declared'` from `useReconciliation(periodId, view)`, the read the period page already holds), one warning note under the band: lead "Declared basis:" and "the statement takes its actual from the production loss event, not from the measured actuals this adjustment corrects." While that read loads or fails, no note; the form is never blocked by it.**
   - Why: `declared-ledger.ts` `actualOf` uses the OT actual of the production loss event and falls back to measured good only when the event has none (defect 11); pla-sme invariant 1 (a figure on another basis says so) and 19 (workflow truth); the period's own regime, not the policy in force (pla-sme §3.2). The fallback detail goes into the help (ruling 5).
   - This is the SME "ask" S6, resolved by D12. Whether adjustments should be offered on declared periods at all is a product question flagged in `build-tasks.md`.
   - Cost if wrong: one note and one (usually cached) read.

5. **Ruling: the fields sit in one card with one help button at its top right (`CardHelp`, `aria-label` "About this card: Actuals adjustment", dialog eyebrow "Production period", title "About actuals adjustments"). Sections: "What it does" (a correction of one product's measured actuals; raw data never change; once approved the period is recalculated with the adjustment as its own component), "Fields" (Product, each Corrects kind as the server applies it, Change and its sign, Basis, Reason, Evidence, Measured from / to with the half-open window), "Who decides" (a manager approver who is not you; the server refuses the author), "When it is refused" (impossible actuals, a window outside the product's time, a replaced product slice), "Declared periods" (OT actual first, measured good as fallback).**
   - Why: D10 (one help per card, all help in it); owner text rule (no sentences under the title); the description sentence and the label examples are help.
   - Cost if wrong: none.

6. **Ruling: three titled parts with aligned columns, through the shared `FormPart`: "Correction" (Product · Corrects; Change (t) · Basis), "Reason and evidence" (Reason across both columns; Evidence in the left column), "Measurement window (optional)" (Measured from · Measured to). The two selects take the 40 px form height of the inputs beside them.**
   - Why: owner dialog rule (titled parts, aligned columns; defect 6); D2-2 (form controls 40 px, filter bars 36 px); required parts first, the optional part last. Field ids and the DTO order are unchanged; page 12 reuses `FormPart` for one look.
   - Cost if wrong: none.

7. **Ruling: labels name the field only: "Change (t)" with the placeholder "e.g. -5", "Evidence" with the placeholder "Ticket, report or sample number", "Measured from" and "Measured to" (the part title says "optional" once). The validation messages keep their examples.**
   - Why: each fact once; examples are hints (placeholder, `text.muted`) and stand in the help; the sign rule is also in the error "Enter the correction, e.g. -5 (not zero)".
   - Cost if wrong: test regexes `/^Change/` and `/^Evidence/` still match.

8. **Ruling: product options name the product only; the unit stands once, in "Change (t)", and follows the chosen product. When the period has more than one product slice, each option adds its time in the period: "HDPE grade A · 00:00 – 14:00", "HDPE grade B · 14:00 – 00:00".**
   - Why: pla-sme M2 (unit once per heading); defect 5 (two slices of one product could not be told apart). Slice times come in the same response.
   - Cost if wrong: option text only.

9. **Ruling: the Measurement window part shows under its title "Within 29 Oct 00:00 – 30 Oct 00:00", the chosen product's time in the period (the period's window on a one-product period). The time field, disabled until a date is chosen, says why: "Choose the date first" (`title` on hover, accessible description), in the shared `DateTimeInput`.**
   - Why: the server refuses a window outside that time (422 `INVALID_RANGE`); the constraint stands where it applies, and the window leaves the header description (ruling 1). Design system §13 rule 15 (a dependent control says why it is disabled; defect 7). Shared change: every `DateTimeInput` caller.
   - Cost if wrong: one hint line; the shared reason is a title and a hidden description.

10. **Ruling: the buttons keep their words, order and looks ("Propose adjustment" primary, "Cancel" outline). While the request runs the primary reads "Proposing…" (as "Saving…" on Save lines). On a period without a product slice it is disabled with "No product in this period to adjust." (`DisabledReason`, `aria-describedby`).**
    - Why: owner visual rule (disabled says why; defect 9); the neighbour pattern for a running save.
    - Cost if wrong: none.

11. **Ruling: a refusal shows `FriendlyErrorAlert` without the fixed title, so the server's reason is the title ("The adjustment makes good quantity negative" / "Correct the adjusted quantities."). It gets `context={ADJUSTMENT_MESSAGES}`: `INVALID_QUANTITY` "The change cannot be zero" / "Enter a positive or a negative number; a negative number lowers the figure.", `INVALID_RANGE` "The measurement window is outside this product's time" / "Enter both ends within the product's time in the period, the end after the start.", `SLICE_SUPERSEDED` "This product's part of the period was replaced" / "The period was recalculated. Reload the page and choose the product again.". It gets `fields={ADJUSTMENT_FIELDS}` (the form's labels and choice labels for each DTO field).**
    - Why: defects 2–4; the reader learns what to correct. The shared texts stay as they are on every other screen.
    - Cost if wrong: wording only.

12. **Ruling: after a proposal the page returns to `…/actuals<query>#adjustment-<id>`: the period page scrolls to the new row, highlights it and announces it (the app-wide highlight target), where it reads "Waiting for approval". "Propose adjustment" on the period page passes its navigation state (event origin `listSearch`, grid filters `gridSearch`) to the form; Cancel and the return hand it back.**
    - Why: pla-sme O4 / D5 and design system G07 (context continuity; defect 10): page 10's band exits read that state. The row is the feedback of a saved proposal, through an anchor the period page already has (`adjustment-<id>`); no toast, nothing new on the period page.
    - This is the SME "ask" O4 (the return lands on the new row), resolved by D12.
    - Cost if wrong: one hash and one state prop.

13. **Ruling: while the period loads, the band shows a labelled skeleton field and the card a skeleton. A load error shows the shared error with "Retry" (`period.refetch`); on 404 "Back to Period accounting" (`/plans/:planId`) instead. The no-access text names the server's set: "Production engineers, production accountants and manager approvers propose adjustments."**
    - Why: pla-sme S8 and design system §9 (source-specific retry; defect 8); R3 (role words follow the server set; defect 1); wording as page 12's no-access text.
    - Cost if wrong: none.

14. **Ruling: dates on the page follow the owner's short form in the plant calendar and digits ("29 Oct · Day", "29 Oct 00:00", times only inside an option), with no zone per value; the date inputs keep the plant calendar and zone.**
    - Why: owner date rule; pla-sme M8 (zone named once, in the shell).
    - Cost if wrong: none.

15. **Ruling: the product's current actuals (good, gross, rejects) are not added to the form.**
    - Why: owner rule (nothing added unless needed); the Actuals card sits directly above "Propose adjustment" on the page the form opens from (page 10 ruling 20), and the server refuses an adjustment that would make the actuals impossible, now with its reason (ruling 11).
    - This is the SME "ask" U3, resolved by D12 with "no".
    - Cost if wrong: one read-only line from `slice.actuals`, no new request.

16. **Ruling: no tabs, no views row, no foot strip. The form's end is its two buttons.**
    - Why: one question (owner rule: tabs and the foot strip only for several questions or a work order of pages); the forward step is the submit, and the return lands on the period page (ruling 12).
    - Cost if wrong: none.

17. **Ruling: every field, id, default, required marker, validation message, the payload (exact DTO fields), the idempotency key, the unsaved-changes guard, the role gate and the route stay as they are.**
    - Why: owner rule (forms keep every field and validation); the API refuses any undeclared field (`whitelist + forbidNonWhitelisted`).
    - Cost if wrong: none.
