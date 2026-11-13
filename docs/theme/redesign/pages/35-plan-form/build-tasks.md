# Build tasks — page 35 (Plan form: new plan, new version, edit draft)

**Assumes the Recommended answer of every Ask** in `what-goes-what-stays.md`: Ask 35.1 (b) a notice in place on the three wrong addresses; Ask 35.2 (a) the shared plan search for "Start from an existing plan"; Ask 35.3 (a) the change reason required on drafts of version 2 and later, prefilled. With those answers, rulings 1–19 and the SME check (`sme-check.md`) are the build. If an Ask is answered otherwise: Ask 35.1 (a) replaces task R4's notices with `<Navigate replace>` to the plan page (`?version=<n>`) or the open draft's edit address; (c) drops R4; Ask 35.2 (b) keeps the select with the corrected hint "Only the first 200 plans are listed." (R8 shrinks to the hint), (c) keeps it as is; Ask 35.3 (b) drops the `needsReason` change in R10 and keeps the prefill of ruling 13.

Build after pages 33 and 34 on the same branch: Cancel returns to the `back` they hand.

Rules:
- Test first.
- Files ≤ 400 lines (hard stop 500), components ≤ 150 lines, functions ≤ 40 lines, ≤ 4 parameters.
- Tokens only; no hex, no px font sizes.
- Nothing added or removed beyond the rulings and the answered Asks. No file is deleted.
- No business figure in the browser: the form checks the request's shape only (`validatePlanForm`); targets come from the server preview.
- The payloads (`planCreateBody`, `planChangeBody`: exact DTO fields, `stream: 'sequential'`), idempotency keys, If-Match and the 422 / 412 handling stay; ids stay.
- Run Vitest from `D:/` (uppercase), by folder.
- Tick each task when its tests pass.

## Depends on

- Page 33: route gate eyebrow; "New plan" hands `?back=`.
- Page 34: "Edit draft" and "Create new version" hand `?back=` with the shown `?version`.
- Page 9: `usePlanOptions`, `planOptionLabel` (every plan on demand) for Ask 35.2.
- Shared pieces already built: `PageBand`, `Section framed` + `help`, `CardHelp`, `FormPart`, `FORM_SELECT_CLASS`, `DisabledReason`, `ObjectSearchSelect` (single), `VersionStateBadge`, `ExitGlyph`, `useReturnTo`, `useUnsavedChangesGuard` / `hasUnsavedChanges`, `PlantDateTimeField` / `DateTimeInput` (X25), `DecimalInput`, `RefusalNotice`, `ConfirmDialog`, `DataState`.

## Files to change

