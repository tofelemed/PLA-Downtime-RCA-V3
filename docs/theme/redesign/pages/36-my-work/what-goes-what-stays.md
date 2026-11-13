# Page 36 — My work (`/my-queue`): what goes, what stays

Proposal, 2026-11-13. **Propose and STOP:** Daily operations is outside the standing approval D12 (owner, 13 Nov 2026: "Propose Daily ops 29–38 (Recommended)"), so every owner-level choice is an **Ask** with a Recommended answer (list at the end), and my own layout and wording calls are **Rulings**. Nothing is built.

- Sample: `sample.html`, with `?tab=periods | rca-actions | tasks`, `&role=admin | reza | sara | leila | farid | neda | omid | viewer`, `&w=390` (phone width), `&state=empty` (HDPE-TRAIN as captured: every tab empty), `&status=done | all` (RCA actions), `&error=list`, `&help=periods | actions | tasks`, `&theme=night`.
- SME & functional check: `sme-check.md` (pla-sme for periods and approvals, rca-sme for RCA actions and tasks, downtime-sme for stop coding and verification).
- Build list: `build-tasks.md`.

Figures. HDPE-TRAIN has nothing in any queue at capture time (`evidence/pages/36-my-work/before/`):
- admin, reza, sara, leila, farid and neda open Periods and read "Nothing waiting for you";
- omid opens RCA actions and reads "No data for these dates · Try other dates or units" (defect 3).

The demo plant (`evidence/pages-demo/36-my-work/before-demo/`, signed in as the manager approver) shows the filled Periods tab:
- one card "Overdue (20)" with 20 escalated shift periods of unit100 and unit200 (13–16 Oct, Morning / Afternoon / Night);
- each row reads "Escalated to you" and "⚠ Overdue · Escalated to Manager (approver)", with Due "2026-10-14 14:30 (+00:00 UTC)" and "Open";
- the pager sits below the card.

The sample's queue rows follow that shot, and add rows due today and later. The RCA action and task rows come from the test fixtures (`my-queue-page.test.tsx` "Replace seal") and the page 18 and 27 samples. All of them are **illustrative**. No figure was read from the app or the API for this proposal.

## What is there today (code)

