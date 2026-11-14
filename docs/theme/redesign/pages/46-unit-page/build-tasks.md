# Build tasks — page 46 (Unit page and form: `/master-data/units/:unitId`, `/master-data/units/new`)

**Assumes the Recommended answer of every Ask** in `what-goes-what-stays.md`: Ask 46.1 (a), the code stays editable and the edit form adds "Rate import files name the unit by this code."; Ask 46.2 (a), the Site field's hint shows the chosen site's time zone and production day start. With those answers, rulings 1–17 and the SME check (`sme-check.md`) are the build. If Ask 46.1 is (b), the edit form shows the code read-only (page 44's pattern) and a backend task locks it (DTO without `code` on PATCH, OpenAPI snapshot); if (c), drop that hint. If Ask 46.2 is (b), drop the site hint and keep the sentence in the help.

Rules:
- Test first.
- Files ≤ 400 lines (hard stop 500), components ≤ 150 lines, functions ≤ 40 lines, ≤ 4 parameters.
- Tokens only; no hex, no px font sizes.
- Nothing added or removed beyond the rulings and the answered Asks; no file is deleted.
- Every field id (`name`, `code`, `siteId`, `description`, `unitOfMeasure`, `capacity`, `idealCycleTime`), validation, payload (create body; PATCH of changed fields with If-Match), the save-result dialog and the unsaved-changes guard stay as they are.
- Run Vitest from `D:/` (uppercase), by folder.
- Tick each task when its tests pass.

## Depends on

- Page 45: `AreaTabs` in the shared tab look (U2 there), the list's `?back=` (U4 there).
- Shared pieces already built: `MasterDataLayout eyebrow` / `MasterDataGate eyebrow`, `PageBand` with `summary`, `ObjectSearchSelect` (single, `selectedLabel`), `Section framed` with `help`, `CardHelp`, `FormPart`, `StackedCell`, `ExitGlyph`, `DisabledReason`, `RecordStatusBadge`, `useRecordLookup(UNITS)`, `useSiteList`, `usePlantTimezone` / `useOperationalDayStart` (the plant's values for a site without its own).

## Files to change

| # | File | Lines now → est. | Change |
|---|---|---:|---|
| N1 | `src/features/master-data/units/unit-detail-page.tsx` | 101 → ~95 | `MasterDataLayout eyebrow="Configuration" title="Production unit"` (new: "Create production unit") with `breadcrumbs={false}` and no `back`, `titleAside` or `actions`; the tab title "<unit name> · Production unit" (`documentTitle` override); `UnitBand` above the cards; `UnitEditor` inside `Section framed title="Details"` with `help`; `UnitAssetsSection`; `UnitExtras` (rulings 1, 2, 4, 11) |
| N2 | `src/features/master-data/units/unit-band.tsx` (new) | — → ~80 | `PageBand label="Production unit" summary`: `ObjectSearchSelect mode="single" label="Production unit"` over active units ("CODE — Name", `selectedLabel` the name; the shown unit added when retired), navigate to `/master-data/units/:id` keeping `back`; `RecordStatusBadge`; `end`: `LifecycleActions` (writers) and the flat "Production units ↗" / "Plant hierarchy ↗" link from `useRecordBack` (ruling 2) |
| N3 | `src/features/master-data/units/unit-form.tsx` | 75 → ~95 | `FormPart title="Plant"` (create only; `ActingPlantField` with its sentence as `hint`), `FormPart title="Unit"` (Name · Code; Site · Unit of measure; Description `sm:col-span-2`), the edit form drops `ActingPlantField` (ruling 4); Code hint + the import sentence on edit (Ask 46.1); `FormActions` in the card foot (ruling 12) |
| N4 | `src/features/master-data/units/site-select.tsx` | 54 → ~60 | No `KpiInfo`; a `hint` "<zone> · production day starts <HH:MM>" for the chosen site, the plant's zone and day start when the site has none (Ask 46.2); the "Sites are managed under …" sentence moves to N7 |
| N5 | `src/features/master-data/components/legacy-values.tsx` | 23 → ~25 | Opt-in `hint` inside the folded part instead of the `KpiInfo` title aside (callers: units, assets; the asset page follows in page 47 — opt-in keeps it unchanged until then) |
| N6 | `src/features/master-data/units/unit-assets-section.tsx` | 53 → ~70 | `Section framed title="Assets of this unit"` with "Add asset" and `help`; columns wide / stacked (`StackedCell`); Code `font-mono`; Type "Not set"; Criticality as a neutral badge or "Not set" (ruling 8) |
| N7 | `src/features/master-data/units/unit-help.ts` (new) | — → ~90 | `unitDetailsHelp()`, `unitAssetsHelp()`, `customAttributesHelp()`, `sourceMappingsHelp()` → `CardHelpContent` of rulings 7, 8, 10 (today's ⓘ sentences kept, "SuperAdmin" / "integration console" / "Setup ›" reworded) |
| N8 | `src/features/master-data/units/unit-extras.tsx` (new) | — → ~70 | Reads both queries once; both empty and loaded → one note card ("No custom attributes are defined for units, and no data source rule points at this unit." + "Connectivity ↗" for `canReachIntegration`); else `CustomAttributesSection framed` and `SourceMappingsSection framed` (ruling 9) |
| N9 | `src/features/master-data/components/custom-attributes-section.tsx` | 80 → ~85 | Opt-in `framed` (+ `help`): `Section framed`, not collapsible; "—" → "Not set" in framed mode. The asset page keeps the folded look until page 47 |
| N10 | `src/features/master-data/components/source-mappings-section.tsx` | 63 → ~70 | Opt-in `framed` (+ `help`): `Section framed`, not collapsible, no `KpiInfo`; "Connectivity ↗" (flat, `ExitGlyph`) instead of "Open integration console" in framed mode; State through `RecordStatusBadge`-style tones (Active success, Inactive neutral) (ruling 10) |
| N11 | `src/features/master-data/hooks/use-record-editor.ts` | 131 → 131 | No change (guard, alert, result dialog kept); checked by T1 |

Every touched file stays under 150 lines.

## Tests to write first

T1 — `src/features/master-data/units/page46-unit-page.test.tsx` (new; set up like `plant-equipment-details.test.tsx`: `actAs`, `stubV2Fetch`; the unit HDPE Extruder 1 / Extruder1 / default site / t / the before capture's description; one asset EXT1-Main "Main drive and gearbox" Equipment High; sites: "HDPE plant" default Asia/Tehran 06:00 and "North yard" Asia/Dubai 07:00; attributes and mappings empty, then one each)
- `header`: eyebrow "Configuration" above the h1 "Production unit"; no breadcrumb, no "Back to Production units"; document title "HDPE Extruder 1 · Production unit".
- `band`: a group "Production unit" holds a combobox "Production unit" showing "HDPE Extruder 1", the badge "Active", and at its far end "Retire unit" (SuperAdmin) and the link "Production units" with the exit glyph to `/master-data/units`; opened with `?back=/master-data/units?status=all` the link keeps that address; opened with `?back=/master-data/hierarchy` it reads "Plant hierarchy".
- `selector`: choosing "EXT-Line2 — EXT-Line2" navigates to its page and keeps `back`.
- `details card`: one region "Details" with exactly one `/^About this card: /` button; fieldset "Unit" with Name, Code, Site, Unit of measure, Description; no "Plant: Marun › HDPE plant" text on the edit form; no `KpiInfo` button in the form; the Code hint contains "Rate import files name the unit by this code."; the Site hint reads "Asia/Tehran · production day starts 06:00", and after choosing "North yard" "Asia/Dubai · production day starts 07:00".
- `legacy`: "Legacy values" still folded; opened, its hint reads "Calculations do not use them; rates and ideal times come from production profiles."
- `buttons`: "Save changes" disabled with "No changes to save." after it in the DOM order (button, then reason); editing the description enables it; the PATCH body holds only `description` with If-Match (today's assertion kept).
- `assets card`: a region "Assets of this unit" with "Add asset" and one help; the criticality "High" is a badge; an asset without type reads "Not set"; at 390 the table has one column.
- `extras`: with both lists empty one note "No custom attributes are defined for units, and no data source rule points at this unit." and no "Custom attributes" or "Data source mappings" headings; with one of each two framed cards, no collapsed section (`aria-expanded` absent); the mappings card shows "Connectivity" (exit glyph) for SuperAdmin and not for `master_data_admin`; the state badge "Active".
- `read-only`: as `TenantAdmin` values as text, no Save, no "Retire unit", no "Add asset".
- `retired`: a retired unit shows "Retired" and "Restore unit" in the band; the form as text.
- `refusal`: as `manager_approver` the eyebrow "Configuration", the h1 "Production unit" and "Your roles in this plant do not include Production unit." (not the unit's name).

T2 — `src/features/master-data/units/page46-new-unit.test.tsx` (new; set up like `unit-plant-site.test.tsx`)
- eyebrow "Configuration", h1 "Create production unit"; no band; fieldsets "Plant" (Plant, hint "The unit is created in this plant, the one selected in the header.") and "Unit"; no Code import hint on the create form; the plant switch confirmation and the site reset kept (today's tests kept); "Create" posts the body of today (default site as `null`).

## Shared pieces to reuse (never copy)

`MasterDataLayout`, `PageBand`, `ObjectSearchSelect`, `RecordStatusBadge`, `LifecycleActions`, `useRecordBack`, `useRecordEditor`, `FormPart`, `TextField`, `ActingPlantField`, `SiteSelect`, `LegacyValues`, `FormActions`, `DisabledReason`, `Section framed` + `CardHelp`, `DataTable`, `StackedCell`, `CustomAttributesSection`, `SourceMappingsSection`, `AttributeValueDialog`, `ExitGlyph`, `withReturnTo`.

## Existing tests and e2e specs to update

- `src/features/master-data/plant-equipment-details.test.tsx`: "unit: the status badge sits on the title line; the site and plant explanations are behind ⓘ" → the badge in the band, the explanations as hints; "unit: Retire opens its confirmation (420 px)…" → the button in the band (dialog kept); "unit: a custom attribute opens its edit dialog — ⓘ for the description …" → the attributes card is open (the dialog's own ⓘ stays: the dialog is not this page's).
- `src/features/master-data/units/unit-plant-site.test.tsx`: "shows the plant read-only on an edit page" → the edit page shows no plant line; the site change still sends `siteId` only.
- `src/features/master-data/assets/asset-back.test.tsx`: the way back from an asset to the unit page is unchanged; check its heading expectations ("Production unit" instead of the unit's name if it reads the h1).
- `src/features/master-data/hooks/use-record-editor.test.tsx`: unchanged.
- e2e: `e2e/personas/masterdata-1-master-data.spec.ts` (line 80) and `e2e/personas/admin-02-master-data.spec.ts` (line 62 and `openFromList`): after "View unit" they expect the h1 to be the unit's name → expect the h1 "Production unit" and the band's combobox "Production unit" showing the name; "Create production unit" (h1), `#name`, `#code`, `#description`, "Create", "Save changes" and the toast stay.

## Backend or data items (out of scope)

- Ask 46.1 (b) only: lock the unit code after creation (PATCH DTO, OpenAPI snapshot).
- The server lets manager approvers write units while the page refuses them (page 45 Ask 45.2).
- No backend change in this page.
