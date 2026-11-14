# Build tasks — page 54 (RCA library: `/master-data/rca/templates`, `/:templateId`, `/new`; `/master-data/rca/causes`; `/master-data/rca/checklists`, `/:checklistId`, `/new`)

**Assumes the Recommended answer of every Ask** in `what-goes-what-stays.md`:
- Ask 54.1 (c): RCA writers open the library; manager approvers and master-data administrators change it; reliability engineers read.
- Ask 54.2 (a): pages unchanged; the helps say checklists are not used by investigations yet.
- Ask 54.3 (b): no color dot; "Badge color" disabled with its reason; the form stops sending `color`.
- Ask 54.4 (a): a node's description and older-format note read-only under its name.

With those answers, rulings 1–28 and the SME check (`sme-check.md`) are the build. Other answers:
- 54.1 (a): drop W6, W7 and T5; the pages keep `canManageMasterData`. 54.1 (b): as (c), but the RCA pages' writer rule becomes `canWriteCodes && canManageMasterData` (W7).
- 54.2 (b): a separate backend and page 19 task; (c): hide the Checklists tab and the template's picker (W5, W15).
- 54.3 (a): keep the field and the dot, and fix the default instead (send `color` only when set). (c): drop the field from W17 and the facts.
- 54.4 (b): add an editable "Note" field to the node dialog (W13). (c): drop the description and note lines from W16 and T2.

