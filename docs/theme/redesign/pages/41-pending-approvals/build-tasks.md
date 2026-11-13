# Build tasks — page 41 (Pending approvals, `/approvals`)

**Assumes the Recommended answer of every Ask** in `what-goes-what-stays.md`:
- Ask 41.1 (a): "Only what I can decide" is on by default; off is `?decidable=0`;
- Ask 42.2 (a), shared with page 42: the quick decision dialog shows What changes instead of the raw record dump.

With those answers, rulings 1–23 and the SME check (`sme-check.md`) are the build. If an Ask is answered otherwise:
- Ask 41.1 (b): the switch defaults off, with `?decidable=1` for on; `header-approvals.tsx` and `sidebar-link.tsx` link to `/approvals?decidable=1`; test "default switch" flips.
- Ask 41.1 (c): the switch stays off by default and leaves the URL; drop task A10 and test "switch in the URL".
- Ask 42.2 (b) or (c): the dialog keeps `ApprovalRecordDetails` (task A8 keeps today's body); test "dialog shows what changes" goes.

Rules:
- Test first.
- Files ≤ 400 lines (hard stop 500), components ≤ 150 lines, functions ≤ 40 lines, ≤ 4 parameters.
- Tokens only; no hex, no px font sizes.
- Nothing added or removed beyond the rulings and the answered Asks. No file is deleted.
- No business number in the browser. The rows, headlines, states, actions, reasons and order are the server's. The groups are today's display grouping (`groupApprovals`). Only the number of digits shown changes (`changeDigits`), never a value.
- The request and its keys stay as they are: `kind`, `decidable` ('true' or absent), cursor, 20 per page, 60 s refetch. URL keys: `?kind=` as today, plus `?decidable=0`.
- Run Vitest from `D:/` (uppercase), by folder.
- Tick each task when its tests pass.

## Depends on

- **Shared pieces already built:**
  - layout: `PageHeader` `eyebrow`; `PageBand` with `summary` (phone fold) and `end`; `BandSelect` with `widthClass` (`pla-analytics/components/band-select.tsx`); the band `Switch` of page 27 (`tasks/components/tasks-filter-bar.tsx`); `Section framed` with `titleHidden`, `help`, `attributes`; `CardHelp`;
  - tables and badges: `DataTable` (`onRowClick`, `rowLabel`, `rowsHaveLink`), `StackedCell`, `ListPager`, `EmptyMessage`, `StatusBadge` + `toneIcon`, `VersionStateBadge`, `WorkflowBadge`, `ExitGlyph`, `useMediaQuery`;
  - tone maps: `ADJUSTMENT_STATE_TONES`, `DISPOSITION_STATE_TONES`, `CHANGE_PROPOSAL_TONES`, `RCA_CASE_STATUS_TONES` (`ux-kit/labels/status-tones.ts`); page 37's month-close tones (`MONTH_CLOSE_STATE_TONES`) when page 37 is built, neutral until then;
  - dates and values: `formatShortDateTime`, `useCalendarPreference`, `usePlantTimezone`, `Quantity`, `useNumberFormat`;
  - return links: `withReturnTo`, `useCurrentAddress`.
- **Page 36** links here with "Pending approvals ↗" (`canReachApprovals`). This page links there with "My work ↗".
- **Page 42** shares `workspaceLinkOf`, `approvalStateBadge`, `approvalTitleText`, `ChangeValue` and the dialog. Build 41's shared helpers (A3–A6) first, then 42.

## Files to change

| # | File | Lines now → est. | Change |
|---|---|---:|---|
| A1 | `src/features/approvals/approval-inbox-page.tsx` | 99 → ~70 | `PageHeader eyebrow="Overview" title={pageNameOf('/approvals')}` (ruling 1). `useInboxParams()` (A10) gives `kind`, `decidable`, setters. Renders `ApprovalInboxBand` (A2), then `ApprovalInboxCard` (A7) with the inbox, `asOf` and the empty reason. `InboxFilters`, `EmptyInbox` and the free `ListPager` leave this file. `data-testid="approval-inbox"` stays on the page wrapper |
| A2 | `src/features/approvals/approval-inbox-band.tsx` (new) | — → ~70 | `PageBand label="Approvals scope" summary={…} testId="approval-band"`: `BandSelect id="approval-kind" label="Workflow"` over `''` + `APPROVAL_KINDS` ("All my approval roles" first), `widthClass="sm:w-64"`; the switch "Only what I can decide" (`id="approval-decidable"`); `Button variant="outline"` "Refresh", showing "Refreshing…" with `aria-busy` while `status.isRefreshing` (ruling 20). `end`: `Link to="/my-queue"` "My work" + `ExitGlyph` (ruling 3). The summary: the chosen option, plus " · Only what I can decide" when on (ruling 2) |
| A3 | `src/features/approvals/model/approval-titles.ts` (new) | — → ~45 | `approvalTitleText(title, dateOpts)`: first letter upper case; a leading `YYYY-MM-DD` becomes `formatShortDate` (the year when not current); a trailing " · " is dropped (ruling 9). `approvalRecordLine(item)`: "Version n", or "Revision n" for `period-review` / `finance-posting`, or `null` |
| A4 | `src/features/approvals/model/workspace-links.ts` (new) | — → ~60 | `workspaceLinkOf(item)` → `{ label, href } \| null`, using a label per kind (ruling 11). `null` when `reviewHref` starts with `/approvals/`; "My work" when it is `/my-queue`. `href` is always `item.reviewHref` |
| A5 | `src/features/approvals/approval-state-cell.tsx` | 13 → ~55 | Keeps `approvalStateText`. New `ApprovalStateBadge({ kind, state })` (ruling 7): `VersionStateBadge` for the nine version kinds and `plan`; `WorkflowBadge` for `period-review` (`in_review` / `stale`); `StatusBadge` with `toneOf(<map>, state)` + `toneIcon` for adjustment, disposition, change proposal, RCA closure and the month steps; neutral with `humanize(state)` for the rest. `data-testid="approval-state"`, `data-state` |
| A6 | `src/features/approvals/changes/change-format.ts` | 10 → ~35 | New `changeDigits(field)`: for `quantity` (and `number` with a unit), the plant's quantity digits (2), unless `before` and `after` would read the same at that count, then up to 4 (`fractionDigitsOf` of each side). `wordsOf` unchanged (ruling 14) |
| A7 | `src/features/approvals/approval-inbox-groups.tsx` | 51 → ~95 | Becomes `ApprovalInboxCard`. `Section framed titleHidden title="Records waiting for a decision" help={inboxHelp({ asOf })} attributes={{ 'data-testid': 'approval-groups' }}`. Inside it: loading and error through the shared table states; empty `EmptyMessage` "No pending approvals for your roles" with the reason of ruling 17 (no table). Groups come from `groupApprovals` (unchanged). Each group is an `h3` with the label and, when every row shares one state, `ApprovalStateBadge`; a `DataTable` follows (caption "Waiting for a decision: <label>", `pager="none"`, `onRowClick` → the approval link with `?back=`, `rowLabel` "Open the approval <title>", `data-testid="approval-group"` `data-kind`). Then `ListPager label="Pending approvals pages"` (ruling 5). `ReportLookContext` and `APPROVALS_LOOK` leave the file (ruling 19) |
| A8 | `src/features/approvals/approval-decision-dialog.tsx` | 52 → ~75 | Prop `showChanges?: boolean`. From a row it shows `ApprovalChangesPanel` (Ask 42.2), not `ApprovalRecordDetails`. Without it (page 42) it shows no record view. The record read stays, only for `approvalRecordChanged` (the stale guard). The head line reads "<workflow> · <unit or Plant-wide> · <record line>"; the raw summary goes. The stale line "This record changed since the list loaded. Refresh before deciding." gets a "Refresh" button that refetches the item and the record. `confirmDisabledReason`: "Enter a reason to <decision lower case>." while the reason is required and empty, or "Refresh the record first." while it changed. "Open full workspace" goes (the row and the page carry the named link) |
| A9 | `src/features/approvals/approval-decision-fields.tsx` | 15 → ~40 | Fields as today, at 40 px (no `compact`). For `production-plans` + `approve`: label "Approval reason (optional)" and the hint "Replaces the change reason in the history." while the plan version has no `approvalReason` field (page 34 Ask 34.1, D21). Other labels: "Reason" with the required marker, or "Reason (optional)" |
| A10 | `src/features/approvals/use-inbox-params.ts` (new) | — → ~40 | `useInboxParams()` → `{ kind, setKind, decidable, setDecidable }`. `kind` is today's `useKindParam` (moved, unchanged). `decidable` is `params.get('decidable') !== '0'` (Ask 41.1 (a)). A setter writes or deletes the key with `replace: true` (ruling 4) |
| A11 | `src/features/approvals/approval-inbox-columns.tsx` | 16 → ~70 | `approvalColumns({ wide, mixed, dateOpts })`. Wide: What needs approval (`RecordCell`) · Unit (`unitName ?? 'Plant-wide'`) · Created (`formatShortDateTime`, no zone) · State (only when `mixed`, `ApprovalStateBadge`) · Decide (`RowActions`). Widths 38 / 14 / 14 / 34, or 32 / 13 / 14 / 12 / 29 (ruling 8). Narrow: one `StackedCell` column: title link (strong), headline, "unit · created", state when mixed, action line `RowActions`, blocked reason (ruling 15) |
| A12 | `src/features/approvals/approval-row-cells.tsx` | 37 → ~65 | `RecordCell`: `Link` to `withReturnTo(approvalHref(item), current)` with the text `approvalTitleText`, underlined, `onClick` stopPropagation; `ChangeHeadline` below (ruling 9). `RowActions`: no "Review & decide" / "View". Quick decisions `ApprovalDecisionDialog showChanges` with outline `size="sm"` triggers; the positive ones first, then a gap, then retire / reject / return. Then `workspaceLinkOf` as a flat `Link` + `ExitGlyph` (no link when `null`). The blocked reason muted under the buttons (rulings 10, 11). Every click in the cell stops propagation |
| A13 | `src/features/approvals/model/inbox-help.ts` (new) | — → ~70 | `inboxHelp({ asOf })` → `CardHelpContent`, eyebrow "Pending approvals", title "About pending approvals". Parts: What it shows · Only what I can decide · Who sees what · Deciding in the list · Where a row leads · Elsewhere · Data basis ("As of 13 Nov 10:42", only with `asOf`) (ruling 16) |
| A14 | `src/features/approvals/changes/change-value.tsx` | 40 → ~45 | `null` → muted "Not set". `instant` → `PlantTime short` (no zone; the year when not current). `quantity` / `number` use `changeDigits(field)` (A6) (ruling 14). Shared with page 42 |
| A15 | `src/api/v2/queries/approvals.ts` | 39 → 39 | Unchanged. The page passes `decidable` from A10, so the default request carries `decidable=true` |

Every new or touched file stays under 150 lines.

Not changed: `approval-kinds.ts`, `approval-command.ts`, `approval-links.ts`, `approval-inbox-cache.ts`, `use-approval-record.ts`, `changes/change-headline.tsx` (beyond A14), the header and sidebar counts, the route.

## Tests to write first

**T1 — `src/features/approvals/page41-pending-approvals.test.tsx`** (new; `ApprovalInboxPage` at `/approvals`, set up as `approval-inbox.test.tsx`; `vi.setSystemTime('2026-11-13T07:12:00Z')`; plant zone Asia/Tehran)

Fixtures follow `sample.html`: five restatement postings, three change proposals (headlines "Attributed 35.00 → 63.00", "1.00 → 16.40", "15.00 → 56.0667" t), two duplicate stops (headline instants 2026-10-25T02:42Z and 06:00Z), one flow route draft with Approve and Retire, one own rate draft (`actions: approve disabled, retire open`), and a period-review pair (`in_review`, `stale`). The page `asOf` is `2026-11-13T07:12:00Z`.

- `header`: eyebrow "Overview" above h1 "Pending approvals".
- `band`:
  - a group "Approvals scope" holds a combobox "Workflow" reading "All my approval roles", a switch "Only what I can decide" (checked), a button "Refresh" and a link "My work" (href `/my-queue`) holding `[data-exit-glyph]`;
  - no `label` element reads "Workflow".
- `default switch (Ask 41.1)`:
  - the first request has `decidable=true`;
  - unchecking the switch → location `?decidable=0` and a request without `decidable`;
  - at `/approvals?decidable=0` the switch is unchecked.
- `kind in the URL`: choosing "Period change proposals" → `?kind=change-proposal` and a request with `kind=change-proposal`; the switch's key is kept.
- `one card`: one section whose screen-reader heading is "Records waiting for a decision"; one button "About this card: Records waiting for a decision"; level-3 headings "Restatement posting", "Period change proposal", "Duplicate stop review" in the server's order; no heading text matches `/\(\d+\)/`; the pager sits inside the section.
- `state once`:
  - "Restatement posting" carries a badge "Awaiting posting" (`approval-state`) beside its heading, and its table has no column header "State";
  - the period-review group has no heading badge, a "State" column, and badges "In review" (`data-tone="info"`) and "In review (inputs changed)" (`data-tone="warning"`, svg);
  - no text "Stale" anywhere.
- `title link`:
  - the flow route row's link reads "Alternate route" (server title "alternate route") with href `/approvals/flow-route/fr-1?back=%2Fapprovals`;
  - a posting reads "17 Oct · restatement 2";
  - a period-review title "2026-10-29 · " reads "29 Oct";
  - there is no link or button named "Review & decide" or "View";
  - clicking the row navigates to the approval page.
- `quick decisions`:
  - the flow route row holds buttons "Approve" and "Retire", neither with the primary class (`data-variant="outline"`), Approve before Retire;
  - as `manager_approver`, the author of the rate draft, with the switch off (`?decidable=0`), the rate row holds only "Retire" and the text "A different approver must decide your own request.".
- `workspace link`:
  - the posting rows hold a link "Review & close" (`/plans/…/review#restatement`), the proposals "Period history", the duplicates "Event", the flow route "Plant flow", each with `[data-exit-glyph]`;
  - a loss-accounting row whose `reviewHref` starts with `/approvals/` has none;
  - there is no "Open workspace".
- `dates and digits`: Created "18 Oct 19:39" (no "2026-", no "(+"); the headline "Attributed 15.00 t → 56.07 t" with `title="56.0667"`; duplicate stop headline "Start 25 Oct 06:12".
- `phone rows`: with `matchMedia('(min-width: 640px)')` false, each group table has one column; each stacked cell holds the title link, the headline, "HDPE Extruder 1 · 18 Oct 19:39" and the action line.
- `empty and error`:
  - no rows, switch on → "Nothing waits for your decision. Clear "Only what I can decide" to see requests others must decide." and no `table`;
  - switch off → "No record waits in your approval roles in this plant.";
  - switch off with `kind=fx-rate` → "No exchange rates wait in your approval roles." (the option's plural words, lower case);
  - neither empty text holds "User management";
  - a failed request → "Retry" and no empty text.
- `help`: the dialog "About pending approvals" (eyebrow "Pending approvals") contains "oldest first", "Self-approved (SuperAdmin)", "My work" and "As of 13 Nov 10:42", and no "server".
- `refreshing`: while the refetch is pending the button reads "Refreshing…" with `aria-busy="true"`.
- `dialog shows what changes (Ask 42.2)`: clicking the flow route's "Approve" opens an alertdialog holding `approval-changes` (data-mode `full`) and no "Current record details"; confirming posts `{ supersede: false }` to `/flow-routes/fr-1/approve` with an idempotency key; the row leaves the list.
- `reason required`: on a disposition row, "Reject" opens the dialog with "Reject" disabled and the text "Enter a reason to reject." beside it, until a reason is typed.

**T2 — `src/features/approvals/model/approval-titles.test.ts`** (new)
- "alternate route" → "Alternate route"; "2026-10-17 · restatement 2" → "17 Oct · restatement 2"; "2026-10-29 · " → "29 Oct"; "2025-12-30 · Morning" in plant year 2026 → "30 Dec 2025 · Morning"; a title without a date is unchanged apart from the capital.
- `approvalRecordLine`: version kinds "Version 1"; `period-review` "Revision 2"; `version: null` → `null`.

**T3 — `src/features/approvals/model/workspace-links.test.ts`** (new)
- One label per kind of `APPROVAL_KINDS` (26), none empty; `reviewHref` passed through; `/approvals/loss-accounting/x` → `null`; `/my-queue` → "My work".

**T4 — `src/features/approvals/changes/change-format.test.ts`** (new or extend)
- `changeDigits`: 15.00 → 56.0667 t gives 2; 28.004 → 28.006 t gives 3; a one-sided value gives 2; `number` without a unit keeps `fractionDigitsOf` (yield 0.985 → 3).

**T5 — `src/features/approvals/approval-state-cell.test.tsx`** (new)
- Each mapped kind gives its word and tone: `stale` → "In review (inputs changed)" warning; `closure_review` → "Closure review" warning; `proposed` (adjustment) info; `draft` (rate) neutral; `awaiting_posting` → "Awaiting posting" neutral.

**T6 — `src/features/approvals/model/inbox-help.test.ts`** (new)
- Parts in order; "As of" only with `asOf`; no "server", "kind", "scope" or role codes.

## Existing tests to update

| Test | Change |
|---|---|
| `src/features/approvals/approval-inbox.test.tsx` | `getByRole('link', { name: 'Open workspace' })` → the named link ("Profile"); `getByLabelText('Workflow')` → `getByRole('combobox', { name: 'Workflow' })`; "Review & decide Extruder HDPE" link → the title link only. The tests that click quick "Approve" / "Retire" keep working, but the dialog no longer shows "Current record details": wait for `approval-changes` (Ask 42.2). The decidable test changes: the default request carries `decidable=true`, and the empty text with the switch off is the new one. "states read in sentence case" → the heading badge. Kept: idempotency, removal from cached pages, the separation-of-duties retire case, the reason-required case, the failed decision, the stale guard (new words), SuperAdmin decisions, `?kind=` from the address, the command contracts |
| `src/api/v2/queries/approval-inbox-cache.test.ts` | Unchanged; run it |
| `src/features/shell/header-approvals.test.tsx`, `app-sidebar.test.tsx`, `responsive-shell.test.tsx` | Link `/approvals` and the count unchanged; run them |
| `src/features/auth/page-names.test.ts`, `navigation-items.test.ts` | Name and path unchanged; run them |
| `src/features/approvals/approval-detail.test.tsx` | Page 42 rewrites it. A14 changes the values it reads: "28.00 t/h" stays; absent values read "Not set" |
| `e2e/marun-hdpe-tiers-readonly.spec.ts` (lines 96–99) | `approval-inbox` test id kept; no change. Not run on the shared plant without the owner's go |

## Shared pieces reused (no copies)

- Layout: `PageHeader`, `PageBand`, `BandSelect`, `Switch` (as page 27's band), `Section framed`, `CardHelp`.
- Tables and badges: `DataTable`, `StackedCell`, `ListPager`, `EmptyMessage`, `StatusBadge`, `toneIcon`, `toneOf`, `VersionStateBadge`, `WorkflowBadge`, `ExitGlyph`, `useMediaQuery`.
- Values: `Quantity`, `PlantTime short`, `formatShortDate`, `formatShortDateTime`, `useCalendarPreference`, `useNumberFormat`, `humanize`.
- Approvals: `groupApprovals`, `approvalHref`, `ApprovalDecisionDialog`, `ApprovalChangesPanel`, `ChangeHeadline`, `useApprovalInbox`, `useApprovalDecision`.
- Return links: `withReturnTo`, `useCurrentAddress`.

Shared changes, said once (owner rule "change everywhere and say so"):
- `ChangeValue` and `change-format.ts` (A6, A14): page 42's change table reads the same digits, short dates and "Not set".
- `ApprovalDecisionDialog` (A8, A9): page 42's decisions lose the record dump, and gain the plan reason hint and the disabled reasons.
- `approval-state-cell.tsx`, `workspace-links.ts`, `approval-titles.ts`: page 42's band uses them.
- **Files left without a caller:** none on this page (`ApprovalRecordDetails` keeps page 42's caller until page 42 is built). `pendingApprovalsHref` keeps no product caller, as today.

## Out of scope — needs the backend, another page or the owner (flagged, not built)

- **Server titles** (`approval-workflows.ts`, `approval-catalog.ts`; wording only, no contract change):
  - lower-case titles (`r.routeRole || ' route'`, `r.rateKind || ' rate'`, …);
  - a period review on a day period ends in " · " (`concat(p.localDate, ' · ', p.shiftName)`);
  - "Approved-period change" and "Suggested duplicate stop" never name their period or stop;
  - the production day sits inside the title, so the browser reads it out of the text (A3). An additive `target.localDate` would end that.
- **Server summaries with ids or raw JSON** (shown on page 42 only today): flow route ("To unit <uuid>"), profile and demand status ("Product <uuid>"), unit impact rule ("Asset <uuid>"), valuation policy and source priority (`r.body::text`), source status rules (`r.statuses::text`), period review (the stale code, page 10 X21).
- **Loss accounting's `reviewHref`** points to the approval page itself; the plant settings card (`/settings`, "Loss accounting") is its real page.
- **The plan link** `/planning/plans/:id#plan-version-<n>` could open `?version=<n>` (page 34 Ask 34.3, approved); a backend string change left here by page 34.
- **A flow route's second unit** name is not sent; the Unit column shows the source unit only.
- **The plan approval reason field** (page 34 Ask 34.1, D21): until the server stores `approvalReason`, the dialog's hint stays (A9).
- **kamran's finance rows**: no finance approver capture; the filled finance states are proven by tests. Live checks use test data only with the owner's go (CLAUDE.md).
- **Records outside this folder** at the records step:
  - `word-changes.md`;
  - `changes-tracker.md`;
  - the `page-order.md` tick for page 41;
  - `plans/DECISIONS.md` (Ask 41.1, the default switch; the workspace link names).

## Close

- [ ] Lint, typecheck, build. Unit tests by folder: `approvals` (page 41, titles, workspace links, change format, state cell, inbox help, inbox, detail), `api/v2/queries` (inbox cache), `shell`, `auth`.
- [ ] Screenshots on the :8071 preview:
  - HDPE-TRAIN as admin at 1440 / 1000 / 390, day and night;
  - reza, sara, leila, farid, neda and omid at 1440 (neda: the empty text with the switch on);
  - the demo plant's manager at 1440 and 390 (the flow route row with Approve and Retire), the quick decision dialog, and the help dialog.
  - No sideways scroll at 390.
- [ ] Records:

  | Where | Was | Now |
  |---|---|---|
  | Header | "Pending approvals" | eyebrow "Overview", title "Pending approvals" |
  | Filters | label "Workflow" + select; checkbox; Refresh; "Period preparation & escalations" | the band: select "All my approval roles", switch, Refresh; "My work ↗" |
  | Default | all records | "Only what I can decide" on |
  | Groups | one card per group, "Restatement posting (5)" | one card; h3 "Restatement posting" + "Awaiting posting" badge |
  | State | grey badge per row; "Stale" | once per group, or a column when mixed; "In review (inputs changed)" |
  | Row actions | "Review & decide" / "View", quick decisions, "Open workspace" | title link; outline quick decisions; "Profile ↗", "Review & close ↗", … |
  | Created | "2026-10-18 19:39" | "18 Oct 19:39" |
  | Headline | "15.00 t → 56.0667 t"; "(+03:30 Asia/Tehran)" | "15.00 t → 56.07 t"; no zone |
  | Empty | "… check your plant selection and assigned roles in User management." | "No record waits in your approval roles in this plant." |
  | Dialog | "Current record details"; "Open full workspace" | What changes |

  - A `changes-tracker.md` entry; the `page-order.md` tick for page 41.
  - A local commit on `feat/forge-redesign`.
