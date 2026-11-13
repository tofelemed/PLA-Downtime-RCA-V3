# Page 27 — Tasks (`/tasks`): what goes, what stays

Proposal, 2026-11-13. **Propose and STOP:** the RCA section is outside the standing approval D12, so every owner-level choice is an **Ask** with a Recommended answer (list at the end), and my own layout and wording calls are **Rulings**. Nothing is built. Sample: `sample.html`, with `?w=390` (phone width), `&state=empty` (HDPE-TRAIN as captured: no task), `&filter=open | overdue | none` (a tile chosen, or filters that match nothing), `&role=viewer` (read-only; every HDPE-TRAIN persona is a writer), `&error=counts | list`, `&help=counts | list`, `&theme=night`. SME & functional check: `sme-check.md`. Build list: `build-tasks.md`. The task page itself (`/tasks/new`, `/tasks/:taskId`) is page 28.

Figures: HDPE-TRAIN has no task. The before captures show it (`evidence/pages/27-tasks/before/1440-day.png`: five tiles at 0 and "No task matches the filters."), and `&state=empty` draws that state. The rows and counts of the default sample are illustrative, built from the code and the test fixtures (`task-components.test.tsx` "Replace seal"; `administration-flows.test.tsx` an overdue, in-progress RCA task) and from the RCA task payloads (`features/rca/model/task-payload.ts`: an action's task reads "Action of investigation "…"", a recommendation's "Recommendation of investigation "…""). Names are the HDPE-TRAIN personas' first names. No figure was read from the app or the API for this proposal.

## What is there today (code)

Code:
- `src/features/tasks/tasks-page.tsx` (`TasksPage`, `TasksScreen`, `toFilters`, `DEFAULTS`, `SUMMARY_INFO`);
- `components/tasks-filter-bar.tsx` (`TasksFilterBar`: labelled Search, Status, Priority, the My tasks and Overdue only switches), `task-summary.tsx` (`TaskSummary`: five tiles), `task-columns.tsx` (`taskColumns`, `LinkedTo`, `linkTargetOf`, `CompleteButton`), `task-badges.tsx` (`PriorityBadge`, `TaskStatusBadge`, `DueDate`);
- shared: `admin/shared/page-gate.tsx`, `use-url-filters.ts`, `filter-select.tsx`, `use-plant-dates.ts`, `use-command-feedback.ts`; `ux-kit` `DataTable`, `ConfirmDialog`, `IconButton`, `StatusBadge`, `DebouncedSearchInput`, `report-look`; labels `TASK_STATUS_LABELS`, `TASK_PRIORITY_LABELS`, `TASK_LINK_LABELS`, `PRIORITY_TONES`, `TASK_STATUS_TONES`, `resolvedActorText`;
- `taskColumns` is also the table of **My work › Tasks** (`features/month-close/my-tasks-tab.tsx`, page 36, without the Assignee column and without Complete); `PRIORITY_TONES` also paints the priority of the **RCA list and case header** (`features/rca/pages/case-table.tsx`, `case/case-header.tsx`, pages 18 and 19).

Server: `server/pro-act-backend/src/v2/administration/tasks/`: `GET /v2/tasks` (keyset, earliest due date first, tasks with no due date last, 20 per page; filters `statuses`, `priorities`, `assignedToMe`, `overdue`, `q` on title and description, `linkType` + `linkId`), `GET /v2/tasks/summary` (total, open, inProgress, completed, **cancelled**, overdue, asOf; the same filters without status and overdue), `POST /v2/tasks/:id/complete`. Every plant member reads tasks; every member whose role is not read-only writes them. Overdue = a due instant passed and status neither Completed nor Cancelled (the form stores the end of the plant day).

