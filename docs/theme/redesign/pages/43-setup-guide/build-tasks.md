# Build tasks — page 43 (Setup guide: `/equipment-setup`, `/master-data/setup`, `/master-data`)

**Assumes the Recommended answer of every Ask** in `what-goes-what-stays.md`: Ask 43.1 (a), `/master-data` redirects to the guide and its six counts become the guide's "Plant records" card. With that answer, rulings 1–21 and the SME check (`sme-check.md`) are the build. If the owner answers (b), drop G3, G4 and T3 and restyle `/master-data` as its own page instead (eyebrow, one framed card, error replacing the tiles); if (c), drop G4 and the record card from G9 and T1.

Rules:
- Test first.
- Files ≤ 400 lines (hard stop 500), components ≤ 150 lines, functions ≤ 40 lines, ≤ 4 parameters.
- Tokens only; no hex, no px font sizes.
- Nothing added or removed beyond the rulings and the answered Ask. No file is deleted without the owner's go: `setup-phase-section.tsx`, `master-data-overview-page.tsx` and `reachable-pages-overview.tsx` lose their callers and go on the clean-up list.
- No business number in the browser: the counts and readiness come from the server, formatted only.
- The readiness request and its query key, the sessionStorage key `proact:equipment-readiness:v2:<tenant>:<user>:<unit>` (filters only), `?unitId=` and `SETUP_STEPS` (ids, capabilities, `to`, related) stay as they are.
- Run Vitest from `D:/` (uppercase), by folder.
- Tick each task when its tests pass.

## Depends on

- Shared pieces already built: `PageBand` (with `summary` and `second`), `ObjectSearchSelect` (`ux-kit/band`), `Section framed` with `help` (X20), `CardHelp` / `CardHelpContent`, `ViewRow` (`pla-analytics/components/view-row.tsx`), `PageFootStrip`, `ExitGlyph`, `DisabledReason`, `StatusBadge`, the shared KPI tile (`KpiTile` / `KpiTileRow`, `pla-analytics/dashboard/kpi-tile.tsx`, as page 27's counts), the band date range of pages 9–10, `PageGate eyebrow` and the route's `gateEyebrow` (UI review 9.17).
- Page 44 Ask 44.1 (Recommended (a)) keeps Plant settings in the Admin panel, so step 1's related link stays `/admin?tab=settings`.
- Page 56 may rename the Connectivity tab "Payload profile"; step 10's words follow it (ruling 13).

## Files to change

| # | File | Lines now → est. | Change |
|---|---|---:|---|
| G1 | `src/features/equipment-setup/equipment-setup-page.tsx` | 60 → ~75 | `PageHeader eyebrow="Configuration" breadcrumbs={false}`, no `titleAside`; `GuideBand`; `PlantRecordsCard` (master-data administrators); `GuideReadiness`; `SetupPhaseView`; `useOpenPhases` and `GuideToolbar` go (rulings 1, 5, 6) |
| G2 | `src/features/equipment-setup/guide-band.tsx` (new) | — → ~95 | `PageBand label="Guide scope"`: `ObjectSearchSelect mode="single" label="Production unit" widthClass="sm:w-80"` with a first option "No unit chosen" (clears `unitId`) and "CODE — Name" from `useRecordLookup(UNITS)`; `second` (unit chosen): product select, operating mode field (blur applies, as today), band date range "Window" with the danger border and "Choose an ordered window of at most 31 whole days." when invalid; `end`: "Pending approvals ↗" when `canReachApprovals` and a unit is chosen; `summary` for phones (rulings 2–4, 15) |
| G3 | `src/features/equipment-setup/use-guide-readiness.ts` (new) | — → ~45 | Lifts `useReadinessFilters` and the query from `UnitReadiness` to the page, keyed by the same storage key (remount on plant, user or unit change, as today), so the band and the card share the filters; returns `{ filters, setFilters, query, readiness, snapshot, validWindow }`. The context rule stays: `snapshot` is null on error or invalid window |
| G4 | `src/features/equipment-setup/plant-records-card.tsx` (new) | — → ~80 | `Section framed title="Plant records"` + `help`; six `KpiTile`s from `useMasterDataSummary()` in the tiles' order, each a link to its list; skeleton while loading; `FriendlyErrorAlert` with Retry **instead of** the tiles on error (ruling 5). The tile list moves from `master-data-overview-page.tsx` (`PLANT_TILES`, `RCA_TILES`) unchanged in paths and titles |
| G5 | `src/features/equipment-setup/equipment-readiness.tsx` | 71 → ~70 | Becomes `ReadinessCard`: `Section framed title="Readiness checks"`, head actions "Refresh checks" (outline, "Checking…", `DisabledReason` "Choose a valid window first." when invalid), help; the filters and the approvals link leave (to G2); provider of `ReadinessContext` stays around the phase view (rulings 10–12) |
| G6 | `src/features/equipment-setup/readiness-results.tsx` | 35 → ~50 | One line: non-zero parts in today's order + "As of <short plant date>" (the Event Hub's `listDateTime`, `event-hub/model/list-date.ts`); the list always open (no `<details>`), two columns from 1024 px; each check's link flat with `ExitGlyph`, page name visible, accessible name "Go to <page>" (ruling 11) |
| G7 | `src/features/equipment-setup/readiness-help.ts` (new) | — → ~60 | `readinessHelp(dayStart)` → `CardHelpContent` with the parts of ruling 12; `READINESS_INFO` and `MODE_INFO` move here word for word |
| G8 | `src/features/equipment-setup/readiness-filter-fields.tsx` | 86 → ~70 | The three fields lose their stacked labels where the band names them by options (product, window); operating mode keeps its label and loses its ⓘ (into G7); 36 px band controls; used by G2 |
| G9 | `src/features/equipment-setup/setup-phase-view.tsx` (new; replaces the use of `setup-phase-section.tsx`) | — → ~90 | `ViewRow label="Setup phases" param="phase"` over `SETUP_PHASES` (labels without numbers); the chosen phase's steps in one titleless `Section framed` whose head holds "n steps" and the help; `PageFootStrip next` = the next phase (none on the last) (rulings 6, 7, 16) |
| G10 | `src/features/equipment-setup/setup-step-card.tsx` | 36 → ~55 | Number muted (no circle), "Optional" as a neutral `StatusBadge`-family badge, "Check" bold lead-in; `StepLinks`: outline `Button asChild` with the page name + `ExitGlyph`, `aria-label` "Go to <page>"; related flat with `ExitGlyph`; disabled: outline button disabled + `DisabledReason` "Your role cannot open this page." (ruling 8) |
| G11 | `src/features/equipment-setup/steps-help.ts` (new) | — → ~70 | `stepsHelp(phase)` → `CardHelpContent` of ruling 9, with the MQTT sentence on `connection` |
| G12 | `src/features/equipment-setup/setup-steps.ts` | 66 → 66 | Four phrases of ruling 13 (steps 11, 15, 18); nothing else |
| G13 | `src/app/routes/administration.tsx` | 132 → ~133 | `/master-data` → `<AdministrationRedirect kind="setup" />` (Ask 43.1); `/equipment-setup` gets `gateEyebrow: 'Configuration'` (ruling 18) |
| G14 | `src/features/master-data/components/master-data-sections.ts` | ~120 → ~120 | The "Overview" section (`/master-data`, group `overview`) stays for `masterDataGroupOf` but is no longer listed by `ReachablePagesOverview` (no caller); no visible change |
| G15 | `src/features/equipment-setup/readiness-status.tsx` | 24 → 24 | No change (tones and words stay); the step badge's `aria-label` "Automatic check status" → "Readiness check" |

