# Build tasks — page 28 (Task form, `/tasks/new` and `/tasks/:taskId`)

**Assumes the Recommended answer of every Ask** in `what-goes-what-stays.md`: Ask 1 (a) the shared unsaved-changes guard; Ask 2 (a) the Overdue badge and the completion time on the task page. With those answers, rulings 1–20 and the SME check (`sme-check.md`) are the build. If an Ask is answered (b): Ask 1 drops the guard from F4 and test "leave with edits"; Ask 2 drops the badge and the completed words from F3 and test "overdue and completed".

Build with page 27 in one branch, page 27 first (it hands `?back=` and owns `task-help.ts`).

Rules:
- Test first.
- Files ≤ 400 lines (hard stop 500), components ≤ 150 lines, functions ≤ 40 lines, ≤ 4 parameters.
- Tokens only; no hex, no px font sizes.
- Nothing added or removed beyond the rulings and the answered Asks. No file is deleted.
- Every field, id, default, required marker, validation message, the payloads (`toCreateTask`, `toUpdateTask`: exact DTO fields), the idempotency key, the gate and the routes stay as they are (`model/task-form.ts` is not changed).
- Run Vitest from `D:/` (uppercase), by folder.
- Tick each task when its tests pass.

## Depends on

- Page 27 (same branch): `?back=` from the list rows; `model/task-help.ts` (this page adds `taskFormHelp()` there); `useTaskDueText` / short dates; `TaskStatusBadge` and the Overdue badge look.
- Shared pieces already built: `Section framed` + `help` (X20), `CardHelp`, `FormPart` (page 11), `FormField` (`ux-kit`), `DateInput` (X23/X25), `FriendlyErrorAlert` with `context`, `DisabledReason`, `ReadOnlyHint`, `ConfirmDialog`, `StatusBadge`, `ExitGlyph`, `useUnsavedChangesGuard` / `hasUnsavedChanges` (with the 11.1 fix: the held link is followed again), `useReturnTo` / `withReturnTo` (`ux-kit/page-layout/return-to.ts`), `PageGate`.

## Files to change

