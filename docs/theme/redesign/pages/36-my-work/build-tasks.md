# Build tasks — page 36 (My work, `/my-queue`)

**Assumes the Recommended answer of every Ask** in `what-goes-what-stays.md`:
- Ask 1 (b): readers without a period role open on RCA actions;
- Ask 2 (a): a submitted period opens Review & close, a period to prepare opens Reconciliation;
- Ask 3 (a): "Pending approvals ↗" in the Periods card head;
- Ask 4 (a): no new tab, and the help names where stop coding and other decisions live.

With those answers, rulings 1–26 and the SME check (`sme-check.md`) are the build. If an Ask is answered otherwise:
- Ask 1 (a): drop `defaultTabFor`'s role branch (Periods first for every analysis role) and test "first tab by role". Ask 1 (c): also filter Periods out of `myWorkTabsFor` for readers without a period role.
- Ask 2 (b): `queuePeriodHref` returns `periodPath(planId, periodId)` for every row, and the test "row target" changes.
- Ask 3 (b) or (c): drop the head link of W4 and test "pending approvals link". (b) also needs its own proposal, a tab built on page 41's inbox.
- Ask 4 (b) or (c): its own proposal. (c) needs a server list of evidence requests by person.

Rules:
- Test first.
- Files ≤ 400 lines (hard stop 500), components ≤ 150 lines, functions ≤ 40 lines, ≤ 4 parameters.
- Tokens only; no hex, no px font sizes.
- Nothing added or removed beyond the rulings and the answered Asks. No file is deleted.
- No business number in the browser. The queue's due times, overdue flags, escalation levels, rejections and holds are the server's. The groups are the display grouping `groupQueueRows` already does (server overdue flag, then today's plant day). No count is shown.
- The three requests and their query keys stay as they are. URL keys: `?tab=` as today; RCA actions adds `?status=done | all` (To do has no key).
- Run Vitest from `D:/` (uppercase), by folder.
- Tick each task when its tests pass.

## Depends on

- **Shared pieces already built:**
  - layout: `PageHeader` `eyebrow`; `TAB_ROW_CLASSES` / `tabLinkClass` and `useSelectedInView` (pages 10, 18, 19); `PageFootStrip`; `PageBand` with `summary` (phone fold); `BandSelect` `widthClass`; `Section framed` with `help`, `titleHidden` and `actions` (its own-empty look: `FRAMED_LOOK`); `CardHelp`;
  - cells and badges: `StackedCell` (X16); `StatusBadge` + `toneIcon` / `StatusIcon`; `ExitGlyph`; `ListPager`; `formatShortDate` / `formatShortDateTime`; `useCalendarPreference`; `usePlantTimezone`;
  - period pieces: `NoPlanLink`; `SlaBadges` / `OverdueBadge`; `periodPath`;
  - page 18: `MyRcaActionsList`, `ActionQueueTable`, `OwnerActionsScreen`, `OWNER_STATUSES` / `OWNER_STATUS_LABELS` / `ownerStatusFromParams` / `ALL_MY_ACTIONS_PATH`, `myActionsHelp`;
  - page 27: `taskColumns`, `useTaskDates`, `task-help.ts`;
  - return links: `withReturnTo` / `useCurrentAddress`.
- **No other page waits on this one.** Page 37 (Month close) links "Open My work" (`/my-queue`), and Pending approvals (page 41) links "Period preparation & escalations". Both land on the reader's first tab (Ask 1).

## Files to change

| # | File | Lines now → est. | Change |
|---|---|---:|---|
| W1 | `src/features/month-close/my-work-tabs.ts` | 20 → ~50 | `MY_WORK_TABS` unchanged. New: `myWorkTabsFor({ canViewAnalysis })` (operators: no Periods); `defaultTabFor({ canViewAnalysis, hasPeriodRole })` → `'periods'` when both hold, else `'rca-actions'` (Ask 1, ruling 19); `myWorkTabOf(value, tabs, fallback)`; `myWorkHref(tab, first, extra?)` → `/my-queue` for the first tab, else `/my-queue?tab=<key>` plus `extra`; `nextTabOf(tabs, tab)` → the next tab or null (ruling 3). `myWorkSearchOf` stays for the old callers' tests or is replaced by `myWorkHref` (update its test) |
| W2 | `src/features/month-close/my-work-tab-row.tsx` (new) | — → ~35 | `MyWorkTabRow({ tabs, current, first })`: `<nav aria-label="My work tabs" className={TAB_ROW_CLASSES.nav}>` holding links with `tabLinkClass`, `aria-current="page"`, test ids `my-work-tab-<key>`, and `useSelectedInView` (ruling 2), like `RcaListTabs` |
| W3 | `src/features/month-close/my-queue-page.tsx` | 67 → ~70 | `PageHeader eyebrow="Daily operations" title="My work"` (ruling 1); `useCapabilities()` → `hasPeriodRole = canWritePeriods \|\| canApproveRevisions`; tabs, first tab and current tab from W1; `MyWorkTabRow`; the tab's body (W4, W9, W8); `PageFootStrip next={{ to: myWorkHref(next, first), label }}` when `nextTabOf` gives one (ruling 3). shadcn `Tabs`, `MyWorkCard`, `MY_WORK_LOOK` and `ReportLookContext` leave this file. `data-testid="my-queue"` stays |
| W4 | `src/features/month-close/my-periods-tab.tsx` | 120 → ~95 | `Section framed titleHidden title="Periods waiting for you"`. `actions`: "Pending approvals" + `ExitGlyph` → `/approvals` when `canReachApprovals` (Ask 3, ruling 20). `help={periodsHelp({ asOf })}`, with `asOf` from the current page's `asOf` in the short plant form. Inside: loading and error through the shared table states; empty `EmptyMessage` with today's `EMPTY` (no table); groups from `groupQueueRows`, each an `h3` (the Overdue heading is `OverdueBadge`, ruling 5) and a `DataTable` caption "Periods waiting for you: <title>", `pager="none"`, `onRowClick` → `queuePeriodHref`, `rowsHaveLink`, `rowLabel` "Open the period <text>"; then `ListPager label="Periods waiting for you pages"` (rulings 4, 22). No count; no "Open" column. Test ids `my-work-periods` (the section, through `attributes`) and `my-work-periods-empty` (the empty message) stay |
| W5 | `src/features/month-close/queue-columns.tsx` (new) | — → ~100 | `queueColumns({ wide, dateOpts, withYear, group })`. Wide: **To do** (`QueueTaskBadge`: neutral "Prepare and submit" / "Review and approve"; info + glyph `Escalated to ${roleLabel(escalatedTo)}`, or "Escalated to you" without a level, `data-testid="queue-task"` `data-task`) · **Period** (`QueuePeriodLink`: `queuePeriodText` as a `Link` to `queuePeriodHref` with `stopPropagation`, `data-testid="queue-row"` `data-period-id`; without a plan the text plus `NoPlanLink`) · **Due** (`QueueDueCell`: line 1 the short due time unless on hold, and `OverdueBadge` when `overdue` and `group !== 'overdue'`; line 2 `SlaBadges omitOverdue omitEscalation={task === 'escalated'}`). Narrow: one column of `StackedCell` (Period strong, To do, Due) with the same test ids (rulings 6–8, 10) |
| W6 | `src/features/month-close/model/queue-links.ts` (new) | — → ~35 | `queuePeriodHref(row)` → `null` without `planId`; `periodPath(planId, periodId, 'review')` when `workflowState` is `in_review` or `stale`; else `periodPath(planId, periodId)` (Ask 2, ruling 9). `queuePeriodText(row, dateOpts, withYear)` → "unit200 · 13 Oct · Morning" (`formatShortDate` of `localDate`; the shift only when named; `unitName ?? 'Unit'` as today). `queueTaskText(row)` (ruling 7) |
| W7 | `src/features/month-close/model/periods-help.ts` (new) | — → ~70 | `periodsHelp({ asOf })` → `CardHelpContent`, eyebrow "My work", title "About periods waiting for you". Parts: What it shows (`DEADLINES_INFO` text word for word, moved here as `QUEUE_INFO`), Groups, To do, Due, Which periods, Where a row leads, Elsewhere, Data basis "As of 13 Nov 10:42" (ruling 11) |
| W8 | `src/features/month-close/my-tasks-tab.tsx` | 57 → ~55 | `Section framed title="My open tasks"`, `attributes={{ 'data-testid': 'my-work-tasks' }}`. `actions`: "All my tasks" + `ExitGlyph` → `/tasks?mine=1`. `help={myOpenTasksHelp()}`. Table, request, `?back=` and `rowLabel` unchanged (ruling 16). `MyWorkCard` and `MY_WORK_LOOK` leave the file |
| W9 | `src/features/month-close/my-rca-actions-tab.tsx` (new) | — → ~35 | Reads `ownerStatusFromParams(params)`; `setStatus` writes `{ tab: 'rca-actions' (or nothing when it is the first tab), status }` with `replace`; renders `MyRcaActionsBody` with `headLink` "All my RCA actions" + `ExitGlyph` → `ALL_MY_ACTIONS_PATH` and `helpEyebrow="My work"` (rulings 12, 13) |
| W10 | `src/features/rca/actions/my-rca-actions-body.tsx` (new) | — → ~45 | `MyRcaActionsBody({ status, onStatus, headLink?, helpEyebrow? })`: `PageBand label="Action filters" summary={OWNER_STATUS_LABELS[status]}` with `BandSelect id="owner-action-status" label="Status" … widthClass="sm:w-56"`, then `Section framed titleHidden title="My RCA actions" actions={headLink} help={myActionsHelp({ eyebrow: helpEyebrow })}` around `MyRcaActionsList mine status limit={20} showAllLink={false} showOwner={false}` (rulings 12–15). Moved out of `OwnerActionsScreen`, not copied |
| W11 | `src/features/rca/actions/owner-actions-screen.tsx` | 32 → ~22 | Keeps its header ("Asset reliability", "My RCA actions") and its `?status=` handling; renders `MyRcaActionsBody` with no head link (ruling 15). Behaviour unchanged |
| W12 | `src/features/rca/model/list-help.ts` | 135 → ~142 | `myActionsHelp({ eyebrow = 'My RCA actions' } = {})`, plus a part "Where a row leads" ("To its investigation's Recommendations & actions."). Shared: the operator's `/rca` shows the new part too (ruling 25) |
| W13 | `src/features/tasks/model/task-help.ts` | 107 → ~130 | `myOpenTasksHelp()`, eyebrow "My work", title "About my open tasks". Parts: What it shows; Columns (`LIST_COLUMNS` without "Assignee", Status "Open or In progress"); Completing a task ("Open the task to complete it." + `NEVER_COMPLETES_ACTION`); All my tasks ("Opens Tasks with My tasks on, every status.") (ruling 16) |
| W14 | `src/features/plan-dashboard/sla/sla-badges.tsx` | 60 → ~64 | Opt-in `omitEscalation?: boolean`: leaves the "Escalated to <role>" badge out (no other caller passes it) (ruling 7) |

Every new or touched file stays under 150 lines; `list-help.ts` stays the largest, at ~142.

Not changed: `my-queue-groups.ts` (the grouping rule), `MyRcaActionsList`, `ActionQueueTable`, `taskColumns`, `QUEUE_TASK_LABELS`, `NoPlanLink`, every query hook, and the route.

## Tests to write first

**T1 — `src/features/month-close/page36-my-work.test.tsx`** (new; `MyQueuePage` at `/my-queue`, set up as `my-queue-page.test.tsx` with `stubV2Fetch` and `actAs`; `vi.setSystemTime('2026-11-13T07:12:00Z')`; plant zone Asia/Tehran)

Fixtures: queue rows as in `sample.html`:
- `per-1`: overdue, escalated, draft, `escalationLevel 2`, `escalatedTo 'manager_approver'`;
- `per-2`: overdue, escalated, in review;
- `per-3`: overdue, review, `escalatedTo 'production_accountant'`;
- `per-4`: due today, prepare;
- `per-5`: due today, review, `rejections 3`, `rejectionEscalated true`;
- `per-6`: later, on hold;
- `per-7`: later, `planId null`.

The list `asOf` is `2026-11-13T07:12:00Z`; one RCA action page and one task page.

- `header`: eyebrow "Daily operations" above h1 "My work".
- `tab row`:
  - a `navigation` named "My work tabs" holds links Periods (`/my-queue`), RCA actions (`/my-queue?tab=rca-actions`) and Tasks (`/my-queue?tab=tasks`);
  - the current one has `aria-current="page"`; there is no `tablist` role;
  - clicking "Tasks" moves the location to `?tab=tasks`.
- `foot strip`: Periods → link "Next: RCA actions →"; RCA actions → "Next: Tasks →"; Tasks → no "Next:" link.
- `periods card`:
  - one framed section whose screen-reader heading is "Periods waiting for you", and one button "About this card: Periods waiting for you";
  - level-3 headings "Due today" and "Later", and an Overdue heading holding a `StatusBadge` "Overdue" with `data-tone="warning"` and an svg;
  - no text matching `/\(\d+\)/` in any heading; no column header "Status"; no link named "Open".
- `overdue once`: inside the table "Periods waiting for you: Overdue" there is no `sla-overdue`, and the word "Overdue" appears once on the page.
- `escalation once`:
  - `per-1`'s `queue-task` reads "Escalated to Manager (approver)" with `data-tone="info"`, and its row has no `sla-escalated`;
  - `per-3`'s To do reads "Review and approve" (`data-tone="neutral"`), and its Due holds "Escalated to Production accountant";
  - `per-5`'s Due holds "Rejected 3×".
- `dates`:
  - `per-1`'s Period reads "unit200 · 13 Oct · Morning" and its Due "14 Oct 14:30"; no cell contains "(+";
  - `per-6`'s Due holds "Waiting for data" and no time, and no cell reads "paused".
- `row target (Ask 2)`:
  - the Period link of `per-2` (in review) has href `/plans/plan-1/periods/per-2/review`, and `per-1` (draft) `/plans/plan-1/periods/per-1`;
  - clicking `per-2`'s row navigates to `…/per-2/review`;
  - `per-7` has no Period link, shows "No approved plan covers this period" and the link "Plans" (`/planning`), and its row click does not navigate.
- `pending approvals (Ask 3)`: as `production_accountant`, a link "Pending approvals" (href `/approvals`) holding `[data-exit-glyph]` sits in the card head before the help button. As `viewer`, it is absent.
- `phone rows`:
  - with `matchMedia('(min-width: 640px)')` false, each queue table has one column;
  - `queue-row` count = 7, and each stacked cell holds the Period link, the `queue-task` badge and its Due text;
  - `document.documentElement.scrollWidth` is not asserted (jsdom); the screenshot check covers sideways scroll.
- `periods help`:
  - the dialog "About periods waiting for you" (eyebrow "My work") contains "Periods waiting for you, to prepare, to review, or escalated to your role, earliest due first. Deadlines follow the plant's reconciliation policy.", "Review & close", "Event Hub" and "As of 13 Nov 10:42";
  - no "server".
- `periods empty and error`:
  - an empty list → "Nothing waiting for you" inside the framed section, no `table`, and the help button present;
  - a failed list → "Retry" and no "Nothing waiting for you".
- `first tab by role (Ask 1)`:
  - `actAs('reliability_engineer')` at `/my-queue` → RCA actions is current, and the Periods link's href is `/my-queue?tab=periods`;
  - `actAs('quality_approver')` → the same;
  - `actAs('production_accountant')` and `actAs('production_engineer')` → Periods is current;
  - `actAs('operator')` → no Periods link, RCA actions current, foot strip "Next: Tasks →";
  - `?tab=periods` as `reliability_engineer` → Periods current.
- `rca actions band`:
  - a group "Action filters" holds a combobox "Status" reading "To do (open or in progress)", and there is no `label` element reading "Status";
  - choosing "Done" → location `?tab=rca-actions&status=done`, and the request has `status=done` and `mine=true`;
  - at `?tab=rca-actions&status=all` the combobox reads "All".
- `rca actions card`:
  - column headers Action · Investigation · Due · Status, with no "Owner";
  - a link "All my RCA actions" with href `/rca?tab=actions&mine=true&status=all` and `[data-exit-glyph]`, in the card head before "About this card: My RCA actions";
  - no `all-rca-actions-link`;
  - the dialog's eyebrow reads "My work", and it holds "Where a row leads".
- `rca empty`: no actions → "No open RCA actions." and no "No data for these dates" or "Try other dates or units". With `status=done` → "No done RCA actions.".
- `tasks card`:
  - heading "My open tasks"; a link "All my tasks" (`/tasks?mine=1`) with `[data-exit-glyph]`; the button "About this card: My open tasks";
  - no tasks → "No open or in-progress task is assigned to you." and no "No data for these dates".

**T2 — `src/features/month-close/model/queue-links.test.ts`** (new)
- `queuePeriodHref` for `none`, `draft`, `in_review`, `stale`, and `planId null`.
- `queuePeriodText` with a shift, without a shift (HDPE-TRAIN day: "HDPE Extruder 1 · 29 Oct"), and with a day in another plant year ("13 Oct 2025").
- `queueTaskText` for prepare, review, escalated with a level, and escalated by rejection.

**T3 — `src/features/month-close/my-work-tabs.test.ts`** (new; the tab-helper test moves out of `my-queue-page.test.tsx`)
- `myWorkTabsFor`: operators get no Periods.
- `defaultTabFor` for the four combinations.
- `myWorkTabOf` with an unknown value, and with a tab the reader does not have → the fallback.
- `myWorkHref`: the first tab gives a bare path; others give `?tab=`; `extra` appends `status`.
- `nextTabOf` at each position.

**T4 — `src/features/month-close/model/periods-help.test.ts`** (new)
- Parts in order: What it shows, Groups, To do, Due, Which periods, Where a row leads, Elsewhere, Data basis.
- The ⓘ sentence verbatim; "as of" only when `asOf` is given.
- No "server", "queue key", "policy version" or role codes (`manager_approver`).

**T5 — `src/features/plan-dashboard/sla/sla-badges.test.tsx`** (new, or the nearest SLA test)
- `omitEscalation` leaves out `sla-escalated` and keeps Overdue, Waiting for data and Rejected.
- Without it, unchanged.

**T6 — `src/features/rca/model/list-help.test.ts`** (extend)
- `myActionsHelp()` keeps the eyebrow "My RCA actions"; `myActionsHelp({ eyebrow: 'My work' })` sets it.
- Both end with "Where a row leads".

**T7 — `src/features/tasks/model/task-help.test.ts`** (extend)
- `myOpenTasksHelp()`: eyebrow "My work"; no term "Assignee"; holds "never completes the action" and "My tasks on"; no "server".

## Existing tests to update

| Test | Change |
|---|---|
| `src/features/month-close/my-queue-page.test.tsx` | Rewritten around the new structure, or folded into T1. The tab-helper case moves to T3; `fireEvent.mouseDown` on tabs → `fireEvent.click` on links; `data-state="active"` → `aria-current="page"`; table names "My reconciliation queue: Overdue" → "Periods waiting for you: Overdue"; heading `/Overdue\s*\(1\)/` → no count; "About the queue" → "About this card: Periods waiting for you"; link "Open" → the Period link; the RCA embed mock's `data-status-filter` assertion → the band and `?status=`. Kept: "QA P-0" (no-plan words and the Plans link), "QA re-test N9" (empty without a table header), the tasks request and `?back=` case, "every call is the queue" on Periods |
| `src/features/month-close/my-queue-groups.test.ts` | Unchanged; run it |
| `src/features/rca/pages/page18-rca-tabs.test.tsx` (operator screen, lines ~125–140) | Unchanged in its assertions: h1 "My RCA actions" in the header, the band with `owner-action-status`, "About this card: My RCA actions". Run it after W10 / W11. The help now has one more part |
| `src/features/rca/model/list-help.test.ts` | The operator help test: parts list gains "Where a row leads" (T6) |
| `src/features/rca/rca-u3-flows.test.tsx`, `rca-retest-round3.test.tsx` | `MyRcaActionsList`'s `statusFilter` and footer link are unchanged in the shared component; run them (no edit) |
| `src/features/tasks/page28-task-form.test.tsx`, `model/task-return.test.ts` | "Back to My work" unchanged; run them |
| `src/features/plan-dashboard/sla-flows.test.tsx`, `page9-*.test.tsx` | `SlaBadges` default unchanged; run them |
| `src/features/shell/app-sidebar.test.tsx`, `src/features/auth/page-names.test.ts` | Menu name and path unchanged; run them |
| `e2e/personas/hdpe-accounting-operations.spec.ts` (lines 19–37) | `queue-row` count = items and `queue-task` `data-task` stay. After the row click the URL is `/plans/<plan>/periods/<period>(/review)?$` (Ask 2: a submitted period lands on Review & close); the next `openPeriodSection(page, 'Review & close')` is then a no-op. Not run on the shared plant without the owner's go |
| `e2e/personas/hdpe-month-close-workspace.spec.ts` (line 52) | Page 37's link; unchanged here |

## Shared pieces reused (no copies)

- Layout: `PageHeader`, `TAB_ROW_CLASSES`, `tabLinkClass`, `useSelectedInView`, `PageFootStrip`, `PageBand`, `BandSelect`, `Section framed`, `CardHelp`.
- Tables and badges: `DataTable`, `StackedCell`, `ListPager`, `EmptyMessage`, `StatusBadge`, `toneIcon`, `StatusIcon`, `ExitGlyph`, `useMediaQuery`.
- Periods: `OverdueBadge`, `SlaBadges`, `NoPlanLink`, `periodPath`, `groupQueueRows`, `QUEUE_TASK_LABELS`, `roleLabel`.
- Dates: `formatShortDate`, `formatShortDateTime`, `useCalendarPreference`, `usePlantTimezone`.
- RCA and tasks: `MyRcaActionsList`, `OWNER_STATUSES` / `OWNER_STATUS_LABELS` / `ownerStatusFromParams` / `ALL_MY_ACTIONS_PATH`, `myActionsHelp`, `taskColumns`, `useTaskDates`.
- Return links and capabilities: `withReturnTo`, `useCurrentAddress`, `useCapabilities`.

Shared changes, said once (owner rule "change everywhere and say so"):
- `OwnerActionsScreen` renders the new shared `MyRcaActionsBody`: the operator's `/rca` looks and behaves the same, and its help gains "Where a row leads" (W12).
- `SlaBadges`: opt-in `omitEscalation` (no other caller).
- `task-help.ts`: a new export only.
- **Files left without a caller:** `month-close/my-work-card.tsx`, `month-close/my-work-look.ts`, `rca/actions/owner-status-filter.tsx`, and `MyRcaActionsList`'s `statusFilter` prop (its tests stay green). They are kept, and deleted only with the owner's go.

## Out of scope — needs the backend, another page or the owner (flagged, not built)

- **A way back from the period page to My work.** The period page reads its opener's navigation state from the event flow only. A `back` from My work belongs to page 10.
- **Queue totals.** v2 lists send no total, so the groups show no count; a count across pages would be a new server field.
- **Evidence requests by person** (Ask 4 (c)): a new server list.
- **The approvals inbox's link wording** "Period preparation & escalations" (page 41).
- **`unitName ?? 'Unit'`** for a period whose unit has no name (the join makes it rare): kept as today.
- **Task descriptions that still hold "Estimated cost"** (page 27 Ask 4 (c)): a data repair, only with the owner's go.
- **Records outside this folder** at the records step:
  - `word-changes.md`;
  - `changes-tracker.md`;
  - the `page-order.md` tick for page 36;
  - `plans/DECISIONS.md` (Ask 1 first tab by role; Ask 2 row target; Ask 3 link; Ask 4 not now);
  - the rca-sme `page-checks.md` line for My work (status now in the band and the URL).
- **Live captures and plant e2e.** On the :8071 preview. HDPE-TRAIN has nothing in any queue, so the filled states use the demo plant (the manager: 20 overdue escalated periods) or test data seeded only with the owner's go (CLAUDE.md; D13 covers seeding for UI checks).

## Close

- [ ] Lint, typecheck, build. Unit tests by folder: `month-close` (page 36, groups, tabs, links, help), `rca` (list-help, page 18 tabs, u3 flows, retest round 3), `tasks` (task-help, page 28, task-return), `plan-dashboard/sla` and `plan-dashboard` page 9, `shell`, `auth`.
- [ ] Screenshots on the :8071 preview:
  - HDPE-TRAIN as admin at 1440 / 1000 / 390, day and night, each tab;
  - reza, sara, leila, farid, neda and omid at 1440 on their first tab (farid and neda on RCA actions), and omid's RCA actions empty text;
  - the demo plant's manager: Periods at 1440 and 390 (stacked rows, the Overdue heading, "Escalated to Manager (approver)", "Pending approvals ↗"), and the three help dialogs.
  - No sideways scroll at 390.
- [ ] Records:

  | Where | Was | Now |
  |---|---|---|
  | Header | "My work" | eyebrow "Daily operations", title "My work" |
  | Tabs | boxed segmented control | the shared tab row (links) |
  | Periods cards | "Overdue (20)", "Due today (n)", "Later (n)" cards; ⓘ "About the queue" | one card; headings "Overdue" (badge), "Due today", "Later"; "?" "About this card: Periods waiting for you" |
  | Periods columns | To do · Period · Due · Status · Open | To do · Period · Due |
  | Escalated row | "Escalated to you" + "Escalated to Manager (approver)" | "Escalated to Manager (approver)" |
  | Period | "unit200 · 2026-10-13 · Morning" | "unit200 · 13 Oct · Morning" (link) |
  | Due | "2026-10-14 14:30 (+00:00 UTC)"; "paused" | "14 Oct 14:30"; "Waiting for data" badge only |
  | Review row opens | Reconciliation | Review & close |
  | RCA actions | label "Status" in the card; "All RCA actions"; Owner column | band select; "All my RCA actions ↗"; no Owner |
  | Tasks | "All my tasks" | "All my tasks ↗"; help "About my open tasks" |
  | Empty lists | "No data for these dates · Try other dates or units" | "No open RCA actions." / "No open or in-progress task is assigned to you." |
  | First tab | Periods for every analysis role | RCA actions for readers without a period role |

  - A `changes-tracker.md` entry; the `page-order.md` tick for page 36.
  - A local commit on `feat/forge-redesign`.
