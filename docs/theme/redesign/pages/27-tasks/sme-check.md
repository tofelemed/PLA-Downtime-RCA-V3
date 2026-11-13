### SME & functional check — Tasks (`/tasks`)
Question the page answers: Which tasks of the plant need doing, by whom and by when — and how many are open, in progress, done, cancelled or overdue?
Readers and decisions: farid (reliability_engineer) → follow the tasks that carry his investigations' actions and recommendations, chase the overdue ones (and remember that a completed task does not complete the action); reza (manager_approver) → which tasks are overdue or urgent across the plant, who is loaded; leila (production_engineer) and omid (operator) → "My tasks": what is assigned to me and due, mark it complete; sara (production_accountant), neda (quality_approver) → their own tasks; admin → all of it. No maintenance-planner role exists and none is assumed.
Basis: `GET /v2/tasks` (keyset pages of 20, earliest due date first, no due date last; filters status, priority, My tasks, overdue, search on title and description), `GET /v2/tasks/summary` (the same scope without status and overdue; total, open, in progress, completed, cancelled, overdue, as of); overdue = due instant passed (the form stores the end of the plant day) and not completed or cancelled, the server's verdict; no money; plant zone named once in the shell. Checked against the code (files in `what-goes-what-stays.md`) and the before captures (`evidence/pages/27-tasks/before/`: admin 1440 / 1000 / 390, day and night; reza, sara, leila, farid, neda, omid — all identical, HDPE-TRAIN has no task).

