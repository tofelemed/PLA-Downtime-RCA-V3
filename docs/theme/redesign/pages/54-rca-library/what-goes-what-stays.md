# Page 54 — RCA library (`/master-data/rca/*`): what goes, what stays

Proposal, 14 Nov 2026. **Propose and STOP** (owner D23, "Propose all three, then stop"): every owner-level choice is an **Ask** with a Recommended answer (list at the end); my own layout and wording calls are **Rulings**. Library entries shape investigations, so any change to what a template, cause or checklist does in an investigation, to retirement, or to who reads or maintains the library is an Ask (controller C-5). Nothing is built.

- Sample: `sample.html`. Parameters:
  - `?page=templates | template | causes | checklists | checklist` (templates by default);
  - `&w=390` (phone frame);
  - `&role=writer | reader | refused` (writer = admin, bahram and, under Ask 54.1, reza; reader = farid under Ask 54.1, or a TenantAdmin; refused = sara, leila, neda, omid);
  - `&state=empty | error | all | search | retired | new` (what each page can show);
  - `&dialog=node | cause | move`, `&help=list | details | tree | items`, `&theme=night`.
- SME & functional check: `sme-check.md` (rca-sme).
- Build list: `build-tasks.md`.

**Figures.**
- The eight causes of the Cause library are HDPE-TRAIN's, as the before capture shows them (`evidence/pages/54-rca-library/causes/before/1440-day.png`, admin, 1440): EN-DUST-HEAT "Dust ingress or high ambient temperature" (Environment), EQ-COMPONENT-WEAR, EQ-COOLING-RESTRICT, MAT-LUBE-CONTAM, ME-INSPECTION-GAP, ME-OIL-LIMITS, PE-INSPECTION-SKILL, PR-OVERLOAD; none has a sub-cause.
- HDPE-TRAIN has **no RCA template and no verification checklist** (`before/1440-day.png`, `checklists/before/1440-day.png`: "No RCA template with this status yet.", "No verification checklist with this status yet.").
- The demo plant shows nothing: its before shots were taken as its manager approver (Jonas Weber), who gets "No access · Your roles in this plant do not include RCA templates." (`pages-demo/54-rca-library/before-demo/`). No seeder under `server/pro-act-backend/scripts/` writes a template or a checklist.
- So every template, logic-tree node and checklist in the sample is **illustrative**, named after the test fixtures (`rca-library-cleanup.test.tsx`: template "Pump failure", category "Equipment failure"; checklist VC-BRG "Bearing checks" with "Vibration below limit", "Temperature normal"; cause SEAL "Seal failure") and after HDPE-TRAIN's gearbox causes. No figure was read from the app, the API or the database.

## What is there today (code)

Code (`src/features/master-data/rca/`):
- Lists: `templates-page.tsx` (`RcaTemplatesPage`, `SORTS` Name / Newest first), `causes-page.tsx` (`RcaCausesPage`, `CauseTree`, `CauseSearch`), `checklists-page.tsx` (`ChecklistsPage`), with `cause-node.tsx` (`CauseNode`, `SubCauses`: lazily loaded sub-causes), `cause-actions.tsx`, `color-swatch.tsx`.
- Record pages: `template-detail-page.tsx` (`RcaTemplateDetailPage`, `TemplateEditor`, `TemplateFields`), `template-facts.tsx`, `template-form-model.ts`, `checklist-picker.tsx`, `logic-tree-editor.tsx`, `logic-tree-row.tsx`, `logic-tree-model.ts` (`CAUSE_CATEGORIES`, add / move / remove, `sanitizeTree`, `logicTreeBodyOf`), `checklist-detail-page.tsx` (`ChecklistDetailPage`, `ChecklistEditor`, `DEFAULT_COLOR = '#3B82F6'`), `checklist-facts.tsx`, `checklist-items-editor.tsx`, `facts-list.tsx`.
- Dialogs: `node-dialog.tsx`, `move-node-dialog.tsx` (templates and causes), `cause-dialog.tsx`, `cause-dialogs.tsx` (add, edit, move, retire).
- Transfer: `json-transfer.ts`, `rca-transfer.ts` (templates and causes; checklists have none).
- Shared master data: `components/master-data-layout.tsx` (opt-in `eyebrow`), `master-data-gate.tsx`, `master-data-nav.tsx` → `ux-kit/page-layout/area-tabs.tsx`, `master-data-sections.ts` (group `rca`, `visible: managers`), `list-toolbar.tsx` (`compact`: labels above, h-9), `import-export-buttons.tsx`, `bulk-retire-button.tsx`, `lifecycle-actions.tsx`, `record-status-badge.tsx` (Active = success, Retired = neutral), `record-link.tsx`, `form-actions.tsx`, `text-field.tsx`, `choice-field.tsx`, `compact-fields.ts`; hooks `use-list-filters.ts` (`?q=&status=&sort=`, default Active), `use-master-data-writer.ts` (= `canWriteCodes`), `use-record-editor.ts` (unsaved-changes guard, save feedback, create result dialog), `use-row-selection.tsx`, `use-refresh-rca-settings.ts`.
- `RcaCard` (`src/features/rca/components/rca-card.tsx`): h2 + ⓘ (`KpiInfo`) + actions.
- Routes: `src/app/routes/administration.tsx` (every `/master-data` route takes `canReachMasterData`); sidebar `navigation-items.ts`: Configuration › "RCA library" (`canManageMasterData`).

