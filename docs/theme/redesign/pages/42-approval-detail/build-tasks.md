# Build tasks — page 42 (Approval detail, `/approvals/:kind/:id`)

**Assumes the Recommended answer of every Ask** in `what-goes-what-stays.md`:
- Ask 42.1 (a), with (b) until the backend ships: a record no longer pending reads as a read-only decision record (a **backend** read); until then the notice sits inside the page frame;
- Ask 42.2 (a): the raw record dump leaves the page and the dialog; What changes is the record (from a list row, the dialog shows What changes; page 41);
- Ask 42.3 (b): no steps; after a decision the page returns to the inbox as it was left.

With those answers, rulings 1–20 and the SME check (`sme-check.md`) are the build. If an Ask is answered otherwise:
- Ask 42.1 (b): drop task B11 and the backend item; keep B10. Ask 42.1 (c): drop B10 and B11; `InboxReturn` stays as today.
- Ask 42.2 (b): keep `ApprovalRecordDetails` in a collapsed framed card "Record content" (one disclosure, not two); the dialog still shows nothing of the record on this page. Ask 42.2 (c): today's section and dialog body stay.
- Ask 42.3 (a): its own task. `useApprovalNeighbours` reads the cached inbox pages (`['v2', tenant, 'approval-inbox', …]`); ‹ › go in the band; `useDecided` opens the next record. It needs its own tests.

Rules:
- Test first.
- Files ≤ 400 lines (hard stop 500), components ≤ 150 lines, functions ≤ 40 lines, ≤ 4 parameters.
- Tokens only; no hex, no px font sizes.
- Nothing added or removed beyond the rulings and the answered Asks. No file is deleted.
- No business number in the browser. Every value, state, action, reason and figure is the server's. Only the digits shown change (page 41 A6).
- Who may decide, what is recorded and what a decision does stay exactly as today: commands, bodies, If-Match, idempotency keys, gates, forms.
- Run Vitest from `D:/` (uppercase), by folder.
- Tick each task when its tests pass.

## Depends on

- **Page 41's shared helpers, built first:** `approvalTitleText`, `approvalRecordLine` (`model/approval-titles.ts`), `workspaceLinkOf` (`model/workspace-links.ts`), `ApprovalStateBadge` (`approval-state-cell.tsx`), `changeDigits` (`changes/change-format.ts`), `ChangeValue` (A14), the dialog and its fields (A8, A9).
- **Shared pieces already built:**
  - layout: `PageHeader` `eyebrow`; `PageBand` with `summary` and `end`; `Section framed` with `help`, `titleAside`, `actions`, `attributes`; `CardHelp`; `useDocumentTitle`;
  - badges and words: `StatusBadge`, `toneIcon`, `SelfDecisionBadge` (its words "Self-approved (SuperAdmin)" / "Self-decided (SuperAdmin)"), `ExitGlyph`, `actorText` / `useUserNames` (`ux-kit/labels`), `roleLabel`;
  - reason words: `PROPOSAL_TRIGGER_LABELS` (`month-close/model/close-labels.ts`), the suggestion reasons of `event-hub/stop-links/stop-links-text.ts`, `staleReasonText` (`plan-dashboard/model/stale-reason.ts`);
  - dates: `PlantTime short`, `formatShortDateTime`, `useCalendarPreference`;
  - return links: `useReturnTo` (the `?back=` page 41 hands over);
  - the inline forms, unchanged: `PeriodReviewDecision`, `RestatementPostingDecision`, `ChangeProposalDecision`, `RcaClosureDecision`, `MonthCloseDecision`, `StopMergeDecision`, `SourceStatusDecision`.
- **Pages 10, 19, 30 and 37 own the forms' looks.** Page 37's `CloseActions` changes (one primary, the destructive row) reach the month steps here by sharing, as page 37 says.

## Files to change

