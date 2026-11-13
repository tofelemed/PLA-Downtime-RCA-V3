# Build tasks — page 18 (RCA Analysis list, `/rca`)

**This list assumes the Recommended answer of every Ask in `what-goes-what-stays.md`:**
- Ask 1: the name "RCA analysis".
- Ask 2: tab order and default unchanged.
- Ask 3: priority is one neutral badge, Closure review is warning.
- Ask 4: the action-progress cell links `/rca/:id/actions`.

If the owner answers otherwise, drop or change the tasks marked with that Ask. Rulings 1–25 apply as written. SME check: `sme-check.md`. Build nothing before the owner's go.

Rules:
- Test first.
- Sizes: files ≤ 400 lines (hard stop 500), components ≤ 150 lines, functions ≤ 40 lines, ≤ 4 parameters.
- Tokens only: no hex, no px font sizes.
- Nothing added or removed beyond the rulings and Asks. No file is deleted. `RcaCard` is not changed.
- No business number in the browser. The counts, rows, order and action counts are the server's, formatted only.
- Every request, query key and URL parameter stays: `q`, `status`, `priority`, `due`, `open`, `causeCodeId`, `tab`, `mine`, `overdue`, `unitId`, and the operator's `status`. Recommended adds `unitId` to the URL under the same name.
- Run Vitest from `D:/` (uppercase), by folder: `src/features/rca`, then `src/features/ux-kit`, then `src/features/auth`.
- Tick each task when its tests pass.

## Depends on (built, reuse, never copy)

- X20 `Section framed titleHidden help titleAside` (`ux-kit/page-layout/section.tsx`).
- `PageBand` with `summary` and `second` (X2, X18; `ux-kit/band/`).
- `PageFootStrip`.
- `BandSelect` (`pla-analytics/components/band-select.tsx`, `widthClass`).
- `CardHelp` and `CardHelpContent`.
- `StackedCell` (X16) with `useMediaQuery('(min-width: 640px)')`, as `downtime-analysis/components/reason-table.tsx`.
- `DataTable` with `onRowClick`, `rowsHaveLink`, `rowLabel`.
- `StatusBadge` with `toneIcon` (`ux-kit/status-tone.ts`).
- `formatShortDate` and `formatShortDateTime` (`lib/dates/short-date.ts`), and the year rule of `event-hub/model/list-date.ts`.
- `DebouncedSearchInput`.
- `ReadOnlyHint`.
- `useUnsavedChangesGuard`: not used here.

## Files to change

