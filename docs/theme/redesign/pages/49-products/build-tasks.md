# Build tasks — page 49 (Products)

Routes: `/master-data/products`, `/master-data/products/:productId`, `/master-data/products/new`.

**This list assumes the Recommended answer of every Ask** in `what-goes-what-stays.md`:
- Ask 49.1 (a): the legacy standard cost is read-only, folded, and not typed on Create.
- Ask 49.2 (a): Create has no preselected availability; the choice is required.
- Page 47's Asks also apply: 47.2 (b), manager approvers open and edit Products; 47.4 (a), the sidebar entry target.

With those answers, rulings 1–14 and `sme-check.md` are the build. A different answer changes a task:
- Ask 49.1 (b): P5 keeps the editable field in a folded `FormPart`. (c): P5 drops the part.
- Ask 49.2 (b): P4 preselects `plant`. (c): P4 keeps `organization`; drop the validation.

Rules:
- Test first.
- Files ≤ 400 lines; components ≤ 150 lines; functions ≤ 40 lines with ≤ 4 parameters.
- Tokens only. Nothing added or removed beyond the rulings and Asks. No file is deleted.
- These stay as they are: the requests, query keys, payloads (exact DTO fields), If-Match, idempotency keys, the URL keys (`q`, `status`, `sort`) and `includeOrganization=true`.
- Run Vitest from `D:/`, by folder.

## Depends on

- Page 47 (built first or in parallel; whichever builds first adds them):
  - the `ListToolbar` band layout;
  - `RecordStatusBadge` glyph, `ReadOnlyField` "Not set", `ActingPlantField` without ⓘ;
  - `AreaTabs` look;
  - `gateEyebrow: 'Configuration'`;
  - Ask 47.2's `alsoAllowed={canWriteCodes}` and section visibility.
- Shared pieces already built:
  - `PageBand`, `ObjectSearchSelect`, `Section framed` / `titleHidden` / `help`, `CardHelp`;
  - `StackedCell`, `StatusBadge`, `FormPart`, `ExitGlyph`;
  - `useRecordLookup`, `useRecordEditor`, `LifecycleActions`, `useDocumentTitle`.

## Files to change

| # | File | Lines now → est. | Change |
|---|---|---:|---|
| P1 | `src/features/master-data/products/products-page.tsx` | 77 → ~70 | Eyebrow; `alsoAllowed={canWriteCodes}`. `PageBand label="Products scope" summary=…` with `ListToolbar layout="band"`. `Section framed titleHidden title="Products"` with "Add product" and `productListHelp()`. `DataTable` with `productColumns` and `useMediaQuery` (rulings 1–5) |
| P2 | `src/features/master-data/products/product-columns.tsx` (new) | — → ~70 | Wide: Code (mono) · Name (link) · Unit of measure ("Not set") · Available to (`StatusBadge tone="neutral"`) · Status (`RecordStatusBadge`). Stacked: `StackedCell` (ruling 4) |
| P3 | `src/features/master-data/products/product-band.tsx` (new) | — → ~65 | `PageBand label="Product" summary=…`: `ObjectSearchSelect` over `useRecordLookup(PRODUCTS, { status: 'active', sort: 'code', includeOrganization: true })`. The record's own label when it is not offered. Record badge, availability badge, "Products" link with `ExitGlyph` (`useReturnTo` to the list). "Loading product…" (rulings 6, 12) |
| P4 | `src/features/master-data/products/product-form-model.ts` | 56 → ~62 | `availability: ProductAvailability \| ''`: a new draft starts ''. `validateProduct` → `availability: 'Choose who can use the product.'` when '' on create. `productCreateOf` sends the chosen value. `productChangeOf` without `legacyStandardCost` (Ask 49.1); the create body omits it (Ask 49.2, ruling 11) |
| P5 | `src/features/master-data/products/product-form.tsx` | 89 → ~105 | `FormPart`s: Identity (Plant select on create; Name · Code; Unit of measure · Plant / Organization read-only on edit), an untitled Description part, "Available to" (create only; radios unselected, danger border and message on submit), "Legacy values" (edit only; folded disclosure, read-only text "Not set" or the stored decimal). The shared-product line above the buttons for writers. 40 px (rulings 7, 8, 10, 11) |
| P6 | `src/features/master-data/products/product-detail-page.tsx` | 97 → ~95 | h1 "Product" / "Create product"; `useDocumentTitle("HD5502 — HDPE grade A · Product")`. `ProductBand` above (not on /new). `Section framed title="Details"` with `LifecycleActions` in `actions` and `productDetailsHelp({ shared, isNew })`. The `KpiInfo` goes (rulings 1, 6, 7) |
| P7 | `src/features/master-data/products/product-help.ts` (new) | — → ~80 | `productListHelp()`, `productDetailsHelp(…)` → `CardHelpContent`. Today's `PRODUCTS_INFO`, `AVAILABILITY_HINT` and `LEGACY_INFO` words kept inside (rulings 3, 9) |

