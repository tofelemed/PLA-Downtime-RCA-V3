# What changed on 14 and 15 November 2026

A summary of the redesign work done over the last two days on branch `feat/forge-redesign`. Nothing was pushed or deployed outside the dev machine.

## At a glance

| What | Count |
|---|---|
| Commits on the branch | 233 |
| Pages redesigned and merged | 35: pages 29–63 |
| Earlier pages touched again | 3, 4, 5, 13–17, 19, 21, and the app shell |
| Frontend code | 1,455 files changed |
| Backend code and tests | 280 files changed |
| e2e test specs | 56 files changed, updated but not run |
| Database migrations added | 8 |
| Your decisions recorded | 16 (D21–D36) |
| Backend rebuilt | at least 6 times, each with your go; frontend image rebuilt as each section ended (D7) |

Each page went through the same steps:
1. before screenshots;
2. a proposal with questions;
3. your answers;
4. the build;
5. tests;
6. screenshots on both plants and for every role;
7. a UI review;
8. fix rounds.

All 35 pages have finished every step. **Every review row is closed:** each one is seen on screen, proven by a test, or decided by you.

---

## 1. Your decisions (D21–D36)

The full text is in `docs/theme/redesign/plan.md` §1 and `plans/DECISIONS.md`.

**Approvals of whole sections:**
- **D21:** all recommended answers for Daily operations (pages 29–38), backend changes included. Month close counts declared periods, and a corrected baseline applies to both figures.
- **D22:** all recommended answers for Overview (pages 39–42). An approved baseline correction stays in force until it is replaced.
- **D23:** the page order for 43–63; the three sections were proposed together.
- **D24:** all recommended answers for pages 43–63, with three choices made separately:
  - the audit log is append-only;
  - a second person is needed for calendars and rate imports;
  - deleting a user stays allowed, with a warning.

**Plans:**
- **D25:**
  - The plans list is ordered by window start.
  - The server requires a change reason.
  - A demo draft plan may be created for screenshots.
  - HDPE-TRAIN's plan version 1 is left as recorded.

**Rebuilds and test data:**
- **D26:**
  - backend rebuild for fix round 3;
  - demo-plant drafts and delegations for screenshots;
  - "In force" stays green on every page.

**Record pages, titles and feeds:**
- **D27:**
  - The unit page and the asset page follow one pattern.
  - Codes & failures titles follow the tab.
  - A calendar says how it was published.
  - The Connectivity feed shows the age of its last message.

**Answers on the reviews of pages 30–62:**
- **D28:**
  - the plan select marks the version in force;
  - later plan drafts have no Unit field;
  - closure facts are shown once;
  - the loss accounting card shows every setting and is decided on the approval page;
  - cause descriptions show for every reader;
  - Valuation cards have titles;
  - "State engine:" reads "Unit state:";
  - HDPE-TRAIN's built-in PI source default stays.

**More test data and wording:**
- **D29:** standby demo data; the user list's button reads "Grant access…".
- **D30:**
  - backend rebuild for fix rounds 4–5;
  - a zero-valued loss says why (for example, "demand not constrained").

**Month close and reports:**
- **D31:**
  - The month close counts only days that have ended.
  - A missing OT target blocks the close.
  - The reports follow the month close's coverage rule.
  - A stale tolerance warns in words.

**Rebuilds, data and the closing rule:**
- **D32:** the last-but-one backend rebuild. The burst of notifications about HDPE-TRAIN periods missing an OT target is accepted.
- **D33:**
  - more demo-plant data for screenshots;
  - review rows that cannot be captured are closed as "proven by tests".

**Charts and wording:**
- **D34:** charts keep their industry-standard colours (red for unplanned stops and losses). Only axes, gaps and labels change.
- **D35:**
  - the Retire rule dialog offers an optional "Why";
  - a rejected RCA closure reads "Rejected" everywhere;
  - "Reopened" shows only on steps that had been signed.

**Final rebuild and e2e:**
- **D36:**
  - the final backend rebuild;
  - the full e2e run is left for a session you schedule.

---

## 2. Pages changed

Every page now follows the same page pattern:
- **Header:** the menu-section eyebrow and the title.
- **Band:** one band for scope and filters, which folds into a summary button on phones.
- **Cards:** one card look, with one help button per card.
- **Phones:** tables stack below 640 px, and no page scrolls sideways at 390 px.
- **Controls:** 40 px in forms.
- **Wording:** absence words such as "Not set", not dashes; plain wording, with no "server", "engine" or code names.
- **Badges:** status badges in the shared tones.

