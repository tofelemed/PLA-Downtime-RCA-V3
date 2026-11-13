# Build tasks — page 37 (Month close, `/month-close`)

**Assumes the Recommended answer of every Ask** in `what-goes-what-stays.md`:
- Ask 1 (b): the page and the close confirmations say what the close leaves out (ruling 27), built here; the coverage-rule change for declared units is a **backend task**, listed under "Out of scope" and not built by this page.
- Ask 2 (a): a month field in the band (ruling 28).
- Ask 3 (a): the month's adjustment totals in the Materiality card (ruling 29).

With those answers, rulings 1–29 and the SME check (`sme-check.md`) are the build. If an Ask is answered otherwise:
- Ask 1 (a): the same frontend build; drop the backend task.
- Ask 1 (c): the same frontend build; the backend task becomes a policy option that blocks the close.
- Ask 2 (b): drop task M2's month field and test "month field"; the band keeps the steppers and shows the month's name as text.
- Ask 3 (b): task M17 also adds the line to Close status when materiality is off. Ask 3 (c): drop it and test "adjustment totals".

Rules:
- Test first.
- Files ≤ 400 lines (hard stop 500), components ≤ 150 lines, functions ≤ 40 lines, ≤ 4 parameters.
- Tokens only; no hex, no px font sizes.
- Nothing added or removed beyond the rulings and the answered Asks. No file is deleted: `close-card.tsx` and `close-empty.tsx` lose their callers and stay, listed for the owner's clean-up.
- No business number in the browser: every count, caption, deadline, month key of the view, materiality figure and state is the server's, formatted only. The one subtraction today (days − certified days) stays and is flagged.
- The month request, the exceptions request, their query keys, the URL keys (`month`, `section`, `unit`, `problem`) and the step command (paths, bodies, idempotency, no retries) stay as they are.
- The step button ids `close-step-<step>` stay (the approvals inbox links to them).
- Text and elements in one flex line sit in one inner span, so no space is dropped (page 20's "gearbox ·1 h").
- Run Vitest from `D:/` (uppercase), by folder.
- Tick each task when its tests pass.

## Depends on

- Shared pieces already built: `PageHeader eyebrow`, `PageBand` (`summary`, `second`), `PageFootStrip`, `TAB_ROW_CLASSES` / `tabLinkClass`, `useSelectedInView`, `Section framed` + `help`, `CardHelp`, `KpiTile` / `KpiTileRow` (`stacked`, `caption`, `drill`), `WarningNote`, `StatusBadge` + `toneIcon`, `WorkflowBadge`, `DataTable`, `StackedCell`, `constant-column`, `ExitGlyph`, `NoPlanLink`, `BandSelect`, `PlantMonthInput`, `formatShortDate`, `formatShortDateRange`, `formatShortDateTime`, `PlantTime short`, `useMediaQuery`, `DisabledReason`, `ConfirmDialog`.
- Page 36 (My work) is drafted in parallel and reads the same coverage rule; Ask 1's backend task changes both.
- The approval page (pages 41–42) renders `CloseActions` with `only`; build after or with a check of `inline-decision` (task M10).

## Files to change

| # | File | Lines now → est. | Change |
|---|---|---:|---|
| M1 | `src/features/month-close/month-close-page.tsx` | 71 → ~80 | `PageHeader eyebrow="Daily operations" title="Month close"` (no `meta`); `MonthCloseBand` (M2); `CloseSectionNav current={section}` (M3); the section's content rendered by `section` (no Radix `Tabs`; the `requestedSection` guard goes); `PageFootStrip testId="close-foot-strip" summary={formatShortDateRange(view.firstDate, view.lastDate, pref)} next={nextSectionOf(section)}` (M4) |
| M2 | `src/features/month-close/components/month-close-band.tsx` (new) | — → ~75 | `PageBand label="Month close scope" summary={bandSummary(…)}` with line 1 `MonthNav` (M2b); on `section === 'exceptions'` `second={{ label: 'Exception filters', summary, content: <ExceptionFilters …/> }}` (M19) |
| M2b | `src/features/month-close/components/month-nav.tsx` | 23 → ~50 | The month field (`PlantMonthInput id="close-month" calendar={view.calendar} latest={currentPlantMonth(view.deadlines.timezone, view.calendar)}`, `sr-only` label "Month", wrapper `data-testid="month-label" data-month`), then ‹ (`month-next`, `aria-label` "Newer month: <label>") and › (`month-previous`, "Older month: <label>") as 40 px outline icon buttons; `onSelect` unchanged |
| M3 | `src/features/month-close/components/close-section-nav.tsx` | 11 → ~35 | `nav aria-label="Month close sections"` with `TAB_ROW_CLASSES`, six `Link`s (`tabLinkClass(current)`, `aria-current="page"`, `data-testid="close-tab-<value>"`), `to={{ search: sectionSearch(params, value) }}`; `useSelectedInView` |
| M4 | `src/features/month-close/model/close-section.ts` | 21 → ~40 | `sectionSearch(params, section)` (keeps every other key; `closeSearch` kept); `nextSectionOf(section)` → `{ to, label }` or undefined on History; `CLOSE_SECTIONS` labels and order unchanged |
| M5 | `src/features/month-close/components/close-overview.tsx` | 62 → ~35 | Layout only: `PrerequisitesCard` full width; a `lg:grid-cols-2` row with `CloseDeadlines` + `CloseMateriality` (left) and `CloseSignOffs` (right, `data-testid="close-sign-offs"`) (ruling 6). `PrerequisiteCounts` and `Materiality` move out |
| M6 | `src/features/month-close/components/prerequisites-card.tsx` (new) | — → ~95 | `Section framed title="Prerequisites" help={prerequisitesHelp(view)} attributes={{ 'data-testid': 'close-prerequisites', 'data-met': … }}`: the headline line (`close-headline`); `KpiTileRow className="sm:grid-cols-3 xl:grid-cols-3"` of three `KpiTile stacked` (`testId` `close-count-<section>`, value span `close-count-<section>-value`, `caption` from M12, `drill={{ to: { search }, label: 'Periods' | 'Days' | 'Proposals' }}`); `MissingPeriodsNote` (M8); `UncoveredNote` (M16b) |
| M7 | `src/features/month-close/components/close-deadlines.tsx` | 67 → ~75 | `Section framed title="Close status" titleAside={<StatusBadge data-testid="close-state" …>}` with `MONTH_CLOSE_STATE_TONES` (M23) and `toneIcon`; a `dl` of rows: `MonthEndRow` (M8), "Quantities closed by" (`deadline-quantities`, `data-overdue`, "24 Nov · working day 3", Overdue badge `deadline-overdue`), "Finance sign-off by" (`deadline-finance`), "Holidays counted" when any; no hover `title`; `help={closeStatusHelp(view)}`. Export name `CloseDeadlines` kept |
| M8 | `src/features/month-close/components/close-month-end.tsx` | 51 → ~55 | `MonthEndRow` (the `dt` / `dd` pair, `close-month-end` and `close-month-end-status` with `data-ended`, short form "22 Nov 06:00 · not ended yet") stays here; `MissingPeriodsNote` moves to `missing-periods-note.tsx` (new, ~40): `WarningNote lead="Expected periods missing:"` with today's sentence and list (`close-missing-periods`, first ten, "and n more", short dates). The `KpiInfo` goes |
| M9 | `src/features/month-close/components/close-sign-offs.tsx` | 58 → ~70 | `Section framed title="Sign-offs" help={signOffsHelp(view)}`: a `dl` of the rows (`signoff-*`, `data-signed`), "Not yet" muted; `locked-note` and `closing-note` one line each (ruling 12); `CloseActions` |
| M10 | `src/features/month-close/components/close-actions.tsx` | 98 → ~95 | Uses `model/close-steps.ts` (M11): the reachable non-destructive step gets `emphasis="primary"`, the others `emphasis="outline"`; Lock and Reopen render in a second row `data-testid="close-destructive-steps"` under a rule; `CloseMonthEnd` and the `close-blocked` line go; the reason of "Close quantities…" from `closeBlockedReason(view, timeText)`; Ask 1's sentence passed to the Close quantities and Lock dialogs (`extraDescription`); `close-sod` and the refusal unchanged; `only` unchanged |
| M11 | `src/features/month-close/model/close-steps.ts` (new) | — → ~70 | `stepsOf`, `onlySteps`, `signOffReason` moved from M10 unchanged; `primaryStepOf(steps)` → `'close' \| 'review' \| 'signOff' \| null` (the first enabled of close, review, sign-off; never lock or reopen) |
| M12 | `src/features/month-close/model/close-blockers.ts` | 36 → ~60 | `closeBlockedReason(view, timeText?)`: when only the month end is missing → "The month ends <timeText>." (fallback "Month not ended yet." without `timeText`); `periodsCaption(view)` (today's "x of y approved", or "No period has an approved plan" when `periods === 0 && uncoveredDayCount > 0`); `daysCaption`, `proposalsCaption` (today's words); `uncoveredSentence(count)` → "30 production days have no approved plan and are not part of this close."; `emptyListLine(view, list)` → the four empty lines of ruling 27 (no period counted / all counted approved, for Periods and Days), today's words when no day is uncovered |
| M13 | `src/features/month-close/model/close-help.ts` (new) | — → ~150 | `prerequisitesHelp`, `closeStatusHelp` (weekend days via `weekendText`, policy version, holidays rule, midnight deadline, month end, "as of 13 Nov 10:42" from `asOf`), `signOffsHelp` (who signs, separation of duties, materiality reviewer roles, lock and reopen, the correction path: the two sentences leaving the locked note), `materialityHelp` → `CardHelpContent`, eyebrow "Month close", titles "About prerequisites" … |
| M14 | `src/features/month-close/model/close-list-help.ts` (new) | — → ~120 | `periodsHelp`, `daysHelp` (why a day has no link), `uncoveredHelp` (today's ⓘ sentence), `proposalsHelp`, `exceptionsHelp` (each problem type, where each link leads; today's ⓘ sentence), `historyHelp` |
| M15 | `src/features/month-close/components/close-prerequisites.tsx` | 71 → ~110 | Each tab one `Section framed` (titles "Periods not approved", "Days not certified", "Open change proposals"); `CappedLine` only when `shown < total` ("The first 50 of 70 are listed."); the empty line from `emptyListLine` (today's "Every period of the month is approved." / "Every production day is certified." when no day is uncovered); "My work ↗" (`ExitGlyph`) in the Periods card head; Days renders `UncoveredDays` (M16) after its card; columns from M15b by `useMediaQuery('(min-width: 640px)')`; `dropConstantColumns` for Shift. `SampleDisclosure` and the "sample unavailable" case keep their facts (one plain line, no `CloseEmpty`) |
| M15b | `src/features/month-close/components/prerequisite-columns.tsx` | 38 → ~95 | Wide: dates `formatShortDate`; Shift "Day" for a period without a shift; Status `WorkflowBadge state={p.workflow}`; Period "Open period" + `ExitGlyph` or `NoPlanLink`; Proposals: Reason "System proposal" (muted) when `manualReason` is null, Created `formatShortDateTime`, Period `NoPlanLink` instead of "No plan link available". Narrow: one column per table built from M15c |
| M15c | `src/features/month-close/components/prerequisite-stacked.tsx` (new) | — → ~80 | `PendingStacked`, `ProposalStacked` with `StackedCell` lines (date · unit · shift; status badge; the link) |
| M16 | `src/features/month-close/components/no-plan-notice.tsx` | 67 → ~70 | `UncoveredDays` becomes the card `Section framed title="Days without an approved plan"` (`uncovered-days`, "Plans ↗" in its actions, `help={uncoveredHelp()}`, table Date · Unit · Shifts, short dates); the `KpiInfo` and dashed box go; `NoPlanLink` unchanged |
| M16b | `src/features/month-close/components/uncovered-note.tsx` (new) | — → ~35 | `UncoveredNote`: `WarningNote lead="Not in this close:"` "30 production days have no approved plan, so their periods are not counted above." + "Days ↗" (`?section=days#uncovered-days`) + `NoPlanLink text=""`; nothing when the count is 0 |
| M17 | `src/features/month-close/components/close-materiality.tsx` (new) | — → ~60 | `Materiality` moved from M5 as `Section framed title="Materiality" help={materialityHelp(view)}`: today's display rule and sentences; findings "12.50 t adjusted, threshold 10.00 t" (`Quantity`, 2 decimals for t, `materiality-findings`); Ask 3: "Adjusted this month: 3.20 t" per `adjustmentTotals` row (`materiality-totals`), "None" when empty |
| M18 | `src/features/month-close/components/close-history.tsx` | 23 → ~70 | Titleless `Section framed title="Close history" titleHidden help={historyHelp()}`: `DataTable` When (`formatShortDateTime(…, withYear)`) · Step (`CLOSE_ACTION_LABELS`) · By (`resolvedActorText` + `SelfDecisionBadge`) · Comment or reason; narrow `StackedCell`; empty "No close step recorded for this month." (`close-history-empty`); rows `close-history` |
| M19 | `src/features/month-close/exceptions/exception-filters.tsx` | 36 → ~35 | Two `BandSelect`s (`id` `exception-unit` / `exception-type`, labels "Unit" / "Problem" for screen readers, "All units" / "All problems", `widthClass` `sm:w-48` / `sm:w-56`); rendered by the band (M2), not the card |
| M20 | `src/features/month-close/exceptions/close-exceptions.tsx` | 91 → ~100 | `Section framed title="Accounting exceptions" titleHidden help={exceptionsHelp()}`; no filters inside; Problem `StatusBadge tone="warning" icon={StatusIcon.warning}`; Workflow `WorkflowBadge` (`none`, `draft`, `in_review`, `stale` map 1:1); fix link + `ExitGlyph`; narrow `StackedCell` column; empty and error unchanged, no bordered box |
| M21 | `src/features/month-close/exceptions/exception-model.ts` | 60 → ~52 | `WORKFLOW_LABELS` goes (the shared badge says it); the rest unchanged |
| M22 | `src/features/ux-kit/date-inputs/plant-month-input.tsx` | 31 → ~36 | Opt-in `calendar?: CalendarSystem` (default: the plant's display calendar, as today); labels and options use it. Page 21 passes nothing |
| M23 | `src/features/ux-kit/labels/status-tones.ts` | 226 → ~234 | `MONTH_CLOSE_STATE_TONES` (open neutral, quantities_closed info, finance_signed_off info, locked success), moved from `close-deadlines.tsx` |
| M24 | `src/features/month-close/components/step-confirm.tsx` | 74 → ~80 | `emphasis?: 'primary' \| 'outline'` (default by `destructive` as today), `data-emphasis` on the trigger; opt-in `extraDescription` appended to the dialog's description as its own sentence; the trigger id `close-${testId}` unchanged |

Every component stays under 150 lines; `status-tones.ts` stays under 250.

## Tests to write first

T1 — `src/features/month-close/page37-month-close.test.tsx` (new; set up like `month-close-sections.test.tsx`: mocked transport, `monthCloseFixture` / `cappedMonthCloseFixture`, plant zone Asia/Tehran, display calendar Gregorian with the close calendar Persian)
- `header`: eyebrow "Daily operations" above h1 "Month close"; no button inside the `header` element.
- `band`: a group "Month close scope" holds a combobox named "Month" reading "Mehr 1405", then `month-next` named "Newer month: Aban 1405" and `month-previous` named "Older month: Shahrivar 1405"; `month-label` has `data-month="1405-07"`; at `?section=exceptions` the band's second line holds comboboxes "Unit" ("All units") and "Problem" ("All problems"), and at `?section=periods` it holds neither.
- `phone band`: with `(min-width: 640px)` false, one button reads "Mehr 1405"; at `?section=exceptions&problem=stale_submission` it reads "Mehr 1405 · All units · Stale submission".
- `month field` (Ask 2): 24 options from the current plant month back, labelled in Solar Hijri; choosing "Mordad 1405" at `?section=history` navigates to `?section=history&month=1405-05` and asks `GET /month-closes/1405-05` once.
- `tab row`: a `nav` "Month close sections" with six links in order Overview · Periods · Days · Proposals · Exceptions · History; the current has `aria-current="page"`; the Periods link's `search` keeps `month=1405-07&unit=u1`; one click adds one history entry (replaces the Radix double-activation test).
- `foot strip`: on Overview "23 Sep – 22 Oct 2026" (from `firstDate` / `lastDate`, short form) and the link "Next: Periods →"; on History no "Next".
- `overview order`: in document order the headings "Prerequisites", "Close status", "Sign-offs"; one help button per card ("About this card: Prerequisites" …); no `About Status and deadlines` / `About the month end` toggletips.
- `tiles`: three `KpiTile`s with values from the fixture and today's captions; each has a link "Periods" / "Days" / "Proposals" to its section; `close-count-periods-value` reads "0".
- `month end for every reader`: as `production_accountant`, `close-month-end-status` reads "1 Nov 00:00 · not ended yet" when `monthEnded` is false (fixture `monthEndsAt`), inside "Close status"; as `production_engineer` too.
- `missing periods for every reader`: as `production_accountant` with `missingPeriodCount: 3`, `close-missing-periods` is a warning note in "Prerequisites" listing the three; no `step-close-quantities`.
- `one primary`: as SuperAdmin on an open month, `step-close-quantities` has `data-emphasis="primary"` and `step-finance-sign-off` `data-emphasis="outline"`; on `quantities_closed`, `step-finance-sign-off` is primary; `step-lock` and `step-reopen` are inside `close-destructive-steps`; at most one `[data-emphasis="primary"]` in `close-sign-offs` in every state.
- `reason once`: with only the month end missing, the page holds "The month ends 1 Nov 00:00." once, as the description of `step-close-quantities`; no `close-blocked`.
- `uncovered (Ask 1)`: with `periods: 0, approved: 0, uncoveredDayCount: 30`, the Prerequisites note reads "Not in this close: 30 production days have no approved plan, so their periods are not counted above." with links "Days" (`?section=days`) and "Plans"; the Periods tile caption reads "No period has an approved plan"; on Periods the empty line reads "No period of this month has an approved plan, so none is counted here." with "Days" and on Days "No production day of this month has an approved plan, so none is counted here." above the card "Days without an approved plan"; with `periods: 90, approved: 90, uncoveredDayCount: 2` Periods reads "Every period with an approved plan is approved."; opening "Close quantities…" shows "30 production days have no approved plan and are not part of this close."; so does "Lock month…" for a finance approver on `finance_signed_off`; without uncovered days none of these texts shows.
- `adjustment totals (Ask 3)`: with `materialityEnabled: true` and `adjustmentTotals: [{ uom: 't', quantity: '3.2' }]`, `materiality-totals` reads "Adjusted this month: 3.20 t"; findings read "12.50 t adjusted, threshold 10.00 t" for `{ quantity: '12.5', threshold: '10', uom: 't' }`.
- `periods tab`: with the capped fixture "The first 50 of 70 are listed." and no "All"; with three rows no capped line; the Status cell is a badge with `data-tone`; Shift is absent when every row reads "A"; a row with `shiftName: null` reads "Day"; "My work" (href `/my-queue`) sits in the card head with the exit glyph.
- `proposals tab`: a row with `manualReason: null` reads "System proposal"; a row without `planId` shows `no-plan`; Created reads the short form.
- `exceptions tab`: the Workflow cell of a `stale` row reads "In review (inputs changed)"; the Problem badge has an svg; no `label` "Unit" inside `close-exceptions`.
- `history tab`: columns When · Step · By · Comment or reason; the self-decision badge in By; empty "No close step recorded for this month."; no count beside a heading.
- `phones`: at 390 the Periods, Proposals, Exceptions and History tables have one column of `StackedCell`s; Days keeps two columns.
- `roles`: as `operator` "No access"; as `production_engineer` no `step-*`; as `finance_approver` on an open month `step-finance-sign-off` and `step-lock` disabled with their reasons beside them and none primary.
- `approval page`: `CloseActions` with `only={['lock']}` renders only `step-lock`, inside `close-destructive-steps`, with its typed confirmation (shared caller).

T2 — `src/features/month-close/model/close-section.test.ts` (new): `sectionSearch` keeps `month`, `unit`, `problem`, `source`; `nextSectionOf` for each section, undefined for History.

T3 — `src/features/month-close/model/close-blockers.test.ts` (extend): `closeBlockedReason(view, '1 Nov 00:00')` → "The month ends 1 Nov 00:00."; without the time today's words; `periodsCaption` and `uncoveredSentence` cases.

T4 — `src/features/month-close/model/close-steps.test.ts` (new): `primaryStepOf` per state and capability (open + closer → close; quantities_closed + review needed → review; quantities_closed → signOff; finance_signed_off → null; locked → null); `onlySteps` unchanged.

T5 — `src/features/month-close/model/close-help.test.ts` (new): parts in order for each card; the ⓘ texts verbatim where kept ("Working days skip Thursday and Friday and the plant's holidays (policy version 2)." becomes the help's working-day line); no "server", "slice", "payload".

T6 — `src/features/ux-kit/date-inputs/plant-month-input.test.tsx` (new): with `calendar="persian"` on a Gregorian display plant the options read "Mehr 1405" …; without it, unchanged.

T7 — `src/features/ux-kit/labels/status-tones.test.ts` (new or the nearest tone test): `MONTH_CLOSE_STATE_TONES` values.

## Existing tests to update

| Test | Change |
|---|---|
| `src/features/month-close/month-close-sections.test.tsx` | Tabs → links: `getByRole('tab', …)` / `tabpanel` / `aria-selected` → links with `aria-current`; "keyboard arrows select and focus tabs" → Tab order through the links; "records one navigation when a mouse press and automatic tab focus…" → one click, one entry; "says when the month ends…" reads the Close status row and the warning note (no `About the month end`); empty states' words |
| `src/features/month-close/month-close-contracts.test.tsx` | "First 50 of 70 shown." → "The first 50 of 70 are listed."; tab selectors; "No plan link available" → `no-plan`; finance steps' reasons unchanged (QA P-7); the lock's typed month unchanged |
| `src/features/month-close/month-close-flows.test.tsx` | Deadline and overdue assertions read the rows; the period that blocks the close via the Periods tab's `WorkflowBadge`; the reopen reason unchanged |
| `src/features/month-close/month-close-cleanup.test.tsx` | `close-blocked` → the button's description "The month ends …"; "keeps the definitions behind info tooltips" → one help button per card; the uncovered days note now reads "so their periods are not counted above" (Ask 1) and its table is on Days; "the exact instant sits in the label tooltip" → no `title`, the rule in the help; "Open My work" → "My work" |
| `src/features/month-close/model/close-blockers.test.ts` | The not-ended reason with and without a time |
| `src/features/month-close/exceptions/close-exceptions.test.tsx` | Filters are band comboboxes (render through the page or the band); workflow words from the shared badge; links keep their targets |
| `src/features/month-close/my-queue-page.test.tsx` | Unchanged by page 37 (`NoPlanLink` unchanged); run it |
| `src/features/approvals/**` tests that render `CloseActions` (inline decision) | Run; assertions of button variants, if any, follow `data-emphasis` |
| `src/features/rca/bad-actors/bad-actor.test.tsx` | Unchanged (`PlantMonthInput` without `calendar`); run it |
| `e2e/personas/hdpe-month-close-workspace.spec.ts` | `tablist` / `tab` / `tabpanel` / `aria-selected` → `nav` "Month close sections" links with `aria-current`; "Open my queue" → "My work"; capped lines; keyboard Home step → Tab order |
| `e2e/personas/hdpe-accounting-operations.spec.ts` (lines 138–151) | `tablist` → nav link; `close-blocked` → the description of `step-close-quantities`; `month-previous` / `month-next` unchanged |
| `e2e/personas/hdpe-locked-month-readonly.spec.ts` (line 27) | The Proposals tab is a link |
| `e2e/marun-hdpe-tiers-readonly.spec.ts` (line 61), `e2e/a11y.spec.ts` | Run. None of the e2e runs on the shared plant without the owner's go |

## Shared pieces reused (no copies)

`PageHeader`, `PageBand`, `PageFootStrip`, `TAB_ROW_CLASSES`, `tabLinkClass`, `useSelectedInView`, `Section framed`, `CardHelp`, `KpiTile`, `KpiTileRow`, `WarningNote`, `StatusBadge`, `toneIcon`, `StatusIcon`, `WorkflowBadge`, `DataTable`, `StackedCell`, `constant-column`, `ExitGlyph`, `NoPlanLink`, `BandSelect`, `PlantMonthInput`, `currentPlantMonth`, `monthLabelOf`, `weekendText`, `Quantity`, `formatShortDate`, `formatShortDateRange`, `formatShortDateTime`, `PlantTime`, `resolvedActorText`, `SelfDecisionBadge`, `DisabledReason`, `ConfirmDialog`, `useMediaQuery`.

Shared changes, said once (owner rule "change everywhere and say so"):
- `CloseActions` (via M10, M24): the approval page's inline month step (pages 41–42) gets the outline / primary rule and the destructive row; with `only` it still shows one step.
- `PlantMonthInput`: opt-in `calendar` (page 21 unchanged).
- `MONTH_CLOSE_STATE_TONES` joins the shared tone map; the period page's month banner keeps its look.

## Out of scope — needs the backend, another page or the owner (flagged, not built)

- **Ask 1 (b), backend:** the coverage rule (`close/plan-coverage-sql.ts`, `planCoveredSql`) counts a period of a declared accounting unit as covered when its run used the declared basis with a target (OT planned or the TF plan the policy names). It changes the month close prerequisites, My work's reconciliation queue, SLA reminders and escalations (page 36) and the integration test `test/integration/month-close.int-spec.ts`. A migration is not needed; a recalculation is not needed (coverage is read at query time). Needs its own task, tests on the throwaway test database and the owner's go before it touches HDPE-TRAIN's months.
- **Days left out of a locked month:** `correctionAllowed` (`close/month-lock.ts`) guards revisions of approved periods; a never-approved period of a locked month can be approved later without an "after close" mark. A product rule with audit effect; flagged with Ask 1.
- **`uncertifiedDayCount`** in the month view, so "Days not certified" is the server's count (pla-sme invariant 2); additive DTO field, OpenAPI snapshot.
- **The policy's materiality thresholds in the view** (today only inside a finding).
- **A period or plan per uncertified day**, so a Days row can open the day's period page (Review & close certifies it); **a unit name per open proposal**.
- **History beyond 50 steps**: a total or a keyset pager.
- **Unused files after the build:** `components/close-card.tsx`, `components/close-empty.tsx`; deleted only with the owner's go.
- **Records outside this folder** at the records step: `word-changes.md`, `changes-tracker.md`, the `page-order.md` tick, `plans/DECISIONS.md` (Ask 1 amends the 2026-10-19 P-0 entry; Asks 2 and 3).
- **Live captures:** on the :8071 preview; a locked month, a closing month, materiality findings and kamran's steps need data — seeding only with the owner's go (CLAUDE.md; D13 covers the demo plant).

## Close

- [ ] Lint, typecheck, build. Unit tests by folder: `month-close` (with `exceptions`, `model`), `approvals/inline`, `ux-kit/date-inputs`, `ux-kit/labels`, `rca/bad-actors`.
- [ ] Screenshots on the :8071 preview: HDPE-TRAIN as admin at 1440 / 1000 / 390, day and night, every tab; reza, sara, leila, farid, neda, omid at 1440; kamran (finance) at 1440; the demo plant at 1440 and 390; each help dialog; the Close quantities confirmation with the Ask 1 sentence. No sideways scroll at 390.
- [ ] Records:

  | Where | Was | Now |
  |---|---|---|
  | Header | "Month close" + month navigation | eyebrow "Daily operations", title "Month close"; the month in the band |
  | Steppers | "← Mehr 1405" left, "Azar 1405 →" right | ‹ newer, › older beside a month field |
  | Tabs | boxed tabs | the shared tab row of links |
  | Overview cards | "Status and deadlines", "Sign-offs", count boxes, dashed note | "Prerequisites", "Close status", "Sign-offs", one help button each |
  | Disabled reason | "Month not ended yet." (twice) | "The month ends 22 Nov 06:00." (once) |
  | Days without a plan | information box on three tabs | "Not in this close: …" note on Overview, one card on Days |
  | Periods | "Periods (3 not approved)", "All 3 shown.", "Open My work" | "Periods not approved", capped line only, "My work ↗" |
  | Proposals | "Proposals (0 open)", "—", "No plan link available" | "Open change proposals", "System proposal", "No approved plan covers this period · Plans ↗" |
  | Exceptions workflow | "Not started", "In review (stale)" | "Not calculated", "In review (inputs changed)" |
  | History | "History (2)", sentence list | table, no count |
  | Dates | "2026-11-24", "2026-11-22 06:00" | "24 Nov", "22 Nov 06:00" |
  - A `changes-tracker.md` entry; the `page-order.md` tick for page 37.
  - A local commit on `feat/forge-redesign`.
