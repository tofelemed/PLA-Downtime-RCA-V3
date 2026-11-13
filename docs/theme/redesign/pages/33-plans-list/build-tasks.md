# Build tasks — page 33 (Plans list, `/planning`)

**Assumes the Recommended answer of every Ask** in `what-goes-what-stays.md`: Ask 33.1 (a) the Setup pages that share `PlanningPage` stay as they are; Ask 33.2 (a) the in-force version line, from an additive server field (the frontend part is built behind the field's presence; until the server sends it, the help sentence of ruling 9 shows); Ask 33.3 (a) newest first (a backend change, flagged below; the page needs no change for it). With those answers, rulings 1–16 and the SME check (`sme-check.md`) are the build. If an Ask is answered otherwise: Ask 33.1 (b) adds the two Setup views to the scope (their own inventory first); Ask 33.2 (b) drops task P8's in-force line and keeps the help sentence; Ask 33.3 (b) keeps the order and the help names it.

Build pages 33, 34 and 35 on one branch, in that order: page 34's "All plans ↗" reads the `back` this list hands, and page 35's Cancel reads what pages 33 and 34 hand.

Rules:
- Test first.
- Files ≤ 400 lines (hard stop 500), components ≤ 150 lines, functions ≤ 40 lines, ≤ 4 parameters.
- Tokens only; no hex, no px font sizes.
- Nothing added or removed beyond the rulings and the answered Asks. No file is deleted.
- No business figure in the browser: states, versions and windows are the server's, formatted only.
- The request (`GET /v2/production-plans`, keys `unitId`, `approvalState`) and its paging stay.
- Run Vitest from `D:/` (uppercase), by folder.
- Tick each task when its tests pass.

## Depends on

- Shared pieces already built: `PageBand` with `summary` (phone fold), `BandSelect` (`widthClass`), `Section framed` + `help` (X20), `CardHelp`, `StackedCell` (X16), `StatusBadge` / `VersionStateBadge` (with glyph, page 9 ruling 13), `ExitGlyph`, `withReturnTo` / `useCurrentAddress` (`ux-kit/page-layout/return-to.ts`), `useMediaQuery`, `useUnitParam` / `useSearchParam` (`hooks/use-unit-param.ts`), `formatShortDateTime` (`lib/dates/short-date.ts`).
- Page 34 reads `?back=` for "All plans ↗" (its ruling 2).

## Files to change

| # | File | Lines now → est. | Change |
|---|---|---:|---|
| P1 | `src/features/plans-profiles-calendars/model/plan-list-filters.ts` (new) | — → ~55 | `PLAN_STATE_OPTIONS` (draft, submitted, approved; "Superseded" dropped, ruling 12); `planListQuery(values)` → `{ unitId, state }`; `bandSummary(values, unitName)` → "All units · All version states" or the chosen names; `isFiltered(values)` (ruling 11) |
| P2 | `src/features/plans-profiles-calendars/plans/plans-band.tsx` (new) | — → ~55 | `PageBand label="Plans scope" summary={bandSummary(…)}` with two `BandSelect` (`id="planUnitFilter"`, `label="Unit"`, "All units"; `id="planStateFilter"`, `label="Current version"`, "All version states"; `widthClass="sm:w-56"`), values from `useSearchParam('unitId')` and `useSearchParam('state')` (rulings 2–4) |
| P3 | `src/features/plans-profiles-calendars/plans/plan-list-columns.tsx` (new) | — → ~95 | `planListColumns({ refs, prefetch, wide })`: wide = Plan (name, `data-testid="plan-row"`, hover prefetch) · Unit · Window (`PlantTimeRange short`) · Basis · Current version (`CurrentVersionCell`: "Version n" + `VersionStateBadge`, in-force line when the view carries it, P8) · Period accounting (`PeriodsLink`: "Periods" + `ExitGlyph`, `aria-label` "Period accounting of <plan>", `data-testid="plan-periods-link"`); narrow = one column of `StackedCell` with the lines of ruling 10 |
| P4 | `src/features/plans-profiles-calendars/plans/plans-tab.tsx` | 103 → ~70 | Renders `PlansBand`, then `Section framed title="Plan list" actions={<PlansHeaderActions />} help={planListHelp()}` around the `DataTable` (caption "Plans", columns from P3 by `useMediaQuery('(min-width: 640px)')`, `empty.text` by `isFiltered`); `onRowClick` → `navigate(withReturnTo('/planning/plans/<id>', currentAddress))`; `usePagedPlans(planListQuery(values))`; `data-testid="plans-tab"` kept |
| P5 | `src/features/plans-profiles-calendars/model/plan-list-help.ts` (new) | — → ~70 | `planListHelp({ inForceKnown })` → `CardHelpContent`, eyebrow "Plans", title "About the plan list", parts of ruling 9 in order; no "server", "slice", "header" |
| P6 | `src/features/plans-profiles-calendars/planning-page.tsx` | 104 → ~110 | View `plans`: `PageHeader eyebrow="Daily operations" title="Plans"` with no `actions`; the Setup views keep `HeaderActions`, `titleAside` and their layout (Ask 33.1). `viewOfTab` redirects unchanged |
| P7 | `src/features/plans-profiles-calendars/plans/plans-header-actions.tsx` | 23 → 23 | Unchanged in code; now rendered in the card head (P4). The Read-only hint and "New plan" keep their test ids |
| P8 | `src/api/v2/types/plans.ts` | — → +3 | `PlanView.inForceVersion?: number \| null` (Ask 33.2 (a); optional until the server sends it). P3 shows "Version <n> in force" only when it is a number and differs from the latest version |
| P9 | `src/features/ux-kit/plant-time-range.tsx` | 35 → ~50 | Opt-in `short`: "17 Oct 06:00 – 18 Oct 06:00" through `formatShortDateTime` (year when not the current plant year), full instants in `title`; default unchanged (other caller: unit impact rules) |
| P10 | `src/app/routes/production-planning.tsx` | 72 → ~74 | `gateEyebrow: 'Daily operations'` on `/planning` and the four `/planning/plans/…` routes (ruling 13); nothing else |

Every touched component stays under 150 lines.

## Tests to write first

T1 — `src/features/plans-profiles-calendars/page33-plans-list.test.tsx` (new; `PlanningPage` at `/planning`, set up like `plans-page-cleanup.test.tsx`; fixtures: the HDPE-TRAIN plan (approved version 1, window 2026-10-17 02:30Z → 2026-10-18 02:30Z, Asia/Tehran) and a second plan whose version 2 is a draft with `inForceVersion: 1`; two units)
- `header`: eyebrow "Daily operations" above h1 "Plans"; no `plan-new` and no `read-only-hint` inside the `header` element.
- `band first`: a group "Plans scope" precedes the heading "Plan list"; it holds comboboxes named "Unit" ("All units") and "Current version" ("All version states"); the state options are Draft, Submitted for approval, Approved, and no "Superseded"; no `label` elements reading "Unit" or "Current version".
- `phone band`: with `matchMedia('(min-width: 640px)')` false the band is one button reading "All units · All version states"; at `?unitId=u1&state=submitted` it reads "HDPE Extruder 1 · Submitted for approval".
- `filters in the URL`: choosing "Approved" writes `state=approved` and the request carries `approvalState=approved`; opening the page at `?unitId=u1` sends `unitId=u1`.
- `card`: heading "Plan list"; `plan-new` (href `/planning/plans/new`) and the button "About this card: Plan list" are in its head, the help last; the dialog titled "About the plan list" contains "an earlier approved version stays in force" when the view has no `inForceVersion`; as `actAs('viewer')` the head holds `read-only-hint` and no `plan-new`; as `actAs('production_accountant')` neither.
- `wide row`: headers Plan · Unit · Window · Basis · Current version · Period accounting; the window cell reads "17 Oct 06:00 – 18 Oct 06:00" and its `title` holds both full instants; "Version 1" and a `version-state` badge with `data-state="approved"` and an svg share one cell; the draft plan's cell also reads "Version 1 in force"; the `plan-periods-link` has the name "Period accounting of Extruder1 HD5502 — 17 Oct 2026", href `/plans/<id>` and `[data-exit-glyph]`.
- `phone rows`: narrow → one column; the first `StackedCell` holds the name, "HDPE Extruder 1 · 17 Oct 06:00 – 18 Oct 06:00", "Quantity-based", "Version 1" with its badge and "Periods".
- `empty texts`: no plans and no filter → "No plans in this plant yet."; no plans with `?state=draft` → "No plan matches these filters."; a failed list → the error with "Retry" and neither text.
- `row opens with back`: clicking the first row at `/planning?state=approved` navigates to `/planning/plans/<id>?back=%2Fplanning%3Fstate%3Dapproved`.
- `setup views unchanged` (Ask 33.1): `PlanningPage view="calendars"` keeps its title, the ⓘ `decision-banner` and its header actions, no eyebrow, no "Plans scope" band.

T2 — `src/features/plans-profiles-calendars/model/plan-list-filters.test.ts` (new)
- `PLAN_STATE_OPTIONS` has no `superseded`; `planListQuery` maps `state` to the request key; `bandSummary` texts; `isFiltered` true for either key.

T3 — `src/features/plans-profiles-calendars/model/plan-list-help.test.ts` (new)
- Parts in order; the in-force sentence only with `inForceKnown: false`; no "server", "slice", "header", "versioned".

T4 — `src/features/ux-kit/plant-time-range.test.tsx` (new or the nearest)
- `short` renders "17 Oct 06:00 – 18 Oct 06:00" for Asia/Tehran, the year when outside the current plant year, both instants in `title`; without `short` unchanged.

T5 — `src/app/routes/route-gates.test.tsx` (extend)
- `/planning` and `/planning/plans/:planId` entries carry `gateEyebrow: 'Daily operations'`; the gate renders the eyebrow above "Plans".

## Existing tests to update

| Test | Change |
|---|---|
| `src/features/plans-profiles-calendars/plans-page-cleanup.test.tsx` (lines 39–73) | `getByLabelText('Unit')` / `('Current version')` still match (accessible names); "puts New plan beside the title and the table in a titled card" → `plan-new` inside the "Plan list" card head and h2 "Plan list" (was "Production plans"); the profiles-view test stays as it is (Ask 33.1) |
| `src/features/plans-profiles-calendars/planning-capabilities.test.tsx` (lines 102–107) | `PlansHeaderActions` unchanged: passes as is; run it |
| `src/features/plans-profiles-calendars/setup-pages-redirect.test.tsx`, `setup-navigation.test.tsx` | Unchanged redirects and Setup pages; run them |
| `src/app/routes/route-gates.test.tsx` | T5 |
| `e2e/production-plans-crud.spec.ts` (line 431), `e2e/personas/support/manager-planning.ts` (lines 12–34), `e2e/personas/engineer-planning.spec.ts` (lines 26–28) | `planning-page`, `plans-tab`, `plan-row`, `plan-new` stay; the helpers that read `scope-header` already fail since the plans page lost it (QA cleanup) and are out of this page's change. Not run on the shared plant without the owner's go |

## Shared pieces reused (no copies)

`PageBand`, `BandSelect`, `Section framed` + `help`, `CardHelp`, `DataTable`, `StackedCell`, `VersionStateBadge`, `ExitGlyph`, `ReadOnlyHint`, `withReturnTo` / `useCurrentAddress`, `useSearchParam`, `useMediaQuery`, `PlantTimeRange` (opt-in `short`), `usePagedPlans`, `usePrefetchPlanVersion`, `usePlanningRefs`.

Shared changes, said once (owner rule "change everywhere and say so"):
- `PlantTimeRange`: opt-in `short` (no other caller changes).
- `PlanningPage`: the plans view only (Ask 33.1); `/setup/profiles` and `/setup/calendars` unchanged.
- Route gates of `/planning` and `/planning/plans/…`: eyebrow "Daily operations".

## Out of scope — needs the backend, another page or the owner (flagged, not built)

- **Ask 33.2 (a) server field:** `inForceVersion` (the plan's approved version number, or null) on the plan view of `GET /v2/production-plans` and `GET /v2/production-plans/:id`; additive DTO, OpenAPI snapshot (`npm run openapi:v2:update`).
- **Ask 33.3 (a) order:** `listPlans` keyset `direction: 'DESC'` (`v2/plans/plans-v2.service.ts`), with its cursor test; the same list serves page 35's copy field and page 9's plan selector (both read every page when used, so they keep working).
- **Scenario filter:** the server accepts `scenarioId`; the page does not offer it (nothing added). Whether non-baseline scenarios need a filter is for a later page or the owner.
- **The Setup pages** (`/setup/profiles`, `/setup/calendars`): the Configuration pass (Ask 33.1).
- **Records outside this folder** at the records step: `word-changes.md`, `changes-tracker.md`, the `page-order.md` tick, `plans/DECISIONS.md` (Asks 33.1–33.3).
- **Live captures and plant e2e:** on the :8071 preview, after the owner's go for any seeding (CLAUDE.md).

## Close

- [ ] Lint, typecheck, build. Unit tests by folder: `plans-profiles-calendars` (page33, plans-page-cleanup, planning-capabilities, setup-*), `ux-kit` (plant-time-range), `app/routes` (route-gates).
- [ ] Screenshots on the :8071 preview: HDPE-TRAIN as admin at 1440 / 1000 / 390, day and night; reza, sara, leila, farid, neda, omid at 1440; the demo plant at 1440 and 390; the help dialog; a filter chosen and the phone sheet. No sideways scroll at 390.
- [ ] Records:

  | Where | Was | Now |
  |---|---|---|
  | Header | "Plans" + "New plan" | eyebrow "Daily operations", title "Plans"; "New plan" in the Plan list card |
  | Filters | labels "Unit", "Current version" above | unlabelled in the band ("All units", "All version states") |
  | State filter | "Any state" … "Superseded" | "All version states"; no "Superseded" |
  | Card | "Production plans" | "Plan list" |
  | Columns | Version · State | Current version |
  | Window | "2026-10-17 06:00 → 2026-10-18 06:00" | "17 Oct 06:00 – 18 Oct 06:00" |
  | Empty | "No versioned plans match these filters." | "No plans in this plant yet." / "No plan matches these filters." |
  - A `changes-tracker.md` entry; the `page-order.md` tick for page 33.
  - A local commit on `feat/forge-redesign`.
