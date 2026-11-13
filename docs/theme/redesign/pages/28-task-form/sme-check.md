### SME & functional check — Task form (`/tasks/new`, `/tasks/:taskId`)
Question the page answers: What is this task, who does it by when, where does it stand — and, for a new one, what should be done?
Readers and decisions: farid (reliability_engineer) → open a follow-up task for an investigation, its action or a recommendation; check whether a linked task is done (knowing it does not complete the action); reza (manager_approver) → reassign, reprioritise, cancel or delete tasks; leila (production_engineer) and omid (operator) → update and complete the tasks assigned to them; sara, neda → their own tasks; admin → all of it. No maintenance-planner role exists and none is assumed.
Basis: `GET /v2/tasks/:id`; `POST /v2/tasks` (idempotent; 422 `INVALID_ASSIGNEE`; 409 `CASE_CLOSED` for a closed investigation), `PATCH /v2/tasks/:id` (changed fields only), `POST /v2/tasks/:id/complete`, `DELETE /v2/tasks/:id`; every non-read-only member may do each on any task; the due date is a plant day stored as its 23:59; overdue is the server's verdict; a completed task carrying an RCA action records the completion on the action and never moves the action's status (DECISIONS 2026-10-18 item 5); no money on the form. Checked against the code (files in `what-goes-what-stays.md`) and the before captures (`evidence/pages/28-task-form/before/`: the new-task form as admin at 1440 / 1000 / 390, day and night, and as reza, sara, leila, farid, neda, omid). HDPE-TRAIN has no task, so the edit view is read from the code.

The form carries RCA follow-up work, so the rca-sme checks apply; it shows no stop or loss figure, so downtime-sme and pla-sme do not.