| File | Lines now → est. | Change |
|---|---:|---|
| `src/features/auth/navigation-items.ts` | 1 line | **Ask 1:** `name: 'RCA analysis'` (h1, sidebar, tab title, back links through `pageNameOf('/rca')`) |
| `src/features/ux-kit/page-layout/tab-link-class.ts` (new) | — → ~15 | `tabLinkClass(current: boolean)`: the class string of `AnalysisPageNav`'s links, word for word (ruling 2) |
| `src/features/analysis-navigation/analysis-page-nav.tsx` | 37 → 36 | Reads `tabLinkClass`. No visual change (existing snapshot and page tests stay green) |
| `src/features/rca/pages/rca-list-tabs.tsx` (new) | — → ~45 | `RcaListTabs({ current })`: `nav aria-label="RCA analysis tabs"`, three `Link`s (`/rca`, `/rca?tab=actions`, `/rca?tab=recommended`) with `aria-current`, test ids `tab-cases`, `tab-action-queue`, `tab-recommended`, `useSelectedInView`, one line that scrolls sideways under 640 px (ruling 2, Ask 2) |
| `src/features/rca/pages/rca-list-page.tsx` | 119 → ~115 | `PageHeader eyebrow="Asset reliability" title={pageNameOf('/rca')}` with no actions or meta (ruling 1). `RcaListTabs` instead of shadcn `Tabs`. Per tab: band, framed card, foot strip (rulings 6, 8, 19). The Actions tab link carries `paramsFromActionFilters(DEFAULT_ACTION_FILTERS)`, as today's `setTab`. Legacy redirect and the screen choice unchanged |
| `src/features/rca/pages/list-band-end.tsx` (new) | — → ~30 | `ListBandEnd()`: `new-case` primary link with + icon for `canWriteRca`, `ReadOnlyHint` otherwise (renders only for viewer roles) (ruling 6) |
| `src/features/rca/pages/case-filters-bar.tsx` | 69 → ~85 | `PageBand label="Investigation filters" summary? second={{ label: 'Filters', summary, content }}`. Line 1: `DebouncedSearchInput label="Search investigation titles" placeholder="Search titles"` (no visible "Search"), `end={<ListBandEnd/>}`. Line 2: four `BandSelect`s (`case-status`, `case-priority`, `case-due`, `case-open`; `widthClass="sm:w-44"`; accessible names "Status", "Priority", "Target date", "Open or closed"), then `CauseCodeFilterChip` when set. `data-testid="case-filters"` on line 2's group (ruling 3) |
| `src/features/rca/model/list-band-summary.ts` (new) | — → ~40 | `caseFilterSummary(filters, causeText?)` → "All statuses · All priorities · Any target date · Open and closed" (+ cause). `actionFilterSummary(filters, unitName)` → "Mine · All units · All statuses" (+ "Overdue"). `unitSummary(unitId, unitName)` → "All units" or the unit name. Words from the options' labels, no copy (rulings 3–5) |
| `src/features/rca/pages/case-summary.tsx` | 78 → ~82 | Chip words "All: n", "<Status>: n", "Overdue: n", "Open critical: n", "No status: n". `StatusBadge`-look chip with `toneIcon` for toned chips. "Open critical" tone from `PRIORITY_TONES.Critical` when > 0 (neutral under Ask 3). Rendered as the card's `titleAside`. Loading and error unchanged in kind (ruling 7) |
| `src/features/rca/pages/case-columns.tsx` (new, split from `case-table.tsx`) | — → ~150 | `wideColumns(context)` and `stackedColumns(context)`:<br>- `StatusCell` with `toneIcon` (ruling 10).<br>- Priority `StatusBadge tone={toneOf(PRIORITY_TONES, p)}` with `priorityLabel` (ruling 11, Ask 3).<br>- `ActionsCell`: progress text (**Ask 4:** `Link` to `/rca/:id/actions`, `stopPropagation`) plus a warning `StatusBadge` "n overdue" with glyph; `case-actions` kept (ruling 12).<br>- Trigger "Stop {shortDateTime}" (ruling 13, 22).<br>- Target close `shortDay`, Opened `shortDate`.<br>- The stacked layout of ruling 14 |
| `src/features/rca/pages/case-table.tsx` | 109 → ~55 | Columns from `case-columns.tsx` by `useMediaQuery('(min-width: 640px)', true)`. Row click and prefetch unchanged. `empty` passed in by the tab (ruling 18) |
| `src/features/rca/pages/cases-tab.tsx` (new) | — → ~60 | `CasesTab({ filters, onChange, onClear })`: `CaseFiltersBar`; `Section framed titleHidden title="Investigations" help={casesHelp()} titleAside={<CaseSummary/>}` around `CaseTable`; empty `hasCaseFilters(filters)` ? today's text + "Clear filters" : "No investigations yet." with no action (ruling 18); `PageFootStrip next={{ to: '/rca?tab=actions', label: 'Actions' }}` (ruling 19) |
| `src/features/rca/model/case-filters.ts` | 82 → ~88 | `hasCaseFilters(filters)`: any of q, status, priority, due, open, causeCodeId set (ruling 18) |
| `src/features/rca/actions/action-queue-tab.tsx` | 79 → ~65 | `PageBand label="Action filters" summary={actionFilterSummary(…)} end={<ListBandEnd/>}`: Unit and Status as `BandSelect` (`action-unit`, `action-status`, `sm:w-44`), checkboxes Mine and Overdue (labels kept). `action-filters` on the band's group. Empty and Reset unchanged. Wrapped by the tab in `Section framed titleHidden title="Actions" help={actionsHelp()}`, with the foot strip "Next: Recommended →" (rulings 4, 8, 19) |
| `src/features/rca/actions/action-queue-table.tsx` | 79 → ~120 | Status tone from `RCA_ACTION_STATUS_TONES` with `toneIcon` (ruling 15). Due `shortDay` with `ActionOverdueBadge`. `onRowClick` to `/rca/:id/actions` with `rowsHaveLink` and `rowLabel` "Open the actions of <investigation>" (ruling 16). New opt-in `showOwner?: boolean` (default true) (ruling 21). Stacked columns below 640 px (ruling 14). **Shared:** My work's `MyRcaActionsList` gets the stacked rows and the tone too; say so in the tracker |
| `src/features/rca/model/action-queue-filters.ts` | 86 → ~78 | `ACTION_STATUS_TONES` no longer read (its one caller moves to the shared map). The export is removed with the move (no file deleted) |
| `src/features/rca/recommendations/recommended-tab.tsx` | 29 → ~40 | `unitId` from `useSearchParams` (`?tab=recommended&unitId=`, replace). `PageBand label="Recommendation filters" summary end={<ListBandEnd/>}` with `BandSelect id="recommendation-unit"`. `recommendation-filters` on the group. Wrapped by the tab in `Section framed titleHidden title="Recommended investigations" help={recommendedHelp()}` (rulings 5, 8) |
| `src/features/rca/recommendations/recommendation-queue.tsx` | 107 → ~140 | The button column gets `header: <span className="sr-only">Decide</span>`, `headerLabel: 'Decide'`, and is left out when `!canWriteRca` (ruling 17). Start and Recommended on via `shortDateTime` (ruling 13). Stacked columns below 640 px (ruling 14). Words and test ids unchanged |
| `src/features/rca/actions/owner-actions-screen.tsx` | 30 → ~45 | `PageHeader eyebrow="Asset reliability" title="My RCA actions"` with no description. `PageBand label="Action filters" summary={OWNER_STATUS_LABELS[status]}` with `BandSelect id="owner-action-status"` (`OWNER_STATUSES`, `OWNER_STATUS_LABELS`). `Section framed titleHidden title="My RCA actions" help={myActionsHelp()}` around `MyRcaActionsList mine status limit={20} showAllLink={false} showOwner={false}` (ruling 21) |
| `src/features/rca/actions/my-rca-actions-list.tsx` | 80 → ~83 | Passes the opt-in `showOwner` to `ActionQueueTable` (default true: My work unchanged) |
| `src/features/rca/model/list-help.ts` (new) | — → ~150 | `casesHelp()`, `actionsHelp()`, `recommendedHelp()`, `myActionsHelp()` → `CardHelpContent` with the parts of ruling 9 and `sample.html`. Eyebrow `pageNameOf('/rca')` (or "My RCA actions"). Titles in sentence case. Today's three ⓘ texts and the operator description word for word |
| `src/features/rca/model/rca-labels.ts` | 91 → ~96 | `priorityLabel(priority: string \| null)` → the priority, or "Not set" (ruling 11) |
| `src/features/rca/use-rca-format.ts` | 18 → ~35 | `shortDay`, `shortDate`, `shortDateTime`: short plant form, with the year when outside the current plant year (`listDateTime`'s rule, read with no copy: a shared `withYearOutside(nowIso)` helper beside it) (ruling 13) |
| `src/features/ux-kit/labels/status-tones.ts` | — (2 entries) | **Ask 3:** `PRIORITY_TONES` all `neutral`; `RCA_CASE_STATUS_TONES['Closure Review'] = 'warning'`. Shared: Tasks priority (page 27) and every RCA status badge (page 19, event chips) |

Every file stays under 400 lines; the largest is `list-help.ts` at ~150. Not changed: `RcaCard`, `CauseCodeFilterChip` (moves into the band as is), `ReevaluateBadge`, `DismissRecommendation`, `recommendationText` / `recommendationDetail`, `trigger-detail.ts`, `OwnerStatusFilter` (My work), every query hook.

## Tests to write first

**G1: `src/features/rca/pages/page18-rca-list.test.tsx`** (new). `RcaListPage` in a `MemoryRouter`, set up like `rca-list-cleanup.test.tsx`. Auth through `@/test/acting-user`. `fetch` stubbed per path:
- `/rcas`: the two HDPE-TRAIN rows, one with `priority: null`, one with `trigger` and `actions {2,2,0}`, plus one with `actions {1,3,1}` and status `Closure Review`;
- `/rcas/summary`;
- `/rca-actions`: 2 rows, one overdue;
- `/rca-recommendations`: one duration and one re-evaluate row;
- units, users.

Cases:
- `header`: the eyebrow text "Asset reliability" and the h1 "RCA analysis" (Ask 1). No `case-summary` and no `new-case` inside `header`.
- `tabs are links`: nav "RCA analysis tabs" has links "Investigations" (`aria-current="page"` at `/rca`), "Actions" (href contains `tab=actions`), "Recommended" (href `tab=recommended`). The test ids stay. No `role="tablist"`.
- `investigations band`:
  - group "Investigation filters". The searchbox is named "Search investigation titles" and no element has the text "Search" as a label.
  - comboboxes named "Status", "Priority", "Target date", "Open or closed", with no visible `<label>` text.
  - `new-case` is in the band (last element of its first line) as SuperAdmin, and absent as `actAs('production_accountant')`.
  - with `?causeCodeId=<uuid>`, `case-cause-filter` is inside the band.
- `phone band`: with `matchMedia` 390, the search and `new-case` are visible and one button reads "All statuses · All priorities · Any target date · Open and closed".
- `counts in the card head`:
  - `case-summary` is inside the region named "Investigations" (h2 `sr-only`);
  - buttons "All: 2", "Closed: 1", "Draft: 1", "Overdue: 0", "Open critical: 0";
  - "All: 2" is `aria-pressed="true"` at `/rca`; clicking "Closed: 1" sets `status=Closed`;
  - on `?tab=actions` no `case-summary`.
- `one help per card`: "About this card: Investigations" (cases), "About this card: Actions" (`?tab=actions`), "About this card: Recommended investigations" (`?tab=recommended`). No `KpiInfo` ⓘ. The dialog of Investigations contains "Triggers only recommend an investigation; a person opens and closes it.".
- `status badges`: "Closed" has `data-tone="success"` and an `svg`; "Closure review" has `data-tone="warning"` (Ask 3); "Draft" is neutral, no `svg`.
- `priority`: the null-priority row reads "Not set" and no cell reads "Medium" for it; "High" has `data-tone="neutral"` (Ask 3).
- `action progress`:
  - `case-actions` reads "1/3 done" with a badge "1 overdue" (`data-tone="warning"`, `svg`) and no `text-warning` class on the cell;
  - **Ask 4:** "1/3 done" is a link to `/rca/<id>/actions`, and clicking it does not navigate to `/rca/<id>` (no row click).
- `short dates`: Target close "30 Nov", Opened "18 Oct", `case-trigger` "Stop 17 Oct 08:00" (plant zone Asia/Tehran fixture); a date in another plant year carries the year.
- `stacked rows`: at 390 the case table has one column; the first row holds the title, the status badge, "Lead", "Target close", "Opened" and the trigger link; no element wider than the viewport (`scrollWidth` check on the region).
- `empty states`: `/rca` with no rows → "No investigations yet." and no "Clear filters"; `/rca?status=Analysis` with no rows → "No investigation matches these filters." and "Clear filters"; a 500 on `/rcas` → the error with "Retry", no empty text.
- `actions tab`:
  - band group "Action filters" with comboboxes "Unit", "Status" and checkboxes "Mine" (checked), "Overdue";
  - `new-case` at its end;
  - an open action's status badge is `data-tone="neutral"`;
  - a row click navigates to `/rca/<id>/actions`;
  - "Overdue" badge `data-tone="warning"`;
  - foot strip "Next: Recommended →".
- `recommended tab`:
  - choosing a unit writes `unitId=<id>` into the URL with `tab=recommended`; reloading `?tab=recommended&unitId=u1` sends `unitId=u1`;
  - as a writer the last column header is `sr-only` "Decide";
  - as `production_accountant` there is no "Decide" column and no "—" cell;
  - "Create investigation" href `/rca/new?eventId=e1`; re-evaluate "Open investigation" href `/rca/<id>#rca-workflow`.
- `operator screen`: `actAs('operator')` → eyebrow "Asset reliability", h1 "My RCA actions", no description paragraph; `owner-action-status` is a `BandSelect` in group "Action filters"; the table has no "Owner" column header; "About this card: My RCA actions" exists.
- `foot strip`: on Investigations `Next: Actions →` with href `/rca?tab=actions`; none on Recommended.
- `roles`: `reliability_engineer` and `manager_approver` see `new-case` and "Decide"; viewer sees `read-only-hint` inside `rca-v2`; `production_engineer` sees neither.

**G2: model tests** (new or extended)
- `model/list-band-summary.test.ts`: the three summaries with defaults, a set filter, a cause text, and "Overdue" ticked.
- `model/case-filters.test.ts` (extend `rca-u3-model`): `hasCaseFilters` true for each single filter, false for `EMPTY_CASE_FILTERS`.
- `model/rca-labels.test.ts` (extend): `priorityLabel(null)` "Not set", `priorityLabel('High')` "High".
- `model/list-help.test.ts`: each help's section headings in order, the ⓘ texts verbatim, no "server", sentence-case titles.
- `use-rca-format.test.ts` (new): `shortDay('2026-11-30')` "30 Nov" in 2026, "30 Nov 2025" for a 2025 date; `shortDateTime` in the plant zone; Persian calendar and digits follow the preference.
- `ux-kit/labels/labels.test.ts` (extend; **Ask 3**): `PRIORITY_TONES.Critical === 'neutral'`, `RCA_CASE_STATUS_TONES['Closure Review'] === 'warning'`.
- `ux-kit/page-layout/tab-link-class.test.ts`: current vs not current classes.

## Existing tests and e2e specs to update

| File | Why |
|---|---|
| `src/features/rca/pages/rca-list-cleanup.test.tsx` | Rewritten to the new structure:<br>- labels are accessible names, not visible text;<br>- `h-9` checks become the band select class;<br>- card regions keep their names, help buttons become "About this card: …";<br>- empty and Reset texts kept |
| `src/features/rca/rca-u2b-components.test.tsx` | Chip names "All investigations: 7" → "All: 7" |
| `src/features/rca/rca-u3-flows.test.tsx` | `case-actions` reads the badge, not the `text-warning` class; "Open critical: 1" stays without `title` |
| `src/features/rca/rca-retest-round3.test.tsx`, `rca-u2b-flows.test.tsx` | `case-trigger` text "Stop 17 Oct 08:00" (short form); `owner-action-status` is a native select in the band (round 3 reads its text "Done") |
| `src/features/rca/rca-marun-fixes.test.tsx` | Operator screen: no description, `rca-owner-actions` kept |
| `src/features/rca/pages/cause-code-filter.test.tsx` | The chip is in the band's second line |
| `src/features/auth/page-names.test.ts` | **Ask 1:** "RCA analysis" |
| `src/features/month-close/my-queue-page.test.tsx` | Mocks `MyRcaActionsList`. Check that the `showOwner` default keeps My work's table |
| `src/features/ux-kit/labels/labels.test.ts` | **Ask 3** tone entries |
| e2e `personas/viewer-2-refusals.spec.ts` | `read-only-hint` inside `rca-v2`: still true (band end inside the page wrapper). No change expected |
| e2e `personas/engineer-refusals.spec.ts`, `admin-05-legacy-screens-flags.spec.ts`, `reliability-refusals.spec.ts` | `rca-v2` visible; `new-case` hidden for the engineer. No change expected; run them |
| Playwright capture plan for page 18 | 1440, 1000 and 390 in day and night; roles reza, sara, leila, farid, neda, omid, maryam; each tab; the help dialogs; empty, no-filter and error states; the demo plant (Demo Org › HDPE) for more rows. No sideways scroll at 390 |

## Backend or data items (out of scope, flagged)

1. **Trigger kind on the list** (ruling 22): `RcaCaseListItemV2View.trigger` could carry the first linked event's `physicalType` (additive), so the cell says "Stop" or "Production loss" through `linkedEventKind`. An OpenAPI snapshot update (`npm run openapi:v2:update`) would be needed. Flag before any change to the contract.
2. **Action anchors** (ruling 16): when page 19 gives the actions page a highlight target for `#action-<id>`, the action row and the progress link can add the anchor.
3. **Rule name in the queue:** the recommendation detail carries `ruleName`. Showing it is an addition (owner).
4. **Demo data:** HDPE-TRAIN has two investigations, no open recommendation and no actions for omid. The build's captures use the demo plant for the other states, or seed after the owner's go (CLAUDE.md: ask before seeding).
