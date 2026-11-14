# Page 47 — Assets and standby equipment: what goes, what stays

Routes: `/master-data/assets`, `/master-data/assets/:assetId`, `/master-data/assets/new`, `/master-data/standby-equipment`, `/master-data/standby-equipment/import`.

Proposal, 14 Nov 2026. **Propose and STOP** (plan.md D23): every owner-level choice is an **Ask** with a Recommended answer (list at the end); my own layout and wording calls are **Rulings**. Nothing is built.

- Sample: `sample.html`, with:
  - `?view=list | asset | new | standby | measures | import` (default `list`);
  - `&w=390` (phone frame), `&theme=night`;
  - `&role=reza | farid | omid | sara` (admin by default);
  - `&state=empty | error`, `&dialog=register | retire`, `&help=list | details | registrations | measures | log`, `&drill=1` (Measures view, one asset's log).
- SME & functional check: `sme-check.md`. Build list: `build-tasks.md`.

Figures:
- **Assets:** HDPE-TRAIN's two assets as the before captures show them (`evidence/pages/47-assets-standby/before/1440-day.png`, `asset/before/1440-day.png`): "EXT1-Main · Main drive and gearbox · HDPE Extruder 1 · Equipment · High" with "Main drive and gearbox of HDPE Extruder 1" and location "Polymer / Line 1", and "EXT2 · Extruder2 · EXT-Line2 · Equipment · High".
- **Standby:** HDPE-TRAIN has no registration, measure or log entry (`standby/before/1440-day.png`). The standby rows in the sample are illustrative: "P-101B" comes from the import's own sample line, and the figures follow the measure rules in `standby-metrics-model.ts`.
- **Demo plant:** captured as its manager approver, who is refused (`evidence/pages-demo/47-assets-standby/before-demo/`). Nothing on these pages depends on the accounting mode, so the demo plant reads like HDPE-TRAIN.

No figure was read from the app or the API for this proposal.

## What is there today (code)

Code:
- assets: `src/features/master-data/assets/assets-page.tsx`, `asset-detail-page.tsx`, `asset-form.tsx`, `asset-form-model.ts`;
- standby: `src/features/master-data/reliability/standby/standby-page.tsx`, `standby-registrations-table.tsx`, `standby-register-form.tsx`, `standby-metrics-section.tsx`, `standby-metrics-model.ts`, `standby-empty-text.ts`, `standby-import-page.tsx`, `standby-import-model.ts`, `use-standby-importer.ts`;
- shared master data: `components/master-data-layout.tsx` (header, `ReadOnlyHint`, `MasterDataNav`), `master-data-gate.tsx`, `master-data-sections.ts`, `master-data-nav.tsx` → `ux-kit/page-layout/area-tabs.tsx`, `list-toolbar.tsx`, `record-list-card.tsx`, `record-status-badge.tsx`, `lifecycle-actions.tsx`, `custom-attributes-section.tsx`, `source-mappings-section.tsx`, `acting-plant-field.tsx`, `unit-select.tsx`, `text-field.tsx`, `choice-field.tsx`, `read-only-field.tsx`, `form-actions.tsx`; hooks `use-record-editor.ts`, `use-record-back.ts`, `use-list-filters.ts`, `use-master-data-writer.ts` (`canWriteCodes`);
- shared reliability: `reliability/shared/use-asset-lookup.ts`, `asset-select.tsx`, `use-plant-window.ts`, `use-reliability-format.ts`; `rca/components/rca-card.tsx` (the standby cards); `ux-kit/csv-import/csv-import-form.tsx` (also page 50's failure dictionary import);
- routes: `src/app/routes/administration.tsx`, where every `/master-data/*` route takes `canReachMasterData`;
- sidebar: `features/auth/navigation-items.ts`:
  - Configuration › Plant & equipment, `canReachPlantEquipment`, href `/master-data/units`;
  - Configuration › Production rules, `canReachProductionRules`, href `/master-data/stop-policy`.

Server:
- **Assets:** `v2/assets/assets-v2.controller.ts`. Writes are `MASTER_DATA_WRITERS` (`master_data_admin`, `manager_approver`). The list is keyset, 20 per page, with `unitIds`, `q`, `status` and `sort`.
- **Standby:** `v2/reliability/standby-v2.controller.ts`.
  - Writes are `STANDBY_WRITERS` (`operator`, `reliability_engineer`, `integration_admin`, `manager_approver`).
  - The registration list is keyset, 20 per page. The log is keyset on `startedAt`, overlapping `from` / `to`, and also accepts `assetIds` (not used by the page).
  - The metrics answer one row per standby asset for a window.
  - The import stores all rows or none (422 `STANDBY_IMPORT_INVALID`).
- **Asset fields used by calculations:**
  - the asset type is the asset class of the micro-stop thresholds (`domain/accounting/micro-stop-threshold.ts`, through `loss-event-rows.ts`) and of the failure dictionary;
  - the criticality is matched against the RCA trigger policy's critical values (`domain/rca/rca-policy.ts`, `isCriticalAsset`; default `['critical']`, HDPE-TRAIN's version 2 also `['critical']`).

### Assets list (`/master-data/assets`)

| Region | Controls and content |
|---|---|
| Header | Breadcrumb "Plant & equipment › Assets", h1 "Assets", "Add asset" (primary, master-data writers; carries `?unitId=` when a unit is chosen) |
| Area tab row | Production units · Assets · Products · Plant hierarchy · Plant flow (`AreaTabs`, current tab `bg-muted`; wraps to two lines at 390) |
| Card "Assets" (`RecordListCard`, h2, no help) | One filter row, labels stacked above 36 px controls: "Unit" (select "All units", then the active units "Extruder1 — HDPE Extruder 1"; `?unitId=`), "Search" ("Search assets…", `?q=`), "Status" (Active · Retired · Active and retired, `?status=`), "Sort" (Code (A–Z) · Name (A–Z) · Newest first, `?sort=`) |
| Table "Assets" | Code · Name (link, prefetch on hover) · Unit (only across units) · Type · Criticality · Status (only with "Active and retired"). Missing type or criticality reads "—". 20 per keyset page with the pager; a row opens the asset. Empty: "No assets" with "No asset matches the filters." or "This plant has no assets with this status yet."; loading; error with Retry |

### Asset page (`/master-data/assets/:assetId`)

| Region | Controls and content |
|---|---|
| Header | "Back to Assets", or "Back to Production unit" / "Back to Plant hierarchy" through `?back=`. Breadcrumb "Plant & equipment › Assets › Main drive and gearbox". h1 the asset's name with the Active / Retired badge (success / neutral, no glyph). "Retire asset" (outline, writers; confirm "Retire Main drive and gearbox?", "Events and investigations keep this asset; it can no longer be chosen for new records.") or "Restore asset" |
| Area tab row | As on the list, Assets highlighted |
| Section "Details" (unframed h2) | "Plant: Marun › HDPE plant" (text). Name* · Code* ("Unique in this plant."). Production unit* (select "Extruder1 — HDPE Extruder 1"). Description (three rows). Asset type (Equipment · Instrument · Tool · Vehicle · Building · Other) · Criticality (High · Medium · Low) · Operating status (Active · Inactive · Maintenance · Offline). Manufacturer · Model · Serial number · Location. "Save changes" (disabled with "No changes to save.") · "Cancel" (the back target). A retired asset shows its values as text |
| Section "Custom attributes" (collapsible, closed) | Attribute · Value ("—", "Yes" / "No", dates in the plant form) · pencil (writers) → the value dialog. Empty "No custom attributes" / "No custom attribute is defined for assets." |
| Section "Data source mappings" (collapsible, closed, ⓘ) | ⓘ "Source ids and PI elements that resolve to this record. A SuperAdmin edits the rules in the integration console." "Open integration console" (outline, SuperAdmin). Source system · Matched by · Source value (mono) · State (badge "Active" / "Inactive", not the shared tone map). Pager. Empty "No mappings" / "No data source rule points at this record." |
| Loading, error | h1 "Asset"; skeleton; the friendly error with Retry |
| Saving | An edit ends in the toast "Asset updated successfully". A refusal is one red alert above the form, with the fields marked and the input kept. The unsaved-changes guard is on |

### New asset (`/master-data/assets/new`, optional `?unitId=`)

| Region | Controls and content |
|---|---|
| Header | Back button and breadcrumb as above, h1 "Create asset" |
| Form | "Plant" select grouped by organization, with ⓘ "The record is created in this plant, the one selected in the header.". Switching asks "Switch the selected plant to …?" and clears the unit. Then the same fields. A new asset starts as type "Equipment", criticality "Medium" and operating status "Active". "Create" · "Cancel" |
| After Create | Result dialog: "Asset created", "Main drive and gearbox (EXT1-Main)", "It is saved and can be chosen in other records now.", then View asset · Add another · Back to Assets · Next: Products |

### Standby equipment (`/master-data/standby-equipment`)

| Region | Controls and content |
|---|---|
| Header | Breadcrumb "Production rules › Standby equipment", h1. For standby writers: "Import log CSV" (outline link to the import page) and "Register standby" (primary, opens the dialog) |
| Area tab row | The Production rules pages the reader may open: Stop and plan policy · Standby equipment · Unit impact rules · Unit state |
| Card "Registrations" (`RcaCard`, ⓘ "Equipment that waits on standby is judged on failed starts per demand, not on calendar time.") | Asset ("CODE — Name", or "Asset not in the active list") · Evaluated (On demand (failed starts per demand) · On running (operating MTBF) · On demand and on running) · Standby from ("2026-10-12 06:30") · Until (a date, or "In duty"). Writers also get "Retire" (ghost) on registrations in duty. Retire confirms with "Retire standby duty of …?" / "The duty ends now. Its demands and failures stay in the log and in the standby metrics." / "Retire standby". A refusal stays inside the dialog; success is the toast "…: standby duty ended". Empty: writers "Register spare pumps or standby compressors to measure failures on demand."; others "No spare pumps or standby compressors are registered yet. Reliability engineers register them to measure failures on demand." |
| Window row (between cards) | "From" / "To (inclusive)" typed dates with calendar buttons (`DateRangeInput`). Default: the last 30 plant days. Not in the URL |
| Card "Measures" (ⓘ) | ⓘ "Failed starts per start demand and test failures are counted separately; the operating MTBF uses the asset's own running time. With no failure the exposure is shown, never infinity." Columns: Asset · Evaluated · Failure on demand ("5.0 % (1 of 20)", "No start demands") · Test failures ("No tests") · Operating MTBF (a long duration, "No failures — exposure 50 hours", "No running time") · Time on standby (long duration). No pager. Empty "No standby equipment in this window." |
| Card "Log entries" (no help) | Asset · Entry (Start demand · Proof test · Running period) · Start · End · Outcome (Success · Failed to start · Failed while running) · Log reference ("—"). 20 per keyset page. Empty "No log entries in this window." |
| Dialog "Register standby equipment" | Asset (native select "Choose an asset"), Evaluated (native select, default On demand), "Standby from (empty = now)" (36 px date and time). "Cancel" · "Register", disabled without an asset and with no reason given. Result dialog: "Standby equipment registered", the asset, "On demand (failed starts per demand), on standby from 2026-11-14 10:20.", then Add another · Back to Standby equipment · Next |

### Import standby log (`/master-data/standby-equipment/import`)

| Region | Controls and content |
|---|---|
| Header | "Back to Standby equipment", breadcrumb, h1 "Import standby log" |
| Section "Expected columns" (unframed) | Description "The first line of the file names the columns exactly as below; their order does not matter."<br>The header line `assetCode,kind,startedAt,endedAt,outcome,externalRef,notes`.<br>The columns in words: "Columns: asset code, kind (demand, test or run), start and end time (ISO 8601 with offset), outcome (success, failed to start or failed while running), external reference and notes. The asset may be named by assetId instead of assetCode. An entry whose external reference is already stored is replaced. A JSON list of rows with the same names also works in the paste box."<br>"Download template" |
| Section "Rows to import" | The refusal alert "The rows were refused; nothing was stored"; the status line after Check; "Row n: …".<br>"CSV file" (file input). "Or paste the rows" (eight-row mono box, hint "CSV with the header line first.", placeholder the header and the sample line).<br>"Check" (outline; disabled with no reason while empty) · "Import" (primary; its blocked reason shown) · "Cancel" (ghost, back to the list).<br>Result dialog "Standby log imported", "Imported 3 entries: 2 new, 1 replaced (same externalRef).", then Back to Standby equipment · Next |
| Non-writers | "Your role does not record the standby log." |

### By role (code read; the before captures confirm the six personas on the asset list)

- **admin (SuperAdmin):** everything on the five routes.
- **reza (manager_approver):** Assets, the asset page and the new-asset page refuse him: "No access · Your roles in this plant do not include Assets." (`role-reza.png`). The server lets him write assets (`MASTER_DATA_WRITERS`), and the form's own writer check (`canWriteCodes`) would let him edit (Ask 47.2). Standby: registers, retires, imports.
- **farid (reliability_engineer):** refused on Assets (`role-farid.png`). Standby: registers, retires, imports.
  - Problem: his sidebar's Production rules opens Stop and plan policy, which refuses him. The refusal shows no link row (`MasterDataGate` renders no `MasterDataNav`), so Standby equipment cannot be reached from the menu (Ask 47.4).
- **omid (operator):** refused on Assets (`role-omid.png`). The route gate lets him through because operators write the standby log. Standby: registers, retires, imports.
  - Same problem: Production rules opens a refusal and no tab row (Ask 47.4).
  - No money on these pages.
- **sara (production_accountant), leila (production_engineer), neda (quality_approver):** refused on all five routes ("Your roles in this plant do not include Standby equipment."). Neither entry is in their sidebar.
- **mina (integration_admin):** standby writer (not captured).
- **bahram (master_data_admin), TenantAdmin:**
  - Assets in full;
  - Standby: reading only. The registrations' empty text tells them that reliability engineers register.
  - Import: refused.
- **Demo plant:** its manager approver is refused on Assets, like reza (`before-demo/1440-day.png`).

### Items hidden today

- A registration's notes and a log entry's notes (sent, never shown). The registration form has no notes field, although the API takes one.
- A log entry's linked stop (`eventId`, sent, never shown).
- The asset filter of the log (`assetIds`, accepted, never offered). No measure opens the entries behind it.
- The running time behind the operating MTBF (shown only inside the MTBF cell when there is no failure).
- What the asset type and the criticality are used for: micro-stop thresholds and the failure dictionary; the RCA trigger policy's critical assets. Said nowhere.
- The criticality the RCA policy treats as critical ("critical") cannot be chosen: the form offers High · Medium · Low (Ask 47.1).
- The asset's unit as a link (the field shows "code — name" only).
- Why "Register" and "Check" are disabled.

### Repetitive text

- "Assets" three times on the list: breadcrumb, h1 and card title. The same for the asset name on the record page: breadcrumb, h1 and the back button's target.
- The labels "Unit", "Search", "Status", "Sort" above controls whose values already name them ("All units", "Search assets…").
- "Active" means two things on the asset page: the record badge (not retired) and the operating status choice "Active".
- "Standby" in the title, the card "Registrations" help, "Register standby", "Retire standby" and every Evaluated value.

### Defects found while reading

1. **An edit writes defaults nobody chose.** An existing asset with no stored type, criticality or operating status opens showing "Equipment", "Medium" and "Active". The first save of any other field writes them (`assetDraftOf` puts in defaults; `changedFields` sends them). The asset type sets the micro-stop thresholds and the criticality the RCA triggers, so a change of Location can reclassify stops.
2. Dates read in the entry form: "2026-10-12 06:30" in standby registrations and the log, and in the register result.
3. Durations use the long text without the exact-seconds tooltip (`format.duration`, not `DurationText`).
4. The MTBF without failures reads "No failures — exposure 50 hours" in one cell. Invariant 7 asks for "No failures in the window" with the exposure in its own column.
5. The phone view: the asset table scrolls sideways (`before/390-day.png`), and so do the standby tables at 390 once they hold rows. The tab row wraps to two lines.
6. Four ⓘ toggletips: Measures, Registrations, mappings, plant. D10 asks for one help button per card. Log entries has none.
7. The window sits between cards and is lost on reload (not in the URL).
8. "Register" and "Check" are disabled with no reason.
9. The mappings' State badge and the record badge are not tone, glyph and word from the shared map.
10. The asset page's sections are unframed h2s, against X20.
11. The refusal pages carry a breadcrumb and no eyebrow.
12. A running log entry with no end reads "—" (from `dateTime(null)`).
13. Outcome words "Failed to start" and "Failed while running" are plain text, though a failed start is the measure's own subject.

## What goes

| # | Thing | Where its content goes |
|---|---|---|
| 1 | Breadcrumbs, back buttons ("Back to Assets", "Back to Standby equipment") | The band's far end on the asset page ("Assets ↗" / "Production unit ↗" / "Plant hierarchy ↗"); the area tab row and Cancel on the forms (rulings 1, 10, 18, 25) |
| 2 | The labels "Unit", "Search", "Status", "Sort" above the list controls | The controls are named by their options and their accessible names (ruling 4) |
| 3 | The h1 holding the asset's name | The band's asset field names the asset; h1 "Asset"; browser tab "EXT1-Main — Main drive and gearbox · Asset" (rulings 1, 10) |
| 4 | Four ⓘ | One help button per card, every sentence in it (rulings 9, 11, 15, 26) |
| 5 | Header actions ("Add asset", "Retire asset", "Import log CSV", "Register standby") | The head of the card they act on (rulings 5, 11, 20, 23) |

## What moves or changes look

| # | Thing | From → to |
|---|---|---|
| 6 | Header | Breadcrumb + title → eyebrow "Configuration" + title (ruling 1) |
| 7 | Area tab row | `bg-muted` links wrapping at 390 → the shared tab look, one row (ruling 2) |
| 8 | List filters | Labelled row inside the card → the band (ruling 4) |
| 9 | Cards | `RecordListCard`, `RcaCard` and unframed sections → framed report cards, one help each (rulings 5, 11, 14, 15, 20, 22, 23) |
| 10 | Criticality, source system | Plain text → one neutral badge (rulings 6, 15) |
| 11 | Record badge, mapping state, log outcome | Badges without the shared glyph → `StatusBadge` tone + glyph + word (rulings 6, 15, 23) |
| 12 | Asset page | h1 name + header buttons → object band (asset field, badge, way back) (ruling 10) |
| 13 | Asset form | Loose grid → titled parts, 40 px controls (ruling 11) |
| 14 | Standby | Three cards and a window row → two views, Registrations and Measures; the window in the Measures band (rulings 19, 21) |
| 15 | MTBF without failures | "No failures — exposure 50 hours" → "No failures in the window", the running time in its own column (ruling 22) |
| 16 | Dates and durations | "2026-10-12 06:30", long text → "12 Oct 06:30", `DurationText` (rulings 20, 22, 23) |
| 17 | Phones | Sideways tables → stacked rows (rulings 7, 20, 22, 23) |
| 18 | Register dialog | 36 px fields, silent disabled button → 40 px, "Choose an asset first." (ruling 24) |
| 19 | Import page | Two unframed sections → two framed cards; Check says why (ruling 25) |

## What stays

- The five routes and their gates. Every route keeps `canReachMasterData`. The asset pages keep `canManageMasterData`, plus Ask 47.2. Standby keeps `canManageMasterData || canWriteStandby`, and its import `canWriteStandby`.
- The sidebar entries and the area tab rows: labels, order, highlighting on record pages, hidden with one page.
- Every URL key: `unitId`, `q`, `status`, `sort` and `back`. Standby gains `view`, plus `from` / `to` and, with Ask 47.3, `assetId`.
- The requests, query keys, keyset pages of 20, the pager, and the order the server gives.
- Every column and value of every table, with their absence words ("Asset not in the active list", "In duty", "No start demands", "No tests", "No running time"). Only "—" becomes "Not set" (ruling 6).
- Every form field, id, required marker, validation, payload and default for new records (except the criticality, Ask 47.1). Also kept: the If-Match and idempotency keys, the result dialogs and their links, the toasts, the red refusal alert, and the unsaved-changes guard.
- Retire / Restore with their confirmations and words; the standby retire confirmation; the register result dialog.
- The custom attribute dialog; the mappings table (read-only); "Open integration console" for SuperAdmin only (as "Integration console ↗").
- The import: the header line, the columns in words, "Download template", the file input and the paste box. Check reads the rows here and sends nothing. Import stores all or none. Also kept: the row problems, the refused rows kept, the result dialog and "Cancel".
- Sizes and density (D2-2): compact table rows, 36 px band controls, 40 px form controls and buttons.
- Test ids read by tests: `assets-card`, `standby-registrations`, `standby-measures`, `standby-log`, `standby-window`, `standby-register-new`, `standby-import-open`, `standby-register-dialog`, `standby-log-import`, `standby-log-check`, `standby-log-submit`, `standby-log-template`, `record-list-count` (where used).

## Asks for the owner (Recommended answers marked)

1. **Ask 47.1 (owner): An asset's criticality can be High, Medium or Low, and a new asset starts at "Medium". The RCA trigger policy halves its production thresholds only for the criticalities it names. Its default and HDPE-TRAIN's version 2 name "critical", a value the form cannot store. So no asset made in the app is ever critical for the triggers. What should the form offer?**
   - Options:
     - (a) add "Critical" above High, and start a new asset at "Not set" instead of "Medium";
     - (b) add "Critical" and keep "Medium" as the new-asset default;
     - (c) keep the three choices and the default; the policy owner lists "high" on page 32 if wanted.
   - **Recommended: (a).**
   - Why:
     - The policy in force names "critical". With the form as it is, the D17 critical-asset rule cannot apply to any asset made here (HDPE-TRAIN's EXT1-Main and EXT2 are "High").
     - A rating nobody made should not read as "Medium". CLAUDE.md: no fabricated defaults in product code. downtime-sme invariant 13 / design system §13.2: absence is not a value.
     - The stored text stays free; existing values are kept, and legacy ones stay selectable (`ChoiceField`).
   - Cost if wrong: one more option. New assets show "Not set" until someone rates them, and the RCA triggers treat them as not critical, as they do today for every asset.
2. **Ask 47.2 (owner): The server lets manager approvers create and change assets and products (`MASTER_DATA_WRITERS`), and the asset and product forms already check that write right. Yet the pages refuse every role but administrators and master-data administrators, so reza meets "No access". Who opens Assets, Products and Plant hierarchy?**
   - Options:
     - (a) as today: administrators and master-data administrators only;
     - (b) add the server's master-data writers (manager approvers), who read and edit as the server allows;
     - (c) (b), plus a read-only view for every analysis role (production engineers, accountants, reliability and quality).
   - **Recommended: (b).**
   - Why:
     - pla-sme invariant 19 (actions follow the server's role sets); today the UI and the server disagree.
     - Reza's sidebar already lists "Plant & equipment" (through `canWriteProfiles`), and it opens a refusal.
     - (c) widens reading to new roles, a separate access choice not needed to fix the mismatch.
   - Cost if wrong: manager approvers see and edit three more pages. Their changes are already allowed and audited by the server. The answer covers pages 47, 48 (hierarchy) and 49.
   - **Overlap with page 45:** Ask 45.2 (c) asks the same for Production units, and page 45 recommends leaving units' access as it is. The two Asks should reach the owner together. One answer for all four Plant & equipment pages would read more consistently; if units stay closed to manager approvers, their sidebar entry opens Assets (Ask 47.4).
3. **Ask 47.3 (owner): The standby measures open nothing. "Failure on demand 5.0 % (1 of 20)" cannot be checked against its 20 demands, and each log entry's linked stop is sent but never shown. Add the drills?**
   - Options:
     - (a) both: each Measures row gets "Log ↓", which filters the Log entries card to that asset (`?assetId=`, the log's existing `assetIds` filter); the log gets a Stop column ("Open ↗" to the stop, or "Not linked");
     - (b) only the Measures → log drill;
     - (c) neither.
   - **Recommended: (a).**
   - Why:
     - Owner rule: every KPI drills to its rows. downtime-sme invariant 16 and D1.
     - A failed start that led to a stop is exactly what a reliability engineer checks: standby takeover decides the stop's impact (DECISIONS 2026-10-15).
     - The API already filters and sends both; no backend change.
   - Cost if wrong: one URL key and one column, removed as easily.
4. **Ask 47.4 (owner): A sidebar entry opens one fixed page. Production rules opens Stop and plan policy, which refuses farid and omid; Plant & equipment opens Production units, which refuses reza. The refusal shows no link row, so farid and omid cannot reach Standby equipment from the menu, and reza cannot reach Plant flow. What should an entry open?**
   - Options:
     - (a) the first page of the entry the reader may open (farid and omid → Standby equipment; reza → Assets with Ask 47.2 (b), else Plant flow);
     - (b) keep the fixed page, and show the entry's link row on the refusal page;
     - (c) as today.
   - **Recommended: (a).**
   - Why:
     - One click to a page the reader can use, with no dead end.
     - The capabilities that list the entry (`canReachProductionRules`, `canReachPlantEquipment`) are exactly the ones that would choose the page (`MASTER_DATA_SECTIONS[].visible`).
     - Nothing else moves.
   - Cost if wrong: the same entry opens different pages for different roles; the help and guide say "the first page you may open". Pages 45, 48 and 51 follow the same answer.
   - **Same question as page 45's Ask 45.2 (a)** (Plant & equipment for manager approvers), extended here to Production rules (farid, omid). One answer covers both.

## Rulings

1. **Ruling: the header is the eyebrow "Configuration" and the title, with no breadcrumb, back button or description. Titles:**
   - "Assets", "Asset", "Create asset", "Standby equipment" and "Import standby log";
   - the asset page's browser tab reads "EXT1-Main — Main drive and gearbox · Asset";
   - the refusal pages carry the same eyebrow (`MasterDataLayout eyebrow`, `MasterDataGate eyebrow`, and the routes' `gateEyebrow: 'Configuration'`).

   — Owner header rule; brief (eyebrow = sidebar section); page 26 rulings 1 and 20 (the opt-ins exist). An object page names the object in its band (pages 25, 30, 34). — Cost if wrong: one word; e2e specs that wait for the asset's name as h1 change (build-tasks).
2. **Ruling: the area tab row takes the shared tab look, `tabLinkClass` and `TAB_ROW_CLASSES`: the selected surface with primary text, one row that scrolls sideways on a phone.**
   - Labels, order, the highlighted list on record pages and "no row with one page" stay.
   - `AreaTabs` is shared by every Setup area; pages 43–55 get it, whichever builds first.

   — Brief (route tabs use `tabLinkClass`); design system §13 rule 7; defect 5. — Cost if wrong: one class back.
3. **Ruling: no foot strip on these Setup lists and record pages. The owner's 2026-10-22 decision keeps "Next" in the save result dialog and the tab row. The standby views are the one exception (ruling 19).** — DECISIONS 2026-10-22 "Next links appear only in that result dialog and through the area tab bar". — Cost if wrong: a strip added later.
4. **Ruling: the asset list gets a band (`PageBand label="Assets scope"`) with four controls in today's order, no labels above, and nothing at the far end.**
   - The controls:
     - the unit field: `ObjectSearchSelect` single, "All units", then the active units "Extruder1 — HDPE Extruder 1"; `widthClass` `w-64`; accessible name "Unit"; `?unitId=`;
     - the search: "Search assets", `w-72`;
     - Status: select, `w-48`, accessible name "Status", options unchanged;
     - Sort: select, `w-40`, accessible name "Sort".
   - Below 640 px the band is one summary button, "All units · Active · Code (A–Z)" (plus the search words when set).
   - `ListToolbar` gets an opt-in band layout, so Production units (45) and Products (49) take the same band.

   — Owner band rule (selector first, named by options, a search field with a dropdown for an object list); X2. — Cost if wrong: labels back above the controls.
5. **Ruling: the list is one framed report card, titleless on screen ("Assets" for screen readers), because the h1 already says it. Its head holds "Add asset" (primary, writers, still carrying `?unitId=`) and the help button.** — X20 (a card the page already names may go titleless; page 35 `titleHidden`); one primary per panel; page 27 ruling ("New task" in its card's head). — Cost if wrong: one heading back.
6. **Ruling: the columns keep their order and headings, with these looks:**
   - Code in the identifier (monospace) style;
   - Name stays the row's link;
   - Unit only across units, as today;
   - Type as text;
   - Criticality as one neutral badge (R-1, classification);
   - Status only with "Active and retired", as the shared record badge with its glyph (`RecordStatusBadge` gains `toneIcon`: shared, every master-data list and record page);
   - a missing type or criticality reads "Not set".

   — Design system §8 (identifiers), §13 rules 5–6; brief absence words. "Active" keeps the app's success tone (records, codes and users all use it). — Cost if wrong: badge looks only.
7. **Ruling: below 640 px each asset is one stacked row (`StackedCell`):**
   - line 1 "EXT1-Main — Main drive and gearbox", strong, the row's link;
   - line 2 "HDPE Extruder 1 · Equipment", muted; the unit only across units, the type left out when not set;
   - line 3 the criticality badge, and the status badge with "Active and retired".

   No sideways scroll at 390. — X16; defect 5. — Cost if wrong: none.
8. **Ruling: the list's empty texts stay ("No asset matches the filters." / "This plant has no assets with this status yet."). A failed request shows the error and Retry, never the empty text.** — §13 rule 12. — Cost if wrong: none.
9. **Ruling: the list's help "About the asset list" (dialog eyebrow "Assets") holds:**
   - What it shows: the plant's assets, active ones by default, 20 per page in the chosen order;
   - Columns:
     - Type is the asset's class: the stop policy's micro-stop thresholds per asset class and the failure dictionary's classes use it;
     - Criticality: the RCA trigger policy treats the values it names as critical and halves their production limits;
     - Status: active or retired;
   - Filters;
   - Who may change assets: master-data administrators, and manager approvers with Ask 47.2.

   — D10; hidden item; downtime-sme M1. — Cost if wrong: a longer dialog.
10. **Ruling: the asset page gets an object band (`PageBand label="Asset"`):**
    - the asset field first: `ObjectSearchSelect` single over the plant's active assets, reading "EXT1-Main — Main drive and gearbox"; choosing one opens its page with `?back=` kept; a retired asset's own name shows although the list does not offer it;
    - then the record badge (Active / Retired with its glyph);
    - at the far end the way back as the page was opened: "Assets ↗" (flat), or "Production unit ↗" / "Plant hierarchy ↗" (`useRecordBack`, same targets as today's Back);
    - no ‹ › steppers: a register has no newer or older;
    - below 640 px the band is one summary button, "EXT1-Main — Main drive and gearbox · Active".

    — Owner object-page rule; pages 25, 30, 34 (the band names the object). `useAssetLookup` already loads every active asset. — Cost if wrong: the name back in the h1; the field is one click away from the list anyway.
11. **Ruling: "Details" becomes a framed report card.**
    - Head: "Retire asset" (outline, writers; its confirmation unchanged) or "Restore asset", then the help button.
    - The form is in titled parts (`FormPart`), two aligned columns from 640 px, 40 px controls:
      - **Identity:** Name* · Code* ("Unique in this plant."); Production unit* · Plant (read-only "Marun › HDPE plant");
      - **Classification:** Asset type · Criticality; Operating status;
      - an untitled part holding Description alone (its label already names it: page 35, UI review 35.3);
      - **Make and location:** Manufacturer · Model; Serial number · Location.
    - At the foot: "Save changes" (the one primary, "No changes to save.") and "Cancel" (the way back as left).
    - Retire stays apart from Save, in the head.

    — X20; brief form rule (titled parts, 40 px, one primary, the destructive one apart); defect 10. — Cost if wrong: the head button moves back to the header.
12. **Ruling: an existing asset opens with exactly its stored values.**
    - An empty type, criticality or operating status shows "Not set" and stays empty on save (`assetDraftOf` reads null as "" when a record is given).
    - Only a new asset starts with type "Equipment" and status "Active" (criticality: Ask 47.1).

    — Brief: a form never turns an empty stored value into a default on save. Defect 1: the type and criticality feed micro-stop thresholds and RCA triggers. — Cost if wrong: none; a user picks the value deliberately.
13. **Ruling: a retired asset shows its values as text, and an empty one reads "Not set" instead of "—".** `ReadOnlyField` is shared: units, products and every master-data read-only field. — Brief absence words. — Cost if wrong: one word.
14. **Ruling: "Custom attributes" becomes a framed card that stays collapsible and closed as today.**
    - Head: the title with its disclosure, then the help ("About custom attributes": plant-defined extra fields; which exist is set in the Admin panel's attribute definitions; editing one value at a time).
    - An empty value reads "Not set".
    - The value dialog is unchanged.
    - The section is shared with the unit page (46).

    — X20; owner rule "keep current density"; one note instead of empty panels (both are usually empty on HDPE-TRAIN). — Cost if wrong: open by default instead.
15. **Ruling: "Data source mappings" becomes a framed collapsible card, closed.**
    - Head: "Integration console ↗" (a flat link, SuperAdmin only, was the outline "Open integration console"), then the help. The help holds the ⓘ sentence: "Source ids and PI elements that resolve to this record. An administrator edits the rules in the integration console." The mapping data come from the data engineering team's feeds; Forge only reads them.
    - Columns: Source system as one neutral badge · Matched by · Source value (monospace, breaks anywhere) · State (`StatusBadge`: "Active" success with its glyph, "Inactive" neutral).
    - The section is shared with the unit page (46).

    — X20; owner link rule (flat with ↗); §13 rule 6 (source types are classification); defect 9; project rule (MQTT feed owned by data engineering). — Cost if wrong: looks only.
16. **Ruling: while the asset loads, the band's field reads "Loading asset…" and the skeleton sits under it. A failed read shows the friendly error with Retry under the band; the h1 stays "Asset".** — §13 rule 12. — Cost if wrong: none.
17. **Ruling: saving is unchanged (a toast for an edit, the red alert with the fields marked for a refusal). Choosing another asset in the band with unsaved edits meets the shared unsaved-changes guard.** — Existing guard. — Cost if wrong: none.
18. **Ruling: the new-asset page has no band, because nothing is chosen yet.**
    - The "Details" card holds the same parts. "Plant" is the first field of Identity, as today's select; its ⓘ sentence moves into the card help. `ActingPlantField` is shared with the unit and product forms.
    - "Create" (primary) · "Cancel": back as left, the `?unitId=` preset kept.
    - The result dialog is unchanged.

    — Owner header and form rules; page 35 ruling 1 ("New plan" without band). — Cost if wrong: none.
19. **Ruling: Standby equipment shows two views in the shared `ViewRow` (`?view=`, label "Standby views"): "Registrations" (default) and "Measures".**
    - They answer two questions: which equipment is on standby duty, and how it performed on demand and running in a window.
    - Registrations ends with the foot strip "Next: Measures →".
    - The Measures view has the band with the window, then the Measures and Log entries cards.

    — Owner rule (views only for distinct questions, in work order, in the URL, with "Next"); defect 7: the window governed two cards and sat between three. — Cost if wrong: one click more to reach the measures, which shared one scroll with the register before.
20. **Ruling: "Registrations" becomes a framed card.**
    - Head: "Register standby" (primary, writers), then the help ("About standby registrations": what a registration is; how "Evaluated" decides which measure counts for the asset; retiring ends the duty now and keeps its log; who registers).
    - Columns as today:
      - Asset · Evaluated;
      - Standby from ("12 Oct 06:30");
      - Until (a date or "In duty");
      - for writers, "Retire" (ghost), named "Retire standby duty of P-101B — Standby feed pump".
    - Below 640 px each registration stacks: the asset (strong); Evaluated; "From 12 Oct 06:30 · In duty"; "Retire" on its own line.
    - The empty texts by role stay.

    — X20, X16; defect 2; short plant form with the zone named once in the shell. — Cost if wrong: none.
21. **Ruling: the Measures view's band (`PageBand label="Standby window"`) holds the window field as it is today (the shared typed dates with their calendar buttons and their labels "From" / "To (inclusive)"; default the last 30 plant days).**
    - The window goes into the URL (`from` / `to`, `usePlantWindow(…, inUrl)`).
    - Below 640 px the band is one summary button, "16 Oct – 14 Nov".

    — Owner band rule; defect 7; QA L11 (a window in the URL). A date entry keeps its label (X23); the band bottom-aligns it. — Cost if wrong: the window forgets itself on reload again.
22. **Ruling: "Measures" becomes a framed card with its help.**
    - Columns:
      - Asset · Evaluated · Failure on demand · Test failures, as today;
      - Operating MTBF: the server's MTBF through `DurationText`, or "No failures in the window", "No running time";
      - Running time: a new column with the server's `runningSeconds`, the MTBF's exposure, for every row;
      - Time on standby (`DurationText`).
    - With Ask 47.3 each row ends with "Log ↓", named "Show the log of P-101B".
    - The help ("About standby measures") holds:
      - What it shows (today's ⓘ sentence);
      - How the figures fit together: Failure on demand = failed starts ÷ start demands; Test failures = failed proof tests ÷ proof tests; Operating MTBF = running time ÷ failures while running;
      - Each column;
      - Data basis: the window's log entries, runs merged, open runs counted to now;
      - When values are missing: "No start demands", "No tests", "No running time", "No failures in the window".
    - Below 640 px each asset stacks: the asset (strong) · Evaluated; "Failure on demand 5.0 % (1 of 20)"; "Test failures …"; "MTBF 250 h · running 500 h"; "On standby 29 d 4 h"; then "Log ↓".

    — downtime-sme invariants 5 and 7 (exposure in its own column, never ∞), M3; defects 3 and 4. No figure is computed here: every value is the server's. — Cost if wrong: one column.
23. **Ruling: "Log entries" becomes a framed card.**
    - Head: "Import log CSV" (outline link to the import page, standby writers; moved from the header), then the help ("About the standby log": entry kinds; outcomes; the external reference that replaces an entry on import; which entries a window shows: those overlapping it).
    - Columns as today:
      - Start and End in the short plant form; an entry without an end reads "Still running";
      - Outcome as `StatusBadge`: "Success" success with its glyph, "Failed to start" and "Failed while running" danger with theirs;
      - Log reference in monospace, "Not recorded" when absent.
    - With Ask 47.3:
      - a Stop column ("Open ↗", named "Open the stop", or "Not linked");
      - under the head, while an asset is chosen, "P-101B — Standby feed pump only" and the ghost "Show every asset".
    - Below 640 px each entry stacks: asset · entry kind (strong); "12 Oct 08:00 – 08:00:30"; the outcome badge and the reference; "Open the stop ↗" on its own line.

    — X20, X16; defects 2, 12, 13; §13 rule 5 (failed = danger). — Cost if wrong: badge looks.
24. **Ruling: the Register dialog keeps its three fields in one titled part, at 40 px (no `COMPACT_FIELDS`):**
    - Asset* (native select, `FORM_SELECT_CLASS`, "Choose an asset") · Evaluated;
    - Standby from (the shared plant date-time field, label "Standby from", hint "Leave empty to start now.");
    - "Cancel" (outline) · "Register" (primary), disabled with "Choose an asset first." (`DisabledReason`) and reading "Registering…" while it runs;
    - the result dialog's words stay, with the date in the short plant form.

    — Brief form rule; owner rule (disabled buttons say why); defect 8; the label stops carrying an explanation (page 35 ruling 5). — Cost if wrong: one hint line.
25. **Ruling: the import page has the header (eyebrow + "Import standby log"), the tab row (Standby equipment highlighted) and no back button.**
    - The shared `CsvImportForm` becomes two framed cards:
      - "Expected columns": the header line, the columns in words and "Download template" stay visible as the file's format; the sentence "The first line of the file names the columns exactly as below; their order does not matter." moves into its help;
      - "Rows to import": "Check" disabled with "Choose a file or paste the rows first."; Import's blocked reason as today; "Cancel" (ghost, to Standby equipment).
    - The refusal title "The rows were refused; nothing was stored" stays.
    - `CsvImportForm` is shared with page 50's failure dictionary import: both change.

    — X20; owner rule (disabled buttons say why); page 26 ruling 16 (the file's columns stay readable beside the box). — Cost if wrong: the description back as a paragraph.
26. **Ruling: the help dialogs hold no "server", "upsert", "payload" or code names. Plain words replace the CSV field names except where they are the file's own header words (the import help).** — Brief word rule. — Cost if wrong: none.
27. **Ruling: the words "Register standby", "Retire", "Import log CSV", "In duty", "Evaluated" and the Evaluated, Entry and Outcome values stay.** — Nothing to fix in them; tests read several. — Cost if wrong: none.
28. **Ruling: role gates stay as they are, except the answers to Asks 47.2 and 47.4.**
    - The standby import refusal keeps "Your role does not record the standby log.".
    - Readers of Standby (master-data administrators who do not write it) see no Register, Retire or Import, and get the readers' empty text.

    — downtime-sme invariant 21; who may change what is a product rule. — Cost if wrong: none.
29. **Ruling: the header gains no item (header actions leave), so the narrow shell's plant-name truncation on the demo plant (page 33.5) is not made worse.** — Brief note. — Cost if wrong: none.