### Daily operations

| Page | What changed |
|---|---|
| 29 Event Hub | Filter band, window figures card, Current stops card, Events card. Below 1280 px the states fold under the Kind cell so the table fits. |
| 30 Event page | Object band, state strip, report cards, detail tabs, foot strip.<br>Evidence lists Start then End.<br>The coding history leaves out empty parts.<br>The derived-stop source reads "Unit state".<br>A zero-valued loss says why.<br>The state strip now sticks below the app header instead of sliding under it. |
| 31 Event form | One Details card in titled parts, a leave prompt for drafts, an impacted-periods note, and a gate test for its routes. |
| 32 RCA trigger policy | Views, report cards, a message under each field, and the method picker. "Why this change" is shown once. |
| 33 Plans list | Band, Plan list card, version in force. Ordered by window start, newest first. |
| 34 Plan page | Object band; Version, Periods, Approval and History cards.<br>The version select marks the version in force.<br>The Periods select no longer overflows at 390 px.<br>Clearer history words. |
| 35 Plan form | Details card, read-only band and its gates. The change reason is kept and always sent; later drafts have no Unit field. |
| 36 My work | One card per tab, a shared tab row, and Review & close for submitted periods. |
| 37 Month close | Band, section tabs and one card look.<br>States what the close leaves out, counting ended days only.<br>"Declared target missing" on the periods it affects.<br>"Days not certified" comes from the server. |
| 38 Measurement uncertainty | Unit band, one card, the whole budget record, and the tolerance in force.<br>The new-budget form gets headings and labels.<br>A stale tolerance warns in words. |

### Overview

| Page | What changed |
|---|---|
| 39 Dashboard | Band, one card look, tile drills, the declared-plant OEE line, the work lists' periods.<br>The chart pass: short plant dates on time axes, lines that break over empty days, unclipped Pareto labels. Colours unchanged. |
| 40 Reports | Daily production first, operators limited to the Shift handover, each report's own controls in the band and the address, card helps, stacked rows, drills, short dates, the handover note form. The coverage notes say "plan or declared target". |
| 41 Pending approvals | Band, one card, each state shown once, named links, "Only what I can decide" on by default.<br>The RCA closure row names who requested it.<br>Titles name their period, stop or version.<br>"Proposed" has one look. |
| 42 Approval detail | Object band, What changes, Your decision, and the decided record.<br>Closure facts are shown once.<br>Decided records compare against the version in force when they were decided.<br>Returned and reopened states read correctly; a rejected closure reads "Rejected". |

### Configuration

| Page | What changed |
|---|---|
| 43 Setup guide | `/master-data` now opens the Setup guide; band, Plant records card, readiness card, phase views. The step gates match what each role may open. |
| 44 Organizations & plants | Framed cards, stacked phone rows, one help each. A delete that is not allowed shows the trash disabled, with the reason. |
| 45 Units list | List band, framed card, a Site column when a plant has more than one site, stacked rows. |
| 46 Unit page and form | Band and a Details card in titled parts. The same pattern as the asset page: Retire at the band's end, the name in the band; when both extra cards are empty, one note replaces them. |
| 47 Assets and standby | Asset list, page and form; standby registrations, measures and log; the "Critical" level; a Stop column; the sidebar entry opens the first page a role may open. |
| 48 Plant structure | Plant hierarchy and plant flow. Readers no longer see "Add unit" or links to pages that refuse them. |
| 49 Products | Products list, product page and new product. No preselected plant scope; the legacy cost is read-only. |
| 50 Codes & failures | Code libraries, rules, the code and rule pages, the failure dictionary and its import.<br>Titles follow the tab.<br>Retire asks an optional "Why". |
| 51 Production rules | Stop and plan policy ("Stop detection", no "engine"), unit impact rules, unit state, and the in-force mark from the server. On Unit state the coverage dates wrap at 390 px. |
| 52 Calendars & crews | List, Crews view and version page. The drafter cannot publish, and the page says how a version was published. |
| 53 Profiles & rates | Profiles, rates, transitions, streams, the profile page and the rate import. A rate import waits for a second manager approver. Approving asks for confirmation, and the currency must be chosen. |
| 54 RCA library | Templates, cause library and checklists with their record pages. Cause descriptions show for every reader; no colour dots; phone rows. |
| 55 Valuation | Every policy setting shown, card titles, a required source on exchange rates. Only the policy version actually in force reads "In force". |

