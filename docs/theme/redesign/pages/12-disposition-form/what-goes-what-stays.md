# Page 12 — Record a product disposition (`/plans/:planId/periods/:periodId/dispositions/new`, `?supersedes=<id>` to correct): what goes, what stays

Proposal, 2026-11-12, under standing approval D12. The recommended option is taken at every decision and recorded as a ruling below. Nothing is built yet.

Sample: `sample.html`. Use `?mode=new | recovery | correction` for the form's three uses, `?state=form | errors | refused | saving | noproduct | loading | nopermission | cannot | error` for its states, `&recover=list | loading | empty | error | truncated` for the Recovers list (with `mode=recovery`), `&period=declared | computed` for the declared note, `&help=open` for the help dialog and `&theme=night` for Night.

Figures in the sample:
- Live (HDPE-TRAIN, admin, baseline captured 10 Nov before page 1: `docs/theme/redesign/evidence/baseline/light-1440/plans__planId__periods__periodId__dispositions__new.png`): the 29 Oct day period of unit "HDPE Extruder 1", accounted on the declared basis, product "HDPE grade A" (t), defaults Produced from 29/10/2026 12:00 AM and Produced to 30/10/2026 12:00 AM (the period's window; the date fields in the plant's entry format, the time fields as the browser draws them), Downgrade preselected, Reprocessed ticked, empty fields; the five disposition classes and their labels from `ux-kit/disposition-labels.ts`; every field label, validation message, state text and button as the code produces them.
- Illustrative: lot codes, the approved dispositions offered under Recovers, the correction's prefilled figures and the server refusal shown in the refused state.

Before screenshot: the baseline above (admin, 1440, Day): breadcrumb, h1, the window sentence, the flat two-column grid, the 36 px selects beside 40 px inputs, Evidence one line lower than Lab released, Note alone in the left column. The app was not run for this proposal (code read; baseline only). Live captures at 1440 / 1000 / 390 in Day and Night come with the build. SME & functional check: `sme-check.md`. Build list: `build-tasks.md`.

This is a **form page** of the period (page 10), opened from "Record disposition" and "Correct this disposition…" on the period's Actuals & quality tab. It takes the form pattern of page 11 (Propose an actuals adjustment, `../11-adjustment-form/`): eyebrow + title, a read-only period band, the declared note, one card with one help button and titled parts, Cancel as the one way back, the return landing on the new row. Where the two forms differ, the reason is the record: a disposition belongs to a product and a production interval (which may reach beyond the period), an adjustment to one product slice of the period.

