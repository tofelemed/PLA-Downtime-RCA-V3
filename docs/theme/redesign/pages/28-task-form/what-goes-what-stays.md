# Page 28 — Task form (`/tasks/new`, `/tasks/:taskId`): what goes, what stays

Proposal, 2026-11-13. **Propose and STOP:** the RCA section is outside the standing approval D12, so every owner-level choice is an **Ask** with a Recommended answer (list at the end), and my own layout and wording calls are **Rulings**. Nothing is built. Sample: `sample.html`, with `?mode=edit` (an existing task; `new` by default), `&linked=action | case | none` (where a new task was opened from; an edit's link), `&w=390` (phone width), `&state=errors | refused | dirty | leave | completed | loading | notfound` (`leave` draws the unsaved-changes prompt of Ask 1), `&role=viewer` (read-only), `&help=open`, `&theme=night`. SME & functional check: `sme-check.md`. Build list: `build-tasks.md`. The list (`/tasks`) is page 27.

Figures: HDPE-TRAIN has no task, so the edit view is illustrative, built from the code, the test fixtures ("Replace seal", an overdue in-progress task linked to an investigation) and the investigation task payloads (`features/rca/model/task-payload.ts`). The new-task view is HDPE-TRAIN's as captured (`evidence/pages/28-task-form/before/1440-day.png`: assignee "HDPE-TRAIN administrator", Medium, Open, the due date "YYYY-MM-DD" with its calendar button). No figure was read from the app or the API for this proposal.

## What is there today (code)

Code:
- `src/features/tasks/task-form-page.tsx` (`TaskFormPage`, `NewTask`, `EditTask`, `TaskDetail`, `TaskActions`, `BACK = /tasks`);
- `components/task-form.tsx` (`TaskForm`, `ChoiceField`, `AssigneeField`), `model/task-form.ts` (values, `newTaskForm` with `?linkType=&linkId=`, `formOfTask`, `validateTaskForm`, `toCreateTask`, `toUpdateTask` sending only what changed);
- shared: `admin/shared/page-gate.tsx`, `use-command-feedback.ts` (toasts), `use-plant-dates.ts` (`dayOf`, `endOfDay`: due at 23:59 of the plant day), `admin/shared/form-field.tsx` (wraps `ux-kit/form-field`), `ux-kit/date-inputs` `DateInput` (plant format with the calendar button, X25), `ConfirmDialog`, `DataState`, `resolvedActorText`, `linkTargetOf` (page 27); `api/v2/queries/administration-users.ts` `useAssignableUsers` (up to 500 active members).

Server: `server/pro-act-backend/src/v2/administration/tasks/`: create (idempotent; 422 `INVALID_ASSIGNEE`; 409 `CASE_CLOSED` when linked to a closed investigation), PATCH (only the changed fields; leaving Completed clears the completion time; `linkType: null` removes the link and the RCA action), `POST /complete`, DELETE (for good). Every member whose role is not read-only may do all four on any task. A completed task that carries an RCA action records the completion on the action; the action's status never moves.

| Region | Controls and content |
|---|---|
| Header, new | Breadcrumb "Tasks › New task", h1 "New task" |
| Header, edit | Breadcrumb "Tasks › <title>", h1 = the task's title, description "Assigned by <name> · created 2026-11-07", meta link "Open the linked investigation" (RCA links), actions (writers): "Mark complete" (outline, check icon; open tasks only; no confirm) and "Delete task" (destructive, trash icon; confirm "Delete "<title>"?" / "The task is removed for good. Mark it cancelled instead to keep a record." / "Delete task") |
| Section "Details" | Large unframed h2 "Details"; a two-column grid (max 48rem): Title* (both columns), Description (3 rows, both columns), Assignee* (select; "Loading people…", "Choose who does it", a former assignee kept by name, hint "Showing the first 500 members." when cut), Due date (plant-format date with the calendar button), Priority (Low · Medium · High · Critical; new: Medium), Status (Open · In progress · Completed · Cancelled; new: Open); "Linked to: Investigation" with the link button "Remove link" (writers) when a link exists; then "Create task" / "Save changes" (primary, spinner while busy) and "Cancel" (outline) |
| Validation | "Enter a title.", "Choose who does it." under the fields (Title's input gets the danger border; Assignee's trigger does not) |
| Results | Refusal: a toast, the typing kept. New: toast "Task created", then the task's page (replace). Edit: toast "Task updated", stay; nothing changed: go to `/tasks` |
| Read-only (viewer) | Every field disabled; no buttons, no actions |
| Load (edit) | Skeleton, error with Retry, or 404 with "Back to Tasks" |
| Gate | `canViewOperations`: "You don't have permission to see tasks." |

Seen in the before captures (HDPE-TRAIN, new task): every persona sees the same form, prefilled with themselves as assignee. At 390 one column, no sideways scroll; "Create task" and "Cancel" fit on one line.

### By role (code read; the before captures confirm the personas)

- admin, reza, sara, leila, farid, neda, omid (every HDPE-TRAIN persona): may create, change, complete and delete any task (`canWriteTasks` = role not read-only).
- A viewer (no HDPE-TRAIN persona): the edit page read-only; **`/tasks/new` shows the form enabled** although the server refuses a viewer's write (`READ_ONLY_ROLE`) — defect 10.
- No money on the form; a task's description may hold money copied from a recommendation (page 27 Ask 4).
- Plants: nothing depends on the accounting mode; HDPE-TRAIN (declared) and the demo plant (Demo Org › HDPE, computed) read alike.

### Items hidden today

- The server's **overdue** verdict for the task (shown on the list, not here).
- The task's **completion time** (`completedAt`, sent, not shown).
- The link's target name (the investigation's title; not sent).
- What completing a task does to an investigation's action (nothing but a record) and what removing the link breaks (the action no longer hears of the completion).
- The rules of the fields: due day ends at 23:59 plant time; leaving Completed clears the completion time.

