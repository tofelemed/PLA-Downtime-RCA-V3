# Build tasks — page 11, Propose an actuals adjustment (`/plans/:planId/periods/:periodId/adjustments/new`)

Approved by standing approval D12 (plan.md): the 17 rulings in `what-goes-what-stays.md` and the 4 asks in `sme-check.md` are taken as recommended.

Rules:
- Write each test first.
- Files ≤ 400 lines (hard stop 500); components ≤ 150; functions ≤ 40, ≤ 4 parameters.
- Tokens only; no hex, no px font sizes; icons from `@/lib/icons` only.
- Nothing added or removed beyond the rulings. No number computed in the browser: the form sends the typed text; the slice times are formatted, never shifted or summed.
- The form keeps every field, id, default and validation message; `adjustmentBody` stays byte-for-byte the same contract (ruling 17).
- Run Vitest from `D:/` (uppercase), one folder or a few suites at a time. Tick each task when its tests pass.

**Depends on** page 9 (`periodRowLabel` short form "29 Oct · Day"; the "Period accounting" sidebar ownership of `/plans/…`) and page 10 (`PageBand` use on the period page, the `gridSearch` / `listSearch` exits that ruling 12 hands back, `ADJUSTMENT_STATE_TONES`, the help on "Actuals adjustments" and its `period-card-help.ts`). Page 11 builds after page 10.

