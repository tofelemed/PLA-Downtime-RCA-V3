# Post-build UI review: page 28, Task form (owner D15)

| Field | Value |
|---|---|
| Date | 2026-11-13 |
| Build | `87132293` on `redesign/rca-tasks`, after page 27. Cherry-picked as `6c35f31c`, with no conflict. |
| Evidence | `evidence/pages/28-task-form/`:<br>- `after/`: `/tasks/new` at 1440 / 1000 / 390, day and night, as admin; reza, sara, leila, farid, neda and omid at 1440.<br>- `after-edit/`: the overdue test task's page, at 1440 / 1000 / 390, day and night, with every role.<br>`evidence/pages-demo/28-task-form/after-demo/`: the demo plant at 1440 and 390. |
| Answer to D15 | Nothing is congested. One Details card with two titled parts (Task; Assignment and status), 40 px controls in two aligned columns, one help button, and Create task or Save changes as the one primary button. On the task page the head carries the Overdue badge, "Assigned by … · created 13 Nov 19:40" and Mark complete; Delete task sits apart at the end. At 390 every field stacks. |

## Findings

| # | Finding | Evidence | Severity | Decision | Outcome |
|---|---|---|---|---|---|
| 28.1 | The due date is stored as 23:59 of the plant day (2026-11-10 20:29 UTC for Tehran), not as a bare date. | database check, 13 Nov | none | Intended: a task due that day turns overdue after its last minute in plant time. | Checked. |
| 28.2 | omid can edit and delete the admin's task. | after-edit/role-omid.png | medium | The same server rule as 27.3. | Open (owner / backend). |
| 28.3 | The filled states (unsaved edits, refusal, completed) are proven by tests only; the screen shots cover new, open and overdue. | build report concern 4 | low | One test task is enough for the check. More data needs the owner's go. | Kept. |

## Checked and right

- **Header:** eyebrow "Asset reliability"; the title is "New task" or the task's own title.
- **Ask 1:** leaving with unsaved changes asks first, through the shared guard.
- **Ask 2:** the Overdue badge and the completion time show on the task page.
- **Defects fixed (proven by the page 28 tests, not on screen):** a read-only viewer at `/tasks/new` gets the refusal, not an editable form; the Assignee error has the danger border; "Mark complete" while editing no longer drops typed changes.
- **Way back:** Cancel and the save return to where the task was opened from (`?back=`).
- **Date entry:** the shared plant-format field with its calendar button (X23).
- **Phones and theme:** no sideways scroll at 390; night uses tokens only (night check at 390 on the task page).
