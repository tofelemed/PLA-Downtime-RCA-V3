# Build tasks — page 47 (Assets and standby equipment)

Routes: `/master-data/assets`, `/master-data/assets/:assetId`, `/master-data/assets/new`, `/master-data/standby-equipment`, `/master-data/standby-equipment/import`.

**This list assumes the Recommended answer of every Ask** in `what-goes-what-stays.md`:
- Ask 47.1 (a): "Critical" is added, and a new asset's criticality starts at "Not set".
- Ask 47.2 (b): manager approvers open and edit Assets, Products and Plant hierarchy (Production units: page 45's Ask 45.2).
- Ask 47.3 (a): standby Measures → log by asset, plus the log's Stop column.
- Ask 47.4 (a): a sidebar entry opens the first page of the entry the reader may open.

With those answers, rulings 1–29 and `sme-check.md` are the build. A different answer drops a task:
- Ask 47.1 (b): drop the "Not set" start (task A4). (c): drop A4 and A5.
- Ask 47.2 (a): drop task S3. (c): add `canViewAnalysis` read-only to S3.
- Ask 47.3 (b): drop the Stop column from B5. (c): drop B4's drill and B5's filter.
- Ask 47.4 (b): replace N1 with the link row on `MasterDataGate`. (c): drop N1.

Rules:
- Test first.
- Files ≤ 400 lines (hard stop 500); components ≤ 150 lines; functions ≤ 40 lines with ≤ 4 parameters.
- Tokens only: no hex, no px font sizes.
- Nothing added or removed beyond the rulings and the answered Asks. No file is deleted. Files that lose their only caller are listed for a clean-up that needs the owner's go.
- No business number in the browser. Every fraction, MTBF, running time and standby time is the server's, only formatted.
- These stay as they are: the requests, query keys, payloads (exact DTO fields), idempotency keys, If-Match, the URL keys (`unitId`, `q`, `status`, `sort`, `back`) and the test ids listed in the map.
- Run Vitest from `D:/` (uppercase), by folder.

## Depends on

- Shared pieces already built:
  - `PageBand`, `ObjectSearchSelect`, `PageFootStrip` (`ux-kit/band`);
  - `Section framed` with `help` and `titleHidden` (X20, page 35);
  - `CardHelp` / `CardHelpContent`, `StackedCell` (X16), `DurationText`, `ExitGlyph`, `DisabledReason`;
  - `FormPart` / `FORM_SELECT_CLASS`, `StatusBadge` + `toneIcon`, `ViewRow` (`pla-analytics/components/view-row.tsx`);
  - `tabLinkClass` / `TAB_ROW_CLASSES`, `listDateTime` (`event-hub/model/list-date.ts`);
  - `MasterDataLayout eyebrow` and `MasterDataGate eyebrow` (page 26), the route's `gateEyebrow`.
- Pages 43–55 are drafted in parallel and share the eyebrow "Configuration" and these shared changes. Whichever page builds first makes the change; the others reuse it:
  - `AreaTabs` tab look (ruling 2);
  - `ListToolbar` band layout (ruling 4);
  - `RecordStatusBadge` glyph (ruling 6);
  - `ReadOnlyField` "Not set" (ruling 13);
  - `CustomAttributesSection` and `SourceMappingsSection` framed (rulings 14, 15; page 46);
  - `ActingPlantField` without ⓘ (ruling 18; pages 46, 49);
  - `CsvImportForm` framed (ruling 25; page 50);
  - the sidebar entry target (Ask 47.4; pages 45, 48, 51).
- Page 32 owns the RCA trigger policy's criticalities list. Ask 47.1 changes only the asset form's choices.

## Files to change

| # | File | Lines now → est. | Change |
|---|---|---:|---|
| S1 | `src/app/routes/administration.tsx` | 132 → ~137 | `gateEyebrow: 'Configuration'` on the five routes (ruling 1). Gates unchanged |
| S2 | `src/features/ux-kit/page-layout/area-tabs.tsx` | 42 → ~48 | `TAB_ROW_CLASSES` nav / list / item and `tabLinkClass(active)`; `aria-current` and test ids unchanged (ruling 2). Shared |
| S3 | `src/features/master-data/components/master-data-sections.ts` | 93 → ~96 | Assets, products and hierarchy `visible: (c) => c.canManageMasterData \|\| c.canWriteCodes` (Ask 47.2). Units follow page 45's answer |
| S4 | `src/features/master-data/assets/assets-page.tsx`, `asset-detail-page.tsx`; `products/*-page.tsx` (page 49); `hierarchy/hierarchy-page.tsx` (page 48) | — | `MasterDataLayout alsoAllowed={canWriteCodes}` on those routes (Ask 47.2). Units: page 45/46 |
| S5 | `src/features/master-data/components/list-toolbar.tsx` | 83 → ~115 | Opt-in `layout="band"`. The controls are unlabelled with `aria-label`s ("Search assets", "Status", "Sort") at fixed widths (`w-72`, `w-48`, `w-40`), returned as band children. `leading` stays. A new `listSummary(filters, labels)` gives the folded band's words (ruling 4) |
| S6 | `src/features/master-data/components/unit-scope-field.tsx` (new) | — → ~50 | `ObjectSearchSelect mode="single" label="Unit"`, first option "All units" (''), then the active units "code — name" from the `UNITS` lookup; `widthClass="w-64"` (ruling 4) |
| S7 | `src/features/master-data/components/record-status-badge.tsx` | 6 → ~9 | `icon={toneIcon(tone)}` (ruling 6). Shared |
| S8 | `src/features/master-data/components/read-only-field.tsx` | 21 → 21 | Empty reads "Not set" (ruling 13). Shared |
| S9 | `src/features/master-data/components/custom-attributes-section.tsx` | 80 → ~88 | `Section framed collapsible defaultOpen={false} help={customAttributesHelp(entityType)}`; empty value "Not set" (ruling 14). Shared with page 46 |
| S10 | `src/features/master-data/components/source-mappings-section.tsx` | 63 → ~78 | Framed collapsible card; head link "Integration console" + `ExitGlyph` (SuperAdmin); source system as `StatusBadge tone="neutral"`; State as the shared tone + glyph; help with the ⓘ sentence (ruling 15). Shared with page 46 |
| S11 | `src/features/master-data/components/acting-plant-field.tsx` | 99 → ~93 | `KpiInfo` goes; the sentence moves to the card helps (ruling 18). 40 px trigger. Shared |
| S12 | `src/features/ux-kit/labels/master-data-labels.ts` | 41 → ~42 | `ASSET_CRITICALITY_LABELS` = Critical · High · Medium · Low (Ask 47.1) |
| A1 | `src/features/master-data/assets/asset-columns.tsx` (new) | — → ~95 | `assetColumns({ showUnit, showStatus, wide, unitName, prefetch })`. Wide: Code (mono) · Name (link) · Unit · Type · Criticality (neutral badge) · Status (`RecordStatusBadge`); "Not set". Stacked: one `StackedCell` column (ruling 7) |
| A2 | `src/features/master-data/assets/assets-page.tsx` | 88 → ~75 | `MasterDataLayout eyebrow="Configuration"`; `PageBand label="Assets scope" summary=…` with `UnitScopeField` and `ListToolbar layout="band"`; `Section framed titleHidden title="Assets"` with "Add asset" and `assetListHelp()`; `DataTable` with `assetColumns` and `useMediaQuery('(min-width: 640px)')` (rulings 4–9) |
| A3 | `src/features/master-data/assets/asset-band.tsx` (new) | — → ~65 | `PageBand label="Asset" summary=…`: `ObjectSearchSelect` over `useAssetLookup().assets` (navigates to `/master-data/assets/:id` keeping `back`; shows the record's own label when it is not in the list); `RecordStatusBadge`; end link from `useRecordBack` with `ExitGlyph`; "Loading asset…" (rulings 10, 16) |
| A4 | `src/features/master-data/assets/asset-form-model.ts` | 70 → ~75 | `assetDraftOf(asset)`: a stored null reads '' (no default). New asset: type "Equipment", status "Active", criticality '' (ruling 12, Ask 47.1) |
| A5 | `src/features/master-data/assets/asset-form.tsx` | 62 → ~100 | `FormPart`s Identity (Name · Code; Production unit · Plant), Classification (Asset type · Criticality; Operating status), an untitled part with Description, Make and location. 40 px. The selects' placeholder is "Not set". `ActingPlantField` is the first field of Identity on create. `FormActions` at the foot (rulings 11, 18) |
| A6 | `src/features/master-data/assets/asset-detail-page.tsx` | 104 → ~105 | Eyebrow; h1 "Asset" / "Create asset"; `useDocumentTitle` "<code — name> · Asset"; `AssetBand` above (not on /new); `Section framed title="Details"` with `LifecycleActions` in `actions` and `assetDetailsHelp()`; the two shared cards (rulings 1, 10, 11, 16–18) |
| A7 | `src/features/master-data/assets/asset-help.ts` (new) | — → ~95 | `assetListHelp()`, `assetDetailsHelp({ isNew })` → `CardHelpContent` (rulings 9, 11, 18); no "server" or code names |
| B1 | `src/features/master-data/reliability/standby/standby-page.tsx` | 49 → ~75 | Eyebrow; no header actions. `ViewRow param="view" label="Standby views"` (Registrations · Measures). Registrations: `Section framed title="Registrations"` with "Register standby" and help, plus `PageFootStrip next={{ label: 'Measures' }}`. Measures: `StandbyMetricsSection`. The dialog stays (rulings 19, 20) |
| B2 | `src/features/master-data/reliability/standby/standby-columns.tsx` (new) | — → ~150 | Wide and stacked columns of the three tables (`registrationColumns`, `measureColumns`, `logColumns`). Dates through `listDateTime`; `DurationText`; Outcome `StatusBadge` (success / danger + glyph); "Still running"; "Not recorded"; the Stop cell (Ask 47.3); "Log ↓" button. Split in two files if it passes 150 lines |
| B3 | `src/features/master-data/reliability/standby/standby-registrations-table.tsx` | 82 → ~75 | Uses `registrationColumns(wide)`; accessible Retire name; empty texts unchanged (ruling 20) |
| B4 | `src/features/master-data/reliability/standby/standby-metrics-section.tsx` | 80 → ~95 | `PageBand label="Standby window" summary=<"16 Oct – 14 Nov">` with the `DateRangeInput`; `usePlantWindow(30, tz, true)`. `Section framed title="Measures"` with help and `measureColumns` (Running time column, "Log ↓" sets `?assetId=`). The `standby-window` test id moves to the band (rulings 21, 22) |
| B5 | `src/features/master-data/reliability/standby/standby-log-card.tsx` (new, out of B4) | — → ~80 | `Section framed title="Log entries"` with "Import log CSV" (outline link, writers, `standby-import-open`) and help. `useStandbyRecordsPage(window, assetId)` passes `assetIds` when chosen. The filter line "… only" + ghost "Show every asset" (rulings 23, Ask 47.3) |
| B6 | `src/api/v2/queries/reliability-standby.ts` | 81 → ~85 | `useStandbyRecordsPage(window, assetId?)` adds `assetIds` to the query and the key (Ask 47.3). Request shape is otherwise unchanged |
| B7 | `src/features/master-data/reliability/standby/standby-metrics-model.ts` | 50 → ~50 | `mtbfText`: no failures → "No failures in the window" (the exposure goes to its column) (ruling 22) |
| B8 | `src/features/master-data/reliability/standby/standby-register-form.tsx` | 83 → ~90 | 40 px (no `COMPACT_FIELDS`), `FORM_SELECT_CLASS`. Label "Standby from" with hint "Leave empty to start now.". `DisabledReason` "Choose an asset first."; "Registering…". Result message date short (ruling 24) |
| B9 | `src/features/master-data/reliability/standby/standby-help.ts` (new) | — → ~100 | `registrationsHelp()`, `measuresHelp()`, `logHelp()`, `importColumnsHelp()` (rulings 20, 22, 23, 25) |
| B10 | `src/features/master-data/reliability/standby/standby-import-page.tsx` | 36 → ~36 | Eyebrow; no `back` (ruling 25) |
| B11 | `src/features/ux-kit/csv-import/csv-import-form.tsx` | 92 → ~105 | Two `Section framed` cards. "Expected columns" gets an optional `help` prop (the description moves into it). Check is disabled with `DisabledReason` "Choose a file or paste the rows first." (ruling 25). Shared with page 50 |
| N1 | `src/features/auth/navigation-items.ts` | 218 → ~240 | `entryHref(item, capabilities)`: for Plant & equipment and Production rules, the first `MASTER_DATA_SECTIONS` page of the group the reader may open, else the item's own href. `visibleNavigationItems` returns it as `href`; `activeAlso` unchanged (Ask 47.4) |

Each touched component stays under 150 lines; `navigation-items.ts` under 400.

## Tests to write first

**T1 — `src/features/master-data/assets/page47-assets.test.tsx` (new).**
Set up like `plant-equipment-lists.test.tsx` (`actAs`, `stubV2Fetch`). Fixtures: EXT1-Main and EXT2 as captured; a third asset with `assetType: null, criticality: null`.
- `header`: eyebrow "Configuration", h1 "Assets", no breadcrumb navigation, no "Add asset" in the header.
- `band`: a group "Assets scope" before the table; comboboxes "Unit" (reads "All units"), "Status" ("Active") and "Sort" ("Code (A–Z)"); a searchbox "Search assets"; no visible label "Unit", "Search", "Status" or "Sort". Choosing "Extruder1 — HDPE Extruder 1" sets `unitId` and drops the Unit column.
- `card`: one `About this card: Assets` button; "Add asset" inside the card head with href `/master-data/assets/new` (`?unitId=u1` once a unit is chosen); no visible h2 "Assets".
- `cells`: the Code cell has the mono class; Criticality "High" is a neutral badge (`data-tone="neutral"`); the third asset reads "Not set" twice and no "—".
- `status column`: with `status=all`, a retired asset's badge reads "Retired", and an active one "Active" with the success glyph.
- `phone`: with `matchMedia('(min-width: 640px)')` false the table has one column. The first row reads "EXT1-Main — Main drive and gearbox", "HDPE Extruder 1 · Equipment", "High". The band is one button reading "All units · Active · Code (A–Z)".
- `error`: a 500 shows Retry and not "No asset matches the filters.".
- `roles`: `actAs('manager_approver')` sees the list and "Add asset" (Ask 47.2). `actAs('reliability_engineer')` and `actAs('operator')` get "Your roles in this plant do not include Assets." under the eyebrow "Configuration".

**T2 — `src/features/master-data/assets/page47-asset-page.test.tsx` (new).**
- `object band`: a group "Asset" holds a combobox reading "EXT1-Main — Main drive and gearbox", the badge "Active" and a link "Assets" with `[data-exit-glyph]` to `/master-data/assets`. With `?back=/master-data/units/u1` the link reads "Production unit". The h1 is "Asset"; `document.title` contains "EXT1-Main — Main drive and gearbox · Asset".
- `choose another`: picking EXT2 navigates to `/master-data/assets/a2` with the same `back`.
- `details card`: heading "Details" inside a framed section; "Retire asset" in its head; one `About this card: Details` button; fieldsets Identity · Classification · (untitled Description part) · Make and location in that order; every input at the 40 px class; "Plant" reads "Marun › HDPE plant".
- `no default on save`: the asset with null type and criticality shows "Not set" in both selects. Changing Location and saving PATCHes `{ location }` only, with no `assetType`, `criticality` or `status`.
- `criticality choices`: the options read Critical · High · Medium · Low.
- `cards`: "Custom attributes" and "Data source mappings" are framed, collapsed, each with one help button. Opened, an empty attribute value reads "Not set". As SuperAdmin the mappings head holds a link "Integration console" with `[data-exit-glyph]`; the source system "PI" is a neutral badge; State "Active" carries the success glyph.
- `phone band`: the band folds to "EXT1-Main — Main drive and gearbox · Active".
- `loading and error`: while loading the field reads "Loading asset…". A 500 shows the error with Retry; the h1 stays "Asset".

**T3 — `src/features/master-data/assets/page47-asset-new.test.tsx` (new).**
- No band. The "Details" card's first field is "Plant", with no `About Plant` toggletip.
- A new asset starts with type "Equipment", status "Active" and criticality "Not set". Creating without touching criticality posts no `criticality` (or `null`). The result dialog is unchanged ("Asset created", "View asset", "Add another", "Back to Assets").
- Cancel keeps `?unitId=` and the back target.

**T4 — `src/features/master-data/reliability/standby/page47-standby.test.tsx` (new).**
Fixtures: two registrations (one in duty, one ended); metrics for P-101B with `failureOnDemand 1/20`, `operatingMtbf {value: null, reason: 'no_failures'}`, `runningSeconds 180000`; log entries, one with `endedAt: null`, one with `eventId: 'e1'`, one `failed_start`.
- `header`: eyebrow "Configuration", h1 "Standby equipment", no header buttons.
- `views`: a "Standby views" row with links "Registrations" (current) and "Measures"; the foot strip "Next: Measures →" links `?view=measures`.
- `registrations`: a framed card "Registrations" with "Register standby" in its head (writer) and one help button; "Standby from" reads "12 Oct 06:30"; "In duty"; "Retire" named "Retire standby duty of P-101B — Standby feed pump".
- `measures band`: at `?view=measures` a group "Standby window" holds From / To (inclusive). Changing them writes `from` / `to` to the URL.
- `measures`: columns Asset · Evaluated · Failure on demand · Test failures · Operating MTBF · Running time · Time on standby. "5.0 % (1 of 20)"; "No failures in the window"; Running time "50 h" with an exact-seconds `title`.
- `drill (Ask 47.3)`: "Log ↓" named "Show the log of P-101B" sets `assetId`; the records request carries `assetIds=a-p101b`. The log head reads "P-101B — Standby feed pump only"; "Show every asset" clears it.
- `log`: "Import log CSV" in the Log entries head (writer); an entry without end reads "Still running"; "Failed to start" is a danger badge with its glyph; the linked entry has a link "Open" named "Open the stop" to `/events/e1`; the others read "Not linked"; a missing reference reads "Not recorded".
- `phone`: registrations, measures and log stack (one column each). The Measures band is one button reading the window.
- `roles`: `actAs('operator')` registers; `actAs('master_data_admin')` reads with no Register, Retire or Import and gets the readers' empty text; `actAs('production_accountant')` gets the refusal with the eyebrow.

**T5 — `src/features/master-data/reliability/standby/standby-register-form.test.tsx` (new or extend `standby-page.test.tsx`).**
- Register is disabled and described by "Choose an asset first."; the inputs are 40 px; "Standby from" has the hint "Leave empty to start now."; the result message has the short date.

**T6 — `src/features/ux-kit/csv-import/csv-import.test.tsx` (extend).**
- Two framed sections, "Expected columns" with one help button holding "their order does not matter"; Check is disabled with "Choose a file or paste the rows first." while empty; the template button and the file input stay.

**T7 — `src/features/ux-kit/page-layout/area-tabs.test.tsx` (new).**
- The current tab has `bg-surface-selected` and `text-action-primary`; the nav carries `overflow-x-auto`; no tab with `bg-muted`.

**T8 — `src/features/auth/navigation-items.test.ts` (extend; Ask 47.4).**
- `reliability_engineer` and `operator`: Production rules → `/master-data/standby-equipment`.
- `manager_approver`: Production rules → `/master-data/stop-policy`; Plant & equipment → `/master-data/assets` (with Ask 47.2 (b) and units still closed), or `/master-data/units` if page 45's Ask 45.2 (c) admits him.
- `master_data_admin`: unchanged hrefs.

**T9 — `src/app/routes/route-gates.test.tsx` (extend).**
- An operator at `/master-data/assets` gets the refusal under the eyebrow "Configuration" with no breadcrumb.

## Existing tests to update

| Test | Change |
|---|---|
| `src/features/master-data/plant-equipment-lists.test.tsx` | Assets tests: the unit filter is now the band's "Unit" combobox (still first); "Add asset" is in the card head; the "labels stacked, h-9 in one row" expectations become the band's unlabelled controls. Products test: page 49 |
| `src/features/master-data/plant-equipment-details.test.tsx` | Asset tests: the read-only values; "—" becomes "Not set"; the heading assertion "Main drive and gearbox" moves to the band field; the unit name still read for a retired unit |
| `src/features/master-data/assets/asset-back.test.tsx` | "Back to …" / Cancel targets: the band's end link replaces the header back button. The targets are unchanged |
| `src/features/master-data/components/master-data-nav.test.tsx` | Tab look; Plant & equipment visible to a manager approver (Ask 47.2) |
| `src/features/master-data/reliability/standby/standby-page.test.tsx` | "Import log CSV / Register standby in the header" → in the card heads; "three report cards" → two views; the window test id is in the Measures band; "No failures — exposure …" → "No failures in the window" + Running time |
| `src/features/master-data/reliability/standby/standby-import-page.test.tsx` | Back button assertion → eyebrow and Cancel |
| `src/features/master-data/reliability/standby/standby-metrics-model.test.ts` | `mtbfText` no-failures words |
| `src/features/ux-kit/page-layout/breadcrumbs.test.tsx` | Master-data asset routes no longer show a breadcrumb |
| `src/features/auth/navigation-items.test.ts` | Hrefs per role (T8) |
| `e2e/personas/masterdata-1-master-data.spec.ts` (MDA-01b), `e2e/master-data.spec.ts` | `openFromList` waits for h1 = the asset name. It now waits for the band field reading the name (or `document.title`). "Create asset" h1 is unchanged. Not run on the shared plant without the owner's go |

## Shared pieces reused (no copies)

- Bands and cards: `PageBand`, `ObjectSearchSelect`, `PageFootStrip`, `ViewRow`, `Section framed` / `titleHidden` / `help`, `CardHelp`.
- Cells and form parts: `StackedCell`, `DurationText`, `ExitGlyph`, `DisabledReason`, `FormPart`, `FORM_SELECT_CLASS`, `StatusBadge`, `toneIcon`.
- Helpers: `listDateTime`, `useMediaQuery`, `tabLinkClass`, `TAB_ROW_CLASSES`, `useDocumentTitle`.
- Master-data hooks and components: `useAssetLookup`, `usePlantWindow`, `useRecordBack`, `useRecordEditor`, `LifecycleActions`, `MasterDataLayout`, `MasterDataGate`, `DataTable`.

Shared changes, said once (owner rule "change everywhere and say so"):
- `AreaTabs` (every Setup area).
- `ListToolbar` band layout (Production units, Products).
- `RecordStatusBadge` glyph and `ReadOnlyField` "Not set" (every master-data page).
- `CustomAttributesSection` and `SourceMappingsSection` (unit page 46).
- `ActingPlantField` (unit and product create).
- `CsvImportForm` (failure dictionary import, page 50).
- The sidebar entry targets (every role whose first visible page differs).

## Out of scope — needs the backend, another page or the owner (flagged, not built)

- **The RCA policy's critical values** (page 32): Ask 47.1 makes "Critical" choosable. Whether HDPE-TRAIN's policy should also list "high" is page 32's and the owner's.
- **Re-rating existing assets:** EXT1-Main and EXT2 stay "High". No data is changed (CLAUDE.md: no write without the owner).
- **Notes on registrations and log entries:** stored and sent, never shown. A registration notes field would add a capability (not proposed).
- **Asset type as a fixed list:** the API stores free text; the micro-stop policy matches it as typed. A controlled class list is a product decision (not proposed).
- **Units (pages 45, 46):** their access is page 45's Ask 45.2; they take the shared changes in their own build.
- **Clean-up (owner's go):** `RcaCard` keeps other callers. `asset-select.tsx` keeps the register form. `record-list-card.tsx` loses the asset caller (page 49 and others still use it).
- **Records outside this folder** at the records step: `word-changes.md`, `changes-tracker.md`, the `page-order.md` tick.
- **Live captures and plant e2e:** on the :8071 preview with the owner's existing data. No seeding (HDPE-TRAIN has no standby equipment) and no full-plant e2e without the owner's go (CLAUDE.md).

## Close

- [ ] Lint, typecheck, build.
- [ ] Unit tests by folder: `master-data/assets`, `master-data/components`, `master-data/reliability/standby`, `ux-kit/csv-import`, `ux-kit/page-layout`, `auth`, `app/routes`.
- [ ] Screenshots on the :8071 preview, HDPE-TRAIN:
  - admin at 1440 / 1000 / 390, day and night: the list, the asset page, the new-asset page, Standby (both views) and the import;
  - reza (assets with Ask 47.2; standby writer), farid and omid (standby; reached from the sidebar, Ask 47.4), sara, leila and neda (refusal) at 1440;
  - every help dialog and the Register dialog.
  - The demo plant at 1440 and 390 as its manager.
  - No sideways scroll at 390.
- [ ] Records:

  | Where | Was | Now |
  |---|---|---|
  | Header | "Plant & equipment › Assets" breadcrumb, "Assets" | eyebrow "Configuration", "Assets" |
  | Asset page title | the asset's name as h1, "Back to Assets" | h1 "Asset", the name in the band field, "Assets ↗" at the band's end |
  | List filters | labels "Unit", "Search", "Status", "Sort" | unlabelled band controls |
  | Empty value | "—" | "Not set" |
  | Criticality choices | High · Medium · Low (new: Medium) | Critical · High · Medium · Low (new: Not set) |
  | Mappings link | "Open integration console" | "Integration console ↗" |
  | Standby | three cards and a window row | Registrations · Measures views; the window in the band |
  | MTBF with no failure | "No failures — exposure 50 hours" | "No failures in the window", Running time column |
  | Standby dates | "2026-10-12 06:30" | "12 Oct 06:30" |
  | Running log entry | "—" | "Still running" |
  | Register label | "Standby from (empty = now)" | "Standby from", hint "Leave empty to start now." |
  | Disabled buttons | Register, Check: no reason | "Choose an asset first.", "Choose a file or paste the rows first." |

  - A `changes-tracker.md` entry; a `plans/DECISIONS.md` entry for the answered Asks; the `page-order.md` tick for page 47.
  - A local commit on `feat/forge-redesign`.
