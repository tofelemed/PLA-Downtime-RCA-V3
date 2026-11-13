# Build tasks — page 26 (Work-order operations, `/master-data/work-orders`)

**Assumes the Recommended answer of every Ask** in `what-goes-what-stays.md`: Ask 1 (a) the operation's text under its number; Ask 2 (a) order and filters as today. With those answers, rulings 1–24 and the SME check (`sme-check.md`) are the build. If the owner answers Ask 1 with (b), drop the description line from tasks W3 and W4 and test T1 "description line"; if Ask 2 is (b) or (c), add the band window first (and the backend sort for (c)) as its own task.

Rules:
- Test first.
- Files ≤ 400 lines (hard stop 500), components ≤ 150 lines, functions ≤ 40 lines, ≤ 4 parameters.
- Tokens only; no hex, no px font sizes.
- Nothing added or removed beyond the rulings and the answered Asks. No file is deleted (`work-order-card.tsx` loses its only caller: listed for the clean-up after the RCA section, which needs the owner's go, as page 16's leftovers).
- No business number in the browser: every value is the server's, formatted only.
- The request, its query key, the URL keys (`assetId`, `eventId`), the import payload (exact DTO fields) and the idempotency key stay as they are.
- Run Vitest from `D:/` (uppercase), by folder.
- Tick each task when its tests pass.

## Depends on

- Shared pieces already built: `PageBand` and `ObjectSearchSelect` (`ux-kit/band`), `Section framed` with `help` (X20), `CardHelp` / `CardHelpContent`, `StackedCell` (X16), `DurationText`, `ExitGlyph`, `DisabledReason`, `listDateTime` (`event-hub/model/list-date.ts`, page 14), `PageGate eyebrow` and the route's `gateEyebrow` (page 9 / UI review 9.17).
- Pages 18–25 (drafted in parallel) use the same eyebrow "Asset reliability"; whichever builds first adds nothing shared beyond the string.
- Page 30 (event page) owns the Repair tab: it receives the table cells of this page (ruling 21) and decides its own panel later.

## Files to change

| # | File | Lines now → est. | Change |
|---|---|---:|---|
| W1 | `src/features/master-data/components/master-data-layout.tsx` | 42 → ~48 | Opt-in `eyebrow?: string`: passed to `PageHeader eyebrow` with `breadcrumbs={false}`; other callers unchanged (ruling 1) |
| W2 | `src/features/master-data/components/master-data-gate.tsx` | 29 → ~33 | Opt-in `eyebrow?: string`: the refusal uses `PageHeader eyebrow` and `breadcrumbs={false}`; words unchanged (ruling 20) |
| W3 | `src/features/master-data/reliability/work-orders/work-order-columns.tsx` (new) | — → ~120 | `workOrderColumns({ format, assetLabel, withStop, wide })`: wide = Work order (mono numbers + muted `description` line when present), Kind, Asset, Actual start, Actual end, Waiting, Stop, Source; stacked = one column with `StackedCell` lines of ruling 13. Dates through `listDateTime({}, opts, now)` (rulings 8–13). `OPERATION_KIND_LABELS` moves here unchanged |
| W4 | `src/features/master-data/reliability/work-orders/work-order-table.tsx` | 48 → ~45 | Uses `workOrderColumns` with `useMediaQuery('(min-width: 640px)')`; `empty` from a new `emptyOf({ writer, assetId, eventId })` (ruling 14); caption and props unchanged; `onStopPage` still drops the Stop column |
| W5 | `src/features/master-data/reliability/work-orders/work-order-empty.ts` (new) | — → ~25 | `emptyOf(...)` → the four texts of ruling 14 |
| W6 | `src/features/master-data/reliability/work-orders/work-order-band.tsx` (new; replaces the use of `work-order-filters.tsx`) | — → ~60 | `PageBand label="Operations scope"`: `ObjectSearchSelect mode="single" label="Asset" allLabel="Every asset" widthClass="w-80"` from `useAssetLookup().assets` ("CODE — Name"); with `eventId` the "Operations of one stop" status line (link with `ExitGlyph`) and ghost "Show every stop" (rulings 2–4). `work-order-filters.tsx` keeps its file and loses its caller (clean-up list) |
| W7 | `src/features/master-data/reliability/work-orders/work-order-help.ts` (new) | — → ~90 | `operationsHelp()` and `importHelp()` → `CardHelpContent` with the parts of `sample.html`; titles "About work-order operations", "About the CMMS import"; today's `OPERATIONS_INFO` word for word; `IMPORT_INFO` with "upsert" in words (ruling 7) |
| W8 | `src/features/master-data/reliability/work-orders/work-orders-page.tsx` | 64 → ~70 | `MasterDataLayout eyebrow="Asset reliability"`; `WorkOrderBand` above; two `Section framed` cards ("Operations" with `operationsHelp()`, "Import the CMMS export" with `importHelp()`); `WorkOrderTable` gets `writer` for the empty text; `WORK_ORDERS_LOOK` kept; `KpiInfo` and `WorkOrderCard` imports go |
| W9 | `src/features/master-data/reliability/shared/rows-import-panel.tsx` | 93 → ~100 | Refusal title "The import was refused; nothing was stored" (ruling 18); `DisabledReason` "Paste the rows first." on Check and Import while the box is empty, `aria-describedby` on both; Import reads "Importing…" while pending (ruling 17). Only caller: this page |
| W10 | `src/app/routes/administration.tsx` | 131 → ~132 | The work-orders route gets `gateEyebrow: 'Asset reliability'` (the route keeps `canReachMasterData`) (ruling 20) |
| W11 | `src/features/master-data/reliability/work-orders/repair-evidence-panel.tsx` | 56 → 56 | No change; it receives W3/W4 through `WorkOrderTable` (ruling 21) |

