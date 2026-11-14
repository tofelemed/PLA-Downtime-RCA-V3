# Page 49 — Products: what goes, what stays

Routes: `/master-data/products`, `/master-data/products/:productId`, `/master-data/products/new`.

Proposal, 14 Nov 2026. **Propose and STOP** (plan.md D23): every owner-level choice is an **Ask** with a Recommended answer (list at the end); my own layout and wording calls are **Rulings**. Nothing is built.

- Sample: `sample.html`, with:
  - `?view=list | product | shared | new` (default `list`; `shared` is the organization-wide product);
  - `&w=390`, `&theme=night`;
  - `&role=reza | sara` (admin by default);
  - `&state=empty | error`, `&help=list | details`.
- SME & functional check: `sme-check.md` (pla-sme). Build list: `build-tasks.md`.
- This page follows page 47 for everything the master-data pages share: header, tab row, list band, object band, framed cards, "Not set", 40 px forms. Those rulings are not repeated here, only applied and cited.

Figures:
- HDPE-TRAIN's three products as the before captures show them (`evidence/pages/49-products/before/1440-day.png`, `product/before/1440-day.png`):
  - "HD5502 · HDPE grade A · t · This plant only", description "Planned and measured grade of the production day";
  - "TRAIN-B · HDPE grade B · t · This plant only";
  - "ple1 · ple · t · All plants of the organization".
- No standard cost is on screen in the captures; the sample's "Not set" follows the code.
- The demo plant's manager is refused (`evidence/pages-demo/49-products/before-demo/`). Nothing here depends on the accounting mode.

No figure was read from the app or the API for this proposal.

## What is there today (code)

Code:
- `src/features/master-data/products/products-page.tsx` (`useColumns`, `PRODUCTS_INFO`), `product-detail-page.tsx` (`ProductEditor`, `BACK`), `product-form.tsx` (`AvailabilityField`, `AVAILABILITY_HINT`), `product-form-model.ts`;
- shared: `components/legacy-values.tsx` (also the unit form and the profile detail), `lifecycle-actions.tsx`, `acting-plant-field.tsx`, `text-field.tsx`, `form-actions.tsx`, `list-toolbar.tsx`, `record-list-card.tsx`, `record-status-badge.tsx`, `master-data-layout.tsx`; `ux-kit/labels/master-data-labels.ts` (`PRODUCT_AVAILABILITY_LABELS`); `hooks/use-record-editor.ts` (result dialog, unsaved-changes guard);
- gates: the route takes `canReachMasterData`; the pages take `canManageMasterData`; writes `useMasterDataWriter` (`canWriteCodes`).