| # | Check | What the screen does | Verdict | Change |
|---|---|---|---|---|
| U1 | Each reader named with the decision | See "Readers and decisions". | pass | — |
| U2 | First screenful answers the reader's question | Edit: the title, then the facts in the header and the form; the overdue state is not shown. | ask | One card with the facts in its head (rulings 3, 4); Overdue → Ask 2. |
| U3 | Work actions where the decision is made, by server role set | "Mark complete" and "Delete task" in the header (writers = non-read-only); Save / Cancel under the form; a viewer at `/tasks/new` gets an enabled form the server refuses. | fix | Mark complete in the card head, Delete at the card foot (rulings 8, 9); `/tasks/new` refuses read-only roles (ruling 15). |
| O1 | Why → what we know → what we do → did it work → history | The linked investigation is the "why"; the task is a "what we will do" step; its completion is not "did it work". | pass | The help says a completed task never completes the action (ruling 3). |
| O2 | The header states the object once; the body does not repeat it | Title in breadcrumb, h1 and field; the link in the header and in the form. | fix | No breadcrumb; the link once, in the "Linked record" part (rulings 1, 7). |
| O3 | Workflow and blockers near the move | Mark complete far from the form; it drops unsaved typing silently. | fix | In the card head, disabled with its reason while edits are unsaved (ruling 8). |
| M1 | Glossary words | "Task", "Investigation", "Investigation action", "Assignee"; "Mark complete" (not "Verified"). | pass | — |
| M2 | Hypothesis / verified / cause kinds apart | No causes here. | pass | Not on this page. |
| M3 | No absent value shown as a value | Empty due date stays empty; "Former member" kept by name; priority defaults to Medium only on a new task (a user's pick, not an absent value). | pass | — |
| M4 | Tones from one source; overdue warning; priority neutral | No badges today; priority is a select. | pass | Overdue as the shared warning badge (Ask 2, ruling 6); priority tone follows page 27 Ask 1 wherever a badge shows it. |
| M5 | Verdict words and reasons as the server sends them | A refusal is a toast with the server's reason. | fix | Inline alert with the server's reason as its title and this form's words for its codes (ruling 10). |
| M6 | Approved loss: unit, currency, basis | No loss. | pass | Not on this page. |
| M7 | No blame wording | Labels and placeholders neutral ("Choose who does it"). | pass | — |
| M8 | No violet unless labelled AI | None. | pass | — |
| C1 | Everything of today in "what stays" | Fields, defaults, validation, link and Remove link, buttons, actions with their dialogs, load states, gate: listed. | pass | — |
| C2 | Warnings stay visible | Validation messages; the Assignee trigger is not marked invalid. | fix | Danger border and description on the trigger (ruling 11). |
| C3 | Evidence keeps traceability | Not evidence. | pass | Not on this page. |
| C4 | Actions keep owner, due, status together | Assignee, due date and status sit together in one part; the overdue verdict and completion time are hidden. | ask | Ask 2 → Overdue badge and "completed …" (ruling 6). |
| D1 | Case ↔ trigger ↔ linked events | Not on this page. | pass | Not on this page. |
| D2 | Case ↔ approved loss | Not on this page. | pass | Not on this page. |
| D3 | Case ↔ actions ↔ recommendations ↔ tasks | "Open the linked investigation" (case or the action's anchor) in the header; "Linked to: Investigation" in the form; the investigation's "Task: <status>" link opens this page. "Remove link" also cuts the action's link (server `linkPatch`). | fix | One "Linked record" part with the link ↗ (ruling 7); the help says what Remove link breaks (ruling 3). Whether an action's task may be unlinked at all is flagged, not changed. |
| D4 | Counts drill | No counts. | pass | Not on this page. |
| D5 | Drills keep scope in the URL | Cancel and the returns go to bare `/tasks`, losing the list's filters and the opener. | fix | `?back=` from every opener (ruling 12). |
| S1 | Case states | Not a case. | pass | Not on this page. |
| S2 | Overdue: warning, not alarm | Not shown on this page. | ask | Ask 2 → the warning badge (ruling 6). |
| S3 | What is missing is said | A read-only viewer sees disabled fields with no reason and no way back. | fix | "Read-only" hint and "Back to tasks" (ruling 13). |
| S4 | Verification states | The action's verification lives on the investigation; the form does not suggest otherwise. | pass | Help (ruling 3). |
| S5 | AI unavailable | No AI. | pass | Not on this page. |
| S6 | Loading, empty, error distinct | Skeleton, error with Retry, 404 with "Back to Tasks". | pass | The back target follows `back` (ruling 12). |
| R1 | Checked as admin, reza, omid, sara, leila, farid | Before captures (new form): identical for all; every persona writes tasks. | pass | Edit view checked on screen at build with test data (owner's go). |
| R2 | Writers vs readers | Viewer: edit page read-only, but `/tasks/new` enabled. | fix | Ruling 15; read-only hint (ruling 13). |
| R3 | Owners update only their own action; never "mark done" | Any member may complete any task; completing never completes the action (server), so the action's separation of duties holds. Not said on screen. | fix | The help says it (ruling 3). Who may complete or delete a task is a server rule, flagged. |
| R4 | Approve / reopen only for an independent approver | No approvals. | pass | Not on this page. |
| R5 | omid: no money, layout reads | No money field. A description copied from a recommendation may hold its estimated cost (page 27 Ask 4). | pass | Page 27 Ask 4 stops new copies. |

#### Owner decisions (one per "ask")

1. **Ask 1 (forms rule; this table O3 / D5 context): the shared unsaved-changes prompt on the task form?** — Recommended: **yes**, because every other form of the app asks before discarding typed text and the brief's form rule ("Cancel keeps the navigation context") assumes it; it adds a prompt, so the owner decides.
2. **Ask 2 (U2, C4, S2): show the server's "Overdue" verdict and the completion time on the task page?** — Recommended: **yes**, because a work item shows its due state with its date (rca-sme invariant 7, S2), Overdue is a warning everywhere it applies (D17), and the completion time is the record of when the work was done; both come with the task already.

#### Doc-code gaps this page touches (`.claude/Skills/rca-sme/references/doc-code-gaps.md`)

| Gap | Effect here | Handling |
|---|---|---|
| §5 "the v1 task routes have no flow-back" | Not on this page: v2 records a linked task's completion on its action | Help "Completing a task" (ruling 3) |
| rca-sme §3 "Task: a done task never completes an action" | Not said on the form | Help (ruling 3) |
| DECISIONS 2026-10-19 M5 ("Task" reserved for Task Management) | Evidence requests are not tasks; nothing here mixes them | — |

No point remains where no option could be recommended.
