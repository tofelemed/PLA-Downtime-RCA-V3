# Page 42 — Approval detail (`/approvals/:kind/:id`): what goes, what stays

Proposal, 2026-11-13. **Propose and STOP**, as page 41: every owner-level choice is an **Ask** with a Recommended answer (list at the end), and my own layout and wording calls are **Rulings**. Nothing is built. Any change to who may decide, what is recorded or what a decision does is an Ask; this proposal changes none of them.

- Sample: `sample.html`, with:
  - `?kind=flow-route | rate | posting` (default: the demo plant's plant flow route, as captured);
  - `&as=approver | author | superadmin` (who reads it);
  - `&state=decided | gone` (Ask 42.1: a record no longer pending);
  - `&dialog=approve`, `&help=changes | decision`, `&w=390` (phone width), `&theme=night`.
- SME & functional check: `sme-check.md` (pla-sme, with a check of every approval kind, and the RCA closure and duplicate stop rows checked against rca-sme and downtime-sme).
- Build list: `build-tasks.md`.
- The inbox (`/approvals`) is page 41.

Figures. The before shots are on the demo plant only (`evidence/pages-demo/42-approval-detail/before-demo/`), signed in as its manager approver:
- `detail-1440-day.png` is a pending plant flow route:
  - h1 "alternate route", "Plant flow route waiting for your decision", "Open in workspace";
  - **What needs your approval** (full mode): Yield factor 0.98, Route role alternate, From unit unit100, To unit unit200, Buffer "Demo: segregated off-grade silo S-120", Usable inventory 40.00 t, Minimum operating level 5.00 t, Maximum operating level 65.00 t, Draw rate 2.00 t/h, Notes, and Effective from "2026-11-26 02:30 (+00:00 UTC)";
  - **Your decision**: "You can decide here: Approve, Retire.", the separation-of-duties sentence, then Approve and Retire;
  - **Request**: Workflow, Record "alternate route · version 1", State "Draft", Unit unit100, Requested by Charlotte Evans, Submitted "2026-11-12 07:54 (+00:00 UTC)", Approval roles "Manager (approver)", Summary "To unit 18d6b8a2-ff3c-4096-98db-e7610211d752 · yield 0.98000000";
  - **Record content**, collapsed.
- `inbox-1440-day.png` and `base-390-day.png` are the inbox at 1440 and 390 (page 41's demo shots).

The rate and restatement posting variants of the sample come from the test fixtures (`approval-detail.test.tsx`: RATE "28 → 29 t/h", POSTING "Restates approved revision 1"), with HDPE-TRAIN's captured posting titles. All values are **illustrative**. No figure was read from the app or the API for this proposal.

## What is there today (code)

Code:
- the route `src/app/routes/production-planning.tsx` (`/approvals/:kind/:id`, lazy `ApprovalDetailPage`; reached from the inbox, the menu gate being `canReachApprovals`);
- `src/features/approvals/approval-detail-page.tsx`:
  - `useDecided`: after a confirmed decision, the record leaves every cached inbox page, a toast names the decision, and the page navigates to `/approvals`;
  - `ApprovalDetail`, `InboxReturn` ("No longer pending", "Approval not found"), `ApprovalDetailScreen`;
- `approval-detail-summary.tsx` (the Request facts), `approval-eligibility.tsx` (who may decide), `approval-detail-actions.tsx` (the command buttons), `approval-record-details.tsx` (the raw dump), `use-approval-item.ts` (always fresh; 404 → `isGone`), `use-approval-record.ts` (the record's own read, also the stale guard);
- `changes/approval-changes-panel.tsx` (`ChangesTable`, `intro`, `inDisplayCurrency`), `change-value.tsx`, `use-approval-changes.ts`;
- `inline/inline-decision.tsx`: the command kinds get buttons; nine workflow kinds get their workspace's form:
  - `PeriodReviewDecision` (`ReconciliationSummary`, `BridgeReviewPanel`, `ApproveRevisionDialog`, `RejectDialog`, `approveGate`, `reviewGate`);
  - `RestatementPostingDecision` (`PostingForm`);
  - `ChangeProposalDecision` (`ChangeProposalCard`);
  - `RcaClosureDecision` (`WorkflowPanel`);
  - `MonthCloseDecision` (`CloseActions only`, three kinds);
  - `StopMergeDecision` (`DuplicatesSection`);
  - `SourceStatusDecision` (`MappingVersionCard`);
  - `useDecidedWhen` reports a decision made by a form that does not report success itself;
- the shared dialog `approval-decision-dialog.tsx` and fields (page 41).

Server: `GET /v2/approval-inbox/{kind}/{id}` (the inbox row: role, scope, actions and the requester rule; 404 once decided or outside scope, 400 for an unknown kind) and `GET …/{kind}/{id}/changes` (`mode` diff / full / compare, `beforeLabel`, `afterLabel`, named fields with format, unit, currency and group, ids replaced by names server-side).

| Region | Controls and content |
|---|---|
| Header | Breadcrumb "Pending approvals › <title>"; h1 the server's title ("alternate route"); description "<workflow> waiting for your decision"; action "Open in workspace" (outline) → `reviewHref`. The page is the narrow centred width |
| What needs your approval | Section heading and the description "Field by field against the approved version it replaces, or its full content when there is none." Then the intro by mode: "This record has no approved predecessor: everything below is new and needs your approval." (full); "n field(s) differ from the <before label>." (diff); "<after> next to the <before>." (compare); "No field differs …". A bordered table Field · <before label> · <after label>; changed rows get a primary-tinted background and an outline "Changed" badge; "Show unchanged fields (n)" / "Show only what changes". Money fields only in the display currency. Absent values "—". Loading, error with Retry |
| Your decision | `ApprovalEligibility`: "You can decide here: Approve, Retire."; per blocked action "<Action> is not available to you: <reason>"; for form kinds "You can decide here. The form below has the same checks and confirmations as the workspace." or "You cannot decide this record: <reason>"; then either "You are acting as SuperAdmin: you may decide for every approval role, including your own requests." or "Separation of duties: a different approver must decide a request you made. The server checks every rule again when you decide.". Then `InlineDecision`: the command buttons (Approve primary, the others outline), or the workspace form |
| Request | `dl`: Workflow · Record ("<title> · version n") · State (grey badge) · Unit (or "Plant-wide") · Requested by (name, else "User <id>", else "System / legacy record") · Submitted (`createdAt`, with the zone) · Approval roles · Summary (the server's summary text) |
| Record content | A collapsible section ("The record as it is now, including its effective dates and evidence."), closed by default, holding a second disclosure "Current record details" with the raw record dump (keys turned into words, ids shown, "—" for null) in a scroll box. Not for source status rules |
| Decision dialog | As page 41's, plus the same dump, the raw summary and "Open full workspace" |
| No longer pending | Header "No longer pending" with the breadcrumb; empty state "This record is not waiting for your approval any more: it was decided, withdrawn or is outside your approval roles."; "Back to Pending approvals" |
| Approval not found | For an unknown kind: "This address does not name an approval workflow. Open the record from the pending approvals list." and the way back |
| Foot strip | None |

### The 26 approval kinds and what the page shows for each (code read)

| Kind | Workflow | Decided by (server role set) | Decision on this page | Workspace link today |
|---|---|---|---|---|
| `profile`, `rate`, `transition-standard`, `unit-stream`, `flow-route`, `unit-impact-rule` | Master-data versions | manager approver (`PROFILE_APPROVERS`; a flow route needs both units in scope) | Approve (optional "Supersede the approved predecessor …"), Retire | the profile, plans or master-data page at the version |
| `valuation-rate`, `fx-rate`, `demand-status` | Finance versions | finance approver | Approve (supersede), Retire | the profile, FX or finance page |
| `plan` | Production plan | manager approver | Approve (optional reason), Return to author (reason required) | `/planning/plans/:id#plan-version-n` |
| `valuation-policy` | Valuation policy | finance approver | Approve | `/finance/policies/:id` |
| `source-authority` | Source priority | production accountant | Approve, Reject (reason) | `/connectivity/source-authority…` |
| `loss-accounting` | Loss accounting | production accountant, manager approver | Approve, Reject (reason) | **this page itself** |
| `source-status` | Source status rules | production accountant | the version card's approve (form) | `/connectivity/source-status#…` |
| `adjustment` | Actuals adjustment | manager approver | Approve, Reject (reason) | the period's Actuals at the adjustment |
| `disposition` | Quality disposition | quality approver | Approve, Reject (reason) | the period's Actuals at the disposition, else `/planning` |
| `uncertainty-budget` | Uncertainty budget | metrology approver | Approve, Reject (reason) | `/measurement-uncertainty?unitId=…#…` |
| `rule` | Rule activation | manager approver | Approve & activate (reason required), Retire (reason required) | the rule page |
| `period-review` | Period reconciliation | manager approver, production accountant | the reconciliation summary, the bridge review where the policy asks for it, Approve revision (optional comment), Reject (reason and failed lines) | the period's Review & close |
| `finance-posting` | Restatement posting | finance approver | posting date and treatment (final once saved) | the period's Review & close at the restatement |
| `change-proposal` | Period change proposal | production accountant, manager approver | Accept or Dismiss, with a reason | the period's History at the proposal |
| `rca-closure` | RCA closure | manager approver | the investigation's workflow panel: approve or return the closure | `/rca/:id#rca-workflow` |
| `month-materiality`, `month-finance`, `month-lock` | Month close steps | materiality: production accountant, manager or finance approver within the policy's reviewer roles; finance sign-off and lock: finance approver | only the step the month waits for (`CloseActions only`); the lock asks for the typed month | `/month-close?month=…#close-step-…` |
| `stop-merge` | Duplicate stop review | event writers | Merge or Keep both, with a reason | the kept event's Related tab at the pair |

The separation-of-duties rules (server, `approval-inbox-query.ts` and each workflow's command):
- The requester never decides their own record. For most kinds the requester is the record's author (created by, the adjustment's author, the plan version's creator, the rule's draft author, the revision's submitter, the closure requester, the quantities closer). For a restatement posting it is the proposer of the correction behind it.
- Retire stays open to a draft's own author.
- Month lock has no requester rule (`ownMayDecide`).
- Finer rules are checked by the form and the command:
  - line authors and the reviser of a period;
  - the bridge reviewer;
  - investigation independence;
  - materiality reviewer ≠ finance signer.
- A SuperAdmin may decide its own requests (owner 2026-10-16). The record then carries the server's self-decision flag, shown as "Self-approved (SuperAdmin)" or "Self-decided (SuperAdmin)".

### By role (code read; the demo manager is captured)

| Persona (role) | What they open here | What they can do |
|---|---|---|
| admin (SuperAdmin) | every kind | every open decision, its own requests included; today's SuperAdmin sentence on every record |
| reza (manager_approver) | plans, master-data versions, adjustments, rules, loss accounting, period reviews, change proposals, RCA closures, month materiality, duplicate stops | decide, except his own requests (Retire stays on his own drafts) |
| sara (production_accountant) | source priority, source status rules, loss accounting, period reviews, change proposals, month materiality | decide, except her own submissions and proposals |
| leila, farid, omid (event writers) | duplicate stops | Merge or Keep both; omid sees no money (none on a duplicate stop) |
| neda (quality_approver) | quality dispositions | Approve or Reject, never her own |
| kamran (finance_approver; not captured) | valuation rates, FX, demand statuses, valuation policies, restatement postings, month finance sign-off and lock, month materiality | decide; not a posting whose correction he proposed; not finance sign-off after closing the quantities |
| anyone, at an address outside their roles | "No longer pending" (the same 404 as a decided record: the page never says the record exists) | — |

- Plants: the demo plant runs on UTC ("+00:00 UTC" on every time today); HDPE-TRAIN on Asia/Tehran.
- Money shows only in finance kinds and in change proposals' loss value, to money roles, in the display currency (USD by default, IRR by the user's switch).

### Items hidden today

- What "the approved version it replaces" is for each workflow (the predecessor rule) and why a record has none.
- That money fields show only the display currency (the others are sent).
- When the record was created versus submitted (one field, `createdAt`, labelled "Submitted").
- Who decided a record that is no longer pending, when, and how (Ask 42.1).
- The requester rule per workflow (retire open to the author; no rule for month lock; the posting's proposer rule).
- That a decision leaves the inbox for everyone, and that every rule is checked again on decide.

### Repetitive text

- The workflow (description, Request › Workflow), the title (breadcrumb, h1, Request › Record), the unit and the state (Request, dialog head line).
- The summary repeats What changes in machine words, with an id ("To unit 18d6b8a2-…", "yield 0.98000000").
- Record content repeats What changes as a raw dump; the dialog repeats it a third time.
- "You can decide here: Approve, Retire." directly above the Approve and Retire buttons.
- The SuperAdmin sentence on every record, whether or not it is the SuperAdmin's own request.
- The same blocked reason once per blocked action ("Approve is not available to you: …", "Reject is not available to you: …").

### Defects found while reading

1. The header has a breadcrumb, a description and an action (owner header rule: eyebrow and title only).
2. The h1 is the server's lower-case title ("alternate route"); a period review on a day period would read "2026-10-29 · " (code read).
3. "waiting for your decision" also shows to a reader who cannot decide (the requester).
4. "Open in workspace" names no page; for loss accounting it links to this page itself.
5. Unframed sections, no help, and explanatory section descriptions (X20, D10).
6. The diff intro's grammar: "1 field differ from …" (the test fixture reads "1 field differ from the approved now.").
7. Absent values read "—" (absence words).
8. Times carry the zone on every value ("2026-11-26 02:30 (+00:00 UTC)").
9. The Summary prints an id and stored digits; other summaries print raw JSON (valuation policy, source priority, source status rules) or codes ("manual_correction", "same_source", "(loss_event_changed)").
10. "Requested by" can read "User <id>" (names, not ids; DECISIONS 2026-10-18 actor words: "Former user", "System").
11. "Submitted" labels the creation time, which the inbox calls "Created".
12. The eligibility text says "server" on screen; the generic separation-of-duties sentence is wrong for month lock.
13. Record content is a disclosure inside a disclosure, with ids, key names and "—".
14. The dialog repeats the dump the page already shows; its stale line says "refresh the inbox" on this page.
15. A plan's approval reason field does not say that it replaces the change reason (page 34 Ask 34.1, interim hint).
16. After a decision the page returns to a bare `/approvals`, losing the inbox's filters.
17. "No longer pending" says neither who decided nor when, and offers no way to the record's own page (Ask 42.1).
18. Changed rows are tinted with the primary colour (design system §13 rule 4: the badge carries the state).
19. A disabled confirm button does not say why beside it (`confirmDisabledReason` unused).
20. A period revision's record line reads "version 2".

## What goes

| # | Thing | Where its content goes |
|---|---|---|
| 1 | Breadcrumb, description, header action | "Pending approvals ↗" and the record's own page at the band's far end; the workflow in the band (rulings 1, 2) |
| 9 | Request › Workflow, Record, State, Unit | The band, once (ruling 2) |
| 9 | Request › Requested by, Submitted, Approval roles | The Your decision card's head line, with "Created" (ruling 6) |
| 9 | Request › Summary | Where it is the request's own words (duplicate stop, change proposal, period review, rule), the decision card's reason line in words; elsewhere nowhere: its facts are in What changes, with names (ruling 7) |
| 13 | Record content (the dump) | What changes (**Ask 42.2**) |
| 14 | The dump, summary and "Open full workspace" in the dialog | Nothing: the record is on the page above (ruling 10) |
| 5 | Section descriptions | The card helps (ruling 14) |
| — | "You can decide here: Approve, Retire." | The buttons themselves (ruling 8) |

## What moves or changes look

| # | Thing | From → to |
|---|---|---|
| 1 | Header | Breadcrumb + h1 + description + action → eyebrow "Overview" + the record's title in sentence case (ruling 1) |
| 2 | Object band | None → workflow, record line, unit and state; "<page> ↗" and "Pending approvals ↗" at the far end; one summary button below 640 px (ruling 2) |
| 3 | Sections | Plain headings → framed cards "What changes" and "Your decision", each with one help (rulings 3, 4, 6) |
| 4 | Change table | Tinted rows, "—", zoned dates, grammar → "Changed" badge only, "Not set", short dates, one digit count, fixed intro (rulings 4, 5) |
| 5 | Separation of duties | Generic sentence + "server" → one line per case: open, refused with the server's reason, SuperAdmin (own request in warning) (ruling 8) |
| 6 | Decisions | As today, one primary; the destructive ones apart (ruling 9) |
| 7 | Dialog | Dump + summary + link → confirmation, supersede, reason, disabled reason, stale line with Refresh (ruling 10) |
| 8 | Plan approval reason | Plain "Reason (optional)" → "Approval reason (optional)" + "Replaces the change reason in the history." until the server keeps both (ruling 11) |
| 9 | After a decision | Bare `/approvals` → the inbox as left (ruling 12) |
| 10 | A record no longer pending | Empty state → a read-only decision record (**Ask 42.1**; interim notice, ruling 13) |
| 11 | Navigation | No steps → none added; "Pending approvals ↗" returns to the list as left (**Ask 42.3**, ruling 15) |

## What stays

- The route, the gate, the plant prompt, the page width (narrow centred), the fresh item read with its 404 → no longer pending and its 400 → not found.
- Every fact of today's Request section, moved: workflow, record and version, state, unit, requested by, created time, approval roles; the summary where it carries words.
- What changes: the server's fields, labels, modes (diff, full, compare), before and after labels, units, currencies (display currency only), "Changed", "Show unchanged fields (n)" / "Show only what changes", loading, error with Retry.
- Every decision the server opens, with its command, body, If-Match, idempotency key, confirmation, supersede choice and reason rules.
- Every workspace form of the nine form kinds, as built on its own page (pages 10, 19, 30, 37 and the integration console), with its gates, refusals and `useDecidedWhen`.
- The toast after a decision, and the record leaving every cached inbox page at once.
- The stale-record guard.
- "Approval not found" for an unknown kind, with no request sent.
- The test ids read by tests: `approval-detail`, `approval-changes` (`data-mode`), `approval-change-row` (`data-changed`), `approval-eligibility` (`data-can-decide`), `approval-detail-actions`, and the inline forms' ids (`inline-period-review`, `inline-restatement-posting`, `inline-restatement-posting-blocked`, `inline-change-proposal`, `inline-rca-closure`, `inline-month-close`, `inline-stop-merge`, `inline-source-status`).

## Asks for the owner (Recommended answers marked)

1. **Ask (owner): What should the page show for a record that is no longer pending?** Today it shows "No longer pending" (decided, withdrawn or outside your roles), without saying who decided, when or how, and without a way to the record's own page. People reach such a record from notifications, bookmarks and colleagues' links.
   - Options:
     - (a) **a read-only decision record** (**backend**). The item read also answers a decided or withdrawn record, under the same role and scope rules, with an `outcome`: the decision, who made it, when, the reason, and the self-decision flag. The page then shows:
       - the band with the outcome state ("Approved", "Rejected", "Returned to author", "Retired", "Posted", …);
       - What changes as decided;
       - a "Decision" card in place of "Your decision", with facts only and no form: "Approved by Jonas Weber · 13 Nov 10:42", the reason or "Not stated", and "Self-approved (SuperAdmin)" when flagged;
       - the record's own page link.

       Until it ships, (b).
     - (b) frontend only: "No longer pending" inside the page frame. The record's own page link shows when this session read the item; otherwise "Pending approvals ↗" only. No decider is named.
     - (c) as today.
   - **Recommended: (a), with (b) until the backend ships.**
   - Why:
     - a decided record must read as a record, not as a form (brief; pla-sme invariant 19, workflow truth);
     - the person who follows a link must learn what was decided, by whom and when, without searching the record's history;
     - a form shown for a decided record invites a second decision that the server refuses;
     - an address outside the reader's roles still answers "No longer pending", so nothing leaks.
   - It adds a server read and changes what the page records on screen, so it is the owner's call.
   - Cost if wrong: one additive read per workflow (decided fields differ per record type), an OpenAPI change, one card. Without it, readers open the record's own page to read its history.
2. **Ask (owner): The page and the decision dialog show a raw dump of the record ("Record content", "Current record details"): ids, internal key names, "—". Keep it?**
   - Options:
     - (a) no: What changes, the server's named fields, is the record on the page; the dump leaves the page and the dialog. From a list row (page 41), the dialog shows What changes instead. The record read stays for the stale-record guard, which reads it without showing it;
     - (b) keep the dump on the page, collapsed, and show What changes in the dialog;
     - (c) as today.
   - **Recommended: (a).**
   - Why:
     - the dump repeats What changes in machine words, with ids where What changes gives names (owner rules: names and tags, not ids; no code names);
     - What changes already carries the effective dates, evidence and notes that QA asked the dump to show;
     - from a list row, the approver signs what changes, not a dump;
     - the record's own page link remains for anything else.
   - It removes a view, so it is the owner's call.
   - Cost if wrong: a reviewer who wanted a field What changes does not list (a technical column) opens the record's own page.
3. **Ask (owner): Should the approval page step through the inbox?** For example, ‹ previous · next › in the inbox's order and filters, and opening the next record after a decision.
   - Options:
     - (a) yes: steps in the band over the inbox pages already loaded (no new read), and after a decision the next record opens, or the inbox when none is left;
     - (b) no: the band states the record once with "Pending approvals ↗"; after a decision the page returns to the inbox as it was left, where the record is gone (today's 2026-10-17 rule, keeping the filters);
     - (c) as today (back to a bare `/approvals`).
   - **Recommended: (b).**
   - Why:
     - the inbox is one click away and already removes the decided record;
     - steps across keyset pages need more reads, or stop at a page edge;
     - opening the next record right after a decision changes a rule the owner set (back to the inbox).
   - Cost if wrong: an approver working through ten records clicks back to the inbox ten times; (a) can be added later from the cached pages.

## Rulings

1. **Ruling: the header is the eyebrow "Overview" and the h1 the record's title, in sentence case through page 41's `approvalTitleText` ("Alternate route", "17 Oct · restatement 2", "29 Oct · Morning").**
   - No breadcrumb, description or header action.
   - The browser tab reads "<title> · approval". "No longer pending" and "Approval not found" keep their h1 under the same eyebrow.
   - Why: owner header rule; the task page pattern (page 28: the record's own title); defect 2.
   - Cost if wrong: one heading.
2. **Ruling: an object band (`PageBand label="Approval"`) states the record once:**
   - the workflow as one neutral badge (classification, R-1: "Plant flow route");
   - the record line ("Version 1", "Revision 2"; nothing when absent);
   - the unit ("unit100", "Plant-wide");
   - the state badge (page 41's `ApprovalStateBadge`: "Draft", "In review (inputs changed)", …);
   - at the far end, the record's own page named by page 41's `workspaceLinkOf` (outlined, the main exit: "Plant flow ↗", "Review & close ↗", …; none for loss accounting), then "Pending approvals ↗" (flat), which opens the inbox address handed in `?back=`, else `/approvals`.

   Below 640 px the band is one summary button, "Plant flow route · Version 1 · Draft".
   - Why: owner band rule (object first, exits at the end with ↗); page 30's "event stated once"; each fact once (the description, the breadcrumb and Request › Workflow, Record, State, Unit); X2.
   - Cost if wrong: the Request facts move back into a card.
3. **Ruling: two framed cards in work order, What changes then Your decision, in one column at today's width.** No foot strip: there are no tabs or views.
   - Why: X20; read before deciding; an approval form needs no wider page (D2-2: keep sizes).
   - Cost if wrong: none.
4. **Ruling: "What changes" (was "What needs your approval") is a framed card with one help.**
   - Its body:
     - one muted line states the basis (ruling 5);
     - the table Field · <before label> · <after label> keeps every row, the "Changed" badge (neutral, with the word) and medium weight on changed rows; the primary tint goes;
     - "Show unchanged fields (n)" / "Show only what changes" stay;
     - values use page 41's value rules: short plant dates without the zone, one digit count per change, "Not set" for an absent side, money in the display currency.
   - Why: X20, D10; design system §13 rule 4 (state in the badge, not the row colour); defects 5, 7, 8, 18.
   - Cost if wrong: the tint returns as one class.
5. **Ruling: the basis line reads:**
   - full mode: "New record: no approved version before it, so every field needs your approval.";
   - diff mode: "Against the <before label>: 1 field changes." / "… 3 fields change.";
   - diff with none changed: "No field changes against the <before label>: only the version is new.";
   - compare mode: "<after label> beside the <before label>."

   Before labels stay the server's ("Approved version", "Approved budget", "Active version 3", "Superseded disposition", …), lower case mid-sentence.
   - Why: the comparison basis is a fact (pla-sme M4); defect 6 (grammar).
   - Cost if wrong: wording only.
6. **Ruling: "Your decision" is a framed card with one help. Its muted head line reads "Requested by Charlotte Evans · created 12 Nov 07:54 · decided by Manager (approver)":**
   - the requester through the shared actor words: the person's name; "Former user"; "System" for an automatic requester, such as a suggested duplicate stop; never "User <id>";
   - "created", the inbox's word for the same field (was "Submitted");
   - the approval roles, joined with " / ".
   - Why: each fact once (Request › Requested by, Submitted, Approval roles); the separation-of-duties rule can be checked only when the requester is named; defects 10, 11.
   - Cost if wrong: one line.
7. **Ruling: under the head line, a reason line in words, only where the request carries its own words:**
   - duplicate stop: "Suggested because both are from the same source" (the event page's words, `stop-links-text.ts`);
   - change proposal: "Trigger: Correction proposed" (`PROPOSAL_TRIGGER_LABELS`);
   - period review: "Inputs changed after submission: loss event changed" (`staleReasonText`, page 10 X21);
   - rule activation: the rule's description.

   Every other summary goes: its facts are in What changes, with names instead of ids and raw JSON.
   - Why: names and tags, not ids or code words; each fact once; defect 9.
   - Cost if wrong: the summary returns as one line.
8. **Ruling: one separation-of-duties line, by case, with no "server" on screen:**
   - **open to the reader**: "A request is never decided by the person who made it." (muted). For month lock: none (the help says it has no requester rule);
   - **refused**: one notice with the server's reason, naming every blocked decision together. Examples: "Approve and Reject are not open to you: A different approver must decide your own request.", or the workflow's own reason ("You closed the quantities; the materiality review needs someone else.", the posting proposer's reason). Where Retire stays open: "You can still retire your draft.", with Retire;
   - **SuperAdmin, the record's author**: a warning-toned line, "You requested this. As SuperAdmin you may decide it; the record will show "Self-approved (SuperAdmin)"." (the shared badge's words; "Self-decided" for a rejection, sign-off or review);
   - **SuperAdmin, someone else's request**: no SuperAdmin line (the help says it).

   The author comes from the item's `authorId`. For a restatement posting the requester is the correction's proposer, whom the item does not send, so there the SuperAdmin line stays general (backend flag). "You can decide here: …" goes: the buttons say it.
   - Why: the brief (the separation-of-duties line and refusal); pla-sme invariant 19; design system §13 rule 15 (an absent action says why); DECISIONS 2026-10-16 and 2026-10-19 (the self-decision is visible); defect 12.
   - Cost if wrong: wording only. Nothing changes in who may decide or what is recorded.
9. **Ruling: the decisions as today:**
   - command kinds: one primary (Approve, or Approve & activate); Return to author, Reject and Retire outline, apart on their own line, as page 37's destructive steps;
   - form kinds: the workspace form as built on its own page, unchanged inside the card (pages 10, 19, 30, 37 and the integration console own their looks).
   - Why: design system §13 rule 7; form rule (one primary, destructive apart); shared pieces stay shared.
   - Cost if wrong: one layout.
10. **Ruling: on this page the decision dialog shows no record view (the record is directly above):**
    - its title "<Decision>: <title>" and its confirmation text;
    - the supersede choice;
    - the reason field (40 px, page 41 A9);
    - beside the disabled confirm button, why ("Enter a reason to reject.", "Refresh the record first.");
    - the stale line "This record changed since you opened it. Refresh before deciding." with a Refresh button.
    - Why: each fact once; design system §13 rule 15; defect 14.
    - Cost if wrong: none.
11. **Ruling: a plan's Approve dialog reads "Approval reason (optional)" with the hint "Replaces the change reason in the history.", until the server stores the approval reason apart (page 34 Ask 34.1, approved in D21). Then the hint goes.** Return to author keeps its required "Reason".
    - Why: the same words as the plan page's own dialog (page 34 Q12); the audit effect is said where the decision is made.
    - Cost if wrong: one hint.
12. **Ruling: after a confirmed decision the toast stays ("Approved" · "<workflow>: <title>"), and the page returns to the `?back=` address, the inbox as it was left, else `/approvals`. The record is already gone from every cached page.**
    - Why: back links keep context (shared rule; page 41 ruling 18); today's 2026-10-17 rule kept.
    - Cost if wrong: one address.
13. **Ruling (with Ask 42.1 (b), until (a) ships): "No longer pending" shows inside the page frame:**
    - the eyebrow, the h1 "No longer pending";
    - one framed notice: "This record is not waiting for your approval any more: it was decided, withdrawn or is outside your approval roles." (today's words);
    - the record's own page link when this session's item read had it;
    - "Pending approvals ↗" (to the `?back=` address).

    With (a), a decided record in the reader's roles shows the read-only Decision card instead.
    - Why: see Ask 42.1.
    - Cost if wrong: see Ask 42.1.
14. **Ruling: one help per card, eyebrow "Approval" (the page's own name):**
    - **"About what changes"**:
      - What it shows: each field of the request against the version it replaces.
      - The predecessor per workflow:
        - master-data versions: the approved version of the same item in force at the draft's start;
        - plans: the version the draft supersedes, else the approved one;
        - policies: the one it is based on, else the approved one;
        - dispositions: the one it supersedes;
        - budgets: the approved budget of the unit and boundary;
        - rules: the active version;
        - period reviews and restatements: the approved revision before it;
        - change proposals: the approved figures against the new inputs;
        - no predecessor: the full content;
        - duplicate stops: the two stops side by side.
      - "Changed", "Show unchanged fields".
      - Money in your display currency.
      - Digits, and absent values.
    - **"About your decision"**:
      - Who decides: the approval roles at the record's unit.
      - Separation of duties for this workflow (from one per-kind table; month lock: none).
      - What your decision does, per workflow, in one or two sentences, from the workspace helps (ruling 18).
      - After deciding: the record leaves the list for everyone; every rule is checked again when you decide; a changed record must be refreshed first.

    Sentence case, no "server", "kind" or role codes.
    - Why: D10; hidden items above.
    - Cost if wrong: long dialogs.
15. **Ruling (with Ask 42.3 (b)): no steps in the band, no foot strip, and no "Next pending".**
    - Why: see Ask 42.3.
    - Cost if wrong: see Ask 42.3.
16. **Ruling: below 640 px:**
    - the band folds into its summary button;
    - the cards stack;
    - the change table stays a table of at most three columns (X16 stacks above three), with values wrapping;
    - the forms keep their own phone layouts;
    - no sideways scroll at 390.
    - Why: X16, X2.
    - Cost if wrong: none.
17. **Ruling: dates and times read in the short plant form ("26 Nov 02:30"; the year when not the current plant year), the zone named once by the shell.** The table holds a pending record's values, not an audit trail, so no full dates.
    - Why: owner date rule.
    - Cost if wrong: none.
18. **Ruling: the "What your decision does" sentences come from one per-kind table (`detail-help.ts`), worded from each workflow's own page help. No new rule is stated:**
    - versions: Approve uses the version from its effective start, and Supersede ends the approved one before it at that start; Retire means the draft is never used, its history stays, and it cannot be undone;
    - plans: Approve puts the version in force, and reconciled periods it covers get a plan change proposal; Return sends it back to its author with your reason;
    - FX, valuation policies, demand statuses: approved periods are revalued only through a change proposal;
    - period reviews: Approve fixes the revision, which never changes again; Reject returns it to its preparer with your reason and the failed lines;
    - restatement postings: the posting date and treatment are final once saved;
    - change proposals: Accept opens a new draft revision; Dismiss keeps the approved figures;
    - duplicate stops: Merge folds the duplicate into the kept stop; Keep both leaves both;
    - month steps and RCA closures: the step or closure in the words of pages 37 and 19.
    - Why: pla-sme §3.4 and the workflow helps already built; the audit effect is said before the decision.
    - Cost if wrong: wording in one table.
19. **Ruling: role gates unchanged: the route needs `canReachApprovals`; the item read decides what the reader sees (404 outside their roles); decisions as the server sends them.**
    - Why: pla-sme R3.
    - Cost if wrong: none.
20. **Ruling: shared changes reach their other callers, and are said once:**
    - the inline forms are unchanged (their pages own them);
    - `ChangeValue`, `change-format.ts`, the dialog and its fields change with page 41;
    - files that lose their last caller stay until the owner says to delete them: `approval-detail-summary.tsx` and, with Ask 42.2 (a), `approval-record-details.tsx`.
    - Why: owner rules "change everywhere and say so", "never delete files without asking".
    - Cost if wrong: none.