Server: `v2/products/products-v2.controller.ts`.
- **Reads:** the list is keyset, 20 per page, `includeOrganization=true` (organization products plus this plant's), `q` / `status` / `sort`. A single read adds `legacyStandardCost`.
- **Writes:** `MASTER_DATA_WRITERS` (`master_data_admin`, `manager_approver`). The availability is set on create only (`ProductChangeBody` has no `availability`).
- **Code:** unique across the organization's products.
- **Use in accounting:**
  - production profiles, rates, plans, plan products (slices), stream runs and period product slices name products;
  - only a product kept to this plant can be used in a production profile or plan (the hint and the ⓘ say so);
  - the legacy standard cost is not read by any calculation (DECISIONS 2026-10-09 "3.4 Legacy fields": "unconfirmed legacy cost, D08 Q3"). Valuation uses the valuation rates on Profiles & rates (SME V1).

### Products list (`/master-data/products`)

| Region | Controls and content |
|---|---|
| Header | Breadcrumb "Plant & equipment › Products", h1 "Products", "Add product" (primary, writers) |
| Area tab row | Production units · Assets · Products · Plant hierarchy · Plant flow |
| Card "Products" (`RecordListCard`, ⓘ) | ⓘ "Products belong to the organization and are shared by its plants, unless kept to one plant. Production profiles and plans use the plant's own products." Filter row, labels stacked above 36 px controls: "Search" ("Search products…", `?q=`), "Status" (Active · Retired · Active and retired), "Sort" (Code (A–Z) · Name (A–Z) · Newest first) |
| Table "Products" | Code · Name (link, prefetch) · Unit of measure ("—" when empty) · Available to (outline badge "This plant only" / "All plants of the organization") · Status (only with "Active and retired"). 20 per keyset page; a row opens the product. Empty "No products" with "No product matches the search." or "No product with this status yet."; loading; error with Retry |

### Product page (`/master-data/products/:productId`)

| Region | Controls and content |
|---|---|
| Header | "Back to Products", breadcrumb "Plant & equipment › Products › HDPE grade A", h1 the product's name with the Active / Retired badge. "Retire product" (outline, writers; confirm "Retire HDPE grade A?" with "Profiles, plans and periods keep this product; it can no longer be chosen for new records." and, for an organization product, "… in any plant of the organization") or "Restore product" |
| Area tab row | Products highlighted |
| Section "Details" (unframed h2) | For an organization product, ⓘ "Changes apply to every plant of the organization." beside the heading.<br>"Plant: Marun › HDPE plant" (text, also on organization products). Name* · Code* ("Unique across the organization's products."). Unit of measure (placeholder "e.g. t"). Description (three rows).<br>"Available to: This plant only" with ⓘ ("Only this plant sees the product; it can be used in production profiles and plans." or "Every plant of the organization sees this product. Production profiles and plans need a product of their own plant.").<br>Collapsible h3 "Legacy values" with ⓘ ("Kept from the previous version; calculations do not use them. Rates and ideal times come from production profiles."), holding "Standard cost (unconfirmed)" (decimal input, editable, no currency).<br>"Save changes" (disabled with "No changes to save.") · "Cancel" (to the list). A retired product shows its values as text |
| Loading, error | h1 "Product"; skeleton; the friendly error with Retry |
| Saving | Toast "Product updated successfully"; refusal as the red alert with the fields marked; unsaved-changes guard |

### New product (`/master-data/products/new`)

| Region | Controls and content |
|---|---|
| Header | Back button, breadcrumb, h1 "Create product" |
| Form | "Plant" select (grouped by organization, ⓘ "The record is created in this plant, the one selected in the header."; a switch asks first). Name* · Code*. Unit of measure. Description.<br>"Available to" radios, preselected "All plants of the organization" with the two hints.<br>"Legacy values" (Standard cost (unconfirmed)).<br>"Create" · "Cancel" |
| After Create | Result dialog: "Product created", "HDPE grade A (HD5502)", "It is saved and can be chosen in other records now.", then View product · Add another · Back to Products · Next: the next setup page |

### By role (code read; the before captures confirm the six personas on the list)

- **admin (SuperAdmin), bahram (master_data_admin), TenantAdmin:** list, page and create; edit; retire / restore; the legacy cost editable.
- **reza (manager_approver):** "No access · Your roles in this plant do not include Products." (`role-reza.png`), although the server lets him write products. Same as Ask 47.2.
- **sara, leila, farid, neda:** the same refusal (the route gate passes analysis roles).
- **omid:** the same refusal (the route gate passes him because he writes the standby log).
- **Everybody** picks products elsewhere (profiles, plans, periods, events), from the same list.
- **Money:** the legacy standard cost is a money value, on a page operators cannot open.
- **Demo plant:** its manager is refused (`before-demo/1440-day.png`).

### Items hidden today

- Which products a production profile or plan can use: only "This plant only" products. It is said behind two ⓘ, never on the row.
- That the availability cannot be changed after create (the edit form shows it as text; nothing says why).
- The legacy cost's currency (not recorded).
- Where a product is used (profiles, plans, periods): no link (not proposed).

### Repetitive text

- "Products" thrice on the list: breadcrumb, h1, card. The product name thrice on its page: breadcrumb, h1, back target.
- "Available to" as the column, the form's text line and the ⓘ label.
- "Plant: Marun › HDPE plant" on an organization product, which belongs to the organization, not the plant.
- Labels "Search", "Status", "Sort" over controls named by their values.

### Defects found while reading

1. A new product starts as "All plants of the organization", the one choice that production profiles and plans cannot use. It cannot be changed after Create (Ask 49.2).
2. The legacy standard cost is editable, has no currency and is read by no calculation. It sits next to the valuation rates that are used (Ask 49.1).
3. An organization product's page reads "Plant: Marun › HDPE plant".
4. The warning "Changes apply to every plant of the organization." is hidden behind an ⓘ (pla-sme invariant 20: warnings stay on screen).
5. Four ⓘ toggletips (card, Details, Available to, Legacy values) plus the plant ⓘ on create (D10).
6. The phone view: the table scrolls sideways and "Available to" is cut off (`before/390-day.png`). The tab row wraps.
7. Unit of measure "—" when empty.
8. The refusal page carries a breadcrumb and no eyebrow.

## What goes

| # | Thing | Where its content goes |
|---|---|---|
| 1 | Breadcrumbs, "Back to Products" | The object band's "Products ↗"; Cancel and the tab row on the create page (page 47 rulings 1, 10, 18) |
| 2 | The labels over the list controls | The band, controls named by their values (page 47 ruling 4) |
| 3 | The h1 holding the product's name | The band's product field; h1 "Product"; browser tab "HD5502 — HDPE grade A · Product" |
| 4 | Five ⓘ | One help button per card (rulings 5, 9); the shared-product warning becomes a visible line (ruling 8) |
| 5 | "Available to:" text line on the product page | The band's neutral badge (ruling 6) |

## What moves or changes look

| # | Thing | From → to |
|---|---|---|
| 6 | Header | Breadcrumb + title → eyebrow "Configuration" + title (page 47 ruling 1) |
| 7 | List filters | Labelled row inside the card → the band (ruling 2) |
| 8 | List card | `RecordListCard` with ⓘ → framed titleless card, "Add product" and one help in its head (ruling 3) |
| 9 | Available to | Outline badge → one neutral `StatusBadge` (ruling 4) |
| 10 | Product page | h1 name + header buttons → object band (product field, record badge, availability badge, "Products ↗") (ruling 6) |
| 11 | Details | Unframed section → framed card, titled parts, 40 px; Retire in its head (ruling 7) |
| 12 | Organization product | "Plant: Marun › HDPE plant" and a hidden ⓘ → "Organization: Marun (all plants)" and a visible line "Changes apply to every plant of Marun." (ruling 8) |
| 13 | Legacy values | Nested collapsible h3 with ⓘ, editable → a folded part at the end of the form, read-only (Ask 49.1, ruling 10) |
| 14 | Create: Available to | Preselected "All plants of the organization" → no preselection, a required choice (Ask 49.2, ruling 11) |
| 15 | Phones | Sideways table → stacked rows (ruling 4) |

## What stays

- The three routes, the sidebar entry and tab row, the gates (apart from Asks 47.2 and 47.4), `useMasterDataWriter`.
- The URL keys `q`, `status`, `sort`; `includeOrganization=true`; keyset pages of 20; the pager; row opening and prefetch.
- Every column and value. The availability words "This plant only" and "All plants of the organization", and their two hints on create (they describe the choices).
- Every form field, id, required marker, validation (`optionalDecimal` on the standard cost stays for any typed value with Ask 49.1 (b)), the payloads (exact DTO fields; `availability` on create only), If-Match, idempotency keys, the toasts, the red refusal alert, the result dialog and its links, the unsaved-changes guard.
- Retire / Restore with their confirmations and both retire notes.
- `LegacyValues` on the unit form (page 46) and the profile detail (page 53): they decide their own legacy fields. Only the product's part changes here.
- Sizes and density. Test ids `products-card`, `record-list-count` (where used) and the form's accessible names "Create product" / "Edit product".

## Asks for the owner (Recommended answers marked)

1. **Ask 49.1 (owner): A product carries "Standard cost (unconfirmed)", a value kept from the previous version. No calculation reads it, it has no currency, and master-data writers can still change it, next to the valuation rates on Profiles & rates that the calculations do use. What should the product page do with it?**
   - Options:
     - (a) show it read-only, folded at the end of the form, "Not set" when empty, and no longer typed on Create. The help says the calculations do not use it, its currency was never recorded, and valuation rates live on Profiles & rates;
     - (b) keep it editable, as today;
     - (c) hide it.
   - **Recommended: (a).**
   - Why:
     - A money figure that changes nothing should not be maintained beside the one that does (pla-sme invariant 13 and R4 spirit: finance inputs belong to finance pages, SME V1).
     - The value stays visible as recorded history (nothing removed). D08 Q3 left it "unconfirmed".
   - Cost if wrong: an administrator who wants to correct a legacy value can no longer do it from the app. The API still accepts it.
2. **Ask 49.2 (owner): A new product starts as "All plants of the organization". Production profiles and plans cannot use such a product, and the choice cannot be changed after Create. So a product made with the default cannot be planned, and must be recreated. What should Create start with?**
   - Options:
     - (a) no preselection: the person chooses, and Create says "Choose who can use the product." until they do;
     - (b) preselect "This plant only";
     - (c) as today, "All plants of the organization".
   - **Recommended: (a).**
   - Why:
     - The choice is permanent and decides whether the product can enter the plant's accounting (profiles, plans, periods).
     - A permanent, consequential choice should be made on purpose, not by default. CLAUDE.md: no defaults that decide business outcomes.
     - (b) would suit HDPE-TRAIN today, but would quietly favour one plant in a multi-plant organization.
   - Cost if wrong: one more click per new product.

Ask 47.2 (manager approvers open and edit Products) and Ask 47.4 (sidebar entry target) are answered once on page 47 and apply here.

## Rulings

1. **Ruling: the header follows page 47 ruling 1: the eyebrow "Configuration" and "Products", "Product" or "Create product". The product page's browser tab reads "HD5502 — HDPE grade A · Product". The refusal pages carry the eyebrow.** — Owner header rule. — Cost if wrong: one word; the e2e wait for h1 = the product's name changes (build-tasks).
2. **Ruling: the list gets the band of page 47 ruling 4 without the unit field (`PageBand label="Products scope"`): "Search products" (`w-72`), Status (`w-48`), Sort (`w-40`), unlabelled. Below 640 px it is one summary button, "Active · Code (A–Z)".** — Shared `ListToolbar` band layout. — Cost if wrong: labels back.
3. **Ruling: the list is one framed titleless card ("Products" for screen readers). Its head holds "Add product" (primary, writers) and the help button.**
   - The help, "About the product list" (eyebrow "Products"), holds:
     - What it shows: the organization's shared products and this plant's own, today's ⓘ sentence word for word;
     - Columns:
       - Unit of measure: as recorded;
       - Available to: "This plant only" products can be used in production profiles and plans; "All plants of the organization" products are seen by every plant and cannot be used there;
       - Status;
     - Filters;
     - Who may change products: master-data administrators, and manager approvers with Ask 47.2.

   — X20; D10; hidden item. — Cost if wrong: one heading.
4. **Ruling: the columns keep their order and headings:**
   - Code in monospace; Name the link;
   - Unit of measure, "Not set" when empty;
   - Available to as one neutral `StatusBadge` (classification);
   - Status (with "Active and retired") as the shared record badge with its glyph.

   Below 640 px each product stacks:
   - "HD5502 — HDPE grade A" (strong, the link);
   - "t" and the availability badge;
   - the status badge when both statuses are listed.

   No sideways scroll at 390. — §8, §13 rule 6; X16; defects 6, 7. — Cost if wrong: looks only.
5. **Ruling: the list's empty texts stay ("No product matches the search." / "No product with this status yet."); a failed request shows the error and Retry, never the empty text.** — §13 rule 12. — Cost if wrong: none.
6. **Ruling: the product page gets an object band (`PageBand label="Product"`):**
   - the product field first: `ObjectSearchSelect` single over the active products of the organization and the plant (`includeOrganization`), reading "HD5502 — HDPE grade A". Choosing one opens its page. A retired product's own name shows;
   - then the record badge, and the availability as one neutral badge ("This plant only" / "All plants of the organization");
   - at the far end "Products ↗" (flat), back to the list as left;
   - below 640 px one summary button, "HD5502 — HDPE grade A · Active · This plant only".

   The form's "Available to:" line and its ⓘ go. Their hint moves into the help. — Owner object-page rule; page 47 ruling 10; each fact once. — Cost if wrong: the name back in the h1.
7. **Ruling: "Details" becomes a framed report card.**
   - Head: "Retire product" (outline, writers; confirmation and both notes unchanged) or "Restore product", then the help.
   - Titled parts at 40 px:
     - **Identity:** Name* · Code* ("Unique across the organization's products."); Unit of measure (placeholder "e.g. t") · Plant or Organization (read-only, ruling 8);
     - an untitled Description part;
     - **Legacy values:** folded (ruling 10).
   - At the foot "Save changes" (one primary, "No changes to save.") and "Cancel" (back to the list).

   — X20; brief form rule; page 47 ruling 11. — Cost if wrong: Retire back in the header.
8. **Ruling: an organization product reads "Organization: Marun (all plants)" instead of "Plant: Marun › HDPE plant". For writers, a visible line above the buttons says "Changes apply to every plant of Marun." (was an ⓘ). A plant product keeps "Plant: Marun › HDPE plant".** — pla-sme invariant 20 (warnings stay on screen); defects 3, 4. The words name what the server does; the rule itself (any master-data writer of any plant may change a shared product) is unchanged and flagged for the owner in build-tasks. — Cost if wrong: one line.
9. **Ruling: the product help, "About products" (eyebrow "Product"), holds:**
   - What a product is: a grade the plant makes, named in production profiles, rates, plans and periods;
   - Available to: set when the product is created and never changed afterwards. Only "This plant only" products can be used in production profiles and plans; "All plants of the organization" products are shared and seen by every plant. Both hints are kept word for word;
   - Fields: the code is unique across the organization's products; the unit of measure is recorded as text;
   - Legacy values: kept from the previous version; calculations do not use them. Rates and ideal times come from production profiles, and money values from the valuation rates on Profiles & rates. The standard cost's currency was never recorded;
   - Retiring: profiles, plans and periods keep the product; it can no longer be chosen for new records (in any plant of the organization, for a shared product).

   No "server" or code names. — D10; pla-sme M4, M2. — Cost if wrong: a longer dialog.
10. **Ruling (with Ask 49.1 (a)): "Legacy values" becomes the form's last part, folded by default, holding "Standard cost (unconfirmed)" as read-only text ("Not set" when empty, else the stored decimal as sent, with no currency added). Its ⓘ goes into the help. The create form has no legacy part (a new product has no legacy value).** — Ask 49.1; brief (no nested decorative frames: a `FormPart` with a disclosure instead of a nested `Section`). `LegacyValues` keeps its look for the unit form and the profile detail until their own pages decide. — Cost if wrong: see Ask 49.1.
11. **Ruling (with Ask 49.2 (a)): on Create, "Available to" is a titled part with its two radios and hints, none preselected.**
    - Until one is chosen, "Create" stays enabled and a submit marks the part with the danger border and "Choose who can use the product."; the shared validation shows the message, so the button never sits dead.
    - "Plant" is the first field of Identity (`ActingPlantField`, its ⓘ moved into the help).

    — Ask 49.2; X24 (invalid fields get the danger border); page 47 ruling 18. — Cost if wrong: see Ask 49.2.
12. **Ruling: the product page shows "Loading product…" in the band's field and the skeleton under it; a failed read shows the error with Retry under the band; the h1 stays "Product".** — §13 rule 12. — Cost if wrong: none.
13. **Ruling: no "where used" link, no stock or unit conversions, no new filter: nothing added.** — Owner rule. — Cost if wrong: none.
14. **Ruling: the page header gains no item.** — Brief note (page 33.5). — Cost if wrong: none.
