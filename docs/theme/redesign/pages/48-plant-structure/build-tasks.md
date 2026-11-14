# Build tasks — page 48 (Plant structure)

Routes: `/master-data/hierarchy` and `/master-data/plant-flow`.

**This list assumes the Recommended answer of every Ask** in `what-goes-what-stays.md`:
- Ask 48.1 (a): yield, operating levels and notes shown; no new entry field.
- Ask 48.2 (a): drafts are decided on the approval detail; "Review and decide ↗" on the draft row.
- Ask 48.3 (a): period writers open Plant flow, routes read-only, and record levels.
- Page 47's Asks also apply: 47.2 (b), manager approvers open the hierarchy; 47.4 (a), sidebar entry target.

With those answers, rulings 1–26 and `sme-check.md` are the build. A different answer changes a task:
- Ask 48.1 (b): add the yield and notes fields to F7 (payload fields already in the DTO). (c): drop the yield column and second lines from F3.
- Ask 48.2 (b): instead of F12's link, open page 41's `ApprovalDecisionDialog` from `VersionActions` for every version workflow (pages 51, 53, 55 change too). (c): drop F12.
- Ask 48.3 (b): drop F14's `canWritePeriods`.

Rules:
- Test first.
- Files ≤ 400 lines (hard stop 500); components ≤ 150 lines; functions ≤ 40 lines with ≤ 4 parameters.
- Tokens only.
- Nothing added or removed beyond the rulings and the answered Asks. No file is deleted.
- No business number in the browser: no cover hours, no level arithmetic. Every value is the server's, formatted.
- These stay as they are:
  - the requests and query keys; the `#flow-route-<id>` anchors and `useAnchorFocus('flow-route-')` / `useSeekAnchor`;
  - payloads (exact DTO fields), idempotency keys;
  - the approval rules (ruling 25);
  - `?q=` on the hierarchy.
- Run Vitest from `D:/` (uppercase), by folder.

## Depends on

- Shared pieces already built:
  - `PageBand`, `Section framed` / `titleHidden` / `help`, `CardHelp`, `StackedCell`, `ExitGlyph`, `DisabledReason`;
  - `FormPart`, `FORM_SELECT_CLASS`, `StatusBadge`, `listDateTime`, `useMediaQuery`;
  - `approvalHref` (`approvals/approval-links.ts`), with page 42 reading `?back=`;
  - `MasterDataLayout eyebrow`, `MasterDataGate eyebrow`, the route `gateEyebrow`.
- Page 47 builds first or in parallel: `AreaTabs` tab look, `gateEyebrow: 'Configuration'` in `administration.tsx`, `master-data-sections.ts` (Ask 47.2), the sidebar entry target (Ask 47.4). Whichever builds first adds them.
- Page 42 (built) decides `flow-route` items. Its "Plant flow ↗" link and `?back=` handling are unchanged.

## Files to change