Server (`server/pro-act-backend/src/v2/rca-settings/`):
- `GET /v2/rca-templates`, `/rca-causes`, `/verification-checklists` (+ `/:id`): **no role on reads**, so every member of the plant can read them over the API (the New investigation form and the cause-code select do). Keyset, `q`, `status` active | retired | all.
- Writes (`POST`, `PATCH`, `/retire`, `/restore`): `MASTER_DATA_WRITERS` = `master_data_admin`, `manager_approver`, with a tenant-wide grant; If-Match on changes; Idempotency-Key on creates.
- Templates: a tree of at most 500 nodes, 12 levels, 100 nodes under one parent; node ids unique; `checklistIds` must all be **active** checklists of the plant (422 otherwise); a PATCH's `logicTree` replaces the tree; 409 `MASTER_DATA_RETIRED` on a retired template.
- Causes: codes unique (409 `MASTER_DATA_CODE_EXISTS`); a parent must be an active cause; a move into its own subtree is refused (422 `CODE_CYCLE`); retire refused while it has active sub-causes (409 `RCA_CAUSE_HAS_CHILDREN`); restore needs an active parent.
- Checklists: codes unique; at most 100 items of 500 characters; `color` optional `#RRGGBB`.
- No version history on any of the three (row version only); every write is logged by the global audit interceptor (`audit-log/audit-auto-log.config.ts`).

How investigations use the library (`src/features/rca/**`, `server/pro-act-backend/src/rca-case/**`):
- **Templates:** New investigation's "Template" select lists the **active** templates as "Pump failure (12 nodes)" (`pages/template-select.tsx`). On create the server **copies** the tree into the case: each node becomes a logic-tree node with status open and **not verified** (`rca-case-template.ts` `flattenTemplateTree`), keeping name, code, category, description and the older format's note. "Reset to template" in the investigation's logic tree (`logic-tree-tool.tsx`) replaces its nodes with a fresh copy of the template **as it is now**, and works on a retired template too (`templateLogicTree` does not check the status).
- **Causes:** an investigation's typed cause (root, direct, contributing) takes a code from the **active** causes ("CODE — Name"); a code retired since stays on its causes with a "Retired" badge (`case/causes/cause-code-select.tsx`). Recurring causes (page 22), Cause portfolio (page 23) and the RCA list's cause filter read the codes.
- **Verification checklists:** a template names them (`checklistIds`). **No investigation, action or verdict reads them**: no code in `features/rca`, `rca-case` or `domain/rca` uses a checklist. The effectiveness verdict is the server's (`domain/rca/effectiveness.ts`).