Tasks carry RCA work (an investigation, one of its actions, or a recommendation's follow-up), so the rca-sme checks apply. Downtime-sme and pla-sme do not: a task may name a production event or a plan by type only, with no figure.

| # | Check | What the screen does | Verdict | Change |
|---|---|---|---|---|
| U1 | Each reader named with the decision | See "Readers and decisions". | pass | — |
| U2 | First screenful answers the reader's question | Counts first, then the list (filters inside the list card). | fix | Band (scope) first, counts, then the list (ruling 2). |
| U3 | Work actions where the decision is made, by server role set | "New task" in the header, "Mark complete" on each open row; every non-read-only member (server `WriteAccessGuard`). | fix | "New task" in the list card's head (ruling 5); Mark complete kept (ruling 19). |
| O1 | Why → what we know → what we do → did it work → history | A work list, not an investigation; the "what we will do" step of RCA lands here for tasks linked to actions. | pass | Not an investigation page. |
| O2 | The header states the object once; the body does not repeat it | h1 "Tasks", h2 "Tasks", caption "Tasks". | fix | "Task list" and "Task counts" (rulings 4, 5). |
| O3 | Workflow near the move; foot strip in work order | Mark complete on the row; no foot strip. | pass | No foot strip: one question (ruling 20). |
| M1 | Glossary words | "Task" (reserved for Task Management items, DECISIONS 2026-10-19 M5); "Investigation", "Investigation action", "RCA recommendation". | pass | — |
| M2 | Hypothesis / verified / cause kinds apart | No causes here. | pass | Not on this page. |
| M3 | No absent value shown as a value | "No due date", "Former member", "—" for no link; tiles show the server's counts (0 on HDPE-TRAIN is a true count); the empty list says "No task matches the filters." with no filter set. | fix | Empty text by filters (ruling 17). |
| M4 | Tones from one source; overdue warning; priority neutral | Overdue amber text with glyph (D17), not the shared badge; status badges without glyph; priority Critical red, High amber (`PRIORITY_TONES`, doc-code gap T2). | ask | Overdue badge and status glyphs (rulings 13, 14); priority → Ask 1 (ruling 12). |
| M5 | Verdict words as the server sends them | No verdicts; overdue is the server's flag. | pass | — |
| M6 | Approved loss: unit, currency, basis | No loss. | pass | Not on this page. |
| M7 | No blame wording | Titles are the users' own; no prompt suggests blame. | pass | — |
| M8 | No violet unless labelled AI | None. | pass | — |
| C1 | Everything of today in "what stays" | Tiles, filters, columns, Mark complete with its dialog, New task, row opening, pager, empty, errors: all listed. | pass | — |
| C2 | Warnings stay visible | Overdue on the row; the count of overdue tasks. | pass | Overdue as the warning badge (ruling 14). |
| C3 | Evidence keeps traceability | Not evidence. | pass | Not on this page. |
| C4 | Actions keep owner, due, status together | A task row keeps assignee, due day (with Overdue) and status together; the action's own verification lives on the investigation. | pass | Kept in the wide row and on one stacked line (ruling 16). |
| D1 | Case ↔ trigger ↔ linked events | Not on this page. | pass | Not on this page. |
| D2 | Case ↔ approved loss | Not on this page. | pass | Not on this page. |
| D3 | Case ↔ actions ↔ recommendations ↔ tasks | "Investigation" → `/rca/:id`; "Investigation action" → the action's anchor on the case's Actions tab; a recommendation's task links the case. The link does not name the investigation. | pass | Exit glyph (ruling 15); naming the investigation flagged (server field). |
| D4 | Counts drill to filtered lists | The five tiles open nothing. | ask | Ask 2 → "List ↓" sets the list's Status or Overdue filter (ruling 9). |
| D5 | Drills keep scope in the URL | Filters in the URL; opening a task and Cancel there drops them (goes to bare `/tasks`). | fix | Rows hand `?back=` (ruling 18; page 28 ruling 12). |
| S1 | Case states | Not cases. | pass | Not on this page. |
| S2 | Overdue actions and requests: warning | Overdue warning (D17), amber text. | pass | Shared warning badge (ruling 14). |
| S3 | What is missing is said | "No due date"; "All tasks" counts cancelled tasks that no tile shows (design system §13 rule 9). | ask | Ask 3 → "Cancelled" tile (ruling 10). |
| S4 | Verification states | Not on this page (the action's verification is on the investigation). The help says a completed task never completes its action. | pass | Help "Completing a task" (ruling 6). |
| S5 | AI unavailable | No AI. | pass | Not on this page. |
| S6 | Loading, empty, error distinct | Counts: skeletons, or error with Retry instead of the tiles; list: shared states. | pass | Kept; no empty text with an error (ruling 17). |
| R1 | Checked as admin, reza, omid, sara, leila, farid | Before captures: identical for all (every persona writes tasks); neda too. | pass | Checked again on screen at build. |
| R2 | Writers vs readers | A viewer gets no New task and no Complete column; rows open read-only. | pass | Kept (ruling 21). |
| R3 | Owners update only their own action; never "mark done" | Any member may complete any task (server rule); completing a task never completes its RCA action: the action records "task completed" and keeps its status (DECISIONS 2026-10-18 item 5), so separation of duties on actions holds. Not said on screen today. | fix | The list help says it (ruling 6). The server rule on who may complete or delete a task is flagged, not changed. |
| R4 | Approve / reopen only for an independent approver | No approvals. | pass | Not on this page. |
| R5 | omid: no money, "My RCA actions", layout reads | omid: same page and "My tasks" switch; no money column. But a task created from a recommendation carries "Estimated cost: <amount>" in its description (`task-payload.ts` `recommendationTask`), which omid reads here and in My work, while the investigation shows that cost to money roles only. | ask | Ask 4 → stop copying the cost into new tasks (ruling 23). |

#### Owner decisions (one per "ask")

1. **Ask 1 (M4): Make priority a neutral classification badge (shared with the RCA list and case header)?** — Recommended: **yes**, because the design system (§13 rule 6) treats priority, criticality and severity as classification with one neutral badge and the rca-sme red flags list "priority coloured as severity"; red then means real danger only, as D17 did for Overdue. It reverses the 2026-10-18 tone decision, so the owner decides once for pages 18, 19 and 27.
2. **Ask 2 (D4): Should each count list its tasks below?** — Recommended: **yes**, "List ↓" setting the list's own Status or Overdue filter, because every count drills to its rows (owner rule, rca-sme invariant 19) and the filters already exist.
3. **Ask 3 (S3): Show the cancelled count?** — Recommended: **yes**, a sixth tile, because a total must include every part it counts (design system §13 rule 9) and the server already sends it.
4. **Ask 4 (R5): Stop copying a recommendation's estimated cost into the task it creates?** — Recommended: **yes, for new tasks**; stored tasks keep their text, because operators must see no money (rca-sme invariant 15, owner 19 Oct 2026) and task text has no money gate, while the cost stays on the investigation for money roles. Stripping it from stored tasks is a data repair that needs its own go.

#### Doc-code gaps this page touches (`.claude/Skills/rca-sme/references/doc-code-gaps.md`)

| Gap | Effect here | Handling |
|---|---|---|
| T1 Overdue tone | Already warning on tasks since D17 (the skill's table still says danger) | Shared warning badge (ruling 14); the skill line is corrected at the records step |
| T2 Priority tones | Critical red, High amber on task rows | Ask 1 |
| §5 "the v1 task routes have no flow-back" (DECISIONS 2026-10-18 item 5) | Not on this page: it uses v2, which records the completion on the action | Help says what completion does and does not do (ruling 6) |

No point remains where no option could be recommended.