Code:
- route `src/app/routes/production-planning.tsx` (`/my-queue`, lazy `MyQueuePage`, no `requires`: the menu's `canViewOperations`); sidebar `src/features/auth/navigation-items.ts` ("My work", section Daily operations, "Periods to prepare or review, your RCA actions and your tasks");
- `src/features/month-close/my-queue-page.tsx` (`MyQueuePage`, `MyWorkScreen`), `my-work-tabs.ts` (`MY_WORK_TABS`, `myWorkTabOf`, `myWorkSearchOf`), `my-work-card.tsx` (`MyWorkCard`), `my-work-look.ts` (`MY_WORK_LOOK`), `my-periods-tab.tsx` (`MyPeriodsTab`, `columns`, `QueueTable`, `OpenLink`, `DEADLINES_INFO`, `EMPTY`), `my-queue-groups.ts` (`groupQueueRows`), `my-tasks-tab.tsx` (`MyTasksTab`);
- shared, already redesigned:
  - page 18: `features/rca/actions/my-rca-actions-list.tsx` (`MyRcaActionsList`, its `statusFilter` and footer link), `owner-status-filter.tsx`, `action-queue-table.tsx`, `action-status-badge.tsx`, `action-meta.tsx` (`ActionOverdueBadge`), `owner-actions-screen.tsx` (the operator's `/rca`);
  - page 27: `features/tasks/components/task-columns.tsx`, `task-stacked-cell.tsx`, `model/task-dates.ts`, `model/task-help.ts`;
- shared, not yet touched by this page: `features/plan-dashboard/sla/sla-badges.tsx` (`SlaBadges`, `OverdueBadge`), `model/sla-labels.ts` (`QUEUE_TASK_LABELS`), `model/period-navigation.ts` (`periodPath`); `features/month-close/components/no-plan-notice.tsx` (`NoPlanLink`); `ux-kit` `DataTable`, `ListPager`, `EmptyMessage`, `PlantTime`, `StatusBadge`, `KpiInfo`; shadcn `Tabs`;
- pages that lead here:
  - Pending approvals: "Period preparation & escalations" (`approvals/approval-inbox-page.tsx`), and the server's period links without a plan (`v2/approvals/approval-workflows.ts`);
  - Month close: "Open My work" (`month-close/components/close-prerequisites.tsx`);
  - the task page: "Back to My work" (`tasks/model/task-return.ts`).

Server:
- `GET /v2/reconciliation-queue` (`v2/close/reconciliation-queue-v2.controller.ts`, `close/reconciliation-queue.service.ts`). It lists ended, not approved periods of the last 62 production days in the caller's units, only periods an approved plan covers, earliest due first, as keyset pages (the page asks 20). Each row's task comes from the caller's roles:
  - **escalated**: the period's escalation level reached a level whose role the caller holds, or its third rejection reached the policy's rejection role;
  - **review**: the caller is a revision approver (`manager_approver`, `production_accountant`), the period is in review, and the caller did not submit it;
  - **prepare**: the caller is a period writer (`production_engineer`, `production_accountant`, `manager_approver`) and the period is not calculated or draft.

  Due, overdue, waiting for data and escalation follow the plant's `reconciliation_sla` policy. Each page carries `asOf`.
- `GET /v2/rca-actions?mine=true&status=…` (page 18's list: due first, undated last, 20 per page).
- `GET /v2/tasks?assignedToMe=true&statuses=Open&statuses=In Progress&sort=dueDate` (20 per page).

| Region | Controls and content |
|---|---|
| Header | h1 "My work"; no eyebrow |
| Tab row | shadcn segmented `Tabs` (a boxed control): Periods · RCA actions · Tasks. Kept in `?tab=` (Periods has no key). A switch replaces the history entry. Operators get RCA actions · Tasks and open on RCA actions (`canViewAnalysis`) |
| Periods, with rows | One card per group: "Overdue (n)", "Due today (n)", "Later (n)", where n counts the rows of the loaded page. The first card has the ⓘ "About the queue": "Periods waiting for you, to prepare, to review, or escalated to your role, earliest due first. Deadlines follow the plant's reconciliation policy." Each group has its own table (caption "My reconciliation queue: <group>"), compact, columns: **To do** (badge: "Prepare and submit", "Review and approve" neutral; "Escalated to you" info) · **Period** ("unit200 · 2026-10-13 · Morning") · **Due** ("2026-10-14 14:30 (+00:00 UTC)", or "paused") · **Status** (`SlaBadges`: "⚠ Overdue" warning, "Waiting for data" neutral, "ⓘ Escalated to <role>" info, "Rejected n×" neutral) · **Actions** ("Open" → `/plans/:planId/periods/:periodId`, or "No approved plan covers this period · Plans ↗"). A row opens the period's first section (Reconciliation). The shared `ListPager` ("Rows per page", « ‹ 1–20 ›) sits below the cards |
| Periods, loading or error | One card "My reconciliation queue" with the ⓘ, and the table's skeleton, or the error with Retry |
| Periods, empty | A bordered box without a title: "Nothing waiting for you · No ended period of the last two months needs your action." |
| RCA actions | Card h2 "My RCA actions". A labelled "Status" select (To do (open or in progress) · Done · All), kept in component state, not in the URL. Page 18's action table: Action · Investigation · Owner · Due · Status. Rows stack below 640 px, and a row opens the action on its investigation's Recommendations & actions. 20 per page. The link "All RCA actions" below the table → `/rca?tab=actions&mine=true&status=all`. Empty: meant to read "No open RCA actions." (or "No done …", "No RCA actions."), but reads "No data for these dates · Try other dates or units" |
| Tasks | Card h2 "My open tasks", with the link "All my tasks" (→ `/tasks?mine=1`) beside it. Page 27's task table without Assignee or Complete: Task · Priority · Status · Due · Linked to. Rows stack below 640 px, and a row opens `/tasks/:id?back=/my-queue?tab=tasks`. 20 per page. Empty: meant to read "No open tasks · No open or in-progress task is assigned to you.", but reads the same generic text |
| Foot strip | None |

Seen in the before captures:
- **HDPE-TRAIN at 1440 / 1000 / 390, day and night:** the boxed tab row and one empty box.
- **omid:** two tabs; RCA actions with "Status" above its select, the generic empty text, and "All RCA actions".
- **Demo plant at 1440:** 20 rows, "Overdue" 21 times, the "(+00:00 UTC)" suffix on every row.
- **Demo plant at 390:** the queue table scrolls sideways inside its box, and the Period cell is cut off ("unit200 · 2026-10-13 · Morn").
- **The page itself:** no sideways scroll at any width (`results.json`).

### By role (code read; the captures confirm the tabs)

| Persona (role) | Tabs and first tab | Periods the server lists | RCA actions and tasks |
|---|---|---|---|
| admin (SuperAdmin) | three; Periods | every kind (SuperAdmin holds every role); HDPE-TRAIN: none | own; none on HDPE-TRAIN |
| reza (manager_approver) | three; Periods | prepare; review (not his own submission); escalations at the manager level and above | own |
| sara (production_accountant) | three; Periods | prepare; review; escalations from the first level; third rejections (default policy) | own |
| leila (production_engineer) | three; Periods | prepare only | own (action owner) |
| farid (reliability_engineer) | three; **Periods, which the default policy never fills for him** | none: not a period writer, approver or escalation role | own (action owner) |
| neda (quality_approver) | three; **Periods, never filled** | none, as farid | own |
| omid (operator) | RCA actions · Tasks; RCA actions | no tab | own; the same list as his `/rca` "My RCA actions" (page 18), here with an Owner column that always reads omid |
| viewer (read-only; no persona holds it) | three; Periods | none | none (no writes anywhere on the page) |

- My work writes nothing: every change happens on the period page, the investigation or the task page.
- No money on the page. Older task descriptions may still carry "Estimated cost" (page 27 Ask 4 stopped it for new tasks only).
- Plants: both read alike. HDPE-TRAIN periods are days ("HDPE Extruder 1 · 29 Oct", no shift); the demo plant's are shifts. The demo plant runs on UTC, and its header says so.

### Items hidden today

- The queue's "as of" time (sent, not shown).
- Which periods the queue holds: the 62-day window, only periods an approved plan covers, ended and not approved, and which role sees which task.
- That time waiting for data pauses the deadlines.
- That the group counts count only the loaded page. "Overdue (20)" while more overdue periods sit on page 2.
- The RCA actions status is not in the URL: Back from an investigation, or a shared link, returns to "To do".
- That a "Review and approve" row opens the period's Reconciliation section, while the approval, the deadlines and the coding gate sit on Review & close (Ask 2).
- The RCA actions and Tasks cards have no help at all.
- Pending approvals also lists period reviews ("Period reconciliation") and links to My work; My work does not link back (Ask 3).

### Repetitive text

- "Escalated to you" in To do and "Escalated to Manager (approver)" in Status, on every escalated row (demo: 20 of 20).
- "Overdue" as the card title, then on every row of that card (21 times on the demo page), plus the count "(20)".
- "(+00:00 UTC)" on every Due cell, while the shell already names the zone.
- "Open" on every row, while the row itself opens the period.
- "paused" in Due beside "Waiting for data" in Status.
- h2 "My RCA actions" under the tab "RCA actions"; the label "Status" over a select whose options say what it is; an Owner column that is always the reader.

### Defects found while reading

1. The header has no eyebrow (shared rule).
2. The tabs are the boxed segmented control, not the shared tab row of design system §13 rule 7 (pages 10, 18, 19). There is no foot strip.
3. **Empty RCA actions and Tasks read "No data for these dates · Try other dates or units"** (omid's capture). `MY_WORK_LOOK` sets the report look without `ownEmpty`, so the shared table replaces each list's own empty text with the Reports page's text. The page has no dates or units.
4. Three looks of card: the group cards (`MyWorkCard`), the untitled empty box, and the other tabs' cards. There is one ⓘ toggletip on the first group only (D10).
5. The group counts are browser counts of one page (owner rule: each fact once; pla-sme invariant 2, server figures only).
6. Dates in the entry format ("2026-10-13"), and due times with the zone on every row (owner date rule).
7. At 390 the queue table scrolls sideways inside its box (X16).
8. "Open" repeats the row's own click (owner rule: no duplicate actions).
9. RCA actions: the Status select is labelled, sits inside the card, and is not in the URL (band rule; drills keep scope).
10. RCA actions: the Owner column is constant (page 18 left it for page 36: its map, ruling 21).
11. "All RCA actions" opens all of *my* actions, every status, so its words promise more than it opens. Neither "All RCA actions" nor "All my tasks" carries the exit glyph.
12. The pager sits outside any card.
13. farid and neda open on a tab that the default policy never fills (Ask 1).
14. A review row lands one tab away from the approval (Ask 2).

## What goes

| # | Thing | Where its content goes |
|---|---|---|
| 4 | The group count pills "(20)" | Nowhere: a count of one loaded page, not of the queue (ruling 4) |
| 8 | The "Open" column | The Period cell becomes the link to the period; the row still opens it (ruling 8) |
| 6 | "(+00:00 UTC)" on each row | The shell's zone, named once (ruling 21) |
| 6 | "paused" in Due | The "Waiting for data" badge, as page 9's Due cell (ruling 6) |
| 7 | The "Escalated to <role>" badge on a row whose To do already names the escalation | The To do badge names the role (ruling 7) |
| 5 | The Overdue badge on each row of the Overdue group | The group's heading, once (ruling 5) |
| 9 | The label "Status" above the RCA actions select | The select is named by its options in the band (ruling 12) |
| 10 | The Owner column on RCA actions | Nowhere: every row is the reader's own; the help says "actions you own" (ruling 14) |
| 4 | The ⓘ "About the queue" | The Periods card's help, word for word (ruling 11) |

## What moves or changes look

| # | Thing | From → to |
|---|---|---|
| 1 | Header | h1 → eyebrow "Daily operations" + "My work" (ruling 1) |
| 2 | Tabs | Boxed segmented control → the shared tab row as links, same labels, order and URL keys (ruling 2) |
| 3 | Foot strip | None → "Next: RCA actions →" on Periods, "Next: Tasks →" on RCA actions (ruling 3) |
| 4 | Periods cards | One card per group, plus a separate empty box → one framed card with the three groups as sub-headings, one help, and the pager inside (rulings 4, 22) |
| 5 | Overdue | Card title + each row → the Overdue group's heading is the warning badge, once (ruling 5) |
| 6 | Columns | To do · Period · Due · Status · Open → To do · Period · Due; the Status badges join Due as on page 9's grid (ruling 6) |
| 7 | To do on escalated rows | "Escalated to you" + "Escalated to <role>" → "Escalated to <role>" once (ruling 7) |
| 8 | Period | "unit200 · 2026-10-13 · Morning" text → "unit200 · 13 Oct · Morning", the link to the period (ruling 8) |
| 9 | Where a row opens | Always Reconciliation → a submitted period opens Review & close (**Ask 2**, ruling 9) |
| 10 | Phones | The queue scrolls sideways → stacked rows (ruling 10) |
| 11 | Pending approvals | No link → "Pending approvals ↗" in the Periods card head (**Ask 3**, ruling 20) |
| 12 | RCA actions status | Labelled select inside the card, local state → the band, unlabelled, `?status=` in the URL (ruling 12) |
| 13 | RCA actions card | h2 "My RCA actions" + footer link → titleless framed card with "All my RCA actions ↗" and the help in its head (ruling 13) |
| 14 | Tasks card | "All my tasks" plain → "All my tasks ↗", plus a help button (ruling 16) |
| 15 | Empty texts | The generic "No data for these dates" → each list's own text (ruling 17) |
| 16 | First tab | Periods for every analysis role → readers without a period role open on RCA actions (**Ask 1**, ruling 19) |

## What stays

- The route `/my-queue`, the menu entry, its name and gate (`canViewOperations`), the page width (wide), and the plant prompt "Choose a plant to see your work."
- Three tabs with today's labels and order, and the URL keys `?tab=rca-actions` / `?tab=tasks`. Operators see no Periods tab.
- **Periods:**
  - the one request and its order;
  - the three groups Overdue / Due today / Later with today's grouping rule (the server's overdue flag first, then today's plant day, then the rest, waiting-for-data rows in Later);
  - every fact of every row: the To do words, unit, date, shift, the due time, Overdue, Waiting for data, Escalated, Rejected n×, "No approved plan covers this period · Plans ↗";
  - opening by row click and keyboard;
  - the shared pager;
  - loading, error with Retry, and the empty words "Nothing waiting for you · No ended period of the last two months needs your action." (no table header, QA N9).
- **RCA actions:**
  - the three statuses with their words ("To do (open or in progress)", "Done", "All", default To do) and their requests;
  - page 18's table (Action, Investigation link, Due with Overdue, the neutral open status, stacked phone rows, a row opens the action);
  - 20 per page;
  - the target of the full list, `/rca?tab=actions&mine=true&status=all`.
- **Tasks:**
  - the one request (my open and in-progress tasks, earliest due first);
  - page 27's table without Assignee or Complete, its stacked rows, and a row opening with `?back=/my-queue?tab=tasks`;
  - "All my tasks" → `/tasks?mine=1`;
  - 20 per page.
- My work writes nothing. Sizes and density (D2-2): compact rows.
- The test ids read by tests and e2e: `my-queue`, `my-work-tab-<key>`, `my-work-periods`, `my-work-periods-empty`, `queue-row` with `data-period-id`, `queue-task` with `data-task`, `sla-overdue`, `no-plan`, `my-work-tasks`, `my-rca-actions`, `all-rca-actions-link` (on the shared list, where it still shows).

## Asks for the owner (Recommended answers marked)

1. **Ask (owner): Which tab opens first for a reader who neither prepares nor approves periods (farid, neda, a viewer)?**
   - Options:
     - (a) Periods for every analysis role, as today;
     - (b) RCA actions for readers without a period role (`canWritePeriods` or `canApproveRevisions` false), with Periods still listed second in the tab row (an escalation can still reach them through the plant's policy);
     - (c) hide Periods from them.
   - **Recommended: (b).**
   - Why: the first screenful must answer the reader's question (pla-sme U2, rca-sme U2). Under the default policy the queue never holds a period for a reliability or quality role, so farid opens on "Nothing waiting for you" every time, while his work (his RCA actions) is one tab away. (c) would hide a tab that a plant's own escalation roles can fill. It changes where the menu entry lands for some roles, so it is the owner's call.
   - Cost if wrong: farid clicks one tab; the rule is one function.
2. **Ask (owner): Where should a queue row open?**
   - Options:
     - (a) by the period's state: a submitted period (In review, or In review with changed inputs) opens **Review & close**, where the approval, the stop-coding gate and the deadlines are (the same section Pending approvals opens for a period review); a period still to prepare opens Reconciliation, as today;
     - (b) every row opens Reconciliation, as today;
     - (c) every row opens Review & close.
   - **Recommended: (a).**
   - Why: work actions sit where the decision is made (pla-sme U4). A reviewer's decision is on Review & close; today they land one tab away (the accountant e2e journey clicks "Review & close" after every row). A preparer's work starts with the reconciliation lines. It changes a drill destination.
   - Cost if wrong: one click on the period's tab row; the target is one helper.
3. **Ask (owner): My work and Pending approvals both carry period reviews. How should they meet?**
   - Options:
     - (a) a flat "Pending approvals ↗" link in the Periods card head, for readers who reach Pending approvals (`canReachApprovals`), and the help says that Pending approvals holds the decisions on other records too;
     - (b) a fourth tab "Approvals" listing what the reader can decide (the inbox with "Only what I can decide");
     - (c) nothing, as today.
   - **Recommended: (a).**
   - Why: Pending approvals already links here ("Period preparation & escalations"); a link back makes the pair navigable both ways. A tab would repeat a whole page (page 41) with its own filters and decisions. A new link is a new drill destination.
   - Cost if wrong: one link.
4. **Ask (owner): Should My work also list other kinds of personal work?**
   - Candidates: stops waiting for the reader's coding (event writers) or verification (stop verifiers), and evidence requests addressed to the reader inside investigations.
   - Options:
     - (a) not now: My work keeps its three queues, and the Periods help names where the other work lives (Event Hub for stops to code and verify, Pending approvals for other decisions);
     - (b) a fourth tab "Stops" of the reader's units, built from the Event Hub list's existing filters (not coded; coded and not verified, for verifiers);
     - (c) (b), plus evidence requests, which needs a new server list.
   - **Recommended: (a).**
   - Why: stop coding is unit work with no single owner. It has its own list with Code in one click (Event Hub, page 29, proposed now) and its own reminders. My work's queues are the reader's own items with due times. Evidence requests are not Tasks by an earlier decision (DECISIONS 2026-10-19 M5, "a later product decision if collectors need them in My work"). Adding a tab is a new capability.
   - Cost if wrong: operators and verifiers keep opening Event Hub from the sidebar; (b) can be added later from the event list's columns.

## Rulings

1. **Ruling: the header is the eyebrow "Daily operations" and the title "My work".**
   - Why: owner header rule; the eyebrow is the sidebar section.
   - Cost if wrong: one word.
2. **Ruling: the tabs become the shared tab row (`TAB_ROW_CLASSES`, `tabLinkClass`, `useSelectedInView`) as real links, named "My work tabs".**
   - Labels and order stay: Periods · RCA actions · Tasks (operators: RCA actions · Tasks).
   - `aria-current="page"` marks the current tab, and the test ids `my-work-tab-<key>` stay.
   - The reader's first tab keeps a bare `/my-queue`; the others carry `?tab=`.
   - A tab click adds a history entry, so Back returns to the previous tab, as on page 18.
   - At 390 the row scrolls inside itself (X2).
   - Why: design system §13 rule 7; one tab look app-wide (pages 10, 18, 19); the tabs are three distinct questions (periods, RCA actions, tasks).
   - Cost if wrong: tests change from the Radix tablist to links.
3. **Ruling: the foot strip reads "Next: RCA actions →" on Periods and "Next: Tasks →" on RCA actions. Tasks, the last tab, has none. Operators get "Next: Tasks →" on RCA actions.**
   - Why: shared rule for tabs (foot strip in work order).
   - Cost if wrong: one strip.
4. **Ruling: Periods is one framed card (`Section framed`) titled "Periods waiting for you" for screen readers only (`titleHidden`), because the tab names it.**
   - Its head holds the Pending approvals link (Ask 3) and the help button, last.
   - The three groups stay (UX audit §5.7), as h3 sub-headings inside the card, each with its own table (caption "Periods waiting for you: Overdue", and so on). They carry no counts.
   - Loading, error with Retry, and the empty message all show inside the same card, with no table header when empty.
   - Why: X20 (one card look, no nested frames); D10 (one help per card); defect 5 (a page count is not the queue's count, and the pager already says there is more).
   - Cost if wrong: the counts return as one prop.
5. **Ruling: the Overdue group's heading is the shared warning badge "Overdue" (tone, glyph and word), and its rows leave out their own Overdue badge. "Due today" and "Later" are plain h3 headings.**
   - A row lands in the Overdue group exactly when the server's overdue flag is set, so Overdue now shows once per page. Each table's caption carries the group for screen readers.
   - Why: each fact once (21 "Overdue" on the demo page); design system §13 rule 4 (state lives in a labelled badge); D17 (warning).
   - Cost if wrong: the badge returns to each row (`SlaBadges` without `omitOverdue`).
6. **Ruling: three columns from 640 px: To do · Period · Due. The Due cell is page 9's Due cell.**
   - Line 1: the current stage's due time in the short plant form ("14 Oct 14:30"; the year when it is not the current plant year), followed by Overdue outside the Overdue group.
   - Line 2: Waiting for data, Escalated to <role>, Rejected n×.
   - While waiting for data the cell shows no time, only "Waiting for data" ("paused" goes). The "Status" heading goes; every badge stays.
   - Why: one Due cell for period deadlines across Period accounting (page 9 ruling 14, UI review 9.2) and My work; defect 6.
   - Cost if wrong: the Status column returns.
7. **Ruling: the To do badge stays: "Prepare and submit", "Review and approve" (neutral: the kind of work). On an escalated row it names the role the period is escalated to.**
   - The escalated badge reads "Escalated to Manager (approver)" (info, from the row's `escalatedTo`), and that row's Due cell leaves out the same escalation badge.
   - A third-rejection escalation names no level, so its badge reads "Escalated to you" and the Due cell keeps "Rejected 3×".
   - A row the reader prepares or reviews while it is escalated to someone else keeps "Escalated to <role>" in Due.
   - Why: each fact once (two escalation badges on every demo row); tones as DECISIONS 2026-11-13 (escalation info, waiting and rejections neutral).
   - Cost if wrong: the words "Escalated to you" return (one label).
8. **Ruling: the Period cell reads "<unit> · 13 Oct · Morning" (short plant date via `formatShortDate`, the year when not current; the shift only for shift periods). It is the link to the period, underlined like page 18's Investigation link, and its click does not bubble.**
   - The row still opens the period by click and keyboard (`rowLabel` "Open the period unit200 · 13 Oct · Morning").
   - A row without its plan shows the Period as text, then "No approved plan covers this period · Plans ↗" (`NoPlanLink`), and does not open.
   - The "Open" column goes.
   - Why: owner rules (no duplicate actions; names, not a bare "Open"); defect 8.
   - Cost if wrong: an "Open" column returns.
9. **Ruling (with Ask 2 (a)): one helper, `queuePeriodHref(row)`, gives the link and the row their target.**
   - `in_review` / `stale` → `periodPath(planId, periodId, 'review')`;
   - otherwise → `periodPath(planId, periodId)`;
   - `null` without a plan.
   - Why: see Ask 2.
   - Cost if wrong: see Ask 2.
10. **Ruling: below 640 px each period is one stacked row (`StackedCell`): line 1 the Period link (strong); line 2 the To do badge; line 3 the Due line(s).** The `queue-row` and `queue-task` test ids stay on the stacked row. No sideways scroll at 390.
    - Why: X16; defect 7.
    - Cost if wrong: none.
11. **Ruling: the Periods help "About periods waiting for you" (eyebrow "My work") has these parts:**
    - What it shows: today's ⓘ sentence, word for word.
    - Groups: Overdue = past the current stage's due time; Due today = due on today's plant day; Later = due later, or waiting for data.
    - To do: each word, one line.
    - Due: the current stage's due time on the plant clock. While a period waits for data its deadlines pause, so it never turns overdue or escalates further.
    - Which periods: ended and not approved, the last two months (62 production days), in your units, covered by an approved plan; the others wait for a plan.
    - Who sees which: period writers prepare; revision approvers review others' submissions, never their own; escalations reach the roles the plant's reconciliation policy names. No plant values are written in the help.
    - Where a row leads: Ask 2.
    - Elsewhere: Ask 3 and Ask 4.
    - Data basis: "as of 13 Nov 10:42", from the page's `asOf`.
    - Why: D10; the hidden items above; page 16 review (no plant-specific values in help).
    - Cost if wrong: a long dialog.
12. **Ruling: RCA actions gets the band of the operator's own list (page 18).**
    - `PageBand` "Action filters" holds the Status select (`BandSelect`, unlabelled, accessible name "Status", options "To do (open or in progress)", "Done", "All", `sm:w-56`, test id `owner-action-status`).
    - The status is kept in the URL as `?status=done | all` beside `tab=rca-actions`; To do has no key.
    - Below 640 px the band folds into one summary button reading the status.
    - Why: band rule; scope in the URL (rca-sme D5); defect 9; one band for one list on both pages.
    - Cost if wrong: the select moves back into the card.
13. **Ruling: the RCA actions card is framed and titleless ("My RCA actions" for screen readers, because the tab names it). Its head holds "All my RCA actions ↗" (flat link with `ExitGlyph`, → `/rca?tab=actions&mine=true&status=all`) and the help button, last.**
    - The help is page 18's `myActionsHelp` with the eyebrow "My work", plus "Where a row leads: to its investigation's Recommendations & actions".
    - The footer link inside the list goes.
    - Why: X20; D10; defect 11 (the words say what the link opens).
    - Cost if wrong: one link label.
14. **Ruling: the RCA actions table leaves out the Owner column (`showOwner={false}`).** The rest of page 18's table stays.
    - Why: page 18 ruling 21 (every row is the reader's own); a constant column goes (owner text rule).
    - Cost if wrong: one prop.
15. **Ruling: My work's RCA actions tab and the operator's `/rca` "My RCA actions" (page 18) render one shared body: the band, the card and the list. `/rca` keeps its h1 and has no head link.** Neither page is merged or removed.
    - Why: no copies (shared pieces); both lists answer the same question, so they read the same.
    - Cost if wrong: none.
16. **Ruling: the Tasks card is framed, with the visible title "My open tasks" (it narrows the tab's "Tasks" to open and in-progress work). Its head holds "All my tasks ↗" (`ExitGlyph`) and the help "About my open tasks".**
    - The help parts: what it shows; page 27's columns without Assignee; "Completing a task" (open the task; page 27's sentence that a task carrying an investigation's action never completes the action); where "All my tasks" leads.
    - Page 27's table is unchanged.
    - Why: X20; D10; one help per card.
    - Cost if wrong: none.
17. **Ruling: each list shows its own empty text, through `Section framed`'s own-empty look; `MY_WORK_LOOK` goes from the page.**
    - Periods: "Nothing waiting for you · No ended period of the last two months needs your action."
    - RCA actions: "No open RCA actions." / "No done RCA actions." / "No RCA actions."
    - Tasks: "No open tasks · No open or in-progress task is assigned to you."
    - A failed request shows its error and Retry, never the empty text too.
    - Why: defect 3; design system §13 rule 12.
    - Cost if wrong: none.
18. **Ruling: one help button per card, all with the eyebrow "My work": "About periods waiting for you", "About my RCA actions", "About my open tasks". Sentence case, and no "server", "queue key" or code names.**
    - Why: D10; shared words rule.
    - Cost if wrong: none.
19. **Ruling (with Ask 1 (b)): the first tab is Periods when the reader can prepare or approve periods (`canWritePeriods || canApproveRevisions`), else RCA actions. Operators keep RCA actions.** An explicit `?tab=` always wins.
    - Why: see Ask 1.
    - Cost if wrong: see Ask 1.
20. **Ruling (with Ask 3 (a)): "Pending approvals ↗" is a flat link with `ExitGlyph` in the Periods card head, shown when `canReachApprovals`.** The help's "Elsewhere" says that Pending approvals lists period reviews among the decisions on other records.
    - Why: see Ask 3.
    - Cost if wrong: one link.
21. **Ruling: dates and times use the short plant form, with the zone named once by the shell.** Due "14 Oct 14:30"; period day "13 Oct"; RCA actions and tasks already read "12 Nov".
    - Why: owner date rule.
    - Cost if wrong: none.
22. **Ruling: the shared `ListPager` moves inside the Periods card, under the last group, unchanged.** RCA actions and Tasks keep their pagers inside their cards.
    - Why: X20 (the card holds its content).
    - Cost if wrong: none.
23. **Ruling: the role gates stay.** The route needs `canViewOperations`; Periods shows for analysis roles only; nothing on the page writes.
    - Why: rca-sme R2, pla-sme R3; nothing added.
    - Cost if wrong: none.
24. **Ruling: Periods and Tasks get no band, because they have no control.**
    - Why: a band holds scope and controls; an empty band is noise.
    - Cost if wrong: none.
25. **Ruling: shared changes reach their other callers, and are said once:**
    - `SlaBadges` gets an opt-in `omitEscalation` (no other caller passes it);
    - `myActionsHelp` gets an opt-in eyebrow and the "Where a row leads" part, which the operator's `/rca` also shows;
    - the operator screen's body is shared (ruling 15);
    - `task-help.ts` gets one new export.

    Files that lose their last caller stay until the owner says to delete them: `my-work-card.tsx`, `my-work-look.ts`, `owner-status-filter.tsx` and the list's `statusFilter` prop.
    - Why: owner rule "change everywhere and say so"; never delete files without asking.
    - Cost if wrong: the operator page gains one help line.
26. **Ruling (with Ask 4 (a)): no tab is added. The Periods help's "Elsewhere" part names Event Hub for stops to code and verify, and Pending approvals for other decisions.**
    - Why: see Ask 4.
    - Cost if wrong: see Ask 4.