Every touched file stays under 150 lines.

## Tests to write first

T1 — `src/features/master-data/reliability/work-orders/page26-work-orders.test.tsx` (new; set up like `work-orders-page.test.tsx`: `actAs`, `stubV2Fetch`, `listPage`; fixtures: the HDPE-TRAIN-like operation `WO-EXT1-20261017-01 / 0010` with `description: 'Replace drive coupling'`, one with `waitingSeconds: 2700` and `waitingReason: 'Permit to work'`, one with `endedAt: null`, one with `eventId: null`, one `kind: 'other'`; the asset lookup stubbed with two active assets)
- `header`: the eyebrow "Asset reliability" above the h1 "Work-order operations"; no breadcrumb navigation; document title "Asset reliability · Work-order operations".
- `band before the cards`: a group "Operations scope" precedes the heading "Operations"; it holds a combobox named "Asset" reading "Every asset"; no visible label "Asset" (`queryByText('Asset', { selector: 'label' })` is null); choosing "EXT1-Main — Main drive and gearbox" sets `assetId` in the URL and the request's `assetIds`.
- `stop scope`: at `?eventId=e1` the band shows "Operations of one stop" with a link to `/events/e1?tab=repair` carrying the exit glyph (`[data-exit-glyph]`) and a button "Show every stop" that removes `eventId`.
- `one help button per card`: exactly two `/^About this card: /` buttons, "About this card: Operations" and "About this card: Import the CMMS export" (writer); no `About work-order operations` toggletip button of `KpiInfo`; the dialogs' titles are "About work-order operations" and "About the CMMS import"; the operations help contains today's sentence "Maintenance operations from the CMMS, linked to the stops they repaired." and "Mean active repair time (MTTR)"; neither help contains "upsert" or "server".
- `wide row`: column headers Work order · Kind · Asset · Actual start · Actual end · Waiting · Stop · Source; the first row's Work order cell has the numbers in an element with the mono class and "Replace drive coupling" under them; Actual start "17 Oct 08:10" (plant zone Asia/Tehran fixture, current year), no "2026-10-17"; Waiting "45 min · Permit to work" with a `title` of exact seconds; Stop a link named "Open the stop" with text "Open"; the `eventId: null` row reads "Not linked"; the open row reads "Still running".
- `description line`: a row with `description: null` shows the numbers alone, no empty line.
- `phone rows`: with `matchMedia('(min-width: 640px)')` false the table has one column; the first row's `StackedCell` reads the numbers · "Repair", "Replace drive coupling", the asset, "17 Oct 08:10 – 08:40", "CMMS", and a link "Open the stop"; the running row reads "… – Still running"; no Waiting line on a row without waiting.
- `empty texts`: writer, no filter → "Import the CMMS export to record active repair time."; `actAs('TenantAdmin')` → "No operations imported yet." and no import card; with `assetId` → "No operations on this asset."; with `eventId` → "No operations linked to this stop."; a 500 → the error with "Retry" and none of these texts.
- `import disabled reason`: as `reliability_engineer`, Check and Import are disabled and described by "Paste the rows first."; after typing rows both are enabled and the reason is gone.
- `refusal title`: a 422 `WORK_ORDER_IMPORT_INVALID` → alert "The import was refused; nothing was stored" and the row problem "Row 2: …"; the pasted rows stay; no text "server".
- `roles`: `actAs('production_accountant')` and `actAs('quality_approver')` → the refusal "Your roles in this plant do not include Work-order operations." with the eyebrow "Asset reliability"; `actAs('manager_approver')` → list and import; `actAs('TenantAdmin')` → list, no import.

