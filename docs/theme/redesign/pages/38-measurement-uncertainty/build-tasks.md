# Build tasks — page 38 (Measurement uncertainty, `/measurement-uncertainty`)

**Assumes the Recommended answer of every Ask** in `what-goes-what-stays.md`:
- Ask 1 (a): each component's u and c, the correlations and the proposal and decision times show (rulings 8, 10, 23).
- Ask 2 (a): the unit's tolerance in force and its budget, as a **backend follow-up**; this build only adds the help sentence (ruling 24) and lists the server task under "Out of scope".
- Ask 3 (a): an optional note in the "Use as tolerance…" confirmation (ruling 25).

With those answers, rulings 1–25 and the SME check (`sme-check.md`) are the build. If an Ask is answered otherwise:
- Ask 1 (b): drop the times from task U7 and test "decision times". Ask 1 (c): drop the two columns and the correlation line from U6 and tests "inputs" and "correlations".
- Ask 2 (b): drop the help sentence's "until" wording and the backend task.
- Ask 3 (b): drop U9's note field and test "adoption note".

Rules:
- Test first.
- Files ≤ 400 lines (hard stop 500), components ≤ 150 lines, functions ≤ 40 lines, ≤ 4 parameters.
- Tokens only; no hex, no px font sizes.
- Nothing added or removed beyond the rulings and the answered Asks. No file is deleted.
- No business number in the browser: u_c, U, contributions, shares, covariance term and every stored value are the server's, formatted only; the state badge reads `state`, `inForce` and `effectiveTo` and never compares dates with the clock.
- The requests, their query keys, the command paths and bodies (except Ask 3's optional `notes`, which the API already declares) stay as they are.
- The anchor `uncertainty-budget-<id>` and `?unitId=` stay (the approvals inbox links to them).
- Text and elements in one flex line sit in one inner span, so no space is dropped (page 20's "gearbox ·1 h").
- Run Vitest from `D:/` (uppercase), by folder.
- Tick each task when its tests pass.

## Depends on

- Shared pieces already built: `PageHeader eyebrow`, `PageBand`, `ObjectSearchSelect` (single), `Section framed` + `help`, `CardHelp`, `StatusBadge` + `toneIcon`, `DataTable`, `StackedCell`, `FormPart`, `FORM_SELECT_CLASS`, `FormField`, `DecimalInput`, `DateTimeInput` (plant format, X23 / X25), `useUnsavedChangesGuard` / `hasUnsavedChanges`, `requestLeave` (shared leave confirmation), `DisabledReason`, `ConfirmDialog`, `ReasonConfirm`, `Quantity`, `formatShortDateTime`, `PlantTime short`, `useMediaQuery`.
- Page 10's tolerance badge reads the same budgets; nothing there changes.

## Files to change

| # | File | Lines now → est. | Change |
|---|---|---:|---|
| U1 | `src/features/measurement-uncertainty/uncertainty-page.tsx` | 98 → ~90 | `PageHeader eyebrow="Daily operations" title="Measurement uncertainty"` (no actions); `UnitBand` (U2); the draft card (U10) above `UnitBudgets` (U3); the unit from `useUnitParam()` (U2b); the `INFO` paragraph goes (its facts move to U12) |
| U2 | `src/features/measurement-uncertainty/components/unit-band.tsx` (new) | — → ~45 | `PageBand label="Measurement uncertainty scope"` (no `summary`, ruling 2) with `ObjectSearchSelect mode="single" label="Unit" widthClass="sm:w-80" testId="budget-unit"`; a change with an unsaved draft goes through `requestLeave` (ruling 15) |
| U2b | `src/features/measurement-uncertainty/model/use-unit-param.ts` (new) | — → ~25 | `?unitId=` read and written (`replace`), falling back to the first unit; the approvals deep link keeps working |
| U3 | `src/features/measurement-uncertainty/components/unit-budgets.tsx` (new, moved from the page) | — → ~70 | `Section framed title="Uncertainty budgets" actions={canWrite && <New budget/>} help={budgetsHelp()} attributes={{ 'data-testid': 'budget-section' }}`: no count; `DataState` with Retry; empty "No uncertainty budget for this unit" / "An approved budget becomes the unit's absolute tolerance only when someone adopts it." (`budget-empty`); `budget-list` of blocks separated by `divide-y` with `id="uncertainty-budget-<id>"`, `scroll-mt-24`, `data-highlight-label` |
| U4 | `src/features/measurement-uncertainty/components/budget-card.tsx` | 63 → ~75 | No frame of its own; head: h3 boundary, `BudgetStateBadge` (U5), "Review overdue" (unchanged), span via `formatShortDateTime`; body grid `lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)]`: `BudgetResult` left, `ComponentsTable` (U6) right; `EvidenceLine`, `DecisionLine` (U7), the note, `BudgetActions`. `data-testid="budget-card"`, `data-state`, `data-in-force` kept |
| U5 | `src/features/measurement-uncertainty/model/budget-state.ts` (new) | — → ~30 | `budgetStateOf(budget)` → `'proposed' \| 'in_force' \| 'approved_future' \| 'ended' \| 'rejected'` from `state`, `inForce`, `effectiveTo`; `BUDGET_STATE_LABELS` ("Waiting for approval", "In force", "Approved, not yet in force", "Ended", "Rejected"); the badge component beside it in `budget-state-badge.tsx` (new, ~20) with `BUDGET_STATE_TONES` and `toneIcon` |
| U6 | `src/features/measurement-uncertainty/components/budget-result.tsx` | 65 → ~45 | The `dl` only ("Combined standard uncertainty (u_c)", "Coverage factor (k)", "Expanded uncertainty (U = k·u_c)", "Covariance term" when not 0); test ids kept. The table moves to `components-table.tsx` (new, ~85): `DataTable` with the shared header, columns Component · Kind · Standard uncertainty u (<uom>) · Sensitivity c · Contribution \|c·u\| (<uom>) · Share of variance (Ask 1 adds the two inputs from `budget.components[index]`); minus U+2212; "Not available"; correlation lines "Correlated: <a> and <b>, r = 0.50" (Ask 1); narrow `StackedCell` column. The form's preview reuses `BudgetResult` and `ComponentsTable` (without inputs it has none to show: it passes the draft's rows) |
| U7 | `src/features/measurement-uncertainty/components/budget-lines.tsx` (new) | — → ~55 | `EvidenceLine` ("Calibration: … · Further evidence: … · Review due 10 Feb 2027"); `DecisionLine` ("Proposed by <name> · 13 Oct 09:10 · approved by <name> · 13 Oct 11:02: <reason>", self-decision badge; Ask 1 times from `createdAt`, `decidedAt`) |
| U8 | `src/features/measurement-uncertainty/components/budget-actions.tsx` | 61 → ~85 | Approve and Reject… share `approvalAccess`: both hidden on `hidden`, both disabled with `DisabledReason` "You authored this: another approver must approve it (separation of duties)." on `own`; both outline; "Use as tolerance…" shown on an in-force budget for adopters, disabled with its reason for the author or when `reviewOverdue` (ruling 12); Ask 3's note through U9; refusals and `budget-adopted` unchanged |
| U9 | `src/features/measurement-uncertainty/components/adopt-confirm.tsx` (new) | — → ~50 | The adoption `ConfirmDialog` moved from U8 with today's title and text, plus "Note (optional)" (`Textarea`, `data-testid="budget-adopt-note"`), passed as `notes` only when filled |
| U10 | `src/features/measurement-uncertainty/components/budget-form.tsx` | 89 → ~110 | `Section framed title="New uncertainty budget" help={budgetFormHelp()}` with five `FormPart`s (ruling 14): Boundary (`budgetBoundary`, "Unit of measure" `budgetUom`, `budgetK`), Components (U11), Correlations (optional) (U11b), Result (Compute + `BudgetResult` / `ComponentsTable` of the preview or the refusal), Evidence and dates; `useUnsavedChangesGuard(hasUnsavedChanges(values, initial, [propose.isPending]))`; Cancel asks when dirty; "Propose budget" primary. `data-testid="budget-form"` kept |
| U11 | `src/features/measurement-uncertainty/components/components-editor.tsx` | 38 → ~50 | `FORM_SELECT_CLASS` (40 px) for Kind; the legend becomes the part's hint ("Standard uncertainty is one standard deviation, in t"); danger border on a row with a missing name or u when the error is set (X24); "Remove" on the last row disabled with "A budget needs at least one component." (`DisabledReason`) |
| U11b | `src/features/measurement-uncertainty/components/correlations-editor.tsx` | 40 → ~50 | `FORM_SELECT_CLASS`; danger border on a row with the same component twice or no r; "Add correlation" disabled with "Add a second component first." |
| U12 | `src/features/measurement-uncertainty/model/budget-help.ts` (new) | — → ~120 | `budgetsHelp()` and `budgetFormHelp()` → `CardHelpContent`, eyebrow "Measurement uncertainty", titles "About uncertainty budgets", "About a new budget"; the parts of ruling 18 and the Ask 2 sentence "The unit's tolerance in force shows on each period's Reconciliation tab." |
| U13 | `src/features/measurement-uncertainty/model/budget-form.ts` | 105 → ~105 | Unchanged except the error keys used for the danger borders (component index, correlation index); `validateBudget` messages unchanged |
| U14 | `src/features/ux-kit/approve-button.tsx` | 29 → ~38 | Opt-in `reasonId?: string`: on `own`, the disabled button gets `aria-describedby={reasonId}` and the caller renders `DisabledReason` with that id; the tooltip stays for every other caller |
| U15 | `src/features/ux-kit/labels/status-tones.ts` | 226 → ~234 | `BUDGET_STATE_TONES`: proposed info, in_force success, approved_future info, ended neutral, rejected neutral |
| U16 | `src/api/v2/queries/uncertainty-budgets.ts`, `src/features/auth/navigation-items.ts` | 64, ~200 → same | Comments only: the metrology approver approves (no behaviour change) |

Every component stays under 150 lines; `status-tones.ts` under 250.

## Tests to write first

T1 — `src/features/measurement-uncertainty/page38-measurement-uncertainty.test.tsx` (new; set up like `uncertainty-page.test.tsx`: mocked fetch, units `[{ id: 'unit-1', name: 'HDPE line 1' }, { id: 'unit-2', name: 'HDPE line 2' }]`, fixtures `PROPOSED` and an in-force copy with `createdAt`, `decidedAt`, a correlation `{ a: 0, b: 1, coefficient: '0.5' }`, an ended copy with `effectiveTo`, plant zone Asia/Tehran)
- `header`: eyebrow "Daily operations" above h1 "Measurement uncertainty"; no button inside `header`.
- `band`: a group "Measurement uncertainty scope" holds a combobox "Unit" reading "HDPE line 1"; no `label` element reading "Unit" outside the form; at `/measurement-uncertainty?unitId=unit-2` the field reads "HDPE line 2" and the request asks `unitId=unit-2`; choosing "HDPE line 1" replaces the address with `?unitId=unit-1`.
- `card`: heading "Uncertainty budgets" (h2) inside a framed section; "New budget" and "About this card: Uncertainty budgets" in its head, the help last; no `budget-count`.
- `blocks`: two budgets render as two `budget-card`s with no bordered element of their own; each keeps `id="uncertainty-budget-<id>"`.
- `state badges`: proposed → "Waiting for approval" (`data-tone="info"`, svg); in force → "In force" (`success`); ended → "Ended" (`neutral`); rejected → "Rejected" (`neutral`); approved without `inForce` and without `effectiveTo` → "Approved, not yet in force"; no primary-filled `Badge`.
- `inputs (Ask 1)`: the components table has headers Component · Kind · Standard uncertainty u (t) · Sensitivity c · Contribution \|c·u\| (t) · Share of variance; the scale row reads "−1" (U+2212); a null share reads "Not available"; the correlation line reads "Correlated: FT-101 and Packing scale, r = 0.50".
- `decision times (Ask 1)`: the decision line reads "Proposed by … · 1 Jan 2027 03:30 · approved by … · …" in the short form (the year shown because it is not the current plant year).
- `dates`: the span reads "From 1 Jan 2027 03:30" (Tehran) and the evidence line "Review due 1 Jan 2028".
- `actions by role`: as `viewer` and as `production_accountant` on a proposed budget, no `budget-approve` and no `budget-reject`; as `metrology_approver` (not the author) both enabled and outline; as the author (`metrology_approver`, user `author-1`) both disabled with "You authored this: another approver must approve it (separation of duties)." visible beside them.
- `adopt`: as `production_accountant` on an in-force budget, `budget-adopt` enabled; as its author disabled with "You wrote this budget: someone else adopts it as the tolerance."; with `reviewOverdue` disabled with "The review date has passed: review the budget before using it as the tolerance."; on a proposed budget absent.
- `adoption note (Ask 3)`: the confirmation holds "Note (optional)"; confirming with "Calibration renewed" posts `{ notes: 'Calibration renewed' }`; confirming empty posts `{}`.
- `one primary`: the card holds one primary button ("New budget").
- `empty`: no budgets → "No uncertainty budget for this unit" and "An approved budget becomes the unit's absolute tolerance only when someone adopts it."; no "stays at zero"; a failed list → the error with "Retry" and no empty text.
- `form`: "New budget" opens a framed section "New uncertainty budget" with the legends Boundary · Components · Correlations (optional) · Result · Evidence and dates; the label "Unit of measure"; Kind selects are 40 px (`h-10`); "Remove" on a single component is disabled with "A budget needs at least one component."; "Add correlation" with one component is disabled with "Add a second component first."; saving empty marks the component row with the danger border and shows "Every component needs a name and a standard uncertainty".
- `unsaved draft`: with a typed boundary, choosing another unit asks first and, when refused, keeps the draft and the unit.
- `phones`: at 390 the components table is one column of `StackedCell`s holding "u 3.000 t · c 1 · \|c·u\| 3.000 t".
- `help`: the dialog "About uncertainty budgets" contains "U = k·u_c" and "The unit's tolerance in force shows on each period's Reconciliation tab." and no "server".

T2 — `src/features/measurement-uncertainty/model/budget-state.test.ts` (new): `budgetStateOf` for the five cases.

T3 — `src/features/measurement-uncertainty/model/budget-help.test.ts` (new): parts in order; no "server", "payload".

T4 — `src/features/ux-kit/approve-button.test.tsx` (new or extend): with `reasonId` and `own`, the button is disabled and described by that id; without `reasonId`, the tooltip as today.

T5 — `src/features/ux-kit/labels/status-tones.test.ts`: `BUDGET_STATE_TONES` values.

## Existing tests to update

| Test | Change |
|---|---|
| `src/features/measurement-uncertainty/uncertainty-page.test.tsx` | "no intro paragraph … behind an info button" → the help button "About this card: Uncertainty budgets"; "shows no count badge while the budgets load" → no `budget-count` at all; "a reader gets no write controls" also asserts no `budget-reject`; "production accounting cannot approve" also asserts no `budget-reject`; the form check reads "Unit of measure"; `budget-unit` is the band field (combobox), not a native select |
| `src/features/measurement-uncertainty/model/budget-form.test.ts` | Unchanged; run it |
| `src/features/approvals/**` tests that open `/measurement-uncertainty?unitId=…` | Run; the deep link still selects the unit |
| `e2e/personas/hdpe-governance.spec.ts` (lines 27–103) | `budget-new`, `budget-save`, `budget-compute`, `budget-combined`, `budget-expanded`, `budget-approve`, `budget-adopt`, `budget-adopted` unchanged; the row labels "Name" and "Standard uncertainty" unchanged; the adopt dialog's button "Use as tolerance" unchanged; a unit chosen through `budget-unit` becomes a combobox pick. Not run on the shared plant without the owner's go |

## Shared pieces reused (no copies)

`PageHeader`, `PageBand`, `ObjectSearchSelect`, `Section framed`, `CardHelp`, `StatusBadge`, `toneIcon`, `StatusIcon`, `DataTable`, `StackedCell`, `FormPart`, `FORM_SELECT_CLASS`, `FormField`, `DecimalInput`, `DateTimeInput`, `useUnsavedChangesGuard`, `hasUnsavedChanges`, `requestLeave`, `DisabledReason`, `ConfirmDialog`, `ReasonConfirm`, `ApproveButton`, `approvalAccess`, `Quantity`, `useNumberFormat`, `formatShortDateTime`, `PlantTime`, `SelfDecisionBadge`, `useUserNames`, `useMediaQuery`.

Shared changes, said once (owner rule "change everywhere and say so"):
- `ApproveButton`: opt-in `reasonId` (no other caller passes it).
- `BUDGET_STATE_TONES` joins the shared tone map.
- `ReportCard` (pla-analytics) and `NativeSelect` (integration console) lose this caller; unchanged for the others.

## Out of scope — needs the backend, another page or the owner (flagged, not built)

- **Ask 2 (a), backend:** a read of the unit's tolerance in force (`GET /v2/reconciliation-tolerance?unitId=` or the tolerance on the budget list: mode, value, version, effective from, `uncertaintyBudgetId`) and an `adoptedAsTolerance` flag (with version) on the budget view; additive DTO fields, OpenAPI snapshot (`npm run openapi:v2:update`). Then ruling 24's line and badge.
- **Unit of measure check on adoption** (E4 engineering choice 3): refuse or warn when the budget's unit of measure differs from the unit's production quantity unit; a product rule, flagged.
- **A link from the period page's tolerance badge to `#uncertainty-budget-<id>`** (page 10's `tolerance-badge.tsx`): adds a drill on a built page; for page 10's owner.
- **Plant-wide view** of every unit's budgets and review dates: not proposed (adds a capability); HDPE-TRAIN has one unit.
- **Records outside this folder** at the records step: `word-changes.md`, `changes-tracker.md`, the `page-order.md` tick, `plans/DECISIONS.md` (Asks 1–3).
- **Live captures:** on the :8071 preview; HDPE-TRAIN has no budget, so the filled states use the demo plant; a waiting budget, an ended budget and arman's approval need data — seeding only with the owner's go (CLAUDE.md; D13 covers the demo plant).

