# Build tasks — page 27 (Tasks, `/tasks`)

**Assumes the Recommended answer of every Ask** in `what-goes-what-stays.md`: Ask 1 (a) neutral priority badges through the shared map; Ask 2 (a) each tile lists its tasks; Ask 3 (a) the Cancelled tile; Ask 4 (a) new tasks from a recommendation no longer copy its estimated cost. With those answers, rulings 1–23 and the SME check (`sme-check.md`) are the build. If an Ask is answered otherwise: Ask 1 (b) drops task K9 and keeps `PRIORITY_TONES`; Ask 2 (b) drops the drills in K4 and tests "tile drills"; Ask 3 (b) drops the sixth tile (five tiles, help sentence instead); Ask 4 (b) drops task K12.

Build page 27 and page 28 together (one branch, page 27 first): page 28's return (`?back=`) reads what this page hands.

Rules:
- Test first.
- Files ≤ 400 lines (hard stop 500), components ≤ 150 lines, functions ≤ 40 lines, ≤ 4 parameters.
- Tokens only; no hex, no px font sizes.
- Nothing added or removed beyond the rulings and the answered Asks. No file is deleted.
- No business number in the browser: the counts are the server's (`summary.total`, `open`, `inProgress`, `completed`, `cancelled`, `overdue`), formatted only; overdue is the server's `overdue` flag.
- The requests, their query keys, the URL keys (`q`, `status`, `priority`, `mine`, `overdue`) and the complete call stay as they are.
- Run Vitest from `D:/` (uppercase), by folder.
- Tick each task when its tests pass.

## Depends on

- Shared pieces already built: `PageBand` with `summary` (phone fold), `Section framed` + `help` (X20), `CardHelp`, `KpiTile` / `KpiTileRow` (pages 1–13; `inPage` drill, `highlight`, `stacked`), `StackedCell` (X16), `StatusBadge` + `toneIcon`, `ExitGlyph`, `withReturnTo` (`ux-kit/page-layout/return-to.ts`).
- Page 28 reads `?back=` (its ruling 12); build it in the same branch.
- Pages 18 and 19 (drafted in parallel) meet `PRIORITY_TONES` too: one answer to Ask 1 for all three.

## Files to change

