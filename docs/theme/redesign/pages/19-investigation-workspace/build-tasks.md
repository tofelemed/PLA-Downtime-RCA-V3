# Build tasks — page 19 (Investigation workspace, `/rca/:caseId/*`)

**This list assumes the Recommended answer of every Ask** in `what-goes-what-stays.md` (Ask 1 A: six tabs kept; Ask 2 A: Closure review warning, priority and severity neutral; Ask 3 A: unverified causes as candidates; Ask 4 A: absence words; Ask 5 A: trace drills without a period link; Ask 6 A: checklist kept as a visible guide; Ask 7 A: Est. cost kept as typed, currency flagged). If the owner answers otherwise, the tasks marked with that Ask change; the rest stands. Rulings 1–46 and the SME check (`sme-check.md`) apply. **Nothing is built before the owner's go.**

Rules:
- Test first; tick a task when its tests pass.
- Files ≤ 400 lines (hard stop 500), components ≤ 150 lines, functions ≤ 40 lines, ≤ 4 parameters.
- Tokens only (no hex, no px font sizes); shared components, never copies; one tone map per field.
- Nothing added or removed beyond the Asks and rulings. **No file is deleted** (a file that empties keeps a re-export or its new role; deleting needs the owner's go).
- No business number in the browser beyond today's counts of the case's own list items (ruling 44).
- Every request, query key, route and URL anchor stays (`#rca-workflow`, `#causes`, `#action-<id>`, `?recommendation=`); the only added read is `GET /v2/rcas?q=` for the band selector (already used by the list).
- Run Vitest from `D:/` (uppercase), by folder, a few suites at a time.

## Build in phases

The workspace is too large for one commit. Each phase is test-first, verified at 1440 / 1000 / 390 day and night, and committed locally before the next:

| Phase | Scope | Depends on |
|---|---|---|
| A | Shell: header, band, case strip, section tabs, foot strip, notes, short dates, tone maps, absence words, the framed `CaseCard` with help | Page 10 build (band, strip, framed `Section`), page 18's answer to Ask 2 / Ask 4 (same maps) |
| B | Overview and the definition sub-page | A |
| C | Evidence: list, item, form | A |
| D1 | Analysis index and Causes; the tool frame | A |
| D2 | The nine tools and their dialogs (5-Why, fishbone, logic tree, fault tree, FMEA, event diagram, timeline, barrier, change) | D1 |
| E | Recommendations & actions, recommendation form, action forms (shared with My work and the action queue) | A |
| F | Links & outcome, Add a link, trace drills (Ask 5) | A |
| G | History | A |
| Close | Full verification, records, UI review (D15) | A–G |

B, C, D, E, F and G are independent once A is in; two may run in parallel worktrees, as pages 16 and 17 did.

## Files to change

Paths under `src/features/rca/` unless they start with `src/`.

### Phase A — shell

| File | Lines now → est. | Change |
|---|---:|---|
| `case/case-workspace-page.tsx` | 89 → ~100 | Header, band and strip render while the case loads and on error (ruling 45); `CaseFootStrip` under the routes; notes slot under the strip |
| `case/case-header.tsx` | 95 → ~30 | `PageHeader eyebrow={pageNameOf('/rca')} title="Investigation"`, `documentTitle` "<case title> · Investigation" (ruling 1); `DeleteCase` moves to `case/delete-case.tsx`; meta row and actions leave |
| `case/delete-case.tsx` (new) | — → ~50 | Today's `DeleteCase`, unchanged rules and words (ruling 12) |
| `case/case-band.tsx` (new) | — → ~80 | `PageBand label="Investigation" summary={title}`: `CaseSelect`, end: `CaseExportPdf`, `CaseExportMenu`, "RCA Analysis" + `ExitGlyph` main exit (list query kept from navigation state) (rulings 2, 3) |
| `case/case-select.tsx` (new) | — → ~70 | `ObjectSearchSelect mode="single" label="Investigation"` fed by `useRcaCases({ q })`, 20 a page, option hint = status word; choosing navigates to the same section of the chosen case (ruling 2) |
| `case/case-strip.tsx` (new) | — → ~95 | Status badge (tone + glyph), priority badge (neutral, "High priority" / "Priority not set"), unit, trigger, approved loss link, lock chip (ruling 4; Asks 2, 4, 5) |
| `case/case-trace.tsx` | 97 → ~85 | Trigger and approved-loss texts for the strip; approved loss links to `${basePath}/links#outcome` (Ask 5); dates short |
| `model/case-trace.ts` | 8 → ~75 | `triggerLinkOf` kept; `triggerText`, `lossLineTargetText(package)` ("Availability loss · 28.00 t · 17 Oct 08:00–09:00"), `lossLineCauseHref` (`/events/<causeEventId>` or `null` + "No cause stop: a period line"), `occurrenceTargetText` ("Occurrence · 3 stops") and its first-stop href (Ask 5) |
| `case/closed-case-notice.tsx` | 26 → ~45 | Becomes `CaseLockChip`: writers on a closed case "Closed: read only" + "Go to workflow"; readers "Read only" with the reason on hover and focus (ruling 4) |
| `case/case-nav.tsx` | 48 → ~30 | Six sections through `SectionTabs`; same labels, paths, test ids, `aria-current`; Overview active on `/definition` (ruling 5) |
| `src/features/ux-kit/page-layout/section-tabs.tsx` (new) | — → ~60 | Extracted from `PeriodSectionNav`: child-route links with `state`, underline look, `useSelectedInView`, nothing drawn below two tabs |
| `src/features/plan-dashboard/components/period-section-nav.tsx` | ~45 → ~25 | Uses `SectionTabs`; markup and behaviour unchanged |
| `model/case-sections.ts` (new) | — → ~35 | `CASE_SECTIONS` (path, label, test id) and `nextSectionOf(path)` for the foot strip |
| `case/case-foot-strip.tsx` (new) | — → ~45 | `PageFootStrip`: "opened 18 Oct · target 30 Nov · closed 18 Oct" (set dates only) and "Next: <tab> →"; none after History (ruling 6) |
| `case/definition/pending-draft-notice.tsx` | 23 → ~25 | `WarningNote`, words kept (ruling 7) |
| `case/overview/reevaluate-notice.tsx` | 30 → ~32 | `WarningNote`, words, Dismiss and link kept (ruling 7) |
| `case/components/case-card.tsx` | 51 → ~50 | Renders `Section framed` with `CardHelp` (`help` prop replaces `info`; `status` slot beside the title; `count` prop dropped by its callers); every RCA card changes at once (ruling 8) |
| `use-rca-format.ts` | 18 → ~30 | `dateTime`, `date`, `day` give the short plant form ("17 Oct 08:00", "30 Nov", year only when it differs) through the shared short formatter pages 13–17 use; exports keep their own ISO / UTC helpers (ruling 43) |
| `src/features/ux-kit/labels/status-tones.ts` | ~170 → ~200 | `RCA_CASE_STATUS_TONES['Closure Review'] = 'warning'`, `PRIORITY_TONES` all neutral (Ask 2); new `RCA_VERIFICATION_TONES`, `RCA_VERDICT_TONES` (effective success, not effective danger, insufficient evidence warning), `RCA_EVIDENCE_REQUEST_TONES` (pending warning, completed success) (ruling 10) |
| `model/absence-words.ts` (new) | — → ~40 | `priorityText`, `evidenceTypeText`, `requestStatusText`, `verifiedText` (kept signature, "Not verified"), `verifierText`, `methodText` (Ask 4) |
| `model/rca-labels.ts` | 91 → ~95 | `statusLabel` unchanged; `verificationLabel` unchanged words; tone lookups added |

### Phase B — Overview and definition

| File | Lines now → est. | Change |
|---|---:|---|
| `case/overview/overview-page.tsx` | 47 → ~55 | Progress with the "Guide" badge as card status; help content (rulings 11, 8) |
| `case/overview/case-stepper.tsx` | 84 → ~80 | Closed stage reached (✓, still `aria-current="step"`); a step shows glyph, label and its count fact; no rule hints (ruling 11) |
| `model/case-progress.ts` | 56 → ~60 | `hint` → `fact` (counts only); the rule texts move to `progress-help.ts`; done rules unchanged (Ask 6) |
| `case/overview/progress-help.ts` (new) | — → ~45 | Help parts: What it shows · How the steps are read (the five rule texts) · It is a guide (the gate is the Workflow card) |
| `case/overview/definition-summary.tsx` | 32 → ~45 | Help; actions "Edit definition" and `DeleteCase` (ruling 12); absence words |
| `case/workflow/workflow-panel.tsx` | 74 → ~70 | No Status line; renders `WorkflowSections` by state (ruling 13) |
| `case/workflow/workflow-sections.tsx` (new) | — → ~95 | Open: verdict, blockers, advice, moves; Closure review: request record, verdict, residual risk, approve / reject or who decides; Closed: result then Reopen or "Reopening needs an independent manager approver and a reason."; then root-cause rule and same-problem events (rulings 13, 15) |
| `case/workflow/workflow-facts.tsx` | 55 → ~70 | Split into `ClosureRecordFacts` and `RuleFacts`; verdict as `StatusBadge` + the frozen / so-far words (ruling 13) |
| `case/workflow/move-controls.tsx` | 85 → ~105 | `FormField hint` for residual risk and reason (ruling 9); each disabled move shows `moveBlockedReason` beside it (ruling 14) |
| `model/case-workflow.ts` | 118 → ~140 | `moveBlockedReason(move, blockers, input)`: "Clear the blockers above first.", "Write a reason to reopen." / "… to reject the closure." / "… to go back.", "Write the residual risk to request closure." |
| `case/workflow/workflow-help.ts` (new) | — → ~60 | The Workflow ⓘ word for word, the moves and who makes them, independence, frozen verdict, run-hour note |
| `case/overview/team-summary.tsx` | 23 → ~28 | Help (lock rule) |
| `case/definition/definition-page.tsx` | 90 → ~95 | Card help (`DEFINITION_INFO`); notes as `WarningNote` (ruling 16) |
| `case/overview/definition-fields.tsx` | 59 → ~80 | `FormPart` "Investigation" · "Problem and charter" · "Root cause"; ⓘ → hints; plant-format date field (ruling 16) |
| `case/definition/definition-read-view.tsx` | 56 → ~60 | Same parts as text; `priorityText` (Ask 4) |
| `case/definition/definition-draft-notice.tsx` | 26 → ~30 | Notes in `WarningNote` / info note look, buttons kept |

### Phase C — Evidence

| File | Lines now → est. | Change |
|---|---:|---|
| `case/evidence/evidence-list-page.tsx` | 116 → ~95 | No count; search with `aria-label`, no visible label, on the type-counts line; help (ruling 18) |
| `case/evidence/evidence-columns.tsx` (new) | — → ~85 | Columns moved out; request status badge; absence words; `StackedCell` lines below 640 px (rulings 19, 20) |
| `case/evidence/evidence-detail-page.tsx` | 99 → ~100 | Item card help; framed cards (ruling 21) |
| `case/evidence/evidence-facts.tsx` | 85 → ~90 | Short dates, "Verified by Farid, 18 Oct 18:00", request status badge, absence words |
| `case/evidence/evidence-form-page.tsx` | 88 → ~95 | Save disabled reason ("Enter a title." / "Files are still uploading.") (ruling 22) |
| `case/evidence/evidence-fields.tsx` | 83 → ~90 | `FormPart` parts; "Request due"; plant-format fields |
| `case/evidence/evidence-help.ts` (new) | — → ~50 | Evidence card and item help parts |

### Phase D1 — Analysis index, Causes, tool frame

| File | Lines now → est. | Change |
|---|---:|---|
| `case/analysis/analysis-index-page.tsx` | 64 → ~65 | Help; "Definition" link (ruling 23) |
| `model/analysis-tools.ts` | 60 → 60 | Logic-tree description "Causes by category, with their evidence; a person confirms each one." |
| `case/analysis/analysis-tool-page.tsx` | 46 → ~60 | "‹ All methods" above the card; card help from `tool-help.ts`; save-state badge in the head (ruling 24) |
| `case/analysis/tools/tool-record.tsx` | 127 → ~135 | `SaveState` exposed through the frame context for the head; the bar keeps the button and "Last saved …" |
| `case/analysis/tool-help.ts` (new) | — → ~120 | One help content per tool (description, completeness hints, policy rules; 5-Why refused phrases; fault tree basis and no cut sets; FMEA scoring) |
| `case/causes/causes-panel.tsx` | 80 → ~85 | `CaseCard` framed with help; "Locked" neutral badge with reason when `causesLocked` (ruling 31) |
| `case/causes/cause-item.tsx` | 64 → ~80 | Evidence names link to `${basePath}/evidence/<id>` (Ask 5); "No supporting evidence linked" (Ask 3); "Retired" neutral |
| `case/causes/cause-code-select.tsx` | 58 → 58 | "Retired" neutral |

### Phase D2 — tools and dialogs

| File | Lines now → est. | Change |
|---|---:|---|
| `case/analysis/tools/tool-dialog.tsx` | 71 → ~70 | `info` shows as the one-line description under the title (no ⓘ in a dialog title); NodeDialog, EventDialog, ConnectionDialog follow |
| `case/analysis/tools/five-why/five-why-tool.tsx` | 98 → ~110 | Titled parts; depth badge; "Ask another why" disabled reason (ruling 25) |
| `case/analysis/tools/five-why/five-why-steps.tsx` | 82 → 82 | Unchanged (part title moves up) |
| `case/analysis/tools/fishbone/fishbone-category.tsx` | 78 → ~70 | No count pill (ruling 26) |
| `case/analysis/tools/fishbone/add-cause-dialog.tsx` | 46 → ~45 | Title "Add cause · <category>"; example as the field hint |
| `case/analysis/tools/logic-tree/logic-node-item.tsx` | 123 → ~125 | Unverified Cause: neutral "Cause (not verified)"; ticked: success "Confirmed root cause" / "Verified" with glyph (Ask 3) |
| `model/logic-tree.ts` | 82 → ~85 | `treeCounts` adds `confirmedCauses`; counts line "n cause nodes (n confirmed)" (Ask 3) |
| `case/analysis/tools/logic-tree/logic-tree-tool.tsx` | 140 → ~140 | Counts words |
| `case/analysis/tools/logic-tree/node-dialog.tsx` | 47 → 47 | Description words (ruling 27) |
| `case/analysis/tools/fault-tree/top-event-probability.tsx` | 26 → ~25 | "Top event probability: …" (ruling 28) |
| `case/analysis/tools/fmea/fmea-model.ts` | 43 → 43 | "Scored with the RCA policy rules when saved" (ruling 29) |
| `case/analysis/tools/fmea/fmea-rows.tsx` | 111 → ~125 | "Needs action" warning badge; stacked fields below 640 px |
| `case/analysis/tools/fmea/fmea-table.tsx` | 52 → ~50 | Shared table header class |
| `case/analysis/tools/event-diagram/diagram-canvas.tsx`, `event-node.tsx` | 62, 28 → 60, 28 | Severity badge and legend neutral (Ask 2) |
| `case/analysis/tools/timeline/timeline-tool.tsx` | 131 → 131 | Short dates through `useRcaFormat` (no code change beyond the hook) |

### Phase E — Recommendations & actions (shared with My work › RCA actions and the action queue)

| File | Lines now → est. | Change |
|---|---:|---|
| `case/actions/actions-page.tsx` | 26 → ~30 | Actions card without count; help |
| `case/actions/recommendations-section.tsx` | 102 → ~100 | No count; help; filters one line, unlabelled, fixed widths; "Tasks ↗" (ruling 32) |
| `case/actions/recommendation-columns.tsx` | 38 → ~60 | Status badge with glyph; stacked lines below 640 px (ruling 33) |
| `case/actions/recommendations-help.ts` (new) | — → ~40 | Recommendation help (statuses, closure rule, tasks ≠ actions, Est. cost currency not recorded: Ask 7) |
| `case/actions/create-task-button.tsx` | 116 → ~116 | `TasksLink` → flat "Tasks" + `ExitGlyph` |
| `case/actions/recommendation-form-page.tsx` | 118 → ~125 | `FormPart` "Recommendation" · "Plan"; "Due" (ruling 38) |
| `actions/action-row.tsx` | 60 → ~75 | Head line order; disclosure parts Completion · Baseline · Verdict · Realized (rulings 34, 36) |
| `actions/action-status-controls.tsx` | 100 → ~110 | Status badge when the user cannot change it; verification `StatusBadge` from `RCA_VERIFICATION_TONES` (rulings 10, 34) |
| `actions/action-meta.tsx` | 59 → ~62 | `verifierText`, `methodText` (Ask 4) |
| `actions/action-links.tsx` | 68 → ~70 | Task-completed hint as a note (ruling 35) |
| `actions/action-verdict.tsx` | 47 → ~45 | `StatusBadge` from `RCA_VERDICT_TONES` with glyph |
| `actions/exposure-coverage.tsx`, `action-baseline.tsx` | 20, 65 → 20, 65 | Durations through `DurationText` |
| `actions/action-form.tsx` | 113 → ~125 | `FormPart` "Action" · "Verification plan" · "Claim"; plant-format dates; disabled reason (ruling 37) |
| `actions/action-edit-form.tsx` | 87 → ~95 | Same parts; locked window keeps its reason |
| `case/actions/actions-help.ts` (new) | — → ~70 | Actions help (separation of duties, owner access, verification states, frozen thresholds, verdict rules, baseline correction) |

### Phase F — Links & outcome

| File | Lines now → est. | Change |
|---|---:|---|
| `case/links/links-page.tsx` | 22 → ~40 | Links card help; "Add a link" card for writers on open cases; Outcome card with `id="outcome"` (rulings 39–41) |
| `links/links-tab.tsx` | 104 → ~80 | Rows via `link-row.tsx`; closed note kept |
| `links/link-row.tsx` (new) | — → ~75 | Target text and links from `model/case-trace.ts` (Ask 5); "Show package" / "Hide package"; stacked below 640 px |
| `links/add-link-form.tsx` | 110 → ~110 | `FormPart`; rendered in its own card |
| `outcome-panel.tsx` | 87 → ~95 | Three columns with dividers; help with the server note and basis; verdict badge in Realized; stacked heights on phones (ruling 41) |
| `components/approved-impact.tsx` | 73 → ~80 | Opt-in `basisInHelp` (the outcome passes it; the evidence package keeps the sentence); currency once ("4,200.00 USD") everywhere it shows |
| `case/links/links-help.ts` (new) | — → ~60 | Links and Outcome help parts |

### Phase G — History

| File | Lines now → est. | Change |
|---|---:|---|
| `case/history/history-page.tsx` | 39 → ~45 | Help (ruling 42) |
| `case/history/history-entry-item.tsx` | 53 → ~75 | Stacked entry below 640 px (when · by, then the change) |
| `src/features/ux-kit/labels/rca-labels.ts` | ~160 → ~170 | `RCA_HISTORY_ENTITY_LABELS` in words ("Actions", "5-Why", "Knowledge entry"); field `postAction` "Effectiveness result" |

Every file stays under 400 lines; the largest touched is `status-tones.ts` at ~200.

## Tests to write first

Fixtures: the closed HDPE-TRAIN case as the before screenshots show it (status Closed, priority High, consequence Significant, unit HDPE Extruder 1, opened 18 Oct, target 30 Nov, closed 18 Oct 18:11; two links, the first an event "downtime" from 17 Oct 08:00, the second a loss line with `line { kind: 'availability', quantity: '28', uom: 't', causeEventId, segmentStart, segmentEnd }`; outcome 28 t / 4,200 USD contribution margin; four evidence items; three typed causes; two recommendations Done; two actions Done, one verdict `insufficient_evidence`); the draft case of the baseline (Draft, priority null, no links, one evidence item, no team); an Analysis-state case with readiness blockers `CONSEQUENCE_CLASS_MISSING` and `CODED_CAUSE_REQUIRED`; a Closure-review case with `approver.canApprove` false. Auth through `@/test/acting-user` (`actAs('reliability_engineer' | 'manager_approver' | 'production_engineer' | 'operator' | 'production_accountant')`).

**Phase A — `case/page19-shell.test.tsx` (new)**
- `header is the eyebrow and the title`: text "RCA Analysis" above the single h1 "Investigation"; no breadcrumb nav; `document.title` starts with the case title and ends "· Investigation".
- `band: selector first, exits last`: group "Investigation" holds a combobox named "Investigation" whose value is the case title (`title` attribute = full title); then "Export PDF", "Export", and the last child is a link "RCA Analysis" with the exit glyph; `actAs('operator')` → no "Export PDF".
- `selector keeps the section`: on `/rca/c1/evidence` choosing "Pelletiser cutter vibration…" navigates to `/rca/c2/evidence`; the list request carries `q`.
- `phone band`: below 640 px (media mock) one button named with the case title opens a sheet with the selector, exports and exit.
- `case strip`: one status badge "Closed" with `data-tone="success"` and an icon; a neutral badge "High priority"; "HDPE Extruder 1"; link "Stop · 17 Oct 08:00" to `/events/e1`; link "+1 more event" absent (one event); link "Approved loss 28.00 t · 4,200.00 USD" to `/rca/c1/links#outcome`; as operator the approved loss reads "28.00 t" only.
- `draft strip`: "Draft" neutral, "Priority not set", "Not linked to an event", "No approved loss yet" (no links).
- `lock chip`: writer on closed → "Closed: read only" and link "Go to workflow" to `#rca-workflow`; `actAs('production_accountant')` → "Read only" whose accessible description names reliability engineers and manager approvers; no `closed-case-notice` banner element below the tabs.
- `tabs`: nav "Investigation sections" with six links in order, `tab-overview` … `tab-history`, the current with `aria-current="page"`; `/rca/c1/definition` marks Overview.
- `foot strip`: on Overview "opened 18 Oct · target 30 Nov · closed 18 Oct" and link "Next: Evidence →" to `/rca/c1/evidence`; on History no "Next"; the draft shows "opened 24 Oct" only.
- `notes`: a retained definition draft shows the warning note on Evidence with its link; the re-evaluate notice only on Overview.
- `loading keeps the frame`: while the case loads the band and its selector render; a failed load shows the error with Retry and no "No …" text.
- `short dates everywhere`: no text matches `/\d{4}-\d{2}-\d{2}/` on any tab with the closed fixture.

**`src/features/ux-kit/page-layout/section-tabs.test.tsx` (new)** — links keep `state`; the active link scrolls into view; one tab draws nothing. **`src/features/plan-dashboard/page10-period-tabs.test.tsx`** runs unchanged.

**`model/case-trace.test.ts` (new)** — `lossLineTargetText` → "Availability loss · 28.00 t · 17 Oct 08:00–09:00"; `lossLineCauseHref` → `/events/e1`, `null` without `causeEventId`; `occurrenceTargetText({ eventIds: [a, b, c] })` → "Occurrence · 3 stops" and first-stop href; `triggerLinkOf` unchanged.

**`model/case-sections.test.ts`**, **`model/absence-words.test.ts`** — next section per path; "Not set", "Not recorded", "No request", "Not verified", "Not named", "Not stated".

**`src/features/ux-kit/labels/status-tones.test.ts` (extend)** — Closure Review warning; every priority neutral; verdict and verification maps.

**Phase B — `case/overview/page19-overview.test.tsx` (new)**
- `progress is a guide`: card "Progress" with a neutral badge "Guide"; steps read "4 evidence items", "Root cause written down", "2 actions, 2 done"; none of the old rule hints is visible; the help holds them word for word; on the closed case the Closed stage has the check icon and `aria-current="step"`.
- `one help per card`: Progress, Definition, Workflow, Team each have exactly one `/^About this card: /` button; no ⓘ toggletip remains.
- `delete lives on Definition`: writer on the draft → "Delete" in the Definition card head, confirm "Delete this investigation?"; none on the closed case; none in the band.
- `workflow by state`: closed → no "Status" line; first fact "Closure approved by Maryam, 18 Oct 18:11", verdict badge "Not enough evidence yet" (`data-tone="warning"`) with "(frozen when closure was requested)", then residual risk with the run-hour note, then (reza) the reason field with its hint and "Reopen the investigation" disabled with "Write a reason to reopen." beside it; farid sees "Reopening needs an independent manager approver and a reason." and no move.
- `analysis state`: blockers list "Needed to accept the investigation" before the move; the move is disabled with "Clear the blockers above first."; the gate links stay (`gate-link-definition`, `coded-cause-link`).
- `closure review`: reza not independent → "Waiting for an independent manager approver…" and no Approve / Reject.
- `definition sub-page`: parts "Investigation", "Problem and charter", "Root cause" (`FormPart` headings); the charter and root-cause hints visible as text under their labels; "Back to overview", "Discard changes", "Save investigation" unchanged; closed → read view with "Priority not set" on the draft fixture.

**Phase C — `case/evidence/page19-evidence.test.tsx` (new)**
- No count beside "Evidence"; the search has `aria-label` "Search evidence" and no visible label; type counts "Time series 1".
- Request status badge "Done" success; the Verified column reads "Verified" / "Not verified" (a null `verified` too); a null type reads "Not recorded"; no request → "No request"; an overdue request keeps the warning "Overdue".
- Below 640 px rows stack with every fact; a row still opens the item.
- Item page: "‹ All evidence", one help on the item card, "Verified by Farid, 18 Oct 18:00".
- Form: parts Details / Classification / Evidence request / Files; label "Request due"; Save disabled with "Enter a title."

**Phase D1/D2 — `case/analysis/page19-analysis.test.tsx` (new)**
- Analysis methods: help, link "Definition" (no "Case"), logic-tree tile text as ruled; nine tiles and statuses unchanged.
- Causes: framed card with one help; in Closure review a neutral "Locked" badge whose description gives the reason; evidence names are links to the evidence items; a cause without evidence reads "No supporting evidence linked"; a retired code badge is neutral.
- Tool page: "‹ All methods" above; one help; head badge "Saved" (success) with "Last saved 18 Oct 17:59".
- 5-Why: part headings Problem / Why steps / Root cause / Checklist; badge "3 of 5 guideline levels"; "Ask another why" disabled with "Answer why 3 first."
- Fishbone: no count badge in category heads; dialog title "Add cause · Machine (Equipment)", the example as hint, no ⓘ in the title.
- Logic tree: an unverified Cause node shows "Cause (not verified)" neutral and no danger badge; a ticked one "Confirmed root cause" success with icon; counts "2 cause nodes (1 confirmed)".
- Fault tree: "Top event probability: …" / "Not available: a basic event has no probability".
- FMEA: no "server" text; "Needs action" warning badge; tables use the shared header class.
- Diagram: severity badge and legend neutral.
- Update `case/analysis/analysis-dialogs.test.tsx` and `analysis-read-only.test.tsx` (see below).

**Phase E — `case/actions/page19-actions.test.tsx` (new)**
- Recommendations: no "2 · 2 closed"; filters without visible labels (`aria-label` Status, Priority); link "Tasks" with exit glyph; status badge with icon; operator: no Est. cost.
- Actions: no count; on the closed case each row shows a status badge "Done" (no select); verification badge tones (`not_planned` neutral, `due` warning, verdict tones); Verifier "Not named", method "Not stated".
- Owner access: `actAs('production_engineer')` as leila on an open case → her action's select offers open / in progress only; others' rows show badges.
- Task-completed hint is a note, not a badge.
- Add action form parts Action / Verification plan / Claim; "Add action" disabled with "Enter the action's title."
- Recommendation form parts; label "Due".

**Phase F — `case/links/page19-links.test.tsx` (new)**
- Event row "Stop · 17 Oct 08:00" links to the event; loss-line row "Availability loss · 28.00 t · 17 Oct 08:00–09:00" with a link to its cause stop, or "No cause stop: a period line"; occurrence row "Occurrence · 3 stops".
- "Show package" / "Hide package" toggles `evidence-package`; heading "Evidence package".
- "Add a link" is its own card for writers on an open case; closed → the note "This investigation is closed: reopen it to add a link." in the Links card and no add card.
- Outcome: no inner boxes (`outcome-panel` children are columns); "4,200.00 USD" once, no "USD: "; the basis sentence only in the help; operator: two columns.
- Below 640 px link rows stack.

**Phase G — `case/history/page19-history.test.tsx` (new)**
- Dates "19 Oct 18:44"; "Changed: Actions · 5-Why · Knowledge entry" (no "RCA five why analyses"); `postAction` reads "Effectiveness result"; pager "Page 1 of 3" unchanged; stacked below 640 px.

## Existing tests and e2e specs to update

| Test | Change |
|---|---|
| `case/case-shell-redesign.test.tsx` | Tabs: segmented class assertions → `SectionTabs` underline; header meta row → strip (`case-status`, `case-trace` test ids kept inside the strip); closed banner → lock chip; ⓘ → help buttons |
| `case/case-detail-cleanup.test.tsx` | "About …" ⓘ → `About this card: …`; "Case definition" → "Definition" |
| `case/case-shell-dialogs.test.tsx` | Delete from the header → Definition card; Export menu inside the band; workflow textareas' explanations as hints |
| `case/case-export-pdf.test.tsx` | Renders in the band; states unchanged |
| `rca-detail-workspace.test.tsx` | Viewer rows: status badge, no disabled select; "Back to overview" kept |
| `rca-traceability.test.tsx` | Retired code badge tone neutral; History entity words; coded-cause blocker link kept |
| `rca-qa-audit-flows.test.tsx`, `rca-retest-round3.test.tsx`, `rca-marun-fixes.test.tsx` | "Closed investigation — reopen to change" → "Closed: read only"; ISO dates → short; verdict badge look; run-hour note position |
| `rca-effectiveness-coverage.test.tsx` | "without data" duration through `DurationText` |
| `rca-u3-links.test.tsx`, `rca-u3-flows.test.tsx` | Link target texts; "Evidence" button → "Show package" |
| `rca-reevaluate-depth.test.tsx` | Notice in the warning-note look; words unchanged |
| `case/analysis/analysis-dialogs.test.tsx` | Dialog ⓘ → description line; "Add cause · …" title |
| `case/analysis/analysis-read-only.test.tsx` | "Not verified" read-only line kept; badge words per Ask 3 |
| `case/actions/actions-pages-redesign.test.tsx`, `case/evidence/evidence-pages-redesign.test.tsx` | Count pills gone; filter labels → `aria-label`; form parts |
| `pages/rca-list-cleanup.test.tsx`, `pages/case-table.tsx` tests | Only if page 18 adopts the same priority words and tones (Ask 2, Ask 4) |
| `src/features/plan-dashboard/page10-period-tabs.test.tsx`, `page10-period-page.test.tsx` | Run unchanged (SectionTabs extraction) |
| `e2e/personas/hdpe-rca-workspace.spec.ts` | Unchanged selectors (`edit-definition`, `tab-*`, "Back to overview"); run |
| `e2e/personas/reliability-rca-case.spec.ts` | `case-status` now in the strip (same id); "Advanced link by reference" inside the Add a link card |
| `e2e/rca-integration-rca01-03.spec.ts` | `getByRole('button', { name: 'Evidence' })` → "Show package"; `case-detail` kept on the workspace root |
| `e2e/marun-hdpe-tiers-readonly.spec.ts`, `e2e/personas/*refusals*.spec.ts`, `e2e/a11y.spec.ts` | Run; adjust only if they read the closed banner or the header meta row |

## Shared pieces reused (no copies)

`PageHeader eyebrow`, `PageBand`, `ObjectSearchSelect`, `ExitGlyph`, `PageFootStrip`, `Section framed`, `CardHelp` / `CardHelpContent`, `StatusBadge` + `toneIcon`, `WarningNote`, `FormPart` / `FormField hint`, `DataTable` (`rowsHaveLink`, `rowLabel`), `StackedCell`, `DurationText`, the shared plant-format date and time fields, `useSelectedInView`, `SelfDecisionBadge`, `DisabledReason`, `useRcaCases`, `pageNameOf`.

Shared changes, said once (owner rule "change everywhere and say so"):
- `SectionTabs` replaces the body of page 10's `PeriodSectionNav` (same look and behaviour there).
- `PRIORITY_TONES` neutral (Ask 2) changes Task priority badges too (`tasks/components/task-badges.tsx`, pages 27–28) and the RCA list (page 18); `RCA_CASE_STATUS_TONES` "Closure Review" warning shows on the list, My work and the dashboard tiles that use it.
- `CaseCard` becomes the framed card with help for every RCA case card; `use-rca-format` short dates reach every RCA screen that uses it (list, knowledge base, bad actors); exports are not affected.
- Action components are shared with My work › RCA actions and the action queue: the head line, status badge for read-only rows, verification and verdict tones and absence words show there too.
- `ApprovedImpact`: currency once everywhere; `basisInHelp` opt-in on the Outcome only.

## Out of scope — backend, another page or the owner (flagged, not built)

- **Period link from an approved loss line** (Ask 5 option B): the period page needs `planId`; the stored package has `periodId` only. Either a route by period id or `planId` in the package.
- **Checklist steps from the server** (Ask 6 option B): readiness could send the five steps with their state, so the guide and the gate share one source.
- **Currency of a recommendation's estimated cost** (Ask 7): a field, a migration, the form, the table and the CSV.
- **Neighbour steppers** in the band (ruling 2) and **an action sub-page** (ruling 36): not built; revisit at the post-build review.
- **Server gate messages** shown in their own words (codes other than the five mapped ones) stay as sent.
- **Page 18** owns the list's columns; it should take the same answers to Asks 2 and 4 (shared maps).
- **Records outside this folder** at the records step: `word-changes.md`, `changes-tracker.md`, the `page-order.md` tick, `plans/DECISIONS.md` (the owner's answers to C1-10 / C1-11 and the Asks), and `.claude/skills/rca-sme/references/page-checks.md` §19 and `doc-code-gaps.md` (T2, T3, T4, K2–K6 resolved or moved).
- **Live captures and data**: the closed case and the draft case exist on HDPE-TRAIN; a case in Analysis, Monitoring or Closure review (blockers, Verify now, approve / reject, an overdue request) needs data. Seeding or a full-plant e2e waits for the owner's go (CLAUDE.md). Check whether the demo plant (Demo Org › HDPE) holds an investigation; if not, say so in the review instead of creating one.

## Close

- [ ] Lint, typecheck (`npm run typecheck`), build.
- [ ] Unit tests by folder: `rca/case` (shell, overview, evidence, analysis, actions, links, history, each alone), `rca` root suites in chunks, `ux-kit/page-layout`, `ux-kit/labels`, `plan-dashboard` page 10 suites, `tasks` (priority tones), `my-queue` (shared action rows).
- [ ] Screenshots on the :8071 preview, HDPE-TRAIN (closed case and the draft), and the demo plant if it has a case:
  - every tab and sub-page: definition, evidence item, evidence form, each tool page and its dialog, recommendation form, add action, cancel action, add a link with a picker, the help of each card;
  - roles admin, reza, maryam, farid, leila, omid, sara, neda;
  - widths 1440 / 1000 / 768 / 390, day and night; no sideways page scroll (the event-diagram canvas scrolls in its own box).
- [ ] Records:
  - `word-changes.md`:

    | Where | Was | Now |
    |---|---|---|
    | Header | breadcrumb "RCA Analysis ›" + case title h1 | eyebrow "RCA Analysis", title "Investigation" |
    | Header meta | "· opened 2026-10-18 · target 2026-11-30 · closed 2026-10-18" | foot strip "opened 18 Oct · target 30 Nov · closed 18 Oct" |
    | Header meta | "Triggered by: Stop from 2026-10-17 08:00" | strip "Triggered by Stop · 17 Oct 08:00" |
    | Header meta | "Approved loss 28.00 t / 4,200.00 USD" | strip "Approved loss 28.00 t · 4,200.00 USD" (link) |
    | Priority | "High" badge; null "Medium" | "High priority"; "Priority not set" |
    | Under tabs | "Closed investigation — reopen to change · Go to workflow" | strip "Closed: read only · Go to workflow"; readers "Read only" |
    | Workflow | disabled "Reopen the investigation" | + "Write a reason to reopen." |
    | Workflow | — | "Reopening needs an independent manager approver and a reason." |
    | Progress | five rule hints | count facts; "Guide" badge |
    | Evidence | "Evidence 4", "Search evidence" label, "Time Series 1", "Pending" (no request), Verified "Yes" / "No", "Note" | no count, no label, "Time series 1", "No request", "Verified" / "Not verified", "Not recorded" |
    | Evidence form | "Due date" | "Request due" |
    | Analysis | "Case definition" | "Definition" |
    | Logic tree | "Failure, modes, hypotheses and verified causes, with evidence." | "Causes by category, with their evidence; a person confirms each one." |
    | Logic tree | red "Root cause"; "2 root causes" | "Cause (not verified)"; "2 cause nodes (1 confirmed)" |
    | FMEA | "Scored by the server…", "needs action" | "Scored with the RCA policy rules when saved", "Needs action" |
    | Causes | — | "No supporting evidence linked"; "Locked" |
    | Recommendations | "2 · 2 closed", "Open Task Management", "Due date" | —, "Tasks ↗", "Due" |
    | Actions | "Actions 2", Verifier "—", method "—" | —, "Not named", "Not stated" |
    | Links | "Evidence" / "Hide evidence"; "Approved loss line" with no target | "Show package" / "Hide package"; "Availability loss · 28.00 t · 17 Oct 08:00–09:00" |
    | Outcome | "USD: 4,200.00 USD" | "4,200.00 USD" |
    | History | "RCA five why analyses", "Post action" | "5-Why", "Effectiveness result" |
    | Dates | "2026-10-17 08:00" | "17 Oct 08:00" |
  - a `changes-tracker.md` entry per phase; the `page-order.md` tick for page 19; a local commit per phase on `feat/forge-redesign`.
- [ ] Post-build UI review (D15) recorded in `ui-review/page-19.md`, then the page is called done.
