# Build tasks — page 45 (Units list, `/master-data/units`)

**Assumes the Recommended answer of every Ask** in `what-goes-what-stays.md`: Ask 45.1 (a), a Site column when the plant has more than one site; Ask 45.2 (a), the sidebar's "Plant & equipment" opens the first page of the group the role may open. With those answers, rulings 1–14 and the SME check (`sme-check.md`) are the build. If Ask 45.1 is (b), drop the site-count condition in U4 and T1 `site column`; if (c), drop the column. If Ask 45.2 is (b), replace U9 with an `onward` link on the refusal (`MasterDataGate` → `PageGate onward`); if (c), stop: an access change gets its own task and tests.

Rules:
- Test first.
- Files ≤ 400 lines (hard stop 500), components ≤ 150 lines, functions ≤ 40 lines, ≤ 4 parameters.
- Tokens only; no hex, no px font sizes.
- Nothing added or removed beyond the rulings and the answered Asks; no file is deleted (`ListToolbar` keeps its other callers).
- The request, its query key, the URL keys (`q`, `status`, `sort`) and their defaults stay as they are.
- Run Vitest from `D:/` (uppercase), by folder.
- Tick each task when its tests pass.

## Depends on

- Shared pieces already built: `MasterDataLayout eyebrow` and `MasterDataGate eyebrow` (page 26), `PageBand` with `summary`, `DebouncedSearchInput`, `NativeSelect` or the band select of page 33, `Section framed` with `help`, `CardHelp`, `StackedCell` with `useMediaQuery('(min-width: 640px)')`, `PageFootStrip`, `withReturnTo` / `useReturnTo`, `tabLinkClass` / `TAB_ROW_CLASSES` (`ux-kit/page-layout/tab-link-class.ts`), `useSelectedInView`.
- `useSiteList()` (`api/v2/queries/sites`, already used by the unit form) for the site count of Ask 45.1.
- Pages 47–55 (Configuration, other agents) share `AreaTabs` (U2) and may adopt `RecordListBand` (U3); whichever builds first lands the shared change, said in each.

## Files to change

| # | File | Lines now → est. | Change |
|---|---|---:|---|
| U1 | `src/features/master-data/units/units-page.tsx` | 69 → ~75 | `MasterDataLayout eyebrow="Configuration"` with no `actions`; `RecordListBand`; one `Section framed title="Unit list"` with "Add unit" (writers) or `ReadOnlyHint`, and `help`; `UnitTable`; `PageFootStrip next={{ to: '/master-data/assets', label: 'Assets' }}` when the assets list is visible to the role (rulings 1, 4, 10) |
| U2 | `src/features/ux-kit/page-layout/area-tabs.tsx` | 42 → ~45 | `TAB_ROW_CLASSES` nav and list, `tabLinkClass(active)` for each link, `useSelectedInView` for the current tab; the row scrolls sideways on phones (ruling 2). Shared by every Setup area: said in the commit and in pages 47–55 |
| U3 | `src/features/master-data/components/record-list-band.tsx` (new) | — → ~90 | `PageBand label` + `summary`: `DebouncedSearchInput` (`sm:w-72`), status select (labels passed by the page: "Active units", "Retired units", "Active and retired units"; accessible name "Status"; `sm:w-56`), sort select (`MASTER_DATA_SORT_LABELS`; accessible name "Sort"; `sm:w-44`); reads and writes `useListFilters` (ruling 3) |
| U4 | `src/features/master-data/units/unit-table.tsx` (new) | — → ~110 | `unitColumns({ wide, showStatus, showSite, prefetch })`: wide = Code (`font-mono`) · Name (`RecordLink` with `withReturnTo`) · Unit of measure ("Not set") · Description (truncated, `title`, "No description") · Status (when `status=all`) · Site (when `sites.items.length > 1`; default site "<name> (default)"); stacked = one `StackedCell` column of ruling 7; `DataTable` with `onRowClick` → `withReturnTo('/master-data/units/:id', here)`; empty texts of ruling 9 (rulings 6–9) |
| U5 | `src/features/master-data/units/units-help.ts` (new) | — → ~60 | `unitsHelp({ showSite })` → `CardHelpContent` of ruling 5 |
| U6 | `src/features/master-data/units/unit-detail-page.tsx` | 101 → 101 | No change here: `useRecordBack(LIST, ORIGINS)` already accepts the list with its query (`useReturnTo` prefix match). Checked by T2 |
| U7 | `src/features/ux-kit/labels/master-data-labels.ts` | ~45 → ~50 | Add `UNIT_STATUS_FILTER_LABELS` ("Active units", "Retired units", "Active and retired units"); `RECORD_STATUS_FILTER_LABELS` unchanged for the other lists |
| U8 | `src/app/routes/administration.tsx` | 132 → 132 | No change: `MasterDataGate` refuses inside the page with its eyebrow through `MasterDataLayout eyebrow` (ruling 12) |
| U9 | `src/features/auth/navigation-items.ts` | 218 → ~225 | Opt-in `hrefFor?: (c: Capabilities) => string` on `NavigationItem`; "Plant & equipment" gets `hrefFor: (c) => (c.canManageMasterData ? '/master-data/units' : '/master-data/plant-flow')` and `/master-data/units` joins its `activeAlso`; `visibleNavigationItems` applies `hrefFor` (Ask 45.2 (a)). `pageNameOf` and the route gates keep reading the static `href` |

