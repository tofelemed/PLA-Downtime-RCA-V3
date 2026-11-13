# Page 18 — RCA Analysis list (`/rca`): what goes, what stays

Proposal, 2026-11-13. **Propose and STOP**: the RCA section is not under standing approval D12 (owner rules: "RCA and later sections go back to propose-and-stop"). Choices only the owner can make are **Asks**, each with a Recommended answer. My own layout and wording calls under the standing rules are **Rulings**. Nothing is built.

Sample: `sample.html`. Parameters:
- `?tab=actions | recommended` picks the tab.
- `&role=writer | reader | operator | viewer` picks the role: writer is farid or reza, reader is sara, leila or neda, operator is omid. The default is admin.
- `&rows=more` adds illustrative rows to show the other states: In progress, Closure review, overdue actions, Re-evaluate, a whole-plant investigation.
- `&filter=1` sets filters and the cause-code filter.
- `&state=empty | nofilter | error | loading` shows the empty and failed states.
- `&help=cases | actions | recommended | mine` opens a help dialog.
- `&narrow=1` shows the 390 px phone view. A real window under 640 px shows it too.
- `&theme=night` shows Night.

SME & functional check: `sme-check.md`. Build list: `build-tasks.md`, which assumes the Recommended answer of every Ask.

**Figures.**
- From the before captures (`docs/theme/redesign/evidence/pages/18-rca-list/before/`, HDPE-TRAIN, 13 Nov 2026): the two investigations and every cell of their rows, and the counts.
  - "Pelletiser cutter vibration 2026-10-24 (UI review test case)": Draft · Medium · No lead · HDPE Extruder 1 · No linked stop · No actions · — · opened 2026-10-24.
  - "Extruder1 gearbox trip 2026-10-17 08:00 (EXT1-Main)": Closed · High · Farid · HDPE Extruder 1 · Stop 2026-10-17 08:00 · 2/2 done · target close 2026-11-30 · opened 2026-10-18.
  - Counts: All investigations 2 · Closed 1 · Draft 1 · Overdue 0 · Open critical 0.
- Illustrative, and marked in the sample:
  - "Not set" on the first row. The capture shows "Medium", which the code also prints for an empty priority, so the stored value is unknown.
  - Every row under `&rows=more`, the Actions and Recommended rows, the cause code, the error texts, and the help's examples.

No figure was read from the app or the API for this proposal.

## Shared with the other RCA pages (said once)