## Close

- [ ] Lint, typecheck, build. Unit tests by folder: `measurement-uncertainty` (with `model`, `components`), `ux-kit` (approve-button, labels), `approvals`.
- [ ] Screenshots on the :8071 preview: HDPE-TRAIN as admin at 1440 / 1000 / 390, day and night; reza, sara, leila, farid, neda, omid at 1440; the demo plant at 1440 and 390 with its budget; the new budget form at 1440 and 390; both help dialogs; the adoption confirmation with its note. No sideways scroll at 390.
- [ ] Records:

  | Where | Was | Now |
  |---|---|---|
  | Header | "Measurement uncertainty" + "New budget" | eyebrow "Daily operations", title; "New budget" in the card head |
  | Unit | label "Unit" over a select | the band's unit field, kept in the address |
  | Card | "Uncertainty budgets ⓘ 1" | "Uncertainty budgets" with one help button |
  | State | "In force" (filled), "Approved" for an ended budget | status badges; "Ended" |
  | Components | Component · \|c·u\| · Share of variance | Component · Kind · Standard uncertainty u (t) · Sensitivity c · Contribution \|c·u\| (t) · Share of variance |
  | Empty | "Its reconciliation tolerance stays at zero until a budget is approved and adopted." | "An approved budget becomes the unit's absolute tolerance only when someone adopts it." |
  | Reject / Use as tolerance | disabled or missing without a reason | hidden when not yours to decide; disabled with the reason beside |
  | Form | "Unit" | "Unit of measure", titled parts |
  | Dates | "2026-10-13 02:30" | "13 Oct 02:30" |
  - A `changes-tracker.md` entry; the `page-order.md` tick for page 38.
  - A local commit on `feat/forge-redesign`.