Every touched file stays under 150 lines (`navigation-items.ts` stays under 400).

## Tests to write first

T1 — `src/features/master-data/units/page45-units-list.test.tsx` (new; set up like `plant-equipment-lists.test.tsx`: `actAs`, `stubV2Fetch`, `listPage`; units "EXT-Line2 · EXT-Line2 · t · test" and "Extruder1 · HDPE Extruder 1 · t · Extruder production function; …", one with `unitOfMeasure: null, description: null`, one retired; `GET /v2/sites` stubbed with one site, then two)
- `header`: eyebrow "Configuration" above the h1 "Production units"; no breadcrumb navigation; no "Add unit" link inside the header; document title "Configuration · Production units".
- `area tabs`: the navigation "Pages of this setup area" marks "Production units" `aria-current="page"` with the selected-surface class of `tabLinkClass(true)`.
- `band`: a group "Units scope" before the heading "Unit list"; a searchbox "Search units"; a combobox "Status" reading "Active units" and one "Sort" reading "Code (A–Z)"; no visible text "Search", "Status" or "Sort" as labels; choosing "Active and retired units" sets `status=all` and shows the Status column.
- `card`: one region "Unit list" whose head holds "Add unit" (SuperAdmin) and exactly one `/^About this card: /` button; as `TenantAdmin` no "Add unit" and the read-only hint; the help contains "rate import files" and "a unit with active assets cannot be retired".
- `cells`: the code cell is monospace; empty unit of measure reads "Not set", empty description "No description"; a long description has a `title` with the whole text.
- `site column`: with one site no "Site" column header; with two sites a "Site" column with "HDPE plant (default)" and "North yard".
- `row link`: clicking a row (and the name link) opens `/master-data/units/u1?back=%2Fmaster-data%2Funits%3Fstatus%3Dall` when the list is filtered.
- `phone`: at 390 the table has one column; Extruder1's row reads "HDPE Extruder 1", "Extruder1 · t", the description; a group "Units scope" is one button reading "Active units · Code (A–Z)".
- `empty texts`: active with no rows "No units in this plant yet."; retired with no rows "No retired units."; a search with no rows "No unit matches the search."; a refused request shows Retry and none of these.
- `foot strip`: "Next: Assets →" links `/master-data/assets`.

T2 — `src/features/master-data/units/unit-back.test.tsx` (new, small)
- the unit page opened with `?back=/master-data/units?status=all&q=line` returns there on Cancel and on the band's way back (page 46 names it "Production units").

T3 — `src/features/auth/navigation-items.test.ts` (extend)
- `visibleNavigationItems(capabilitiesOf(['manager_approver']))` lists "Plant & equipment" with `href` `/master-data/plant-flow`; as `master_data_admin` and SuperAdmin `/master-data/units`; `pageNameOf('/master-data/units')` still throws or returns as before (static items unchanged); `activeNavItem` on `/master-data/units/u1` is still "Plant & equipment".

## Shared pieces to reuse (never copy)

`MasterDataLayout`, `MasterDataGate`, `PageBand`, `DebouncedSearchInput`, `useListFilters` / `listQueryOf`, `Section framed` + `CardHelp`, `DataTable`, `StackedCell`, `RecordLink`, `RecordStatusBadge`, `ReadOnlyHint`, `PageFootStrip`, `withReturnTo`, `tabLinkClass` / `TAB_ROW_CLASSES`, `useSiteList`, `usePrefetchRecord`, `useRecordPage`.

## Existing tests and e2e specs to update

- `src/features/master-data/plant-equipment-lists.test.tsx`: "units: no description, the list in a card with Search, Status and Sort h-9 in one row, Add unit kept" → the band and the card head (the assets and products cases stay until their pages); "units: Status is a column only when …" and "units: a search with no match keeps its own empty message" keep their assertions with the new words.
- `src/features/master-data/components/master-data-nav.test.tsx`: `AreaTabs` classes (`bg-muted` → `tabLinkClass`), every Setup area.
- `src/features/master-data/components/master-data-layout.test.tsx`: unchanged unless it reads the breadcrumb on the units page.
- `src/features/ux-kit/page-layout/breadcrumbs.test.tsx`: drop the units-page breadcrumb case if it has one.
- `src/features/auth/navigation-items.test.ts`: T3.
- e2e: `e2e/master-data.spec.ts` (the area tab names and `getByRole('table', { name: 'Production units' })` stay; check any `getByLabel('Status')` → the combobox "Status"); `e2e/personas/admin-02-master-data.spec.ts` and `masterdata-1-master-data.spec.ts` (`openSection(page, '/master-data/units', 'Production units')` and the link "Add unit" stay; "Add unit" moves into the card, same name); `e2e/personas/admin-06-cutover-security.spec.ts` line 108 (`a[href="/master-data/units"]` count 0 for liam, an operator: he has no "Plant & equipment" entry, so Ask 45.2 (a) changes nothing for him; page 43's build-tasks update lines 104–107 of the same spec).

## Backend or data items (out of scope)

- The server's `MASTER_DATA_WRITERS` include `manager_approver`, while the page admits only master-data administrators: a manager approver may write units by the API but has no page. Recorded, not changed (Ask 45.2 (c) would close it from the page side).
- No backend change in this page.
