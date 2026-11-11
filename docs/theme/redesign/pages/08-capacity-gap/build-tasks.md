# Build tasks — page 8 (Capacity gap, `/pla-analytics/capacity-gap`)

Approved under D12: rulings 1–22 in `what-goes-what-stays.md`, SME check in `sme-check.md`.

Rules:
- Test first.
- Files ≤ 400 lines (hard stop 500), components ≤ 150 lines, functions ≤ 40 lines.
- Tokens only.
- Nothing added or removed beyond the rulings. No file is deleted: `capacity-gap-filters.tsx` keeps its name and becomes the band.
- No business number computed in the browser. Every rate, step, share and ratio is the server's decimal string, formatted only (`Quantity`, `formatRatio`), and the hover keeps the string as sent. The units shown come from the response (`rates[kind].uom`, `.timebase`).
- Run Vitest from `D:/` (uppercase), by folder.
- Tick each task when its tests pass.

## Depends on

- **Page 3 build** (`pages/build-plan-02-03.md`), all done, no work here:
  - T1 card help (`ux-kit/card-help`, `ReportCard.help`).
  - T8 `AnalyticsCard` `help` / `titleHidden`.
  - The warning-note look (`WarningNote`).
  - T12 pager rule.
- **Page 1**: `PageBand`, `ObjectSearchSelect`, `PageFootStrip` (`ux-kit/band`). Reused as they are.
- **Page 5** (`05-oee/build-tasks.md`), ruling 14: capacity-based views wait for the accounting mode in `pla-analytics-page.tsx`. Capacity gap gets it from that change. If page 8 is built first, add the wait here with page 5's test (`the Capacity gap page waits the same way`) and let page 5 reuse it.
- **Pages 4 and 6** also edit `pla-analytics-page.tsx` (views rows). Make one edit per phase on top of whichever has landed, and keep `bandOf` the single place that decides the band.

## Files to change

| File | Lines now → est. | Change |
|---|---:|---|
| `src/features/pla-analytics/capacity-gap/capacity-gap-page.tsx` | 68 → ~90 | Composition. See "Page composition" below. `KindDefinitionsInfo` goes; its words move into `capacity-gap-help.ts` |
| `src/features/pla-analytics/capacity-gap/capacity-gap-filters.tsx` | 58 → ~65 | Becomes the band (rulings 2–4). See "The band" below |
| `src/features/pla-analytics/capacity-gap/capacity-gap-model.ts` | 69 → ~110 | New pure helpers; see "Model helpers" below. `KIND_DEFINITIONS`, `CHAIN_KINDS`, `REFERENCE_KINDS`, `kindLabel`, `NOT_SET`, `parseCapacityFilters`, `capacityGapQueryOf` stay. `rateText` and `reasonText` are removed once unused (lint) |
| `src/features/pla-analytics/capacity-gap/capacity-gap-table.tsx` | 82 → ~95 | See "Table" below |
| `src/features/pla-analytics/capacity-gap/capacity-gap-cells.tsx` (new) | — → ~70 | `RateCell`, `StepCell` and `RatioCell`. See "Cells" below |
| `src/features/pla-analytics/capacity-gap/capacity-gap-help.ts` (new) | — → ~150 | See "Help" below |
| `src/features/pla-analytics/model/links.ts` | 119 → ~125 | `profileLink(profileId: string): string` returns `/planning/profiles/${encodeURIComponent(profileId)}`. Doc line: the approved profile version with its rate versions (Profiles & rates, `canViewAnalysis`) (ruling 11) |
| `src/features/pla-analytics/pla-analytics-page.tsx` | 109 → ~111 | `bandOf` also returns `ownBand: view === 'capacity' && !unavailable`. The exit row (`!banded`) renders only when `!banded && !ownBand`. Update the comments at `bandOf` and at the two JSX comments (capacity gap now has its own band; the row serves unavailable pages). The declared state is unchanged (ruling 17) |

### Page composition (`capacity-gap-page.tsx`)

- Renders `CapacityGapFilters` with `end={<ScopeActions scope={scope} view="capacity" />}`.
- Renders `AnalyticsCard` with:
  - `title="Approved rates and gaps"`, `titleHidden`, `testId="capacity-gap-card"`, `response={undefined}`;
  - `info` and `help` from `capacityGapHelp({ asOfText })`, where `asOfText` is `formatShortDateTime(data.asOf, { timeZone: env.timezone, ...pref })`.
