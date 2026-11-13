# Page 26 — Work-order operations (`/master-data/work-orders`): what goes, what stays

Proposal, 2026-11-13. **Propose and STOP:** the RCA section is outside the standing approval D12, so every owner-level choice is an **Ask** with a Recommended answer (list at the end), and my own layout and wording calls are **Rulings**. Nothing is built. Sample: `sample.html`, with `?w=390` (phone width), `&role=reza | farid | tenantadmin | sara | omid` (admin by default), `&scope=stop` (opened from a stop's Repair tab), `&asset=1` (one asset chosen), `&state=empty | error | checked | refused | imported`, `&help=operations | import`, `&theme=night`. SME & functional check: `sme-check.md`. Build list: `build-tasks.md`.

Figures: the first row is HDPE-TRAIN's one operation as the before capture shows it (`evidence/pages/26-work-order-operations/before/1440-day.png`, admin, 1440, day): "WO-EXT1-20261017-01 / 0010 · Repair · EXT1-Main — Main drive and gearbox · 2026-10-17 08:10 · 2026-10-17 08:40 · — · Open the stop · CMMS". Its description is not on screen today, so the text under it is illustrative. Everything else is illustrative and marked in the sample: the other rows (waiting time and reason, a running operation, an operation with no stop, "Other (not counted)"), the second asset, the import outcome and the row problems. No figure was read from the app or the API for this proposal.

## What is there today (code)

Code:
- `src/features/master-data/reliability/work-orders/work-orders-page.tsx` (`WorkOrdersPage`, `useOperationFilters`), `work-order-card.tsx` (`WorkOrderCard`: h2 + `KpiInfo` ⓘ), `work-order-filters.tsx` (`WorkOrderFiltersBar`), `work-order-table.tsx` (`WorkOrderTable`, `OPERATION_KIND_LABELS`, `columnsOf`), `work-order-import-model.ts` (CSV columns, example, `workOrderRowOf`, `workOrderImportSummary`);
- `repair-evidence-panel.tsx` (the stop's **Repair** tab on the event page; it renders the same `WorkOrderTable` with `onStopPage`);
- shared: `../shared/rows-import-panel.tsx` (only this page uses it), `asset-select.tsx`, `use-asset-lookup.ts` (`labelOf`: "CODE — Name", "—", "Asset not in the active list"), `use-reliability-format.ts` (`dateTime` "2026-10-17 08:10", `duration` long form);
- `master-data/components/master-data-layout.tsx` (header with the `ReadOnlyHint` slot, `MasterDataNav`), `master-data-gate.tsx`;
- routes: `src/app/routes/administration.tsx` (the route takes `canReachMasterData`); sidebar `features/auth/navigation-items.ts` (Asset reliability › Work-order operations, `canReachWorkOrders`).

Server: `server/pro-act-backend/src/v2/reliability/work-order-operations-v2.controller.ts` and `…-service.ts`: the list is scoped to the caller's units, keyset on `startedAt` **ascending** (oldest first), 20 per page, filters `eventIds`, `assetIds` and an overlap window `from` / `to` (not offered by the page); the import is `WORK_ORDER_WRITERS` (`reliability_engineer`, `integration_admin`, `manager_approver`), all or nothing, upsert on work order + operation, 422 `WORK_ORDER_IMPORT_INVALID` with row problems.

Data: `GET /v2/work-order-operations?eventIds=&assetIds=` (keyset pages of 20); the active assets by code (every page, `useRecordLookup`) for the select and the names; `POST /v2/work-order-operations/import` (idempotency key).

| Region | Controls and content |
|---|---|
| Header | h1 "Work-order operations" (no eyebrow, no breadcrumb). `ReadOnlyHint` in the actions slot (renders only for read-only roles, which cannot open the page). `MasterDataNav` renders nothing: the entry has one page |
| Card "Operations" | h2 "Operations" + ⓘ "Maintenance operations from the CMMS, linked to the stops they repaired. Diagnosis, repair and functional test count as active repair; other operations do not." |
| Filter row (inside the card) | Native select labelled "Asset" above it: "Every asset", then each active asset "CODE — Name" (`?assetId=`). Opened from a stop (`?eventId=`): "Operations of <u>one stop</u>" (link to `/events/:id?tab=repair`) and ghost "Show every stop" |
| Table "Work-order operations" | Compact rows, 20 per keyset page with the pager: Work order / operation ("WO-EXT1-20261017-01 / 0010") · Kind (Diagnosis · Repair · Functional test · Other (not counted)) · Asset · Actual start · Actual end ("Still running" when open) · Waiting ("30 min — Seal kit from store", "—" when none) · Stop ("Open the stop" → the stop's Repair tab, or "Not linked") · Source. Rows open nothing. Empty: "No operations" / "Import the CMMS export to record active repair time."; loading skeleton; error with Retry |
| Card "Import the CMMS export" | Work-order writers only. h2 + ⓘ "Rows upsert on work order + operation; a row without a stop is linked to the stop of its asset running at the operation start." Label "Rows to import (CSV or JSON list)", the columns hint ("Columns: work order number, operation number, kind … The first line of a CSV names the columns exactly as in the example."), a 6-row box with the example as placeholder, "Check" (outline) and "Import" (primary), both disabled with no reason while the box is empty. Check lists "n rows ready to import." or "Fix the rows below first." and "Row n: …". A refusal shows "The server refused the import; nothing was stored" with the server's row problems, the rows kept. Success: "Imported 1 operation: 1 new, 0 updated, 1 linked to a stop." as a status line |
| Foot strip | None |
| Stop's Repair tab (event page, page 30) | The same table for one stop, without the Stop column; "Open in work-order operations" for master-data administrators and work-order writers |

Seen in the before captures (HDPE-TRAIN):
- 1440 (admin, reza, farid): one row, the import card under it, the page at the default width.
- 390: the 8-column table scrolls sideways inside its box; the Asset cell breaks one word per line ("EXT1 / Main / Main / drive / and / gearb…"); the page itself does not scroll sideways.
- sara, leila, neda, omid: "No access · Your roles in this plant do not include Work-order operations." under the page title, no eyebrow.

### By role (code read; the before captures confirm the six personas)

- admin (SuperAdmin), reza (manager_approver), farid (reliability_engineer): list and import (`role-reza.png`, `role-farid.png`).
- mina (integration_admin): list and import (a work-order writer); not captured.
- TenantAdmin and master_data_admin: list only (`canManageMasterData` without `canWriteWorkOrders`); the empty text still tells them to import.
- sara (production_accountant), leila (production_engineer), neda (quality_approver): not in the sidebar (`canReachWorkOrders` false). A typed address passes the route gate (`canReachMasterData` through `canViewAnalysis`) and meets `MasterDataGate`: "No access" (`role-sara.png`, `role-leila.png`, `role-neda.png`).
- omid (operator): the route gate refuses with the same words (`canReachMasterData` false) (`role-omid.png`).
- Every role sees one stop's operations on that stop's Repair tab (page 30).
- No money on this page; nothing changes for roles without `canViewMoney`.
- Plants: nothing on the page depends on the accounting mode; HDPE-TRAIN (declared) and the demo plant (Demo Org › HDPE, computed) read alike.

### Items hidden today

- The operation's own text (`description`, sent with every row, never shown).
- The operation's unit (`unitId`, sent, not shown; its asset names it).
- The active-repair rule behind the first ⓘ; the import's matching rule behind the second.
- The order of the rows: oldest first, never said.
- The server's time window (`from` / `to`), never offered.
- Why Check and Import are disabled (an empty box).
- Where the operations count: "Mean active repair time (MTTR)" on Reliability (MTBF/MTTR) and each stop's Repair tab; said only in a code comment.

### Repetitive text

- "Operations" under the page title "Work-order operations" (kept: it tells the list card from the import card, ruling 6).
- "Open the stop" on every row under the column heading "Stop".
- The label "Asset" over a select whose first option already reads "Every asset".

### Defects found while reading

1. Actual start and end read "2026-10-17 08:10" (the entry format), not the short plant form.
2. Waiting is formatted without the exact-seconds tooltip of `DurationText` (downtime-sme invariant 5).
3. At 390 the table scrolls sideways in its box and the asset name stacks a word per line (X16).
4. Two ⓘ toggletips (D10: one help button per card).
5. Screen words "The server refused the import" and help word "upsert" (shared word rule: no "server", no code words).
6. "Check" and "Import" are disabled with no reason (owner rule: disabled buttons say why).
7. The empty text "Import the CMMS export to record active repair time." is shown to TenantAdmin and master-data administrators, who have no import card; with an asset or a stop chosen it says nothing about the filter.
8. The refusal page has no eyebrow (UI review 9.17 pattern: eyebrow and title, no breadcrumb).
9. The asset filter is a native select of every active asset with no search (owner band rule: the selector is a search field with a dropdown).
10. The filter sits inside the list card, below its title (owner rule: the band before the figures).

## What goes

| # | Thing | Where its content goes |
|---|---|---|
| 2 | The label "Asset" above the select | The field is named by its options ("Every asset") and by its accessible name "Asset" (ruling 3) |
| 5 | The two ⓘ | One help button per card, every ⓘ sentence in it (ruling 7) |
| 9 | "Open the stop" repeated in each row | "Open" with the exit glyph, accessible name "Open the stop" (ruling 12) |

## What moves or changes look

| # | Thing | From → to |
|---|---|---|
| 1 | Header | h1 only → eyebrow "Asset reliability" + "Work-order operations" (ruling 1) |
| 3 | Asset filter and stop scope | Inside the Operations card, labelled native select → the page's band: the asset search field first, then the stop scope with "Show every stop" (rulings 2–4) |
| 4 | Cards | Hand-built card with an ⓘ → the report card (X20): head inside the frame, title, help button last (rulings 5, 6) |
| 6 | Work order cell | "WO-EXT1-20261017-01 / 0010" → the number in the monospace identifier style, the operation's text under it (ruling 9, **Ask 1**) |
| 7 | Dates | "2026-10-17 08:10" → "17 Oct 08:10" (year only outside the current plant year) (ruling 10) |
| 8 | Waiting | "30 min — Seal kit from store" → `DurationText` "30 min" · reason (ruling 11) |
| 10 | Phones | Sideways-scrolling 8 columns → stacked rows (`StackedCell`), every fact kept (ruling 13) |
| 11 | Empty text | One text for everyone → by role and filter (ruling 14) |
| 12 | Check / Import disabled | No reason → "Paste the rows first." (ruling 17) |
| 13 | Refusal title and help word | "The server refused the import; nothing was stored" → "The import was refused; nothing was stored"; "upsert" → plain words (rulings 7, 18) |
| 14 | Refusal page | Title only → eyebrow + title, no breadcrumb (ruling 20) |
| 15 | Stop's Repair tab (page 30) | Gets rulings 9–13 through the shared table (ruling 21) |

## What stays

- The route `/master-data/work-orders`, the sidebar entry under Asset reliability, both gates (route: `canReachMasterData`; page: `canManageMasterData || canWriteWorkOrders`), the import for work-order writers only.
- The URL keys `assetId` and `eventId`, Back keeping them; the request and its query key; keyset pages of 20 with the shared pager; the server's order (ruling 19, **Ask 2**).
- Every column and value: work order and operation numbers, the four kind labels including "Other (not counted)", "CODE — Name", "—", "Asset not in the active list", "Still running", "—" for no waiting, "Not linked", Source.
- The import: the label, the columns hint and the example placeholder (they are the file's format), Check reads the rows here and sends nothing, Import sends every row and the server stores all or none, "n rows ready to import.", "Fix the rows below first.", "Row n: …" (the CSV column names stay: they are the words of the file's first line), the refused rows kept in the box, the summary sentence "Imported 1 operation: 1 new, 0 updated, 1 linked to a stop.".
- The stop's Repair tab: its facts ("Active repair", "Waiting (parts, permit, crew)", "Repair work", "Operations … active of …"), its own ⓘ (page 30 decides it), "Open in work-order operations" and its gate.
- Sizes and density (D2-2): compact rows, 36 px band controls, 40 px buttons.
- Test ids and names read by tests: `work-orders-import`, the table caption "Work-order operations", the button names "Check" and "Import", `repair-panel`, `repair-evidence`.

## Asks for the owner (Recommended answers marked)

1. **Ask (owner): Should each operation show its own text (the CMMS description, e.g. "Replace drive coupling") under its work-order number?** — Options: (a) yes, a second muted line in the Work order cell, here and on the stop's Repair tab; (b) no, numbers only, as today. — **Recommended: (a).** — Why: owner text rule "names and tags, not ids"; the server already sends the text with every row and the page never shows it; a reliability engineer recognises "Replace drive coupling" faster than "WO-EXT1-20261017-01 / 0010". Nothing new is requested. — Cost if wrong: one muted line per row; a row without a description shows the number alone.
2. **Ask (owner): The list runs oldest first and has no time window, so recent repairs move to the last page as imports grow. What now?** — Options: (a) not now: order and filters as today, the help says "oldest first", and newest-first is recorded as a backend item; (b) add a From / To window to the band now (the server already filters by overlap), order unchanged; (c) both a window and newest first (needs a backend sort option). — **Recommended: (a).** — Why: this phase moves and regroups; a window adds a capability and newest-first touches the API; HDPE-TRAIN holds one operation, and the asset filter and the stop scope (the path from a stop's Repair tab) already narrow the list to what a reader checks. — Cost if wrong: until it is built, a reader looking for last week's repairs pages forward or narrows by asset.

## Rulings

1. **Ruling: the header is the eyebrow "Asset reliability" (the sidebar section) and the title "Work-order operations"; no breadcrumb, no description. `MasterDataLayout` gets an opt-in `eyebrow`; the empty `ReadOnlyHint` slot stays (no role that opens the page is read-only).** — Owner header rule; the PLA and Downtime pages use their section names as eyebrow ("Production loss analysis", "Downtime analysis"); pages 18–25 share the same eyebrow, whichever builds first adds it. — Cost if wrong: one word.
2. **Ruling: the page gets a band (`PageBand`, label "Operations scope") above both cards: the asset filter first, then the stop scope; nothing at the far end.** — Owner rule: band before the figures, selector first; the filter scopes the list only and the import card is below, so the band sits where the scope is read. — Cost if wrong: the filter moves back into the card.
3. **Ruling: the asset filter becomes the shared `ObjectSearchSelect` in single mode, unlabelled, named by its options: "Every asset" when none is chosen, else "CODE — Name"; accessible name "Asset"; fixed width (`widthClass` `w-80`); the same active assets and `?assetId=`.** — Owner band rule (a search field with a dropdown; dropdowns named by their options); defect 9; no new request (`useAssetLookup` already reads every page). — Cost if wrong: a component swap back to the native select.
4. **Ruling: from a stop's Repair tab the band adds "Operations of one stop" (with "one stop" a link to the stop's Repair tab and the exit glyph) and the ghost button "Show every stop", words unchanged; the link names no stop because the rows carry only the stop's id.** — Owner rule (links at the band, exit glyph); nothing added. Naming the stop needs the event's start and unit (an extra request or a server field), flagged in `build-tasks.md`. — Cost if wrong: "one stop" stays vague until the server sends the stop's name.
5. **Ruling: both cards take the report card (X20, `Section framed`): head inside the frame, `text-base` title, the help button last in the head; no inner frames; the table keeps the shared report look (one header band, its own empty line).** — X20, D10; defect 4. — Cost if wrong: none.
6. **Ruling: the card titles stay "Operations" and "Import the CMMS export".** — "Operations" under "Work-order operations" repeats one word, but it tells the list card from the import card, and both help buttons are named by their titles ("About this card: Operations"). — Cost if wrong: one heading.
7. **Ruling: one help button per card (D10):**
   - Operations, "About work-order operations": What it shows (today's ⓘ sentence word for word, then "one row per operation of the units you may see, oldest first, 20 per page"); Columns (Work order · Kind · Asset · Actual start and end · Waiting · Stop · Source, each in one line; "Other (not counted)" is the only kind left out of active repair); How the figures are used ("Mean active repair time (MTTR)" on Reliability (MTBF/MTTR) and each stop's Repair tab: diagnosis, repair and test operations of the stop, overlaps once, minus waiting; the stop itself gives "Mean time to restore production"); Filters (asset; one stop from its Repair tab); When values are missing ("Still running", "—", "Not linked", "Asset not in the active list").
   - Import, "About the CMMS import": What it does ("A row replaces the stored operation with the same work-order and operation numbers, or adds it; a row without a stop is linked to the stop of its asset running at the operation start." — today's ⓘ with "upsert" in words); Check and Import (Check reads the rows here and sends nothing; Import stores all rows or none); Times (actual operation start, end and waiting, never the work order's creation or closure, from the server's own rule); After the import (linked stops' periods are recalculated, so Mean active repair time follows).
   - No "server", "upsert", "payload" or code names; the help titles are in sentence case. — D10; shared word rule; defect 5; downtime-sme invariant 8 (repair measures by their full names). — Cost if wrong: long dialogs; nothing else moves.
8. **Ruling: the table keeps its eight columns at 640 px and wider, in today's order and headings, with "Work order / operation" shortened to "Work order" (the cell still shows both numbers).** — Each fact once (the cell reads "… / 0010"); owner rule "keep current sizes and density". — Cost if wrong: one heading word.
9. **Ruling: the Work order cell shows the numbers in the monospace identifier style ("WO-EXT1-20261017-01 / 0010"), and under them, muted, the operation's text when the server sends one (Ask 1, Recommended); no copy button is added.** — Design system §8 (identifiers in monospace); owner text rule (names, not ids). — Cost if wrong: one line (Ask 1).
10. **Ruling: Actual start and Actual end read in the short plant form "17 Oct 08:10", with the year only when the time is not in the current plant year (the Event Hub's `listDateTime` rule); "Still running" stays; the zone is the shell's (named once).** — Owner date rule; page 14 ruling 7; defect 1. — Cost if wrong: none.
11. **Ruling: Waiting reads the shared `DurationText` ("30 min", exact seconds in the tooltip) and the reason after a middle dot ("30 min · Seal kit from store"); "—" when there is none.** — Downtime-sme invariant 5 and `plans/DECISIONS.md` 2026-11-13 (one duration format); defect 2. — Cost if wrong: one separator.
12. **Ruling: the Stop cell reads "Open" with the exit glyph (accessible name "Open the stop"), still opening the stop's Repair tab; "Not linked" stays as text.** — Owner rules (short flat action links "Open ↗"; each fact once: the heading says Stop). — Cost if wrong: a word.
13. **Ruling: below 640 px each operation is one stacked row (`StackedCell`): line 1 the numbers (strong, monospace) and the kind; line 2 the operation's text (Ask 1); line 3 the asset; line 4 "17 Oct 08:10 – 08:40" (the end's day only when it differs) or "17 Oct 08:10 – Still running"; line 5 "Waiting 30 min · Seal kit from store" (left out when none) and the source; the action line "Open the stop ↗" or "Not linked". No sideways scroll at 390.** — X16; defect 3. — Cost if wrong: none.
14. **Ruling: the empty text follows the reader and the filter: work-order writers "No operations" / "Import the CMMS export to record active repair time." (today); everyone else "No operations imported yet."; with an asset chosen "No operations on this asset."; from a stop "No operations linked to this stop.". A failed request keeps the error and Retry, never the empty text.** — Defect 7; design system §9 and §13 rule 12 (the actual reason). — Cost if wrong: wording only.
15. **Ruling: no filter-reset button is added to the empty state; "Show every stop" and the asset field are in the band right above.** — Nothing added; page 15 ruling 27. — Cost if wrong: one button later.
16. **Ruling: the import card stays a card under the list for work-order writers (not a dialog or a sub-page).** — D15 question answered: importing is the page's second job, its outcome and row problems must stay readable beside the box, and a dialog would hide the rows that were refused. — Cost if wrong: one more click per import if the owner prefers a dialog.
17. **Ruling: "Check" and "Import" stay disabled while the box is empty and say why: "Paste the rows first." (`DisabledReason`, `aria-describedby`, also on hover); while an import runs, Import reads "Importing…".** — Owner rule (disabled buttons say why); defect 6; the neighbour pattern of a running save (page 11 ruling 10). — Cost if wrong: one line.
18. **Ruling: the refusal title reads "The import was refused; nothing was stored"; the row problems under it stay as the server words them, with the CSV column names (the file's own header words).** — Shared word rule (no "server"); `RowsImportPanel` has no other caller. — Cost if wrong: wording only.
19. **Ruling: the rows keep the server's order (oldest first) and no window is added; the help says so (Ask 2, Recommended (a)).** — Nothing added; the sort lives in the API. — Cost if wrong: see Ask 2.
20. **Ruling: the refusal page (sara, leila, neda, omid) shows the eyebrow "Asset reliability" and the title, no breadcrumb, through the route's `gateEyebrow` and an opt-in eyebrow on `MasterDataGate`; the words "Your roles in this plant do not include Work-order operations." stay.** — UI review 9.17 pattern (page 9 gate); defect 8. — Cost if wrong: none.
21. **Ruling: rulings 9–13 reach the stop's Repair tab on the event page through the shared `WorkOrderTable` (it keeps hiding the Stop column there); the panel's own facts, ⓘ and link stay for page 30.** — Owner rule: a shared component changed is changed everywhere and said so. — Cost if wrong: page 30 sees the new cells before its own phase.
22. **Ruling: no unit column, no link to Reliability (MTBF/MTTR) and no new filter are added; the help names where the operations count.** — Nothing added; the asset names the unit; the help answers "where is this used" (hidden item). — Cost if wrong: a reader navigates by the sidebar to Reliability.
23. **Ruling: no tabs, no views row, no foot strip.** — One question with one supporting job (import); owner rule: tabs and "Next" only for several questions. — Cost if wrong: none.
24. **Ruling: role gates stay exactly as they are: the list for master-data administrators and work-order writers, the import for work-order writers only; sara, leila, neda and omid keep the refusal and see one stop's operations on its Repair tab.** — Rca-sme R2; downtime-sme invariant 21. Who may read this page is a product rule, not a layout one. — Cost if wrong: none.