Rules:
- Test first.
- Files ≤ 400 lines (hard stop 500), components ≤ 150 lines, functions ≤ 40 lines, ≤ 4 parameters.
- Tokens only: no hex, no px font sizes (the color dot leaves with Ask 54.3).
- Nothing added or removed beyond the rulings and the answered Asks. No file is deleted: `color-swatch.tsx`, and `RcaCard` if no caller remains, go to the clean-up list (needs the owner's go).
- No business number in the browser. The requests, query keys, URL keys (`q`, `status`, `sort`) and payloads stay as they are; the one payload change is the checklist's `color` no longer being sent (Ask 54.3).
- Run Vitest from `D:/` (uppercase), by folder.
- Tick each task when its tests pass.

## Depends on

- **Shared pieces already built:** `PageBand` (summary, sheet), `BandSelect` (`pla-analytics/components/band-select`), `ObjectSearchSelect` (`ux-kit/band`, `size="band"`), `Section framed` with `help` (X20), `CardHelp` / `CardHelpContent`, `StackedCell` and `sharedValueOf` (`ux-kit/data-table`), `StatusBadge`, `DisabledReason`, `useMediaQuery`, `DebouncedSearchInput`, `useRecordBack` (`master-data/hooks/use-record-back.ts`), `MasterDataLayout eyebrow` and `MasterDataGate eyebrow` (page 26).
- **Shared changes this page needs (C-1, C-2; whichever Configuration page builds first makes them, the others reuse them):**
  - `AreaTabs` in the shared tab look (W1);
  - a list band for master-data lists (W2), also wanted by the unit, asset and product lists (pages 45, 47, 49);
  - `RecordStatusBadge` Active = info (W3), which reaches units, assets and products;
  - `gateEyebrow: 'Configuration'` on the master-data routes (W19).
- **Other pages:**
  - page 50 (Codes & failures) for the alignment of record-page bands;
  - page 43 owns the master-data overview tiles ("Logic trees and the checklists they ask for"; Ask 54.2 makes the tile's wording stale);
  - page 62 owns the Branding reason's spelling ("Colours come from …"), which W17 writes in US spelling.

## Files to change

| # | File | Lines now → est. | Change |
|---|---|---:|---|
| W1 | `src/features/ux-kit/page-layout/area-tabs.tsx` | 42 → ~40 | `nav` / `ul` / `li` with `TAB_ROW_CLASSES`, each link `tabLinkClass(active)`; `aria-current`, test ids and the "Pages of this setup area" name stay (C-2, ruling 2). Shared by every Setup area |
| W2 | `src/features/master-data/components/list-band.tsx` (new, shared) | — → ~80 | `ListBand({ filters, onChange, searchLabel, sortLabels, label })`: `PageBand label summary` with `DebouncedSearchInput` (`sm:w-72`, accessible name `searchLabel`), `BandSelect` "Status" (`RECORD_STATUS_FILTER_LABELS`, `sm:w-48`), `BandSelect` "Sort" (`sm:w-44`); summary "“q” · Active · Name (A–Z)" from a small pure `listBandSummary` (ruling 3). `ListToolbar` stays for its other callers |
| W3 | `src/features/master-data/components/record-status-badge.tsx` | 6 → 6 | Active → `tone="info"` (its glyph from the shared tone map), Retired neutral (ruling 24). Shared: units, assets, products, RCA library |
| W4 | `src/features/master-data/components/import-export-buttons.tsx` | 62 → ~64 | Opt-in `skipReason` (default "invalid or already used code"); templates pass "invalid or already used name" (ruling 22) |
| W5 | `src/features/master-data/components/master-data-sections.ts` | 93 → ~94 | The three `rca` sections: `visible: (c) => c.canReachRcaLibrary` (Ask 54.1) |
| W6 | `src/features/auth/capabilities.ts` | 287 → ~291 | `canReachRcaLibrary: canManageMasterData \|\| writes.canWriteRca` (doc comment cites Ask 54.1), added to the non-write `Omit` list; `navigation-items.ts` (218 → 218): RCA library `capability: 'canReachRcaLibrary'` |
| W7 | `src/features/master-data/rca/use-rca-library-access.ts` (new) | — → ~18 | `{ alsoAllowed: canWriteRca, canWrite: canWriteCodes }` for the five pages (manager approvers write, reliability engineers read) |
| W8 | `src/features/master-data/rca/templates-page.tsx` | 91 → ~75 | `MasterDataLayout eyebrow="Configuration" alsoAllowed`; `ListBand`; `Section framed title="Templates" help={templatesHelp()}` with head actions Export · Import · Retire selected (n) · Add template (rulings 1, 3–6); columns from W9; empty from W10 |
| W9 | `src/features/master-data/rca/template-columns.tsx` (new) | — → ~90 | Wide: select · Name (link with `?back=`) · Category ("Not set") · Logic tree nodes · Checklists · Status (only for `status=all`). Stacked below 640 px: name + status, category, "12 nodes · 1 checklist" (rulings 7–10, 12) |
| W10 | `src/features/master-data/rca/library-empty.ts` (new) | — → ~30 | `libraryEmptyOf(kind, filters)`: "No active template yet." / "No retired template." / "No template in this plant yet." / "No template matches the search.", the same for causes and checklists (ruling 11) |
| W11 | `src/features/master-data/rca/template-help.ts`, `cause-help.ts`, `checklist-help.ts` (new) | — → ~110, ~90, ~70 | `CardHelpContent` per card with the parts of ruling 23: the list helps (eyebrow "Configuration"), "About the template's details" and "About the logic tree" (eyebrow "RCA template"), "About the checklist's details" and "About the items" (eyebrow "Verification checklist"); today's ⓘ sentences word for word |
| W12 | `src/features/master-data/rca/causes-page.tsx` | 106 → ~85 | Eyebrow, `alsoAllowed`, `ListBand`, `Section framed title="Causes"` with Export · Import · Add cause and help; `CauseSearch` moves to `cause-search.tsx` (new, ~60: Code mono · Name · Category neutral badge · Status only for `status=all` · actions; stacked below 640 px; empty "No cause matches the search." once) |
| W13 | `cause-node.tsx` | 73 → ~95 | Code mono, category neutral badge, "Retired" badge; below 640 px the name on line 1 (no truncation), code · category · status on line 2, actions at the end; indent 12 px below 640 px; the failed sub-cause line gets Retry (rulings 9–11) |
| W14 | `cause-dialog.tsx`, `cause-dialogs.tsx`, `node-dialog.tsx`, `move-node-dialog.tsx` | 98, 67, 66, 84 → ~92, 67, 64, ~86 | `KpiInfo` goes; Code hints "Unique in the cause library." / "Unique in this template."; the move select's hint prop ("Its sub-causes move with it." / "Its sub-nodes move with it."); `COMPACT_FIELDS` and `h-9` go (40 px); Move disabled with `DisabledReason` "Choose another place first."; retire words "Investigations that named it keep it; …" (rulings 19, 20, 22) |
| W15 | `template-detail-page.tsx` → page frame (113 → ~70) + `template-editor.tsx` (new, ~120) | — | Page: eyebrow, `alsoAllowed`, titles "New RCA template" / "RCA template" (loading); `RcaRecordBand` (W18) except on new; no `back`. Editor: one form, `Section framed title="Details"` (status badge in the head, Retire / Restore via `LifecycleActions`, help; retired lock line), fields or facts; `Section framed title="Logic tree"` with "Add top-level node" in the head and help; one foot with `FormActions`, Cancel to `useRecordBack(BACK, [])` (rulings 12–16) |
| W16 | `template-facts.tsx`, `checklist-picker.tsx`, `logic-tree-editor.tsx`, `logic-tree-row.tsx` | 21, 41, 101, 73 → ~30, ~65, ~95, ~95 | Facts: no Name, "Not set" / "Not stated" / "None", retired checklists marked "(retired)". Picker: a ticked id missing from the active list shows by name (from a `status: 'all'` lookup) with the neutral "Retired" badge and "Retired checklists cannot stay on a template: untick it to save." (ruling 18). Editor: the add-top-level button exported for the card head (`AddTopLevelNode`), readers' empty "No nodes in this template.". Row: code mono, category neutral badge, description and note muted lines (Ask 54.4), wrap and indent below 640 px (rulings 9, 10, 11) |
| W17 | `checklist-detail-page.tsx` → page frame (126 → ~70) + `checklist-editor.tsx` (new, ~115); `checklist-facts.tsx` (32 → ~30), `checklist-items-editor.tsx` (80 → ~90) | — | Page as W15 ("New verification checklist"). Editor: `Section framed title="Details"` (Name, Code, Description, "Badge color" disabled with `DisabledReason` "Colors come from the Traverse design system."; `bodyOf` no longer sends `color`) and `Section framed title="Items"` (legend `sr-only`); one foot. Items: "Add item" reason "Type the item first."; ↑ / ↓ at the ends "Already the first item" / "Already the last item". Facts: no Name, absence words, the color row "Not shown: colors come from the Traverse design system." (rulings 8, 14, 15, 17, 21; Ask 54.3) |
| W18 | `src/features/master-data/rca/rca-record-band.tsx` (new) | — → ~50 | `RcaRecordBand({ source, label, currentId, pathOf })`: `PageBand label` with `ObjectSearchSelect mode="single" size="band" widthClass="w-80"` over `useRecordLookup(source, { status: 'all', sort: 'name' })`; choosing navigates (the unsaved-changes guard asks first) (ruling 13) |
| W19 | `src/app/routes/administration.tsx` | 132 → ~133 | `ADMINISTRATION_ROUTES` adds `gateEyebrow: 'Configuration'` to `/master-data` routes that carry none (work orders keep "Asset reliability"); one shared task with page 50 W42 and page 51 S5, made by whichever Configuration page builds first (C-1, ruling 26) |
| W20 | `checklists-page.tsx` | 80 → ~65 | Eyebrow, `alsoAllowed`, `ListBand`, `Section framed title="Checklists"` with Retire selected (n) · Add checklist and help; columns from `checklist-columns.tsx` (new, ~70: Code mono · Name link with `?back=` · Items · Status only for `status=all`; stacked below 640 px; no `ColorSwatch`) |

Every touched component stays under 150 lines; every file under 400.

## Tests to write first

T1 — `src/features/master-data/rca/page54-rca-lists.test.tsx` (new; set up as `rca-library-cleanup.test.tsx`: `actAs`, `stubV2Fetch`, `listPage`; fixtures: the HDPE-TRAIN causes EN-DUST-HEAT … PR-OVERLOAD, one retired cause, templates "Pump failure" / "Gearbox overheating" / a retired one with `category: null`, checklists VC-BRG "Bearing checks", one retired)
- `header`: eyebrow "Configuration" above the h1 "RCA templates"; no breadcrumb navigation; document title "Configuration · RCA templates"; the banner holds no button or link but the user menu.
- `tab row`: three links in today's order; the current one has `aria-current="page"` and the shared class (`bg-surface-selected`, `text-action-primary`).
- `band`: a group "Templates scope" precedes the heading "Templates"; a searchbox "Search templates"; comboboxes "Status" ("Active") and "Sort" ("Name (A–Z)"); no `label` element reading "Status" or "Sort"; choosing "Retired" sets `status=retired` in the URL and the request.
- `phone band`: with `matchMedia('(min-width: 640px)')` false, one button reading "Active · Name (A–Z)"; with `q=pump`, "“pump” · Active · Name (A–Z)".
- `card head`: inside the Templates card, in order, "Export", "Import", "Add template" (link to `/master-data/rca/templates/new`), "About this card: Templates"; no `About Templates` toggletip.
- `status column`: absent under `status=active`; present under `status=all` with "Active" (info tone) and "Retired".
- `absence`: the retired template's Category cell reads "Not set".
- `empty texts`: "No active template yet.", "No retired template." (`status=retired`), "No template in this plant yet." (`status=all`), "No template matches the search." (`q=x`); a 500 → the error with "Retry" and none of these.
- `rows keep the list`: the name link's `href` carries `back=` with `/master-data/rca/templates?status=all&sort=name`.
- `causes`: the tree lists the eight codes in an element with the mono class; each category is the neutral badge; a writer row has "Add a sub-cause to …", "Edit …", "More actions for …"; a search shows the table "Matching causes" and "No cause matches the search." exactly once when empty; a failed sub-cause load shows "Could not load the sub-causes." and "Retry".
- `phone tree`: below 640 px a cause row's name has no `truncate` class and its code sits on the second line.
- `checklists`: no element with an inline `background-color` (no dot); columns Code · Name · Items.
- `roles` (Ask 54.1): `actAs('reliability_engineer')` opens the three pages, sees Export only, no select column, no Add; `actAs('manager_approver')` sees Add, Import, the select column; `actAs('production_accountant')`, `actAs('operator')` → "Your roles in this plant do not include RCA templates." under the eyebrow "Configuration"; `actAs('TenantAdmin')` reads without write controls.

T2 — `src/features/master-data/rca/page54-template-page.test.tsx` (new; fixture: a template with a tree of two levels, one node with `description` and `note`, `checklistIds` naming one active and one retired checklist)
- `band`: a group "Template" with a combobox "Template" reading the template's name; choosing another opens `/master-data/rca/templates/<id>`; no link "RCA templates" outside the tab row.
- `details head`: the heading "Details" with the "Active" badge (info) and "Retire template" in the same head; "About this card: Details"; the header holds no button.
- `facts`: as TenantAdmin, the facts list has no "Name" row; a null category reads "Not set", an empty description "Not stated"; the retired checklist reads "(retired)".
- `retired`: a retired template shows "Retired templates cannot be changed; restore it to change it." and "Restore template".
- `logic tree`: the heading "Logic tree" with "Add top-level node" in its head; the node shows its description and "Note: …" as text, for writers and readers; codes in mono; readers with an empty tree see "No nodes in this template.".
- `retired checklist`: the picker shows it checked with "Retired" and "Retired checklists cannot stay on a template: untick it to save."; unticking it sends `checklistIds` without it.
- `new`: `/master-data/rca/templates/new` titles "New RCA template", has no band and "Create".
- `foot`: "Save changes" disabled with "No changes to save."; Cancel goes to the `back` address when given.
- `dialog sizes`: the node dialog's inputs carry no `h-9`; its Code hint reads "Unique in this template."; no `About` toggletip inside it.

T3 — `src/features/master-data/rca/page54-checklist-page.test.tsx` (new)
- Two framed cards "Details" and "Items"; "Items" appears once as visible text (the legend is `sr-only`).
- "Badge color" is disabled and described by "Colors come from the Traverse design system."; a PATCH and a POST body have no `color` key (Ask 54.3); a stored `color: null` is never sent as `#3B82F6`.
- "Add item" disabled and described by "Type the item first."; the first item's up button described by "Already the first item".
- New: "New verification checklist", no band.

T4 — `src/features/master-data/rca/rca-library-help.test.ts` (new)
- Parts in order for each help (ruling 23); today's ⓘ sentences verbatim; the checklists help contains "No investigation reads them yet"; the template help contains "Reset to template" and "unverified"; the causes help contains "not a root cause".
- No help contains "server", "upsert", "payload" or "RCAs".

T5 — `src/features/auth/capabilities.test.ts`, `navigation-items.test.ts`, `src/features/master-data/components/master-data-nav.test.tsx` (extend)
- `canReachRcaLibrary` is true for `reliability_engineer`, `manager_approver`, `master_data_admin`, `TenantAdmin`, `SuperAdmin`; false for `production_accountant`, `production_engineer`, `quality_approver`, `operator`.
- The sidebar lists "RCA library" for farid and reza; not for sara or omid.
- At `/master-data/rca/causes` as `reliability_engineer`, the tab row shows RCA templates · Cause library · Verification checklists.

T6 — shared, only if this page builds them first
- `area-tabs.test.tsx` (new): the current link has `tabLinkClass(true)`; the row has `TAB_ROW_CLASSES.nav`.
- `list-band.test.tsx` (new): band names, summary text, URL updates.
- `record-status-badge.test.tsx` (new): Active is the info tone with its glyph; Retired neutral.
- `import-export-buttons.test.tsx` (new or extend): the template skip words.

## Existing tests to update

| Test | Change |
|---|---|
| `src/features/master-data/rca/rca-library-cleanup.test.tsx` | Lists: "Search" label and `h-9` Status / Sort → the unlabelled band (T1 replaces those assertions); `About Templates` / `About Causes` / `About Checklists` → `About this card: …`; header buttons → the card head. Retired details: the facts lose "Name"; the logic-tree ⓘ assertion → the card's help button. Dialogs: `h-9` assertions → no `h-9`; the cause and move dialogs' ⓘ assertions → the hints; Cancel-then-verb order kept. Confirmations: unchanged words except the cause retire text ("Investigations that named it …") |
| `src/features/master-data/rca/move-node-dialog.test.tsx` | The ⓘ goes; the hint and the disabled reason are asserted |
| `src/features/master-data/rca/logic-tree-model.test.ts` | Unchanged; run it |
| `src/features/master-data/components/master-data-layout.test.tsx`, `master-data-nav.test.tsx` | Nav test: the RCA sections follow `canReachRcaLibrary` (T5); layout unchanged |
| `src/features/ux-kit/page-layout/breadcrumbs.test.tsx` (line 71) | The trail function is unchanged (the RCA pages pass `breadcrumbs={false}` through the eyebrow); run it |
| `src/features/auth/page-names.test.ts`, `server-role-sets.test.ts` | Unchanged; run them |
| Unit, asset and product page tests that read `RecordStatusBadge` | Only if they assert the success tone (W3); run `master-data/units`, `assets`, `products` |
| `src/features/rca/pages/page20-new-investigation.test.tsx`, `src/features/rca/case/causes/*` | Unchanged (template select, cause-code select); run them |
| `e2e/master-data.spec.ts` (lines 29–36) | Unchanged (the RCA tabs stay off Plant & equipment); not run on the shared plant without the owner's go |

## Shared pieces reused (no copies)

`PageBand`, `BandSelect`, `ObjectSearchSelect`, `DebouncedSearchInput`, `Section framed` + `help`, `CardHelp`, `StackedCell`, `sharedValueOf`, `StatusBadge`, `DisabledReason`, `useMediaQuery`, `DataTable`, `ListPager`, `ConfirmDialog`, `LifecycleActions`, `BulkRetireButton`, `ImportExportButtons`, `FormActions`, `TextField`, `ChoiceField`, `useRecordEditor` (guard, save feedback, result dialog), `useRecordBack`, `useListFilters`, `useRowSelection`, `MasterDataLayout` / `MasterDataGate` (eyebrow), `AreaTabs`, `tabLinkClass` / `TAB_ROW_CLASSES`.

Shared changes, said once (owner rule "change everywhere and say so"):
- `AreaTabs` (W1): every Setup area's tab row.
- `ListBand` (W2): new; the unit, asset and product lists may adopt it on their pages.
- `RecordStatusBadge` (W3): Active turns info on units, assets, products and the RCA library.
- `ImportExportButtons` (W4): opt-in words; other callers unchanged.
- `MoveNodeDialog` (W14): used only by the RCA library.
- `gateEyebrow` on master-data routes (W19).

## Out of scope — backend, another page or the owner (flagged, not built)

- **Checklists in investigations** (Ask 54.2 (b)): no case, action or verdict reads `checklistIds`; carrying them into a case needs a backend change and page 19.
- **Who writes on the server:** `MASTER_DATA_WRITERS` lets manager approvers write all three lists; Ask 54.1 (c) shows that on screen. Narrowing or widening the server set (for example to reliability engineers) is a backend and product decision, not proposed.
- **Templates have no versions:** "Reset to template" copies the template as it is now, retired or not, and the investigation does not record which state of the template it took. Said in the help; recording it is a backend item.
- **Export leaves checklists out** of `rca-templates.json`, and import never sets them; import swallows each refusal (`tryCreate`), so skipped entries are counted, not named.
- **The v1 `finding` flag** on nodes is kept on save, never shown and never copied into investigations.
- **Editing a node's note** (Ask 54.4 (b)).
- **Stored checklist colors** (D3): the values stay in the database; no data change.
- **No maker-checker on the library:** one writer changes a template or code; the audit log records it. A review step would be a product decision.
- **Blocking blame names in the cause library** (for example a code named "Operator error"): the help asks writers to name conditions; a server check would be a new rule.
- **The master-data overview tiles** (page 43) and the **Branding reason's spelling** (page 62).
- **A legacy TenantAdmin** that maps to a manager approver gets write controls (page 26 review 26.2); unchanged.
- **Records outside this folder** at the records step: `word-changes.md`, `changes-tracker.md`, the `page-order.md` tick, `plans/DECISIONS.md` (Ask 54.1 access rule).
- **Live captures and plant e2e:** HDPE-TRAIN has no template or checklist, and the demo plant shows none either. Capturing a filled template page needs test data, so it needs the owner's go (D13, CLAUDE.md); until then the filled states are proven by T1–T3.

## Close

- [ ] Lint, typecheck, build. Unit tests by folder: `master-data/rca`, `master-data/components`, `master-data/units`, `master-data/assets`, `master-data/products` (W3), `auth`, `app/routes`, `ux-kit/page-layout`, `ux-kit/band`, `rca/pages`, `rca/case/causes`.
- [ ] Screenshots on the :8071 preview:
  - HDPE-TRAIN as admin: the three lists at 1440 / 1000 / 390, day and night (templates and checklists empty, the eight causes); a cause dialog, the move dialog, one help per list;
  - roles at 1440: reza (writer), farid (reader), sara, leila, neda and omid (refusal);
  - the template and checklist pages only with test data (owner's go); otherwise the new pages ("New RCA template", "New verification checklist") at 1440 and 390;
  - the demo plant (Demo Org › HDPE) as its manager approver at 1440 and 390 (now admitted under Ask 54.1).
  - No sideways scroll at 390 (the tab row scrolls inside itself, X2).
- [ ] Records:

  | Where | Was | Now |
  |---|---|---|
  | Header | "RCA library › RCA templates" + h1 + Export / Import / Add | eyebrow "Configuration" + title; the buttons in the card head |
  | Filters | "Search", "Status", "Sort" labels over fields | unlabelled band; phone summary "Active · Name (A–Z)" |
  | Help | ⓘ "About Templates" / "Causes" / "Checklists" | "?" "About this card: Templates" … |
  | Cause retire | "RCAs that named it keep it; …" | "Investigations that named it keep it; …" |
  | Template import | "skipped (invalid or already used code)" | "skipped (invalid or already used name)" |
  | New pages | "Create RCA template", "Create verification checklist" | "New RCA template", "New verification checklist" |
  | Absence | "—" | "Not set", "Not stated", "None", "No items" |
  | Checklist | "Badge colour" picker and a color dot | "Badge color" disabled, "Colors come from the Traverse design system." |
  | Move dialog | ⓘ "Its sub-items move with it." | hint "Its sub-causes move with it." / "Its sub-nodes move with it."; "Choose another place first." |
  | Dialog codes | ⓘ "Causes are grouped by category; codes are unique." | hint "Unique in the cause library." |
  | Retired checklist on a template | hidden; the save refused | "Retired checklists cannot stay on a template: untick it to save." |
  | Retired record | read-only without a word | "Retired templates cannot be changed; restore it to change it." |
  | Status badge | Active (success) | Active (info) |
  - A `changes-tracker.md` entry; the `page-order.md` tick for page 54; a `plans/DECISIONS.md` entry for Ask 54.1 (who reads and writes the library on screen).
  - A local commit on `feat/forge-redesign`.