| # | File | Lines now → est. | Change |
|---|---|---:|---|
| H1 | `src/features/master-data/hierarchy/hierarchy-page.tsx` | 98 → ~80 | `MasterDataLayout eyebrow="Configuration" alsoAllowed={canWriteCodes}` (Ask 47.2). `HierarchyBand` above. `Section framed titleHidden title="Plant hierarchy" help={hierarchyHelp()}` around the tree or the search results. The `FIELD_CLASS` search block goes (rulings 1, 3, 4) |
| H2 | `src/features/master-data/hierarchy/hierarchy-band.tsx` (new) | — → ~45 | `PageBand label="Hierarchy scope"`: `DebouncedSearchInput` unlabelled ("Search units and assets", `w-72`). End: "Organizations & plants" link, outlined, with `ExitGlyph`, when `canAdministerTenant` (ruling 3) |
| H3 | `src/features/master-data/hierarchy/hierarchy-node.tsx` | 57 → ~72 | Opt-in `to` + `linkLabel`: the name renders as a link with that accessible name. `badge` becomes a `ReactNode`. The row wraps: below 640 px the actions take a second line (`flex-wrap`, actions `basis-full sm:basis-auto`, start-aligned under the name). The name never truncates below 640 px (ruling 7) |
| H4 | `src/features/master-data/hierarchy/unit-node.tsx` | 93 → ~85 | Unit and asset names link to their pages with `withReturnTo(…, HIERARCHY_PATH)`. The "Open" buttons go; their accessible names move to the links. Error line "The assets could not be loaded." + "Retry" (rulings 5, 8) |
| H5 | `src/features/master-data/hierarchy/plant-node.tsx` | 100 → ~100 | "Selected plant" as `StatusBadge tone="neutral"`; error line "The units could not be loaded." + "Retry" (rulings 6, 8) |
| H6 | `src/features/master-data/hierarchy/hierarchy-search.tsx` | 59 → ~65 | Error "The search could not be completed." with a "Retry" button refetching both lists (ruling 8). The rest unchanged |
| H7 | `src/features/master-data/hierarchy/hierarchy-help.ts` (new) | — → ~50 | `hierarchyHelp()` → `CardHelpContent` (ruling 10) |
| F1 | `src/features/master-data/plant-flow/plant-flow-page.tsx` | 39 → ~50 | Eyebrow. `alsoAllowed={canWriteProfiles \|\| canWritePeriods}` (Ask 48.3). Builds `bufferOptions` with each route's `inventoryUom`, and a `bufferNameOf(fromUnitId, toUnitId)` from the approved routes, for the levels table (rulings 19, 22) |
| F2 | `src/features/master-data/plant-flow/flow-routes-section.tsx` | 86 → ~60 | `Section framed title="Routes" help={routesHelp()}` with "Add route"; `FocusedListNotice` kept; `DataTable` with `flowRouteColumns(…)` and `getRowAnchor` unchanged (rulings 14, 15) |
| F3 | `src/features/master-data/plant-flow/flow-route-columns.tsx` (new) | — → ~130 | Wide: Route (+ notes line, `title`) · Role · Buffer (+ "Levels 5–65 t") · Usable inventory · Downstream draw / h ("Not set" when buffered, empty when direct) · Yield · Effective ("From 26 Nov 02:30" / "26 Nov 02:30 – 1 Dec 06:00" through `listDateTime`) · State · Actions. `wrapHeader` on Usable inventory and Downstream draw / h. Stacked: one `StackedCell` column (rulings 15, 16, 18) |
| F4 | `src/features/master-data/plant-flow/buffer-levels-section.tsx` | 61 → ~60 | `Section framed title="Buffer levels" help={levelsHelp()}`; the disabled reason and "Record buffer level" in the head; columns from F5 (ruling 19) |
| F5 | `src/features/master-data/plant-flow/buffer-level-columns.tsx` (new) | — → ~60 | Wide: Buffer ("<name> · unit100 → unit200") · Read at · Level · Source (neutral badge from `BUFFER_LEVEL_SOURCE_LABELS`). Stacked lines of ruling 20 |
| F6 | `src/features/ux-kit/labels/master-data-labels.ts` | 41 → ~47 | `BUFFER_LEVEL_SOURCE_LABELS` = Manual · Signal · Import (ruling 19). An unknown code falls back to the shared `labelOf` |
| F7 | `src/features/master-data/plant-flow/flow-route-dialog.tsx` | 127 → ~140 | `FormPart`s Route · Buffer between them · Validity. 40 px: no `[&_input]:h-9`, selects `FORM_SELECT_CLASS`. Required marks on From, To and Effective from. The `KpiInfo` goes. The line above the buttons. "Adding…" while it runs. Fields, ids, messages and payload unchanged (ruling 21). Split `UnitFields` / `BufferFields` into `flow-route-fields.tsx` if the file passes 150 lines |
| F8 | `src/features/master-data/plant-flow/buffer-level-dialog.tsx` | 78 → ~85 | 40 px; required marks; the `KpiInfo` goes. Choosing a buffer sets `uom` from the option's `uom` (still editable). "Recording…" (ruling 22) |
| F9 | `src/features/master-data/plant-flow/plant-flow-form-model.ts` | 97 → ~100 | `BufferOption` type `{ value, label, uom }`. `uomOfBuffer(options, routeKey)` (ruling 22). Validation unchanged |
| F10 | `src/features/master-data/plant-flow/plant-flow-help.ts` (new) | — → ~95 | `routesHelp()`, `levelsHelp()` → `CardHelpContent` (ruling 23). The 100 t / 20 t/h example as text, not computed |
| F11 | `src/features/plans-profiles-calendars/profiles/version-actions.tsx` | 135 → ~150 | Opt-in `decideAt?: string`. With it:<br>- a draft shows, for `canApproveProfiles`, a link "Review and decide" with `ExitGlyph` to that address, instead of Approve, the supersede tick and Retire;<br>- an approved version keeps Retire;<br>- a retired one renders nothing.<br>Without it every caller is unchanged (Ask 48.2, ruling 17). Shared file; only this page passes `decideAt` |
| F12 | `src/features/master-data/plant-flow/flow-route-columns.tsx` (F3) | — | The Actions cell: `VersionActions … decideAt={\`${approvalHref({ kind: 'flow-route', id })}?back=${encodeURIComponent('/master-data/plant-flow#flow-route-' + id)}\`}` |
| F13 | `src/app/routes/administration.tsx` | (page 47 S1) | `gateEyebrow: 'Configuration'` on both routes |
| F14 | `src/features/master-data/components/master-data-sections.ts` | (page 47 S3) | Plant flow `visible: c => c.canManageMasterData \|\| c.canWriteProfiles \|\| c.canWritePeriods` (Ask 48.3); hierarchy adds `canWriteCodes` (Ask 47.2) |