| Region | Controls and content |
|---|---|
| Header (lists) | Breadcrumb "RCA library › RCA templates" (or › Cause library, › Verification checklists); h1 the tab's name; right: `ReadOnlyHint` (read-only roles), **Export**, **Import** (writers; templates and causes only), **Add template / Add cause / Add checklist** (primary, writers) |
| Tab row | `AreaTabs`: RCA templates · Cause library · Verification checklists (selected = `bg-muted`) |
| Filter row | `ListToolbar compact`: "Search" over "Search templates…" (debounced), "Status" over Active / Retired / Active and retired, "Sort" over Name (A–Z) / Newest first (templates) or Code (A–Z) / Name (A–Z) / Newest first (checklists) or Code (A–Z) / Name (A–Z) (causes). In the URL (`q`, `status`, `sort`) |
| Card "Templates" | h2 + ⓘ "Logic trees and verification checklists an RCA can start from."; "Retire selected (n)" (writers, after a row is ticked). Table: select (writers) · Name (link, prefetch) · Category ("—" when none) · Logic tree nodes · Checklists (count) · Status (Active / Retired). Rows open the template. 20 per page. Empty: "No templates" / "No RCA template with this status yet." or "No template matches the search." |
| Card "Causes" | h2 + ⓘ "Causes RCAs pick from, by category and as a tree." Tree of top-level causes, 20 per page (`ListPager`): chevron (only with active sub-causes, or when retired ones are shown), code (muted, small), name (bold, truncated), category (outline badge), "Retired" badge; writers: + "Add a sub-cause to …", ✎ "Edit …", ⋯ (Move under…, Retire…); a retired cause: ↺ "Restore …". Sub-causes load on expand ("Loading sub-causes…", "Could not load the sub-causes."). A search turns the card into a flat table "Matching causes": Code · Name · Category · Status · actions. Empty: "The cause library is empty for this status."; "No cause matches the search" twice (title and text) |
| Card "Checklists" | h2 + ⓘ "Checks that confirm an RCA's fix worked; templates name the ones they need."; "Retire selected (n)". Table: select · Code · Name (with a colour dot from the stored hex, link) · Items (count) · Status. Empty: "No checklists" / "No verification checklist with this status yet." |
| Template page | Breadcrumb trail; h1 the template's name; description slot = Active / Retired badge; header actions **Retire template** (confirm: "Investigations that used it keep it; new investigations can no longer start from it.") or **Restore template**. Section "Details": writers on an active template: Name*, Category* (hint "e.g. Equipment failure"), Description, "Verification checklists" (checkboxes of the active checklists: "Bearing checks (2 items)"; "No active checklist yet. Add them under Verification checklists."); readers and retired templates: facts Name · Category · Description · Verification checklists (names, "—"). Section "Logic tree" + ⓘ "Possible causes, from the failure down to root causes.": the tree editor; "Create" / "Save changes" (disabled "No changes to save.") and "Cancel" (to the list, without its filters) |
| Logic tree | Rows: chevron (top level open, the rest closed), name (truncated), code (muted), category (outline badge); writers: + "Add a sub-node to …", ✎ "Edit …", ⋯ (Move up, Move down, Move under…, Delete…); "Add top-level node" (outline, small) under the tree; empty "The tree is empty. Add a top-level node to start." (also to readers). Changes are kept in the form until "Save changes" |
| Node dialog | "Add top-level node" / "Add a sub-node to <name>" / "Edit <name>": Name*, Code* ("Another node of this tree already uses this code."), Category (Equipment, Process, Material, Personnel, Environment, Method), Description; h-9 fields (`COMPACT_FIELDS`); Cancel / Apply |
| Move dialog | "Move <name>" + ⓘ "Its sub-items move with it."; "Move under" select (Top level, then every other node "— Name (CODE)" or cause "CODE — Name"); Cancel / Move (disabled with no reason while unchanged); a refusal stays open with "Could not move <name>" |
| Cause dialog | "Add cause" / "Add a sub-cause to <name>" / "Edit <name>" + ⓘ "Causes are grouped by category; codes are unique."; Code*, Name*, Category, Description; h-9; Cancel / Create or Save changes |
| Cause retire | "Retire <name>?" "RCAs that named it keep it; it can no longer be picked. A cause with active sub-causes cannot be retired."; toasts "Cause retired", "Cause restored", "Cause moved" |
| Delete node | "Delete <name>?" "It is removed with its n sub-nodes when you save the template." / "Delete node" |
| Bulk retire | "Retire selected (n)" → "Retire n templates?" "Retired records stay in history and can be restored one by one." → toast "n templates retired" / "m could not be retired (already retired, or still in use)." |
| Import / export | Export → `rca-templates.json` (every template, active and retired, name, category, description, tree; **no checklists**) or `rca-cause-library.json` (every cause, flat, with `parentCode`). Import → one create per entry; toast "Imported n RCA templates; m skipped (invalid or already used code)" (the same words for templates, which have no code) |
| Checklist page | As the template page: Name*, Code* (hint "Unique, e.g. VC-BEARING."), Description, **Badge colour** (a native colour picker, 36 px), "Items" (numbered inputs, edited in place and kept on leaving the field; ↑ ↓ remove; "New item" + "Add item", Enter adds); readers and retired: facts Name · Code · Description · Badge colour (dot + hex, "—") · Items (numbered, "—") |
| New pages | "Create RCA template", "Create verification checklist": the same form, "Create"; after saving, the shared result dialog (View · Add another · Back to list) |
| Loading / error | Detail: title "RCA template" / "Verification checklist" with the loading state, or the error with Retry. Lists: the table's skeleton and error with Retry |
| Refusal | `MasterDataGate`: breadcrumb, the h1, "No access · Your roles in this plant do not include RCA templates." |

What the before captures show (HDPE-TRAIN):
- **admin, 1440:** templates and checklists empty; the eight causes, every row with its + ✎ ⋯; the header holds Export, Import and the primary Add button; the filter row's labels sit above 36 px fields.
- **390:** the header buttons take three lines (Export, Import, then Add template); the tab row wraps to two lines; the cause rows break: codes wrap a few letters per line ("EN- / DUST- / HEAT") and names cut to one letter ("D…", "G.", "I…") beside the category badge and three icon buttons. The page does not scroll sideways.
- **night:** tokens; nothing specific.
- **reza, farid, sara, leila, neda, omid:** the same refusal page under the breadcrumb (`before/role-*.png`). The demo plant's manager approver gets it too.

### By role (code read; the before captures confirm the six personas)