| # | File | Lines now → est. | Change |
|---|---|---:|---|
| B1 | `src/features/approvals/approval-detail-page.tsx` | 103 → ~95 | `ApprovalDetail`: `PageHeader eyebrow="Overview" title={approvalTitleText(item.title, opts)}`; `useDocumentTitle("<title> · approval")`; `ApprovalBand` (B2), then `ApprovalChangesCard` (B5), then `ApprovalDecisionCard` (B3). The Request and Record content sections leave (rulings 2, 6; Ask 42.2). `useDecided` navigates to `useReturnTo('/approvals', ['/approvals'])` (ruling 12); its toast is unchanged. `InboxReturn` → `ApprovalNotice` (B10) for "No longer pending" and "Approval not found". `data-testid="approval-detail"` stays |
| B2 | `src/features/approvals/approval-band.tsx` (new) | — → ~65 | `PageBand label="Approval" summary="<workflow> · <record line> · <state word>" testId="approval-band"`. Children: `StatusBadge tone="neutral"` with `item.kindLabel`; `approvalRecordLine(item)`; `item.unitName ?? 'Plant-wide'`; `ApprovalStateBadge`. `end`: `workspaceLinkOf(item)` as an outline `Button asChild` with `ExitGlyph` (none when `null`); "Pending approvals" flat `Link` with `ExitGlyph` → the back address (ruling 2) |
| B3 | `src/features/approvals/approval-decision-card.tsx` (new) | — → ~70 | `Section framed title="Your decision" help={decisionHelp(item.kind)} attributes={{ 'data-testid': 'approval-eligibility', 'data-can-decide': String(item.canDecide) }}`. Contents: the head line `requestLineOf(item, names, opts)` (B7); `ApprovalReasonLine` (B8) when it has words; `ApprovalEligibility` (B4); `InlineDecision` (B9) (rulings 6–9) |
| B4 | `src/features/approvals/approval-eligibility.tsx` | 36 → ~70 | One line per case (ruling 8): (a) open → "A request is never decided by the person who made it." (none for `month-lock`); (b) blocked actions → one notice "<A> and <B> are not open to you: <reason>" (`ACTION_LABELS`, joined), plus "You can still retire your draft." when retire is open; form kinds with `!canDecide` → "You cannot decide this record: <decisionBlockedReason>"; (c) SuperAdmin with `item.authorId === currentUserId` → a warning `StatusBadge`-toned note "You requested this. As SuperAdmin you may decide it; the record will show "Self-approved (SuperAdmin)"." ("Self-decided" for reject / return / retire-only kinds and the form kinds); SuperAdmin otherwise → nothing. No "server", no "You can decide here". The test id moves to B3's section |
| B5 | `src/features/approvals/changes/approval-changes-panel.tsx` | 82 → ~90 | Exports `ApprovalChangesCard` (framed, title "What changes", `help={changesHelp(view?.mode)}`, `attributes data-testid="approval-changes" data-mode`) and the bare `ApprovalChangesPanel` (page 41's dialog). `intro` → `basisLine(view, changed)` with the words of ruling 5 (grammar fixed). The `bg-primary/5` tint goes; "Changed" becomes `StatusBadge tone="neutral"`; the rows keep `font-medium`; `data-changed` stays |
| B6 | `src/features/approvals/approval-decision-dialog.tsx` | (page 41 A8) | On this page `showChanges` is false, so the dialog shows no record view, and the stale line reads "since you opened it". Nothing more |
| B7 | `src/features/approvals/model/request-line.ts` (new) | — → ~40 | `requestLineOf(item, nameOf, opts)` → "Requested by <name> · created <short> · decided by <roles>". The name comes from `authorName`, else the shared actor words for `authorId` ("Former user"), else "System"; never "User <id>". The roles are `approvalStateText(item).roles` (ruling 6) |
| B8 | `src/features/approvals/model/approval-reason-line.ts` (new) + `approval-reason-line.tsx` (new) | — → ~45 + ~20 | `reasonLineOf(item)` → string or `null` (ruling 7): `stop-merge` → "Suggested because " + the stop-links reason words; `change-proposal` → "Trigger: " + `PROPOSAL_TRIGGER_LABELS[summary]`; `period-review` → the stale part through `staleReasonText` (the "Revision n · " prefix dropped; `null` when not stale); `rule` → `summary` (the description); every other kind → `null` |
| B9 | `src/features/approvals/approval-detail-actions.tsx` | 23 → ~40 | One primary: approve / activate first, `variant="default"`. Retire, reject and return outline, on their own line under a rule (`data-testid="approval-destructive-decisions"`), as page 37's destructive row (ruling 9). `inline-decision.tsx` unchanged |
| B10 | `src/features/approvals/approval-notice.tsx` (new) | — → ~50 | `ApprovalNotice({ title, detail, workspace? })` replaces `InboxReturn`: `Page` with `PageHeader eyebrow="Overview" title`, one framed card holding the notice (today's words), the workspace link when given (from this session's cached item read: `queryClient.getQueryData(['v2', tenant, APPROVAL_ITEM_KEY, kind, id])`), and "Pending approvals ↗" (back address). No Retry (ruling 13) |
| B11 | `src/features/approvals/approval-outcome-card.tsx` (new; **after the backend item**) | — → ~60 | Ask 42.1 (a). When the item read returns `outcome`, the page renders the band (state from the outcome: "Approved", "Rejected", "Returned to author", "Retired", "Posted", "Accepted", "Dismissed", "Merged", "Kept both", "Closed", …), What changes, and `Section framed title="Decision" titleAside={outcome badge}` with facts: Decided by (name · short time), Reason ("Not stated" when empty), `SelfDecisionBadge` when flagged, Requested by. No form, no buttons |
| B12 | `src/features/approvals/model/detail-help.ts` (new) | — → ~150 | `changesHelp(mode)` and `decisionHelp(kind)` → `CardHelpContent`, eyebrow "Approval". The predecessor per workflow; the separation-of-duties sentence per kind (month lock none; retire open to the author; the posting proposer); "What your decision does" per kind (ruling 18), one table keyed by kind; "After deciding". No "server", "kind" or role codes |
| B13 | `src/features/approvals/use-approval-item.ts` | 28 → ~35 | With B11, the view type gains `outcome?: ApprovalOutcomeView \| null` (optional until the server sends it). `isGone` stays for 404 |
| B14 | `src/api/v2/types/approvals.ts` | — → +12 | With B11: `ApprovalOutcomeView { decision; decidedBy; decidedByName; decidedAt; reason; selfDecided }` (optional), mirrored from the new DTO and OpenAPI snapshot |

Every new or touched file stays under 150 lines; `detail-help.ts` is the largest (~150, one table).

Not changed:
- `inline/*` (every form), `approval-command.ts`, `use-approval-record.ts` (the stale guard keeps its read), `use-approval-changes.ts`, `approval-kinds.ts`, the route;
- `approval-detail-summary.tsx` and `approval-record-details.tsx` lose their callers here (the dialog's goes with page 41 A8). Both are kept, and deleted only with the owner's go.

## Tests to write first

**T1 — `src/features/approvals/page42-approval-detail.test.tsx`** (new; `ApprovalDetailPage` set up as `approval-detail.test.tsx`; `vi.setSystemTime('2026-11-13T07:12:00Z')`; plant zone UTC for the demo fixtures, Asia/Tehran for HDPE)

Fixtures: the demo FLOW_ROUTE (title "alternate route", `authorName` "Charlotte Evans", full-mode changes as `sample.html`), RATE (diff, 28 → 29 t/h), PLAN, PERIOD (stale, summary "Revision 2 · inputs changed after submission (loss_event_changed)"), POSTING, PROPOSAL (summary `manual_correction`), STOP_MERGE (no author, summary `same_source`), MONTH_LOCK, LOSS_ACCOUNTING (`reviewHref` `/approvals/loss-accounting/la-1`).

- `header`:
  - eyebrow "Overview" above h1 "Alternate route";
  - `document.title` starts "Alternate route · approval";
  - no breadcrumb navigation, no "waiting for your decision", no header link.
- `band`:
  - a group "Approval" holds "Plant flow route" (`data-tone="neutral"`), "Version 1", "unit100" and a "Draft" badge;
  - its far end holds the link "Plant flow" (href `reviewHref`, `[data-exit-glyph]`) and "Pending approvals" (href `/approvals`, or the `?back=` address when given);
  - for LOSS_ACCOUNTING there is no workspace link;
  - for PERIOD the line reads "Revision 2" and the state "In review (inputs changed)" (warning).
- `what changes`:
  - a framed section "What changes" with the button "About this card: What changes";
  - FLOW_ROUTE reads "New record: no approved version before it, so every field needs your approval." and "Effective from" "26 Nov 02:30" (no "(+");
  - RATE reads "Against the approved version: 1 field changes." (no "differ") and its row holds a neutral "Changed" badge, with no `bg-primary` class;
  - an absent before value reads "Not set".
- `no request section, no dump (Ask 42.2)`:
  - no heading "Request" or "Record content";
  - no "Current record details";
  - no text matching the record id or "User ";
  - FLOW_ROUTE shows no "To unit 18d6".
- `decision card`:
  - a framed section "Your decision" (`approval-eligibility`, `data-can-decide="true"`) with the button "About this card: Your decision";
  - the line "Requested by Charlotte Evans · created 12 Nov 07:54 · decided by Manager (approver)";
  - STOP_MERGE reads "Requested by System";
  - no "You can decide here", no "server".
- `reason line`:
  - PERIOD: "Inputs changed after submission: loss event changed" (no "loss_event_changed");
  - PROPOSAL: "Trigger: Correction proposed";
  - STOP_MERGE: "Suggested because both from the same source";
  - FLOW_ROUTE: no reason line.
- `separation of duties`:
  - as approver: "A request is never decided by the person who made it.";
  - MONTH_LOCK: no such sentence;
  - as author (approve disabled, retire open): one notice "Approve is not open to you: A different approver must decide your own request." and "You can still retire your draft.", only "Retire" offered;
  - a proposal kind with approve and reject both blocked: one notice naming "Approve and Reject";
  - POSTING blocked: "You cannot decide this record: This restatement comes from your change proposal; …", with no form;
  - as SuperAdmin with `authorId` = the user: a warning note holding "Self-approved (SuperAdmin)";
  - as SuperAdmin on another's request: no SuperAdmin line.
- `decisions`:
  - FLOW_ROUTE: "Approve" is the only primary (`data-variant="default"`), "Retire" sits in `approval-destructive-decisions`;
  - confirming Approve posts `{ supersede: false }` to `/flow-routes/fr-1/approve`, toasts "Approved", and navigates to the `?back=` address (`/approvals?kind=flow-route`).
- `dialog`:
  - on this page the approve dialog holds no `approval-changes` and no "Current record details";
  - PLAN approve shows the field "Approval reason (optional)" and the hint "Replaces the change reason in the history.";
  - a rule activation with an empty reason has "Approve & activate" disabled with "Enter a reason to approve & activate." beside it.
- `forms unchanged`: PERIOD renders `inline-period-review`; POSTING `inline-restatement-posting`; PROPOSAL `inline-change-proposal`; each posts as `approval-detail.test.tsx` asserts today.
- `no longer pending (Ask 42.1 (b))`:
  - a 404 → eyebrow "Overview", h1 "No longer pending", today's sentence inside a framed card, and "Pending approvals" (`/approvals`);
  - when the item was read earlier in the session (cache primed), the "Plant flow" link shows too;
  - no Retry.
- `approval not found`: an unknown kind → h1 "Approval not found", the title, the way back, no request (as today).
- `phone`: with `matchMedia('(min-width: 640px)')` false, the band is one button reading "Plant flow route · Version 1 · Draft"; the change table keeps at most three columns.

**T2 — `src/features/approvals/model/request-line.test.ts`** (new)
- Name, "Former user" (an id the directory does not return), "System" (no author), roles joined " / ", the short created time with the year only when not current.

**T3 — `src/features/approvals/model/approval-reason-line.test.ts`** (new)
- Each mapped kind's words; an unknown trigger humanized; `period-review` not stale → `null`; every other kind → `null`.

**T4 — `src/features/approvals/model/detail-help.test.ts`** (new)
- `decisionHelp` has a "What your decision does" entry for each of the 26 kinds; `month-lock` has no requester sentence; parts in order; no "server", "kind" or role codes.

**T5 — `src/features/approvals/approval-outcome-card.test.tsx`** (new; with B11, after the backend item)
- An item with `outcome: { decision: 'approve', decidedByName: 'Jonas Weber', decidedAt, reason: null, selfDecided: false }` → the band badge "Approved" (success), a "Decision" card with "Jonas Weber · 13 Nov 10:42" and "Not stated", and no button or form.
- `selfDecided: true` → `self-decision-badge`.

## Existing tests to update

| Test | Change |
|---|---|
| `src/features/approvals/approval-detail.test.tsx` | Folded into T1 or rewritten. h1 "normal profile" → "Normal profile". "Open in workspace" → the named link ("Profile"). The eligibility text "You can decide here: Approve, Retire." → the decision card and the buttons. `approval-summary` assertions ("Engineer A", "Awaiting posting") → the decision card's head line and the band badge. "Record content" → gone (Ask 42.2). "1 field differ from the approved now." → "Against the approved now: 1 field changes." "Back to Pending approvals" → the link "Pending approvals". Kept: every command path and body, the period-review gate (`approve-gate`, `wf-approve` disabled for the submitter), the posting form and its proposer refusal (`inline-restatement-posting-blocked`), the change-proposal accept, "Approval not found" without a request |
| `src/features/approvals/approval-inbox.test.tsx` | Page 41's changes; run it |
| `src/features/plan-dashboard/**` tests of `ReconciliationSummary`, `ApproveRevisionDialog`, `RejectDialog`, `PostingForm`, `ChangeProposalCard` | Unchanged; run them |
| `src/features/month-close/**` tests of `CloseActions` | Page 37's; run them |
| `src/features/rca/**` tests of `WorkflowPanel`, `src/features/event-hub/**` tests of `DuplicatesSection` | Unchanged; run them |
| `src/features/ux-kit/self-decision-badge.test.tsx` | Unchanged; run it |
| e2e | No spec opens `/approvals/:kind/:id` today; none to update |

## Shared pieces reused (no copies)

- Page 41: `approvalTitleText`, `approvalRecordLine`, `workspaceLinkOf`, `ApprovalStateBadge`, `changeDigits`, `ChangeValue`, `ApprovalDecisionDialog`, `ApprovalDecisionFields`.
- Layout: `PageHeader`, `PageBand`, `Section framed`, `CardHelp`, `useDocumentTitle`, `Page`.
- Words: `actorText`, `useUserNames`, `roleLabel`, `humanize`, `PROPOSAL_TRIGGER_LABELS`, the stop-links reason words, `staleReasonText`, `ACTION_LABELS`, `DECIDED_LABELS`, `SelfDecisionBadge`.
- Approvals: `InlineDecision` and every inline form, `useApprovalItem`, `useApprovalRecord`, `useApprovalChanges`, `removeDecidedApproval`, `useReturnTo`.

Shared changes, said once (owner rule "change everywhere and say so"):
- `ApprovalChangesPanel` now exports the framed card and the bare panel; the bare one serves page 41's dialog.
- `ApprovalDetailActions`: one primary and the destructive row, on this page only (its only caller).
- **Files left without a caller:** `approval-detail-summary.tsx`, and with Ask 42.2 (a) `approval-record-details.tsx`. Both are kept, and deleted only with the owner's go.

## Out of scope — needs the backend, another page or the owner (flagged, not built)

- **Ask 42.1 (a), the decided-record read (backend):** `GET /v2/approval-inbox/{kind}/{id}` answers a decided or withdrawn record under the same role and unit scope, with an additive `outcome { decision, decidedBy, decidedByName, decidedAt, reason, selfDecided }`. Each workflow maps its own decided columns (approved / rejected / retired by and at; the posting; the proposal decision; the closure; the month step; the merge). An address outside the reader's roles still answers 404. Needs the DTO, the OpenAPI snapshot (`npm run openapi:v2:update`) and integration tests per workflow family. B11, B13 and B14 wait for it.
- **The exact requester for the SuperAdmin warning:** a restatement posting's requester is the correction's proposer, which the item does not send. An additive `requesterIsCaller: boolean` on the item would make the warning exact for every kind.
- **Server summaries** with ids or raw JSON, and server titles (page 41's list). The page stops showing those summaries (ruling 7), but the inbox list's headline and the toast use the title.
- **Loss accounting's `reviewHref`** (the approval page itself) → the plant settings card.
- **The plan link** → `?version=<n>` (page 34 Ask 34.3).
- **The plan approval reason field** (page 34 Ask 34.1, D21): the hint until it ships.
- **Plan approval before periods are generated:** the plan page disables Approve with "Generate the periods first: approval needs them." (page 34). This page offers Approve from the inbox command, and the server refuses it. Showing the same reason here needs the version's `periodsGeneratedAt`, which the item does not carry. The record read has it, but only once the dialog opens. Flagged for the owner with page 34's build; not built here (it would add a gate to this page).
- **Records outside this folder** at the records step:
  - `word-changes.md`;
  - `changes-tracker.md`;
  - the `page-order.md` tick for page 42;
  - `plans/DECISIONS.md` (Ask 42.1, 42.2, 42.3; the self-decision warning before deciding).
- **Live captures.** The demo plant has one pending flow route (the manager). Other kinds need pending records. HDPE-TRAIN has restatement postings (admin; kamran), change proposals (reza, sara) and duplicate stops (leila, farid, omid), all decidable on screen. A decision is a write, so screenshots of a decided record or of a form after a decision need the owner's go and, preferably, test data (CLAUDE.md; D13).

## Close

- [ ] Lint, typecheck, build. Unit tests by folder: `approvals` (page 42, page 41, request line, reason line, detail help, outcome card, inbox), `plan-dashboard` (the shared forms), `month-close` (`CloseActions`), `rca` (workflow panel), `event-hub` (duplicates), `ux-kit` (self-decision badge).
- [ ] Screenshots on the :8071 preview, reading only (no decision is confirmed without the owner's go):
  - the demo plant's flow route as its manager at 1440 / 1000 / 390, day and night, the two helps and the approve dialog (opened, then cancelled);
  - HDPE-TRAIN as admin on a restatement posting and a duplicate stop; reza and sara on a change proposal; leila, farid and omid on a duplicate stop; neda's empty inbox (no detail);
  - "No longer pending" at an address of a decided record.
  - No sideways scroll at 390.
- [ ] Records:

  | Where | Was | Now |
  |---|---|---|
  | Header | breadcrumb; h1 "alternate route"; "Plant flow route waiting for your decision"; "Open in workspace" | eyebrow "Overview"; h1 "Alternate route" |
  | Band | none | "Plant flow route" · Version 1 · unit100 · Draft; "Plant flow ↗", "Pending approvals ↗" |
  | What changes | "What needs your approval" + description; "1 field differ from the approved version." | "What changes"; "Against the approved version: 1 field changes." |
  | Absent value | "—" | "Not set" |
  | Your decision | "You can decide here: Approve, Retire."; "Separation of duties: … The server checks every rule again when you decide." | "Requested by … · created … · decided by …"; "A request is never decided by the person who made it." |
  | Request | Workflow · Record · State · Unit · Requested by · Submitted · Approval roles · Summary | the band and the decision card; the summary only where it is words |
  | Record content | collapsible raw dump | gone (Ask 42.2) |
  | No longer pending | empty state + "Back to Pending approvals" | framed notice + the record's own page when known + "Pending approvals ↗"; with the backend, the Decision card |
  | Plan approval reason | "Reason (optional)" | "Approval reason (optional)" + "Replaces the change reason in the history." |

  - A `changes-tracker.md` entry; the `page-order.md` tick for page 42.
  - A local commit on `feat/forge-redesign`.