| Piece | File | Used by |
|---|---|---|
| Eyebrow "Asset reliability" (the sidebar section's name, as "Production loss analysis" and "Downtime analysis" are on their pages) | `PageHeader eyebrow` | Every RCA page: 18–28 should use the same eyebrow (flagged to the other RCA proposals) |
| The tab-row look as one class helper: `surface.selected` with `action.primary` text, a bottom rule, one row that scrolls sideways on a phone | new `ux-kit/page-layout/tab-link-class.ts`. `AnalysisPageNav` reads it with no visual change | The list's tabs now. Page 19's six workspace tabs can take it in their phase. `case-nav.tsx` says today that it copies "the RCA Analysis tab row" |
| `priorityLabel(priority)`: "Not set" for an empty priority | `rca/model/rca-labels.ts` | The list and page 20's existing-investigation search. Page 19's header (`case-header.tsx` has the same `?? 'Medium'`) can take it in its phase |
| Short plant dates for RCA lists (`shortDay`, `shortDate`, `shortDateTime`), with the year added when outside the current plant year | `rca/use-rca-format.ts`, over `lib/dates/short-date.ts` | The three tables here and page 20's facts |
| Stacked rows of the action queue (X16) | `actions/action-queue-table.tsx` | The Actions tab, the operator screen, and My work's RCA actions list (`MyRcaActionsList`). A shared component changed, so it changes everywhere it is used |

## What is there today (code)

Code:
- Route: `app/routes/reliability.tsx` line 20 (`/rca`, lazy `RcaListPage`). Sidebar entry "RCA Analysis" in `features/auth/navigation-items.ts` line 109 (`canViewOperations`).
- Page: `rca/pages/rca-list-page.tsx` (119 lines):
  - `RcaListPage`: no plant gives the no-permission state. `canViewAnalysis` gives `ListScreen`, otherwise `OwnerActionsScreen`.
  - `ListScreen`: shadcn `Tabs` (`?tab=` · `actions` · `recommended`), switched with `setParams(…, { replace: true })`.
  - `legacyRedirect`: `/rca?case=` and `/rca?rca=` go to `/rca/:id`; `/rca?eventId=` goes to `/rca/new?eventId=`.
- Investigations:
  - `pages/case-summary.tsx` holds the count chips (`GET /v2/rcas/summary`).
  - `pages/case-filters-bar.tsx` holds the search and four labelled selects.
  - `pages/cause-code-filter-chip.tsx`: "Cause: CODE — Name" with remove.
  - `pages/case-table.tsx`: `GET /v2/rcas`, 20 per keyset page, newest first. A row opens `/rca/:id`. The title prefetches the case on hover.
  - `model/case-filters.ts`: URL ↔ filters, chips, legacy links.
- Actions:
  - `actions/action-queue-tab.tsx`: Unit, Status, Mine, Overdue.
  - `actions/action-queue-table.tsx`: `GET /v2/rca-actions`, due date first, keyset.
  - `model/action-queue-filters.ts`: URL ↔ filters, `ACTION_STATUS_TONES`.
- Recommended:
  - `recommendations/recommended-tab.tsx`: Unit, local state.
  - `recommendations/recommendation-queue.tsx`: `GET /v2/rca-recommendations?state=open`, keyset 20.
  - `components/dismiss-recommendation.tsx`: `ReasonConfirm`, required reason.
  - `model/rca-labels.ts` and `model/trigger-detail.ts` give the words.
- Operator: `actions/owner-actions-screen.tsx`, `owner-status-filter.tsx`, `my-rca-actions-list.tsx`, `ActionQueueTable`.
- Shared:
  - `components/rca-card.tsx` (card with an ⓘ). Also used by 15 master-data and code-admin pages.
  - `components/reevaluate-badge.tsx`.
  - `ux-kit/labels/status-tones.ts`: `RCA_CASE_STATUS_TONES`, `PRIORITY_TONES` (shared with Tasks), `RCA_ACTION_STATUS_TONES`.
  - `ux-kit/read-only-hint.tsx`.

Server:
- `v2/rca/rca-cases-v2.controller.ts`, list and summary. List filters: status, unit, asset, reason, window, causeCodeId, q, priority, overdue, open. The summary returns total, open, overdue, critical, overdue actions, effectiveness pending, by status and as of.
- `rca-case/rca-cases.service.ts`: `OVERDUE` = target close day over and not Closed.
- `v2/rca/rca-actions-v2.controller.ts`, the action queue and the recommendation dismiss.

| Region | Controls and content |
|---|---|
| Header | h1 "RCA Analysis" (`pageNameOf('/rca')`).<br>Right: "New investigation" (primary, + icon, `new-case`) for RCA writers, otherwise `ReadOnlyHint` (viewer roles only; nothing for others).<br>Meta slot: the count chips, toggle buttons with `aria-pressed`: "All investigations: 2" · one per status present ("Closed: 1", "Draft: 1", status tone) · "No status: n" (text, legacy) · "Overdue: 0" (warning when > 0) · "Open critical: 0" (danger when > 0). A chip sets the case filters and leaves the Actions or Recommended tab. Loading: skeleton. Error: `DataState` with Retry |
| Tabs | Investigations · Actions · Recommended (shadcn pill `TabsList`). `tab-cases`, `tab-action-queue`, `tab-recommended` |
| Investigations card | `RcaCard` "Investigations" with ⓘ "Triggers only recommend an investigation; a person opens and closes it."<br>Filters, each with a visible label:<ul><li>Search (debounced, "Search titles")</li><li>Status (All statuses + 6 statuses; "Published" not offered)</li><li>Priority (All priorities, Low, Medium, High, Critical)</li><li>Target date (Any target date · Overdue · Not overdue)</li><li>Open / closed (Open and closed · Open only · Closed only)</li><li>the cause-code chip when `causeCodeId` is set</li></ul>Table: Investigation · Status (+ Re-evaluate badge on a closed investigation with an open re-evaluate recommendation) · Priority (`?? 'Medium'`) · Lead ("No lead") · Unit ("Whole plant" for none) · Trigger ("Stop 2026-10-17 08:00", a link to the event; "No linked stop") · Actions ("2/2 done", "3/5 done · 1 overdue" in warning text, "No actions") · Target close (plant day, "—") · Opened (plant date).<br>Empty: "No investigations" / "No investigation matches these filters." + "Clear filters" |
| Actions card | `RcaCard` "Actions", ⓘ "Actions of the investigations you can see, earliest due date first; actions without a due date come last."<br>Filters: Unit (All units + units) · Status (All statuses, Open, In progress, Done, Cancelled) · Mine (checkbox, default on) · Overdue (checkbox).<br>Table: Action · Investigation (link to `/rca/:id/actions`; "Untitled investigation") · Owner ("No owner") · Due (plant day + "Overdue" warning badge with glyph; "No due date") · Status (`ACTION_STATUS_TONES`: open = info).<br>Empty: "You own no action that matches these filters." or "No action matches these filters." + "Reset filters" (back to the defaults). Rows open nothing |
| Recommended card | `RcaCard` "Recommended investigations", ⓘ "Stops where an RCA trigger fired and no investigation is linked yet. Triggers only recommend; a person decides."<br>Filter: Unit (native select, local state).<br>Table: Event ("Stop on HDPE Extruder 1", link to the event) · Reason ("Not coded") · Asset ("No asset") · Start · Why recommended (e.g. "Long unplanned stop · RCA policy v1 · provisional (event still open)", then the detail "3 h 25 min (limit 2 h)" and "added to the open investigation about the same problem") · Recommended on · Actions.<br>The Actions column for RCA writers: "Create investigation" (outline) and "Link to existing" (ghost) to `/rca/new?eventId=` (`&mode=existing`), and "Dismiss" (reason dialog). A re-evaluate recommendation gets "Open investigation" (`/rca/:id#rca-workflow`) and "Dismiss". Others see "—".<br>Empty: "No open recommendations" / "No RCA trigger has fired on an event without an investigation." |
| Pager | The shared keyset pager under each table |
| Foot strip | None |
| Operator screen | h1 "My RCA actions" and the description "Corrective and preventive actions you own. Open the investigation to record progress and completion evidence; someone else checks the evidence and marks the action done."<br>`Section` "Actions": Status (visible label; "To do (open or in progress)" · "Done" · "All"; `?status=`).<br>Table Action · Investigation · Owner · Due · Status.<br>Empty: "No actions" / "No open RCA actions." |

By role (code read, checked against the before captures at 1440):
- **admin** (SuperAdmin), **reza** (manager_approver), **farid** (reliability_engineer), maryam: all three tabs, "New investigation", and Create / Link / Dismiss on Recommended (RCA writers). Both reza and farid captures match admin's.
- **sara** (production_accountant), **leila**, shirin (production_engineer), **neda** (quality and lab approver), bahram, mina, arman, darya, kamran: the three tabs, read-only.
  - No "New investigation", and no hint saying why: the sara, leila and neda captures show an empty header right side.
  - Recommended shows "—" in the last column.
  - Leila's own actions show under Actions (Mine).
- **viewer** roles: "Read-only" hint in place of the button (e2e `viewer-2-refusals`).
- **omid** (operator): the "My RCA actions" screen (capture `role-omid.png`: To do, empty). No tabs, no money anywhere.
- Every role with a grant opens `/rca` (`canViewOperations`); `canViewAnalysis` picks the screen. The server limits rows to the caller's scope.

Declared or computed plant: no difference. The list holds no loss figure.

### Items hidden today

- What each list means: three ⓘ.
- The meaning of "Re-evaluate", in the badge's `title` only ("The failure mode recurs above its baseline since the closure").
- What "Overdue" counts on the investigation chips: the target close day is over and the investigation is not closed. It is not said anywhere, and it differs from the actions' "overdue" in the same table.
- The rule name of a rule-trigger recommendation. The queue shows only "rule v3"; the event page has the name as a tooltip.
- Summary counts the server returns but the list never shows: open, overdue actions, effectiveness pending. The dashboard tiles show them.
- Write controls for non-writers. Nothing says who may open, link or dismiss.

### Repetitive text

- "Investigations" four times on one screen: the tab, the card title, the table caption and the chip "All investigations: 2".
- "Actions" names four things: a tab, a card title, the case table's action-progress column, and the Recommended table's button column.
- "Recommended" tab, then "Recommended investigations" card title.
- Visible labels over selects whose options already name them:
  - "Status" over "All statuses", "Priority" over "All priorities", "Target date" over "Any target date", "Open / closed" over "Open and closed";
  - "Unit" over "All units", twice;
  - "Search" over "Search titles".
- Operator screen:
  - a description sentence under the title;
  - "Actions" as a section title under "My RCA actions";
  - an Owner column that reads the operator's own name in every row.

### Defects found while reading

1. An empty priority shows as "Medium" (`case-table.tsx` `row.priority ?? 'Medium'`, the same in `link-dialog/case-search.tsx`). The column is nullable (rca-sme K2, invariant 16).
2. One action status has two tones: the queue's `ACTION_STATUS_TONES` makes open info, while `RCA_ACTION_STATUS_TONES`, used everywhere else, makes it neutral. This breaks design system §13 rule 5.
3. Status badges have tone and word but no glyph (Closed, In progress …). Shared rule: tone, glyph and word.
4. The overdue part of "3/5 done · 1 overdue" is warning-coloured text with no glyph.
5. The count chips sit above the tabs but count investigations only. On the Actions tab, "Overdue: 0" reads like overdue actions, and a click leaves the tab.
6. With no filter set, an empty list says "No investigation matches these filters." and offers a "Clear filters" that clears nothing.
7. The Recommended unit filter lives in component state, not the URL, so Back and a shared link lose it. It is also a native select styled unlike the other tabs' selects.
8. Dates are in ISO form ("2026-10-24", "Stop 2026-10-17 08:00", due "2026-11-20"), not the short plant form.
9. At 390 the table scrolls sideways inside its card, and Lead … Opened are off-screen (`390-day.png`).
10. The Trigger cell says "Stop" for any first linked event, including a production-loss event: the list item carries no event kind (backend item).
11. Readers see "—" in every row of the Recommended button column: a constant column.
12. Priority Critical and High are coloured as severity (danger and warning). "Open critical" is danger when > 0. Closure review is info, while the design system's "Needs review" is warning. These are open items C1-10 and C1-11 (Ask 3).
13. Tabs replace the URL, so Back skips the tabs. The tab row looks unlike the PLA and Downtime tab rows (a shadcn pill track).
14. Below 640 px the four filter selects take three rows above the table (`390-day.png`).

## What goes

The "#" column is the numbered badge in `sample.html`.

| # | Thing | Where its content goes |
|---|---|---|
| 4 | The header's meta slot (count chips) | Head of the Investigations card (ruling 7) |
| 3 | The header's actions slot | The band's far end, on every tab (ruling 6) |
| 3 | Visible labels over the band's selects and the search | Accessible names. The options name the fields, and the placeholder names the search (rulings 3–5) |
| 5 | Visible card titles that repeat the tab | Screen-reader headings. The help buttons keep the names (ruling 8) |
| 5 | Three ⓘ | One help button per card, with the texts word for word (rulings 8, 9) |
| 11 | Recommended table's "—" column for readers | Left out for readers. The help says who decides (ruling 17) |
| 14 | Operator description sentence, "Actions" section title, Owner column | The card's help, a screen-reader heading, and nothing: every row is the operator's own (ruling 21) |

## What moves or changes look

| # | Thing | From → to |
|---|---|---|
| 1 | Header | h1 + actions + count chips → eyebrow "Asset reliability" + title (ruling 1, name per Ask 1) |
| 2 | Tabs | shadcn pill tabs, replaced URL → a tab row of links, same `?tab=` values and test ids, in the PLA and Downtime look (ruling 2, order per Ask 2) |
| 3 | Investigations filters | A labelled filter row inside the card → a two-line band. Line 1: the search, with "New investigation" at the far end. Line 2: four selects at fixed widths, then the cause-code chip. Below 640 px line 2 folds into a "Filters" button (ruling 3) |
| 10, 11 | Actions and Recommended filters | Labelled rows → a one-line band each. Recommended's unit moves into the URL (rulings 4, 5) |
| 4 | Count chips | Header, every tab → the Investigations card head, words shortened ("All: 2"), glyph on toned chips (ruling 7) |
| 6 | Status badges | Tone + word → tone + glyph + word (ruling 10). Closure review takes warning (Ask 3) |
| 7 | Priority | Danger / warning / neutral, empty as "Medium" → one neutral badge (Ask 3), empty as "Not set" (ruling 11) |
| 8 | Action progress | Warning text → "3/5 done" plus a warning badge "1 overdue" with glyph (ruling 12). The cell opens the investigation's actions (Ask 4) |
| 9 | Dates | ISO → short plant form ("30 Nov", "Stop 17 Oct 08:00") (ruling 13) |
| 15 | Phone | Sideways table → stacked rows keeping every fact (ruling 14) |
| 10 | Action status tones | Two maps → the shared `RCA_ACTION_STATUS_TONES` (ruling 15) |
| 10 | Action rows | Only the investigation link → the whole row opens the same address (ruling 16) |
| 11 | Recommended button column | Heading "Actions" → screen-reader heading "Decide" (ruling 17) |
| 12 | Empty without filters | "No investigation matches these filters." + Clear filters → "No investigations yet." (ruling 18) |
| 13 | Foot strip | None → "Next: Actions →" and "Next: Recommended →" (ruling 19) |
| 14 | Operator screen | Header sentence and labelled select → eyebrow + title, a band with the status select, a card with one help button, stacked rows (ruling 21) |

## What stays

**Frame**
- Route, lazy load, `rca-v2` and `rca-owner-actions` wrappers, `Page width="wide"`, the no-plant state, the screen choice by `canViewAnalysis`, and the legacy redirects.

**URL and requests**
- Every parameter, values unchanged:
  - Investigations: `q`, `status`, `priority`, `due`, `open`, `causeCodeId`;
  - Actions: `tab=actions`, `mine`, `overdue`, `status`, `unitId`;
  - Recommended: `tab=recommended`, plus `unitId`, which is new in the URL and uses the same name;
  - Operator: `status=open|done|all`.
- Every request and query key: `/rcas`, `/rcas/summary`, `/rca-actions`, `/rca-recommendations?state=open`, re-evaluations, units, users, cause code.
- 20 per page, keyset pagers, server filtering and ordering. No browser filtering or counting.

**Content**
- The count chips: what they count, their toggling (`aria-pressed`, `filtersOfChip`, `isChipActive`), "No status: n".
- Columns and their words:
  - Investigations: Investigation, Status, Priority, Lead, Unit, Trigger, Actions, Target close, Opened.
  - Actions: Action, Investigation, Owner (not on the operator screen), Due, Status.
  - Recommended: Event, Reason, Asset, Start, Why recommended, Recommended on.
- "No lead", "No linked stop", "No actions", "No owner", "No due date", "Untitled investigation", "Not coded", "No asset", "Whole plant".
- The Re-evaluate badge.
- The cause-code chip and its remove.
- "Clear filters" and "Reset filters", each doing what it does today.
- The recommendation sentence and detail (`recommendationText`, `recommendationDetail`, shared with the event page).
- "Create investigation", "Link to existing", "Dismiss" (with its required reason and dialog words), and "Open investigation" for re-evaluate.
- The row click to `/rca/:id` and the prefetch on hover.

**Roles**
- "New investigation", Create, Link and Dismiss for RCA writers only (`canWriteRca`).
- The "Read-only" hint for viewer roles.
- The operator screen.
- No money on the page.

**Test ids**
- `rca-v2`, `new-case`, `case-summary`, `case-filters`, `case-cause-filter`, `case-list`, `case-trigger`, `case-actions`, `reevaluate-badge`.
- `tab-cases`, `tab-action-queue`, `tab-recommended`.
- `action-queue`, `action-filters`, `action-case-link`, `action-overdue`.
- `recommendation-filters`, `recommendation-queue`, `recommendation-event`, `recommendation-create-case`, `recommendation-link-case`, `recommendation-open-case`, `dismiss-recommendation`.
- `rca-owner-actions`, `my-rca-actions`, `owner-action-status`, `read-only-hint`.

## Asks for the owner (Recommended answers marked)

1. **Ask (owner): the page's name.** Today it is "RCA Analysis" in the menu, the h1, the tab title and the back links, through one string in `navigation-items.ts`. DECISIONS 2026-10-19 L10 left the name with the navigation owner.
   - Options:
     - A: "RCA analysis", in sentence case.
     - B: keep "RCA Analysis".
     - C: "Investigations", the glossary noun.
   - **Recommended: A.**
   - Why: the app writes sentence case everywhere else (word rule, help titles "About …"), and the change is one string read by every place that names the page. C would repeat the first tab's label as the page title.
   - Cost if wrong: one string and `page-names.test.ts`.

2. **Ask (owner): tab order and the default tab.**
   - Options:
     - A: keep Investigations · Actions · Recommended, with Investigations the default (no `tab` in the URL).
     - B: the RCA chain order, Recommended · Investigations · Actions, with Recommended the default.
   - **Recommended: A.**
   - Why:
     - The page's main question ("which investigations need me", rca-sme page notes) stays first.
     - Every existing link keeps its landing: the dashboard tiles, My work's "All RCA actions" (`/rca?tab=actions&mine=true&status=all`), and `/rca?eventId=`.
     - Each stop's own recommendations already show on its event page.
     - The foot strip then reads Investigations → Actions → Recommended.
   - Cost if wrong: one array order and the default rule (`tabOf`).

3. **Ask (owner): priority and Closure review tones** (plan.md §11, C1-10 and C1-11, still open; DECISIONS 2026-10-18 "Status tones").
   - Options:
     - A: priority becomes one neutral badge for Low to Critical (design system §13 rule 6: criticality and severity are classification, coloured only by site alarm configuration). Closure review becomes warning ("Needs review" = warning, §4 and §13 rule 5).
     - B: keep today's tones (Critical danger, High warning, Closure review info).
     - C: priority neutral only.
   - **Recommended: A.**
   - Why: rca-sme T2 and T3, red flag "Priority or class coloured as severity", D17's "red stays for real danger".
   - Both maps are shared. `PRIORITY_TONES` also colours Tasks (page 27), and `RCA_CASE_STATUS_TONES` colours page 19's header and the event chips. The answer applies there too.
   - Cost if wrong: two map entries. A Critical row then stands out by its word and by the "Open critical" count, not by colour.

4. **Ask (owner): should the Actions cell ("3/5 done · 1 overdue") open the investigation's Recommendations & actions tab?**
   - Options:
     - A: yes, a link to `/rca/:id/actions`, the address the Actions tab's Investigation link already uses. The row click still opens the Overview.
     - B: no; the row opens the Overview, and the actions are one tab further.
   - **Recommended: A.**
   - Why: rca-sme invariant 19 (every count drills down) and D3 (case ↔ actions); an existing route; the Trigger cell already holds a link inside a clickable row.
   - Cost if wrong: one link per row (`stopPropagation`, as `case-trigger`).

Not proposed, because each would add something; the owner may ask for any of them:
- a Unit filter on Investigations (the server takes `unitId`);
- the summary's other counts (open, overdue actions, effectiveness pending);
- the rule name in the Recommended queue;
- an anchor from an action row to the action itself (page 19 has no anchor handling yet).

## Rulings

1. **Ruling: the header is the eyebrow "Asset reliability" and the title `pageNameOf('/rca')`, with no description and no actions. The tab title is "Asset reliability · RCA analysis".**
   - Why: owner header rule (eyebrow + title only). The eyebrow is the sidebar section's name, as on pages 1–17.
   - Cost if wrong: one prop.

2. **Ruling: the three tabs are a tab row of links (`/rca`, `/rca?tab=actions`, `/rca?tab=recommended`; the same test ids) in the PLA and Downtime tab look, through one shared class helper (`tabLinkClass`). A tab click adds a history entry. Switching tabs keeps today's resets: Actions opens at its defaults, Investigations keeps no case filters from another tab. On a phone the row is one line that scrolls sideways.**
   - Why: three distinct questions (owner tab rule: in the URL); real links work with Back, the keyboard and shared URLs (`AnalysisPageNav`, X2); one tab look in the app (defect 13).
   - Cost if wrong: Back steps through tabs instead of leaving the page.

3. **Ruling: on Investigations the band (`PageBand label="Investigation filters"`) has two lines.**
   - Line 1 holds the search: unlabelled, placeholder "Search titles", accessible name "Search investigation titles", debounced as today. The band end is at the far right of line 1.
   - Line 2 holds Status · Priority · Target date · Open or closed as `BandSelect` (`widthClass="sm:w-44"`), unlabelled, each named by its options, accessible names "Status", "Priority", "Target date", "Open or closed". The cause-code chip follows them when set.
   - Below 640 px line 1 stays, and line 2 folds into a "Filters" button that reads "All statuses · All priorities · Any target date · Open and closed", plus the cause when set.
   - Why:
     - Owner band rule: object or search first, page controls named by their options, actions at the far end.
     - X18: line 2 on its own line, so nothing wraps at 1000.
     - X2: on a phone the search and the main action stay on screen (defect 14).
   - Cost if wrong: the select look changes from the shadcn trigger to the native band select of pages 1–17.

4. **Ruling: on Actions the band is one line: Unit, Status (`BandSelect`, `sm:w-44`), then the checkboxes "Mine" and "Overdue", and the band end. Below 640 px it folds into one button that reads "Mine · All units · All statuses", plus "Overdue" when ticked.**
   - Why: owner band rule; one line fits at 1000 (four controls); X2.
   - Cost if wrong: none.

5. **Ruling: on Recommended the band is one line: Unit (`BandSelect`), then the band end. The unit is kept in the URL as `?tab=recommended&unitId=` (one parameter name, as on Actions), so Back and a shared link keep it.**
   - Why: owner rule (filters in the URL; rca-sme D5); defect 7.
   - Cost if wrong: none.

6. **Ruling: the band end holds "New investigation" (primary, + icon, `new-case`) for RCA writers on every tab, the "Read-only" hint for viewer roles (unchanged, inside `rca-v2`), and nothing for other readers.**
   - Why:
     - Owner band rule: actions at the far end; one primary per header or panel (§13 rule 7).
     - No dead button for sara, leila or neda (downtime-sme R2). The Investigations help says who opens, links and dismisses.
     - e2e `viewer-2-refusals` reads the hint inside `rca-v2`, and `engineer-refusals` expects `new-case` hidden.
   - Cost if wrong: a reader learns who may open an investigation only from the help.

7. **Ruling: the count chips move into the head of the Investigations card, as the card's status line (`Section titleAside` on a titleless card).**
   - Kept: the same toggles, `aria-pressed`, filters and counts.
   - Words: "All: 2", "Draft: 1", "Closed: 1", "Overdue: 0", "Open critical: 0", "No status: n".
   - Tones:
     - status chips take the case tone with its glyph;
     - "Overdue" is warning with its glyph when > 0;
     - "Open critical" follows Ask 3 (neutral);
     - zero counts are neutral.
   - States: loading shows a labelled skeleton in the head; an error shows the shared error with Retry in the head.
   - The chips stay beside the Status select. The chip gives the count in one click; the select reaches statuses with no investigation.
   - Why:
     - The counts describe this list only (defect 5).
     - The tab names the list, so "investigations" in the chip repeated it.
     - rca-sme invariant 19 is kept: every count still filters its rows.
   - Cost if wrong: the counts are no longer visible from the other two tabs.

8. **Ruling: one framed card per tab (`Section framed titleHidden help`, X20). Screen-reader headings "Investigations", "Actions", "Recommended investigations"; help buttons "About this card: Investigations" and the others. `RcaCard` is not changed; its 15 other callers keep it until their phases.**
   - Why: one card look (X20), a card under a tab that names it goes titleless (pages 3, 14, 15), D10.
   - Cost if wrong: one prop per card.

9. **Ruling: the help dialogs** (eyebrow "RCA analysis", sentence-case titles, no "server"):
   - Investigations, "About investigations":
     - What it shows: today's ⓘ word for word, then the scope, newest first, 20 per page.
     - The counts: All, each status, Overdue (target close day over, not closed), Open critical (priority Critical, not closed); a count filters the list.
     - Columns: Status and its words, Re-evaluate, Priority ("Not set"), Lead, Unit ("Whole plant"), Trigger (the first linked event by link time), Actions (done of all but cancelled, overdue = open or in progress past the due day), Target close, Opened.
     - Filters.
     - Who does what: RCA writers open, link and dismiss; an independent manager approver approves the closure.
   - Actions, "About actions":
     - What it shows: today's ⓘ word for word.
     - Mine (on by default), Overdue (the due plant day is over and the action is still open or in progress), the statuses.
     - Where a row leads.
     - Who marks an action done: someone other than its owner, with evidence; owners update their own action's progress.
   - Recommended, "About recommended investigations":
     - What it shows: today's ⓘ word for word.
     - What a row says: what fired, the RCA policy or rule version, "provisional (event still open)", "added to the open investigation about the same problem".
     - The decisions: Create, Link, Dismiss with a reason kept with the recommendation; for re-evaluate, Open investigation, where an independent manager approver may reopen it.
     - Who decides: RCA writers.
   - Operator, "About my RCA actions": today's description word for word, then the statuses and Overdue.
   - Why: D10, X7; rca-sme invariants 4 and 13 named in words.
   - Cost if wrong: long dialogs; nothing else moves.

10. **Ruling: status badges are `StatusBadge` with the glyph of their tone (`toneIcon`), with words unchanged: "Draft" (no glyph, neutral), "In progress", "Analysis", "Monitoring" (info), "Closure review" (Ask 3), "Closed" (success). The Re-evaluate badge stays as it is (warning, glyph, word).**
    - Why: shared rule (tone + glyph + word from one map); defect 3.
    - Cost if wrong: none.

11. **Ruling: an empty priority reads "Not set" (neutral badge, muted word), through `priorityLabel`, in the list and in page 20's existing-investigation search.**
    - Why: shared absence rule ("absence is not health"), rca-sme invariant 16 and red flag "Null priority shown as Medium" (defect 1).
    - The skill lists K2 as an ask. It is taken here as a ruling because the brief's shared rules settle absence.
    - Cost if wrong: none for set priorities.

12. **Ruling: the Actions cell reads "3/5 done" with a warning `StatusBadge` "1 overdue" (glyph) beside it; "No actions" stays muted; `case-actions` stays on the cell. Under Ask 4 A the progress text is a link to `/rca/:id/actions`.**
    - Why: D17 (Overdue = warning) with tone, glyph and word (defect 4).
    - Cost if wrong: `rca-u3-flows` reads the class `text-warning` (updated).

13. **Ruling: dates in the short plant form: Target close "30 Nov", Opened "18 Oct", Trigger "Stop 17 Oct 08:00", Due "20 Nov", Start and Recommended on "6 Nov 09:30". The year is added when the date is not in the current plant year (page 14 ruling 7), in the plant calendar and digits. The zone is named once, in the shell. Titles typed by users ("… 2026-10-17 08:00 …") are not touched.**
    - Why: owner date rule (defect 8).
    - Cost if wrong: none.

14. **Ruling: below 640 px each table stacks its rows (X16, `StackedCell`), with every fact kept and in decision order:**
    - Investigations:
      1. the title (strong);
      2. status badge, Re-evaluate badge, priority badge;
      3. "Lead Farid · HDPE Extruder 1";
      4. "Actions 2/2 done" (+ overdue badge) · "Target close 30 Nov";
      5. "Stop 17 Oct 08:00" (link) · "Opened 18 Oct".
    - Actions:
      1. the action (strong);
      2. status badge · "Due 20 Nov" (+ Overdue badge);
      3. "Owner Leila" · the investigation link.
    - Recommended:
      1. the event link · start;
      2. reason · asset;
      3. why (+ detail);
      4. "Recommended on 7 Nov 06:12";
      5. the buttons on their own line.
    - The row click, the keyboard path and the accessible names are unchanged.
    - Why: X16; defect 9; no sideways scroll at 390.
    - Cost if wrong: none at 640 px and above.

15. **Ruling: action statuses take one tone map, `RCA_ACTION_STATUS_TONES` (open neutral, in progress info, done success, cancelled neutral, plan.md §11), with their glyph. The queue's local `ACTION_STATUS_TONES` is no longer read.**
    - Why: §13 rule 5, one status, one colour (defect 2).
    - Cost if wrong: an open action turns from blue to grey in the queue.

16. **Ruling: an action row opens `/rca/:id/actions`, the target of its Investigation link (`onRowClick`, `rowsHaveLink`); the link stays the keyboard path.**
    - Why: a row of a list opens its record (owner rule: every figure drills); same destination as today.
    - Cost if wrong: none. When page 19 adds action anchors, the link can add `#action-<id>` (flagged in `build-tasks.md`).

17. **Ruling: the Recommended button column's heading becomes a screen-reader heading "Decide". For readers who are not RCA writers the column is left out, instead of "—" in every row.**
    - Why: "Actions" names another tab (repetitive text); a constant column drops out (X6, defect 11); R2.
    - Cost if wrong: one column for readers.

18. **Ruling: Investigations empty states.**
    - No filter set: "No investigations yet.", with no button. For writers, the band's "New investigation" sits right above.
    - Filters set: today's "No investigation matches these filters." and "Clear filters".
    - Actions and Recommended keep theirs.
    - A failed request shows the error with Retry and never the empty text (DataTable behaviour).
    - Why: design system §9 (empty explains, the reset fits) (defect 6).
    - Cost if wrong: one sentence.

19. **Ruling: a foot strip (`PageFootStrip`) under the card: "Next: Actions →" on Investigations (to `/rca?tab=actions`, the Actions defaults), "Next: Recommended →" on Actions, and none on Recommended. There is no summary: the list has no selected item or window.**
    - Why: owner tab rule (foot strip "Next: X →" in work order), order per Ask 2.
    - Cost if wrong: one strip.

20. **Ruling: the Unit column stays.** Constant columns drop out only when the scope fixes them (X6, `oneUnitScope`). This list is paged and has no unit filter, so one page of one unit (as HDPE-TRAIN's two rows) is chance. A whole-plant investigation reads "Whole plant".
    - Cost if wrong: one column on a one-unit plant.

21. **Ruling: the operator screen** ("My RCA actions", omid):
    - Header: eyebrow "Asset reliability" + "My RCA actions", with no description.
    - Band: the status select, unlabelled (`BandSelect`: "To do (open or in progress)", "Done", "All", `owner-action-status`, `?status=` unchanged). Its phone summary reads the chosen option.
    - One titleless framed card with one help button. The description goes into the help word for word.
    - Table: Action · Investigation · Due · Status. The Owner column is left out through an opt-in `showOwner={false}` on `ActionQueueTable`; My work keeps its Owner column until page 36.
    - Stacked rows; no foot strip.
    - Why: owner header and text rules; a constant column (X6).
    - `OwnerStatusFilter` (labelled) stays for My work's embedded filter.
    - Cost if wrong: one opt-in prop.

22. **Ruling: the Trigger cell keeps "Stop 17 Oct 08:00" and "No linked stop".** The list item carries no event kind, so a production-loss first link also reads "Stop" (defect 10). This is flagged as a backend item: an additive `trigger.physicalType` would let the cell use `linkedEventKind`.
    - Cost if wrong: on a declared plant a linked production-loss event reads "Stop" until the backend item is done.

23. **Ruling: the recommendation words stay as `recommendationText` and `recommendationDetail` give them. "provisional (event still open)" stays inside the sentence, not as a badge.**
    - Why: shared with the event page's badges (page 30); rca-sme invariant 4 is already met (what fired, version, provisional).
    - Cost if wrong: none.

24. **Ruling: the column order and every column's content stay. Only date form, badges and phone layout change.**
    - Why: move and regroup only; the facts are already in decision order (investigation, status, priority, who, where, why, progress, dates).
    - Cost if wrong: none.

25. **Ruling: role gates stay as built:**
    - `canWriteRca` for New investigation, Create, Link and Dismiss. Dismiss stays open to every RCA writer, re-evaluate included (rca-sme G4: the code is the behaviour).
    - `canViewAnalysis` for the full list.
    - `canViewOperations` for the page.
    - Cost if wrong: none.