T2 — `src/features/master-data/reliability/work-orders/work-order-empty.test.ts` (new)
- `emptyOf` returns the four texts of ruling 14 in priority stop → asset → writer → reader.

T3 — `src/features/master-data/reliability/work-orders/work-order-help.test.ts` (new)
- `parts in order`: operations: What it shows, Columns, Where the operations count, Filters, When values are missing; import: What it does, Check and Import, Times, After the import.
- `words`: `OPERATIONS_INFO` verbatim; the import part says "replaces the stored operation with the same work-order and operation numbers, or adds it"; no "upsert", "server", "payload".

T4 — `src/features/master-data/components/master-data-layout.test.tsx` (new or extend `master-data-nav.test.tsx`)
- With `eyebrow` the header shows it and no breadcrumb; without it the header is unchanged (one other master-data page rendered as a control).

T5 — `src/app/routes/route-gates.test.tsx` (extend)
- An operator at `/master-data/work-orders` gets the gate with the eyebrow "Asset reliability", one heading "Work-order operations", no breadcrumb (the page 9 test pattern).

T6 — `src/features/master-data/reliability/shared/row-import.test.ts` (extend) or a new `rows-import-panel.test.tsx`
- Disabled reason and "Importing…" while pending; refusal title words.

## Existing tests to update

| Test | Change |
|---|---|
| `src/features/master-data/reliability/work-orders/work-orders-page.test.tsx` | Test 1: the table cell reads "4000123 / 0020" inside the mono element (still `getByText('4000123 / 0020')`); `getByText(/Seal kit from store/)` still matches ("30 min · Seal kit from store"). Test 2: `About work-order operations` → `About this card: Operations`; `About the CMMS import` → `About this card: Import the CMMS export`; the heading "Operations" assertion stays; the "no explanatory paragraphs" assertions stay. Tests 3–5 (Repair panel) unchanged; run them |
| `src/features/master-data/components/master-data-nav.test.tsx` | Unchanged (single-page entry has no link row); run it |
| `src/features/master-data/master-data-round3.test.ts` | Unchanged (`WORK_ORDER_CSV_COLUMNS`); run it |
| `src/features/event-hub/components/event-detail-tabs.test.tsx` | Unchanged (it mocks the Repair panel); run it |
| `src/api/v2/queries/reliability-queries.test.tsx` | Unchanged (request shape); run it |
| `e2e/personas/reliability-refusals.spec.ts` (line 73) | Unchanged (sidebar link name); not run on the shared plant without the owner's go |

## Shared pieces reused (no copies)