`legacy-values.tsx` is not changed: the unit form (page 46) and the profile detail (page 53) keep it until their pages decide.

## Tests to write first

**T1 — `src/features/master-data/products/page49-products.test.tsx` (new).**
Fixtures: the three HDPE-TRAIN products as captured; a fourth with `uom: null`.
- `header`: eyebrow "Configuration", h1 "Products", no breadcrumb, no "Add product" in the header.
- `band`: group "Products scope" with the searchbox "Search products" and the comboboxes "Status" ("Active") and "Sort" ("Code (A–Z)"); no visible labels. Phone: one button "Active · Code (A–Z)".
- `card`: "Add product" (href `/master-data/products/new`) and one `About this card: Products` button in the card head; the help holds "Production profiles and plans use the plant's own products.".
- `cells`: Code mono; "This plant only" and "All plants of the organization" as neutral badges (`data-tone="neutral"`); the fourth product's unit reads "Not set".
- `phone`: one column; the first row reads "HD5502 — HDPE grade A", "t", "This plant only".
- `error`: Retry, no empty text.
- `roles`: `manager_approver` sees the list and "Add product" (Ask 47.2); `production_accountant` gets the refusal under the eyebrow.

**T2 — `src/features/master-data/products/page49-product-page.test.tsx` (new).**
- `band`: group "Product" with a combobox reading "HD5502 — HDPE grade A", the badge "Active" with its glyph, the neutral badge "This plant only" and a link "Products" with `[data-exit-glyph]`. h1 "Product"; `document.title` contains "HD5502 — HDPE grade A · Product". No text "Available to:" in the form.
- `details`: a framed "Details" card with "Retire product" in its head and one `About this card: Details` button. Fieldsets Identity and Legacy values (folded). Inputs at 40 px. "Plant" reads "Marun › HDPE plant".
- `organization product`: for `ple1` the read-only field reads "Organization" / "Marun (all plants)". As a writer, the line "Changes apply to every plant of Marun." shows above the buttons; as a reader (retired product), no line.
- `legacy read-only (Ask 49.1)`: opening Legacy values shows "Standard cost (unconfirmed)" as text ("Not set" when null), with no input. Saving a name change PATCHes `{ name }` only, with no `legacyStandardCost`.
- `loading and error`: "Loading product…"; a 500 shows Retry under the band.

**T3 — `src/features/master-data/products/page49-product-new.test.tsx` (new).**
- No band. Fieldsets Identity · (Description) · Available to; no Legacy values part.
- Neither radio is checked. Submitting with name and code marks the part `aria-invalid` with "Choose who can use the product." and posts nothing.
- Choosing "This plant only" and Create posts `availability: 'plant'` and no `legacyStandardCost`. The result dialog is unchanged ("Product created", "View product", "Add another", "Back to Products").

## Existing tests to update