Every touched component stays under 150 lines.

## Tests to write first

**T1 — `src/features/master-data/hierarchy/page48-hierarchy.test.tsx` (new).**
Set up like `hierarchy-page.test.tsx`. Fixtures: the four organizations and their plants as captured, Marun › HDPE plant selected, two units, two assets.
- `header`: eyebrow "Configuration", h1 "Plant hierarchy", no breadcrumb navigation.
- `band`: a group "Hierarchy scope" holds a searchbox "Search units and assets" with no visible "Search" label. As SuperAdmin its far end holds the link "Organizations & plants" with `[data-exit-glyph]` to `/setup/plants`. As `master_data_admin` there is no such link.
- `card`: one `About this card: Plant hierarchy` button; the list "Plant hierarchy" is inside a framed section with no visible h2.
- `names are links`: the unit row has a link named "Open unit Extruder1 — HDPE Extruder 1" whose text is "Extruder1 — HDPE Extruder 1" and whose href carries the return to `/master-data/hierarchy`. No button or link with the text "Open". "Add asset" stays, named "Add asset to HDPE Extruder 1".
- `selected plant`: "Selected plant" is a neutral status badge (`data-tone="neutral"`).
- `phone`: with `matchMedia('(min-width: 640px)')` false the plant row's name element has no `truncate` class and its actions sit in an element with `basis-full`.
- `errors`: a failed units read shows "The units could not be loaded." and a button "Retry". A failed search shows "The search could not be completed." and "Retry", which refetches.
- `roles`: `actAs('manager_approver')` sees the tree (Ask 47.2). `actAs('operator')` gets the refusal under the eyebrow.

**T2 — `src/features/master-data/plant-flow/page48-plant-flow.test.tsx` (new).**
Fixtures: the demo draft route (authored by `u-charlotte`) with yield 0.98, levels 5 / 65, usable 40, draw 2, notes, effective `2026-11-26T02:30:00Z`, no end. An approved direct route (no buffer). A retired route. Levels: one `manual`, one `signal`.
- `header`: eyebrow "Configuration", h1 "Plant flow", no band.
- `routes card`: framed "Routes" with "Add route" (as `manager_approver`) and one `About this card: Routes` button; no `KpiInfo` toggletip.
- `cells`:
  - "unit100 → unit200" with the notes line (full text in `title`);
  - Buffer "Demo: segregated off-grade silo S-120" with "Levels 5–65 t";
  - Usable "40 t"; Yield "0.98";
  - Effective "From 26 Nov 02:30", no "open-ended";
  - the direct route's Usable and Draw cells are empty and its Buffer reads "Direct (no buffer)";
  - a buffered route without usable inventory reads "Not set".