### Integration

| Page | What changed |
|---|---|
| 56 Connectivity | The page pattern. The feed column shows whether a feed is receiving and the age of its last message. The texts say only super administrators open it. |
| 57 Source status rules | Drafts can be retired with a reason; versions show when they were drafted; one primary button. |
| 58 Source priority | Basis scope, every version detail shown, whole dates. |
| 59 Enhanced historian | The page pattern; no sideways scroll at 390 px.<br>The trend breaks at gaps and names the signals it can't draw or that have no samples.<br>The time axis marks the day.<br>Error messages never say "server". |

### Administration

| Page | What changed |
|---|---|
| 60 User management | Band, tabs, a "Pages reached" card on the user page, confirmation when the sign-in type changes, a delete warning ("Unknown user"), the Role filter on plant roles, "Grant access…". |
| 61 Approval delegations | In force / All, one card, recorder and revoke lines, pages of 20. The form offers only the delegator's own roles. |
| 62 Admin panel and settings | Tabs for Plant settings, Custom attributes and Branding. Loss accounting comes first and shows every setting; it is decided on the approval page. "From the start" replaces the 1970 date; "Proposed" has one look. |
| 63 Audit log | Changes first, with sign-ins behind a switch; record links; each fact once; summaries say what was done ("Approved …", "Added action to investigation …"). The log is append-only. |

### Earlier pages touched again

- **Page 19, investigation workspace:** the history says "Closure rejected". The state strip sticks below the header.
- **Pages 3, 4 and 5 (PLA):**
  - the loss treemap shows names only where they fit;
  - the trend axes use short dates;
  - OEE notes say "plan or declared target".
- **Pages 13–17, Downtime:**
  - trends and Paretos get short dates and gaps over empty days;
  - Pareto codes are no longer clipped;
  - coverage notes say "plan or declared target".
- **Page 21, Bad actors:** the coverage words follow the same rule.
- **App shell:**
  - the plant switcher no longer covers the brand at 390 px;
  - the sidebar marks only one current page on nested pages.

---

## 3. Logic changed (backend and rules)

**Plans:**
- Plan list ordered by window start, newest first, with the version in force.
- The approval reason is stored apart from the change reason.
- The server requires a change reason on new versions and on later drafts.
- The inbox link opens the exact plan version.

**Month close and coverage:**
- Declared periods count by their declared target.
- Every declared-run period counts, so a missing OT target blocks the close.
- Only days that have ended count as "without plan or target".
- The server counts days not certified.
- Reports (data coverage, OEE, bad actors) use the same coverage rule.
- Declared periods open under their unit's plan in My work, notifications and Exceptions.

**Approvals inbox and detail:**
- RCA closures reach the inbox, dated by their closure request.
- Anyone who took part in the investigation is refused, team members included.
- The decided read compares against the version in force at decision time and shows returned and reopened states.
- "Reopened" appears only on signed steps.
- Titles name the period, stop or version.
- Rate imports are a new approval kind.
- Loss accounting links to Plant settings.

**RCA:**
- An approved baseline correction stays in force until replaced, and results record which baseline they used.
- The actions list can be filtered by "effectiveness pending".
- Closure refusals say what the reader's part was ("you lead the investigation").

**Valuation:**
- A zero-valued loss stores its reason.
- Only one policy version is in force, and it shows its real end.
- A source is required on new exchange-rate drafts.
- The in-force mark appears on finance versions.

**Profiles and rates:** a rate import waits for another manager approver and can be approved or returned. The in-force mark appears on versions.

**Calendars:** the drafter cannot publish (super administrator excepted). Units that run on their own calendar are listed. A version says how it was published.

**Codes and rules:**
- Each version shows who saved it and whether it is in force.
- Failure-dictionary writers are master-data writers only.
- A retired rule keeps its retire reason.

**Production rules:**
- The server marks which unit impact rules and unit-state mapping versions are in force.
- New derived stops are written without "State engine:".

**Connectivity:** the feed reports whether it is receiving and when its last message arrived. Source status drafts can be retired with a reason and show when they were drafted.

**Uncertainty:** the server returns the unit's tolerance in force with its budget and unit of measure.

**Users and admin:**
- The users list can be filtered by plant roles.
- Organizations and plants say whether they can be deleted, and why not.
- The audit log is append-only: the old edit and delete routes are retired.
- Audit entries carry the record's name, and their summaries say what was done.