| # | File | Lines now → est. | Change |
|---|---|---:|---|
| F1 | `src/features/tasks/model/task-return.ts` (new) | — → ~30 | `TASK_RETURN_PREFIXES = ['/tasks', '/my-queue', '/rca']`; `useTaskReturn()` → `{ to: useReturnTo('/tasks', prefixes), label }` with "Back to tasks" / "Back to My work" / "Back to the investigation" by prefix (rulings 12, 13) |
| F2 | `src/features/tasks/components/task-form-fields.tsx` (new; from `task-form.tsx`) | — → ~95 | `ChoiceField` and `AssigneeField` moved unchanged in behaviour, the `SelectTrigger` wired by hand: `aria-invalid={error ? true : undefined}` and `aria-describedby={fieldDescribedBy(id, { error, hint })}` (ruling 11) |
| F3 | `src/features/tasks/components/task-form.tsx` | 126 → ~120 | `Section framed title="Details" help={taskFormHelp()} titleAside={overdueBadge} description={metaLine} actions={headActions}`; three `FormPart`s "Task" · "Assignment and status" · "Linked record" (ruling 5); the link part shows `LinkedTo` (page 27, with `ExitGlyph`) and "Remove link" (ruling 7); `refusal?: unknown` → `FriendlyErrorAlert context={TASK_MESSAGES}` above the foot (ruling 10); the foot: primary ("Creating…" / "Saving…" while busy), Cancel as `Link` to `back.to`, and the `end` slot (Delete) at the far end; read-only: `ReadOnlyHint` in the head and the flat `back.label` link instead of the buttons (ruling 13); `onDirtyChange(dirty)` reports unsaved edits (ruling 8) |
| F4 | `src/features/tasks/components/use-task-form-state.ts` (new) | — → ~50 | Values, errors, busy, refusal and `submit` moved out of `TaskForm`; `useUnsavedChangesGuard(hasUnsavedChanges(values, initial, [readOnly, busy]))` (Ask 1, ruling 14); the refusal kept in state instead of swallowed |
| F5 | `src/features/tasks/components/task-detail-actions.tsx` (new; from the page's `TaskActions`) | — → ~60 | `MarkCompleteButton({ task, dirty })` for the card head: hidden when completed or cancelled, `aria-disabled` + `DisabledReason` "Save or cancel your changes first." while `dirty` (ruling 8); `DeleteTaskButton({ task, back })` for the foot's far end, the same `ConfirmDialog` words, `navigate(back)` after delete (ruling 9) |
| F6 | `src/features/tasks/task-form-page.tsx` | 130 → ~110 | `PageHeader eyebrow="Asset reliability" title=… breadcrumbs={false}`, no description, meta or actions (ruling 1); `NewTask`: `canWriteTasks` false → refusal "Your role in this plant can view tasks but not create them." with the back link (ruling 15); `create` failure kept for F3's alert; after create `navigate(withReturnTo('/tasks/<id>', back))` (replace); `TaskDetail`: meta line "Assigned by … · created 7 Nov 09:12" (+ " · completed …" when `completedAt`), the Overdue badge when `task.overdue` (Ask 2, rulings 4, 6), `MarkCompleteButton` in the head, `DeleteTaskButton` at the foot; nothing changed → `navigate(back.to)`; the 404 `DataState back` = the return target |
| F7 | `src/features/tasks/model/task-help.ts` (page 27's file) | ~110 → ~150 | `taskFormHelp()` → title "About tasks", parts of `sample.html` (ruling 3) |
| F8 | `src/features/tasks/model/task-messages.ts` (new) | — → ~20 | `TASK_MESSAGES`: `INVALID_ASSIGNEE`, `CASE_CLOSED` words of ruling 10 (the `ErrorMessage` shape of `ux-kit/errors/messages-context.ts`) |
| F9 | `src/features/rca/actions/action-links.tsx` | 68 → ~70 | The "Task: <status>" link → `withReturnTo('/tasks/<id>', current address)` (ruling 12) |
| F10 | `src/features/rca/case/actions/create-task-button.tsx` | 116 → ~118 | "Open the task" in `ExistingTaskNote` → the same `withReturnTo` (ruling 12) |
| F11 | `src/features/month-close/my-tasks-tab.tsx` | (page 27 K13) | Rows already open with `?back=/my-queue?tab=tasks` (page 27) |

Every touched file stays under 150 lines.

## Tests to write first

T1 — `src/features/tasks/page28-task-form.test.tsx` (new; `TaskFormPage` under `/tasks/new` and `/tasks/:taskId` routes, set up like `administration-flows.test.tsx`; fixtures: the edit task "Replace drive coupling on EXT1-Main" (assignee Farid, assigned by Reza, High, In Progress, due `2026-11-12T20:29:00Z`, `overdue: true`, `linkType: 'RCA'`, `rcaActionId: 'a1'`, created `2026-11-07T05:42:00Z`); a completed copy with `completedAt`; members Farid, Leila, Omid; plant zone Asia/Tehran)
- `header`: new → eyebrow "Asset reliability", h1 "New task", no breadcrumb navigation; edit → h1 "Replace drive coupling on EXT1-Main", no "Open the linked investigation", no "Mark complete" or "Delete task" inside `header`.
- `one card, parts`: a framed section headed "Details" with the button "About this card: Details" (dialog "About tasks"), last in its head; fieldsets "Task", "Assignment and status"; "Linked record" only when linked; field labels Title, Description, Assignee, Due date, Priority, Status unchanged; defaults on new: the signed-in user, Medium, Open.
- `meta line`: edit → "Assigned by Reza · created 7 Nov 09:12"; completed copy → "… · completed 9 Nov 14:20"; new → none.
- `overdue and completed` (Ask 2): edit → a `StatusBadge` "Overdue" `data-tone="warning"` beside "Details"; completed copy → no "Overdue", no "Mark complete".
- `linked record`: edit → a link "Investigation action" to `/rca/c1/actions#action-a1` with `[data-exit-glyph]` and a button "Remove link"; `/tasks/new?linkType=RCA&linkId=c1` → link "Investigation" to `/rca/c1`; clicking "Remove link" then Save sends `linkType: null` (payload unchanged).
- `assignee invalid`: new with an empty assignee and Create → "Choose who does it." and the Assignee trigger has `aria-invalid="true"` and `aria-describedby` containing the message id; Title as today.
- `refusal inline`: a 422 `INVALID_ASSIGNEE` on save → an alert titled "The assignee is not an active member of this plant" above the buttons, typing kept, no destructive toast; a 409 `CASE_CLOSED` on create from `?linkType=RCA&linkId=c9` → "The investigation is closed".
- `mark complete while dirty`: edit, type in Title → "Mark complete" is disabled and described by "Save or cancel your changes first."; after retyping the original title it is enabled again.
- `cancel keeps the context`: at `/tasks/t1?back=%2Ftasks%3Fstatus%3DOpen` the Cancel link's href is `/tasks?status=Open`; at `?back=%2Fmy-queue%3Ftab%3Dtasks` → `/my-queue?tab=tasks`; at `?back=https%3A%2F%2Fevil.test` → `/tasks`; Delete (confirmed) navigates to the same target; "Save changes" with nothing changed navigates there too.
- `leave with edits` (Ask 1): type in Description, click Cancel → the unsaved-changes dialog; "Leave and discard" → the `back` address; with no edits, Cancel leaves at once.
- `create keeps back`: create at `/tasks/new?back=%2Ftasks%3Fmine%3D1` → navigates (replace) to `/tasks/<new id>?back=%2Ftasks%3Fmine%3D1`.
- `viewer`: `actAs('viewer')` at `/tasks/new` → h1 "New task" and "Your role in this plant can view tasks but not create them." with a link "Back to tasks", no form; at `/tasks/t1` → fields disabled, "Read-only" hint in the card head, link "Back to tasks", no Save, Cancel, Mark complete or Delete.
- `phone`: with `matchMedia('(min-width: 640px)')` false the parts are one column and the foot holds Save · Cancel with "Delete task" after them (DOM order: primary, Cancel, Delete).

T2 — `src/features/tasks/model/task-return.test.ts` (new)
- `useTaskReturn` with `back` under each prefix, outside them, absent → `/tasks`; labels by prefix.

T3 — `src/features/tasks/model/task-help.test.ts` (page 27's; extend)
- `taskFormHelp`: parts What a task is · Fields · Linked record · Completing a task · Delete or Cancelled; "never completes the action"; "Remove link"; no "server".

T4 — `src/features/tasks/model/task-form.test.ts` (existing): unchanged; run it (payloads unchanged).

## Existing tests to update

| Test | Change |
|---|---|
| `src/features/tasks/model/task-form.test.ts` | Unchanged; run it |
| `src/features/rca/rca-traceability.test.tsx` (line 130) | `getByRole('link', { name: 'Completed' })` href → starts with `/tasks/t1?back=` (`toHaveAttribute('href', expect.stringMatching(/^\/tasks\/t1\?back=/))`) |
| `src/features/rca/case/actions/*` tests reading "Open the task" (if any) | Same href change |
| `src/features/ux-kit/ux-kit.test.tsx` (line 134) | Unchanged (DataState `back` prop) |
| `e2e/personas/operator-analytics-tasks.spec.ts` (lines 92–97) | "New task" link, h1 "New task", `getByLabel('Description')`, button "Create task": unchanged names. Not run on the shared plant without the owner's go |

## Shared pieces reused (no copies)

`Section framed` + `help`, `CardHelp`, `FormPart`, `FormField` / `fieldDescribedBy`, `DateInput`, `FriendlyErrorAlert`, `DisabledReason`, `ReadOnlyHint`, `ConfirmDialog`, `StatusBadge`, `ExitGlyph`, `LinkedTo` / `linkTargetOf` (page 27), `useUnsavedChangesGuard` / `hasUnsavedChanges`, `useReturnTo` / `withReturnTo` / `useCurrentAddress`, `PageGate`, `DataState`, `usePlantDates`, `formatShortDateTime`, `useAssignableUsers`, `useCommandFeedback` (success toasts only).

Shared changes, said once (owner rule "change everywhere and say so"):
- The investigation's task links (`action-links.tsx`, `create-task-button.tsx`, page 19) and My work's task rows (page 36) hand `?back=`; their link names do not change.
- No shared component changes for this page (the Assignee wiring is local to the task form).

## Out of scope — needs the backend, another page or the owner (flagged, not built)

- **The linked record's name** ("Investigation action · Replace drive coupling" instead of "Investigation action"): needs a `linkTitle` from the server (additive DTO, OpenAPI snapshot).
- **Who may complete, delete or unlink any task**: every non-read-only member may, including on a task that carries an investigation's action; unlinking also clears `rcaActionId`. Narrowing either is a product rule with an audit effect.
- **A searchable person picker** for the assignee on large plants: none exists in the app; a new shared field is a separate decision.
- **Records outside this folder** at the records step: `word-changes.md`, `changes-tracker.md`, the `page-order.md` tick, `plans/DECISIONS.md` (Ask 1, Ask 2).
- **Live captures and plant e2e**: HDPE-TRAIN has no task; the edit view needs a task on the demo plant or test data after the owner's go (CLAUDE.md, D13). No full-plant e2e without the owner's go.

## Close

- [ ] Lint, typecheck, build. Unit tests by folder: `tasks`, `rca` (traceability, actions), `month-close`, `ux-kit` (form-part, form-field, use-unsaved-changes-guard).
- [ ] Screenshots on the :8071 preview: the new form as admin at 1440 / 1000 / 390, day and night, and as reza, sara, leila, farid, neda, omid at 1440; with a task (after the owner's go on data): the edit view overdue, completed, dirty (Mark complete disabled), the leave prompt, a refusal, the help; a viewer if a persona holds the role. No sideways scroll at 390.
- [ ] Records:

  | Where | Was | Now |
  |---|---|---|
  | Header | breadcrumb "Tasks › …", description, "Open the linked investigation", Mark complete, Delete task | eyebrow "Asset reliability" + title |
  | Section | large "Details" | report card "Details" with "About this card: Details" |
  | Parts | — | "Task", "Assignment and status", "Linked record" |
  | Facts | "Assigned by … · created 2026-11-07" in the header | "Assigned by … · created 7 Nov 09:12" in the card head (+ "· completed …") |
  | Overdue | not shown | warning badge "Overdue" |
  | Link | "Linked to: Investigation" + header link | "Investigation ↗" / "Investigation action ↗" in "Linked record" |
  | Refusal | toast | inline alert with this form's words |
  | Mark complete | always enabled | disabled with "Save or cancel your changes first." while edits are unsaved |
  | Busy | spinner | "Creating…" / "Saving…" |
  | Viewer on New task | enabled form | "Your role in this plant can view tasks but not create them." |
  | Read-only edit | no way back | "Read-only" hint and "Back to tasks" |
  - A `changes-tracker.md` entry; the `page-order.md` tick for page 28.
  - A local commit on `feat/forge-redesign`.
