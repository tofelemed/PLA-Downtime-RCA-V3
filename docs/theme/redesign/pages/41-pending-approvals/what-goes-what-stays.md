# Page 41 — Pending approvals (`/approvals`): what goes, what stays

Proposal, 2026-11-13. **Propose and STOP:** the owner said "Overview 39–42, then the rest" (13 Nov 2026, D21). Overview is outside the standing approval D12, so every owner-level choice is an **Ask** with a Recommended answer (list at the end). My own layout and wording calls are **Rulings**. Nothing is built.

- Sample: `sample.html`, with:
  - `?role=admin | reza | sara | leila | farid | neda | omid` (HDPE-TRAIN as captured);
  - `&plant=demo` (the demo plant's manager: one plant flow route);
  - `&decidable=0` (the switch off), `&kind=change-proposal` (one workflow chosen);
  - `&state=empty | error`, `&dialog=approve` (the quick decision dialog), `&help=1`, `&w=390` (phone width), `&theme=night`.
- SME & functional check: `sme-check.md` (pla-sme).
- Build list: `build-tasks.md`.
- The approval page itself (`/approvals/:kind/:id`) is page 42. Its Ask 42.2 also covers this page's quick decision dialog.

Figures, from the before captures (`evidence/pages/41-pending-approvals/before/`, `evidence/pages-demo/41-pending-approvals/before-demo/`):
- **admin (SuperAdmin), 10 rows in three groups:**
  - Restatement posting (5): "2026-10-17 · restatement 2", "… 3", "… 4", "2026-10-28 · restatement 2" and "2026-10-29 · restatement 2", HDPE Extruder 1, created 18–29 Oct, "Awaiting posting";
  - Period change proposal (3): "Approved-period change" with "Attributed 35.00 t → 63.00 t", "1.00 t → 16.40 t" and "15.00 t → 56.0667 t", created 19 Oct 19:58, "Open";
  - Duplicate stop review (2): "Suggested duplicate stop" with "Start 2026-10-25 06:12 (+03:30 Asia/Tehran)" and "… 09:30 …", created 26 Oct 15:33, "Suggested".
- **The other roles:**
  - reza: the change proposals and the duplicate stops (5);
  - sara: the change proposals (3);
  - leila, farid and omid: the duplicate stops (2);
  - neda: "No pending approvals for your roles".
- **Header counts:** admin 10, reza 5, sara 3, leila, farid and omid 2, neda none.
- **Demo plant, signed in as the manager approver:** one "Plant flow route" row, "alternate route" with "Yield factor 0.98", unit100, created 12 Nov 07:54, "Draft", with Review & decide, Approve, Retire and Open workspace.

The sample uses these rows, marked **illustrative**. No figure was read from the app or the API for this proposal.

## What is there today (code)

Code:
- the route `src/app/routes/production-planning.tsx` (`/approvals`, lazy `ApprovalInboxPage`, no `requires`); the sidebar `src/features/auth/navigation-items.ts` ("Pending approvals", section Overview, capability `canReachApprovals` = `APPROVAL_DECIDERS` and not read-only);
- `src/features/approvals/approval-inbox-page.tsx`: `InboxFilters`, `EmptyInbox`, `useKindParam`, `ApprovalInboxScreen`;
- `approval-inbox-groups.tsx`: `groupApprovals`, `APPROVALS_LOOK`, `ApprovalInboxGroups`;
- `approval-inbox-columns.tsx` (`approvalColumns`), `approval-row-cells.tsx` (`RowActions`, `RecordCell`), `approval-state-cell.tsx` (`approvalStateText`, `ApprovalStateCell`);
- `approval-kinds.ts` (`APPROVAL_KINDS`: 26 workflows), `approval-links.ts` (`approvalHref`; `pendingApprovalsHref`, which no product code calls any more);
- `approval-decision-dialog.tsx`, `approval-decision-fields.tsx`, `approval-command.ts` (the quick decisions; shared with page 42);
- `changes/change-headline.tsx`, `change-value.tsx`, `change-format.ts`;
- `src/api/v2/queries/approvals.ts`: `useApprovalInbox` (keyset pages of 20, refetched every 60 s), `useApprovalDecision`; `approval-inbox-cache.ts` (`removeDecidedApproval`);
- shell: `features/shell/header-approvals.tsx` and `sidebar-link.tsx`. Both show the count of the **decidable** first page (`usePendingApprovalsCount` → `useApprovalInbox(undefined, true)`, "N" / "N+") and link to `/approvals`.

Server (`server/pro-act-backend/src/v2/approvals/`):
- `GET /v2/approval-inbox?kind=&decidable=&cursor=&limit=` returns pending records of the caller's approval roles, at the record's unit (`approval-scope.ts`; a flow route needs both units), oldest first, as keyset pages, with `asOf`;
- each row carries:
  - `actions` (with the separation-of-duties `disabledReason`), `canDecide` and `decisionBlockedReason`;
  - a one-line `headline`, computed in one batch per kind (none for period review and restatement posting);
  - `reviewHref`, the exact place on the record's own page;
- the 26 kinds are defined in `approval-catalog.ts` (nine versioned master-data kinds) and `approval-workflows.ts` (seventeen workflow kinds).

| Region | Controls and content |
|---|---|
| Header | h1 "Pending approvals"; no eyebrow |
| Filter row | Label "Workflow" above a native select: "All my approval roles" and the 26 workflows (plural names), in `?kind=`. A checkbox "Only what I can decide", kept in component state and off by default. "Refresh" (outline; disabled while refreshing). A link button "Period preparation & escalations" → `/my-queue` |
| Groups | One bordered card per workflow on the loaded page, in the order their oldest record waits. h2 "<workflow> (n)", where n counts that group's rows **on this page**. Then a compact table, caption "Pending <workflow>", with fixed widths: **What needs approval** (32 %: the title as a link to the approval page, the headline below it, e.g. "Rate 28 → 29 t/h") · **Unit** (13 %: name or "Plant-wide") · **Created** (14 %: "2026-10-18 19:39", plant time without the zone) · **State** (12 %: a grey badge with the humanized state, e.g. "Awaiting posting", "Open", "Suggested", "Draft", "Stale") · **Decide** (29 %: "Review & decide" filled, or "View" outline when the reader cannot decide; each open quick decision (Approve filled; Retire, Reject, Return outline; Approve & activate filled), which opens a confirm dialog; "Open workspace" (ghost) → `reviewHref`; the blocked reason under the buttons) |
| Quick decision dialog | Title "<decision>: <title>". It shows: "<workflow> · <unit> · <state> · version n"; the raw summary; "Current record details" (a raw dump of the record read, inside a scroll box); "This record changed. Close this dialog and refresh the inbox before deciding."; "Open full workspace"; the supersede checkbox; the reason field; the refusal |
| Pager | The shared `ListPager` below the groups, outside any card |
| Empty | A bordered box: "No pending approvals for your roles" and "There are no matching records in your approval scope. Try another workflow or check your plant selection and assigned roles in User management." With the checkbox on: "Nothing waits for your decision. Clear "Only what I can decide" to see requests others must decide." |
| Loading, error | The shared `DataState` (skeleton; error with Retry) |
| Foot strip | None |

Seen in the before captures:
- **1440, day and night:** the labelled filter row, then three group cards. Each row has a filled "Review & decide" and a text "Open workspace", and every State badge is grey.
- **390:** the filters wrap; each table scrolls sideways inside its card, with State and Decide out of view, and Created breaks over three lines ("2026- / 10-18 / 19:39").
- **Demo plant at 1440:** one row with four buttons, two of them filled (Review & decide, Approve).
- **The page itself:** no sideways scroll (`notes.json`).

### By role (code read; the captures confirm the rows)

| Persona (role) | Workflows the server lists to them | HDPE-TRAIN today |
|---|---|---|
| admin (SuperAdmin) | every kind; may decide its own requests (owner 2026-10-16), recorded as "Self-approved (SuperAdmin)" | 10 rows |
| reza (manager_approver) | plans, every master-data version except valuation rates, FX and demand statuses; actuals adjustments; rule activations; loss accounting; period reviews; change proposals; RCA closures; month materiality; duplicate stops (as an event writer) | 5 rows |
| sara (production_accountant) | source priority, source status rules, loss accounting, period reviews, change proposals, month materiality | 3 rows |
| leila (production_engineer) | duplicate stops (event writer) | 2 rows |
| farid (reliability_engineer) | duplicate stops (event writer) | 2 rows |
| neda (quality_approver) | quality dispositions | empty |
| omid (operator) | duplicate stops (event writer); no money on any of them | 2 rows |
| kamran (finance_approver; not captured) | valuation rates, FX, demand statuses, valuation policies, restatement postings, month finance sign-off and lock, month materiality | — |

- Who decides is the server's: the row's actions and reasons. The page itself writes only through the quick decisions.
- Money appears only in change-proposal and finance headlines, which only money roles see. Operators see duplicate stops only.
- Plants: HDPE-TRAIN (declared, Asia/Tehran) and the demo plant (computed, UTC, "Plant timezone unknown — times in UTC" in the header) read alike.

### Items hidden today

- Who requested each record, and the approval roles (only on page 42).
- The order (oldest first, by when the record was created), the page size (20), the refresh every minute, and the list's "as of" time (sent, not shown).
- That the groups and their counts cover only the loaded page.
- That the header and sidebar count only what the reader can decide, while the page opens on every record of the reader's roles (Ask 41.1).
- Which records are in scope: the reader's roles at the record's unit (both units for a flow route); for month materiality, the policy's reviewer roles; RCA closures for manager approvers only.
- That a SuperAdmin may decide its own requests (only on page 42).
- The record's summary (only on page 42).

### Repetitive text

- The State badge, constant in every group: "Awaiting posting" ×5, "Open" ×3, "Suggested" ×2, "Draft" ×1.
- "Review & decide" and the underlined title open the same page on every row.
- "Open workspace" on every row; the dialog says "Open full workspace" and page 42 "Open in workspace": three names for one link.
- "(+03:30 Asia/Tehran)" in each duplicate-stop headline, while the shell names the zone.
- The group count "(5)", which repeats the rows below it and covers only one page.

### Defects found while reading

1. The header has no eyebrow (shared rule).
2. The filters are a labelled native select and a checkbox, not the band (band rule: unlabelled, named by options, fixed widths, phone sheet).
3. The group counts are browser counts of one loaded page (owner rule: each fact once; pla-sme invariant 2).
4. Two links per row to the same page ("Review & decide" and the title); the owner rule says no duplicate actions.
5. Up to four buttons per row, two of them filled (design system §13 rule 7: one primary per panel; a table of filled buttons has twenty).
6. Three names for the workspace link, and "Open workspace" names no page. For loss accounting the server's link is the approval page itself (`approval-workflows.ts`: `'/approvals/loss-accounting/' || r.id`), so the link goes nowhere new.
7. The State column is constant inside every group. It reads "Stale" for a period revision whose inputs changed, where the app's one word is "In review (inputs changed)" (DECISIONS 2026-10-18, `GRID_WORKFLOW_LABELS`). Every badge is grey, whatever the state (design system §13 rule 5).
8. Dates in the entry format ("2026-10-18 19:39"), and the zone repeated in headlines (owner date rule).
9. One headline mixes digits: "15.00 t → 56.0667 t" (D16: two-decimal tonnes).
10. Titles as the server builds them:
    - lower case ("alternate route", "sustained rate");
    - the entry date ("2026-10-17 · restatement 2");
    - a period review on a day period ends in " · " (`concat(p.localDate, ' · ', p.shiftName)` with no shift; code read);
    - "Approved-period change" and "Suggested duplicate stop" never say which period or stop (backend wording, flagged).
11. At 390 every table scrolls sideways and hides State and Decide (X16).
12. The pager sits outside any card; each group is its own card with no help (X20, D10).
13. "Only what I can decide" is not in the URL and is off by default, while both counts that lead here count only decidable records (Ask 41.1).
14. "Period preparation & escalations" names work that the page it opens does not always hold: omid has no Periods tab in My work, and farid and neda open My work on RCA actions (My work Ask 36.1).
15. The empty text sends approvers to User management, which none of them can open.
16. "Refresh" turns disabled with no reason while it refreshes.
17. The quick decision dialog shows a raw dump of the record: ids, internal key names, "—" (Ask 42.2).
18. The groups use the Reports look context (`ReportLookContext`). It is harmless today, because a table only renders with rows, but it is the setting that leaked the Reports empty text onto My work (brief, page 40).

## What goes

| # | Thing | Where its content goes |
|---|---|---|
| 3 | The group counts "(n)" | Nowhere: they count one loaded page; the pager says when there is more (ruling 5) |
| 4 | "Review & decide" / "View" | The title link and the row open the approval page (ruling 9) |
| 7 | The State column, where constant in the group | The group heading, as one status badge (ruling 6) |
| 8 | "(+03:30 Asia/Tehran)" in headlines | The shell's zone, named once (ruling 13) |
| 2 | The label "Workflow" above the select | The select is named by its options; its accessible name stays "Workflow" (ruling 2) |
| 17 | The raw record dump in the quick decision dialog | What changes, the server's named fields (Ask 42.2) |
| 18 | `ReportLookContext` on the groups | The framed card's own look (ruling 19) |

## What moves or changes look

| # | Thing | From → to |
|---|---|---|
| 1 | Header | h1 → eyebrow "Overview" + "Pending approvals" (ruling 1) |
| 2 | Filters | Labelled row → the band: workflow select, the switch, Refresh; "My work ↗" at the far end; one summary button below 640 px (rulings 2, 3) |
| 3 | Default of "Only what I can decide" | Off, in component state → on, in the URL, so the page opens on what the header counts (**Ask 41.1**, ruling 4) |
| 4 | Groups | One card per group → one framed card with the groups as sub-headings, one help, and the pager inside (ruling 5) |
| 5 | State | A grey badge per row → one badge in the group heading from the app's tone maps; a column only where the states differ (rulings 6, 7) |
| 6 | Title | Server text → sentence case, short plant date, no trailing separator; the link to the approval page (ruling 9) |
| 7 | Decide cell | Filled buttons → small outline quick decisions, the destructive ones after a gap, then the record's page named (rulings 10, 11) |
| 8 | Workspace link | "Open workspace" → the destination's name with ↗ ("Profile ↗", "Review & close ↗", "Month close ↗", …); none for loss accounting (ruling 11) |
| 9 | Created | "2026-10-18 19:39" → "18 Oct 19:39" (ruling 13) |
| 10 | Headline values | Mixed digits and the zone → one digit count per change and no zone; "Not set" for an absent side (ruling 14) |
| 11 | Phones | Sideways tables → stacked rows with every fact and the decisions (ruling 15) |
| 12 | "Period preparation & escalations" | → "My work ↗" (ruling 3) |
| 13 | Empty text | Points to User management → the reason only (ruling 17) |
| 14 | Return from the approval page | Bare `/approvals` → the inbox as it was left (ruling 18) |

## What stays

- The route `/approvals`, the menu entry, its name, section and gate (`canReachApprovals`), the page width (wide), the plant prompt "Choose a plant to see pending approvals.", and the header and sidebar counts (page 0).
- The one request and its keys (`kind`, `decidable`, keyset cursor, 20 per page, refetch every 60 s), the server's order and role / scope filtering, and `?kind=` in the URL, where an unknown kind reads as all.
- The 26 workflows in the select, in today's order and words, and "All my approval roles".
- Grouping by workflow in the order the oldest record waits, with the server's group label.
- Every fact of every row:
  - the title and its headline;
  - the unit or "Plant-wide";
  - the created time and the state;
  - the blocked reason ("A different approver must decide your own request.", and each workflow's own reason).
- Every quick decision the server opens (Approve, Retire, Reject, Return to author, Approve & activate), with:
  - its dialog, the supersede choice and the reason rules (required for Reject, Return and rules);
  - the stale-record guard, the idempotency key and the refusal shown in the dialog;
  - the row leaving every cached page at once (2026-10-17 rule).
- The workspace link of every row, at today's exact place (`reviewHref` with its anchor).
- Loading, error with Retry, and both empty texts' facts. The empty state shows no table header.
- Refresh.
- The test ids read by tests and e2e: `approval-inbox`, `approval-groups`, `approval-group` with `data-kind`, `approval-headline`.

## Asks for the owner (Recommended answers marked)

1. **Ask (owner): Which records should the page open on?** The header and sidebar count only what the reader can decide (DECISIONS 2026-10-19), while the page opens on every record of the reader's roles, including their own requests, which a different approver must decide.
   - Options:
     - (a) open on "Only what I can decide" (switch on, no URL key); switching it off shows every record of the reader's roles, kept in the URL as `?decidable=0`;
     - (b) keep "all" as the default, with the switch in the URL, and the header count opens `/approvals?decidable=1`;
     - (c) as today.
   - **Recommended: (a).**
   - Why:
     - the count a reader clicks must be the list they get (pla-sme D4: the target's total matches the source);
     - an inbox answers "what waits for my decision";
     - one's own requests stay one switch away, and the switch's empty text already says so;
     - with (b) the sidebar entry, whose accessible name carries the same count, would still open a different list.
   - It changes the page's default view, so it is the owner's call.
   - Cost if wrong: a reader looking for their own waiting requests turns the switch off once.
2. **Ask 42.2 (shared with page 42): the raw record dump in the quick decision dialog.** See page 42. The Recommended answer shows What changes in the dialog instead of the dump.

## Rulings

1. **Ruling: the header is the eyebrow "Overview" and the title "Pending approvals".**
   - Why: owner header rule; the eyebrow is the sidebar section.
   - Cost if wrong: one word.
2. **Ruling: the filters become the page's band (`PageBand label="Approvals scope"`), on one line at 1440 and 1000:**
   - the workflow select (`BandSelect id="approval-kind"`, unlabelled, accessible name "Workflow", options "All my approval roles" and the 26 workflows in today's order, `widthClass="sm:w-64"`);
   - the switch "Only what I can decide" (visible words, as page 27's band switches);
   - "Refresh" (outline);
   - at the far end, "My work ↗" (ruling 3).

   Below 640 px the band folds into one summary button, "All my approval roles · Only what I can decide" (the switch's words only when on), which opens the controls in a sheet.
   - Why: band rule (scope once, before the rows; dropdowns named by their options); X2 (phone fold); page 13.2 (fixed widths).
   - Cost if wrong: test selectors move from the label to the accessible name.
3. **Ruling: "Period preparation & escalations" becomes the flat link "My work ↗" (`ExitGlyph`), still → `/my-queue`, which opens the reader's first tab (My work Ask 36.1).**
   - The help's "Elsewhere" says that My work holds the periods to prepare and the escalations.
   - My work's Periods card links back with "Pending approvals ↗" (Ask 36.3), so the two pages name each other.
   - Why: names, not a description of work the target may not hold (omid has no Periods tab); consistency with page 36; links sit at the band's far end with ↗.
   - Cost if wrong: one label.
4. **Ruling (with Ask 41.1 (a)): the switch is on by default and lives in the URL. Off is `?decidable=0`, on has no key; the workflow stays `?kind=`.** A change of either replaces the history entry (as `?kind=` does today), and the pager returns to the first page.
   - Why: see Ask 41.1; scope in the URL (a reload or a shared link keeps it).
   - Cost if wrong: see Ask 41.1.
5. **Ruling: one framed card (`Section framed titleHidden title="Records waiting for a decision"`, because the h1 names the page).**
   - The groups sit inside it as h3 sub-headings, each with its own table (caption "Waiting for a decision: <workflow>"). Groups keep today's order and carry no counts.
   - The card's head holds only the help button.
   - Loading, the error with Retry, and the empty message all show inside the same card; the empty message has no table header.
   - The shared `ListPager` sits inside the card, under the last group, unchanged.
   - Why: X20 (one card look, no nested frames); D10 (one help per card); each fact once (a page count is not the inbox's count); consistency with My work's Periods card (page 36 ruling 4).
   - Cost if wrong: the counts return as one prop.
6. **Ruling: a group whose rows all share one state shows it once, as a status badge beside the group's heading. The State column then goes. A group whose states differ keeps a State column (its heading has no badge).**
   - Example: a period review in review beside one whose inputs changed.
   - Today every captured group is constant: "Awaiting posting", "Open", "Suggested", "Draft".
   - Why: owner text rule (drop columns constant across rows); design system §13 rule 4 (state lives in the labelled badge); every fact kept.
   - Cost if wrong: the column returns for every group.
7. **Ruling: state words and tones come from the app's existing maps, chosen by workflow, through one helper `approvalStateBadge(kind, state)`:**
   - versioned master data and plans: `VersionStateBadge` ("Draft" neutral, "Submitted" info);
   - period review: `WorkflowBadge` ("In review" info, "In review (inputs changed)" warning). "Stale" never shows;
   - actuals adjustments and dispositions: "Proposed" (info, `ADJUSTMENT_STATE_TONES` / `DISPOSITION_STATE_TONES`);
   - change proposals: "Open" (info, `CHANGE_PROPOSAL_TONES`);
   - RCA closure: "Closure review" (warning, `RCA_CASE_STATUS_TONES`, R-1);
   - month steps: page 37's month-close tones ("Quantities closed", "Finance signed off"), neutral until page 37 builds them;
   - the rest ("Awaiting posting", "Suggested", "Proposed" policies) keep today's word, in neutral.

   Every badge has tone, glyph and word.
   - Why: design system §13 rule 5 (one status, one word, one colour on every surface); the period workflow's one wording (DECISIONS 2026-10-18); R-1.
   - Cost if wrong: one helper.
8. **Ruling: from 640 px the columns are What needs approval · Unit · Created · Decide, with State only in a mixed group (ruling 6). Fixed widths keep the groups aligned: 38 % · 14 % · 14 % · 34 %, or with State 32 · 13 · 14 · 12 · 29.**
   - Why: the groups line up as today; nothing removed.
   - Cost if wrong: none.
9. **Ruling: the What needs approval cell holds the title as the link to the approval page, then the headline.**
   - The title:
     - starts with a capital ("Alternate route");
     - shows a leading production day in the short plant form ("17 Oct · restatement 2");
     - never ends with a separator;
     - is underlined like My work's Period link;
     - its click does not bubble.
   - The row opens the approval page by click and keyboard (`rowLabel` "Open the approval <title>").
   - "Review & decide" and "View" go.
   - The display helper `approvalTitleText` formats only the server's text. The backend follow-up sends the day as its own field (`build-tasks.md`).
   - Why: owner rules (no duplicate actions; names, not a bare verb); consistency with My work's Period link (page 36 ruling 8); defect 10.
   - Cost if wrong: a "Review & decide" button returns.
10. **Ruling: the Decide cell holds the quick decisions the server opens, as small outline buttons in workflow order.**
    - The order: Approve or Approve & activate first, then, after a gap, Retire, Reject or Return to author.
    - Under them, the blocked reason as today (muted).
    - Then the record's own page (ruling 11).
    - The list has no filled button. Each dialog keeps its own primary.
    - A row whose workflow is decided with its review form (period review, restatement posting, change proposal, RCA closure, month steps, duplicate stops, source status rules) has no quick decision; its title opens the approval page, where the form is.
    - Why: design system §13 rule 7 (one primary per panel); the owner's "decide in place" (DECISIONS 2026-10-19) keeps every quick decision; the destructive ones stand apart (form rule).
    - Cost if wrong: one button variant.
11. **Ruling: the workspace link is named by its destination, with `ExitGlyph`, through one helper `workspaceLinkOf(item)` shared with page 42.**
    - Destinations:
      - "Profile ↗" (profiles, rates, valuation rates);
      - "Transition standards ↗", "Unit streams ↗", "Plant flow ↗", "Unit impact rules ↗";
      - "Plan ↗", "Exchange rate ↗", "Valuation policy ↗", "Demand statuses ↗", "Source priority ↗", "Source status rules ↗";
      - "Period actuals ↗" (adjustments, dispositions), "Measurement uncertainty ↗", "Rule ↗";
      - "Review & close ↗" (period review, restatement posting), "Period history ↗" (change proposal);
      - "Investigation ↗", "Month close ↗", "Event ↗".
    - A period link without a plan (`/my-queue`) reads "My work ↗".
    - Loss accounting has no link, because the server's link is the approval page itself (backend flag).
    - The target stays the server's `reviewHref`, with its anchor.
    - Why: owner rules (names, not "Open"; links that leave carry ↗); one name on both pages; defect 6.
    - Cost if wrong: one label map.
12. **Ruling: the period-review rows of this page and of My work agree:**
    - Words: the state "In review (inputs changed)", as on the period grid and My work.
    - Targets:
      - the title opens the approval page;
      - "Review & close ↗" opens the section My work's review rows open (Ask 36.2);
      - "My work ↗" and My work's "Pending approvals ↗" join the pages.
    - Why: brief (keep pages 36 and 41 consistent in row words, status badges and drill targets).
    - Cost if wrong: none.
13. **Ruling: Created reads "18 Oct 19:39" in the short plant form (the year when not the current plant year); the zone is named once, by the shell.**
    - Why: owner date rule.
    - Cost if wrong: none.
14. **Ruling: headline values use the shared value rules of page 42 (one helper, `changeDigits`):**
    - dates "25 Oct 06:12" without the zone;
    - quantities in the plant's quantity digits (two), unless both sides would then read alike, when both show up to four, so a change is never invisible;
    - the value as stored on hover (`Quantity` already does this);
    - an absent side reads "Not set".
    - Why: D16 (two-decimal tonnes); owner date rule; absence words; defect 9. No figure is computed: only the number of digits shown changes.
    - Cost if wrong: one helper.
15. **Ruling: below 640 px each record is one stacked row (`StackedCell`):**
    - line 1: the title link (strong);
    - line 2: the headline;
    - line 3: the unit · created time;
    - line 4: the state, in a mixed group only;
    - the action line: the quick decisions and the workspace link;
    - the blocked reason under them.

    No sideways scroll at 390.
    - Why: X16; defect 11.
    - Cost if wrong: none.
16. **Ruling: the card's help "About pending approvals" (eyebrow "Pending approvals") has these parts:**
    - What it shows: records waiting for a decision under your approval roles in this plant, oldest first, grouped by workflow; the groups follow their oldest record; 20 per page; refreshed every minute.
    - Only what I can decide: on, it leaves out your own requests, which a different approver decides. A draft's author may still retire it, so own drafts stay listed. Month lock has no requester rule.
    - Who sees what: each workflow's approval roles at the record's unit (both units for a flow route); duplicate stops for everyone who records events; a SuperAdmin sees every record and may decide its own requests, which the record then shows as "Self-approved (SuperAdmin)".
    - Deciding in the list: the quick decisions ask first and show what changes (Ask 42.2). Reviews decided with their own form are decided on the approval page. Every rule is checked again when you decide. A decided record leaves the list for everyone.
    - Where a row leads: the title opens the approval page; "<Page> ↗" opens the record's own page at the exact item.
    - Elsewhere: My work holds the periods to prepare and the escalations.
    - Data basis: "As of 13 Nov 10:42", from the page's `asOf`.

    No "server", "kind", "scope" or role codes.
    - Why: D10; the hidden items above.
    - Cost if wrong: a long dialog.
17. **Ruling: the empty texts give the reason only:**
    - switch on: "Nothing waits for your decision. Clear "Only what I can decide" to see requests others must decide." (today's words);
    - switch off: "No record waits in your approval roles in this plant.", or with a workflow chosen "No <workflow> wait in your approval roles." (the option's plural words: "No exchange rates wait in your approval roles.");
    - the title "No pending approvals for your roles" stays;
    - no reset button (the band is directly above);
    - a failed request shows its error and Retry, never the empty text too.
    - Why: design system §13 rule 12; defect 15 (no pointer to a page approvers cannot open).
    - Cost if wrong: wording only.
18. **Ruling: the title link and the row open `/approvals/:kind/:id?back=<the inbox address>` (the shared `withReturnTo`).** Page 42's "Pending approvals ↗" and its return after a decision then come back to the inbox as it was left: workflow, switch and page.
    - Why: shared rule (back links keep context); page 27 ruling 18.
    - Cost if wrong: one query parameter.
19. **Ruling: `ReportLookContext` leaves the groups. The tables take the framed card's own look, with no Reports empty text anywhere.**
    - Why: brief (the Reports text stays on Reports); defect 18.
    - Cost if wrong: none.
20. **Ruling: "Refresh" keeps its place and its request. While refreshing it reads "Refreshing…" and is busy (`aria-busy`), not silently disabled.**
    - Why: design system §13 rule 15 (a disabled control says why).
    - Cost if wrong: none.
21. **Ruling: the workflow select keeps all 26 workflows for every reader.** No client-side role filter: the server decides who sees which record. A workflow the reader never sees gives the empty text of ruling 17.
    - Why: the server stays authoritative (materiality reviewer roles come from the plant's policy); nothing removed.
    - Cost if wrong: a few options that always return nothing.
22. **Ruling: the role gates stay: `canReachApprovals` for the menu entry and the page; every decision as the server sends it.**
    - Why: pla-sme R3, invariant 19.
    - Cost if wrong: none.
23. **Ruling: shared changes reach their other callers, and are said once:**
    - `ChangeValue` and `ChangeHeadline`: the digits, date and absence rules (ruling 14) also reach page 42;
    - `ApprovalDecisionDialog`: with Ask 42.2 it shows What changes when opened from a row, and nothing of the record on page 42;
    - `workspaceLinkOf` and `approvalStateBadge` serve page 42's band;
    - `pendingApprovalsHref` stays (no product caller; page 39 may use it for a tile, which must count and open what Ask 41.1 sets).
    - Why: owner rule "change everywhere and say so".
    - Cost if wrong: none.
