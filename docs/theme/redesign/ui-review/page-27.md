# Post-build UI review: page 27, Tasks (owner D15)

| Field | Value |
|---|---|
| Date | 2026-11-13 |
| Build | `625ac025` on `redesign/rca-tasks` (implementer agent, own worktree, built first, then page 28). Cherry-picked as `030c5c72`, with no conflict. Controller fix `5ac55ccc`. |
| Evidence | `evidence/pages/27-tasks/`:<br>- `after/`: HDPE-TRAIN with no task, at 1440 / 1000 / 390, day and night, as admin; reza, sara, leila, farid, neda and omid at 1440.<br>- `after-filled/`: one overdue task, at 1440 and 390, day and night.<br>`evidence/pages-demo/27-tasks/after-demo/`: the demo plant at 1440 and 390.<br>The filled state uses one task created through the app's own form as admin, assigned to admin and due 10 Nov: "UI review test task (page 28)", id `a6fdddd2…`. It is safe to delete. |
| Answer to D15 | Nothing is congested. A band (search, status, priority, My tasks, Overdue only), the Task counts card with six tiles that each list their tasks, and the Task list card with New task and one help button. At 390 the band is one summary button, the tiles sit two by two and the rows stack. |

## Findings

| # | Finding | Evidence | Severity | Decision | Outcome |
|---|---|---|---|---|---|
| 27.1 | "Linked to" read "—" for a task without a link, while "No due date" in the same table names its absence. | after-filled/1440-day.png | low | "Not linked" (muted). Test in `task-components.test.tsx`. | Fixed (`5ac55ccc`). |
| 27.2 | A tile with 0 still offers "List ↓", which leads to an empty list. | after/1440-day.png | low | Kept: Ask 27.2 (approved) puts "List ↓" on every tile, and the list then says no task matches. | Kept. |
| 27.3 | Every member whose role is not read-only can complete, delete or unlink any task, including those an RCA action created. omid can change the admin's task. | after-filled, page 28 role-omid | medium | A server rule, flagged out of scope in `rca-decisions.md`. The help says who can change tasks. | Open (owner / backend). |
| 27.4 | "Linked to" cannot name the investigation, because the task carries only the link type and id. | build-tasks out of scope | low | `linkTitle` is a backend field. | Open (backend). |
| 27.5 | My work › Tasks (page 36) changes too: status glyphs, the Overdue badge, short due days, stacked phone rows and a way back from the task page. | build report concern 2 | low | Intended: the shared task table, named in the report. | Accepted. |

## Checked and right

- **Header:** eyebrow "Asset reliability" and the title "Tasks" only; New task sits in the list card's head.
- **R-1:** priority is one neutral badge; Overdue is a warning badge with its glyph (D17); In progress is info and Completed success.
- **Asks:** each tile lists its tasks (27.2); a Cancelled tile makes the tiles add up to All tasks (27.3); new tasks from an RCA recommendation no longer copy "Estimated cost" (27.4, proven by test; no such task on screen).
- **Dates:** "10 Nov" in the short plant form.
- **Phones and theme:** no sideways scroll at 390 on either plant; night uses tokens only.