- Inside the card, in order:
  - `data.truncated` → `WarningNote lead={`Only the first ${number(data.limit)} profiles are shown:`} testId="capacity-gap-truncated"` with the text "choose units or products to narrow the report.", placed **above** the table (ruling 9);
  - `CapacityGapTable` with `showUnit={showUnitColumn(scope.unitIds, env.units.length)}` and `profileTo={canViewAnalysis ? (row) => profileLink(row.profileId) : undefined}` (rulings 10, 11).
- After the card, when `data` is present: `PageFootStrip testId="capacity-foot-strip" summary={inForceText(data.at, { timeZone: env.timezone, ...pref })}`, with no `next` (ruling 6).
- `setFilters` stays (URL `products`, `asOf`).

### The band (`capacity-gap-filters.tsx`)

- `PageBand label="Capacity gap scope" testId="capacity-gap-filters" end={end}`.
- `ObjectSearchSelect` for units: label "Units", allLabel "All units", manyLabel ``(n) => `${n} units` ``, testId `capacity-filter-units`, `onChange` sorts as today.
- `ObjectSearchSelect` for products: label "Products", "All products", ``(n) => `${n} products` ``, testId `capacity-filter-products`, the same `useProducts` options.
- Then an inline group: `Label htmlFor="capacity-as-of"` reading "As of" (`text-sm font-medium text-muted-foreground`, on the band's line), and `DateInput id="capacity-as-of" label="As of" hideLabel compact`.
- Drops `MultiCheckSelect`, `KpiInfo` and `FIELD_CLASS`. New optional prop `end?: ReactNode`.

### Model helpers (`capacity-gap-model.ts`)

| Helper | Returns |
|---|---|
| `rateUnit(view)` | `` `${uom}/${timebase}` `` (the profile page's format), or `null` when the kind is not set |
| `stepUnit(row, step)` | `rateUnit(row.rates[step.upper])` |
| `derivedReasonText(reason)` | `'—'` for `not_set` or null; otherwise today's words ("different units (not converted)", "different timebases (not converted)", "zero base") |
| `productLabel(row)` | The product name, plus ` (${operatingModeLabel(mode)})` when the mode is not `normal` |
| `showUnitColumn(unitIds, unitCount)` | `unitIds.length !== 1 && unitCount !== 1` |
| `inForceText(at, opts)` | `` `Approved rates in force at ${formatShortDateTime(at, opts, true)}` `` |
| `STEP_HEADINGS`, `RATIO_HEADINGS` | Upper, lower and the "% of …" line, from `CHAIN_KINDS` |

### Table (`capacity-gap-table.tsx`)

- Props: `rows`, `showUnit`, `profileTo?: (row) => string`.
- Columns are built by `columnsOf({ showUnit, profileTo })`, in today's order.
  - Unit appears only with `showUnit`.
  - Product is a `Link` when `profileTo` is given (`font-medium underline`, as the PLA row links), else text. Either way it shows `productLabel(row)`.
- Step and ratio headers are a `ReactNode` of block spans: "Nameplate −" / "Demonstrated" / a muted, normal-case "% of Nameplate". `headerLabel` "Nameplate − Demonstrated" (and so on) keeps the accessible column name clean (ruling 22).
- Step and ratio columns drop `nowrap`; figures carry `whitespace-nowrap` themselves (ruling 16).
- Test ids are kept: `capacity-<kind>`, `capacity-gap-<n>`, `capacity-ratio-<kind>`.
- Caption, `pager="client"`, `density="compact"` and `scrollable` are unchanged.

### Cells (`capacity-gap-cells.tsx`)

- `RateCell`: `Quantity value={view.value} uom={rateUnit(view)}`, or a muted "not set".
- `StepCell`:
  - with a figure: `Quantity` in `stepUnit`, and under it a block, muted `formatRatio(step.ratio, 1, digits)`;
  - without one: a muted `derivedReasonText` with `whitespace-normal`.
- `RatioCell`: `formatRatio(view.ratio, 1, digits)`, or `derivedReasonText`.
- Split from the table to keep both components under 150 lines.

### Help (`capacity-gap-help.ts`)

`capacityGapHelp({ asOfText }: { asOfText: string | null })` returns `{ info: string, help: CardHelpContent }` (ruling 8).

- `eyebrow` "Capacity gap".
- `info` is "What it shows".
- Sections, in order:
  - How the figures fit together (`lines`);
  - Figures (`terms`: the six kinds from `KIND_DEFINITIONS`, plus the sentences of the sample, a step, the two ratios, Product);
  - Where the figures lead;
  - As of and approval;
  - When figures are missing;
  - Data basis: "Approved production profiles and their approved rate versions, as stored · ordered by unit, product and operating mode · as of <asOfText>". Omitted when `asOfText` is null.
- Texts as in `sample.html`. No figure in any text.

## Tests to write first

G1 — `src/features/pla-analytics/capacity-gap/capacity-gap-model.test.ts` (new)
- `rate unit uses the profile page format`: `{ uom: 't', timebase: 'h' }` → `t/h`; `d` → `t/d`; a kind that is not set → `null`.
- `a step is in its upper kind's unit`: the fixture row's first step → `t/h`.
- `derived cells: not set reads —, other reasons in words`: `not_set` and `null` → `—`; `timebase_mismatch` → "different timebases (not converted)"; `uom_mismatch` → "different units (not converted)"; `zero_base` → "zero base".
- `product names its mode by its label`: `startup` → "HDPE-A (Startup)"; `normal` → "HDPE-A".
- `unit column only when the scope can hold several units`: (`['u1']`, 3) false; (`[]`, 1) false; (`[]`, 3) true; (`['u1','u2']`, 3) true.
- `in-force sentence in the plant zone with the year`: `2026-10-19T08:00:00.000Z`, Asia/Tehran → "Approved rates in force at 19 Oct 2026 11:30"; with Persian digits → the same in Persian digits.
- `profile link`: `profileLink('p1')` → `/planning/profiles/p1`.
- Move here from the page test, unchanged: `asks for "now" when no date is chosen and ignores a malformed one`.

G2 — `src/features/pla-analytics/capacity-gap/capacity-gap-help.test.ts` (new)
- `parts in order`: section headings are How the figures fit together, Figures, Where the figures lead, As of and approval, When figures are missing, Data basis. `info` is a non-empty string ("What it shows" is added by `AnalyticsCard`).
- `every kind with its definition`: terms Nameplate, Demonstrated, Sustained, Planning, Budget, Forecast. Sustained contains "capacity ledger"; Planning contains "plan ledger".
- `as of and approval`: contains "00:00 plant time", "empty means now", "drafts, retired and superseded versions never show", "nothing here is provisional".
- `never adds or converts`: contains "never added together" and "nothing is converted".
- `gap is not the production gap`: contains "not the production gap".
- `where the figures lead`: the Product term contains "Profiles & rates" and "Operators: no link". The "From the Overview" term contains "in force in each period of its window".
- `missing-data terms`: "not set", "—", "different timebases (not converted)", "different units (not converted)", "zero base", "Only the first … profiles are shown", "No approved production profile …".
- `data basis from the response time`: with `asOfText` "12 Nov 14:05", the last section is "Data basis" and contains "as of 12 Nov 14:05". With `null`, there is no "Data basis" section.
- `prints no figure`: with "00:00" and "100 %" (the threshold named in the Planning ÷ Sustained term) taken out, the serialised help has no digit, apart from the as-of text in "Data basis".

G3 — `src/features/pla-analytics/capacity-gap/capacity-gap-band.test.tsx` (new; renders `CapacityGapFilters`)
- `band order: Units, Products, As of, then the end`: inside `role=group` "Capacity gap scope", the combobox "Units" comes before the combobox "Products", which comes before the field "As of" (DOM order); the `end` node sits last.
- `named by their options`: placeholder "All units"; with one unit ticked, its name; "All products".
- `no checklist buttons, no Clear, no info button`: no button named `/^Units:/` or `/^Products:/`; no button "About As of"; the visible word "As of".
- `products apply when the list closes`: tick `pr1` and close → `onFilters({ productIds: ['pr1'] })` exactly once.

G4 — `src/features/pla-analytics/capacity-gap/capacity-gap-page.test.tsx` (rewrite)
- Switch the auth mock to `@/test/acting-user` (`authContextMock`, `actAs`). Wrap in `AnalysisSnapshotContext.Provider`, as on the PLA pages.
- `rates in the plant's digits with their unit, the server value on hover`:
  - `capacity-nameplate` "150.00 t/h" with `title` "150";
  - `capacity-demonstrated` "132.12 t/h" with `title` "132.123456789";
  - `capacity-sustained` "120.00 t/d";
  - `capacity-planning` and `capacity-budget` "not set".
- `a step carries its unit and its share; derived not set reads —`:
  - `capacity-gap-0` "17.88 t/h" and "11.9 %", with no "ratio";
  - `capacity-gap-1` "different timebases (not converted)";
  - `capacity-gap-2` "—";
  - `capacity-ratio-sustained` "different timebases (not converted)";
  - `capacity-ratio-planning` "—".
- `step headings name the whole once`: the columnheader named "Nameplate − Demonstrated" contains "% of Nameplate". No cell contains "% of".
- `truncation is the warning note above the table`: `capacity-gap-truncated` has `role=status` and reads "Only the first 200 profiles are shown: choose units or products to narrow the report.". The table follows it (`compareDocumentPosition`).
- `title for screen readers, one help button`: the h2 "Approved rates and gaps" has `sr-only`. There is one button "About this card: Approved rates and gaps" and no other `/^About /` button.
- `help dialog parts in order`: open it; the h3 order is What it shows, How the figures fit together, Figures, Where the figures lead, As of and approval, When figures are missing, Data basis.
- `product opens its profile for analysis roles, text for operators`: as `SuperAdmin`, a link to `/planning/profiles/p1`. As `operator`, no link, the text "HDPE-A".
- `mode label`: a row with `operatingMode: 'startup'` reads "HDPE-A (Startup)".
- `unit column only with several units in scope`: scope `['u1']` → no columnheader "Unit". Scope `[]` with two env units → "Unit".
- `foot strip states the instant read, no Next`: `capacity-foot-strip` reads "Approved rates in force at 19 Oct 2026 11:30", with no link `/Next:/`. Not rendered before data arrives.
- Kept as they are:
  - `no profile in force: the card says so itself`;
  - the request test (units, products and `at` = 00:00 Tehran), minus its ⓘ assertions;
  - `the header is the title only`.
- Removed (replaced by G2, G3):
  - `says the kind definitions behind the card ⓘ`;
  - `the filters are one bottom-aligned row … labelled above`.

G5 — `src/features/pla-analytics/page8-capacity-gap.test.tsx` (new, `PlaAnalyticsPage`, set up as `page3-loss-breakdown.test.tsx`)
- `one exit, at the band's end`: computed plant, admin. Exactly one "Reports & exports ↗", inside the group "Capacity gap scope". No `analytics-filters`, no `pla-window`, no `pla-foot-strip`.
- `operator: same table, no exit`: `actAs('operator')`. No "Reports & exports ↗"; the table renders.
- `declared plant: note, exit alone, no band, no foot strip, no capacity request`: `useLossAccountingMode` mocked declared.
  - `declared-unavailable` is shown.
  - `capacity-gap-filters` and `capacity-foot-strip` are absent.
  - One "Reports & exports ↗", not inside a band.
  - No request to `/reports/capacity-gap`.
- `waits for the accounting mode`: `isLoading` → a skeleton and no capacity request (shared with page 5; skip if page 5 already holds it).

## Existing tests to update

| Test | Change |
|---|---|
| `src/features/pla-analytics/capacity-gap/capacity-gap-page.test.tsx` | Rewritten as G4 (above) |
| `e2e/marun-hdpe-tiers-readonly.spec.ts` (lines 58–60) | HDPE-TRAIN is declared: expect `declared-unavailable` on `/pla-analytics/capacity-gap`, and drop `pla-capacity-gap` and `capacity-gap-definitions` (defect 8). Runs only with `MARUN_E2E_PASSWORD`; run it only with the owner's go (CLAUDE.md: full-plant e2e) |
| `src/features/pla-analytics/declared-access.test.ts` | Unchanged; run it |
| `src/features/pla-analytics/page1-overview.test.tsx` | Unchanged ("Rates" still uses `capacityGapLink`); run it |
| `src/features/auth/navigation-items.test.ts`, `src/features/shell/app-sidebar.test.tsx` | Unchanged; run them |

## Shared components reused (no change unless listed above)

- `PageBand`, `ObjectSearchSelect`, `PageFootStrip` (`ux-kit/band`).
- `AnalyticsCard` (`titleHidden`, `info`, `help`), `ReportCard`, `CardHelp`, `WarningNote`, `DataTable` (pager rule, `headerLabel`, `scrollable`), `DataState` through `AnalyticsCard`.
- `Quantity`, `useNumberFormat`, `formatRatio` (`downtime-analysis/model/kpi-display.ts`, already used by `snapshot-basis.ts`).
- `formatShortDateTime`, `useCalendarPreference`, `DateInput`.
- `operatingModeLabel` (`plans-profiles-calendars/model/plan-labels.ts`), `RATE_KIND_LABELS`.
- `ScopeActions`, `useCapabilities` (`canViewAnalysis`), `useEventHubEnv`, `useCapacityGapReport`, `useProducts`.

Shared changes, said once (owner rule "change everywhere and say so"):
- `pla-analytics-page.tsx`: no exit row on an available Capacity gap page. Every other page is unchanged.
- `model/links.ts`: a new `profileLink`.
- `MultiCheckSelect` and `KpiInfo` stop being used on this page and are not changed.

## Out of scope — needs the backend, another page or the owner (flagged, not built)

- **As-of instant.** A chosen date reads 00:00 plant time (`startOfPlantDayUtc`), not the policy's production-day start, which the PLA window uses. Changing it changes which rates a date shows (ruling 5, open point).
- **Declared plant-wide.** The page hides when the plant's policy is declared, although the policy covers its accounting unit only (`useLossAccountingMode()` without a unit). Showing other units would be a product and behaviour change (ruling 17, open point).
- **Profile page Back.** `useProfilesBack` accepts only `/setup/profiles` as a return target, so Back from the profile goes to Profiles & rates, not here. That belongs to the profile page's own phase (Configuration pass). The browser's Back works.
- **Version and effective dates per kind.** They are in the response and not shown; nothing is added. The profile link shows them.
- **Small timebases.** Two decimals can read 0.00 for per-second rates; the hover keeps the value (ruling 13). More decimals for `s` and `min` would be a later shared rule with the profile page.
- **Hand-written type.** `api/v2/types/capacity-gap.ts` stays hand-written (the OpenAPI snapshot describes only the query). No API change; the snapshot is untouched.
- **pla-sme reference.** `.claude/Skills/pla-sme/references/figure-sources.md` §3 says Capacity gap has no drill. Update that row in the records step (outside this page folder, so not edited now).
- **Computed-layout screenshots.** No computed tenant in the dev database has profiles. Live captures of the computed table need seeded data, which needs the owner's go (CLAUDE.md). Until then the computed layout is covered by G4, G5 and the sample.

## Close

- [ ] Lint, typecheck, build. Unit tests by folder: `pla-analytics/capacity-gap`, `pla-analytics/model`, `pla-analytics` (page8, page1, declared-access), `ux-kit/band`, `analysis-navigation`.
- [ ] Screenshots on the :8071 preview:
  - as admin, reza, omid, sara, leila, farid and bahram, on HDPE-TRAIN (declared note, exit for money roles only, no flash while the mode loads);
  - widths 1440 / 1000 / 390, day and night;
  - no sideways scroll of the page;
  - check that the table fits at 1440 with every kind set (sample: 1,294 of 1,294 px), and that at 1000 and 390 only its own region scrolls.
- [ ] Records:
  - `word-changes.md`:

    | Where | Was | Now |
    |---|---|---|
    | Units filter | "Units: All" | "All units" |
    | Products filter | "Products: All" | "All products" |
    | As of | label above, with ⓘ | word beside the field; ⓘ text in the help |
    | Rates | "150 t per hour" | "150.00 t/h" |
    | Steps | "17.876543211" over "ratio 0.11917695" | "17.88 t/h" over "11.9 %" |
    | Ratios | "0.8" | "80.0 %" |
    | Derived "not set" | "not set" | "—" |
    | Operating mode | "(startup)" | "(Startup)" |
    | Card title | visible | screen readers only |
    | Truncation | small line under the table | warning note above it, same words |
    | Foot strip | — | "Approved rates in force at …" |
    | Help | one part | the new parts |
  - A `changes-tracker.md` entry.
  - The `page-order.md` tick for page 8.
  - A local commit on `feat/forge-redesign`.
- [ ] Section end (D7): the frontend Docker image is rebuilt after page 12, not here.
