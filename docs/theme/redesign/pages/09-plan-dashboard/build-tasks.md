# Build tasks — page 9, Period accounting: plan dashboard (`/period-accounting` → `/plans/:planId`)

Approved by standing approval D12 (plan.md): the 24 rulings in `what-goes-what-stays.md` and the 3 asks in `sme-check.md` are taken as recommended.

Rules:
- Write each test first.
- Files ≤ 400 lines (hard stop 500); components ≤ 150; functions ≤ 40, ≤ 4 parameters.
- Tokens only; no hex, no px font sizes; icons from `@/lib/icons` only.
- Nothing added or removed beyond the rulings, and no number computed in the browser beyond formatting: no totals, no tolerance adjustment column, no derived coverage. Sorting plans by window start for the steppers is presentation.
- Run Vitest from `D:/` (uppercase), one folder or a few suites at a time. Tick each task when its tests pass.

**Depends on** the page 3 build already in the working tree: `ReportCard` `help` (T8), `CardHelp`, the pager rule (T12), `PageBand` / `ObjectSearchSelect` / `PageFootStrip` (page 1).

**Shared with page 6** (`06-reconciliation/build-tasks.md`), reused, never copied. Whichever page builds first creates them as page 6 specifies; page 9 builds after pages 4–8, so they should exist:
- `RESIDUAL_STATE_TONES` in `ux-kit/labels/status-tones.ts`.
- The tone-to-glyph helper in `ux-kit/status-tone.ts` (success → `StatusIcon.success`, warning → `StatusIcon.warning`, danger → `StatusIcon.error`, info → `StatusIcon.info`, neutral → none).
- `WorkflowBadge` and `ResidualBadge` in `pla-analytics/tabs/period-cells.tsx`.
- `formatShortDate(isoDate, opts, withYear = true)` in `lib/dates/short-date.ts`.

## Files to change