**Shared with page 12** (Record a product disposition): `FormPart` is created here and reused there; the same header, band, exit, refusal and return rules should apply there for one look (page 12's own proposal decides).

## Files to change

| File | Lines now | Change |
|---|---:|---|
| `src/features/plan-dashboard/adjustments/propose-adjustment-page.tsx` | 38 | `PageHeader eyebrow="Production loss analysis" title="Propose an actuals adjustment" breadcrumbs={false}`, no `back`, no `description` (ruling 1). Renders `<AdjustmentBand>` (ruling 2), `<DeclaredBasisNote>` (ruling 4), then: no access → `DataState state="no-permission" detail="Production engineers, production accountants and manager approvers propose adjustments."`; loading → `DataState state="loading"`; error → `DataState error={period.error} onRetry={() => void period.refetch()} back={{ to: `/plans/${planId}`, label: 'Period accounting' }}` (ruling 13); ready → `<AdjustmentForm>` with `onSaved={(saved) => navigate(returnHref(back, saved.id), { state: entryState })}` (ruling 12). ≤ 75 lines |
| `src/features/plan-dashboard/adjustments/use-adjustment-route.ts` (new) | — | `useAdjustmentRoute()` → `{ planId, periodId, view, back, entryState }`: `back` = `/plans/:planId/periods/:periodId/actuals<search>` as today; `view` from the query (`current` default); `entryState` = `location.state` narrowed to `{ listSearch?: string; gridSearch?: string }` (anything else dropped). ≤ 35 lines |
| `src/features/plan-dashboard/adjustments/adjustment-band.tsx` (new) | — | `PageBand label="Period" testId="adjustment-band"`: read-only field (`aria-readonly`, `bg-surface-raised border-border-subtle`, test id `adjustment-period`) with `periodRowLabel(detail, false, display)`, then the unit `useUnitNames().nameOf(detail.unitId)` (`text-sm text-muted-foreground`); while loading a labelled `Skeleton` in place of both; `end` = `<Link state={entryState}>Actuals & quality ↗</Link>` (outlined) only when `showExit` (rulings 2, 3). ≤ 60 lines |
| `src/features/plan-dashboard/adjustments/declared-basis-note.tsx` (new) | — | `useReconciliation(periodId, view)`; renders `WarningNote lead="Declared basis:" testId="adjustment-declared-note"` with "the statement takes its actual from the production loss event, not from the measured actuals this adjustment corrects." only when `data.lossBasis === 'declared'`; nothing while loading or on error (ruling 4). ≤ 30 lines |
| `src/features/plan-dashboard/adjustments/adjustment-form.tsx` | 90 | Card (`rounded-lg border bg-card`) with `CardHelp cardTitle="Actuals adjustment" content={adjustmentFormHelp()}` at its top right (ruling 5). Three `FormPart`s (ruling 6): "Correction" (Product, Corrects, Change, Basis), "Reason and evidence" (Reason `className="sm:col-span-2"`, Evidence), "Measurement window (optional)" with `hint={windowHint}` (Measured from, Measured to). `SELECT` class `h-10` (ruling 6). Labels "Change (t)" (`uom` suffix as today) with `placeholder="e.g. -5"`, "Evidence" with `placeholder="Ticket, report or sample number"`, "Measured from" / "Measured to" (ruling 7). Options from `productOptions(period.slices, products.nameOf, display)` (ruling 8). Primary: `{propose.isPending ? 'Proposing…' : 'Propose adjustment'}`, `disabled={propose.isPending \|\| noProduct !== null}`, `aria-describedby` to `DisabledReason id="adjustment-save-reason" reason={noProductReason(period.slices)}` (ruling 10). Alert: `FriendlyErrorAlert error={propose.error} context={ADJUSTMENT_MESSAGES} fields={ADJUSTMENT_FIELDS}` without `title` (ruling 11). Cancel: `<Link to={backTo} state={backState}>` (ruling 12). `onSaved(saved: PeriodAdjustmentView)`. Every id, test id and the guard unchanged. ≤ 140 lines; move the window part to `adjustment-window-part.tsx` if it passes 150 |
| `src/features/plan-dashboard/model/adjustment-form.ts` | 56 | Add pure helpers (ruling 8–11): `productOptions(slices, nameOf, display)` → `{ value, label }[]` (name only; with more than one slice `"<name> · HH:MM – HH:MM"` on the plant clock); `sliceWindowText(slice, display)` → "29 Oct 00:00 – 30 Oct 00:00" (`formatShortDateTime` for the start; the end's date only when it differs from the start's, so "29 Oct 00:00 – 14:00"); `noProductReason(slices)` → "No product in this period to adjust." or null; `returnHref(back, id)` → `${back}#adjustment-${id}`; `ADJUSTMENT_FIELDS: FieldVocabulary` (sliceId "Product", kind "Corrects" + `ADJUSTMENT_KIND_LABELS`, quantity "Change", basis "Basis" + `ADJUSTMENT_BASIS_LABELS`, reason "Reason", evidenceRef "Evidence", windowFrom "Measured from", windowTo "Measured to"). `validateAdjustment`, `emptyAdjustment`, `adjustmentBody` unchanged. ≤ 110 lines |
| `src/features/plan-dashboard/model/adjustment-help.ts` (new) | — | `ADJUSTMENT_KIND_HELP`, `ADJUSTMENT_BASIS_HELP` (term texts, one source) and `adjustmentFormHelp()` → `CardHelpContent` `{ eyebrow: 'Production period', title: 'About actuals adjustments', sections: What it does · Fields · Who decides · When it is refused · Declared periods }` with the sample's texts (ruling 5). Page 10's `adjustmentsHelp` (in `model/period-card-help.ts`) imports the two term maps instead of its own copy. ≤ 80 lines |
| `src/features/ux-kit/form-part.tsx` (new) | — | `FormPart({ title, hint?, children, testId? })`: `<fieldset>` with `<legend>` (`text-sm font-semibold`), optional hint (`text-sm text-muted-foreground`), children in `grid gap-3 sm:grid-cols-2`; parts separated by `border-t` except the first (ruling 6). Exported from `ux-kit/index` if it has one. ≤ 35 lines |
| `src/features/ux-kit/errors/messages-context.ts` | 15 | `ADJUSTMENT_MESSAGES`: `INVALID_QUANTITY`, `INVALID_RANGE`, `SLICE_SUPERSEDED` with the texts of ruling 11. ≤ 35 lines |
| `src/features/ux-kit/date-inputs/date-time-input.tsx` | 70 | When the time field is disabled because no date is chosen (and the fieldset is not disabled): wrapper `title="Choose the date first"`, `aria-describedby` to an `sr-only` span with the same text (ruling 9). Shared: every `DateTimeInput` caller. ≤ 80 lines |
| `src/features/plan-dashboard/adjustments/adjustments-section.tsx` | 79 | The "Propose adjustment" `Link` gets `state={location.state}` (ruling 12). Page 10 makes the file's other changes (help, badges, Product column) |

Unchanged and reused: `hooks/use-adjustment-commands.ts`, `model/actuals-labels.ts`, `FormField`, `DecimalInput`, `DateTimeInput` (apart from the reason), `useUnsavedChangesGuard`, `use-highlight-target.ts` (mounted in `Layout`), the route entry in `app/routes/production-planning.tsx`.

## Tests to write first

New page test `src/features/plan-dashboard/page11-adjustment-form.test.tsx`.
- Harness: as `adjustments-flows.test.tsx` (acting-user auth mock, plant selection mock, `configureV2Session`, fetch stub recording calls) plus `MemoryRouter initialEntries={[{ pathname: '/plans/plan1/periods/p29/adjustments/new', search: '?view=current', state: { listSearch: '/events/e1', gridSearch: '?state=draft' } }]}` and `Routes` with the form route and a probe route `/plans/:planId/periods/:periodId/actuals` that prints `pathname + search + hash` and `JSON.stringify(location.state)`.
- Fixtures: period `p29` (unit `u1`, `localDate: '2026-10-29'`, `shiftName: 'Day'`, `utcStart: '2026-10-28T20:30:00.000Z'`, `utcEnd: '2026-10-29T20:30:00.000Z'`, one slice `s1` product `prod-a` "HDPE grade A", `quantityUom: 't'`, window = the period); units list with `u1` "HDPE Extruder 1"; reconciliation `lossBasis: 'declared'`; plant zone `Asia/Tehran`; variants per test (two slices, no slice, computed, errors).

| # | Test name | Key assertions |
|---|---|---|
| 1 | `1 · header is eyebrow and title only` | h1 "Propose an actuals adjustment"; eyebrow "Production loss analysis"; no `nav[aria-label="Breadcrumb"]`; no link before the h1; no text "A manager approver who is not you" on the page (outside the dialog); `document.title` starts "Production loss analysis · Propose an actuals adjustment" |
| 2 | `2 · band states the period once, read-only, with the unit` | `group` "Period": `adjustment-period` text "29 Oct · Day" with `aria-readonly="true"`; text "HDPE Extruder 1"; no `combobox` and no link inside the band while the form shows |
| 3 | `3 · one way back: Cancel, or the band end without the form` | With the form: exactly one link to `/plans/plan1/periods/p29/actuals?view=current` (Cancel). As `reliability_engineer`: the band's last link "Actuals & quality ↗" to the same path, no `adjustment-form` |
| 4 | `4 · declared note only on declared periods, never blocking` | Declared fixture → `adjustment-declared-note` text starts "Declared basis:"; computed → absent; reconciliation 500 → absent, no second alert, the form posts normally |
| 5 | `5 · one help button holds the explanations` | One button "About this card: Actuals adjustment"; its dialog title "About actuals adjustments"; headings `['What it does','Fields','Who decides','When it is refused','Declared periods']`; dialog text contains "A manager approver who is not you" and "never first-pass good"; no label on the page contains "e.g." |
| 6 | `6 · three titled parts with aligned controls` | `group` names (fieldset legends) "Correction", "Reason and evidence", "Measurement window (optional)" in that order; `adjSlice`, `adjKind`, `adjQuantity`, `adjBasis` inside the first, `adjReason`, `adjEvidence` inside the second, both date-time groups inside the third; both selects have class `h-10` |
| 7 | `7 · labels name the field, examples are placeholders` | `getByLabelText('Change (t)')` (exact) has placeholder "e.g. -5"; `getByLabelText('Evidence')` (exact) has placeholder "Ticket, report or sample number"; groups "Measured from" and "Measured to" without "(optional)" |
| 8 | `8 · product options: name only; times with several slices` | One slice → option texts `['HDPE grade A']`; slices A 00:00–14:00 and B 14:00–00:00 → `['HDPE grade A · 00:00 – 14:00','HDPE grade B · 14:00 – 00:00']`; two slices of product A → two different option texts |
| 9 | `9 · the window hint follows the chosen product` | Part hint "Within 29 Oct 00:00 – 30 Oct 00:00"; with two slices, A preselected → "Within 29 Oct 00:00 – 14:00", choosing B → "Within 29 Oct 14:00 – 30 Oct 00:00" |
| 10 | `10 · submit says why it waits or cannot run` | Pending POST (never resolved) → `adjustment-save` text "Proposing…" and disabled; no-slice period → disabled, `aria-describedby` points at `disabled-reason` "No product in this period to adjust."; no POST on click |
| 11 | `11 · refusals name the reason in the form's words` | 422 `{ code: 'ADJUSTMENT_NEGATIVE_GOOD' }` → alert title "The adjustment makes good quantity negative", text "Correct the adjusted quantities.", no "The adjustment was not saved"; 422 `INVALID_RANGE` → "The measurement window is outside this product's time"; 400 field error on `evidenceRef` → the field message names "Evidence", not "Evidence ref" |
| 12 | `12 · after proposing: the new row, with the period page's context` | Valid input, POST answers `{ id: 'adj-1', … }` → probe shows `/plans/plan1/periods/p29/actuals?view=current#adjustment-adj-1` and state `{"listSearch":"/events/e1","gridSearch":"?state=draft"}`; Cancel (nothing typed) lands on the same path without the hash and with the same state |
| 13 | `13 · states: loading, Retry, not found, role words` | Period pending → band skeleton with `role="status"`; 500 → "Retry", click → a second GET; 404 → link "Back to Period accounting" to `/plans/plan1`; `reliability_engineer` → "Production engineers, production accountants and manager approvers propose adjustments."; `production_accountant` → the form |
| 14 | `14 · no time zone and no ISO date on the page` | `document.body.textContent` matches neither `/Asia\/Tehran\|\+03:30/` nor `/2026-10-29/` |
| 15 | `15 · the payload is unchanged` | Product, Change "-5", Reason, Evidence, both window ends → POST body equals `{ sliceId, kind: 'good', quantity: '-5', basis: 'measured', reason, evidenceRef, windowFrom, windowTo }`, no other key; without the window the two keys are absent |

Unit tests, written first next to their code:

| File | Key assertions |
|---|---|
| `adjustment-model.test.ts` (extend) | `productOptions` one / several / same-product slices; `sliceWindowText` same day, across midnight, Persian digits; `noProductReason`; `returnHref`; `ADJUSTMENT_FIELDS` keys equal the keys of a full `adjustmentBody(…)` with a window |
| `model/adjustment-help.test.ts` (new) | Section headings and order; four Corrects terms from `ADJUSTMENT_KIND_HELP`; the declared section names the production loss event; no section is empty |
| `ux-kit/form-part.test.tsx` (new) | A `group` named by the title; the hint is described; children in a two-column grid |
| `ux-kit/date-inputs/date-inputs.test.tsx` (extend) | Without a date the time field is disabled and its accessible description is "Choose the date first"; with a date it is enabled and has no such description; a disabled fieldset adds no reason |
| `ux-kit/errors/errors.test.tsx` (extend) | `describeError(err, ADJUSTMENT_MESSAGES)` for the three codes; the shared `INVALID_QUANTITY` text unchanged without the context |

Tests changed with the build (old selectors or texts):

| File | What changes |
|---|---|
| `adjustments-flows.test.tsx` | `onSaved` now receives the saved adjustment (`expect(saved).toHaveBeenCalledWith(expect.objectContaining({ id: 'adj-1' }))`); the label regexes `/^Change/`, `/^Evidence/`, `/^Reason/` and the posted body stay |
| `qa-period-page.test.tsx` | Unchanged (`aria-required` on Reason and Evidence, Cancel asks before discarding) |
| `period-workspace.test.tsx` | Unchanged (the form route still ranks ahead of the wildcard) |
| `api/v2/payload-contract.test.ts` | Unchanged (`adjustmentBody` contract) |
| `event-hub/hooks/use-back-target.test.ts` | Unchanged |
| e2e `personas/engineer-period-accounting.spec.ts`, `hdpe-period-workspace.spec.ts` | Unchanged (they use the API and the period page's `adjustment-propose`). e2e runs at the end of the PLA section with the owner's go-ahead (CLAUDE.md) |

## Shared components reused (no change unless listed above)

**Frame:** `Page`, `PageHeader` (`eyebrow`, `breadcrumbs={false}`), `PageBand`, `DataState` (`onRetry`, `back`), `Skeleton`.

**Form:** `FormField`, `RequiredMarker`, `DecimalInput`, `Input`, `Textarea`, `DateTimeInput`, `DisabledReason`, `FriendlyErrorAlert` (`context`, `fields`), `useUnsavedChangesGuard`, `hasUnsavedChanges`, `CardHelp`, `WarningNote`.

**Data and words:** `useProductionPeriod`, `useReconciliation`, `useProposeAdjustment`, `useProductNames`, `useUnitNames`, `usePlantTimezone`, `periodRowLabel`, `formatShortDateTime`, `ADJUSTMENT_KIND_LABELS`, `ADJUSTMENT_BASIS_LABELS`, `useCapabilities` (`canWritePeriods`).

Shared changes, said once (owner rule "change everywhere and say so"):
- `DateTimeInput`: the disabled time field says "Choose the date first" on every form that uses it.
- `FormPart`: new; page 12 reuses it.
- `ADJUSTMENT_MESSAGES`: opt-in context; the shared error texts are unchanged elsewhere.

## Out of scope — flagged for the backend or the product owner

1. **Declared periods** (product): an approved adjustment does not move a declared period's statement, whose actual is the OT actual of the production loss event (`server/pro-act-backend/src/domain/accounting/declared-ledger.ts` `actualOf`; measured good only as the fallback). Decide whether adjustments stay offered there (with the note of ruling 4), are refused, or send the user to correct the event's declared figures. Recommended meanwhile: keep them with the note; the measured actuals still serve the provenance and the fallback.
2. **Month state** (backend): `ActualsAdjustmentsService.propose` does not check whether the period's month is closing or locked; approval then requests a recalculation. Confirm the intended path against SME R4 (corrections of approved periods in a closing or locked month go through a correction proposal) and, if refused, give the refusal a code the form can word.
3. **Lengths** (backend contract, no change): reason and evidence ≤ 2000 characters on the server; the form has no limit and shows the server's field message in its own words (ruling 11).
4. **State list** (page 10): the server's `ADJUSTMENT_STATES` are proposed / approved / rejected; the frontend label map also has "Superseded". No effect on this page.
5. **Route gate** (no change): the route has no `requires`; the page shows its own no-access state, as today.
6. **Page 12 consistency**: the disposition form has the same fixed refusal title ("The disposition was not saved") and the same header, breadcrumb and description pattern; page 12's proposal should take rulings 1, 3, 6, 10, 11, 12 and 13 of this page for one look.