| # | File | Lines now → est. | Change |
|---|---|---:|---|
| K1 | `src/features/tasks/model/task-list-filters.ts` (new) | — → ~60 | `TASK_LIST_DEFAULTS` and `toFilters` (moved from the page, unchanged); `bandSummary(values, labels)` → "All statuses · All priorities" (+ " · My tasks", " · Overdue only", ` · "<q>"`); `tileFilter(key)` → the URL patch of ruling 9; `activeTile(values)` → `'all' \| status \| 'overdue'`; `isFiltered(values)` (ruling 17) |
| K2 | `src/features/tasks/components/tasks-filter-bar.tsx` | 51 → ~65 | Renders the controls inside `PageBand label="Tasks scope" summary={bandSummary(…)}`: `DebouncedSearchInput` (placeholder and name "Search tasks", `w-64`), two `FilterSelect` without visible labels (`label="Status"`, `label="Priority"`, `className="w-44"`), the two switches with their words (rulings 2, 3). Exported name unchanged |
| K3 | `src/features/tasks/model/task-help.ts` (new) | — → ~110 | `taskCountsHelp({ asOf })` and `taskListHelp()` → `CardHelpContent` with the parts of `sample.html`; titles "About task counts", "About the task list"; `SUMMARY_INFO` word for word; the completion sentence of ruling 6. Page 28's `taskFormHelp()` lives here too (one file of task help) |
| K4 | `src/features/tasks/components/task-summary.tsx` | 40 → ~70 | `KpiTileRow className="xl:grid-cols-6"` of six `KpiTile stacked` (All tasks · Open · In progress · Completed · Cancelled · Overdue), `testId` per tile, `drill={{ to: { search, hash: 'task-list' }, label: 'List', inPage: true, name: 'List the open tasks' }}` from `tileFilter`, `spec.highlight` from `activeTile`; skeleton values while loading; the error with Retry unchanged (rulings 4, 9, 10) |
| K5 | `src/features/pla-analytics/dashboard/kpi-tile.tsx` | 97 → ~100 | `KpiDrill.name?: string` → the drill link's `aria-label` when given (opt-in; no other caller passes it) (ruling 9) |
| K6 | `src/features/tasks/components/task-badges.tsx` | 27 → ~35 | `TaskStatusBadge` passes `icon={toneIcon(tone)}`; `DueDate` reads the plant day in the short form (K7's formatter) and adds `StatusBadge tone="warning" icon={StatusIcon.warning}` "Overdue" when `task.overdue` (data-testid `task-overdue`); `PriorityBadge` unchanged in code (its tone follows K9) (rulings 12–14) |
| K7 | `src/features/tasks/model/task-dates.ts` (new) | — → ~25 | `useTaskDueText()` → `(iso) => formatShortDate(dayOf(iso), opts, yearDiffers)` with the plant zone, calendar and digits (year when the day is not in the current plant year) (ruling 14) |
| K8 | `src/features/tasks/components/task-columns.tsx` | 78 → ~85 | `taskColumns({ dueText, canWrite, wide, withAssignee })`: wide columns as today with the description's `title` (ruling 11) and `LinkedTo` with `ExitGlyph` (ruling 15); narrow = one column of `TaskStackedCell` (K10). `linkTargetOf` and `LinkedTo` unchanged otherwise. Signature change: both callers updated (K11, My work) |
| K9 | `src/features/ux-kit/labels/status-tones.ts` | 167 → 167 | `PRIORITY_TONES`: Critical, High, Medium, Low → `neutral`; the comment cites Ask 1 and design system §13 rule 6 (shared: RCA list and case header) |
| K10 | `src/features/tasks/components/task-stacked-cell.tsx` (new) | — → ~60 | `TaskStackedCell({ task, dueText, canWrite, withAssignee })`: the lines of ruling 16, the action "Mark complete" (small outline button opening the same `ConfirmDialog` as `CompleteButton`; `CompleteButton` gets an opt-in `variant="button"`) |
| K11 | `src/features/tasks/tasks-page.tsx` | 99 → ~95 | `PageHeader eyebrow="Asset reliability" title="Tasks"` (no actions); `TasksFilterBar` above the cards; `Section framed title="Task counts" help={taskCountsHelp(…)}` around `TaskSummary`; `Section framed id="task-list" title="Task list" actions={canWriteTasks && <New task/>} help={taskListHelp()}` around the table; `empty.text` from `isFiltered` (ruling 17); `onRowClick` → `navigate(withReturnTo(`/tasks/${id}`, current address))` (ruling 18); `useMediaQuery('(min-width: 640px)')` for the columns |
| K12 | `src/features/rca/model/task-payload.ts` | 53 → 52 | `recommendationTask`: the `Estimated cost: …` element leaves the description array (Ask 4, ruling 23) |
| K13 | `src/features/month-close/my-tasks-tab.tsx` | 52 → ~55 | Calls the new `taskColumns({ …, withAssignee: false, canWrite: false, wide })`; rows open `withReturnTo('/tasks/<id>', '/my-queue?tab=tasks')` (page 28 ruling 12). Shared change: My work gets the new cells and phone rows |

Every touched file stays under 150 lines; `status-tones.ts` stays at 167.

## Tests to write first

T1 — `src/features/tasks/page27-tasks.test.tsx` (new; `TasksPage` at `/tasks`, set up like `administration-flows.test.tsx`; fixtures: five tasks as in `sample.html` — an overdue in-progress task linked to an action (`rcaActionId`), an overdue open Critical task linked to an investigation, an open Medium task, a Low task with no due date linked as "RCARecommendation", a completed task linked as "ProductionEvent"; summary `{ total: 12, open: 5, inProgress: 3, completed: 3, cancelled: 1, overdue: 2, asOf }`; plant zone Asia/Tehran)
- `header`: eyebrow "Asset reliability" above h1 "Tasks"; no link "New task" inside the `header` element.
- `band first`: a group "Tasks scope" precedes the heading "Task counts"; it holds the search "Search tasks", comboboxes named "Status" ("All statuses") and "Priority" ("All priorities"), switches "My tasks" and "Overdue only"; no `label` elements reading "Search", "Status" or "Priority".
- `phone band`: with `matchMedia('(min-width: 640px)')` false the band is one button reading "All statuses · All priorities"; with `?mine=1&overdue=1` it reads "All statuses · All priorities · My tasks · Overdue only".
- `counts card`: heading "Task counts"; six tiles in order All tasks 12 · Open 5 · In progress 3 · Completed 3 · Cancelled 1 · Overdue 2; one button "About this card: Task counts"; the dialog titled "About task counts" contains "Counts use search, priority and My tasks. Status and Overdue only filter the task list." and "All tasks = Open + In progress + Completed + Cancelled"; no `About the task counts` toggletip.
- `tile drills`: the Open tile's link named "List the open tasks" has `search` with `status=Open`, no `overdue`, and keeps `q=seal&priority=High` from the URL; the Overdue tile's link has `overdue=1` and no `status`; the All tasks tile's link has neither; at `?status=Open` the Open tile is highlighted and no other.
- `list card`: heading "Task list"; the link "New task" (href `/tasks/new`) and "About this card: Task list" are in its head, the help last; as `actAs('viewer')` no "New task" and no column "Complete".
- `wide row`: headers Task · Assignee · Priority · Status · Due · Linked to; the first row's Due reads "12 Nov" followed by a `StatusBadge` "Overdue" with `data-tone="warning"` and an svg; the status "In progress" badge has `data-tone="info"` and an svg; "Critical" and "High" badges have `data-tone="neutral"`; the Linked to cell is a link "Investigation action" to `/rca/c1/actions#action-a1` holding `[data-exit-glyph]`; "RCA recommendation" and "Production event" are text; "No due date" on the undated task; the truncated description has its full text as `title`.
- `phone rows`: narrow → one column; the first row's `StackedCell` holds the title, the description, "Farid · 12 Nov" and the Overdue badge, the two badges, the link, and a button "Mark complete" that opens the confirm dialog; the completed task has no "Mark complete".
- `empty texts`: no tasks and no filter → "No tasks in this plant yet."; no tasks with `?q=seal` → "No task matches the filters."; a failed list → the error with "Retry" and neither text.
- `row opens with back`: clicking the first row at `/tasks?status=Open&mine=1` navigates to `/tasks/t1?back=%2Ftasks%3Fstatus%3DOpen%26mine%3D1`.
- `roles`: `actAs('operator')`, `actAs('production_accountant')`, `actAs('quality_approver')` → "New task" and the Complete column present (every non-read-only role writes tasks).

T2 — `src/features/tasks/model/task-list-filters.test.ts` (new)
- `toFilters` unchanged behaviour (moved); `bandSummary` texts; `tileFilter('open')` → `{ status: 'Open', overdue: '' }`, `tileFilter('overdue')` → `{ status: 'all', overdue: '1' }`, `tileFilter('all')` → `{ status: 'all', overdue: '' }`; `activeTile` for each; `isFiltered` true for any non-default key.

T3 — `src/features/tasks/model/task-help.test.ts` (new)
- Parts in order for both cards; `SUMMARY_INFO` verbatim; "never completes the action"; no "server", "payload".

T4 — `src/features/tasks/components/task-components.test.tsx` (extend)
- `TaskStatusBadge` "In progress" has an svg; `DueDate` overdue renders a `StatusBadge` warning "Overdue" (replaces the amber-span test, D17 kept: warning, not danger); `taskColumns({ wide: false })` has one column.

T5 — `src/features/ux-kit/labels/status-tones.test.ts` (new or the nearest tone test)
- `PRIORITY_TONES` maps every priority to `neutral` (Ask 1).

T6 — `src/features/pla-analytics/dashboard/kpi-tile.test.tsx` (new or extend)
- A drill with `name` has that accessible name and its visible label; without `name` unchanged.

T7 — `src/features/rca/model/task-payload.test.ts` (new or extend)
- `recommendationTask` with `estimatedCost: '1200'` → the description holds the recommendation's text and "Recommendation of investigation "…"" and no "Estimated cost" (Ask 4).

## Existing tests to update

| Test | Change |
|---|---|
| `src/features/admin/administration-flows.test.tsx` (lines 112–129) | "Overdue" now a badge (`getByText('Overdue')` inside `[data-tone="warning"]`, was `selector: 'span'`); "In progress" badge (was `selector: 'div'`: read by role/text in the status cell); `getByText('Investigation').getAttribute('href')` → the closest link of "Investigation" has `/rca/c1`; `About the task counts` → `About this card: Task counts`; the label test `['Search', 'Status', 'Priority'] … selector: 'label'` → the accessible names "Search tasks", "Status", "Priority"; `link /New task/` stays |
| `src/features/tasks/components/task-components.test.tsx` | `TasksFilterBar` label test → accessible names (the band); `taskColumns(() => '', true)` → the new options object; the D17 due-date test → the badge (T4); `linkTargetOf` and the confirm-dialog tests unchanged |
| `src/features/month-close/my-queue-page.test.tsx` (lines 89–140) | Rows still read "My open tasks" and "All my tasks"; a row click now lands on `/tasks/<id>?back=…` if asserted; otherwise unchanged; run it |
| `src/features/rca/rca-traceability.test.tsx` | Unchanged by page 27 (page 28 changes the action's task link; see there); run it |
| `src/features/rca/pages/*` and `case/case-header` tests that read priority tones | Any assertion of `data-tone="danger"` / `"warning"` on a priority badge → `neutral` (Ask 1); search `PRIORITY_TONES` / `priority` in `src/features/rca/**/*.test.tsx` at build |
| `e2e/tasks.spec.ts` (line 12), `e2e/personas/operator-analytics-tasks.spec.ts` (lines 90–107) | `getByRole('link', { name: 'New task' })` still matches (in the card head); `getByLabel('Search tasks')` still matches; the row's "Mark … complete" button unchanged at desktop width. Not run on the shared plant without the owner's go |

## Shared pieces reused (no copies)

`PageBand`, `Section framed` + `help`, `CardHelp`, `KpiTile` / `KpiTileRow`, `DataTable`, `StackedCell`, `StatusBadge`, `toneIcon`, `StatusIcon`, `ExitGlyph`, `ConfirmDialog`, `IconButton`, `DebouncedSearchInput`, `FilterSelect`, `useUrlFilters`, `withReturnTo` / `useCurrentAddress`, `useMediaQuery`, `formatShortDate`, `usePlantDates`.

Shared changes, said once (owner rule "change everywhere and say so"):
- `PRIORITY_TONES` (Ask 1): the RCA list and the investigation header (pages 18, 19) show neutral priority badges too.
- `taskColumns`, `TaskStatusBadge`, `DueDate`: My work › Tasks (page 36) gets the glyph, the Overdue badge, the short date and the phone rows.
- `KpiTile`: optional drill name (opt-in).
- `recommendationTask` (Ask 4): the investigation's "Create task from recommendation" (page 19) writes no cost line.

## Out of scope — needs the backend, another page or the owner (flagged, not built)

- **The investigation's name in "Linked to"**: the task view carries only the link type and id; a `linkTitle` (case title, action title) is a backend field (additive DTO, OpenAPI snapshot).
- **Who may complete or delete any task**: every non-read-only member may complete or delete every task, including a task that carries an investigation's action (server `TasksV2CommandsService`). Narrowing it (assignee, assigner, managers) is a product rule with an audit effect, not proposed here.
- **Stored task descriptions holding an estimated cost** (Ask 4 (c)): a data repair, only with the owner's go.
- **Words on page 19**: the investigation says "Open Task Management" and "… is in Task Management" while the page is named "Tasks"; page 19's call.
- **The rca-sme skill's T1 row** ("Overdue = danger on actions") predates D17; corrected at the records step, outside this folder.
- **Records outside this folder** at the records step: `word-changes.md`, `changes-tracker.md`, the `page-order.md` tick, `plans/DECISIONS.md` (Ask 1 supersedes the 2026-10-18 priority tones; Ask 4).
- **Live captures and plant e2e**: on the :8071 preview; HDPE-TRAIN has no task, so the filled states need test data — seeding only with the owner's go (CLAUDE.md; D13 covers seeding for UI checks, the demo plant first).

## Close

- [ ] Lint, typecheck, build. Unit tests by folder: `tasks`, `admin` (administration-flows), `month-close` (my-queue), `rca` (task-payload, traceability, case-table, case-header), `ux-kit/labels`, `pla-analytics/dashboard`.
- [ ] Screenshots on the :8071 preview: HDPE-TRAIN (no task) as admin at 1440 / 1000 / 390, day and night, and reza, sara, leila, farid, neda, omid at 1440; with tasks (the demo plant or test data after the owner's go): a tile chosen, the overdue row, the phone rows, both help dialogs; My work › Tasks and the RCA list after Ask 1. No sideways scroll at 390.
- [ ] Records:

  | Where | Was | Now |
  |---|---|---|
  | Header | "Tasks" + "New task" | eyebrow "Asset reliability", title "Tasks"; "New task" in the Task list card |
  | Filters | labels "Search", "Status", "Priority" above | unlabelled in the band ("Search tasks", "All statuses", "All priorities") |
  | Cards | "Summary", "Tasks" | "Task counts", "Task list" |
  | Help | ⓘ "About the task counts" | "?" "About this card: Task counts", "About this card: Task list" |
  | Tiles | five, no drill | six (Cancelled), each "List ↓" |
  | Priority | Critical red, High amber | neutral badges |
  | Status | badge without glyph | badge with its glyph |
  | Due | "2026-11-12" + amber "Overdue" | "12 Nov" + badge "Overdue" |
  | Empty | "No task matches the filters." always | "No tasks in this plant yet." without filters |
  | Task from a recommendation | "… Estimated cost: 1200" | no cost line |
  - A `changes-tracker.md` entry; the `page-order.md` tick for page 27.
  - A local commit on `feat/forge-redesign`.