Shared pieces, said once (each changes everywhere it is used):
- From page 11 (built there or here, whichever builds first): `FormPart` (`ux-kit/form-part.tsx`, `fieldset` + `legend`, two aligned columns) and its 40 px form select class; the read-only period band (`PageBand label="Period"`, read-only field + unit name); the declared note (`WarningNote`, lead "Declared basis:"); the shared `DateTimeInput` time field that says "Choose the date first" while disabled; the help pattern (eyebrow "Production period", "About …"); the navigation-state round trip (`listSearch`, `gridSearch`) and the return to the new row.
- `DISPOSITION_MESSAGES` (new map in `ux-kit/errors/messages-context.ts`, beside page 11's `ADJUSTMENT_MESSAGES`): codes worded for this form only.
- From page 9 / 10 (reused, built there): `periodRowLabel` short form ("29 Oct · Day"), `CardHelp`, `DataState` with Retry and `back`.

## What is there today (code)

Code:
- Route: `app/routes/production-planning.tsx` line 63, lazy `RecordDispositionPage`, gate `canReachPeriodQuality` (analysis readers or disposition writers), gate title "Product dispositions". Entry points: `dispositions/dispositions-section.tsx` ("Record disposition", outline button with the add icon; "Correct this disposition…" link with `?supersedes=<id>`; both keep the period page's query, neither passes its navigation state).
- Page: `dispositions/record-disposition-page.tsx` (77 lines: header, `useCorrected`, permission and correction states, return path).
- Form: `dispositions/disposition-form.tsx` (92), `dispositions/recovery-fields.tsx` (47).
- Model: `model/disposition-form.ts` (111: values, `emptyDisposition`, `correctionOf`, `canCorrect`, `validateDisposition`, `dispositionBody`), `ux-kit/disposition-labels.ts` (class and state labels, `LOT_DISPOSITION_CLASSES`, `RECOVERABLE_CLASSES`).
- Command: `hooks/use-disposition-commands.ts` (`useProposeDisposition`: `POST /v2/lot-dispositions` with an idempotency key; invalidates the tenant's production periods).
- Server: `v2/quality-dispositions/lot-disposition-v2.dto.ts` (`LotDispositionCreateDto`: unitId, productId, lotCode ≤ 64, dispositionClass, quantity (decimal string), uom, productionStart, productionEnd, labReleasedAt?, recoveryOfId?, remeasured?, productionEventId?, supersedesId?, reason? ≤ 2000, evidenceRef? ≤ 2000); `quality-dispositions/lot-disposition-rules.ts` and `lot-dispositions.service.ts` (422 INVALID_QUANTITY, INVALID_RANGE, INVALID_RECOVERY, NOT_RECOVERABLE, UOM_MISMATCH, RECOVERY_EXCEEDS_DISPOSITION, INVALID_SUPERSEDE, INVALID_REFERENCE); `disposition-roles.ts`.

| Region | Controls and content |
|---|---|
| Page header | Breadcrumb from the route: "Plans › Actuals & quality › Record a product disposition" ("Plans" plain text for a role that cannot open it); the back target is folded into the trail as "Actuals & quality". h1 "Record a product disposition", or "Correct a product disposition" with `?supersedes=`. Description, once the period is loaded: "Period 2026-10-29 00:00 (+03:30 Asia/Tehran) → 2026-10-30 00:00 (+03:30 Asia/Tehran). A Quality / Lab approver who is not you approves it." plus "; the approved disposition stays in force until then" on a correction. Tab title "Record a product disposition · <app name>" |
| Form (no card, two columns from `sm`) | **Product** * (native select, 36 px, one option per period slice, product name; disabled without a reason on a correction) · **Lot number** * (input 40 px, max 64) · checkbox across both columns "Recovery of reworked material (saleable again; first-pass good is not changed)" · then either **Disposition** * (native select, 36 px: "Wide-spec grade (ordered, good)", "Downgrade / off-grade (sold at a discount)" (default), "Transition off-grade", "Scrap", "Rework / recycle") or, with the box ticked, **Recovers** * (native select: "— choose the original disposition —" and one option per approved downgrade, transition off-grade or rework of the unit produced before the period's end, "<lot> · <class label> · <quantity> <unit>", first 200 only) and the checkbox "Reprocessed through this unit's production meter (not new output)" (ticked by default) · **Quantity (t)** * (decimal input; the unit is the chosen product's slice unit, "t" when the slice has none) · **Produced from** * and **Produced to** * (date + time on the plant clock, default the period's window) · **Lab released (optional)** (date + time) · **Evidence (lab certificate, sample number)** (input, optional) · **Note (optional)** (textarea, 2 rows) |
| Actions | Alert titled "The disposition was not saved" with the plain-language reason and "Copy support reference" when the server refuses. "Record disposition" (or "Propose the correction"), disabled while saving with no word; "Cancel" (outline link to Actuals & quality, the period page's query kept, `supersedes` dropped). Unsaved-changes guard on Cancel, links, back and reload |
| Validation (browser) | "Choose the product", "Enter the lot number", "Enter the quantity (above zero)", "Enter when the lot was produced", "The end must be after the start", "Choose the disposition this material recovers" (recovery), each under its field. The server checks the future, recovery bounds, units and scope (422 codes above) |
| Payload | Exactly the DTO fields: unitId (the period's unit), productId, lotCode (trimmed), dispositionClass (`recovered` when the box is ticked), quantity, uom, productionStart, productionEnd, and only when set labReleasedAt, evidenceRef, reason, recoveryOfId + remeasured (recovery only), supersedesId (correction only). `productionEventId` is never sent |
| After saving | Back to `…/periods/:periodId/actuals` with the query; the new row is somewhere in the list as "Waiting for approval", nothing points at it; the period page's navigation state (event origin, grid filters) is lost |
| States | No disposition role: "No access" with "Operators, production engineers, production accountants, manager approvers and Quality / Lab approvers record dispositions.". A correction of a row that cannot be corrected: "No data" with "This disposition cannot be corrected: it is not approved, it was already corrected, or a correction of it is waiting for approval.". Period loading: skeleton; period failed: the error with "Copy support reference", no Retry. Exit from every state: the breadcrumb only |

By role (server role sets `DISPOSITION_WRITERS` / `DISPOSITION_APPROVERS`; the screen follows them):
- admin (SuperAdmin): records and corrects; may later approve its own (separation of duties bypassed, DECISIONS 2026-10-16).
- reza, maryam (manager_approver), sara (production_accountant), leila, shirin (production_engineer): record and correct; never decide.
- neda (quality_approver): records and corrects; decides other people's dispositions on the period page, never her own.
- omid (operator): records and corrects; reaches only the period's Actuals & quality, which is also where this form returns. No money is on this page for anyone.
- farid (reliability_engineer), mina, arman, darya, kamran, bahram, viewer: reach the route (analysis readers) and see the "No access" state.

### Items hidden today

- Recovers and "Reprocessed through this unit's production meter" show only with the recovery box ticked (by design: one record kind at a time).
- Approved dispositions beyond the 200 newest of the unit are never offered under Recovers, and nothing says so.
- Contract fields shown nowhere and not added: `productionEventId` (the DTO accepts a link to the production event; the form has no such field), the remaining recoverable quantity of an original (only the server knows it, in RECOVERY_EXCEEDS_DISPOSITION).

### Repetitive text

- The period window twice: the description and the default values of Produced from / Produced to (same instants).
- The time zone twice in the description; the shell header already names it.
- "Actuals & quality" twice as a way back: the breadcrumb's last link and Cancel (same target, same page).
- "(optional)" on two labels while the required fields carry "*".
- Explanations inside labels: "(saleable again; first-pass good is not changed)", "(not new output)", "(lab certificate, sample number)".

### Defects found while reading

1. On a correction, when the read of the period's dispositions fails, the page stays on the loading skeleton for ever (`useCorrected` returns "still loading" whenever `list.data` is missing, error included).
2. The period read error has no Retry.
3. Recovers says nothing while its list loads, when it fails, when no approved downgrade, transition off-grade or rework exists (only "— choose the original disposition —"), or when more than 200 approved dispositions exist (older ones silently missing; design system §13 rule 15). Option quantities print the stored decimal string without plant digits.
4. A product that ran twice in the period (two slices) is listed twice under Product, with the same value.
5. A period without slices offers an empty Product list; "Choose the product" can never be satisfied and nothing says why.
6. Product is disabled on a correction without a reason (owner rule; design system §13 rule 15).
7. Rows do not align: the selects are 36 px beside 40 px inputs and date fields; with the recovery box ticked the Produced from / to pair splits over two rows (Quantity | Produced from, Produced to | Lab released).
8. Server refusals read wrong on this form: an end in the future (or a recovery produced before its original) reads "Make sure the start is before the end." (INVALID_RANGE's generic text); UOM_MISMATCH reads "Use the same unit as the plan or rate."; NOT_RECOVERABLE and INVALID_RECOVERY show server sentences with API names ("transition_off_grade", "recoveryOfId"). Refused fields are named by humanized server paths, not the form's labels.
9. "Recovery of reworked material" shares the word with the statement's "Verified recovery" (an offset of output above the baseline rate), although recovered material is reported, not credited against the plan (DECISIONS 2026-10-15, E3). pla-sme M6.
10. "Record disposition" is disabled while saving without saying so.
11. On a declared period (all HDPE-TRAIN Extruder 1 days) the statement takes actual good production from the day's production loss event (`declared-ledger.ts` `actualOf`); an approved disposition reclassifies the measured actuals, which count there only when that event carries no actual. The form says nothing (pla-sme S6), as on page 11.
12. Leaving the form drops the period page's navigation state: after Cancel or saving, page 10's band end shows "Period accounting ↗" instead of "Back to the event ↗" and the grid's filters are gone (same as page 11 defect 10).
13. The quantity unit falls back to "t" when the product's slice has no unit, and that "t" is sent as `uom` (an assumed unit). Data, not layout; flagged in `build-tasks.md`.

## What goes

| # | Thing | Where its content goes |
|---|---|---|
| 1 | Breadcrumb "Plans › Actuals & quality › …" and the back target | Gone; the way back is Cancel (same target) or, without the form, the band end (rulings 1, 3) |
| 2 | Description "Period 2026-10-29 00:00 (+03:30 Asia/Tehran) → 2026-10-30 00:00 (+03:30 Asia/Tehran)." | The band names the period once, "29 Oct · Day", and its unit; the window stays as the default of Produced from / to; the zone is named by the shell (ruling 2) |
| 5 | "A Quality / Lab approver who is not you approves it" and "; the approved disposition stays in force until then" | The form's help dialog, "Who decides" (ruling 5) |
| 8 | Label explanations "(saleable again; first-pass good is not changed)", "(not new output)", "(lab certificate, sample number)", "(optional)" ×2 | Help dialog "Fields"; the evidence example becomes the placeholder; "(optional)" once, in the part title "Evidence (optional)" (rulings 6, 8) |

## What moves or changes look

| # | Thing | From → to |
|---|---|---|
| 1 | Header | Breadcrumb + h1 + description → eyebrow "Production loss analysis" + title (ruling 1) |
| 2 | Period | Window sentence → read-only band: field "29 Oct · Day", then "HDPE Extruder 1"; no selector, no steppers (ruling 2) |
| 3 | Way back | Breadcrumb + Cancel → Cancel while the form is on screen; "Actuals & quality ↗" (outlined) at the band end when it is not (ruling 3) |
| 4 | Declared periods | Nothing → one warning note under the band (ruling 4) |
| 5 | Help | Sentences in the header and labels → one card, one help button at its top right (D10), dialog "About product dispositions" (ruling 5) |
| 6 | Field layout | One flat grid → three titled parts with two aligned columns: **Lot** (Product · Lot number; Recovered from rework; Disposition or Recovers · Quantity; Reprocessed… on a recovery) · **Production interval** (Produced from · Produced to) · **Evidence (optional)** (Lab released · Evidence; Note across both columns). Lab released moves after the interval into Evidence (ruling 6) |
| 7 | Select height | 36 px → 40 px, the height of the inputs beside them (ruling 7) |
| 8 | Labels | See the word table (ruling 8) |
| 9 | Disabled Product (correction), empty Product (no slice), Record while saving | Silent → "A correction keeps the product."; "No product in this period to record." on Product and Record; "Recording…" / "Proposing…" (ruling 9) |
| 10 | Recovers list | Silent → loading text, error with Retry, empty reason (select disabled), "Only the 200 newest approved dispositions are listed." when more exist; option quantity in plant digits (ruling 10) |
| 11 | Product options | One per slice → one per product (ruling 11) |
| 12 | Page states | Skeleton, error without Retry, endless loading on a failed correction read → band and card skeletons; Retry on both reads; "Back to Period accounting" on not found (ruling 12) |
| 13 | Server refusals | Fixed title + generic or API words → the code's own title and the form's words; refused fields named by the form's labels (ruling 13) |
| 14 | After saving | Actuals & quality, nothing pointed at, context lost → Actuals & quality at the new row (highlighted) when its interval overlaps the period, with the period page's navigation state kept, Cancel too (ruling 14) |
| 15 | Actions | Loose row → footer row under a divider at the card's end, same order (primary, then Cancel), the refusal alert directly above (ruling 15) |

## What stays

- Every field, its order inside its part, its default and its validation: Product, Lot number (max 64), the recovery box, Disposition with its five classes, labels and default "Downgrade / off-grade (sold at a discount)", Recovers and its source rule (approved downgrade, transition off-grade or rework of the unit produced before the period's end), Reprocessed (ticked by default), Quantity with the product's unit, Produced from / to (default the period's window), Lab released, Evidence, Note.
- Correction mode: `?supersedes=<id>`, prefilled lot, product, class, quantity, interval and lab release, evidence and note empty, `canCorrect` rule, the "cannot be corrected" text, title "Correct a product disposition", button "Propose the correction".
- The payload builder `dispositionBody` (exactly the DTO fields), the idempotency key, the period invalidation, the payload contract test.
- Buttons "Record disposition" / "Propose the correction" and "Cancel" (words, order, primary / outline), the unsaved-changes guard, the return to Actuals & quality with the period page's query (`supersedes` dropped), "Copy support reference".
- The route, its gate and gate title, the "No access" text naming the five roles, every test id (`disposition-form`, `disposition-save`, `field-error-<id>`, `disposition-record`, `disposition-correct`), field ids (`dispProduct`, `dispLot`, `dispRecovery`, `dispClass`, `dispRecoveryOf`, `dispRemeasured`, `dispQuantity`, `dispEvidence`, `dispReason`).
- Sizes and density (D2-2): inputs, date fields, textarea and checkboxes as today; the page width "default".

## Word changes

| Where | Was | Now |
|---|---|---|
| Header | — | Eyebrow "Production loss analysis" |
| Header | Breadcrumb "Plans › Actuals & quality › Record a product disposition" | — |
| Header | "Period 2026-10-29 00:00 (+03:30 Asia/Tehran) → 2026-10-30 00:00 (+03:30 Asia/Tehran). A Quality / Lab approver who is not you approves it." | Band "29 Oct · Day" · "HDPE Extruder 1"; the sentence in the help, "Who decides" |
| Declared note | — | "Declared basis: the statement takes its actual from the production loss event, not from the measured actuals this disposition reclassifies." |
| Recovery box | "Recovery of reworked material (saleable again; first-pass good is not changed)" | "Recovered from rework" |
| Reprocessed box | "Reprocessed through this unit's production meter (not new output)" | "Reprocessed through this unit's production meter" |
| Lab field | "Lab released (optional)" | "Lab released" (part title "Evidence (optional)") |
| Evidence field | "Evidence (lab certificate, sample number)" | "Evidence", placeholder "Lab certificate or sample number" |
| Note field | "Note (optional)" | "Note" |
| Product on a correction | (disabled, no text) | "A correction keeps the product." |
| Product without slices | (empty list) | "No product in this period to record." (also on the disabled Record button) |
| Record while saving | "Record disposition" / "Propose the correction" (disabled) | "Recording…" / "Proposing…" |
| Recovers | "— choose the original disposition —" only | plus "Loading approved dispositions…" / "Approved dispositions could not be loaded." + Retry / "No approved downgrade, transition off-grade or rework of this unit to recover." / "Only the 200 newest approved dispositions are listed." |
| Refusal alert title | "The disposition was not saved" (every refusal) | The code's title (table below in ruling 13) |
| Refusal INVALID_RANGE | "Make sure the start is before the end." | "The production interval is not valid" / "The end must be after the start and not in the future; a recovery starts after the disposition it recovers." |
| Refusal UOM_MISMATCH | "Use the same unit as the plan or rate." | "The unit does not match the original" / "A recovery is recorded in the unit of the disposition it recovers." |
| Refusal NOT_RECOVERABLE | server sentence with "transition_off_grade" | "This disposition cannot be recovered" / "Only an approved downgrade, transition off-grade or rework is recovered. Choose another one under Recovers." |
| Refusal INVALID_RECOVERY | server sentence with "recoveryOfId" | "The disposition to recover is not approved" / "Choose another one under Recovers." |
| Refusal INVALID_SUPERSEDE | server sentence | "This disposition can no longer be corrected" / "It is not approved any more, or another correction of it was approved. See its state on Actuals & quality." |
| Refusal RECOVERY_EXCEEDS_DISPOSITION | "Some values were not accepted" / server sentence | "More than is left to recover" / server sentence kept ("At most 1.2 t of this disposition is left to recover.") |
| State screens | breadcrumb | Band end "Actuals & quality ↗"; on not found "Back to Period accounting" |

## Rulings (D12: recommended options taken)

1. **Ruling: the header is the eyebrow "Production loss analysis" and the title "Record a product disposition" ("Correct a product disposition" with `?supersedes=`). No breadcrumb, no back link, no description (`breadcrumbs={false}`, no `back`). The tab title is the header's default, "Production loss analysis · Record a product disposition".**
   - Why: owner header rule (eyebrow + title only); page 10 ruling 1 and page 11 ruling 1.
   - Cost if wrong: none (no test reads the description or the trail).

2. **Ruling: a band (`PageBand label="Period"`) states the object once: the period as a read-only field "29 Oct · Day" (`periodRowLabel` short form), then the unit name "HDPE Extruder 1". No selector, no steppers. The window sentence and its zone go.**
   - Why: page 11 ruling 2 (same band, same words as page 10's band, so the hand-off reads as one object); each fact once — the window is the default of Produced from / to, the shell names the zone. The unit is new on this page; the disposition is recorded on that unit (`unitId`). Switching periods would discard typed values.
   - This is the SME "ask" O3 (the unit name added), resolved by D12.
   - Cost if wrong: one line in the band.

3. **Ruling: while the form is on screen, Cancel is the one way back and the band end stays empty. When the form is not on screen (no access, cannot be corrected, a failed read), the band end holds "Actuals & quality ↗" (outlined) to the same return path.**
   - Why: owner rule "no duplicate actions" (the breadcrumb's last link and Cancel led to the same page); page 11 ruling 3.
   - Cost if wrong: one conditional link.

4. **Ruling: on a period whose own run is declared (`lossBasis === 'declared'` from `useReconciliation(periodId, view)`, as page 11), one warning note under the band: lead "Declared basis:" and "the statement takes its actual from the production loss event, not from the measured actuals this disposition reclassifies." No note while that read loads or fails; the form is never blocked by it.**
   - Why: `declared-ledger.ts` `actualOf` (defect 11); pla-sme invariants 1 and 19, S6; the period's own regime (pla-sme §3.2); the same note and words as page 11 ruling 4. The fallback (measured good when the event carries no actual) goes into the help.
   - This is the SME "ask" S6, resolved by D12.
   - Cost if wrong: one note and one (usually cached) read.

5. **Ruling: the fields sit in one card with one help button at its top right (`CardHelp`, `aria-label` "About this card: Product disposition", dialog eyebrow "Production period", title "About product dispositions"). Sections, as page 11's: "What it does" (what became of a lot made on this unit, or reworked material saleable again), "Fields" (each class, Recovered from rework — not the statement's "Verified recovery", Reprocessed through this unit's production meter, Quantity, Produced from / to — production, not lab time, shared over the periods it overlaps, Lab released, Evidence, Note), "Who decides" (a Quality / Lab approver who is not you; once approved the overlapped periods are recalculated; on a correction the approved disposition stays in force until then), "When it is refused" (the server's checks), "Declared periods" (OT actual first, measured good as fallback).**
   - Why: D10 (one help per card, all help in it); owner text rule (no sentences under the title, no explanations in labels); pla-sme M4, M6 and E3 need the class meanings and the recovery meaning on the page.
   - Cost if wrong: none.

6. **Ruling: three titled parts with two aligned columns, through the shared `FormPart` (page 11): "Lot" (Product · Lot number; Recovered from rework; Disposition or Recovers · Quantity; Reprocessed… on a recovery) · "Production interval" (Produced from · Produced to) · "Evidence (optional)" (Lab released · Evidence; Note across both columns). Lab released moves from after the interval into Evidence; the from / to pair shares one row in every mode.**
   - Why: owner form rule (titled parts, aligned columns; defect 7); pla-sme O1 (which lot, what became of it, when it was made, the evidence); SME E3: the production interval aligns the actuals, the lab release is evidence of the decision, not accounting time. "(optional)" once in the part title, as page 11's "Measurement window (optional)".
   - Cost if wrong: Lab released back beside the interval (one move).

7. **Ruling: the native selects (Product, Disposition, Recovers) take the 40 px form height of the inputs and date fields beside them (page 11's form select class).**
   - Why: aligned rows (defect 7); D2-2 (form controls 40 px, filter bars 36 px); the shorter controls grow, nothing shrinks.
   - Cost if wrong: one class.

8. **Ruling: labels name the field only (word table). The recovery box reads "Recovered from rework", the class's own label, which the period page's Disposition column shows for such rows; the parentheticals go into the help; required fields keep "*"; the evidence example becomes the placeholder "Lab certificate or sample number".**
   - Why: owner text rule; pla-sme M6 — "Recovery" is the statement's word for an offset that a recovered quantity is not (defect 9); same word, same thing as the table; page 11 ruling 7 (examples as placeholders).
   - Cost if wrong: labels back; the e2e selectors follow.

9. **Ruling: disabled controls say why: Product on a correction ("A correction keeps the product.", hint + `aria-describedby`); a period without slices disables Product and the primary button with "No product in this period to record." (`DisabledReason`); while the request runs the primary reads "Recording…" ("Proposing…" on a correction). The Lab released time field says "Choose the date first" through page 11's shared `DateTimeInput`.**
   - Why: owner visual rule (disabled says why; defects 5, 6, 10); page 11 ruling 10 ("Proposing…"), the neighbour pattern for a running save.
   - Cost if wrong: three short texts.

10. **Ruling: Recovers states what its list holds: "Loading approved dispositions…" while it loads; "Approved dispositions could not be loaded." with Retry on failure; the select disabled with "No approved downgrade, transition off-grade or rework of this unit to recover." when the list is empty; "Only the 200 newest approved dispositions are listed." when the server has more (`nextCursor`). Option text keeps its parts, the quantity in plant digits through the shared quantity format.**
    - Why: pla-sme S3, S8; design system §13 rule 15 (every truncation said) (defect 3).
    - Cost if wrong: four short texts.

11. **Ruling: Product lists each product once (its first slice, in slice order), by product name only.**
    - Why: defect 4; the value sent is the product id either way. Page 11 shows slice times instead because an adjustment names a slice; a disposition names a product.
    - Cost if wrong: none (same values).

12. **Ruling: while the period loads, the band shows a labelled skeleton field and the card a skeleton. A failed period read shows the shared error with Retry (`period.refetch`), and on not found "Back to Period accounting" (`/plans/:planId`) instead; on a correction, a failed read of the period's dispositions shows its error with Retry instead of the endless skeleton. The "cannot be corrected" and "No access" texts stay word for word.**
    - Why: pla-sme S8 (one error, one Retry per failed request); defects 1, 2; page 11 ruling 13.
    - Cost if wrong: none.

13. **Ruling: a refusal shows `FriendlyErrorAlert` without the fixed title, so the code's title names what went wrong, with `context={DISPOSITION_MESSAGES}` (INVALID_RANGE, UOM_MISMATCH, NOT_RECOVERABLE, INVALID_RECOVERY, INVALID_SUPERSEDE with title and text; RECOVERY_EXCEEDS_DISPOSITION with a title only, so the server's sentence with the quantity left stays the text) and `fields={DISPOSITION_FIELDS}` (the form's labels and class labels per DTO field).**
    - Why: defect 8; names, not API keys (owner text rule); page 11 ruling 11 (same alert behaviour). The shared texts stay as they are on every other screen.
    - Cost if wrong: wording only.

14. **Ruling: after a save the page returns to `…/actuals<query>#disposition-<id>` when the saved production interval overlaps the period's window (the period page scrolls to the row, highlights and announces it, "Waiting for approval"), else to `…/actuals<query>` as today. "Record disposition" and "Correct this disposition…" pass the period page's navigation state (`listSearch`, `gridSearch`) to the form; Cancel and the return hand it back.**
    - Why: page 11 ruling 12; pla-sme O4 / D5 and design system G07 (defect 12). The overlap check keeps the anchor off rows this period does not list (an interval may lie in another period), so the period page never seeks a row that is not in its list; it compares two instants, no business figure.
    - This is the SME "ask" O4, resolved by D12.
    - Cost if wrong: one hash and one state prop.

15. **Ruling: the actions sit in the card's footer row under a divider, in today's order and looks ("Record disposition" / "Propose the correction" primary, then "Cancel" outline), with the refusal alert directly above. No tabs, views row or foot strip.**
    - Why: owner form rule (short one-line buttons, no duplicate actions); page 11 ruling 16 (one question; the forward step is the submit).
    - Cost if wrong: none.

16. **Ruling (SME ask): the default class stays "Downgrade / off-grade (sold at a discount)".**
    - Why: an independent Quality / Lab approver checks the class before it counts (ISO 9001 §8.7, release by an authorised person; DECISIONS 2026-10-15); removing the default adds a validation, outside move and regroup.
    - Cost if wrong: an unnoticed default reaches the approver, who rejects it.

17. **Ruling (SME ask): the "t" fallback for a product slice without a unit stays on this page and is flagged to backend / data (`build-tasks.md`).**
    - Why: the body needs a `uom`; refusing to save without one is a new rule. HDPE-TRAIN slices all carry "t".
    - Cost if wrong: a disposition in an assumed unit on a plant whose slices lack one.

18. **Ruling (SME ask): Evidence stays optional, also on a correction.**
    - Why: the server contract has it optional; the Quality / Lab approver decides whether the evidence suffices.
    - Cost if wrong: corrections without a reference reach the approver.

19. **Ruling (SME ask): beyond the 200 newest approved dispositions, Recovers only says so (ruling 10); a search or "load more" under Recovers is backlog, flagged for the owner.**
    - Why: a search adds a capability (owner's call); the truncation is stated now.
    - Cost if wrong: an older original cannot be chosen until then (as today, but now visible).

20. **Ruling: nothing else is added: no new field, figure, money, link target or validation; the payload, defaults, test ids, field ids, role gate, unsaved guard and route stay. Sizes and density stay (D2-2).**
    - Why: standing page rules; forms keep every field and validation; the API refuses any undeclared field.
    - Cost if wrong: none.