`PageBand`, `ObjectSearchSelect`, `Section framed` + `help`, `CardHelp`, `StackedCell`, `DurationText`, `ExitGlyph`, `DisabledReason`, `listDateTime`, `useMediaQuery`, `useAssetLookup`, `useReliabilityFormat` (timezone and digits), `DataTable` (report look, own empty), `RowsImportPanel`, `MasterDataLayout` / `MasterDataGate`, `PageGate`.

Shared changes, said once (owner rule "change everywhere and say so"):
- `MasterDataLayout` and `MasterDataGate`: opt-in `eyebrow`; no other caller passes it.
- `WorkOrderTable`: new cells and phone rows also on every stop's Repair tab (page 30).
- `RowsImportPanel`: disabled reason, "Importing…", refusal words; this page is its only caller.

## Out of scope — needs the backend, another page or the owner (flagged, not built)

- **Newest first** (Ask 2): the list's keyset runs on `startedAt` ascending with no sort option (`work-order-operations-v2.service.ts`); a `sort=-startedAt` option is a backend change with an OpenAPI snapshot update.
- **A time window in the band** (Ask 2 (b)): the server already accepts `from` / `to` (overlap); adding the fields is a capability the owner has to approve.
- **Naming the stop** in "Operations of one stop" and in each row: the view carries only `eventId`; a stop label (start and unit) needs a server field or one extra request per page.
- **Who may read the page**: production engineers and accountants are refused although every role sees one stop's operations on its Repair tab; widening the gate is a product decision (not proposed).
- **The Repair tab's own ⓘ and facts**: page 30.
- **Clean-up after the RCA section** (owner's go): `work-order-card.tsx`, `work-order-filters.tsx` and `asset-select.tsx` (if no caller remains) lose their callers.
- **Records outside this folder** at the records step: `word-changes.md`, `changes-tracker.md`, the `page-order.md` tick.
- **Live captures and plant e2e**: on the :8071 preview with the owner's existing data; no seeding and no full-plant e2e without the owner's go (CLAUDE.md).

## Close

- [ ] Lint, typecheck, build. Unit tests by folder: `master-data/reliability`, `master-data/components`, `app/routes`, `event-hub/components` (event-detail-tabs), `ux-kit/band`, `ux-kit/data-table`.
- [ ] Screenshots on the :8071 preview, HDPE-TRAIN: admin at 1440 / 1000 / 390, day and night; reza, farid (list + import), sara, leila, neda, omid (refusal) at 1440; the two help dialogs; `?eventId=` from the stop's Repair tab; the empty state as TenantAdmin if a persona holds it; the stop's Repair tab at 1440 and 390 (shared table). The demo plant (Demo Org › HDPE, computed) at 1440 and 390 as a work-order writer: the page does not depend on the accounting mode, so it must read the same. No sideways scroll at 390.
- [ ] Records:

  | Where | Was | Now |
  |---|---|---|
  | Header | "Work-order operations" | eyebrow "Asset reliability", title "Work-order operations" |
  | Filter | label "Asset" over a select | unlabelled search field "Every asset" in the band |
  | Help | ⓘ "About work-order operations", ⓘ "About the CMMS import" | "?" "About this card: Operations", "About this card: Import the CMMS export" |
  | Help words | "Rows upsert on work order + operation; …" | "A row replaces the stored operation with the same work-order and operation numbers, or adds it; …" |
  | Column | "Work order / operation" | "Work order" (numbers, then the operation's text) |
  | Dates | "2026-10-17 08:10" | "17 Oct 08:10" |
  | Waiting | "30 min — Seal kit from store" | "30 min · Seal kit from store" |
  | Stop | "Open the stop" | "Open ↗" (named "Open the stop") |
  | Empty | "Import the CMMS export to record active repair time." for everyone | by reader and filter (four texts) |
  | Import buttons | disabled, no reason | "Paste the rows first." |
  | Import refusal | "The server refused the import; nothing was stored" | "The import was refused; nothing was stored" |
  | Refusal page | title only | eyebrow + title |
  - A `changes-tracker.md` entry; the `page-order.md` tick for page 26.
  - A local commit on `feat/forge-redesign`.
