# Build tasks — page 10, Period page (`/plans/:planId/periods/:periodId/*`)

Approved by standing approval D12 (plan.md): the 26 rulings in `what-goes-what-stays.md` and the 5 asks in `sme-check.md` are taken as recommended.

Rules:
- Write each test first.
- Files ≤ 400 lines (hard stop 500); components ≤ 150; functions ≤ 40, ≤ 4 parameters.
- Tokens only; no hex, no px font sizes; icons from `@/lib/icons` only.
- Nothing added or removed beyond the rulings; no number computed in the browser beyond formatting (no totals, no tolerance adjustment, no derived coverage). Sorting the selector's periods is the server's (`sort=-utcStart`).
- Forms and dialogs keep every field and validation (ruling 25).
- Run Vitest from `D:/` (uppercase), one folder or a few suites at a time. Tick each task when its tests pass.

**Depends on** page 9 (`09-plan-dashboard/build-tasks.md`): `ObjectSearchSelect` single mode, `periodRowLabel` short form, `SlaBadges` glyphs, the `gridSearch` navigation state, the "Period accounting" sidebar ownership of `/plans/…`. Page 10 builds after page 9.

**Shared with page 6** (reused, never copied): the tone-to-glyph helper in `ux-kit/status-tone.ts`, `RESIDUAL_STATE_TONES`, `formatShortDate(…, withYear)`. From page 3: `ReportCard` `help`, `CardHelp`, `WarningNote`, `BandSelect`.

## Files to change