- **admin** (SuperAdmin), **bahram** (master_data_admin): read and change all three lists, both record pages, import and export. An OrgAdmin too.
- **TenantAdmin**: reads every page (`canManageMasterData`) without write controls (not a code writer, unless the legacy mapping makes it a manager approver, page 26 review 26.2): no Add, no Import, no select column, facts instead of the form, the tree without actions. Export stays.
- **reza** (manager_approver), **maryam** (manager_approver): **refused**, although the server lets them write all three (`MASTER_DATA_WRITERS`) and `useMasterDataWriter` already calls them writers. The sidebar does not list "RCA library" for them.
- **farid** (reliability_engineer, the facilitator who picks templates and cause codes): refused; not in the sidebar.
- **sara, leila, neda**: pass the route gate (`canReachMasterData` through `canViewAnalysis`) and meet the page's refusal. **omid** passes it through `canWriteStandby` and meets the same refusal.
- Every RCA writer still meets the library inside investigations: the Template select (name and node count only), "Reset to template", the cause-code select ("CODE — Name", no description), Recurring causes and Cause portfolio.
- No money on these pages. Nothing depends on the accounting mode: HDPE-TRAIN (declared) and the demo plant (computed) read alike.

### Items hidden today

- **A node's description** is shown only inside its edit dialog, so readers (TenantAdmin) and anyone on a retired template never see it; an investigation receives it with the node (Ask 54.4).
- **A node's note** (`note`, "kept from v1 templates"): copied into every new investigation's node as its notes, never shown or editable in the library (Ask 54.4). The v1 `finding` flag is kept on save, not copied and not shown.
- **A retired checklist still named by a template**: the picker lists only active checklists, so a retired one stays ticked out of sight; every later save of that template is refused (the server wants active checklists only), with no way to see why (ruling 18).
- **What a template does in an investigation**: the copy as unverified candidates, and that "Reset to template" takes the template as it is now, retired or not.
- **That no investigation reads verification checklists** (Ask 54.2); the card's ⓘ says they "confirm an RCA's fix worked".
- **What export and import cover**: every record, active and retired, whatever the band shows; templates leave their checklists out; causes with an unknown category import as Equipment; skipped entries are not named.
- **The limits**: 500 nodes, 12 levels, 100 under one parent; 100 checklist items of 500 characters.
- **Sub-causes run by code**, whatever the sort.
- **Who may change the library** and that the server already lets manager approvers do it (Ask 54.1).

### Repetitive text

- The breadcrumb "RCA library ›" over a title the tab row already names.
- "Templates" under "RCA templates", "Causes" under "Cause library", "Checklists" under "Verification checklists" (kept, ruling 5).
- The Status column reading "Active" on every row under the default "Active" filter.
- "No cause matches the search" as the empty title and again as its text.
- The labels "Status" and "Sort" over selects whose options name them.
- On a record page: the Back link "RCA templates" beside the tab row's "RCA templates", and the facts' "Name" under an h1 that is the name.
- The node and cause dialogs' ⓘ, beside fields whose errors already say the same.

### Defects found while reading

1. Header buttons and the breadcrumb (owner header rule: eyebrow and title only); no eyebrow.
2. The filter row is labelled fields outside a band; at 390 it takes three full-width rows.
3. One ⓘ per card and one in two dialogs (D10: one help button per card).
4. At 390 the cause rows are unreadable: codes wrap letter by letter, names cut to one letter (X16).
5. The template and checklist tables have five columns and no phone layout (X16).
6. A template naming a retired checklist cannot be saved, and the page does not show why.
7. The checklist form turns an empty stored colour into `#3B82F6` on save (shared rule: a form never turns an empty stored value into a default).
8. Absence as "—" (Category, Description, Verification checklists, Badge colour, Items).
9. Template import reports skips as "(invalid or already used code)"; templates have no code.
10. "RCAs that named it keep it" (glossary: "investigation", never "RCA" for the record).
11. Dialog fields at 36 px and a 36 px colour picker in a form of 40 px controls.
12. "Move" disabled with no reason; "Add item" disabled with no reason; item ↑ / ↓ disabled at the ends with no reason.
13. "Could not load the sub-causes." has no Retry.
14. Cancel and the record pages' Back drop the list's search, status and sort.
15. The checklist dot paints a user-chosen hex outside the Traverse tokens (D3) (Ask 54.3).
16. Category badges use the outline look, not the neutral classification badge (R-1).
17. The tab row's selected tab uses `bg-muted`, not the shared tab look (design system §13 rule 7; C-2).

## What goes