| Test | Change |
|---|---|
| `src/features/master-data/plant-equipment-lists.test.tsx` | "products: the sharing rule moves behind the card ⓘ; availability badges do not wrap" → the sharing rule is in the card help; the badges are neutral `StatusBadge`s (`whitespace-nowrap` kept) |
| `src/features/master-data/plant-equipment-details.test.tsx` | "product: the organization-wide note and the availability rule are behind ⓘ; Available to: stays" → the visible line and the band badge; "Available to:" leaves the form |
| `src/features/master-data/hooks/use-record-editor.test.tsx` | Unchanged (it uses the unit form); run it |
| `src/features/master-data/components/master-data-nav.test.tsx` | Products visible to a manager approver (Ask 47.2) |
| `e2e/personas/admin-02-master-data.spec.ts` (ADM-03b), `e2e/personas/masterdata-1-master-data.spec.ts` (MDA-01c) | "Create product" h1 unchanged. The create journey must choose "This plant only" or "All plants of the organization" before Create (Ask 49.2). `openFromList` waits for the band field or `document.title` instead of h1 = name. A standard-cost entry, if a journey types one, goes (Ask 49.1). Not run on the shared plant without the owner's go |

## Shared pieces reused (no copies)

`PageBand`, `ObjectSearchSelect`, `Section framed` / `titleHidden` / `help`, `CardHelp`, `StackedCell`, `StatusBadge`, `FormPart`, `ExitGlyph`, `ListToolbar` (band layout), `RecordStatusBadge`, `ReadOnlyField`, `ActingPlantField`, `LifecycleActions`, `useRecordEditor`, `useRecordLookup`, `useReturnTo`, `useDocumentTitle`, `useMediaQuery`, `MasterDataLayout`.

## Out of scope — needs the backend, another page or the owner (flagged, not built)

- **Who may change a shared product.** Any master-data writer of any plant of the organization can change an organization product for every plant. The server's rule is unchanged; restricting it to organization administrators would be a backend and access decision (not proposed).
- **The legacy cost on the API** (Ask 49.1): the PATCH still accepts `legacyStandardCost`. The page stops sending it. Removing it from the DTO is a contract change (OpenAPI snapshot) for later.
- **Existing organization products made by the old default** (e.g. `ple1`): left as they are. A plant product to plan with must be created (no data change without the owner).
- **"Where used" links** (profiles, plans, periods): not proposed.
- **Records outside this folder:** `word-changes.md`, `changes-tracker.md`, the `page-order.md` tick.
- **Live captures:** the :8071 preview with the owner's data; no seeding.

## Close

- [ ] Lint, typecheck, build. Unit tests by folder: `master-data/products`, `master-data/components`, `master-data/hooks`, `app/routes`.
- [ ] Screenshots:
  - HDPE-TRAIN admin at 1440 / 1000 / 390, day and night: the list, HD5502, `ple1` (organization product), the new-product form with the availability left unchosen and submitted;
  - reza (Ask 47.2) and sara (refusal) at 1440;
  - the demo plant at 1440 and 390 as its manager.
  - No sideways scroll at 390.
- [ ] Records:

  | Where | Was | Now |
  |---|---|---|
  | Header | breadcrumb, "Products" | eyebrow "Configuration", "Products" |
  | Product title | the product's name as h1, "Back to Products" | h1 "Product", the name in the band field, "Products ↗" |
  | Unit of measure | "—" | "Not set" |
  | Available to (page) | text line with ⓘ | band badge |
  | Organization product | "Plant: Marun › HDPE plant", ⓘ "Changes apply to every plant of the organization." | "Organization: Marun (all plants)", line "Changes apply to every plant of Marun." |
  | Standard cost (unconfirmed) | editable, also on Create | read-only, folded; not on Create |
  | Create: Available to | preselected "All plants of the organization" | none; "Choose who can use the product." |

  - A `changes-tracker.md` entry; a `plans/DECISIONS.md` entry for Asks 49.1 and 49.2; the `page-order.md` tick for page 49.
  - A local commit on `feat/forge-redesign`.