| File | Lines now | Change |
|---|---:|---|
| `src/features/plan-dashboard/period-page.tsx` | 58 | `PageHeader eyebrow="Production loss analysis" title="Production period" breadcrumbs={false} documentTitle={false}`, no `back`, no `description`; `useDocumentTitle(periodTitle…)` through `usePeriodTitle` (ruling 1). Loading and plan error render the header, `<PeriodBand>` and `DataState` with `onRetry={() => plan.refetch()}` (ruling 7). `eventOrigin` / `gridBack` move to `model/period-exits.ts`. ≤ 75 lines |
| `src/features/plan-dashboard/components/period-band.tsx` (new) | — | `PageBand label="Period" testId="period-band"`: `<PeriodSelect>`, the unit name (`text-sm text-muted-foreground`), `<DetailToolbar>` (two selects); `end`: links from `periodExits` (main outlined with ↗, others flat with ↗) (rulings 2, 4, 5, 6). ≤ 90 lines |
| `src/features/plan-dashboard/components/period-select.tsx` (new) | — | `ObjectSearchSelect mode="single" label="Period"`, options from `usePeriodOptions`, selected `[periodId]`, placeholder the current period label; `onChange` → `navigate(periodSwitchHref(…), { state: { gridSearch } })`; then `<PeriodNeighbourNav>` (ruling 2). ≤ 90 lines |
| `src/features/plan-dashboard/hooks/use-period-options.ts` (new) | — | `useV2InfiniteList<PeriodSummaryView>('/period-summaries', { unitIds: [unitId], from: plan.from, to: plan.to, sort: '-utcStart', limit: 50 })`; `loadAll()` on list open; options `{ value: periodId, label: periodRowLabel(row, row.isDayGrain, pref, withYear) }`. ≤ 50 lines |
| `src/features/plan-dashboard/model/period-options.ts` (new) | — | Pure: `periodSwitchHref(planId, periodId, section, search)` (keeps every query parameter); `NEIGHBOUR_TEXT` = `{ newer: { name: 'Newer period', none: 'No newer period of this unit in the plan' }, older: { … } }`; `neighbourName(direction, label)` → "Newer period: 30 Oct · Day". ≤ 40 lines |
| `src/features/plan-dashboard/components/period-neighbour-nav.tsx` | 63 | Rewritten in place as the two steppers: ‹ = newer (today's `next`), › = older (today's `previous`), `Button variant="outline" size="icon"`, `aria-label` from `neighbourName`, disabled with `title` + `aria-describedby` reason; test ids `period-next` (‹) and `period-previous` (›) and `data-period-id` kept; links carry `{ gridSearch }` state (ruling 3). ≤ 70 lines |
| `src/features/plan-dashboard/model/period-exits.ts` (new) | — | `periodExits({ state, canViewAnalysis, planId })` → `[{ to, label, main }]`: event origin (`listSearch` via `eventBackTarget`) → "Back to the event" main + "Period accounting" (analysis roles); else "Period accounting" main to `/plans/:planId` + `gridSearch`; operator → "Events" (ruling 6). ≤ 45 lines |
| `src/features/plan-dashboard/components/detail-toolbar.tsx` | 45 | Same export and props plus `declared: boolean`. Renders two `BandSelect`s: `periodView` ("Current revision" / "Approved revision", `aria-label` "Revision shown", reason "none yet" when `!canShowApproved`), `periodLedger` ("Plan ledger" / "Capacity ledger", `aria-label` "Ledger", reason "not computed (declared basis)" when declared) (ruling 5). ≤ 50 lines |
| `src/features/pla-analytics/components/band-select.tsx` | 31 | Opt-in `reasonOf?: (value: T) => string \| null`: the option is `disabled` and reads "<label> — <reason>". Callers without it unchanged |
| `src/features/plan-dashboard/components/period-detail.tsx` | 50 | Renders `<PeriodBand>` in every state (loading, error, ready) and passes it to the workspace; error `DataState` gets `onRetry={() => reconciliation.refetch()}`; the "No accounting revision …" detail only when the error status is 404 (ruling 7). ≤ 65 lines |
| `src/features/plan-dashboard/components/period-workspace.tsx` | 94 | No `PeriodHeader` scope block, no toolbar (in the band). Order: band (prop), `<StickyWorkflowBar>`, `<PeriodHeader>` (now the notes), `<PeriodDraftNotices>`, unsaved note, nav, section heading `className="sr-only"` (test id kept), sections, `<PeriodFootStrip>` (rulings 8, 9, 11, 12). ≤ 100 lines; move `ReviewSection` to `components/review-section.tsx` if it passes 100 |
| `src/features/plan-dashboard/components/review-section.tsx` (new, if needed) | — | `ReviewSection` moved from the workspace; card order of ruling 21 |
| `src/features/plan-dashboard/components/period-header.tsx` | 72 | Rewritten in place as the notes under the strip: stale `WarningNote` "Inputs changed after submission (<reason>): recompute and resubmit."; returned note "Returned by <name>: <reason>" (`data-testid="reject-reason"` kept); `<MonthLockBanner>`. The window, scope line, revision badges, tolerance badge, "Calculated" and "Details" leave this file (rulings 8–10, 14). ≤ 50 lines. No file is deleted |
| `src/features/plan-dashboard/components/month-lock-banner.tsx` | 35 | `WarningNote` look (lead "Month October 2026 is locked —"), same words, link "Month close ↗" (ruling 9) |
| `src/features/plan-dashboard/components/revision-badge.tsx` (new) | — | `RevisionBadge({ revision })`: `StatusBadge` tone `REVISION_LIFECYCLE_TONES` (stale → warning), glyph from the tone helper, text "Revision 2 · Approved" (+ " · inputs changed") (ruling 8). ≤ 30 lines |
| `src/features/plan-dashboard/workflow/sticky-workflow-bar.tsx` | 71 | `RevisionBadge` (local `LIFECYCLE_TONES` goes for the shared map); "Approved revision 2 in force" when `publishedRevision !== null && publishedRevision !== revision.revision`; Submit with its reason as today; no review link (`reviewHref` prop goes) (ruling 8) |
| `src/features/plan-dashboard/model/workflow-blockers.ts` | 34 | `stickyPlacement(section, shown)` → `{ compact }` only |
| `src/features/plan-dashboard/components/period-foot-strip.tsx` (new) | — | `PageFootStrip testId="period-foot-strip"` with `periodFootSummary(…)` and `next` from `nextSectionOf(section, canViewAnalysis)`; the link keeps the search (ruling 12). ≤ 40 lines |
| `src/features/plan-dashboard/model/period-foot.ts` (new) | — | `periodFootSummary({ utcStart, utcEnd, planName, planVersion, run }, timeZone, pref)` → "29 Oct 2026 00:00 – 30 Oct 2026 00:00 · plan Extruder1 HD5502 — 17 Oct 2026, version 1 · calculated 29 Oct 10:33" ("not calculated yet"); `nextSectionOf(section, canViewAnalysis)` → `{ path, label }` (Actuals & quality, Review & close, Value, History & exports, then `/month-close` "Month close"), null for an operator. ≤ 50 lines |
| `src/features/plan-dashboard/model/period-title.ts` | 30 | `periodTitle` date via `formatShortDate(localDate, display, true)` → "HDPE Extruder 1 — 29 Oct 2026 · Day" (ruling 1). `periodGridTitle` unchanged (page 9's tab title) |
| `src/features/plan-dashboard/components/reconciliation-summary.tsx` | 128 | Statement with `helpOptions={periodStatementHelp(…)}` (ruling 13); `SliceFigures` moves to `slice-figures.tsx`. ≤ 70 lines |
| `src/features/plan-dashboard/components/slice-figures.tsx` (new) | — | Moved `SliceFigures`, `SliceEquation`, `RecoveryCheck`, `Figure`. Checks line: `<ToleranceBadge>` first, then the checks (ruling 14). Flags via `sliceFlagGroups(flags)`: residual flag left out, review flags as `StatusBadge` warning + glyph, the rest as text. Cross-check as `Link` to `periodStopsHref(view, 'all')` (`data-testid="stops-cross-check"` kept) (ruling 15). ≤ 120 lines |
| `src/features/plan-dashboard/model/slice-flags.ts` (new) | — | `sliceFlagGroups(flags)` → `{ review: string[], info: string[] }` without data flags and residual-state flags; uses `SLICE_FLAG_TONES`. ≤ 30 lines |
| `src/features/plan-dashboard/model/residual-state.ts` | 21 | `residualStateOf(flags)` → `ResidualState` key or null, priority conflict › over_accounted › unaccounted › within_tolerance › balanced › overproduction › not_computable (ruling 14) |
| `src/features/plan-dashboard/components/residual-state-badge.tsx` | 17 | `StatusBadge` with `RESIDUAL_LABELS[key]`, `RESIDUAL_STATE_TONES[key]`, glyph from the tone; `data-tone` = the tone. Shared: the approve dialog summary |
| `src/features/plan-dashboard/components/loss-accounting-statement.tsx` | 120 | Opt-in `helpOptions?: StatementHelpOptions` passed to `statementHelp`. Other hosts unchanged |
| `src/features/plan-dashboard/model/statement-help.ts` | 57 | `StatementHelpOptions` gains `whatItShows?: string`, `whenMissing?: string` (defaults = today's texts) |
| `src/features/plan-dashboard/model/period-statement-help.ts` (new) | — | `periodStatementHelp({ declared, ledger, revision, run, policies, asOf, timezone, pref })` → `StatementHelpOptions` with the period texts and extra sections Checks · Stops cross-check (declared) · Raw calculation · Ledger · Data basis (ruling 13). No number the server did not send. ≤ 120 lines |
| `src/features/plan-dashboard/components/ledger-comparison.tsx` | 83 | The paragraph goes (into the statement help, ruling 16); disclosure and table unchanged |
| `src/features/plan-dashboard/editor/loss-line-editor.tsx` | 76 | `CardHelp cardTitle="Loss lines (plan ledger)" content={lossLinesHelp(…)}` at the head's end; Save disabled reason via `DisabledReason` ("Not calculated yet: recompute first." / "Add or cancel the manual line first.") (ruling 18) |
| `src/features/plan-dashboard/editor/candidate-row.tsx` | 101 | State → `StatusBadge tone="neutral"`; "Candidate changed …" → `StatusBadge tone="danger"` + glyph (ruling 18) |
| `src/features/plan-dashboard/editor/line-codes.tsx` | 42 | "Not coded" → `StatusBadge tone="warning"` + glyph, test id kept |
| `src/features/plan-dashboard/editor/manual-lines.tsx` | 97 | "Add manual line" disabled reason "No calculated slices yet" |
| `src/features/plan-dashboard/components/waterfall-panel.tsx` | 78 | No "Unit:" badge; `StatusBadge` success / danger + glyph for the closing check; `WarningNote lead="Totals are incomplete:"` "slices left out: …"; headings "Change (t)", "Running total (t)" (bare with no unit, per cell then); `CardHelp` (ruling 19) |
| `src/features/plan-dashboard/model/period-card-help.ts` (new) | — | `lossLinesHelp`, `waterfallHelp`, `actualsHelp`, `adjustmentsHelp`, `dispositionsHelp` → `CardHelpContent` (rulings 18–20). ≤ 140 lines |
| `src/features/plan-dashboard/components/actuals-provenance.tsx` | 75 | `<details>` → `Section title="Actuals" headingLevel={3} help={actualsHelp()}` (open); findings: problems with `StatusIcon.error`, danger text; the test id `actuals-provenance` kept (ruling 20) |
| `src/features/plan-dashboard/adjustments/adjustments-section.tsx` | 79 | `help` instead of `description`; State → `StatusBadge` (`ADJUSTMENT_STATE_TONES`, glyph); Product column only when `detail.slices.length > 1` (ruling 20) |
| `src/features/plan-dashboard/dispositions/dispositions-section.tsx` | 111 | Same; Produced via `formatShortDateTime` / time only for the end (ruling 20, 24) |
| `src/features/ux-kit/page-layout/section.tsx` | 85 | Opt-in `help?: CardHelpContent`: `CardHelp` at the head's end after `actions`. Every current caller unchanged |
| `src/features/plan-dashboard/workflow/workflow-bar.tsx` | 103 | `Section title="Approval" help={approvalHelp()}` around the box (id `period-review` kept); the submit sentence goes (help); Submit disabled → `DisabledReason` from `submitBlockers(view, false)`; Reject gets `aria-describedby="approve-gate"` when the review gate refuses (ruling 21) |
| `src/features/plan-dashboard/workflow/reject-dialog.tsx` | 65 | Opt-in `describedBy` on the trigger |
| `src/features/plan-dashboard/model/review-card-help.ts` (new) | — | `approvalHelp`, `codingHelp(declared)`, `deadlinesHelp(policyVersion)`, `dayHelp(isDay)`, `valueHelp()` (rulings 21, 22). ≤ 130 lines |
| `src/features/plan-dashboard/coding/coding-gate-panel.tsx` | 114 | `Section title="Stop coding"` / "Production loss coding" with `help`; verdict as `StatusBadge` (passes success, warn warning, block danger, glyph); wording by regime (ruling 21). ≤ 120 lines |
| `src/features/plan-dashboard/coding/verify-reason.ts` | 19 | `verifyBlockedReason(gate, formatCount, declared)`: "Every production loss event of this day is already verified." on declared periods |
| `src/features/plan-dashboard/sla/sla-panel.tsx` | 67 | `Section title="Deadlines" help={deadlinesHelp(sla.policyVersion)}`; returns null when `stage === 'done'` with no open hold and no rejection shown; the rejection line without the reason text; short dates (rulings 9, 21) |
| `src/features/plan-dashboard/workflow/bridge-review-panel.tsx` | 64 | Card head "Bridge above the unit limit" as a `Section` title; content unchanged |
| `src/features/plan-dashboard/day/day-certification-panel.tsx` | 78 | `Section title="Production day 29 Oct" help={dayHelp(isDay)}`; state → `StatusBadge` (`DAY_STATE_TONES`, glyph); the submitter sentence gets an id and `CertifyDayButton describedBy` (ruling 21) |
| `src/features/plan-dashboard/day/certify-day-button.tsx` | 59 | Opt-in `describedBy` on the trigger |
| `src/features/plan-dashboard/components/valuation-tiles.tsx` | 98 | `CardHelp` with `valueHelp()`; the provisional sentence goes; `ValuationStatusBadge` → `StatusBadge` (approved success, provisional warning, current view neutral; glyph); tile title only when more than one tile (ruling 22) |
| `src/features/plan-dashboard/workflow/change-proposals-panel.tsx` | 108 | State badge → `StatusBadge` (`CHANGE_PROPOSAL_TONES`, glyph) (ruling 23) |
| `src/features/plan-dashboard/workflow/period-history.tsx` | 66 | `ExportPanel` always, `disabledReason` when the shown revision is not approved (ruling 23) |
| `src/features/plan-dashboard/workflow/export-panel.tsx` | 104 | Opt-in `disabledReason`: both buttons disabled with `DisabledReason` "Exports carry approved figures only: choose "Approved revision" in the band." / "… no revision is approved yet." |
| `src/features/ux-kit/labels/status-tones.ts` | ≈95 | `ADJUSTMENT_STATE_TONES`, `DISPOSITION_STATE_TONES` (proposed info, approved success, rejected / superseded neutral), `CHANGE_PROPOSAL_TONES` (open info, accepted success, dismissed / superseded neutral), `DAY_STATE_TONES` (open neutral, ready info, certified success), `SLICE_FLAG_TONES` (review flags warning) |
| `src/features/plan-dashboard/components/tolerance-badge.tsx`, `restatement/restatement-panel.tsx`, `workflow/period-history.tsx`, `editor/candidate-derivation.tsx`, `components/source-segment-groups.tsx` | — | Dates through the short form (`PlantTime` short prop or `formatShortDateTime`) (ruling 24) |

Unchanged and reused: `period-section-nav.tsx`, `period-draft-notices.tsx`, `use-period-neighbours.ts`, `use-period-title.ts`, `use-workflow-actions.ts`, `approve-revision-dialog.tsx` (picks up the badge), every form (`manual-line-form.tsx`, `propose-correction-dialog.tsx`, `hold-controls.tsx`, `reason-confirm.tsx`, posting form).

## Tests to write first

New page test `src/features/plan-dashboard/page10-period-page.test.tsx`.
- Harness: copy `period-workspace.test.tsx` (mocked reconciliation query, acting-user auth mock, fetch stub, location probe) and render `PeriodPage` on `/plans/:planId/periods/:periodId/*`.
- Fixtures: plan "Extruder1 HD5502 — 17 Oct 2026" version 1, unit `u1` "HDPE Extruder 1"; reconciliation of period `p29` (29 Oct, day, declared, revision 2 approved, published 2, tolerance zero, flags `capacity_not_applicable`, `stops_cross_check:41.53:t`, statement 240 / 208 / 32 …); accounting run completed 2026-10-29T07:03Z, as of 2026-11-10T10:41Z; period summaries p28, p27 (older); variants per test.

| # | Test name | Key assertions |
|---|---|---|
| 1 | `1 · header is eyebrow and title; the tab title keeps the period` | h1 "Production period"; eyebrow "Production loss analysis"; no `nav[aria-label="Breadcrumb"]`; no link before the h1; `document.title` starts "HDPE Extruder 1 — 29 Oct 2026 · Day" |
| 2 | `2 · band order: period selector, steppers, unit, revision and ledger, then the exits` | `group` "Period": first `combobox` "Period" with placeholder "29 Oct · Day"; buttons named /^Newer period/ and /^Older period: 28 Oct · Day/; text "HDPE Extruder 1"; `#periodView`, `#periodLedger`; last link "Period accounting ↗" to `/plans/plan1` |
| 3 | `3 · choosing a period keeps the section, view, ledger and the grid's filters` | At `/review?view=approved&ledger=plan` with state `{ gridSearch: '?state=draft' }`, choose "28 Oct · Day" → `/plans/plan1/periods/p28/review?view=approved&ledger=plan`; probe `state.gridSearch` = "?state=draft"; the list has no tick boxes |
| 4 | `4 · steppers: ‹ newer, › older; disabled says why` | With no newer period ‹ is disabled, `title` and description "No newer period of this unit in the plan"; › links to `p28` with the same section; the text "within the 7 days" never appears |
| 5 | `5 · revision and ledger selects; disabled options say why` | `#periodView` options `['Current revision','Approved revision']`; with `publishedRevision: null` the second is disabled and reads "Approved revision — none yet"; on the declared fixture `#periodLedger` "Capacity ledger — not computed (declared basis)" is disabled; choosing "Approved revision" sets `view=approved` |
| 6 | `6 · exits: event origin first, grid with its filters, Events for the operator` | State `{ listSearch: '/events/e1' }` → links "Back to the event ↗" (outlined, `/events/e1`) then "Period accounting ↗"; state `{ gridSearch: '?residual=above' }` → "Period accounting ↗" href `/plans/plan1?residual=above`; operator → only "Events ↗" (`/events`) |
| 7 | `7 · the band stays while loading or failing; Retry; 404 detail only` | Reconciliation 500 → `group` "Period" present, alert with "Retry"; click → second request; "No accounting revision" absent. 404 → the detail present. Plan 500 → band and Retry |
| 8 | `8 · the revision state once, in the strip, with tone and glyph` | `sticky-lifecycle` "Revision 2 · Approved", `data-tone="success"`, `svg`; no `revision-badge`, no text "Approved: revision", no `scope-header`; no `sticky-review-link`; with revision 3 draft and published 2: "Approved revision 2 in force" |
| 9 | `9 · notes under the strip: stale, returned, month lock` | Stale in review → note text "Inputs changed after submission (actuals revised): recompute and resubmit." with the warning glyph; returned draft → `reject-reason` "Returned by Sara Accountant: …"; locked month → `month-lock-banner` with link "Month close ↗"; none of them on a clean approved period |
| 10 | `10 · no time zone or ISO date on the page` | `document.body.textContent` matches neither `/Asia\/Tehran\|\+03:30/` nor `/2026-10-29/` |
| 11 | `11 · tabs stay, the section heading is for screen readers` | `nav "Period sections"` links `['Reconciliation','Actuals & quality','Review & close','Value','History & exports']`; `period-section-heading` has class `sr-only` and text "Reconciliation" |
| 12 | `12 · foot strip: window, plan, run, and the next tab` | `period-foot-strip` text "29 Oct 2026 00:00 – 30 Oct 2026 00:00 · plan Extruder1 HD5502 — 17 Oct 2026, version 1 · calculated 29 Oct 10:33"; link "Next: Actuals & quality →" to `/plans/plan1/periods/p29/actuals?ledger=plan`-style search kept; on `/history` "Next: Month close →" `/month-close`; operator on `/actuals`: no Next link; no run → "not calculated yet" |
| 13 | `13 · period statement help` | Button "About this card: Accounting result" opens a dialog with h3s `['What it shows','How the figures fit together','Figures','Checks','Stops cross-check','Raw calculation','Ledger','When figures are missing','Data basis']` (declared); no text "Include drafts", "Approved only" or "selected units"; Data basis contains "revision 2", "29 Oct 10:33", "10 Nov 14:11"; no "engine" |
| 14 | `14 · checks line: tolerance, residual word of the grid, flags` | `tolerance-justification` or "Tolerance: none" inside the `slice-figures` checks group; flags `['balanced']` → `residual-state` "Balanced" success with `svg`; `['unaccounted']` → "Unaccounted" danger; "Status:" text never contains the residual word; `declared_identity_mismatch` → warning badge "Planned − actual ≠ shortfall (review)" with `svg` |
| 15 | `15 · the stops cross-check opens the period's stops` | `stops-cross-check` is a link whose href is `periodStopsHref(view, 'all')` (unit `u1`, the period window, `downtime`) and text "Stops cross-check: 41.53 t recorded in stops" |
| 16 | `16 · loss lines, waterfall: badges, reasons, unit in headings` | `line-not-coded` `data-tone="warning"` with `svg`; Save disabled with `disabled-reason` "Not calculated yet: recompute first." when `baseRunId` null (dirty draft); waterfall: no "Unit:" text, headers "Change (t)", "Running total (t)", closing badge `success` with `svg`; excluded → `WarningNote` "Totals are incomplete: slices left out: …"; buttons "About this card: Loss lines (plan ledger)" and "About this card: Waterfall · plan ledger" |
| 17 | `17 · Actuals & quality: open Actuals card, help, state badges, product column` | No `details > summary` "Actuals provenance"; heading "Actuals" visible with its help button; no text "Corrections of the measured output"; adjustment state `StatusBadge` "Waiting for approval" `info`; one-product period → no column header "Product" in either table; two products → present |
| 18 | `18 · Review & close: titled cards and disabled reasons` | Headings "Approval", "Production loss coding" (declared), "Production day 29 Oct"; no "Deadlines" on a done stage without hold; Submit (draft, no run) disabled with a described reason; Reject as the submitter has `aria-describedby="approve-gate"`; Certify for a submitter of the day described by "You submitted a shift of this day; another manager certifies it."; no text "Submitting checks codes" outside the help |
| 19 | `19 · Value and History: one provisional marker, export says why` | Value: `valuation-status` "Provisional value" warning; no text "Provisional: includes a revision"; one tile → no tile title "USD". History on a draft: `export-start` disabled, `disabled-reason` "Exports carry approved figures only: …"; open proposal badge `data-tone="info"` |

Unit tests, written first next to their code:

| File | Key assertions |
|---|---|
| `model/period-options.test.ts` | `periodSwitchHref` keeps every parameter and the section; `neighbourName` texts; reasons |
| `model/period-exits.test.ts` | Event origin, grid with and without `gridSearch`, operator; the main flag on the first link only |
| `model/period-foot.test.ts` | Summary same year / across a year / Persian digits / no run; `nextSectionOf` for every section, operator null |
| `model/period-statement-help.test.ts` | Section headings computed vs declared (no "Stops cross-check" when computed); ledger text when capacity; no "Include drafts"; Data basis from the given values only |
| `model/period-card-help.test.ts`, `model/review-card-help.test.ts` | Headings per card; declared wording; SLA policy version present / absent; no explanatory sentence left on the cards they serve |
| `model/slice-flags.test.ts` | Data flags and residual flags left out; review flags vs info flags |
| `model/residual-state.test.ts` (new) | Priority order over every flag combination; null without a state flag |
| `pla-analytics/components/band-select.test.tsx` (extend) | `reasonOf` disables and suffixes the option; without it unchanged |
| `ux-kit/page-layout/section.test.tsx` (new or extend) | `help` renders one help button after `actions`; none without it |
| `ux-kit/labels/labels.test.ts` (extend) | The five new tone maps cover their label maps' keys |
| `components/loss-accounting-statement.test.tsx` (extend) | `helpOptions` override the two texts; the default texts unchanged |

Tests changed with the build (old selectors or texts):

| File | What changes |
|---|---|
| `qa-period-page.test.tsx` | `periodTitle` expectations → "HDPE Extruder 1 — 17 Oct 2026 · Shift A", the Persian case = `formatShortDate('2026-10-17', { calendar: 'persian' }, true)` + " · Shift A", "… — 29 Oct 2026 · Day"; the two `sticky-review-link` cases → assert the link is absent for every role; `verifyBlockedReason` gains the declared case |
| `period-navigation-flows.test.tsx` | Neighbour hrefs unchanged, names → "Newer period: …" / "Older period: …"; the disabled case reads `title` "No newer period of this unit in the plan"; `DetailToolbar` case → `#periodView` option "Approved revision — none yet" disabled (no `view-approved-reason`); sticky cases drop `reviewHref` |
| `period-workspace.test.tsx` | `view-approved` / `ledger-capacity` `data-state="on"` → `#periodView` / `#periodLedger` values; "Back to the event" link name gains " ↗"; the rest unchanged |
| `model/workflow-blockers.test.ts` | `stickyPlacement` returns `{ compact }` |
| `coding/coding-gate-panel.test.tsx`, `day-flows.test.tsx`, `sla-flows.test.tsx` | Verdict and day state as badges; Deadlines absent on a done stage; rejection line without the reason |
| `ledger-comparison.test.tsx` | The paragraph is gone |
| `derivation-and-month-lock.test.tsx` | Month lock link name "Month close ↗" |
| `workflow/export-panel.test.tsx`, `workflow/change-proposals-panel.test.tsx`, `valuation-basis.test.tsx`, `adjustments-flows.test.tsx`, `dispositions/disposition-correction.test.tsx` | Badges and the disabled export; Product column rule |
| `plan-dashboard-flows.test.tsx` | `reconciliation-ledger-note` unchanged; residual badge words |
| `e2e/personas/hdpe-period-workspace.spec.ts` | Line 68: the back link `/· period accounting$/` → `{ name: 'Period accounting ↗' }`; the section and button ids are kept. e2e runs at the end of the PLA section with the owner's go-ahead (CLAUDE.md) |

## Shared components reused (no change unless listed above)

**Frame:** `Page`, `PageHeader` (`eyebrow`, `breadcrumbs={false}`, `documentTitle`), `useDocumentTitle`, `PageBand`, `ObjectSearchSelect` (single), `PageFootStrip`, `DataState` (`onRetry`), `BandSelect` (opt-in reason), `Section` (opt-in help).

**Cards and notes:** `CardHelp`, `WarningNote`, `DisabledReason`, `ReadOnlyHint`, `ConfirmDialog`, `ApproveButton`, `DataTable`.

**Badges and words:** `StatusBadge`, `StatusIcon`, tone helper, `REVISION_LIFECYCLE_TONES`, `RESIDUAL_STATE_TONES`, `RESIDUAL_LABELS`, `FLAG_LABELS`, `KIND_LABELS`, `CANDIDATE_STATE_LABELS`, `ADJUSTMENT_STATE_LABELS`, `DISPOSITION_STATE_LABELS`, `SLA_STAGE_LABELS`, `SlaBadges`, `DECLARED_NOT_AVAILABLE`.

**Data and models:** `useReconciliation`, `usePeriodAccounting`, `usePlanContext`, `usePeriodNeighbours`, `useV2InfiniteList`, `periodRowLabel`, `periodPath`, `periodSelection`, `withPeriodSelection`, `sectionsFor`, `submitBlockers`, `reviewGate`, `approveGate`, `periodStopsHref`, `statementHelp`, `eventBackTarget`.

**Formatting:** `formatShortDate`, `formatShortDateTime`, `useCalendarPreference`, `useNumberFormat`, `DurationText`, `Quantity`.

Shared changes, said once (owner rule "change everywhere and say so"):
- `statementHelp` options, `Section` help, `BandSelect` reason: opt-in; other callers unchanged.
- `ResidualStateBadge` words and glyphs also in the approve dialog.
- `LineCodes` "Not coded" badge look in candidate and manual rows (only users).
- `periodTitle` short date: the period page's tab title only.
- New tone maps are new sources; other pages adopt them in their own phases.

## Out of scope — backend, data or other pages (flagged, not built)

- **Period outside its plan's window.** The baseline opens the 29 Oct period under the 17 Oct plan (`plans/274b…/periods/be98…`); the page labels that plan as the period's plan and "Next" says "No newer period of this unit in the plan". The server does not check that a period belongs to the plan in the URL. A server check (or resolving the period's own plan) is a product decision; HDPE-TRAIN plans are the owner's data decision (page 9 out of scope).
- **Declared planned source.** On declared periods planned = OT planned unless the policy says TF plan; the foot strip keeps "plan …, version 1" as the plan context. Naming the planned source per period needs a server field (not in `ReconciliationView`).
- **Operators and `/period-summaries`.** The selector and steppers use the same endpoint as today's neighbour links; if the server refuses it for operators, both stay empty for omid (live check at build).
- **Calculation engine version.** Leaves the screen (ruling 10); it stays in the server response and in exports' metadata if any.
- **Word pass.** "residual" in the certify dialog and the two uncoded words (G7) stay for a later word pass.
- **Pages 11 and 12** (adjustment and disposition forms): their header, back link and breadcrumb ("Period accounting" first crumb from page 9) in their own phases.
- **`route-inventory.md`**: the `/plans/:planId` row lists this page's dialogs; correct it with the records of this page.

## Close

- [ ] Lint, typecheck and build. Unit tests by folder: `plan-dashboard` (model, components, coding, day, sla, workflow, editor, the page test), `pla-analytics/components` (band select), `ux-kit/page-layout`, `ux-kit/labels`.
- [ ] Screenshots at 1440 / 1000 / 390, day and night, on the :8071 preview, as admin, reza, sara, leila, farid, neda and omid on HDPE-TRAIN (omid: Actuals & quality only), every tab, the open period selector, the statement help, the draft state (Submit with its reason), the error state and the narrow band wrap. Separation of duties checked with reza / shirin, not admin. No sideways scroll outside tables and the chart.
- [ ] Records:
  - `word-changes.md`: "Production period", "Production loss analysis", "Period accounting ↗", "Back to the event ↗", "Events ↗", "Newer period" / "Older period" and their reasons, "Current revision" / "Approved revision — none yet", "Plan ledger" / "Capacity ledger — not computed (declared basis)", "Approved revision n in force", the foot strip, "Next: … →", "Month close ↗", the residual words, "Actuals", "Approval", "Stop coding" / "Production loss coding", "Deadlines", "Production day 29 Oct", "Change (t)", "Running total (t)", "Totals are incomplete: slices left out: …", the export reason, the verify wording, the date form.
  - A `changes-tracker.md` entry, the `page-order.md` tick for page 10, and a local commit on `feat/forge-redesign`.