| # | Thing | Where its content goes |
|---|---|---|
| 1 | Breadcrumb "RCA library › …" | The eyebrow "Configuration" names the section; the tab row names the page (ruling 1) |
| 2 | Labels "Search", "Status", "Sort" above the fields | The fields are named by their options and keep their accessible names (ruling 3) |
| 3 | The ⓘ beside each card title and in the cause and move dialogs | One help button per card (ruling 4); the dialogs' sentences become field hints (ruling 20) |
| 4 | The Status column under "Active" or "Retired" | Shown only for "Active and retired"; the tree rows keep their Retired badge (ruling 7) |
| 5 | The record pages' Back link | The tab row's list tab, and Cancel back to the list as left (rulings 12, 13) |
| 6 | "Name" in the read-only facts | The h1 is the name (ruling 15) |
| 7 | The checklist colour dot (Ask 54.3) | Nowhere: the stored value stays; the field reads disabled with its reason |

## What moves or changes look

| # | Thing | From → to |
|---|---|---|
| 1 | Header | breadcrumb + h1 + buttons → eyebrow "Configuration" + title (ruling 1) |
| 2 | Tab row | `bg-muted` selected → the shared tab look (C-2, ruling 2) |
| 3 | Filters | labelled row → the list band, phone summary (ruling 3) |
| 4 | Export, Import, Add …, Retire selected | header and card head → the list card's head, Add primary (ruling 6) |
| 5 | Cards | `RcaCard` + ⓘ → the report card with one help button (ruling 4) |
| 6 | Codes, categories | muted small text, outline badge → monospace identifier, neutral classification badge (ruling 9) |
| 7 | Phones | broken cause rows, wide tables → wrapped tree rows and stacked table rows (ruling 10) |
| 8 | Empty texts | one per list → by status and search (ruling 11) |
| 9 | Record pages | header badge and Retire → the Details card's head; a band with the record selector (rulings 13, 14) |
| 10 | Logic tree | "Add top-level node" under the tree → the Logic tree card's head; node rows show description and note (rulings 16, Ask 54.4) |
| 11 | Retired checklist on a template | hidden, save refused → shown ticked with "Retired" and the reason (ruling 18) |
| 12 | Forms and dialogs | 36 px → 40 px controls (ruling 19) |
| 13 | Words | see ruling 22 and the word table in `build-tasks.md` |
| 14 | Status badge | Active success → Active info (ruling 24, shared) |
| 15 | Access | master-data administrators only → RCA writers too (Ask 54.1) |

## What stays

