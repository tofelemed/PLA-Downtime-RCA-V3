# Page 48 — Plant structure: what goes, what stays

Routes: `/master-data/hierarchy` (Plant hierarchy) and `/master-data/plant-flow` (Plant flow).

Proposal, 14 Nov 2026. **Propose and STOP** (plan.md D23): every owner-level choice is an **Ask** with a Recommended answer (list at the end); my own layout and wording calls are **Rulings**. Nothing is built.

Plant flow routes are an approval kind: Pending approvals (page 41) and the approval detail (page 42) decide them. This page shows the routes, proposes new ones (drafts) and records buffer levels. The approval rules stay exactly as they are: who may approve, separation of duties, both units in scope, supersede, retire, no loops (ruling 25).

- Sample: `sample.html`, with:
  - `?view=hierarchy | flow` (default `hierarchy`);
  - `&w=390`, `&theme=night`;
  - `&role=reza | bahram | leila | sara` (admin by default);
  - `&plant=demo` (the demo plant's draft route; HDPE-TRAIN has none);
  - `&q=ext` (search results), `&state=empty | error`;
  - `&dialog=route | level | retire`, `&help=hierarchy | routes | levels`.
- SME & functional check: `sme-check.md` (downtime-sme and pla-sme). Build list: `build-tasks.md`.

Figures:
- **Hierarchy:** the tree as captured on HDPE-TRAIN (`evidence/pages/48-plant-structure/before/1440-day.png`, admin). Organizations ASPC (HDPE), Demo Org (Demo Plant 2, HDPE), Marun (HDPE plant, "Selected plant") and Partner Org (Partner Plant). The opened HDPE plant's units and assets come from the asset list's capture: Extruder1 "HDPE Extruder 1" with EXT1-Main, and EXT-Line2 with EXT2.
- **Plant flow:**
  - HDPE-TRAIN has no route and no level (`plant-flow/before/1440-day.png`).
  - The demo plant's draft route is the showcase seeder's (`scripts/demo-showcase/seed-hdpe-model.ts`), as page 42 captured it: unit100 → unit200, alternate, yield 0.98, buffer "Demo: segregated off-grade silo S-120", usable 40 t, levels 5–65 t, draw 2 t/h, effective from 26 Nov 02:30 (UTC), draft by Charlotte Evans.
  - The buffer levels in the sample are illustrative.
- The demo plant's captures (`evidence/pages-demo/48-plant-structure/before-demo/`) show only its manager's refusal on the hierarchy.

No figure was read from the app or the API for this proposal.

## What is there today (code)

Code:
- hierarchy: `src/features/master-data/hierarchy/hierarchy-page.tsx` (`Tree`, `OrganizationNode`), `plant-node.tsx` (`PlantUnits`, `PlantNode`), `unit-node.tsx` (`UnitAssets`, `UnitNode`), `hierarchy-node.tsx` (one row), `hierarchy-search.tsx`, `hierarchy-edit-link.tsx`, `record-label.ts` (`codeAndName`);
- plant flow: `src/features/master-data/plant-flow/plant-flow-page.tsx`, `flow-routes-section.tsx`, `flow-route-dialog.tsx`, `buffer-levels-section.tsx`, `buffer-level-dialog.tsx`, `plant-flow-form-model.ts`, `flow-date-time-field.tsx`, `plant-flow-save-alert.tsx`;
- shared: `plans-profiles-calendars/profiles/version-actions.tsx` (Approve / supersede / Retire; also profiles, rates, valuation rates, transition standards, streams and unit impact rules); `ux-kit/approve-button.tsx` and `auth/approval-gate.ts` (separation of duties); `ux-kit/version-state-badge.tsx`; `ux-kit/focused-list-notice.tsx`; `ux-kit/use-anchor-focus.ts` / `use-seek-anchor.ts` (the `#flow-route-<id>` deep link from approvals); `master-data/components/record-list-card.tsx`, `master-data-layout.tsx`; `plant-selector/use-plant-directory.ts`;
- gates:
  - routes take `canReachMasterData`;
  - the hierarchy page takes `canManageMasterData`;
  - the plant-flow page takes `canManageMasterData || canWriteProfiles`.

Server:
- **Routes:** `v2/plant-model/flow-routes-v2.controller.ts`.
  - The list holds routes touching the caller's units (either end), keyset on `effectiveFrom` **ascending**, 20 per page. Filters `unitId` and `state` exist, not used by the page.
  - Create: `PROFILE_WRITERS` (`master_data_admin`, `manager_approver`).
  - Approve / retire: `PROFILE_APPROVERS` (`manager_approver`), never the author (SuperAdmin excepted), both units in scope. Refusals: 422 `FLOW_CYCLE`, overlap.
  - A route carries `yieldFactor` (default 1), `minOperatingLevel`, `maxOperatingLevel` and `notes`. None is shown; yield and notes are not entered either.
  - No calculation reads `yieldFactor` (only the approval change list shows it).
- **Buffer levels:** `v2/plant-model/buffer-levels-v2.controller.ts`, newest first, keyset 20. Recording is `PERIOD_WRITERS` (`production_engineer`, `production_accountant`, `manager_approver`). Source is `manual` / `signal` / `import`. 422 `UOM_MISMATCH` when the unit differs from the route's.
- **Accounting:**
  - `domain/accounting/period-accounting.ts` → `flow-propagation.ts` (starvation after the buffer's cover, external availability loss of the downstream unit, cause = the upstream stop).
  - A declared unit returns before propagation (`computeDeclaredAccounting`).
  - Site consolidation is `GET /v2/reports/site-loss` (no screen).

Data:
- the directory of organizations and plants (`usePlantDirectory`);
- the active units (50 per page, "Show more units") and each unit's active assets (50 per page), loaded when a node opens;
- the search (`/units` and `/assets`, active, 20 each);
- `GET /v2/flow-routes` (+ `?focus=`), `GET /v2/flow-routes?state=approved&limit=200` (the buffer choices), `GET /v2/buffer-levels`, `usePlanningRefs` (unit names, plant zone).

### Plant hierarchy (`/master-data/hierarchy`)

| Region | Controls and content |
|---|---|
| Header | Breadcrumb "Plant & equipment › Plant hierarchy", h1 "Plant hierarchy" |
| Area tab row | Production units · Assets · Products · Plant hierarchy · Plant flow (wraps to two lines at 390) |
| Card "Hierarchy" (`RecordListCard`, ⓘ) | ⓘ "Organizations, plants, units and assets of the plants you can work in. Units and assets are those of the plant selected in the header." Head action "Organizations & plants" (outline, `canAdministerTenant`). "Search" label over "Search units and assets…" (`?q=`) |
| Tree | Organization rows: chevron, icon, name, "Edit" (`canManagePlants` and the entry's `canEdit`).<br>Plant rows: name; "Selected plant" (outline badge) on the header plant; "Edit"; on the selected plant "Add unit" (master-data writers), on the others "Switch to this plant".<br>The selected plant opens to its active units, 50 at a time with "Show more units"; "Loading units…", "No active units", "Could not load the units. Try again".<br>Unit rows: "Extruder1 — HDPE Extruder 1" (the name alone when the code repeats it), "Add asset" (writers), "Open". A unit opens to its active assets ("Show more assets"), each with "Open". Everything opened from here returns here (`?back=`) |
| Search results (replace the tree) | Units, then assets ("… in HDPE Extruder 1") of the selected plant, active, 20 each. "Searching…". Error "The search could not be completed. Try again." (no button). "No unit or asset matches “x”.". "More matches exist; refine the search, or use the Units and Assets lists." |
| Loading, error | The directory's loading state; its error with Retry |

### Plant flow (`/master-data/plant-flow`)

| Region | Controls and content |
|---|---|
| Header | Breadcrumb "Plant & equipment › Plant flow", h1 "Plant flow" |
| Area tab row | As above (for reza: none, one visible page) |
| Card "Routes" (`RecordListCard`, ⓘ) | ⓘ "Which unit feeds which and the buffers between them: a stop upstream uses the buffer's cover before it costs the unit downstream. Another user approves a draft route." Head: "Add route" (primary, `canWriteProfiles`). "Showing routes from the one in your link; earlier ones are not listed." when opened with `#flow-route-<id>` |
| Table "Material-flow routes" | Route ("unit100 → unit200", bold) · Role (Feed / Alternate) · Buffer (its name, "Buffer" when unnamed, "Direct (no buffer)") · Usable inventory ("40 t", "—") · Downstream draw / h ("2 t", "—") · Effective ("26 Nov 02:30 → open-ended", small text) · State (Draft / Approved / Retired badge) · Actions (`VersionActions`).<br>Approvers: "Approve" (disabled with the separation-of-duties tooltip for the author unless SuperAdmin), the tick "Supersede the approved predecessor", "Retire" (confirm "Retire this flow route?", "It stays in the history and in the figures already calculated with it, but new plans and calculations cannot use it. This cannot be undone.", "Retire flow route").<br>Retired rows read "Retired — kept as history". Writers who do not approve see an empty cell.<br>Rows carry `flow-route-<id>` anchors. Pager. Empty "No routes" / "Without routes no stop propagates between units: each unit counts its own losses only." |
| Card "Buffer levels" (`RecordListCard`, ⓘ) | ⓘ "A level read within 24 h before an upstream stop replaces the configured usable inventory." Head: "Record buffer level" (primary, `canWritePeriods`), disabled with "Approve a route with a buffer first." beside it when no approved route has a buffer. Buffer ("unit100 → unit200") · Read at · Level ("38 t") · Source (raw "manual"). Pager. Empty "No levels recorded" / "The configured usable inventory of each buffer applies." |
| Dialog "Add route" (ⓘ) | ⓘ "A draft route; another user approves it before stops propagate along it." Fields: From unit (supplies) · To unit (is supplied) · Role (Feed (required supply) · Alternate (can supply on its own)); Buffer (optional), placeholder "Silo S-1" · Usable inventory · Inventory unit ("t"); Lowest operating level · Highest operating level · Downstream draw per hour; Effective from · Effective to (optional). 36 px fields. "Cancel" · "Add draft route". Messages "Choose the supplying unit", "Choose the supplied unit", "Choose a different unit", "Enter the inventory unit", "Enter the downstream draw per hour (> 0)" and the validity messages. A refusal is the planning notice at the top (with the overlapping versions). Success: toast "Draft route added" |
| Dialog "Record buffer level" (ⓘ, 560 px) | The card's ⓘ sentence. Buffer (approved buffered routes "unit100 → unit200 (Demo: segregated off-grade silo S-120)") · Read at · Level · Unit ("t"). "Cancel" · "Record level". Toast "Buffer level recorded". Messages "Choose the buffer", "Enter when the level was read", "Enter the level", "Enter the unit" |

### By role (code read; captures at 1440 for the hierarchy; plant flow as admin)

- **admin (SuperAdmin):**
  - Hierarchy: everything (Edit, Add unit, Add asset, Switch, Organizations & plants).
  - Plant flow: adds routes, approves any draft (its own too, recorded as self-approved), retires, records levels.
- **reza (manager_approver):**
  - Hierarchy refuses him (`role-reza.png`); Ask 47.2 covers it.
  - Plant flow: adds routes, approves drafts of others (his own: Approve disabled with the separation-of-duties reason), retires, records levels.
  - Reach: his sidebar's Plant & equipment opens Production units, which refuses him, and with one visible page he has no tab row. So he reaches Plant flow only from Pending approvals ("Plant flow ↗", page 42). Ask 47.4.
- **bahram (master_data_admin):**
  - Hierarchy: everything except Edit (organization and plant edits are SuperAdmin / OrgAdmin).
  - Plant flow: adds routes; no Approve, no Retire, no level (an empty Actions cell on drafts).
- **leila (production_engineer), sara (production_accountant):** refused on both pages, although the server lets them record buffer levels (`PERIOD_WRITERS`). Ask 48.2.
- **farid, neda, omid:** refused on both. The route gate passes them (analysis roles; omid because he writes the standby log), and the page refuses: "Your roles in this plant do not include Plant hierarchy / Plant flow." No eyebrow.
- **TenantAdmin:** hierarchy and plant flow as a master-data administrator; "Organizations & plants" link; no Edit.
- **Demo plant, its manager (Jonas Weber):** refused on the hierarchy (`before-demo/1440-day.png`). Plant flow: Charlotte Evans's draft route with Approve enabled.
- **Accounting mode:** HDPE-TRAIN's Extruder1 is declared, so routes would change nothing in its accounting (stops add no loss lines). On the demo plant (computed), a route makes upstream stops starve the downstream unit after the buffer's cover. Nothing on the page says so.

### Items hidden today

- A route's conversion yield (`yieldFactor`). The approval detail shows it ("Yield factor 0.98"); this page never does. The app's form cannot enter it, and no calculation uses it yet.
- A route's lowest and highest operating levels (entered, sent, never shown) and its notes (sent, never shown or entered). The demo route's notes say why it is a draft.
- The buffer name on a level row (the row has the two units only). Who recorded a level, and its notes.
- The routes' order (oldest effective first) and their unit and state filters (`unitId`, `state`), never offered.
- That a declared unit ignores routes, and that the site loss counts a stop once (no screen for `site-loss`).
- On the hierarchy: retired units and assets (only active ones are listed); units of other plants (switch first, said only in the ⓘ).

### Repetitive text

- "Plant hierarchy" (h1) and "Hierarchy" (card) over "Plant hierarchy" (the tree's accessible name).
- "Open" on every unit and asset row, next to the name it opens.
- "Search" above a box whose placeholder says "Search units and assets…".
- "Retired" twice on a retired route: the State badge and "Retired — kept as history".
- "Approve a route with a buffer first." beside a disabled button, under a card ⓘ that repeats the dialog's.
- "Buffer" in the column heading and as a cell value for an unnamed buffer.

### Defects found while reading

1. At 390 the hierarchy rows truncate the plant names to make room for their actions: "HDPE plant" reads "H", and "Demo Plant 2" reads "Demo …" (`before/390-day.png`).
2. The search error has no Retry; the tree's error says "Try again" in a link-styled button.
3. The level's Source shows the stored code ("manual", "signal", "import").
4. Effective reads "→ open-ended"; dates use the entry form when `PlantTime` falls back.
5. The Actions cell crowds Approve, a tick box with a long label and Retire into one table cell. The supersede choice sits outside any dialog, so it can be ticked and forgotten.
6. Approving on this page is one click with no view of what changes. On Pending approvals the same decision opens a dialog with the changes (page 41 Ask 42.2). The same decision looks different in two places.
7. Three ⓘ toggletips (Hierarchy, Routes, Buffer levels) and two more in the dialogs (D10: one help per card).
8. The dialogs use 36 px fields (brief: 40 px in forms) and mark no field as required although four are.
9. The recorded level's unit starts at "t" whatever the route's inventory unit is (422 `UOM_MISMATCH` after typing).
10. Refusal pages carry a breadcrumb and no eyebrow.
11. The tab row wraps at 390 (both pages).

## What goes

| # | Thing | Where its content goes |
|---|---|---|
| 1 | Breadcrumbs | Header eyebrow "Configuration" (ruling 1) |
| 2 | "Search" label over the hierarchy search | The band's search field, named by its placeholder (ruling 3) |
| 3 | "Open" on unit and asset rows | The name is the link (ruling 5) |
| 4 | ⓘ on cards and dialogs | One help button per card (rulings 10, 23) |
| 5 | "Retired — kept as history" | The State badge says Retired; "kept as history" moves into the help (ruling 17) |
| 6 | The inline Approve and supersede tick on draft rows | "Review and decide ↗" to the approval detail, where both already are (Ask 48.2, ruling 17) |

## What moves or changes look

| # | Thing | From → to |
|---|---|---|
| 7 | Header | Breadcrumb + h1 → eyebrow + h1 (ruling 1) |
| 8 | Tab row | Muted links, wrapping → the shared tab look (ruling 2) |
| 9 | Hierarchy search and "Organizations & plants" | Inside the card → the band: the field first, the link at the far end (ruling 3) |
| 10 | Cards | `RecordListCard` with ⓘ → framed report cards, one help each (rulings 4, 14, 19) |
| 11 | "Selected plant" | Outline badge → neutral `StatusBadge` (ruling 6) |
| 12 | Phone hierarchy rows | Truncated names → actions on a second line (ruling 7) |
| 13 | Route facts | Yield, operating levels and notes hidden → shown (Ask 48.1, ruling 15) |
| 14 | Effective | "26 Nov 02:30 → open-ended" → "From 26 Nov 02:30" (ruling 16) |
| 15 | Level source | "manual" → neutral badge "Manual" (ruling 19) |
| 16 | Level's buffer | "unit100 → unit200" → "Demo: segregated off-grade silo S-120 · unit100 → unit200" (ruling 19) |
| 17 | Dialogs | 36 px loose grid with ⓘ → titled parts, 40 px, required marks, one line instead of the ⓘ (rulings 21, 22) |
| 18 | Phones | Sideways route and level tables → stacked rows (rulings 18, 20) |

## What stays

- Both routes, both sidebar and tab-row entries, and the gates (apart from Asks 47.2, 47.4 and 48.3): hierarchy `canManageMasterData`; plant flow `canManageMasterData || canWriteProfiles`; the routes `canReachMasterData`.
- Hierarchy:
  - the tree's order, levels and lazy loading (50 at a time, "Show more units" / "Show more assets");
  - every action and its gate and accessible name (Edit, Add unit, Add asset, Switch to this plant, Organizations & plants);
  - the return to the hierarchy from every page opened here;
  - `?q=` and the search (active units and assets, 20 each, with their words);
  - `codeAndName`.
- Plant flow:
  - the requests, query keys and orders; keyset pages of 20; the pager; the `#flow-route-<id>` anchors with the focused-list notice (the approval deep links depend on them);
  - every column and value, and the empty texts;
  - the Add route and Record buffer level fields, validations, messages, payloads (exact DTO fields) and idempotency keys; the toasts; the refusal notice with the overlapping versions;
  - "Record buffer level" disabled with "Approve a route with a buffer first." when no approved route has a buffer.
- **The approval rules, unchanged:**
  - a draft is approved by a manager approver other than its author (SuperAdmin may approve its own, recorded as such), with both units in scope;
  - approving may supersede the approved predecessor at the new version's start;
  - Retire is final and keeps the history; the server refuses a loop (422 `FLOW_CYCLE`) and an overlap;
  - Pending approvals and the approval detail keep their flow-route rows, dialog and "Plant flow ↗" link.
- `VersionActions` keeps its behaviour for profiles, rates, valuation rates, transition standards, streams and unit impact rules (pages 51, 53, 55). Only this page stops showing Approve inline (Ask 48.2).
- Sizes and density (D2-2). The test ids `hierarchy-card`, `flow-routes-card`, `flow-routes-section`, `flow-route-row`, `flow-route-new`, `flow-route-form`, `buffer-levels-card`, `buffer-level-new`, `buffer-level-form`, `version-actions` (approved rows), and the tree's accessible name "Plant hierarchy".

## Asks for the owner (Recommended answers marked)

1. **Ask 48.1 (owner): A route stores its conversion yield, its lowest and highest operating levels and its notes. The approver sees the yield on the approval detail ("Yield factor 0.98"), but this page shows none of them, and the yield cannot be entered here. Show them?**
   - Options:
     - (a) show all four: Yield as a column; the operating levels as a second line under the buffer ("Levels 5–65 t"); the notes as a muted second line under the route (in full on hover). No new entry field; the help says the yield is recorded and no calculation uses it yet;
     - (b) (a), plus a "Conversion yield" field in Add route (default 1) and a notes field;
     - (c) as today.
   - **Recommended: (a).**
   - Why:
     - The approver decides on values that the record's own page hides. The approval and the record should show the same facts (audit traceability).
     - The levels decide the usable inventory when none is configured (highest − lowest), so a reader checking cover needs them.
     - The notes explain a draft (the demo route's "awaits engineering approval").
     - An entry field for a yield that no calculation reads would invite values that change nothing (b); that waits until the yield is used.
   - Cost if wrong: one column and two muted lines.
2. **Ask 48.2 (owner): Draft routes are approved in two places that look different. Here it is one click, with a supersede tick beside it and no view of what changes. On Pending approvals and its detail page, a dialog lists the changes and holds the supersede choice. Where should a draft be decided?**
   - Options:
     - (a) on the approval detail: a draft row reads "Review and decide ↗" for approvers, opening `/approvals/flow-route/:id` with this row as the way back; approved rows keep "Retire" here;
     - (b) here, but Approve opens the same decision dialog as Pending approvals (changes, supersede inside). The shared `VersionActions` would change for every master-data version (pages 51, 53, 55);
     - (c) as today.
   - **Recommended: (a).**
   - Why:
     - One decision, one place. Owner dialog rule: no duplicate actions.
     - Page 42 already shows what changes, the author, both units' scope and the separation-of-duties reason, and records the decision.
     - The approval rules do not move. The shared `VersionActions` stays as it is for the other workflows.
   - Cost if wrong: one more page to approve a route; (b) would bring the dialog here instead.
3. **Ask 48.3 (owner): Production engineers and accountants (leila, sara) may record buffer levels on the server (`PERIOD_WRITERS`), but the plant-flow page refuses them, so only manager approvers and administrators can record a level from the app. Who opens the page?**
   - Options:
     - (a) also the period writers: they read the routes (no Add route, no decisions) and record levels;
     - (b) as today;
     - (c) move "Record buffer level" to the period page of the downstream unit.
   - **Recommended: (a).**
   - Why:
     - A silo level is a shift reading taken by production, and the server already lets them record it (pla-sme invariant 19: actions follow the server's role sets).
     - (c) would split one record type over two pages.
   - Cost if wrong: two roles see the route map read-only; route writes and decisions stay where they are (the server refuses anyway).

Ask 47.2 (manager approvers on Assets, Products and the hierarchy) and Ask 47.4 (a sidebar entry opens the first page the reader may open; the same question as page 45's Ask 45.2 (a)) are answered once on page 47 and apply here.

## Rulings

1. **Ruling: the header is the eyebrow "Configuration" and the title "Plant hierarchy" or "Plant flow", with no breadcrumb or description. The refusal pages carry the eyebrow (`gateEyebrow: 'Configuration'`, `MasterDataGate eyebrow`).** — Owner header rule; page 47 ruling 1. — Cost if wrong: one word.
2. **Ruling: the tab row takes the shared tab look in one row (page 47 ruling 2, `AreaTabs`, shared).** — Design system §13 rule 7; defect 11. — Cost if wrong: none.
3. **Ruling: the hierarchy gets a band (`PageBand label="Hierarchy scope"`).**
   - The search field first: unlabelled, "Search units and assets", `w-72`, `?q=`.
   - At the far end "Organizations & plants ↗": outlined, the page's main exit, `canAdministerTenant`; it was the card's outline button.
   - The band does not fold below 640 px: one field and one link fit at 390, the field taking the full width and the link under it.

   — Owner band rule; brief (links at the far end with `ExitGlyph`). — Cost if wrong: the search back in the card.
4. **Ruling: the tree is one framed report card, titleless on screen, with one help button.** Its heading stays for screen readers ("Plant hierarchy") and the list keeps its accessible name. — X20 (`titleHidden`, page 35); the h1 names it. — Cost if wrong: one heading back.
5. **Ruling: on unit and asset rows the name is the link to the record's page, with the return to the hierarchy. The "Open" buttons go.**
   - Their accessible names move to the links ("Open unit Extruder1 — HDPE Extruder 1", "Open asset Main drive and gearbox").
   - Edit, Add unit, Add asset and Switch to this plant stay as flat buttons, with today's words, gates and accessible names.

   — Each fact once (page 26 ruling 12 precedent). Nothing removed: the link moves to the name. — Cost if wrong: an "Open" back on each row.
6. **Ruling: "Selected plant" becomes one neutral `StatusBadge`.** — R-1, §13 rule 6 (which plant is selected is classification, not health). — Cost if wrong: none.
7. **Ruling: below 640 px a row's actions go to a second line under its name, so names never truncate to a letter. The indent stays 20 px per level; at four levels the deepest row keeps about 250 px for its name.** — Defect 1; X16 spirit (every fact kept, no sideways scroll). — Cost if wrong: taller rows on phones.
8. **Ruling: error lines use the shared words and Retry:**
   - the tree: "The units could not be loaded." / "The assets could not be loaded." with a "Retry" button;
   - the search: "The search could not be completed." with "Retry";
   - "Loading units…", "No active units", "No active assets" and "Searching…" stay.

   — §13 rule 12; defect 2. — Cost if wrong: words only.
9. **Ruling: the search results keep their order and words.** Each name is a link, as in the tree; the asset's "in HDPE Extruder 1" stays; so does "More matches exist; refine the search, or use the Units and Assets lists.". — Nothing removed. — Cost if wrong: none.
10. **Ruling: the hierarchy's help "About the plant hierarchy" (dialog eyebrow "Plant hierarchy") holds:**
    - What it shows: the organizations and plants you may work in; the header plant's active units and their active assets; another plant's units after "Switch to this plant". It holds today's ⓘ sentence.
    - Actions:
      - Edit opens the organization or plant on Organizations & plants and comes back here;
      - Add unit and Add asset open their forms, preset, and come back here;
      - Switch to this plant changes the plant for the whole app.
    - Search: the header plant's active units and assets, by code or name, the first 20 of each.
    - Not listed here: retired units and assets (their lists' "Retired" status).

    — D10; hidden items. — Cost if wrong: a longer dialog.
11. **Ruling: Plant hierarchy and Organizations & plants (page 44) stay separate pages.** The hierarchy browses units and assets under the plants; page 44 creates and edits organizations, plants and sites. The band link joins them. — No merge proposed. Merging is an owner decision, and nothing here needs it. — Cost if wrong: page 44's proposal may still ask.
12. **Ruling: Plant hierarchy and Plant flow stay two pages in the Plant & equipment row, not two views of one page.** They answer different questions (what is in the plant / how material moves between units), and each has its own gate and readers. — Owner rule (tabs and views only where one page holds several questions; here each page holds one). — Cost if wrong: none.
13. **Ruling: Plant flow has no band. It has no scope control, and the route list is small; its unit and state filters are not offered (nothing added).** — Owner rule (nothing added). — Cost if wrong: a band later with the existing filters.
14. **Ruling: "Routes" becomes a framed report card.**
    - Head: "Add route" (primary, route writers), then the help.
    - The focused-list notice from approval links stays at the top of the card ("Showing routes from the one in your link; earlier ones are not listed.").

    — X20; D10; defect 7. — Cost if wrong: none.
15. **Ruling: the route columns:**
    - Route: "unit100 → unit200", strong; with Ask 48.1 the notes as a muted second line, cut at one line with the full text on hover;
    - Role: Feed / Alternate, as text;
    - Buffer: its name, "Buffer" when unnamed, or "Direct (no buffer)"; with Ask 48.1 "Levels 5–65 t" as a muted second line when the levels are set;
    - Usable inventory: "40 t". A buffered route without a value reads "Not set" (the help says the highest − lowest level applies then). A direct route leaves the cell empty, because the Buffer cell already says why;
    - Downstream draw / h: "2 t", same rules;
    - Yield (Ask 48.1): "0.98", as the server sends it;
    - Effective (ruling 16) · State · Actions (ruling 17);
    - the two figure headings wrap to two lines (`wrapHeader`), so the nine columns fit at 1440. Between 640 and about 1200 px the table scrolls inside its frame (the shared overflow region), never the page.

    — Owner text rules (each fact once, real units, absence words); hidden items. Every value is the server's; nothing is computed (no cover hours in the browser). — Cost if wrong: one column and two lines (Ask 48.1).
16. **Ruling: Effective reads "From 26 Nov 02:30" when open-ended, else "26 Nov 02:30 – 1 Dec 06:00", in the short plant form (the year only outside the current plant year); the zone is the shell's.** "→ open-ended" goes. — Owner date rule; defect 4. — Cost if wrong: one word.
17. **Ruling: the Actions cell, with Ask 48.2 (a):**
    - a draft: for manager approvers "Review and decide ↗", opening the approval detail (`approvalHref({ kind: 'flow-route', id })` with `?back=/master-data/plant-flow#flow-route-<id>`); for others nothing (the State badge says Draft);
    - an approved route: "Retire" for manager approvers, a ghost button with today's confirmation and words, the refusal inside it;
    - a retired route: nothing. The State badge says Retired; "kept as history" moves into the help.

    — Ask 48.2; owner rules (each fact once; no duplicate actions). Approval rules unchanged (ruling 25). — Cost if wrong: see Ask 48.2.
18. **Ruling: below 640 px each route stacks (`StackedCell`):**
    - line 1 "unit100 → unit200 · Alternate", strong;
    - line 2 the notes, muted;
    - line 3 "Demo: segregated off-grade silo S-120 · usable 40 t · draw 2 t/h";
    - line 4 "Levels 5–65 t · yield 0.98";
    - line 5 "From 26 Nov 02:30" and the State badge;
    - the action on its own line.

    No sideways scroll at 390. — X16. — Cost if wrong: none.
19. **Ruling: "Buffer levels" becomes a framed card.**
    - Head: the disabled reason "Approve a route with a buffer first." when it applies, "Record buffer level" (primary, period writers), then the help.
    - Columns:
      - Buffer: the buffer's name from the approved routes already loaded for the dialog, then the units ("Demo: segregated off-grade silo S-120 · unit100 → unit200"); the units alone when the route has no name;
      - Read at: short plant form;
      - Level: "38 t";
      - Source: one neutral badge "Manual", "Signal" or "Import" (was the stored code).
    - The empty texts stay.

    — X20; defect 3; §13 rule 6 (source is classification). — Cost if wrong: words only.
20. **Ruling: below 640 px each level stacks: buffer name (strong) · units; "Read 14 Nov 06:10 · 38 t"; the source badge.** — X16. — Cost if wrong: none.
21. **Ruling: the Add route dialog keeps every field and message, in three titled parts (`FormPart`) at 40 px (the `[&_input]:h-9` goes):**
    - **Route:** From unit (supplies)* · To unit (is supplied)*; Role;
    - **Buffer between them:** Buffer (optional) · Inventory unit; Usable inventory · Downstream draw per hour; Lowest operating level · Highest operating level;
    - **Validity:** Effective from* · Effective to (optional).

    The rest:
    - the required marks follow the existing validation;
    - the title's ⓘ goes, and its sentence becomes one muted line above the buttons: "Saved as a draft: a manager approver other than you approves it before stops propagate along it.";
    - "Cancel" · "Add draft route" (primary, "Adding…" while it runs);
    - the refusal notice stays at the top.

    — Brief form rule (titled parts, 40 px, every field and validation); dialog rule; defect 8. The words of the approval rule are the server's (`PROFILE_APPROVERS`, separation of duties). — Cost if wrong: one line.
22. **Ruling: the Record buffer level dialog keeps its four fields in one part at 40 px: Buffer* · Read at*; Level* · Unit*.**
    - Choosing a buffer fills Unit with that route's inventory unit, which can still be edited. The server refuses any other (422 `UOM_MISMATCH`), so the prefill only spares a refusal.
    - The ⓘ goes into the card help.
    - "Cancel" · "Record level" (primary, "Recording…").

    — Defect 9; brief form rule. The value sent is still what the field holds. — Cost if wrong: the "t" prefill back.
23. **Ruling: the help dialogs, under the eyebrow "Plant flow":**
    - "About plant flow routes":
      - What it shows: which unit feeds which, through which buffer; every version, oldest effective first, 20 per page; today's ⓘ sentence;
      - How a stop travels: an upstream stop first uses the buffer's cover, usable inventory ÷ downstream draw (example: 100 t at 20 t/h covers 5 h, so a 7 h stop starves the downstream unit for 2 h). Only the rest starves the downstream unit, recorded as an external availability loss of that unit, caused by the upstream stop. Starvation ends when the upstream stop ends;
      - Role: a feed route is needed supply; with alternate routes the unit starves only while every alternate's upstream unit is stopped too;
      - Usable inventory: a level recorded within 24 h before the stop, minus the lowest level, replaces it; else the configured usable inventory; else highest − lowest level; no buffer means immediate starvation;
      - Yield (Ask 48.1): recorded on the map; no calculation uses it yet;
      - Declared units: a unit whose losses are declared (HDPE-TRAIN's Extruder1) adds no loss lines from stops, so routes change nothing in its accounting;
      - The plant's loss: each stop counts once, where it reaches the plant's last units;
      - Approval: a draft is approved by a manager approver other than its author, with both units in their scope, on Pending approvals ("Review and decide"). Approving may close the approved predecessor at the new start. A route may not close a loop. Retiring is final and keeps the route as history.
    - "About buffer levels": a level read within 24 h before an upstream stop replaces the configured usable inventory (today's ⓘ); the Source words; who records levels (production engineers, production accountants and manager approvers, with Ask 48.3).

    No "server" or code names. — D10; pla-sme M4, C3; downtime-sme M1; DECISIONS 2026-10-15 "Plant flow and buffers". — Cost if wrong: long dialogs; nothing else moves.
24. **Ruling: the gates change only by Asks 47.2 (the hierarchy also admits manager approvers) and 48.3 (plant flow also admits period writers, read-only for routes). The route-writing and decision controls keep their capabilities: `canWriteProfiles`, `canApproveProfiles`, `canWritePeriods`.** — downtime-sme invariant 21; access is a product rule. — Cost if wrong: none.
25. **Ruling: the approval rules stay intact:**
    - the decision roles, separation of duties with the SuperAdmin exception, both units in scope;
    - supersede, now chosen in page 42's decision dialog;
    - the retire confirmation;
    - the loop and overlap refusals;
    - the `#flow-route-<id>` deep links from approvals, with the focused-list notice;
    - page 41's inbox row, page 42's detail and its "Plant flow ↗" link.

    — Brief. — Cost if wrong: none.
26. **Ruling: neither page adds a header item.** — Brief note (page 33.5). — Cost if wrong: none.