### Repetitive text

- The task's title as breadcrumb, h1 and the Title field's value.
- The link twice: "Open the linked investigation" in the header and "Linked to: Investigation" in the form.

### Defects found while reading

1. The header holds a breadcrumb, a description, a link and two actions (owner header rule: eyebrow and title only).
2. "Details" is the large unframed section look, not the report card of pages 10–12 (X20); the form has no titled parts (owner form rule).
3. The link is stated twice (each fact once).
4. Assignee's error shows, but its trigger is neither marked invalid nor described by the message (the shared `FormField` wires only a direct child with the field's id; the select's root has none) — X24, design system §8.
5. A refusal shows only as a toast (pages 11 and 12 show the reason inline above the buttons, the server's reason as the title).
6. "Mark complete" while there are unsaved edits reloads the form from the server (`key={task.updatedAt}`) and drops the typing without a word.
7. Cancel, the return after Delete, and "Save changes" with nothing changed always go to bare `/tasks`: the list's filters are lost, and a task opened from My work, an investigation's action or a reminder returns to the wrong place.
8. "created 2026-11-07" in the entry format, not the short plant form.
9. No unsaved-changes guard, unlike every other form of the app (pages 11–12 and every RCA form) — Ask 1.
10. A viewer at `/tasks/new` gets an enabled form the server will refuse (owner decision 2026-10-12: the UI hides what the server can only refuse).
11. When the breadcrumb goes, a read-only viewer (no buttons) loses the way back.
12. No help on the form (D10: one help button per card).

## What goes

| # | Thing | Where its content goes |
|---|---|---|
| 1 | Breadcrumb "Tasks › …" | Cancel (writers) and "Back to tasks" (read-only) return to where the task was opened from (rulings 12, 13) |
| 3 | "Open the linked investigation" in the header | The form's "Linked record" part, once: "Investigation ↗" (ruling 7) |
| 1 | The header description "Assigned by … · created …" | The card's head line (ruling 4) |

## What moves or changes look

| # | Thing | From → to |
|---|---|---|
| 1 | Header | breadcrumb, h1, description, link, actions → eyebrow "Asset reliability" + title ("New task" / the task's title) (ruling 1) |
| 2 | Form frame | Large unframed "Details" → the report card "Details" with its help button (rulings 2, 3) |
| 3 | Fields | One grid → titled parts "Task" · "Assignment and status" · "Linked record" (ruling 5) |
| 4 | Assigned by / created | Header description, "2026-11-07" → the card's head line, "Assigned by Farid · created 7 Nov 09:12" (ruling 4) |
| 5 | Overdue, completion time | Not shown → the warning badge "Overdue" beside the card title; "completed 9 Nov 14:20" on the head line (**Ask 2**, ruling 6) |
| 6 | "Mark complete" | Header → the card's head (writers, open tasks), disabled with "Save or cancel your changes first." while the form has unsaved edits (ruling 8) |
| 7 | "Delete task" | Header → the card's foot, at the far end from Save and Cancel (ruling 9) |
| 8 | Refusal | Toast → inline alert above the buttons, the server's reason as its title (ruling 10) |
| 9 | Assignee invalid | Message only → danger border and described by the message (ruling 11) |
| 10 | Cancel and the returns | Bare `/tasks` → the `back` address the opener handed (the list as left, My work, the investigation), else `/tasks` (ruling 12) |
| 11 | Leaving with edits | Silent → the shared unsaved-changes prompt (**Ask 1**, ruling 14) |
| 12 | Viewer at `/tasks/new` | Enabled form → the refusal "Your role in this plant can view tasks but not create them." (ruling 15) |
| 13 | Read-only edit page | Disabled fields, no way back → the shared "Read-only" hint in the card head and "Back to tasks" where the buttons are (ruling 13) |

## What stays

- The routes `/tasks/new` (with `?linkType=&linkId=`) and `/tasks/:taskId`; the gate and its words; the 404 and error states with Retry.
- Every field, id, default (assignee = you, Medium, Open), required marker, validation message, the former-assignee option, "Loading people…", "Choose who does it", "Showing the first 500 members.", the plant-format due date with its calendar button (X25), the end-of-plant-day due instant.
- The payloads: create sends the typed fields and the link from the address; edit sends only what changed (`toUpdateTask`); "Remove link" sends `linkType: null`; the idempotency key; exact DTO fields.
- "Create task" (then the task's own page, replace, toast "Task created"), "Save changes" (stay, toast "Task updated"), "Cancel"; the spinner while busy.
- "Mark complete" for open tasks, without a dialog (the list's icon asks first because it is small and in a row); "Delete task" with its confirm dialog and words.
- The link part's "Remove link" for writers.
- The page width (default) and sizes (40 px controls, D2-2).
- Names read by tests: h1 "New task", "Title", "Description", "Assignee", "Due date", "Priority", "Status", buttons "Create task", "Save changes", "Cancel", "Mark complete", "Delete task".

## Asks for the owner (Recommended answers marked)

1. **Ask (owner): Should the task form ask before leaving with unsaved changes, like every other form?** — Options: (a) yes, the shared unsaved-changes guard (it holds an in-app link, asks "Leave and discard", then follows the held link with its state; also on reload); (b) no, as today. — **Recommended: (a).** — Why: every other form of the app has it (pages 11 and 12, every RCA form: action, recommendation, evidence, cause), and the brief's form rule "Cancel keeps the navigation context" assumes it; a task's description is typed text people lose today without a word. It adds a prompt to a flow, so it is the owner's. — Cost if wrong: one prompt when someone leaves on purpose.
2. **Ask (owner): Should the task page show the two facts the server sends but hides: "Overdue" and the completion time?** — Options: (a) yes, the warning badge "Overdue" beside the card title (D17) and "completed 9 Nov 14:20" on the head line; (b) no, as today (the list shows Overdue; the completion time nowhere). — **Recommended: (a).** — Why: rca-sme S2 and invariant 7 (an action-like item shows its due state with its date), D17 (Overdue is a warning everywhere it applies), and the completion time is the record of when the work was done, which an investigation's action also records. Nothing new is requested. — Cost if wrong: one badge and a few words on the head line.

## Rulings

1. **Ruling: the header is the eyebrow "Asset reliability" and the title — "New task", or the task's title on its page; no breadcrumb, no description, no link, no actions.** — Owner header rule; pages 11 and 12 (`breadcrumbs={false}`). The h1 keeps naming the task: an object page names its object and the tab title reads it ("Asset reliability · Replace drive coupling on EXT1-Main"); the Title field is the editor of that name. — Cost if wrong: one heading.
2. **Ruling: no band.** — The page has no selector and no scope; its context facts are the task's own and sit in the card head (ruling 4). Pages 11 and 12 had a band because they were opened inside a period; a task is its own object. — Cost if wrong: an empty frame later.
3. **Ruling: the form is one report card "Details" (X20, `Section framed`): head inside the frame with the title, the badge beside it (ruling 6), the actions (ruling 8) and one help button last, "About this card: Details", whose dialog is titled "About tasks":**
   - What a task is (a work item of the plant with one assignee; who may change it);
   - Fields (each one line, with the due-day rule and "leaving Completed clears the completion time");
   - Linked record (an investigation or its action opens there; "Remove link" also stops the action from hearing of the completion);
   - Completing a task (a task that carries an investigation's action never completes the action: the action still needs its completion evidence and a verifier other than its owner);
   - Delete or Cancelled (delete removes it for good; Cancelled keeps the record).
   — X20, D10; rca-sme CA1 rule ("done tasks are not proof"); hidden items above. — Cost if wrong: a long dialog.
4. **Ruling: the edit card's head line (muted, under the title) reads "Assigned by Farid · created 7 Nov 09:12", the date in the short plant form (year only outside the current plant year); none on the new form.** — Owner date rule; defect 8; the facts leave the header (ruling 1). — Cost if wrong: none.
5. **Ruling: three titled parts through the shared `FormPart`, aligned columns, 40 px controls: "Task" (Title and Description across both columns), "Assignment and status" (Assignee · Due date; Priority · Status), "Linked record" (only when a link exists). Field order, ids and labels stay.** — Owner form rule (titled parts, aligned columns; page 11 ruling 6); required fields first. — Cost if wrong: part names only.
6. **Ruling (with Ask 2 (a)): an overdue task shows the shared warning badge "Overdue" with its glyph beside the card title; a completed task's head line ends "· completed 9 Nov 14:20"; the task's status is not repeated in the head (it is the Status field).** — See Ask 2; each fact once. — Cost if wrong: see Ask 2.
7. **Ruling: the "Linked record" part holds the link once: "Investigation" or "Investigation action" as a link with the exit glyph to the same targets as today (`linkTargetOf`), the other types as text, and "Remove link" (writers) beside it; the header's "Open the linked investigation" goes.** — Each fact once (defect 3); owner rule (links that leave the page carry ↗). — Cost if wrong: the link sits lower on the page.
8. **Ruling: "Mark complete" moves to the card's head (outline, check icon; writers; open and in-progress tasks). While the form has unsaved edits it is disabled with "Save or cancel your changes first." (`DisabledReason`, also on hover).** — X20 (actions in the card head); owner rule (disabled buttons say why); defect 6 (it would drop the typing). — Cost if wrong: one disabled state.
9. **Ruling: "Delete task" moves to the card's foot, at the far end of the button row, in the destructive look; its confirm dialog and words stay; after deleting, the page returns to the `back` address.** — The destructive action away from the primary one (design system §8, one primary per panel); it leaves the header (ruling 1). — Cost if wrong: one button moves.
10. **Ruling: a refusal shows inline above the buttons with the shared `FriendlyErrorAlert`, the server's reason as its title, and this form's words for its codes: `INVALID_ASSIGNEE` "The assignee is not an active member of this plant" / "Choose another person."; `CASE_CLOSED` "The investigation is closed" / "Reopen it to add tasks, or remove the link."; the typing stays; the success toasts stay.** — Pages 11 and 12 (ruling 11 there); defect 5. — Cost if wrong: wording only.
11. **Ruling: the Assignee trigger is wired to its field: `aria-invalid` (the danger border, X24) and `aria-describedby` with the message, the same for Priority and Status triggers (always valid).** — Design system §8; X24; defect 4. Fixed in the task form's field, not in the shared `FormField`. — Cost if wrong: none.
12. **Ruling: Cancel, the return after Delete, and "Save changes" with nothing changed go to the `back` address when it is an in-app path under `/tasks`, `/my-queue` or `/rca` (`useReturnTo`), else `/tasks`. Cancel is a link, so the unsaved-changes prompt follows it. Callers hand `back`: the Tasks list (page 27 ruling 18), My work's task rows, the investigation's "Task: <status>" link and "Open the task" note. "Create task" keeps `back` on the task's own page.** — Shared form rule (Cancel keeps the navigation context); defect 7; the app's `withReturnTo` pattern. — Cost if wrong: one query parameter per link.
13. **Ruling: read-only roles see the shared "Read-only" hint in the card's head and, where the buttons would be, the flat link "Back to tasks" (or "Back to My work" / "Back to the investigation" by the `back` address); fields stay disabled.** — Rca-sme R2 (a read-only hint for readers); defect 11 (the breadcrumb was their way back). — Cost if wrong: one link.
14. **Ruling (with Ask 1 (a)): the form uses the shared guard `useUnsavedChangesGuard(hasUnsavedChanges(values, initial, [readOnly, busy]))`; saving and creating pass through.** — See Ask 1. — Cost if wrong: see Ask 1.
15. **Ruling: `/tasks/new` checks `canWriteTasks`: a read-only role gets the header "New task" and the refusal "Your role in this plant can view tasks but not create them." with "Back to tasks".** — Owner decision 2026-10-12 (the UI hides what the server can only refuse); defect 10; the RCA new-investigation form does the same for non-writers. — Cost if wrong: none (the server refuses anyway).
16. **Ruling: the Assignee stays the shared select of active members (no searchable person picker is built).** — Nothing added; the app has no searchable person field (the RCA owner field is the same select). — Cost if wrong: a long list on a large plant.
17. **Ruling: the buttons keep their words and order ("Create task" / "Save changes" primary, "Cancel" outline); while saving the primary reads "Creating…" / "Saving…" instead of the spinner alone.** — Neighbour pattern (page 11 "Proposing…"). — Cost if wrong: two words.
18. **Ruling: below 640 px the parts are one column; the head wraps (title, badge, then Mark complete and the help on one line); the foot is Save · Cancel on one line and "Delete task" under them. No sideways scroll at 390.** — X16 spirit for forms; pages 11 and 12 at 390. — Cost if wrong: none.
19. **Ruling: no tabs, no views row, no foot strip.** — One object, one form. — Cost if wrong: none.
20. **Ruling: every field, id, default, required marker, validation message, the payloads (exact DTO fields), the idempotency key, the gate and the routes stay as they are.** — Owner rule (forms keep every field and validation); the API refuses any undeclared field. — Cost if wrong: none.