| File | Lines now | Change |
|---|---:|---|
| `src/features/plan-dashboard/plan-dashboard-page.tsx` | 63 | Composition only: `PageHeader` eyebrow "Production loss analysis", title "Period accounting", `breadcrumbs={false}`, no `back`, no `meta`, `documentTitle={false}` + `useDocumentTitle(periodGridTitle(plan.name))` (ruling 1). Then `<PlanBand>` always (loading, error and ready), then the grid, then `<PlanSummary>` (foot strip). No `Tabs` (ruling 7). Plan error: `DataState` with `onRetry={() => plan.refetch()}` and the "no versioned plan" detail only for a 404 (ruling 5). ≤ 90 lines |
| `src/features/plan-dashboard/components/plan-band.tsx` (new) | — | `PageBand label="Plan"` with: `<PlanSelect>`; the meta `planMetaText(unitName, version)` + `VersionStateBadge` (when the plan is loaded); `<PeriodGridFilters>` (when ready); `end`: `Link` "Plan ↗" outlined (`/planning/plans/:planId`) then "Plans ↗" flat (`/planning`) (rulings 6, 8, 9). ≤ 90 lines |
| `src/features/plan-dashboard/components/plan-select.tsx` (new) | — | `ObjectSearchSelect` `mode="single"`, `label="Plan"`, options from `usePlanOptions`, selected `[planId]`; `onChange` → `navigate(planSwitchHref(id, search))`. ‹ › `Button variant="outline" size="icon"` with `aria-label` "Newer plan" / "Older plan", disabled with `title` + `aria-describedby` reason from `planNeighbours` (rulings 3, 4). ≤ 110 lines |
| `src/features/plan-dashboard/hooks/use-plan-options.ts` (new) | — | `usePlans()` (200 a page); `loadAll()` calls `fetchNextPage` while `hasNextPage` (on list open, and when › passes the oldest loaded); maps `PlanView[]` to options with `planOptionLabel` and the unit names (`useUnitNames`, plant unit count from `useEventHubEnv().units`). ≤ 60 lines |
| `src/features/plan-dashboard/model/plan-options.ts` (new) | — | Pure: `planOptionLabel(plan, unitName, multiUnit)`; `planNeighbours(plans, current)` → `{ newer, older, newerReason, olderReason }` over plans of the same `version.unitId` sorted by `version.validFrom` (newer = later start); reasons "No newer plan for this unit" / "No older plan for this unit"; `planSwitchHref(planId, search)` keeps `state`, `residual`, `view`, drops `date`, `tab`. ≤ 80 lines |
| `src/features/ux-kit/band/object-search-select.tsx` | 99 | Opt-in `mode?: 'multi' \| 'single'` (default `multi`, every current caller unchanged). Single: no tick boxes, `aria-multiselectable="false"`, `aria-selected` on the chosen option, a click or Enter applies at once and closes; `allLabel` / `manyLabel` optional in single mode (placeholder = the chosen option's label) |
| `src/features/ux-kit/band/use-object-search.ts` | 110 | `single` flag: `toggle` replaces the draft with the one value and calls `close()` |
| `src/features/plan-dashboard/components/period-grid.tsx` | 111 | `PeriodGridCard` → `ReportCard` (`title="Production periods"`, `testId="period-grid"`, `help={periodGridHelp(…)}`, `attributes={{ 'data-window-from': window.from }}`); no `KpiInfo`, no filters inside (they render in the band). Params from `usePeriodGridParams`. Empty text "Plan periods not generated yet: generate and approve the plan first." when `generated === false` (new prop), else as today (ruling 7). Row open passes `view` and `gridSearch` (ruling 19). `withYear` = plan window crosses a year |
| `src/features/plan-dashboard/hooks/use-period-grid-params.ts` (new) | — | `{ params, onParam, window, bounds }` from the URL (moved out of `PeriodGridCard`; the band's filters and the grid read the same URL). ≤ 40 lines |
| `src/features/plan-dashboard/components/period-grid-filters.tsx` | 70 | Same props and ids. Labels → `aria-label` on the three selects; options "All workflow states"; "All Unaccounted states"; "Current revision" / "Approved revision only". "Go to date" keeps its visible label, "From plan start" and the outside notice (`basis-full`, last line of the band) (ruling 8). Wrapper becomes a fragment so the fields sit in the band's flex row |
| `src/features/plan-dashboard/model/period-grid-params.ts` | 84 | `RESIDUAL_FILTERS.above.label` → "Above tolerance" (the states move to the help) |
| `src/features/plan-dashboard/components/period-grid-columns.tsx` | 98 | `periodGridColumns(timezone, pref, mode, opts)` with `opts = { uom: string \| null, withYear: boolean }` (4 params). Headings "Target (t)" … when `opts.uom` is set, figures without the unit then (ruling 11). Unaccounted cell: figure + `ResidualBadge`, no `text-destructive` (ruling 12). Workflow: `WorkflowBadge` (ruling 13). Due: no stage word for `done` or beside the waiting badge; date `formatShortDateTime` (rulings 14, 15). Calculated: `formatShortDateTime(completedAt ?? startedAt)` with no zone, "—" without a run (rulings 14, 15). Split `DueCell` / `ResidualCell` / `PeriodCell` into `period-grid-cells.tsx` if the file passes 150 lines |
| `src/features/plan-dashboard/components/period-grid-cells.tsx` (new, if needed) | — | The three cell components moved from `period-grid-columns.tsx`; test ids and `data-*` kept |
| `src/features/plan-dashboard/model/period-row-label.ts` | 9 | `periodRowLabel(row, isDay, display, withYear = false)` → "17 Oct · A", "26 Oct · Day" via `formatShortDate` (ruling 15) |
| `src/features/plan-dashboard/model/period-grid-units.ts` (new) | — | `sharedUom(rows)`: the one `plan.uom` of every row with figures, else null (presentation only). ≤ 20 lines |
| `src/features/plan-dashboard/model/period-grid-help.ts` (new) | — | `periodGridHelp({ regime, window, slaVersion, timezone })` → `CardHelpContent` (ruling 10, 16, 17, 18): What it shows (`gridNote(regime)` + the window) · How the figures fit together (two lines) · Figures (11 terms) · Filters (4 terms) · Where the rows lead · When figures are missing · Data basis. No number the server did not send. ≤ 140 lines |
| `src/features/plan-dashboard/model/plan-facts.ts` (new) | — | `planWindowText(from, to, timeZone, pref)` → "17 Oct 2026 06:00 – 18 Oct 2026 06:00"; `planFootSummary(version, window, decimal)` → "<window> · Quantity-based · header target 224.00 (unit of each slice's profile)" ("—" for a null target) (ruling 20). ≤ 40 lines |
| `src/features/plan-dashboard/components/plan-summary.tsx` | 33 | Rewritten in place as the foot strip: `PageFootStrip testId="plan-foot-strip"` with `planFootSummary` and `next={{ to: '/month-close', label: 'Month close' }}` (ruling 20). No file is deleted |
| `src/features/plan-dashboard/sla/sla-badges.tsx` | 44 | Escalated, Waiting and Rejected take the glyph of their tone from the shared helper (Overdue keeps `StatusIcon.warning`) (ruling 14). Shared: period page SLA panel, My work › Periods |
| `src/features/ux-kit/version-state-badge.tsx` | 15 | `icon` from the tone helper (ruling 13). Shared: 18 files |
| `src/features/auth/navigation-items.ts` | 216 | `activeAlso: ['/plans/']` moves from "Plans" to "Period accounting" (ruling 2) |
| `src/features/shell/period-accounting/period-accounting-page.tsx` | 46 | `PageHeader eyebrow="Production loss analysis" title="Period accounting"` (ruling 23); redirect and toasts unchanged |

`model/plan-meta.ts`, `model/period-title.ts` (`periodGridTitle`), `model/grid-notes.ts`, `model/period-regime.ts`, `hooks/use-period-grid.ts`, `hooks/use-plan-context.ts` are reused unchanged.

## Tests to write first

New page test `src/features/plan-dashboard/page9-plan-dashboard.test.tsx`.
- Harness: copy `plan-period-list-cleanup.test.tsx` (mocked tenant and timezone, acting-user auth mock, fetch stub) and add a `location` probe route.
- Fixtures:
  - `GET /production-plans/plan1`: name "Extruder1 HD5502 — 17 Oct 2026", version 1 approved, unit `u1`, window 2026-10-17T02:30Z → 2026-10-18T02:30Z, basis `quantity`, `headerTarget` "224", `periodsGeneratedAt` set.
  - `GET /production-plans?limit=200`: plan1, plan0 (same unit, earlier window), plan2 (same unit, later window), planX (unit `u2`).
  - `GET /period-summaries`: the three 17 Oct rows (A, B, C; target 224, actual 189 / 223 / 209, residual 0 `balanced`, `approved`, run completed 2026-10-18T16:09Z, `sla.stage` `done`), plus variants per test.

| # | Test name | Key assertions |
|---|---|---|
| 1 | `1 · header is eyebrow and title; the tab title keeps the plan` | `heading level 1` "Period accounting"; eyebrow text "Production loss analysis"; no `nav[aria-label="Breadcrumb"]`, no link "Plans" before the h1; `document.title` starts "Extruder1 HD5502 — 17 Oct 2026 · period accounting" |
| 2 | `2 · band order: plan selector, steppers, meta and badge, filters, then the exits` | `group` "Plan": first control is `combobox` "Plan" with placeholder the plan name; then buttons "Newer plan", "Older plan"; text "HDPE Extruder 1 · Version 1"; `version-state` has `data-tone="success"` and an `svg`; comboboxes / selects named "Workflow state", "Unaccounted", "Figures of"; "Go to date"; last two links "Plan ↗" (`/planning/plans/plan1`, outlined class) and "Plans ↗" (`/planning`) |
| 3 | `3 · no tabs; ?tab=plan still shows the grid` | `queryByRole('tablist')` null; no `tab-periods` / `tab-plan`; at `/plans/plan1?tab=plan` three `period-row`s render and `plan-foot-strip` is present |
| 4 | `4 · choosing a plan opens it with the same filters, without the date` | At `?state=draft&residual=above&view=approved&date=2026-10-17`, choose "Extruder1 HD5502 — 18 Oct 2026" → location `/plans/plan2?state=draft&residual=above&view=approved`. The list shows no tick boxes and `aria-multiselectable="false"`. With two units, options read "<plan> · <unit>" |
| 5 | `5 · steppers step to the newer and older plan of the unit; disabled says why` | On plan1: "Newer plan" → `/plans/plan2`, "Older plan" → `/plans/plan0`; planX never reached. On plan2, "Newer plan" is disabled with `title` and description "No newer plan for this unit" |
| 6 | `6 · the band stays while the plan loads or fails; Retry refetches; 404 detail only` | Plan 500: `group` "Plan" present, alert with button "Retry"; click → a second plan request; text "This plan has no versioned plan yet" absent. Plan 404: the detail is present |
| 7 | `7 · one help button; the grid note and the rules are in the dialog` | No button "About Production periods" (old ⓘ); button "About this card: Production periods" opens a dialog whose h3s are `['What it shows','How the figures fit together','Figures','Filters','Where the rows lead','When figures are missing','Data basis']`; it contains "Plan ledger", "Gap = Target − Actual", "Gap = Attributed + Tolerance adjustment + Unaccounted", "bridge", "lowest share", "Above tolerance", "Unaccounted, Over-accounted and Conflict"; rows all declared → contains "OT declares"; no text matches `/ISO 22400/` |
| 8 | `8 · unit once in the headings; per cell when rows differ` | Column headers include "Target (t)", "Unaccounted (t)"; `cell-target` reads "224.00" (no " t"). A page with a `kg` row: headers "Target", cells "224.00 t" and "…kg" |
| 9 | `9 · Unaccounted: signed figure and a state badge, no red text` | `balanced` → badge `data-tone="success"` "Balanced" with `svg`; `unaccounted` → `data-tone="danger"`; `not_computable` → `neutral`, no `svg`; `cell-residual` has no `text-destructive` |
| 10 | `10 · Workflow badge with tone and glyph` | `approved` → `success` + `svg`; `stale` → `warning` + `svg`; `draft` → `neutral`, no `svg` |
| 11 | `11 · Due and Calculated say each fact once` | `stage: done` → `cell-due` has no text "Approved"; `stage: waiting_for_data`, `onHold` → "Waiting for data" once in the cell; `stage: review`, `dueAt` 2026-10-19T02:30Z → "To approve" and "19 Oct 06:00"; Calculated "18 Oct 19:39", no "Asia/Tehran" or "+03:30" anywhere; `run: null` → "—", no "not yet" |
| 12 | `12 · periods read "17 Oct · A"; the year only across a year` | `period-row` texts start "17 Oct · A", "17 Oct · B", "17 Oct · C"; row label "Open period 17 Oct · A"; a plan from 2025-12-20 to 2026-01-10 → "20 Dec 2025 · A" |
| 13 | `13 · a row opens the period on the grid's revision and hands back the filters` | Click row A at `?view=approved&state=approved` → location `/plans/plan1/periods/pA?view=approved`, the location probe's `state.gridSearch` = "?view=approved&state=approved". At `?state=draft` → `/plans/plan1/periods/pA` (no `view`) |
| 14 | `14 · the foot strip states the window and basis once and leads to Month close` | `plan-foot-strip` text "17 Oct 2026 06:00 – 18 Oct 2026 06:00 · Quantity-based · header target 224.00 (unit of each slice's profile)"; link "Next: Month close →" to `/month-close`; `headerTarget: null` → "header target —" |
| 15 | `15 · not generated: the empty state says so` | `periodsGeneratedAt: null`, no rows → "Plan periods not generated yet: generate and approve the plan first."; generated, no rows, no filter → today's "No production periods in the plan window yet: …"; with a filter → "No production periods match these filters." |
| 16 | `16 · filters live in the band with short options; URL and ids unchanged` | `#gridWorkflow` first option "All workflow states"; `#gridResidual` options `['All Unaccounted states','Unaccounted only','Above tolerance']`; `#gridView` options `['Current revision','Approved revision only']`; choosing "Above tolerance" sets `residual=above`; outside date → `grid-date-outside` inside the band |

Unit tests, written first next to their code:

| File | Key assertions |
|---|---|
| `model/plan-options.test.ts` | `planOptionLabel` with and without several units; `planNeighbours` ignores other units, orders by `validFrom`, returns reasons at both ends; `planSwitchHref` keeps `state`, `residual`, `view` and drops `date`, `tab` |
| `model/plan-facts.test.ts` | `planWindowText` same year and across a year, Persian calendar digits; `planFootSummary` with a null target and each basis label |
| `model/period-grid-help.test.ts` | Section headings in order; computed vs declared "What it shows" (and "one plant day"); the bridge sentence; SLA policy version from the rows, none when no row has SLA; no digit in the text except the given window and version |
| `model/period-grid-units.test.ts` | One uom → it; two uoms → null; rows without figures ignored; no rows → null |
| `ux-kit/band/object-search-select.test.tsx` (extend) | Single mode: no tick boxes, click applies and closes, Enter applies, `aria-multiselectable="false"`, placeholder is the chosen label. **Multi mode unchanged** (existing cases pass as they are) |
| `ux-kit/status-badge.test.tsx` (extend) | `VersionStateBadge` approved has an `svg`; draft has none; tones unchanged |
| `plan-dashboard/sla-flows.test.tsx` (extend) | Escalated badge has an `svg`; Overdue keeps its glyph; texts unchanged |

Tests changed with the build (old selectors or texts):

| File | What changes |
|---|---|
| `src/features/plan-dashboard/plan-period-list-cleanup.test.tsx` | Button "About Production periods" → "About this card: Production periods"; `version-state` still `draft`; "Go to date" label kept; the heading assertion is unchanged; the zone assertion is unchanged |
| `src/features/plan-dashboard/declared-mode.test.tsx` | `'2026-10-26 · Day'` → `'26 Oct · Day'` (twice); `periodGridColumns` gets the `opts` argument; the shift letter test is unchanged |
| `src/features/plan-dashboard/derivation-and-month-lock.test.tsx` | "grid Unaccounted only filter …": the filter now renders in the band, so render the page (or `PeriodGridFilters` next to `PeriodGrid`); the request and paging assertions are unchanged |
| `src/features/plan-dashboard/period-navigation-flows.test.tsx` | "Go to date starts the server window …": same, render the filters with the grid; URL assertions unchanged |
| `src/features/auth/navigation-items.test.ts` | `isNavItemActive(byHref('/planning'), '/plans/p1/periods/x')` → false and `byHref('/period-accounting')` → true; the `it.each` row `['/plans/p1/periods/x', '/planning']` → `'/period-accounting'`. `/planning/plans/p1` stays Plans |
| `src/features/ux-kit/page-layout/breadcrumbs.test.tsx` | The `/plans/p1/periods/x1` trail starts `{ label: 'Period accounting', to: '/period-accounting' }` |
| `src/app/routes/route-gates.test.tsx` | `/plans/:planId/periods/:periodId/*` from the menu → `['canViewAnalysis', 'Period accounting']` |
| `src/features/plans-profiles-calendars/qa-planning-retest.test.tsx` | Unchanged (same `PeriodGridFilters` props and outside notice) |
| `src/features/shell/period-accounting/period-accounting-page.test.tsx` | Add: the eyebrow is present while the plan list loads |

e2e: the specs read `period-grid`, `period-row`, `plan-dashboard-v2`, `#gridWorkflow`, `#gridView` and the period page's back link (`/· period accounting$/`), all kept. They run at the end of the PLA section with the owner's go-ahead (CLAUDE.md: ask before full-plant e2e).

## Shared components reused (no change unless listed above)

**Page frame:** `Page`, `PageHeader` (`eyebrow`, `breadcrumbs={false}`, `documentTitle`), `useDocumentTitle`, `PageBand`, `ObjectSearchSelect` (single mode), `PageFootStrip`, `DataState`.

**Card and table:** pla-analytics `ReportCard` (`help`, `testId`, `attributes`), `CardHelp`, `DataTable` (keyset pager, append pager, compact density as today), `ReportLookContext` (`GRID_LOOK`).

**Badges and words:** `StatusBadge`, `StatusIcon`, `VersionStateBadge`, `WorkflowBadge` / `ResidualBadge` (page 6), `GRID_WORKFLOW_TONES`, `RESIDUAL_STATE_TONES`, `GRID_WORKFLOW_LABELS`, `RESIDUAL_LABELS`, `READINESS_LABELS`, `QUALITY_LABELS`, `SLA_STAGE_LABELS`, `BASIS_SHORT_LABELS`, `SlaBadges`.

**Data and models:** `usePlan`, `usePlans`, `usePeriodGrid`, `usePeriodSummaryList`, `useLossAccountingMode`, `usePlanContext`, `useUnitNames`, `useEventHubEnv`, `parseGridParams`, `withGridParam`, `gridWindow`, `planDateBounds`, `outsidePlanMessage`, `listRegime`, `gridNote`, `periodGridTitle`, `planMetaText`, `periodPath`.

**Formatting:** `formatShortDate` (with `withYear`), `formatShortDateTime`, `formatDecimal`, `formatRatioPercent`, `useCalendarPreference`, `useNumberFormat`.

Shared changes, said once (owner rule "change everywhere and say so"):
- `ObjectSearchSelect` single mode is opt-in; the PLA Units field is unchanged.
- `VersionStateBadge` shows its tone glyph on every screen that uses it (18 files).
- `SlaBadges` glyphs show on the period page's SLA panel and My work › Periods.
- `/plans/…` belongs to "Period accounting" in the sidebar: highlight, route gate title and first breadcrumb on pages 10–12.

## Out of scope — backend, data or other pages (flagged, not built)

- **Plan name search.** `GET /v2/production-plans` has no name filter (`PlanListQueryDto`: `unitId`, `scenarioId`, `approvalState`). The selector filters the loaded plans and loads the remaining pages on open. A plant with hundreds of plans would want a server `q` filter (new DTO field, OpenAPI snapshot update).
- **HDPE-TRAIN reaches only one plan.** Its only plan covers 17 Oct, so `/period-accounting` lands on the plan list (no plan valid today), and the 43 later periods have no plan (Reconciliation overdue rows read "no plan"). Creating plans for the training plant is a data decision for the owner; seeding needs the owner's go-ahead (CLAUDE.md).
- **Period page (page 10).** Reads `gridSearch` from the navigation state for its back link, and decides whether its back-link label follows the new h1 or keeps "<plan> · period accounting". Its breadcrumb now starts "Period accounting".
- **Plans list (page 33).** Its "Period accounting · Periods" link and the `/period-accounting` toast wording ("open its "Periods"") stay until that phase.
- **`route-inventory.md`** row for `/plans/:planId` lists dialogs that live on the period page; correct it with the records of this page.
- **Grid tolerance adjustment.** The server sends `plan.toleranceAdjustment`; showing it is a product decision for later (ruling 17 says no for now).

## Close

- [ ] Lint, typecheck and build. Unit tests by folder: `plan-dashboard` (model, components, the page test), `ux-kit/band`, `ux-kit` (status badge), `auth`, `ux-kit/page-layout`, `app/routes`, `shell/period-accounting`.
- [ ] Screenshots at 1440 / 1000 / 390, day and night, on the :8071 preview, as admin, reza, sara, leila and farid on HDPE-TRAIN (omid: the route gate). Cover the grid, the help dialog, the open plan selector, a filtered grid, the plan error and the narrow band wrap. No sideways scroll outside the table.
- [ ] Records:
  - `word-changes.md`: the header ("Period accounting" with the eyebrow), "All workflow states", "All Unaccounted states", "Above tolerance", "Current revision", "Plan ↗", "Plans ↗", "Newer plan" / "Older plan" and their disabled reasons, "Plan periods not generated yet: …", the unit headings, the period date form, the Due and Calculated "—", "Next: Month close →".
  - A `changes-tracker.md` entry, the `page-order.md` tick for page 9, and a local commit on `feat/forge-redesign`.
