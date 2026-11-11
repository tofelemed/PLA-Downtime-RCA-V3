# Build tasks — page 5 (OEE, `/pla-analytics/oee`)

Approved under D12 (rulings 1–15 in `what-goes-what-stays.md`, SME check in `sme-check.md`). Rules: test-first, files ≤ 400 lines (hard stop 500), components ≤ 150 lines, functions ≤ 40 lines, tokens only, nothing added or removed beyond the rulings, no business number computed in the browser. Run Vitest from `D:/` (uppercase), by folder. Tick each task when its tests pass.

## Depends on (page 3 build, `pages/build-plan-02-03.md`)

- T1 card help (`ux-kit/card-help/`, `ReportCard.help`) — done.
- T8 `AnalyticsCard` help and the warning note with the missing count; `approvedOnly` passed everywhere. This page needs one more option on `AnalyticsCard` (see O2). If T8 is not merged when page 5 starts, build the incomplete-note text helper there first and use it from both pages.
- T11 `NoPlanLink` → "No approved plan · Plans ↗"; T12 pager range rule. Inherited, no work here.
- Page 4 (Trends) also renders `OeeGroupTable`: coordinate the optional prop of O4 so both phases do not edit the table at once.

## Files to change

| File | Lines now | Change |
|---|---:|---|
| `src/features/pla-analytics/tabs/oee-tab.tsx` | 58 | Composition only: one note above both cards, the two cards; reword the doc comment (no "ISO 22400"). Card body moves to a new file |
| `src/features/pla-analytics/tabs/oee-policy-card.tsx` (new) | — | One card: `AnalyticsCard` with `help`, `isEmpty` / `emptyText`, no in-card note; tiles with drills; shared reason line; table or, with one row, its no-plan note |
| `src/features/pla-analytics/components/oee-tile.tsx` | 71 | Drop `label`, `denominator` and `KpiInfo`; add `drill?: { to: To; label: string }` (markup as `KpiTile`); caption "Not available: <reason>" in the `kpiText` wording unless `showReason` is false; "Above 100 %" as `StatusBadge` tone danger with `StatusIcon.error`; keep `data-value`, `data-reason`, `data-reason-text` |
| `src/features/pla-analytics/components/oee-group-table.tsx` | 95 | Optional `groupLink?: (group: ReportGroupView) => To \| null`: the unit name renders as a `Link` when it returns a target. No other change (Trends and Reports pass nothing) |
| `src/features/pla-analytics/model/oee-help.ts` (new) | — | `oeeCardHelp(policy, total, basis): CardHelpContent` — sections What it shows · How the figures fit together · Figures · Where the figures lead · Data basis · When figures are missing, for `operational` and `reconciled` |
| `src/features/pla-analytics/model/oee-card.ts` (new) | — | Pure helpers: `oeeTileDrills(scope)` (A / P → `lossEventsLink(scope, { eventOee })` "Loss events", Q → `dispositionsLink(scope)` "Dispositions", OEE none), `oeeUnitLink(scope)` (→ `lossEventsLink(scope, { unitIds: [key] })`), `singleRow(report)` (the one group when `groups.length === 1`, else null) |
| `src/features/pla-analytics/components/analytics-card.tsx` | 118 | O2: an option to leave out the in-card incomplete note when the page states it once above several cards (default unchanged) |
| `src/features/pla-analytics/pla-analytics-page.tsx` | 105 | Ruling 14: for capacity-based views (`isCapacityBasedPage`) render the skeleton while `useLossAccountingMode().isLoading`; band, tab row and content wait with it on those views only |
| `src/features/pla-analytics/pla-pages-cleanup.test.tsx` | — | OEE fixture gets two unit groups (one group now hides the table); assertions as before plus "no tile `?`" |
| `src/features/pla-analytics/pla-analytics-flows.test.tsx` | — | T41 tile test: new props; caption "Not available: no scheduled time"; no "About OEE" button in the tile |
| `e2e/pla-analytics-an02.spec.ts` | — | T41 (one unit): the table is not shown (assert absent instead of `not.toContainText('%')`); four tiles "—"; one shared line "Not available: no scheduled time." ; `data-reason-text` still on every tile |

`e2e/personas/manager-6-analytics.spec.ts` keeps passing (card headings unchanged); run it at the end.

## Tests to write first

O1 — `src/features/pla-analytics/model/oee-help.test.ts`
- `operational help has the six sections in order` — headings What it shows, How the figures fit together, Figures, Where the figures lead, Data basis, When figures are missing.
- `never says Operational or ISO 22400` — serialised help of both policies has no `/Operational|ISO 22400/`.
- `lists the four live figures as kpiText gives them, no product` — total `0.621 / 0.85 / 0.8 / 0.913` → line contains "OEE 62.1 %", "Availability 85.0 %", "Performance 80.0 %", "Quality 91.3 %"; no other percentage appears; a null value reads "not available".
- `availability names its denominator and the classes` — Availability term contains "scheduled time" and "planned, unplanned and external stops inside the schedule".
- `performance names the micro-stop rule` — contains "micro-stop threshold" and "slowdowns stay in run time".
- `data basis states revision, runs, policy, coverage and as of` — "Approved revision, else the open draft (provisional)" / "Approved revisions only"; "42 calculation runs"; `policyVersionsLabel` output; "98 % of periods calculated" / "approved"; "as of 11 Nov 23:01" for `2026-11-11T19:31Z` in Asia/Tehran.
- `reconciled help names the capacity ledger, the fully classified rule and the waterfall pointer` — contains "capacity ledger", "nothing unaccounted", "Overview waterfall with Ledger \"Capacity\"", "plan-ledger".
- `where the figures lead says why OEE has no link` — operational OEE term: "No link of its own"; mentions Trends.