- `actions`:
  - as `manager_approver` the draft row holds a link "Review and decide" with `[data-exit-glyph]` to `/approvals/flow-route/fr-1?back=%2Fmaster-data%2Fplant-flow%23flow-route-fr-1`, and no "Approve" button or supersede checkbox;
  - the approved row holds "Retire", opening the unchanged confirmation;
  - the retired row has no "Retired — kept as history";
  - as `master_data_admin` the draft row's Actions cell is empty.
- `anchors`: rows keep `id="flow-route-<id>"`; with `#flow-route-fr-1` the notice "Showing routes from the one in your link; earlier ones are not listed." shows.
- `levels`: Buffer reads "Demo: segregated off-grade silo S-120 · unit100 → unit200"; Source reads "Manual" and "Signal" as neutral badges; no text "manual".
- `phone`: routes and levels stack (one column each). The route's lines read "unit100 → unit200 · Alternate", "… · usable 40 t · draw 2 t/h", "Levels 5–65 t · yield 0.98", "From 26 Nov 02:30".
- `roles (Ask 48.3)`: `actAs('production_engineer')` opens the page, sees the routes with no "Add route" and no actions, and gets "Record buffer level". `actAs('quality_approver')` gets the refusal under the eyebrow.

**T3 — `src/features/master-data/plant-flow/plant-flow-forms.test.tsx` (extend).**
- Add route: fieldsets Route · Buffer between them · Validity in that order. Inputs and selects at the 40 px class. "From unit (supplies)", "To unit (is supplied)" and "Effective from" carry the required mark. No `About Add route` toggletip. The line "Saved as a draft: a manager approver other than you approves it before stops propagate along it." above the buttons. While submitting, the primary reads "Adding…".
- Record buffer level: choosing the buffer whose route has `inventoryUom: 'm3'` sets Unit to "m3"; typing another value keeps it; the body carries what the field holds.

**T4 — `src/features/plans-profiles-calendars/profiles/version-actions.test.tsx` (new or extend).**
- With `decideAt`, an approver's draft shows the link and no Approve or supersede; an approved version shows Retire; a retired one renders nothing.
- Without `decideAt`, a rate draft still shows Approve, supersede and Retire, and a retired one "Retired — kept as history" (other callers unchanged).

**T5 — `src/features/master-data/components/master-data-nav.test.tsx` (extend).**
- `production_engineer` sees "Plant flow" in the Plant & equipment row (Ask 48.3). `manager_approver` sees the whole row (Ask 47.2).

**T6 — `src/app/routes/route-gates.test.tsx` (extend).**
- An operator at `/master-data/plant-flow` gets the refusal under the eyebrow "Configuration".

## Existing tests to update

| Test | Change |
|---|---|
| `src/features/master-data/hierarchy/hierarchy-page.test.tsx` | "no header or section description; card with ⓘ and an Organizations & plants link" → the band's search and end link, one help button. "actions stay" → names are links, "Open" gone. The search and `codeAndName` tests are unchanged |
| `src/features/master-data/assets/asset-back.test.tsx` | "the plant hierarchy hands its address to Add unit, like its asset adds": unchanged hrefs; the asset links are now the names |
| `src/features/admin/plants/hierarchy-edit.test.tsx` | Edit links unchanged; run it |
| `src/features/master-data/plant-flow/plant-flow-forms.test.tsx` | ⓘ assertions → the card help and the dialog line. "h-9 fields" → 40 px. "a draft route keeps Approve" → the link (T2). "the effective time has no zone" → "From 26 Nov 02:30" |
| `src/features/approvals/page41-pending-approvals.test.tsx`, `page42-approval-detail.test.tsx` | Unchanged (the flow-route decision there is the one this page now links to); run them |
| `src/features/plans-profiles-calendars/profiles/profiles-cleanup.test.tsx` | Unchanged (`VersionActions` without `decideAt`); run it |
| `e2e/master-data.spec.ts` ("the hierarchy shows the organisation and its plants") | The list's accessible name "Plant hierarchy" is kept; run without the owner's go only on the throwaway stack |