| # | File | Lines now → est. | Change |
|---|---|---:|---|
| R1 | `src/features/plans-profiles-calendars/plans/plan-form-page.tsx` | 65 → ~85 | `PageHeader eyebrow="Daily operations"` + "New plan" / "New version" / "Edit draft" (`breadcrumbs={false}`, no `back`, no `description`; `documentTitle` with the plan name in version modes); `back = useReturnTo(fallback, ['/planning'])` for Cancel; `PlanFormBand` in version modes; `PlanFormGate` (R4) decides form, refusal or notice |
| R2 | `src/features/plans-profiles-calendars/plans/plan-form-band.tsx` (new) | — → ~50 | `PageBand label="Plan"`: read-only plan field (the design system's read-only input look), unit name, "From version 1" / "Version 2" + `VersionStateBadge`, the scenario name (`usePlanScenarios`); `end` = "Plan ↗" only when the form is not shown (ruling 2) |
| R3 | `src/features/plans-profiles-calendars/plans/plan-form.tsx` | 114 → ~95 | `Section framed title="Details" help={planFormHelp(mode)}` around the parts (R5); `RefusalNotice`; the generated-periods warning note in edit mode when `version.periodsGeneratedAt` (ruling 12); `SaveButton` "Save draft" / "Saving…" (`plan-save`); "Cancel" link to `back`; `useUnsavedChangesGuard(form.dirty)` unchanged; `data-testid="plan-form"` kept |
| R4 | `src/features/plans-profiles-calendars/plans/plan-form-gate.tsx` (new) | — → ~80 | `planFormGate({ kind, plan, version, canWritePlans })` → `'form' \| 'no-write' \| 'frozen' \| 'submitted' \| 'open-exists'` (pure, in `model/plan-form-gate.ts`, ~30) and the component rendering the refusal of ruling 10 or the notices of Ask 35.1 (b) with their links ("New version" for writers, "Plan ↗", "Edit draft" to the open version) |
| R5 | `src/features/plans-profiles-calendars/plans/plan-form-parts.tsx` (new; from `HeaderFields`, `TargetFields`) | — → ~120 | `FormPart` "Plan" (Name* · Unit*; Scenario — create only; Unit only in version modes), "Window" (Window start* · Window end* with its hint), "Targets" (Basis · Distribution; Plan target* with the basis hint), "Change reason" (required by `needsReason`); selects get `FORM_SELECT_CLASS` (R11) |
| R6 | `src/features/plans-profiles-calendars/plans/slices-editor.tsx` | 83 → ~90 | Part "Products": per product a `fieldset` with legend "Product 1" and "Remove product 1" (ghost; `DisabledReason` "A plan needs at least one product." with one row) at its end; fields Product* · Product target (hint); Campaign start · Campaign end (hint "Empty: the whole window."); Weight (hint); rule between products, no box; "Add product"; `slices`, `slice-row`, ids `slice-<n>-…` kept |
| R7 | `src/features/plans-profiles-calendars/plans/manual-targets-editor.tsx` | 29 → ~45 | `FormPart` "Manual shift targets" with the one-line hint; option labels "Product 1 · <product name>" (needs `productName`); words without "slice"; rows and ids kept |
| R8 | `src/features/plans-profiles-calendars/plans/copy-from-plan.tsx` | 42 → ~50 | `FormPart` "Start from an existing plan" (open; hint = today's description); `ObjectSearchSelect mode="single" label="Plan to copy"` over `usePlanOptions()` (loads every page on focus, page 9), empty "No plans to copy yet."; "Copy into this plan" (outline, `plan-copy-apply`) with `DisabledReason` "Choose a plan to copy first."; what it copies unchanged (`copiedPlanValues`) (Ask 35.2) |
| R9 | `src/features/plans-profiles-calendars/model/plan-form.ts` | 170 → ~174 | `planFormOf(plan, version, timezone, { keepReason })` keeps `version.changeReason` for edit (ruling 13); `validatePlanForm` messages without "slice" / "header target" (ruling 5): "Add at least one product", "Choose a product", "A quantity plan needs a plan target (or a target on every product)"; keys unchanged |
| R10 | `src/features/plans-profiles-calendars/hooks/use-plan-form.ts` | 62 → ~66 | `initialPlanValues` passes `keepReason` for edit; `needsReason = kind === 'new-version' \|\| (kind === 'edit' && version.version > 1)` (Ask 35.3) |
| R11 | `src/features/plans-profiles-calendars/components/native-select.tsx` | 45 → ~48 | Opt-in `size?: 'band' \| 'form'` (default `band`, today's `h-9`); `form` uses `FORM_SELECT_CLASS` (40 px). Other callers unchanged |
| R12 | `src/features/plans-profiles-calendars/plans/create-version-confirm.tsx` | 37 → ~38 | "Creating…" on the button while pending; dialog words unchanged |
| R13 | `src/features/plans-profiles-calendars/model/plan-form-help.ts` (new) | — → ~110 | `planFormHelp(mode)` → `CardHelpContent`, eyebrow "Plan", title "About plans and versions", parts of ruling 3; no "server", "slice", "header" |

Every touched component stays under 150 lines; `plan-form.ts` stays under 180.

## Tests to write first

T1 — `src/features/plans-profiles-calendars/page35-plan-form.test.tsx` (new; the three pages at their routes with `MemoryRouter`, fixtures: the HDPE-TRAIN plan (version 1 approved, change reason stored), an open draft version 2 with `changeReason: 'Planning rate revised'` and `periodsGeneratedAt` set, a submitted version 2; `actAs` per role)
- `header`: "New plan", "New version", "Edit draft" as h1 under the eyebrow "Daily operations"; no breadcrumb navigation; no "Saved as draft version 1" text on the page.
- `band`: new plan → no group "Plan"; new version → a group "Plan" with "Extruder1 HD5502 — 17 Oct 2026", "HDPE Extruder 1", "From version 1" and an "Approved" badge, "Baseline (accounting baseline)", and no link at its end; no textbox "Name" and no combobox "Scenario" in the form.
- `card and parts`: heading "Details"; one button "About this card: Details" opening "About plans and versions" with "saving a draft clears its generated periods" and "cannot approve it"; legends in order (new plan): Start from an existing plan · Plan · Window · Targets · Products · Change reason; every select has the 40 px form class.
- `labels and words`: labels "Window end" (hint "The window ends just before this time."), "Plan target", "Product target", "Weight"; no text matching `/slice|header target|server/i` in the card (manual basis included).
- `products`: a fieldset "Product 1" with "Remove product 1" disabled and "A plan needs at least one product." beside it; "Add product" adds "Product 2" and enables both removes; ids `slice-0-product`, `slice-1-product` present.
- `copy` (Ask 35.2): the combobox "Plan to copy" lists plans from every page after focus (two pages fixture); "Copy into this plan" disabled with "Choose a plan to copy first." until chosen; copying fills unit, basis, plan target, distribution and products, not the window or name.
- `non-writer` (ruling 10): as `production_accountant` each route shows "Your role in this plant can view plans but not change them." and "Production engineers and manager approvers create and change plans."; no `plan-form`; version modes show "Plan" at the band end.
- `wrong addresses` (Ask 35.1): edit of version 1 (approved) → "Version 1 is approved: approved versions never change." with "New version" (writer) and "Plan"; edit of the submitted version 2 → "Version 2 is submitted for approval: an approver returns it to draft before it changes."; new version while version 2 is open → "Version 2 is still open: change it instead of opening another." with "Edit draft" to `…/versions/2/edit`; no `plan-form` in any of them.
- `generated draft` (ruling 12): edit of the draft with `periodsGeneratedAt` shows "Saving clears the generated periods: generate them again before approval." above the buttons; without it, no note.
- `change reason kept` (ruling 13, Ask 35.3): the edit of version 2 opens with "Planning rate revised" and the field required; saving without touching it PATCHes `changeReason: 'Planning rate revised'`; clearing it shows "Say why this version changes the approved plan" and sends nothing; the edit of a version 1 draft keeps it optional.
- `cancel returns`: at `…/versions/new?back=%2Fplanning%2Fplans%2Fp1%3Fversion%3D1` the link "Cancel" has href `/planning/plans/p1?version=1`; at `/planning/plans/new?back=%2Fplanning%3Fstate%3Ddraft` it has `/planning?state=draft`; without `back`, `/planning` and `/planning/plans/p1`.
- `saving words`: while the create request is pending the primary reads "Saving…"; the new-version confirm button reads "Creating…" while pending.

T2 — `src/features/plans-profiles-calendars/model/plan-form-gate.test.ts` (new)
- Each case: create + writer → form; any mode + non-writer → no-write; edit + approved / superseded → frozen; edit + submitted → submitted; new-version + open version exists → open-exists; edit + draft → form.

T3 — `src/features/plans-profiles-calendars/model/plan-form-help.test.ts` (new)
- Parts in order per mode; no "server", "slice", "header".

T4 — `src/features/plans-profiles-calendars/planning-model.test.ts` (extend)
- `planFormOf(…, { keepReason: true })` keeps the stored reason; without it `''`; the new validation words.

## Existing tests to update

| Test | Change |
|---|---|
| `src/features/plans-profiles-calendars/planning-model.test.ts` (line 130) | Message → "A quantity plan needs a plan target (or a target on every product)" |
| `src/features/plans-profiles-calendars/manual-and-holiday.test.tsx` (lines 20–30) | "requires valid targets and a valid product slice": message keys unchanged; any visible "Slice 1" option text → "Product 1 · …" |
| `src/features/plans-profiles-calendars/qa-planning-forms.test.tsx` (lines 96–139) | `getByLabelText(/^Unit/)`, `/^Change reason/`, `/^Name/`, the group "Window start", the link "Cancel", the dialog "Create version 2 of Extruder plan?" still match; the model test of `validatePlanForm(values, …, false)` (edit without `needsReason`) stays as the version-1 case; add the version-2 edit case under T1 |
| `src/features/plans-profiles-calendars/planning-flows.test.tsx` (line 74) | The 422 field error still lands on the input it names (ids kept) |
| `src/features/plans-profiles-calendars/save-feedback.test.tsx` | Plan form not covered there; run it (profiles and calendars share `NativeSelect`, default size unchanged) |
| `e2e/personas/engineer-planning.spec.ts` (lines 69–92), `e2e/personas/manager-1-plans.spec.ts` (lines 53–81) | `plan-new`, `plan-save`, `#slice-0-product`, `field-planFrom` / `field-planTo` messages and `field-error-headerTarget` keep their ids; line 77's text "needs a header target" → "needs a plan target". Not run on the shared plant without the owner's go |

## Shared pieces reused (no copies)

`PageBand`, `Section framed` + `help`, `CardHelp`, `FormPart`, `FORM_SELECT_CLASS`, `DisabledReason`, `ObjectSearchSelect`, `usePlanOptions`, `VersionStateBadge`, `ExitGlyph`, `useReturnTo`, `useUnsavedChangesGuard`, `PlantDateTimeField`, `DecimalInput`, `RefusalNotice`, `ConfirmDialog`, `DataState`, `usePlanScenarios`, `usePlanningRefs`.

Shared changes, said once (owner rule "change everywhere and say so"):
- `NativeSelect`: opt-in `size="form"` (40 px); every other caller keeps 36 px.
- `usePlanOptions` (page 9) gains a second caller; unchanged.

## Out of scope — needs the backend, another page or the owner (flagged, not built)

- **Server-side check of a required change reason** on a new version (and on later drafts with Ask 35.3): today only the form requires it; the API accepts an empty reason. A DTO rule is a contract change (OpenAPI snapshot).
- **Change reasons already erased** by earlier draft edits: recoverable only from the audit log; a data repair needs its own go.
- **The list order** behind the old copy select: page 33 Ask 33.3 (backend).
- **Records outside this folder** at the records step: `word-changes.md` ("Header target" → "Plan target", "Product slices" → "Products", "Slice target" → "Product target", "Window end (exclusive)" → "Window end" + hint, the validation words), `changes-tracker.md`, the `page-order.md` tick, `plans/DECISIONS.md` (Asks 35.1–35.3).
- **Live captures of the filled states** (refusal, generated draft, manual basis): need test data, seeded only with the owner's go.

## Close

- [ ] Lint, typecheck, build. Unit tests by folder: `plans-profiles-calendars` (page35, planning-model, manual-and-holiday, qa-planning-forms, planning-flows, save-feedback), in chunks.
- [ ] Screenshots on the :8071 preview: the three forms as admin at 1440 / 1000 / 390, day and night; reza, sara, leila, farid, neda, omid at 1440 on the new-plan form (sara, farid, neda: the refusal); the edit address of HDPE-TRAIN's approved version 1 (the notice); the help dialog. No sideways scroll at 390.
- [ ] Records:

  | Where | Was | Now |
  |---|---|---|
  | Header | breadcrumb, "Create new version · <plan>", description | eyebrow "Daily operations", "New version"; a read-only band names the plan |
  | Fields | "Header target", "Window end (exclusive)", "… of slice 1" | "Plan target", "Window end" + hint, "Product 1" |
  | Products | "Product slices", boxed | "Products", ruled |
  | Copy | closed section, first 200 plans | first part, search over every plan |
  | Non-writers | enabled form | "Your role in this plant can view plans but not change them." |
  | Wrong address | editable form | notice with the right link |
  | Edit | change reason opened empty | the stored reason |
  - A `changes-tracker.md` entry; the `page-order.md` tick for page 35.
  - A local commit on `feat/forge-redesign`.