O2 — `src/features/pla-analytics/components/oee-tile.test.tsx`
- `has no help button of its own` — `queryByRole('button')` is null.
- `renders the drill as "<label> ↗"` — link name "Loss events ↗", `href` equals the given target; no link without `drill`.
- `missing value: "—" and the reason caption` — value text "—"; caption "Not available: no scheduled time"; "Not available" occurs once; `data-reason-text` kept.
- `showReason false: "Not available" without the reason`.
- `above 100 %: danger status badge with glyph and word` — `data-tone="danger"`, an `svg`, text "Above 100 %".
- `provisional and ok values carry no badge`.

O3 — `src/features/pla-analytics/tabs/oee-tab.test.tsx` (MSW fixtures as in `pla-pages-cleanup.test.tsx`; ≤ 400 lines, split by concern if longer)
- `one help button per card, none on tiles` — buttons named "About this card: OEE" and "About this card: Reconciled PLA OEE"; no other `/^About /` button in either card.
- `one incomplete note above both cards` — coverage 0.98, missingCount 3 → one `role=status` "Totals are incomplete: 98 % of periods calculated (3 periods missing)." outside both cards; no "Details", no "Incomplete data"; with `approved=1` it says "approved".
- `no note when coverage is complete`.
- `tile drills keep the scope` — Availability link: `/pla-analytics/losses`, `breakdown=loss-events`, `oee=availability`, same `from`, `to`, `units`; Performance `oee=performance`; Quality `/pla-analytics/reconciliation` with `periods=quality`; OEE tile has no link. Both cards.
- `unit names open that unit's loss events` — "Extruder 1" link → `breakdown=loss-events` and `units=<id>`.
- `one unit row: no table, tiles stay` — `oee-operational-units` absent; four tiles present; with `noApprovedPlan` the "No approved plan · Plans ↗" note shows under the tiles.
- `empty window: one message per card` — groups `[]` → each card shows "No calculated period in this window." and no tiles; "No groups in this scope." absent.
- `shared reason said once` — all four `loss_basis_incomplete` → one "Not available: loss basis incomplete." in the reconciled card; tiles "—" with "Not available" and no reason caption.
- `differing reasons in the tile captions`.
- `Provisional per card from its own response` — operational provisional, reconciled not → one mark in the first card, none in the second; none with `approved=1`.
- `operator sees the same cards and drills, no exit link` — capabilities without money: no "Reports & exports ↗"; drills present.
- `the page sends two OEE requests, groupBy=unit, one per policy` — keep the existing request check of `analysis-page-flows.test.tsx` green.

O4 — `src/features/pla-analytics/components/oee-group-table.test.tsx` (new, small)
- `without groupLink the unit is plain text` (Trends, Reports unchanged).
- `with groupLink the unit name is a link and the row note stays`.

O5 — page container, in `src/features/analysis-navigation/analysis-page-flows.test.tsx`
- `declared plant: the OEE page shows the declared note and sends no OEE request` (policy in force `lossBasis: 'declared'`).
- `while the accounting mode loads, the OEE page shows the skeleton and sends no OEE request` (delayed policy response).
- `the Capacity gap page waits the same way`.

## Shared components reused (no change unless listed above)

`ReportCard.help` and `CardHelp` (`ux-kit/card-help`), `WarningNote` (`ux-kit/report-look`), `ProvisionalMark`, `StatusBadge` + `StatusIcon`, `DataState` (via `AnalyticsCard` `isEmpty` / `emptyText`), `KpiTile`'s drill markup (copied pattern, not the component: `OeeTile` keeps its caption and flag), `links.ts` (`lossEventsLink`, `dispositionsLink`, `revisionSelectionLabel`), `display.ts` (`kpiText`, `coverageText`, `OEE_METRIC_LABELS`), `kpi-unavailable.ts` (`sharedUnavailableReason`), `policyVersionsLabel`, `formatShortDateTime` with the plant zone and calendar, `NoPlanLink`, `PlaFootStrip`, `AnalyticsFilters`, `ScopeActions`, `DeclaredUnavailable`.

Shared change said once (owner rule "change everywhere and say so"): `AnalyticsCard` option (O2) defaults to today's behaviour; `OeeGroupTable.groupLink` is optional; the accounting-mode wait applies to OEE and Capacity gap.

## Out of scope — needs the backend (flagged, not built)

- The server labels the operational report "Operational OEE (ISO 22400)" (`server/pro-act-backend/src/v2/reports/oee-report.ts`, controller description in `kpi-reports-v2.controller.ts`). The UI never shows it after this page; changing the API text changes a response and the OpenAPI snapshot.
- Reconciled totals across units: `kpiGroups` (`v2/reports/report-sql.ts`) sums reconciled numerators and denominators across units with no unit-of-measure guard seen; a scope mixing units of measure would combine them. Check with the data owner before any change.
- No link builder exists for "OEE over time" on Trends or for the Overview waterfall on the capacity ledger; both are frontend additions for a later phase (the help names the places meanwhile).

## Close

- [ ] Lint, typecheck, build; unit tests by folder (`pla-analytics/components`, `pla-analytics/tabs`, `pla-analytics/model`, `analysis-navigation`).
- [ ] Screenshots 1440 / 1000 / 390, day and night, as admin, reza, omid, sara, leila, farid on the :8071 preview: a computed tenant for the cards, HDPE-TRAIN for the declared state; no sideways scroll.
- [ ] Records: `word-changes.md` (incomplete note, empty message, tile caption, drill labels, "Plans ↗"), `changes-tracker.md` entry, `page-order.md` tick for page 5; local commit on `feat/forge-redesign`.