**Database:** the entities declare the foreign-key indexes, so the migration check passes again.

---

## 4. Database migrations added

All eight have a `down` step and were applied on proact-postgres when the backend was rebuilt.

| Migration | Adds |
|---|---|
| PlanVersionApprovalReason | an approval reason kept apart from the change reason |
| RcaClosureInboxIndex | an index so RCA closures reach the inbox |
| PlanVersionsWindowIndex | an index for the plans list ordered by window start |
| RateImportApprovalStates | approval states for rate imports |
| RateImportDecision | the rate-import decision (approve or return) |
| SourceStatusMappingRetire | retire columns for source status drafts |
| ValuationZeroReason | the reason a loss is valued at zero |
| RuleRetireReason | the reason a rule was retired |

---

## 5. API contract changes (flagged)

**New requirements:**
- Plan versions: `changeReason` is required on new versions and later drafts.
- Exchange rates: `source` is required on new drafts.
- The plans list `sort` parameter accepts only `-validFrom`.

**Removed routes:** the v1 audit-log edit and delete routes.

**Additive changes:**
- `coveredOnly` on period summaries and `plantRoles` on users;
- in-force and drafted-by fields on versions;
- the feed's `since`;
- `zeroReason` on attributed losses;
- the rate-import approve and return routes;
- the decided-read outcome words.

The OpenAPI snapshot and the frontend types were refreshed after each merge.

---

## 6. Data created (owner-approved, demo plant only)

All of it was created through the app's own API, as the demo plant's own users, and marked "Demo:". It is recorded in `plans/DECISIONS.md`.

**Created on the demo plant:**
- **RCA closure:** moved to Closure review, with a coded root cause.
- **Plan version 3:** first a draft; then its periods were generated, it was submitted, and it was returned with a reason.
- **One manual-basis draft plan.**
- **Drafts:** a source status draft and its retire, plus a second draft by a production accountant; a source priority draft; a proposed loss accounting version.
- **Delegations:** one planned and one revoked.
- **Standby log:** four entries, one linked to a stop.
- **RCA library:** a template with a logic tree, a checklist and a sub-cause.
- **Uncertainty budgets:** one waiting, and one approved but not adopted.
- **Custom attribute:** a definition, with a value on unit100.
- **Recalculation:** one day recalculated, so the zero-value reason shows.

**HDPE-TRAIN:** no data was created or changed there. However, since D31 its 12 declared periods without an OT target now count. They appear in My work and may trigger reminders (accepted under D32), and the month of Aban 1405 cannot close until OT sends the targets.

---

## 7. Checks

- **Gates:** the typecheck, lint, token check, unit tests and integration tests pass after every merge. The only failures are the ones already known before this work (pla-analytics-model ×3, navigation-items ×9, page-names ×1).
- **Screenshots:** both plants, every role, at 1440, 1000 and 390 px, day and night. The final runs took about 850 page shots plus 230 opened dialogs and helps, and no page scrolls sideways.
- **Live check:** the state strip on the event page stays below the header when scrolled.
- **e2e specs:** updated for pages 29–63 but not run; 15 lines are marked to check on the first run.

---

## 8. Clean-up

- **Worktrees:** the 23 build worktrees and their branches were removed, after checking that every commit was on the branch.
- **Unused files:** 21 files left without callers were deleted with your go, including the old permissions page, old filter and historian picker files, and the old audit-log edit DTO. `filter-field.tsx` was kept because it is still used.

---

## 9. Left for you to schedule

- **The full e2e run.** It signs in as the personas and writes data on HDPE-TRAIN.
- **Screenshot baselines.** The `a11y` and `hdpe-visual` baselines need re-recording for the new layouts.

---

## Where to find the details

**Decisions:**
- `docs/theme/redesign/plan.md` §1 (D21–D36);
- `plans/DECISIONS.md`.

**Page by page:**
- `docs/theme/redesign/changes-tracker.md`: every change, with its commit;
- `docs/theme/redesign/word-changes.md`: every wording change (Where | Was | Now);
- `docs/theme/redesign/ui-review/page-NN.md`: each page's review and the outcome of every row.

**Order and proposals:**
- `docs/theme/redesign/page-order.md`: page status;
- `docs/theme/redesign/pages/NN-…/`: the proposals.

**Screenshots:** `docs/theme/redesign/evidence/`. This folder is not in git.
