# Build tasks — page 34 (Plan page, `/planning/plans/:planId`)

**Assumes the Recommended answer of every Ask** in `what-goes-what-stays.md`: Ask 34.1 (a) the approval reason kept apart (server field flagged below; until it exists, the dialog's hint says the reason replaces the change reason); Ask 34.2 (a) the head line with author, drafted time, scenario and the in-force sentence; Ask 34.3 (a) earlier versions open read-only (`?version=`); Ask 34.4 (a) Sustained capacity kept in the preview, explained in the help. With those answers, rulings 1–19 and the SME check (`sme-check.md`) are the build. If an Ask is answered otherwise: Ask 34.1 (b) keeps the hint for good and drops the history's "Approval reason" column; (c) also drops the dialog's reason field and its request key; Ask 34.2 (b) drops task Q5's head line; Ask 34.3 (b) drops Q4's version select, the history's "Open" column and `use-plan-version-param.ts`; Ask 34.4 (b) hides the column on a declared unit (Q9).

Build after page 33 on the same branch (its rows hand `?back=`), before page 35 (its Cancel returns here with `?version`).

Rules:
- Test first.
- Files ≤ 400 lines (hard stop 500), components ≤ 150 lines, functions ≤ 40 lines, ≤ 4 parameters.
- Tokens only; no hex, no px font sizes.
- Nothing added or removed beyond the rulings and the answered Asks. No file is deleted.
- No business figure in the browser: targets, capacities, totals and the Σ match stay the server's (`sumMatchesHeader` compares decimal strings, no arithmetic); the in-force sentence reads the history's states only.
- Every request, its body (exact DTO fields), idempotency key and If-Match stay; the approval request keeps `{ expectedVersion, reason? }`.
- Run Vitest from `D:/` (uppercase), by folder.
- Tick each task when its tests pass.

## Depends on

- Page 33: `PlantTimeRange short`, the route gate eyebrow, the list's `?back=`.
- Page 9: `PlanSelect`, `BandStepper`, `usePlanOptions`, `planNeighbours` (`src/features/plan-dashboard/`).
- Shared pieces already built: `PageBand` (`summary`), `BandSelect`, `Section framed` + `help`, `CardHelp`, `StackedCell`, `StatusBadge` + `toneIcon`, `VersionStateBadge`, `SelfDecisionBadge`, `ApproveButton`, `ConfirmDialog`, `DisabledReason`, `ReadOnlyHint`, `ExitGlyph`, `useReturnTo`, `useHighlightTarget` / `highlight-target`, `PlantTime short`, `useLossAccountingMode` (`src/features/accounting-mode/`), `useUserNames`, `usePlanScenarios`.

## Files to change

| # | File | Lines now → est. | Change |
|---|---|---:|---|
| Q1 | `src/features/plans-profiles-calendars/plans/plan-page.tsx` | 45 → ~75 | `PageHeader eyebrow="Daily operations" title="Plan"` (no `back`, no `description`, no `actions`; `documentTitle` "<plan> · plan"); `PlanPageBand` always rendered; states: loading skeleton, error with `onRetry={plan.refetch}`, 404 "This plan is not in this plant."; declared note (Q10) under the band; `PlanDetail` below |
| Q2 | `src/features/plans-profiles-calendars/plans/plan-page-band.tsx` (new) | — → ~80 | `PageBand label="Plan" summary="<plan> · Version n"`: `PlanSelect planId planName hrefOf={(id) => withReturnTo('/planning/plans/' + id, back)}`; the unit name; `VersionSelect` (Q4) and `VersionStateBadge` of the shown version; end: "Period accounting" (outlined main exit, `ExitGlyph`, `/plans/:planId`, `data-testid="plan-open-periods"`) and "All plans" (flat, `useReturnTo('/planning', ['/planning'])`) |
| Q3 | `src/features/plan-dashboard/components/plan-select.tsx` | 68 → ~74 | Opt-in `hrefOf?: (planId: string) => string` (default `planSwitchHref(id, search)`); steppers use it too. Page 9 unchanged |
| Q4 | `src/features/plans-profiles-calendars/hooks/use-plan-version-param.ts` (new) + `plans/version-select.tsx` (new) | — → ~25 + ~45 | `usePlanVersionParam(plan)` → the shown version number (`?version=` or `plan.currentVersion`), `setVersion`; `VersionSelect` = `BandSelect id="planVersion" label="Version"` over `usePlanVersions` ("Version 2 · Approved (current)", "Version 1 · Superseded"), `widthClass="sm:w-64"` (Ask 34.3) |
| Q5 | `src/features/plans-profiles-calendars/plans/version-card.tsx` (new) | — → ~110 | `Section framed title="Version n" titleAside={<VersionStateBadge/>} actions={…} help={planVersionHelp(…)}` with `data-testid="plan-summary"` content: head line (Ask 34.2: `useUserNames().nameOf(version.createdBy)`, `PlantTime short` of `createdAt`, the scenario name from `usePlanScenarios`; in-force sentence when the history holds an approved version other than the shown open one); actions "Edit draft" (drafts; `plan-edit`), disabled with reason on a submitted version, "Create new version" (`frozen-version` wrapper, `plan-new-version`) only for the current version; read-only note for an earlier version ("Version 1 is superseded: version 2 is the current version."); the facts list (Q6) and the products table (Q7) |
| Q6 | `src/features/plans-profiles-calendars/plans/plan-version-summary.tsx` | 34 → ~55 | A `dl` facts list: Basis · Distribution · Plan target (`plan-header-target`, `Quantity` with the uom, or the bare figure + "in each product's profile unit") · Window (`PlantTimeRange short`) · Periods ("Generated <short>" / "Not generated yet"; `periods-generated` moves here for frozen versions) |
| Q7 | `src/features/plans-profiles-calendars/plans/slices-table.tsx` | 39 → ~75 | Caption and sub-heading "Products"; columns # · Product · Campaign (short span) · Weight · Product target ("Plan target" / "Not used") · Products run only when `new Set(slices.map(s => s.stream)).size > 1`; report look (header band); narrow → `StackedCell`; empty "No products."; `plan-slices` kept |
| Q8 | `src/features/plans-profiles-calendars/plans/periods-card.tsx` (new; from `open-version-actions.tsx`) | 88 → ~105 | `Section framed title="Periods" help={planPeriodsHelp(…)}` with `data-testid="open-version-actions"`: generated line or warning note, refused-generation danger note; for writers the unlabelled distribution `BandSelect` ("As saved: …", label "Distribution for the preview"), "Preview periods" (primary, `plan-preview`), "Generate periods" (outline, "Generating…", `plan-generate`); `GenerationProgress`; the two `RefusalNotice`s; `PeriodPreview`. `open-version-actions.tsx` keeps only a re-export or is left in place unused (no file deleted) |
| Q9 | `src/features/plans-profiles-calendars/plans/period-preview.tsx` | 81 → ~70 + `plans/preview-columns.tsx` (new, ~70) | Summary line; `SumBadge` → `StatusBadge` success / danger / neutral with `toneIcon`, words "= plan target" / "≠ plan target <n> <uom>" (`sum-badge`, `data-match` kept); warnings → one warning note "Preview warnings:" (`preview-warnings`, `data-code` per item); columns moved to `preview-columns.tsx` with a narrow `StackedCell` variant; Sustained capacity kept (Ask 34.4 (a)) |
| Q10 | `src/features/plans-profiles-calendars/plans/declared-target-note.tsx` (new) | — → ~30 | `useLossAccountingMode(unitId)`; when declared and `targetSource === 'declared'` an info note "Declared unit: period accounting takes the planned figure the OT system declares, not this plan's target." (ruling 15) |
| Q11 | `src/features/plans-profiles-calendars/plans/approval-card.tsx` (new) | — → ~80 | `Section framed title="Approval" help={planApprovalHelp(…)}`: `PlanReviewNote` first (or "Draft: not submitted yet."), then `SubmitPlanVersion`, `ApprovePlanVersion`; read-only roles see the review state only |
| Q12 | `src/features/plans-profiles-calendars/plans/approve-plan-version.tsx` | 85 → ~100 | Reason input moves into the approval `ConfirmDialog` (optional; hint "Replaces the change reason in the history." while the server has no approval-reason field, Ask 34.1); dialog text of ruling 12 (`supersedes` from the history: an approved version other than this one); `DisabledReason` beside the button for `own` (`sod-disabled` kept) and for `!version.periodsGeneratedAt` ("Generate the periods first: approval needs them."); `ReturnToAuthor` unchanged |
| Q13 | `src/features/plans-profiles-calendars/plans/plan-review-note.tsx` | 43 → ~45 | Short dates; "Submitted for approval by Leila · 16 Oct 11:20"; alert unchanged otherwise |
| Q14 | `src/features/plans-profiles-calendars/plans/version-history.tsx` | 52 → ~60 + `plans/history-columns.tsx` (new, ~80) | `Section framed title="Version history" help={planHistoryHelp()}`; columns of ruling 14 with absence words, short dates, `SelfDecisionBadge`, "Open" link (`?version=`) / "Shown"; "Approval reason" column only when any row carries `approvalReason` (Ask 34.1 (a), after the server field); `getRowAnchor` `plan-version-<n>` kept and highlighted through the shared highlight target; narrow `StackedCell` |
| Q15 | `src/features/plans-profiles-calendars/plans/plan-detail.tsx` | 77 → ~70 | Reads the shown version (`usePlanVersionParam`); renders `VersionCard`, then `PeriodsCard` and `ApprovalCard` only for the current open version, then `VersionHistory` |
| Q16 | `src/features/plans-profiles-calendars/plans/generation-progress.tsx` | 34 → 34 | "Generation accepted: waiting to start…" (no "worker") |
| Q17 | `src/features/plans-profiles-calendars/model/plan-labels.ts` | 31 → 31 | `unassigned_leaf`: "Shift outside every product's campaign" (no "slice") |
| Q18 | `src/features/plans-profiles-calendars/model/plan-page-help.ts` (new) | — → ~150 | `planVersionHelp`, `planPeriodsHelp({ declared })`, `planApprovalHelp({ approvalReasonKept })`, `planHistoryHelp()` → `CardHelpContent`, eyebrow "Plan"; parts per rulings 4, 9–12, 14 and Ask 34.4; no "server", "slice", "header", "worker" |
| Q19 | `src/api/v2/types/plans.ts` | — → +2 | `PlanVersionView.approvalReason?: string \| null` (Ask 34.1 (a); optional until the server sends it) |

Every touched component stays under 150 lines; `plan-page-help.ts` ≤ 150.

## Tests to write first

T1 — `src/features/plans-profiles-calendars/page34-plan-page.test.tsx` (new; `PlanPage` at `/planning/plans/p1`, fixtures: the HDPE-TRAIN plan (version 1 approved by `reza`, `createdBy: 'leila'`, Asia/Tehran), the demo plan (version 2 approved, version 1 superseded with its own content), an open version 2 in draft (periods not generated) and submitted (generated), a returned draft; capabilities via `actAs`)
- `header`: eyebrow "Daily operations" above h1 "Plan"; no breadcrumb; `document.title` starts with the plan name.
- `band`: a group "Plan" holds the plan field showing "Extruder1 HD5502 — 17 Oct 2026", steppers "Newer plan" / "Older plan", "HDPE Extruder 1", the combobox "Version" and a `version-state` badge; links "Period accounting" (href `/plans/p1`, `[data-exit-glyph]`, `plan-open-periods`) and "All plans" (href from `?back=`, else `/planning`); narrow → one button reading "Extruder1 HD5502 — 17 Oct 2026 · Version 1".
- `version card`: heading "Version 1" with an "Approved" badge beside it; head line "Drafted by Leila · " + short date + " · Baseline (accounting baseline)"; facts Basis "Quantity-based", Distribution, Plan target "672.00 t" (`plan-header-target`), Window "17 Oct 06:00 – 18 Oct 06:00", Periods "Generated …"; no "(+03:30" anywhere; help "About this card: Version 1" opens "About plan versions" containing "Approved and superseded versions never change".
- `products`: caption "Products"; headers # · Product · Campaign · Weight · Product target; no "Products run" header when every row reads "One after another"; "Plan target" and "Not used" cells; no text "slice" in the page (`document.body.textContent` not matching `/slice/i`).
- `frozen actions`: as leila the version card head holds `plan-new-version` inside `frozen-version`; as sara neither; no "This version is approved" sentence on the page.
- `open draft`: Periods card (`open-version-actions`) with the warning note "Not generated yet: approval needs generated periods."; as leila one primary button "Preview periods" and an outline "Generate periods"; the distribution combobox named "Distribution for the preview" without a visible label; Approval card with "Draft: not submitted yet." and `plan-submit`.
- `approve disabled reasons`: as reza on a draft without generated periods `approve-plan-submit` is disabled and "Generate the periods first: approval needs them." is beside it; as reza on a version `createdBy: 'reza'` the reason "You authored this: another approver must approve it (separation of duties)." is visible text (`sod-disabled`); as admin (SuperAdmin) on its own version it is enabled.
- `approval dialog`: as reza on the submitted, generated version 2 with version 1 approved in the history, `approve-plan-submit` opens an alertdialog "Approve plan version 2?" containing "Version 1 is superseded." and "plan change proposal", with the field "Approval reason (optional)" and its hint "Replaces the change reason in the history."; confirming POSTs `{ expectedVersion: 2, reason: "…" }` only.
- `submitted`: the Approval card reads "Submitted for approval by Leila · " + short date; "Edit draft" is disabled with "Submitted for approval: an approver returns it to draft before it changes."; "Return to author…" present for reza.
- `returned`: the warning alert "Returned by Reza" with the reason stays first in the Approval card.
- `in force` (Ask 34.2): on the open version 2 the head line holds "Version 1 stays in force until this version is approved."; not on version 1 of a plan with no other version.
- `preview`: after "Preview periods" (fixture totals `672.00 t`, header `672.00`) a `sum-badge` with `data-tone="success"`, an svg and "= plan target"; a mismatch fixture gives `data-tone="danger"` and "≠ plan target 672.00 t"; `preview-warnings` is one note starting "Preview warnings:"; narrow → one column of stacked periods.
- `earlier version` (Ask 34.3): at `/planning/plans/p2?version=1` (demo) the card is titled "Version 1" with "Superseded", reads "Version 1 is superseded: version 2 is the current version.", shows its own products and plan target, and has no Periods or Approval card and no actions; the history row of version 1 reads "Shown" and version 2's "Open" links to `?version=2`.
- `history`: card "Version history"; "Not approved", "None", "Not stated" for absent values; "18 Oct 16:00 · Reza"; the self-approval badge on a `selfDecided` row; at `#plan-version-1` that row is highlighted.
- `declared note`: with `useLossAccountingMode` returning declared + `targetSource: 'declared'` the note reads "Declared unit: period accounting takes the planned figure the OT system declares, not this plan's target."; with `targetSource: 'plan'` no note.
- `errors`: a failed plan read keeps the band and shows "Retry"; a 404 shows "This plan is not in this plant." and the band's "All plans".

T2 — `src/features/plans-profiles-calendars/model/plan-page-help.test.ts` (new)
- Parts of each help in order; the declared sentence only with `declared: true`; the approval hint only while the reason is not kept apart; no "server", "slice", "header", "worker".

T3 — `src/features/plan-dashboard/page9-plan-dashboard.test.tsx` (extend, or a small `plan-select.test.tsx`)
- `PlanSelect` without `hrefOf` navigates to `/plans/<id>…` as before; with `hrefOf` to the given address (steppers too).

## Existing tests to update

| Test | Change |
|---|---|
| `src/features/plans-profiles-calendars/planning-capabilities.test.tsx` (lines 44–74) | `openVersion()` renders `OpenVersionActions`: point it at `PlanDetail` (or the two new cards); `plan-edit`, `plan-generate`, `approve-plan-submit`, `sod-disabled` keep their ids; the `sod-disabled` assertion reads the visible reason instead of `title` |
| `src/features/plans-profiles-calendars/qa-planning-retest.test.tsx` (lines 110–118) | "Not used" stays; "Header target" (slice cell) → "Plan target"; `plan-header-target` still reads `672.00 t` |
| `src/features/plans-profiles-calendars/planning-flows.test.tsx` (lines 102–117) | PLAN03 preview: rows and `sum-badge` unchanged by id; the 403 approval refusal still shown through `RefusalNotice` |
| `src/features/plans-profiles-calendars/qa-planning-forms.test.tsx` | Not affected by page 34 (page 35 updates it) |
| `src/features/plan-dashboard/page9-*.test.tsx` | `PlanSelect` default unchanged; run them |
| `e2e/personas/manager-1-plans.spec.ts` (lines 72–118), `e2e/personas/engineer-planning.spec.ts` (lines 86–95), `e2e/personas/support/manager-planning.ts` | Ids kept (`plan-detail`, `sum-badge`, `generation-status`, `approve-plan-submit`, the alertdialog's "Approve version", `frozen-version`, `plan-edit`, `plan-new-version`, `version-state`); a reason, if any spec types one, is typed in the dialog. Not run on the shared plant without the owner's go |

## Shared pieces reused (no copies)

`PageBand`, `BandSelect`, `PlanSelect` (opt-in target), `BandStepper`, `Section framed` + `help`, `CardHelp`, `DataTable`, `StackedCell`, `StatusBadge`, `toneIcon`, `VersionStateBadge`, `SelfDecisionBadge`, `ApproveButton`, `ConfirmDialog`, `DisabledReason`, `ReadOnlyHint`, `RefusalNotice`, `ExitGlyph`, `useReturnTo`, `withReturnTo`, the highlight target, `PlantTime short`, `PlantTimeRange short`, `Quantity`, `DurationText`, `useLossAccountingMode`, `useUserNames`, `usePlanScenarios`, `usePlanVersions`, `usePlanVersion`, `usePlanTargetUom`.

Shared changes, said once (owner rule "change everywhere and say so"):
- `PlanSelect` (page 9): optional target builder; page 9 unchanged.
- `PLAN_WARNING_LABELS`: one word ("product's campaign" for "product slice"); read by the preview only.

## Out of scope — needs the backend, another page or the owner (flagged, not built)

- **Ask 34.1 (a) server field:** `plan_versions.approval_reason` (migration with `down`), written by `PlanApprovalService.approveLocked` instead of overwriting `changeReason`; `approvalReason` on the version view; the restatement message (`plan-events.ts` `reason`) decides which reason it carries (the owner's call with Ask 34.1); OpenAPI snapshot. Stored versions whose change reason was overwritten cannot be recovered except from the audit log (a data repair needs its own go).
- **The approval inbox link** (`approval-workflows.ts`: `/planning/plans/:id#plan-version-<n>`): could open `?version=<n>`; a backend string change, left for page 41 (Pending approvals).
- **A count of the periods that would get a plan-change proposal** in the approval dialog: needs a server read; the dialog states the rule without a number.
- **The in-force version on the plan read** (page 33 Ask 33.2): this page derives it from the history it already reads; no backend need here.
- **Records outside this folder** at the records step: `word-changes.md` ("Header target" → "Plan target", "Product slices" → "Products", "Slice target" → "Product target", "waiting for the worker" → "waiting to start"), `changes-tracker.md`, the `page-order.md` tick, `plans/DECISIONS.md` (Asks 34.1–34.4).
- **Live captures of open versions:** HDPE-TRAIN's plan is approved; drafts, previews and the approval dialog need test data, seeded only with the owner's go (CLAUDE.md; D13 covers seeding for UI checks, the demo plant first).

## Close

- [ ] Lint, typecheck, build. Unit tests by folder: `plans-profiles-calendars` (page34, planning-capabilities, planning-flows, qa-planning-retest), `plan-dashboard` (page9 suites, in chunks).
- [ ] Screenshots on the :8071 preview: HDPE-TRAIN plan as admin at 1440 / 1000 / 390, day and night, and reza, sara, leila, farid, neda, omid at 1440; the demo plan at 1440 and 390 with `?version=1`; every help dialog; with test data after the owner's go: a draft with a preview, a submitted version as reza, the approval dialog. No sideways scroll at 390.
- [ ] Records:

  | Where | Was | Now |
  |---|---|---|
  | Header | breadcrumb, plan name, "HDPE Extruder 1 · version 1", "Period accounting" | eyebrow "Daily operations", title "Plan"; band: plan, unit, version, badge, "Period accounting ↗", "All plans ↗" |
  | Version | "Header target: 672.00 t" | "Plan target 672.00 t" in a facts list |
  | Products | "Product slices", "Slice target", "Products run" | "Products", "Product target"; "Products run" only when rows differ |
  | Dates | "2026-10-17 06:00 (+03:30 Asia/Tehran)" | "17 Oct 06:00" |
  | Preview | "Σ 672 t = header" (solid fill) | "Σ 672.00 t = plan target" (status badge) |
  | Approval | inline "Approval reason (optional)" | the field in the approval dialog |
  | History | "—" | "Not approved", "None", "Not stated" |
  | Generation | "waiting for the worker…" | "waiting to start…" |
  - A `changes-tracker.md` entry; the `page-order.md` tick for page 34.
  - A local commit on `feat/forge-redesign`.