Every touched file stays under 150 lines.

## Tests to write first

T1 — `src/features/equipment-setup/page43-setup-guide.test.tsx` (new; set up like `equipment-setup-page.test.tsx`: `actAs`, `MemoryRouter`, the `Location` probe; `ObjectSearchSelect` real, units lookup stubbed with "Extruder1 — HDPE Extruder 1"; summary stubbed `{ units: 2, assets: 2, products: 3, rcaTemplates: 0, rcaCauses: 8, verificationChecklists: 0 }`)
- `header`: eyebrow "Configuration" above the h1 "Equipment setup guide"; no breadcrumb navigation; no button named `/About Equipment setup guide/` beside the title; document title "Configuration · Equipment setup guide".
- `band`: a group "Guide scope" holds a combobox named "Production unit" reading "No unit chosen"; no label "Production unit (optional)"; choosing the unit writes `unitId` and every unit step's link carries it; the option "No unit chosen" removes it.
- `no unit, no line 2`: without `unitId` no "Product grade" combobox, no "Operating mode" field, no "Pending approvals" link.
- `pending approvals`: with a unit, "Pending approvals" (exit glyph) at the band end for `manager_approver`; absent for `master_data_admin` (bahram: outside `APPROVAL_DECIDERS`, so `canReachApprovals` is false).
- `plant records`: as SuperAdmin a card "Plant records" with six tiles in order, values 2, 2, 3, 0, 8, 0, each a link to its list path; as `manager_approver` no such card; on a refused summary the card shows an alert with "Retry" and no tile values.
- `phase views`: a navigation "Setup phases" with six links, the first current; `?phase=rules` shows steps 5–9 only; the foot strip reads "Next: Connect the data →" and links `?phase=connection` (unit kept); on `?phase=analysis` no foot strip.
- `no expand controls`: no buttons "Expand all" or "Collapse all"; no `<details>` in the steps card.
- `step links`: no primary button in the steps card (`data-variant` or class check as page 27 did); step 1's link reads "Organizations & plants" with the exit glyph and the accessible name "Go to Organizations & plants"; its related link "Plant settings" points at `/admin?tab=settings`.
- `disabled step`: as `manager_approver`, step 1's button is disabled, described by "Your role cannot open this page."; the old sentence "ask a permitted user to do this step" is absent from the page and present in the help.
- `one help per card`: buttons `/^About this card: /` — "Plant records" (admin), "Define the equipment" (steps card), and "Readiness checks" with a unit; no `KpiInfo` toggletip on the page; the steps help on `?phase=connection` contains "published by the data engineering team" and "subscribes".
- `words`: the page text has no "payload signal", "CONNACK", "backend", "SuperAdmin".