| Region | Controls and content |
|---|---|
| Header | h1 "Tasks"; right: "New task" (primary, with the add icon; writers) |
| Card "Summary" | h2 "Summary" + ⓘ "Counts use search, priority and My tasks. Status and Overdue only filter the task list." Five tiles (bordered boxes): All tasks · Open · In progress · Completed · Overdue; skeletons while loading; a failed count shows the error with Retry instead of the tiles. Tiles open nothing |
| Card "Tasks" | h2 "Tasks". Filter row, labels above: Search ("Search tasks", debounced), Status ("All statuses", Open, In progress, Completed, Cancelled), Priority ("All priorities", Low, Medium, High, Critical), switches "My tasks" and "Overdue only"; URL keys `q`, `status`, `priority`, `mine`, `overdue` |
| Table "Tasks" | Compact: Task (title; the description's first line, truncated, muted) · Assignee (name, "Former member", or the system actor) · Priority (badge: Critical red, High amber, Medium and Low neutral) · Status (badge: Open neutral, In progress info, Completed success, Cancelled neutral; no glyph) · Due (plant day "2026-11-12"; "No due date"; overdue: warning glyph, the date and "Overdue" in amber text, D17) · Linked to ("Investigation" → `/rca/:id`, "Investigation action" → `/rca/:id/actions#action-…`; "RCA recommendation", "Production event", "Production plan" as text; "—") · Complete (icon button "Mark "<title>" complete" with a confirm dialog, writers, open and in-progress rows). A row opens `/tasks/:id`. 20 per keyset page with the pager. Empty: "No tasks" / "No task matches the filters."; loading; error with Retry |
| Foot strip | None |

Seen in the before captures (HDPE-TRAIN): every persona (admin, reza, sara, leila, farid, neda, omid) sees the same page with "New task", five tiles at 0 and "No task matches the filters." although no filter is set. At 390 the tiles are two columns, the filters wrap under their labels, "New task" sits beside the title; no sideways scroll.

### By role (code read; the before captures confirm the personas)

- admin, reza (manager_approver), sara (production_accountant), leila (production_engineer), farid (reliability_engineer), neda (quality_approver), omid (operator), and every other HDPE-TRAIN persona: the same page, "New task" and Mark complete (tasks are written by every member whose role is not read-only, `canWriteTasks`).
- A viewer (read-only role; no HDPE-TRAIN persona holds one): no "New task", no Complete column; rows still open the task page read-only.
- No money on the page; operators read it the same way.
- "My tasks" reads the signed-in person's tasks (server `assignedToMe`).
- Plants: tasks do not depend on the accounting mode; HDPE-TRAIN (declared, no task) and the demo plant (Demo Org › HDPE, computed) read alike.

### Items hidden today

- The **cancelled** count: the server sends it, no tile shows it, so the tiles do not add up to "All tasks".
- The order of the list (earliest due date first, no due date last) and the page size.
- What makes a task overdue (end of the due day on the plant clock), and that a completed task that carries an RCA action never completes the action (said nowhere on this page; DECISIONS 2026-10-18 item 5).
- The full description of a row (truncated, no tooltip).
- Which investigation a link opens (the link reads "Investigation", not the investigation's title).
- The counts' "as of" time (sent, not shown).

### Repetitive text

- h2 "Tasks" under h1 "Tasks"; the table caption "Tasks" again.
- Labels "Status" and "Priority" over selects whose first options read "All statuses" and "All priorities"; "Search" over a field whose placeholder reads "Search tasks".
- "Summary" names nothing the tiles do not already say.

### Defects found while reading

1. "New task" sits in the header (owner header rule: eyebrow and title only).
2. The filters sit inside the list card although three of them also scope the counts above it (owner rule: the band before the figures, scope once).
3. Two card looks: the tiles are their own bordered boxes, not the shared tile (`KpiTile`) of the PLA and Downtime pages; one ⓘ toggletip (D10).
4. The tiles open nothing (owner rule and rca-sme invariant 19: every count drills to its rows).
5. "All tasks" is not the sum of the tiles beside it: the cancelled count is missing (design system §13 rule 9).
6. Priority is coloured as a status (Critical red, High amber) — rca-sme red flag "priority coloured as severity"; design system §13 rule 6; `doc-code-gaps.md` T2.
7. Status badges carry no glyph (owner rule: tone, glyph and word).
8. "Overdue" is amber text with a glyph, not the shared status badge the RCA actions use (`ActionOverdueBadge`).
9. Due dates read "2026-11-12" (entry format), not the short plant form.
10. On an empty plant with no filter the list says "No task matches the filters." (design system §13 rule 12: the actual reason).
11. A truncated description has no full text on hover or for screen readers (design system §13 rule 15).
12. Opening a task and coming back loses the list's filters: the task page's Cancel goes to bare `/tasks` (page 28 fixes the return; this page hands its address).
13. At 390 the 7-column table would scroll sideways inside its box (X16).
14. **Money in a task's text.** "Create task from recommendation" on an investigation (`features/rca/model/task-payload.ts` `recommendationTask`) writes "Estimated cost: <amount>" into the new task's description. The investigation shows that cost only to money roles (`recommendation-columns.tsx`), but every role, operators included, reads task descriptions on this page and in My work (rca-sme invariant 15; owner 19 Oct 2026 "no money for operators").

## What goes

| # | Thing | Where its content goes |
|---|---|---|
| 2 | Labels "Search", "Status", "Priority" above the controls | The controls are named by their options and placeholder, with accessible names "Search tasks", "Status", "Priority" (ruling 3) |
| 3 | h2 "Tasks" and "Summary" | "Task list" and "Task counts" (rulings 4, 5) |
| 3 | The ⓘ beside "Summary" | The counts card's help button, word for word (ruling 6) |

## What moves or changes look

| # | Thing | From → to |
|---|---|---|
| 1 | Header | h1 + "New task" → eyebrow "Asset reliability" + "Tasks" (ruling 1) |
| 2 | Filters | Inside the list card, labels above → the page's band above both cards; one summary button below 640 px (rulings 2, 3) |
| 4 | Tiles | Own boxes → the shared `KpiTile` in the report card "Task counts", neutral values (ruling 4) |
| 5 | Tile drill | None → each tile lists its tasks below ("List ↓"), the chosen one marked (**Ask 2**, ruling 9) |
| 6 | Cancelled | Not shown → a sixth tile "Cancelled" (**Ask 3**, ruling 10) |
| 7 | "New task" | Header → the head of the "Task list" card, primary, writers (ruling 5) |
| 8 | Priority badge | Red / amber / neutral → one neutral classification badge with the word (**Ask 1**, ruling 12) |
| 9 | Status badge | Tone + word → tone + glyph + word (ruling 13) |
| 10 | Due | "2026-11-12", amber text "Overdue" → "12 Nov" and the warning status badge "Overdue" with its glyph (ruling 14) |
| 11 | Linked to | Underlined link → link with the exit glyph (ruling 15) |
| 12 | Description | Truncated → truncated with the full text on hover and for screen readers (ruling 11) |
| 13 | Phones | Wide table → stacked rows, every fact and Mark complete kept (ruling 16) |
| 14 | Empty | One text → "No tasks in this plant yet." without filters, "No task matches the filters." with them (ruling 17) |
| 15 | Opening a row | `/tasks/:id` → `/tasks/:id?back=<this list's address>` (ruling 18) |
| 16 | Text of a task created from a recommendation | "… Estimated cost: <amount>" → the recommendation's text and its investigation only, for new tasks (**Ask 4**, ruling 23) |

## What stays

- The route, the gate (`canViewOperations`), "You don't have permission to see tasks.", the page width (wide).
- The URL keys `q`, `status`, `priority`, `mine`, `overdue`; both requests and their query keys; the summary's own scope (search, priority, My tasks; not status or overdue), now said in the help; keyset pages of 20 with the shared pager; the server's order.
- Every count of today (All tasks, Open, In progress, Completed, Overdue) and its words; the error with Retry instead of the tiles.
- Every column, in order: Task (title and the description's first line), Assignee ("Former member" and the system actor), Priority, Status, Due ("No due date"), Linked to (the two RCA targets and the plain types), Complete.
- "Mark "<title>" complete", its confirm dialog ("The task is closed for its assignee and leaves the open and overdue counts.", "Mark complete"), its absence on completed and cancelled rows, the click that does not open the row.
- "New task" → `/tasks/new` for writers only; a viewer sees no write control.
- Row click and keyboard opening (`rowLabel` "Open task <title>").
- Sizes and density (D2-2): compact rows, 36 px band controls.
- Names read by tests: heading "Tasks" (h1), link "New task", "Search tasks", "Status filter" → "Status" (see `build-tasks.md`), "Task counts" (`aria-label` of the tiles), "About the task counts" → "About this card: Task counts", the row button "Mark "…" complete", the Overdue word.

## Asks for the owner (Recommended answers marked)

1. **Ask (owner): Priority badges are coloured like a status today (Critical red, High amber). Make them a neutral classification badge?** — Options: (a) neutral badge with the word for every priority, through the one shared map, so the RCA list and case header (pages 18 and 19) change too; (b) keep red and amber (DECISIONS 2026-10-18 "Status tones"). — **Recommended: (a).** — Why: design system §13 rule 6 (criticality and severity are classification: one neutral badge; colour only from the site's alarm configuration) and rca-sme invariant/red flag "priority coloured as severity"; red then means real danger only, as D17 did for Overdue; the Overdue badge keeps the warning tone that carries urgency. It reverses a recorded tone decision, so it is the owner's. Page 18's proposal meets the same map: one answer serves both. — Cost if wrong: urgent rows stand out less; one map flips back.
2. **Ask (owner): Should each count list its tasks below (the tile sets the list's Status or Overdue filter and scrolls to it)?** — Options: (a) yes, "List ↓" on every tile, the chosen tile marked; (b) no, the tiles stay figures only. — **Recommended: (a).** — Why: owner rule and rca-sme invariant 19 (every count drills to its rows); it reuses the list's own URL filters and the shared tile's in-page drill (page 2's "Per day ↓"); nothing new is requested. — Cost if wrong: one link per tile; the counts do not follow the status and overdue filters (said in the help).
3. **Ask (owner): Show the cancelled count as a sixth tile, so the tiles add up to All tasks?** — Options: (a) yes, "Cancelled" between Completed and Overdue; (b) no, five tiles as today, with the help saying All tasks includes cancelled tasks. — **Recommended: (a).** — Why: design system §13 rule 9 (every total includes the absent part: today 12 = 5 + 3 + 3 and one is missing); the server already sends the count. — Cost if wrong: one tile.
4. **Ask (owner): A task created from a recommendation copies "Estimated cost: <amount>" into its description, which operators read here (defect 14). Stop copying it?** — Options: (a) stop copying the cost for new tasks (one line in `recommendationTask`, the investigation's own create-task button); existing tasks keep their text; (b) keep copying, and accept that operators read the cost in task text; (c) stop copying and also strip the cost from existing task descriptions (a data repair). — **Recommended: (a).** — Why: rca-sme invariant 15 and the owner's 19 Oct 2026 rule (no money for operators); the cost stays on the investigation for money roles; (c) rewrites people's records and needs its own go (CLAUDE.md: data changes are asked first). It changes the investigation's create-task payload (page 19's button), so it is the owner's. — Cost if wrong: a money role who relied on the cost in the task text opens the investigation to read it.

## Rulings

1. **Ruling: the header is the eyebrow "Asset reliability" and the title "Tasks"; "New task" leaves the header (ruling 5).** — Owner header rule; the eyebrow is the sidebar section, shared with pages 18–28. — Cost if wrong: one word, one button.
2. **Ruling: the filters move to the page's band (`PageBand`, label "Tasks scope") above both cards, in today's order: search, Status, Priority, My tasks, Overdue only; one line at 1440 and at 1000 (rail), fixed widths (search `w-64`, selects `w-44`); below 640 px the band folds into one summary button ("All statuses · All priorities", plus "My tasks", "Overdue only" and the search words when set) that opens the controls in a sheet.** — Owner band rule (scope once, before the figures; three of the five filters scope the counts too); X2 / page 13 F1 (phone fold); 13.2 (fixed widths). — Cost if wrong: the filters move back into the list card.
3. **Ruling: the band's controls are unlabelled and named by their options: the search field by its placeholder "Search tasks" (its accessible name today), the selects by "All statuses" / "All priorities" (accessible names "Status" and "Priority"); the switches keep their visible labels "My tasks" and "Overdue only".** — Owner rule (dropdowns unlabelled, named by their options); a switch needs its words. — Cost if wrong: test selectors move from the visible label to the accessible name.
4. **Ruling: the counts card is the report card "Task counts" (X20) with one help button; its tiles are the shared `KpiTile` (one tile look app-wide) in one row of six at 1440 (two columns at 390), values neutral, the word "Overdue" carried by the tile's title, not by colour; skeletons while loading; the error with Retry replaces the tiles, as today.** — X20, D10; design system §13 rule 4 (KPI values stay neutral; state lives in a labelled badge). — Cost if wrong: none.
5. **Ruling: the list card is the report card "Task list" with "New task" (primary, add icon, writers only) and the help button last in its head.** — Each fact once (h2 "Tasks" repeated the h1); X20 (actions in the card head); the button sits with the list it adds to and stays on screen at 390 (a band-end action would fold into the phone sheet). — Cost if wrong: one button moves.
6. **Ruling: one help button per card (D10):**
   - "About task counts": What it shows (today's ⓘ sentence word for word); How the counts fit together ("All tasks = Open + In progress + Completed + Cancelled"; Overdue is part of Open and In progress, never added); Counts (each one line; Overdue = the due day has ended on the plant clock and the task is neither completed nor cancelled); Where the counts lead (Ask 2); Data basis ("The plant's tasks that match the search, priority and My tasks · as of 13 Nov 10:42", the time from the counts' `asOf`).
   - "About the task list": What it shows (every task of the plant that matches the band, earliest due date first, tasks without a due date last, 20 per page); Columns (each one line); Linked to (an investigation or one of its actions opens there; RCA recommendation, Production event and Production plan have no page to open here); Completing a task ("Mark complete" asks first; a task that carries an investigation's action never completes the action: the action still needs its completion evidence and a verifier other than its owner); Who can change tasks (every member of the plant whose role is not read-only).
   - Sentence case titles; no "server" or code names. — D10; rca-sme invariant 2 and the CA1 rule ("done tasks are not proof"); hidden items listed above. — Cost if wrong: long dialogs; nothing else moves.
7. **Ruling: the table keeps its columns and order at 640 px and wider: Task · Assignee · Priority · Status · Due · Linked to · Complete (a screen-reader heading).** — Owner rule: keep columns and density. — Cost if wrong: none.
8. **Ruling: the summary keeps its own scope (search, priority, My tasks), and the band does not mark which controls skip the counts; the help says so in today's words.** — Nothing changes in the requests; one sentence in the help (today's ⓘ). — Cost if wrong: a reader may expect the counts to follow Status; the help answers it.
9. **Ruling (with Ask 2 (a)): each tile's drill is the shared in-page link "List ↓" with an accessible name that names its rows ("List the open tasks"); it sets the list's filters — All tasks clears Status and Overdue only; Open, In progress, Completed and Cancelled set Status and clear Overdue only; Overdue sets Overdue only and clears Status — keeps search, priority and My tasks, and scrolls to the list; the tile whose filter is in force is marked (`highlight`), All tasks when neither is set.** — Owner drill rule; the shared tile's `inPage` drill (UI review 2.7); the chosen tile shows what the list holds. `KpiDrill` gets an optional accessible name (shared, opt-in). — Cost if wrong: see Ask 2.
10. **Ruling (with Ask 3 (a)): the six tiles read All tasks · Open · In progress · Completed · Cancelled · Overdue.** — Today's order, Cancelled after Completed (the closed states together), Overdue last (a subset). — Cost if wrong: see Ask 3.
11. **Ruling: the Task cell keeps the title and the description's first line, truncated; the full description is its `title` and part of the row's accessible text.** — Design system §13 rule 15; defect 11. — Cost if wrong: none.
12. **Ruling (with Ask 1 (a)): priority is one neutral badge with the word (Low, Medium, High, Critical), through `PRIORITY_TONES`.** — See Ask 1. — Cost if wrong: see Ask 1.
13. **Ruling: the status badge takes its tone's glyph from the one shared map (`toneIcon`): Open (neutral, no glyph), In progress (info), Completed (success), Cancelled (neutral).** — Owner rule (tone, glyph, word from one source); defect 7. — Cost if wrong: none.
14. **Ruling: Due reads the short plant day "12 Nov" (with the year when it is not in the current plant year) and, when the server says so, the shared warning status badge "Overdue" with its glyph after it (as the RCA actions' `ActionOverdueBadge`); "No due date" stays muted.** — Owner date rule; D17 (Overdue is warning everywhere); defects 8, 9. — Cost if wrong: the D17 test reads the badge instead of the amber span.
15. **Ruling: "Investigation" and "Investigation action" keep their targets and get the exit glyph; "RCA recommendation", "Production event", "Production plan" stay text; no new link target is added and the investigation is not named.** — Owner rule (links that leave the page carry ↗); nothing added: a recommendation has no page of its own, and the event and plan targets of older tasks are not proven ids; naming the investigation needs a server field (flagged). — Cost if wrong: a reader opens the task to learn which investigation.
16. **Ruling: below 640 px each task is one stacked row (`StackedCell`): line 1 the title (strong); line 2 the description's first line (muted); line 3 the assignee and the due day with the Overdue badge; line 4 the priority and status badges; line 5 the linked record; the action line "Mark complete" (writers, open rows). No sideways scroll at 390. My work's table (page 36) gets the same rows without the assignee.** — X16; defect 13; one shared `taskColumns`. — Cost if wrong: none.
17. **Ruling: the list's empty text says "No tasks in this plant yet." when no band filter is set and "No task matches the filters." when one is; the title "No tasks" stays; a failed request keeps its error and Retry, never the empty text; no reset button is added.** — Design system §13 rule 12; defect 10; page 15 ruling 27 (no reset added; the band is directly above). — Cost if wrong: wording only.
18. **Ruling: a row opens `/tasks/:id?back=<the list's path and query>` (the shared `withReturnTo`), so the task page's Cancel and its returns come back to the list as it was left (page 28 ruling 12).** — Shared form rule (Cancel keeps the navigation context); defect 12; the app's existing `back` pattern (profiles, calendars, master data). — Cost if wrong: one query parameter.
19. **Ruling: "Mark complete" keeps its icon button, accessible name and confirm dialog in the wide table; in the stacked row it is a small outline button "Mark complete" on the action line, with the same dialog.** — Nothing removed; a 32 px icon alone is a poor phone target. — Cost if wrong: none.
20. **Ruling: no tabs, no views row, no foot strip.** — One question: which tasks need doing, by whom and by when. — Cost if wrong: none.
21. **Ruling: role gates stay: every member reads; every member whose role is not read-only creates and completes; a viewer sees no "New task" and no Complete column.** — rca-sme R2; the server's `WriteAccessGuard`. — Cost if wrong: none.
22. **Ruling: shared changes reach their other callers and are said once: `taskColumns` and the task badges (My work › Tasks, page 36); `PRIORITY_TONES` (RCA list and case header, pages 18 and 19, with Ask 1); `KpiDrill`'s optional accessible name (opt-in, no other caller); `recommendationTask` (the investigation's create-task button, page 19, with Ask 4).** — Owner rule "change everywhere and say so". — Cost if wrong: pages 18, 19 and 36 change before their own phase.
23. **Ruling (with Ask 4 (a)): `recommendationTask` stops adding the "Estimated cost: …" line; the description keeps the recommendation's text and "Recommendation of investigation "…""; tasks already stored are not changed.** — See Ask 4. — Cost if wrong: see Ask 4.