- The routes, the menu entry "RCA library" under Configuration, the three tabs in today's order and names, the route gate, the `alsoAllowed` mechanism, the page width (C-3).
- The URL keys `q`, `status`, `sort` and their defaults (Active; templates by name, causes and checklists by code); keyset pages of 20 with the shared pager.
- Every column and value of the three lists, the select column and "Retire selected (n)" with its confirmation and toast, the row click and the name link with its prefetch.
- The cause tree: top-level causes 20 per page, sub-causes loaded on expand, the flat "Matching causes" table on a search, add / edit / move / retire / restore and their toasts, the server's refusals in the move dialog.
- Export and import of templates and causes (file names, contents, the import order and the result toast's counts); no import or export for checklists.
- Every form field, required marker, hint and validation: Name, Category ("e.g. Equipment failure"), Description, Verification checklists; Code ("Unique, e.g. VC-BEARING."), the ordered items with Enter to add; the node fields and "Another node of this tree already uses this code."; the cause fields.
- The logic tree editor's actions (add sub-node, edit, move up / down, move under, delete with its confirmation), its keyboard operation, the top level open by default; Apply keeps changes in the form until "Save changes".
- Retire / restore of one record with today's confirmation words for templates and checklists; restore without a confirmation; the result dialog after a create (View · Add another · Back to list); the unsaved-changes guard; "Save changes" disabled with "No changes to save.".
- Readers' facts instead of disabled inputs; retired records read-only.
- What the server sends and accepts: no request, payload or field changes (the checklist colour stops being sent only under Ask 54.3 (b)).
- Test ids read by tests: `rca-templates`, `rca-causes`, `rca-checklists`, `template-facts`, `checklist-facts`; the table captions "RCA templates", "Verification checklists", "Matching causes"; the list name "Cause library"; the button and dialog names the tests read, except where a ruling renames them (listed in `build-tasks.md`).

## Asks for the owner (Recommended answers marked)

1. **Ask 54.1 (owner): Who may open the RCA library?** Today only master-data administrators (admin, bahram, TenantAdmin) open it. reza and maryam are refused although the server lets manager approvers change all three lists. farid, who picks templates and cause codes in every investigation, is refused and sees only names in the pickers.
   - Options:
     - (a) keep as today;
     - (b) RCA writers (reliability engineers, manager approvers) open the three pages read-only; changing stays with master-data administrators on screen;
     - (c) RCA writers open the pages; manager approvers and master-data administrators change them, as the server already allows and as reason codes work on page 50; reliability engineers read.
   - **Recommended: (c).**
   - Why: the facilitator reads a template's tree and a cause's description before choosing it (rca-sme U1, C3); the screen follows the server's own role set (owner decision 2026-10-12), as the code library does for manager approvers; who writes is unchanged on the server, and every change is in the audit log by name.
   - Cost if wrong: one capability (`canReachRcaLibrary`) and the RCA sections' `visible` rule; (b) needs a narrower writer rule (`canWriteCodes && canManageMasterData`) on these pages only.
2. **Ask 54.2 (owner): Verification checklists are named by templates, but no investigation, action or verdict reads them. What now?**
   - Options:
     - (a) keep the pages as today; the helps say what checklists do today ("not used by investigations yet") instead of "confirm an RCA's fix worked"; using them is recorded as a backend item;
     - (b) carry a template's checklists into a new investigation, for example as the completion checks of its actions (a new capability; backend and page 19);
     - (c) hide the Verification checklists page and the template's checklist field until they are used (the data stays).
   - **Recommended: (a).**
   - Why: this phase moves and regroups; the data and the pages stay; the helps stop promising an effect that does not exist (rca-sme invariant 2: the effectiveness verdict is the server's, an action's completion evidence is checked by its verifier).
   - Cost if wrong: writers keep maintaining lists no investigation uses until (b) is built.
3. **Ask 54.3 (owner): Each checklist stores a "Badge colour" that paints a dot beside its name. Nothing else uses it, and D3 says every colour comes from the Traverse tokens. What now?**
   - Options:
     - (a) keep the field and the dot as today;
     - (b) stop drawing the dot; the field shows disabled with "Colors come from the Traverse design system." (the Branding reason of D4-3, in US spelling; page 62 owns that sentence's spelling); the form stops sending a color, so a stored value is never overwritten;
     - (c) remove the field from the form and the facts; the stored value stays.
   - **Recommended: (b).**
   - Why: D3 and its Branding precedent D4-3; the dot carries no meaning (`color-swatch.tsx`: "decorative"); (b) also ends the defect where an empty colour is saved as `#3B82F6`.
   - Cost if wrong: one disabled field; (a) keeps a raw hex on screen and needs the default fixed separately.
4. **Ask 54.4 (owner): Show each logic-tree node's description, and its note from the older template format, in the tree?** Today the description shows only inside the edit dialog (so readers and retired templates never see it), and the note is never shown although every new investigation receives it.
   - Options:
     - (a) show both read-only, as a muted line under the node's name, for every reader; the note stays not editable;
     - (b) show both and make the note editable in the node dialog (a field the form never had);
     - (c) leave both as today.
   - **Recommended: (a).**
   - Why: what an investigation receives should be visible where it is maintained (rca-sme invariant 11, evidence traceable to its source); nothing new becomes editable; the server already sends both.
   - Cost if wrong: one muted line per node that has a description or a note.

## Rulings

1. **Ruling: every RCA library page, its sub-pages and the refusal have the eyebrow "Configuration" and a title only (C-1, C-4) through `MasterDataLayout eyebrow`; the breadcrumb and the header buttons go; the `ReadOnlyHint` slot stays. Titles: "RCA templates", "Cause library", "Verification checklists", the record's name, "New RCA template", "New verification checklist" (were "Create …"), and "RCA template" / "Verification checklist" while loading.** — Owner header rule; page 28 and 35 say "New task", "New plan". — Cost if wrong: two words.
2. **Ruling: the tab row keeps its three tabs, names and order, in the shared tab look (`tabLinkClass`, `TAB_ROW_CLASSES`; C-2); no foot strip.** — Design system §13 rule 7; the three lists are separate catalogues, not steps of one task, so "Next: …" would invent an order. — Cost if wrong: one strip per page.
3. **Ruling: each list gets a band (`PageBand`, label "Templates scope" / "Causes scope" / "Checklists scope"): the search field ("Search templates", `sm:w-72`), the status select (Active / Retired / Active and retired, accessible name "Status", `sm:w-48`) and the sort select (accessible name "Sort", `sm:w-44`), unlabelled and named by their options; nothing at the far end. Below 640 px one summary button ("Active · Name (A–Z)", with "“pump”" first when searching) opens them in a sheet. The URL keys stay.** — Owner band rule; page 33 pattern. One shared `ListBand` in `master-data/components/` (built by whichever Configuration page comes first). — Cost if wrong: the labels come back.
4. **Ruling: the three list cards and the record pages' cards are the report card (X20, `Section framed`): head inside the frame, `text-base` title, actions, one help button last. `RcaCard`'s ⓘ goes; its sentence opens the card's help word for word (C-4).** — D10, X20. — Cost if wrong: none.
5. **Ruling: the card titles stay "Templates", "Causes", "Checklists".** — They tell what the rows are and name each help button ("About this card: Templates"); page 33 kept a list card title under its page title. — Cost if wrong: one word each.
6. **Ruling: Export, Import, "Retire selected (n)" and the primary "Add template" / "Add cause" / "Add checklist" sit in the list card's head, in that order, before the help button; writers only, except Export (every reader). They do not go to the band, because Export and Import ignore the band's filters (every record, active and retired); the help says so.** — Owner header rule; page 27 / 33 put "New task" / "New plan" in the list card. — Cost if wrong: the buttons move to the band's end.
7. **Ruling: the Status column shows only when the band reads "Active and retired" (constant-column rule, `sharedValueOf`); the cause tree keeps its "Retired" badge on retired rows; the record pages keep the badge in the Details head.** — Owner text rule: drop columns constant across rows. — Cost if wrong: one column.
8. **Ruling: absence reads in words: Category "Not set", Description "Not stated", Verification checklists "None", Items "No items", Badge colour "Not set"; counts stay numbers (0 checklists is a count).** — Shared absence words. — Cost if wrong: none.
9. **Ruling: codes (cause, node, checklist) are monospace identifiers; a node's or cause's category is the one neutral classification badge (R-1); a template's category stays plain text.** — Design system §8 and §13 rule 6. — Cost if wrong: none.
10. **Ruling: below 640 px the template and checklist tables stack (`StackedCell`, every fact kept: name and status, category, "12 nodes · 1 checklist"; code, name, "2 items"); the cause and logic-tree rows wrap: the name on line 1 without truncation, the code, category and Retired badge on line 2, the row's actions at its end; each level indents 12 px (20 px from 640 px). No sideways scroll at 390.** — X16; defects 4, 5. — Cost if wrong: none.
11. **Ruling: empty texts follow the band: "No active template yet." / "No retired template." / "No template in this plant yet." (Active and retired) / "No template matches the search."; the same for causes and checklists ("No cause matches the search." once). Readers see "No nodes in this template." instead of "The tree is empty. Add a top-level node to start." (writers keep it). A failed request shows the error and Retry, never the empty text; a failed sub-cause load keeps its line and gets Retry.** — Design system §9, §13 rule 12; defect 13. — Cost if wrong: wording.
12. **Ruling: a row opens its record with the list's address in `?back=` (the units and assets pattern, `useRecordBack`), so Cancel and the result dialog's "Back to list" return to the list as it was left.** — Shared rule: Cancel keeps the navigation context; defect 14. — Cost if wrong: none.
13. **Ruling: the template and checklist pages get a band (`PageBand`, label "Template" / "Checklist"): the record selector first (`ObjectSearchSelect` single, every record of the list, active and retired, named by the record's name, accessible name "Template" / "Checklist", `w-80`), nothing else; choosing one opens it (the unsaved-changes guard asks first). The header's Back link goes: the tab row's list tab and Cancel cover it. "New" pages have no band.** — Owner object-page rule (selector first, no registry list beside it). — Cost if wrong: the band holds only the name; the Back link returns.
14. **Ruling: the Active / Retired badge and "Retire template" / "Restore template" (and the checklist's) move from the header into the Details card's head; the confirmation words stay. A retired record's Details card says once: "Retired templates cannot be changed; restore it to change it." (checklists alike).** — X20 (the status badge beside the card title); rca-sme invariant 14 (locks say why). — Cost if wrong: the badge returns to the title line.
15. **Ruling: the read-only facts leave out "Name" (the h1 is the name) and keep the other facts in today's order.** — Each fact once. — Cost if wrong: one row.
16. **Ruling: the template page is one form with two framed cards, "Details" and "Logic tree", and one foot with the primary "Save changes" / "Create" and "Cancel"; "Add top-level node" moves into the Logic tree card's head (outline); its ⓘ moves into the card's help.** — X20; one primary per form. — Cost if wrong: the button returns under the tree.
17. **Ruling: the checklist page has two framed cards, "Details" (Name, Code, Description, Badge colour) and "Items" (the ordered list), and one foot; the Items card's title replaces the editor's legend "Items" (the legend stays for screen readers only).** — Page 35 review 35.3 (a part title and a label repeating each other); each fact once. — Cost if wrong: one heading.
18. **Ruling: a retired checklist still named by a template shows in the picker ticked, with the neutral "Retired" badge and the line "Retired checklists cannot stay on a template: untick it to save." under it; facts name it with "(retired)".** — The server already refuses such a save (active checklists only); this states the rule in words instead of a bare refusal (rca-sme invariant 10, gates come from the server). Retirement itself does not change. — Cost if wrong: one line.
19. **Ruling: every form and dialog control on these pages is 40 px (the node, cause and move dialogs drop `COMPACT_FIELDS`; the move select and dialog buttons lose `h-9`; the checklist colour field matches); dialog buttons stay Cancel then the one primary (Apply, Create / Save changes, Move).** — Shared form rule (40 px, no compact). — Cost if wrong: none.
20. **Ruling: the dialogs' ⓘ become field hints: Code "Unique in the cause library." (cause), Code "Unique in this template." (node), the move select "Its sub-causes move with it." / "Its sub-nodes move with it."; "Move" disabled says "Choose another place first." beside it.** — D10 (no ⓘ inside a block that has help); owner rule: disabled buttons say why. — Cost if wrong: wording.
21. **Ruling: "Add item" disabled says "Type the item first."; an item's ↑ / ↓ at the ends say "Already the first item" / "Already the last item" (tooltip and `aria-describedby`); "No changes to save." stays.** — Owner rule: disabled buttons say why. — Cost if wrong: wording.
22. **Ruling: words. "RCAs that named it keep it; it can no longer be picked." → "Investigations that named it keep it; it can no longer be picked."; template import "(invalid or already used code)" → "(invalid or already used name)" (causes keep "code"); "Badge colour" → "Badge color" (US spelling); "Create RCA template" → "New RCA template"; "Sub-items" → "sub-nodes" / "sub-causes".** — Glossary (investigation), US spelling; defects 9, 10. — Cost if wrong: wording.
23. **Ruling: one help per card, with these parts (no "server", no code words, no "RCA" for the record):**
    - **Templates** ("About RCA templates", eyebrow "Configuration"): What it shows (today's sentence, then "active templates by default, 20 per page"); Columns (Name, Category, Logic tree nodes "every node at any level", Checklists, Status); In an investigation (New investigation lists the active templates by name and node count; the new investigation receives a copy of the tree, each node an open, unverified candidate the team verifies or rules out; "Reset to template" replaces its nodes with the template as it is now, retired or not; changing a template never changes an investigation until someone resets it); Retiring (new investigations can no longer start from it; investigations keep their tree; restore any time); Export and import (every template, active and retired; checklists are not in the file; entries without a name, or with a name already used, are skipped and counted); Who changes templates.
    - **Causes** ("About the cause library"): What it shows (today's sentence; top-level causes 20 per page, sub-causes by code under their parent; a search lists matches at any level); Fields (Code unique, Name, Category: Equipment, Process, Material, Personnel, Environment, Method); In an investigation (a typed cause takes an active code; a code is never a verified cause: the investigation verifies; Recurring causes and Cause portfolio rank investigations by code); Naming (name the condition, not a person: "operator error" is not a root cause, human error is a symptom; the investigation policy refuses such root causes); Retiring and moving (a retired code stays on its investigations with "Retired", still counts, can no longer be assigned; a cause with active sub-causes cannot be retired; restore needs an active parent; a cause moves with its sub-causes, never under one of them); Export and import (parents first; an unknown category becomes Equipment; an entry without code or name, with a code in use, or whose parent cannot be found is skipped).
    - **Checklists** ("About verification checklists"): What it shows; Columns; How they are used today (a template names them; no investigation reads them yet; an action's effectiveness is the verdict Effective / Not effective / Not enough evidence yet, and its completion evidence is checked by its verifier) (Ask 54.2); Retiring (templates keep naming it; it cannot be added to a template, and a template that names it cannot be saved until it is removed).
    - **Template page** (eyebrow "RCA template"): "About the template's details" (each field; the checklist rule); "About the logic tree" (node fields; code unique in the template; limits 500 nodes, 12 levels, 100 under one parent; Apply keeps the change in the form, "Save changes" stores the template; delete removes the sub-nodes on save; the copy into investigations as unverified candidates; description and note, Ask 54.4).
    - **Checklist page** (eyebrow "Verification checklist"): "About the checklist's details" (fields, the color rule of Ask 54.3); "About the items" (order kept, at most 100 items of 500 characters, an edit is kept when you leave the field).
    — D10; shared word rule; rca-sme invariants 1, 2, 12. — Cost if wrong: long dialogs; nothing else moves.
24. **Ruling: `RecordStatusBadge` reads Active as **info** (with its glyph) and Retired as neutral.** — Design system §13 rule 5 ("Active … = info"; success is for Completed, Passed, Accepted). Shared: every master-data list and record page that shows the badge changes with it; said once here and in `build-tasks.md`. — Cost if wrong: one tone.
25. **Ruling: the cause tree keeps its lazy loading, its pager of top-level causes, the chevron rule and the flat search table; the sort applies to the top-level causes, and the help says sub-causes run by code.** — Move and regroup only. — Cost if wrong: none.
26. **Ruling: the refusal page shows the eyebrow "Configuration" and the title, no breadcrumb, with today's words ("Your roles in this plant do not include RCA templates.").** — C-1; page 26 ruling 20 pattern. — Cost if wrong: none.
27. **Ruling: no link is added to New investigation, Recurring causes, Cause portfolio or an investigation; the helps name where each entry is used.** — Nothing added (page 26 ruling 22). — Cost if wrong: a reader goes by the sidebar.
28. **Ruling: the master-data page width stays (C-3); the 390 header gains no item, so the shell's plant-name truncation (page 33 review 33.5) is not made worse.** — C-3. — Cost if wrong: none.