## Shared pieces reused (no copies)

- `PageBand`, `Section framed` / `titleHidden` / `help`, `CardHelp`, `StackedCell`, `ExitGlyph`, `DisabledReason`, `FormPart`, `FORM_SELECT_CLASS`, `StatusBadge`, `VersionStateBadge`, `listDateTime`, `useMediaQuery`.
- `DebouncedSearchInput`, `withReturnTo`, `approvalHref`, `FocusedListNotice`, `useAnchorFocus`, `useSeekAnchor`, `VersionActions`, `PlantFlowSaveAlert` / `RefusalNotice`, `usePlanningRefs`, `MasterDataLayout`.

Shared changes, said once:
- `VersionActions` gains the opt-in `decideAt`. No other caller passes it, so profiles, rates, valuation rates, transition standards, streams and unit impact rules are unchanged.
- `HierarchyNode` gains opt-in links. Its only callers are on this page.
- `master-data-labels.ts` gains the level source labels.

## Out of scope — needs the backend, another page or the owner (flagged, not built)

- **The site loss** (`GET /v2/reports/site-loss`, SME Q13): no screen shows it. A report or a PLA view is the owner's decision.
- **Yield and notes entry** (Ask 48.1 (b)): the DTO accepts both. Adding fields waits until a calculation reads the yield.
- **Route filters** (`unitId`, `state`) and **newest first** for routes: not offered (nothing added). The list runs oldest effective first.
- **The inbox's second unit name** (page 41 build-tasks): the server's summary names one unit. Page 42 is unchanged.
- **Who recorded a level** and its notes: sent, not shown. Adding them is a separate question, not raised (no reader asked for it on this page).
- **The demo plant's draft route:** left as it is. Approving it is a write (no decision without the owner's go).
- **Records outside this folder** at the records step: `word-changes.md`, `changes-tracker.md`, the `page-order.md` tick.
- **Live captures:** on the :8071 preview. HDPE-TRAIN has no route, so the demo plant shows the draft. No seeding without the owner's go.

## Close

- [ ] Lint, typecheck, build.
- [ ] Unit tests by folder: `master-data/hierarchy`, `master-data/plant-flow`, `master-data/components`, `plans-profiles-calendars/profiles`, `approvals`, `app/routes`.
- [ ] Screenshots:
  - HDPE-TRAIN admin at 1440 / 1000 / 390, day and night (hierarchy opened, search results, plant flow empty);
  - reza (hierarchy with Ask 47.2, plant flow reached from the sidebar with Ask 47.4), leila and sara (plant flow read-only plus levels), farid, neda, omid (refusal) at 1440;
  - the demo plant's manager at 1440 and 390 with the draft route and "Review and decide ↗" followed to page 42 and back (not decided);
  - the help dialogs and both form dialogs (opened, then cancelled).
  - No sideways scroll at 390; no plant name truncated to a letter.
- [ ] Records:

  | Where | Was | Now |
  |---|---|---|
  | Header | breadcrumb "Plant & equipment › …" | eyebrow "Configuration" |
  | Hierarchy rows | "Open" button | the name is the link |
  | Hierarchy errors | "Could not load the units. Try again" | "The units could not be loaded." + Retry |
  | Effective | "26 Nov 02:30 → open-ended" | "From 26 Nov 02:30" |
  | Retired route | badge + "Retired — kept as history" | badge only |
  | Draft route (approver) | Approve + "Supersede the approved predecessor" + Retire | "Review and decide ↗" |
  | Level source | "manual" | "Manual" |
  | Level buffer | "unit100 → unit200" | "Demo: segregated off-grade silo S-120 · unit100 → unit200" |
  | Add route | ⓘ "A draft route; another user approves it …" | line "Saved as a draft: a manager approver other than you approves it before stops propagate along it." |

  - A `changes-tracker.md` entry; a `plans/DECISIONS.md` entry for Asks 48.1–48.3; the `page-order.md` tick for page 48.
  - A local commit on `feat/forge-redesign`.