T2 — `src/features/equipment-setup/page43-readiness.test.tsx` (new; set up like `equipment-readiness.test.tsx`: `stubV2Fetch`, the same `snapshot()` fixture)
- `card`: a region "Readiness checks" with "Refresh checks" and its help; no "Automatic readiness checks".
- `non-zero line`: the fixture (ready 1, missing 1, needs attention 1, not checked 1) reads "Missing 1 · Needs attention 1 · Not checked 1 · Passed 1"; with only ready checks the line reads "Passed 4" and has no "Missing 0".
- `as of`: "As of" followed by the short plant form of `asOf` (no year in the current plant year, no seconds).
- `always open`: the list "Equipment readiness checks" is visible with no disclosure, also when every check passed.
- `check link`: "Profiles & rates" link with the exit glyph, accessible name "Go to Profiles & rates", hidden for a role that cannot open the step.
- `invalid window`: a 40-day window marks the band's window field `aria-invalid` with "Choose an ordered window of at most 31 whole days.", sends no request, and "Refresh checks" is disabled with "Choose a valid window first.".
- `error`: a refused request shows the alert with Retry and no check list, and the step badges are cleared (today's `clears previously successful badges` kept).
- `filters shared`: changing the product in the band re-sends the request with `productId` and stores only the filters in sessionStorage (today's assertion kept).

T3 — `src/app/routes/route-gates.test.tsx` (extend)
- `/master-data` renders a redirect to `/equipment-setup`, keeping `?unitId=u1` and the hash; `/master-data/setup` unchanged.
- `/equipment-setup` refused to `operator` shows the eyebrow "Configuration".

T4 — `src/features/equipment-setup/setup-steps.test.ts` (new, small)
- the four phrases of ruling 13 are in steps 11, 15 and 18; the ids, capabilities and `to` of all 19 steps equal a frozen copy of today's (guards `next-setup-link.ts`).

## Shared pieces to reuse (never copy)

`PageBand`, `ObjectSearchSelect`, `Section framed` + `CardHelp`, `ViewRow`, `PageFootStrip`, `KpiTile`, `StatusBadge` and `READINESS_TONES`, `ExitGlyph`, `DisabledReason`, `FriendlyErrorAlert`, the band date range, `useRecordLookup(UNITS)`, `useMasterDataSummary`, `useEquipmentReadiness`, `canOpenStep`, `pageNameOf` / `sectionNameOf`, `AdministrationRedirect`.

## Existing tests and e2e specs to update

- `src/features/equipment-setup/equipment-setup-page.test.tsx`: "lists all six phases … expanded" → one phase per view; "collapses and expands every phase" → removed (replaced by T1 `phase views`); "keeps the guide controls h-9 on one row: unit first, then Expand all / Collapse all" → T1 `band`; "keeps each phase description behind an ⓘ" → T1 `one help per card`; "disables a step the role cannot open and explains why" → new words; the `UnitSelect` mock → the units lookup stub; `goTo` keeps working through the accessible name "Go to <page>".
- `src/features/equipment-setup/equipment-readiness.test.tsx`: the filters render in the band (render the page or `GuideBand` with the shared hook); "Last checked" → "As of".
- `src/features/equipment-setup/setup-page-names.test.ts`: unchanged (step titles and the plant step's related link stay).
- `src/features/ux-kit/save-result/save-result.test.tsx`: unchanged (next-setup links read `SETUP_STEPS`).
- `src/features/master-data/components/master-data-nav.test.tsx`: check the Overview section expectations still hold (no visible change).
- e2e: `e2e/personas/admin-06-cutover-security.spec.ts` (lines 104–107) opens `/master-data` as liam (an operator who writes the standby log) and expects the region "Your pages" with "Standby equipment". With Ask 43.1 (a) the address redirects to the guide, which refuses an operator: the spec expects the guide's refusal under the eyebrow "Configuration" and checks that his sidebar still lists Production rules (his way to Standby equipment); its line 108 (no `/master-data/units` link in his menu) stays. No other spec opens `/equipment-setup` or `/master-data` (searched `e2e/`).

## Backend or data items (out of scope)

- Operating mode is a free-text field that must match the profile's mode; a select of the unit's profile modes needs a server read (`GET /v2/profiles?unitId=` modes) — not proposed.
- No backend change in this page.
- Clean-up list (owner's go needed): `setup-phase-section.tsx`, `master-data-overview-page.tsx`, `reachable-pages-overview.tsx` and their tests' remains.
