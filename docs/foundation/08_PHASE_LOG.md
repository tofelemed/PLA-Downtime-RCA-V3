# 08 · Phase log

Running record for branch `fix/foundation`: check results per phase, failures that were already there, and open items. Each task of [04_FIX_PLAN.md](04_FIX_PLAN.md) compares its own lint, typecheck and test runs against the latest section here. A failure listed here is not blamed on a later task.

## Green start (P0.4)

- **Date:** 2026-11-29 (runs started 12:21 UTC)
- **Commit:** `c562158b` (`c562158bbfcafa1178a25d4ad843d8b1aaac4f58`), branch `fix/foundation`. No source change in the working tree (only `docs/foundation/07_BUILD_CHECKLIST.md` and the untracked `xlsx from sme/` folder differed from the commit). Three commits landed during the runs (`59904ed7`, `378964d1`, `8c6a5ded`); they change only `docs/`, so these results hold for `8c6a5ded` too.
- **Environment:** Windows 11 Pro, Node v24.11.1. Backend: Jest 30.5.2, ESLint 9.31.0, TypeScript 5.9.3. Frontend: Vitest 4.1.11, ESLint 9.39.5, TypeScript 5.6.3. Frontend checks ran with the working directory on the uppercase drive `D:\HMI_Project_Usama\ProAct`.
- **Integration (`npm run test:int`):** not part of these checks; it gets its own section (P0.4 addendum).

### Result

- **Backend:** typecheck, all 375 unit suites (3176 tests) and all 35 fixture suites (475 tests) pass. ESLint fails with 298 errors that were already there (listed below).
- **Frontend:** lint passes (0 errors, 222 warnings) and typecheck passes. Vitest: `src/lib` + `src/api` pass; the feature folders have 49 failing tests in 24 files across 8 folders. Re-run file by file, 20 still fail: 15 fail on their assertions every time, 5 time out even alone; the other 29 passed alone (they failed under load in the folder run).
- **Machine load:** other agents were working on the same machine; CPU load read 76–81 % between runs. Most frontend failures are Testing Library waits that ran out at 5 s (or the 20 s test limit).

### Backend (`server/pro-act-backend`)

| # | Command | Result | Counts |
|---|---|---|---|
| B1 | `npx eslint "{src,test,scripts}/**/*.ts"` | **fail** (already failing) | 454 problems: 298 errors, 156 warnings in 101 files (39 files with errors); 47 errors fixable with `--fix` |
| B2 | `npx tsc --noEmit -p tsconfig.json` | pass | 0 errors |
| B3 | `npx jest --selectProjects unit src/domain` (as written in the plan) | pass | 375 suites, 3176 tests: this ran the **whole unit project**, see the note below |
| B4 | `npx jest src/domain --selectProjects unit` | pass | 93 suites, 1344 tests |
| B5 | `npx jest src/v2 --selectProjects unit` | pass | 102 suites, 480 tests |
| B6 | `npx jest src/calendar src/close src/notifications src/periods --selectProjects unit` | pass | 22 suites, 151 tests |
| B7 | `npx jest src/intake src/common src/rca-case src/exports src/auth src/integration --selectProjects unit` (rest of `src`, part 1) | pass | 98 suites, 816 tests |
| B8 | `npx jest src/production-event src/audit-log src/reconciliation src/database src/valuation src/rules src/profiles src/plans src/attribute-mapping src/tenant src/source-mapping src/realtime src/code-library src/users src/uncertainty src/stop-events src/signals src/product src/pi-sync-job src/pi-proxy src/health src/event-operations src/accounting --selectProjects unit` (rest of `src`, part 2) | pass | 54 suites, 360 tests |
| B9 | `npx jest scripts --selectProjects unit` | pass | 6 suites, 25 tests |
| B10 | `npx jest --selectProjects fixtures` | pass | 35 suites, 475 tests |

B4 to B9 cover every unit suite exactly once (checked with `--listTests`: 93 + 102 + 22 + 98 + 54 + 6 = 375) and add up to the same 3176 tests as B3. Folders under `src/` that are not named in B7 or B8 have no `*.spec.ts`.

**Note on the Jest command form** (fixed in the plans by d62f15c6). `--selectProjects` takes a list, so in `npx jest --selectProjects unit src/domain` the path is read as a second project name and Jest runs the whole `unit` project (it prints "Running one project: unit" and "Ran all test suites."). Put the paths first: `npx jest src/domain --selectProjects unit`. The plan uses the same form again in task 1.1 step 5 (zone-independence check: `npx jest --selectProjects unit src/domain` with and without `TEST_TZ=Asia/Tehran`); written that way it compares the whole unit project, not `src/domain`.

### Frontend (repo root, working directory `D:\HMI_Project_Usama\ProAct`)

| # | Command | Result | Counts |
|---|---|---|---|
| F1 | `npm run lint` | pass | 0 errors, 222 warnings in 122 files: `react-refresh/only-export-components` 114, `complexity` 82, `max-params` 12, `max-lines-per-function` 11, `max-depth` 2, `@typescript-eslint/no-unused-vars` 1 |
| F2 | `npm run typecheck` (`tsconfig.app.json`, `tsconfig.node.json`, `tsconfig.e2e.json`) | pass | 0 errors |
| F3 | `npx vitest run src/lib src/api` | pass | 20 files, 120 tests |
| F4 | `npx vitest run src/features/<area>/`, one folder per run (35 folders) | **fail** | 748 files (24 failed), 5493 tests (49 failed); see the table |
| F5 | `npx vitest run <file>` for each of the 24 failing files, one file per run (diagnosis only) | **fail** | 20 tests still fail in 9 files; 29 pass |

The folder filter ends in `/` so that `rca/` does not also pick up `rca-knowledge`, nor `event-hub/` pick up `event-hub-v1`. `src/features/login` has no test file.

| Folder | Files | Files failed | Tests | Tests failed | Result |
|---|---|---|---|---|---|
| `accounting-mode` | 1 | 0 | 4 | 0 | pass |
| `admin` | 15 | 2 | 109 | 4 | **fail** |
| `analysis-navigation` | 4 | 0 | 40 | 0 | pass |
| `approvals` | 14 | 0 | 144 | 0 | pass |
| `audit` | 7 | 0 | 45 | 0 | pass |
| `auth` | 10 | 2 | 321 | 10 | **fail** |
| `codes-admin` | 14 | 0 | 103 | 0 | pass |
| `delegations` | 4 | 1 | 36 | 2 | **fail** |
| `display-currency` | 3 | 0 | 10 | 0 | pass |
| `downtime-analysis` | 47 | 4 | 341 | 4 | **fail** |
| `equipment-setup` | 7 | 0 | 50 | 0 | pass |
| `event-hub` | 66 | 0 | 522 | 0 | pass |
| `event-hub-v1` | 1 | 0 | 1 | 0 | pass |
| `finance` | 8 | 0 | 60 | 0 | pass |
| `integration-console` | 30 | 0 | 239 | 0 | pass |
| `master-data` | 62 | 0 | 415 | 0 | pass |
| `measurement-uncertainty` | 7 | 0 | 50 | 0 | pass |
| `month-close` | 21 | 0 | 196 | 0 | pass |
| `notifications` | 2 | 0 | 10 | 0 | pass |
| `ops-reports` | 16 | 0 | 60 | 0 | pass |
| `permissions` | 1 | 0 | 4 | 0 | pass |
| `pla-analytics` | 93 | 4 | 628 | 6 | **fail** |
| `plan-dashboard` | 74 | 1 | 456 | 1 | **fail** |
| `plans-profiles-calendars` | 38 | 0 | 256 | 0 | pass |
| `plant-selector` | 3 | 0 | 11 | 0 | pass |
| `policy-backdate` | 1 | 0 | 4 | 0 | pass |
| `rca` | 83 | 9 | 641 | 21 | **fail** |
| `rca-knowledge` | 7 | 0 | 61 | 0 | pass |
| `settings` | 7 | 0 | 38 | 0 | pass |
| `shell` | 12 | 1 | 70 | 1 | **fail** |
| `tasks` | 7 | 0 | 57 | 0 | pass |
| `users` | 8 | 0 | 55 | 0 | pass |
| `ux-kit` | 73 | 0 | 444 | 0 | pass |
| `v2-foundation` | 1 | 0 | 3 | 0 | pass |
| `valuation-breakdown` | 1 | 0 | 9 | 0 | pass |
| **total (35 folders)** | 748 | 24 | 5493 | 49 | 8 folders fail |

**Not on the P0.4 list, so not run:** the 14 Vitest files outside `src/lib`, `src/api` and `src/features`: `src/app/routes/` (`daily-ops-gates`, `route-gates`, `section-eyebrows`), `src/contexts/` (`plant-selection-store`, `PlantSelectionContext`), `src/pages/NotFound`, `src/realtime/` (`invalidation-batcher`, `scoped-socket`), `src/services/api/` (`httpClient-refresh`, `httpClient-tenant`), `src/styles/traverse/` (`invalid-field`, `selected-segment`, `tokens`) and `src/test/code-hygiene`. (`src/test/integration` is excluded by `vitest.config.ts` and needs a running backend.) The first task that touches these runs them and records the result here.

### Already failing: frontend Vitest (F4, F5)

Every test that failed in a folder run, with the first error line as printed. Grouped by what happened when its file ran alone (F5).

**Fail every time, on their assertions (15).** In `page61-delegations.test.tsx` the `IN_FORCE` fixture ends on `${THIS_YEAR}-11-26`, which is before the run date (2026-11-29), so no row offers Revoke.

| Test (file > describe > test) | First error line | ms in folder run |
|---|---|---|
| src/features/auth/navigation-items.test.ts > navigation items by capability > every item is still listed, in section order | AssertionError: expected [ 'Dashboard', 'Reports', …(44) ] to deeply equal [ 'Dashboard', 'Reports', …(43) ] | 29 |
| src/features/auth/navigation-items.test.ts > navigation items by capability > a legacy SuperAdmin user in its home plant sees the same menu as before | AssertionError: expected [ 'Dashboard', 'Reports', …(43) ] to deeply equal [ 'Dashboard', 'Reports', …(42) ] | 48 |
| src/features/auth/navigation-items.test.ts > navigation items by capability > a legacy OrgAdmin user in its home plant sees the same menu as before | AssertionError: expected [ 'Dashboard', 'Reports', …(39) ] to deeply equal [ 'Dashboard', 'Reports', …(38) ] | 4 |
| src/features/auth/navigation-items.test.ts > navigation items by capability > a legacy TenantAdmin user in its home plant sees the same menu as before | AssertionError: expected [ 'Dashboard', 'Reports', …(39) ] to deeply equal [ 'Dashboard', 'Reports', …(38) ] | 3 |
| src/features/auth/navigation-items.test.ts > navigation items by capability > a legacy Manager user in its home plant sees the same menu as before | AssertionError: expected [ 'Dashboard', 'Reports', …(38) ] to deeply equal [ 'Dashboard', 'Reports', …(36) ] | 28 |
| src/features/auth/navigation-items.test.ts > navigation items by capability > a legacy Analyst user in its home plant sees the same menu as before | AssertionError: expected [ 'Dashboard', 'Reports', …(33) ] to deeply equal [ 'Dashboard', 'Reports', …(31) ] | 10 |
| src/features/auth/navigation-items.test.ts > navigation items by capability > a legacy Engineer user in its home plant sees the same menu as before | AssertionError: expected [ 'Dashboard', 'Reports', …(33) ] to deeply equal [ 'Dashboard', 'Reports', …(31) ] | 5 |
| src/features/auth/navigation-items.test.ts > navigation items by capability > a legacy Operator user in its home plant sees the same menu as before | AssertionError: expected [ 'Dashboard', 'Reports', …(20) ] to deeply equal [ 'Dashboard', …(19) ] | 2 |
| src/features/auth/navigation-items.test.ts > navigation sections > every item has its own icon | AssertionError: expected 45 to be 46 // Object.is equality | 2 |
| src/features/auth/page-names.test.ts > page names (QA M9) > the h1 of /equipment-setup is its menu name | AssertionError: expected false to be true // Object.is equality | 32 |
| src/features/delegations/page61-delegations.test.tsx > page 61: Approval delegations > phone rows: one stacked column with the parties, where and when, the reason and Revoke… | TestingLibraryElementError: Unable to find an accessible element with the role "button" and name "Revoke…" | 2252 |
| src/features/delegations/page61-delegations.test.tsx > page 61: Approval delegations > revoke: a reason is required and sent; never offered on an ended or revoked row | TestingLibraryElementError: Unable to find an element by: [data-testid="delegation-revoke"] | 138 |
| src/features/pla-analytics/pla-analytics-model.test.ts > PLA analytics scope (plan 3.6, T24) > falls back to the last 7 days ending at the instant given, never a moving window | AssertionError: expected { unitIds: [], …(13) } to match object { …(3) } | 41 |
| src/features/pla-analytics/pla-analytics-model.test.ts > PLA analytics scope (plan 3.6, T24) > U2c: a rolling window key of a Downtime / Event Hub link (window=24h) keeps its length instead of the 7-day default | AssertionError: expected 'Last 30 days' to be 'Last 7 days' // Object.is equality | 7 |
| src/features/pla-analytics/pla-analytics-model.test.ts > PLA analytics views and dashboard window (UI guidelines §2, §8) > the dashboard window rolls with the clock but is minute-stable (one cache entry per minute) | AssertionError: expected '30d' to be '7d' // Object.is equality | 3 |

**Time out, also when run alone (5).** The first wait (5 s) or the test limit (20 s) ran out; they may pass on an idle machine. Treat them as already failing until a run shows otherwise.

| Test (file > describe > test) | First error line | ms in folder run |
|---|---|---|
| src/features/admin/administration-routing.test.tsx > moved administration pages > a manager retains Settings access without getting plant administration or branding | TestingLibraryElementError: Unable to find role="group" and name "Calendar system" | 5116 |
| src/features/admin/page62-admin-panel.test.tsx > page 62: the Admin panel > a super administrator: Plant settings (current at bare /admin) · Custom attributes · Branding; no Status automation | TestingLibraryElementError: Unable to find role="heading" and name "Date and number display" | 5358 |
| src/features/downtime-analysis/page13-overview.test.tsx > page 13: header, band and status > one status badge, on the summary | TestingLibraryElementError: Unable to find an element by: [data-testid="figures-headline"] | 5220 |
| src/features/rca/case/actions/actions-pages-redesign.test.tsx > recommendations (RCA detail redesign) > sits in a card without a count (page 19 ruling 32) and a filter row of h-9 controls named by their options | TestingLibraryElementError: Unable to find an element by: [data-testid="recommendations-card"] | 6183 |
| src/features/shell/app-sidebar.test.tsx > AppSidebar > UI review 57.1: every sidebar path, and every path under another entry, marks exactly the one entry the menu highlights | Error: Test timed out in 20000ms. | 24472 |

**Failed only in the folder run; passed when run alone (29).** 28 are waits that ran out at 5 s or later; the RCA F-2 test read an empty title after 3.3 s. Load-sensitive: a later task that sees one of these fail re-runs the file alone before counting it.

| Test (file > describe > test) | First error line | ms in folder run |
|---|---|---|
| src/features/admin/administration-routing.test.tsx > moved administration pages > a production accountant reads Plant settings through the Settings deep link, display and week read only (page 62 Ask 62.1) | TestingLibraryElementError: Unable to find an element by: [data-testid="calendar-settings-read-only"] | 5241 |
| src/features/admin/page62-admin-panel.test.tsx > page 62: the Admin panel > a plant administrator: Plant settings · Custom attributes | TestingLibraryElementError: Unable to find role="heading" and name "Date and number display" | 5043 |
| src/features/downtime-analysis/downtime-cleanup.test.tsx > Downtime analysis cleanup (24 Oct 2026): header and filter bar > snapshot pages: one Provisional badge on the summary card (runs in its help); the export and its reason stay | TestingLibraryElementError: Unable to find an element by: [data-testid="snapshot-runs"] | 5317 |
| src/features/downtime-analysis/page14-stops.test.tsx > page 14: the stop records card > card heading for screen readers, one help button | TestingLibraryElementError: Unable to find role="link" and name `/^Open stop on HDPE Extruder 1, starting 29 Oct 09:30$/` | 5083 |
| src/features/downtime-analysis/page15-causes.test.tsx > page 15: the views row (rulings 1–3, 25) > views row on a computed plant | TestingLibraryElementError: Unable to find an element by: [data-testid="lost-production"] | 5882 |
| src/features/pla-analytics/page4-trends.test.tsx > Page 4 — PLA trends (D12, rulings 1–22) > 1 · the four series modes are a row of views, ?series= kept, no "Show" select | TestingLibraryElementError: Unable to find an element by: [data-testid="pla-oee-trend"] | 6187 |
| src/features/pla-analytics/page6-reconciliation.test.tsx > Page 6 — Reconciliation & data quality (D12, rulings 1–22) > 1 · the two inspections are a row of views, ?inspection= kept, no "Inspect" select | TestingLibraryElementError: Unable to find an element by: [data-testid="reconciliation-status"] | 5666 |
| src/features/pla-analytics/tabs/oee-tab.test.tsx > Page 5 — OEE (D12, rulings 1–15) > one help button per card, none on tiles; the dialog has its six parts and the data basis | TestingLibraryElementError: Unable to find an element by: [data-testid="pla-oee-operational"] | 5786 |
| src/features/plan-dashboard/page10-ui-review-cards.test.tsx > page 10 UI review — one card look (10.4 X20, 10.12) > 10.4 · every card of / is a framed card, its title, badge and help inside the frame | TestingLibraryElementError: Unable to find role="heading" and name "Waterfall · plan ledger" | 13751 |
| src/features/rca/rca-detail-workspace.test.tsx > RCA detail workspace and definition draft safety > shows saved facts on Overview and preserves query, focusable routes and Back/Forward through definition | TestingLibraryElementError: Unable to find an element by: [data-testid="case-editor"] | 10358 |
| src/features/rca/rca-detail-workspace.test.tsx > RCA detail workspace and definition draft safety > offers explicit restoration after section navigation and SPA leave, with reload warning outside the case | TestingLibraryElementError: Unable to find a label with the text of: Title | 5198 |
| src/features/rca/rca-ux-flows.test.tsx > RCA UX remediation flows (U1) > F-2: shows the stop being investigated and prefills an editable title and problem statement | AssertionError: expected '' to match /^Unit 100 · Die plate blockage · / | 3303 |
| src/features/rca/case/actions/actions-pages-redesign.test.tsx > recommendations (RCA detail redesign) > keeps its own empty messages: add when there is none, clear filters when none matches | TestingLibraryElementError: Unable to find a label with the text of: Search recommendations | 5324 |
| src/features/rca/case/actions/actions-pages-redesign.test.tsx > recommendations (RCA detail redesign) > with no recommendation, the empty message offers to add one | TestingLibraryElementError: Unable to find an element by: [data-testid="recommendations-card"] | 5089 |
| src/features/rca/case/actions/page19-actions.test.tsx > page 19 phase E: recommendations (rulings 32, 33; Ask 7) > one help, no count, the filters on one line without visible labels, and "Tasks" leaving the page | TestingLibraryElementError: Unable to find an element by: [data-testid="recommendations-card"] | 15431 |
| src/features/rca/case/evidence/evidence-pages-redesign.test.tsx > evidence list (RCA detail redesign) > sits in a card without a count (page 19 ruling 18), a search named by its placeholder and type counts that do not wrap | TestingLibraryElementError: Unable to find an element by: [data-testid="evidence-card"] | 6023 |
| src/features/rca/case/evidence/evidence-pages-redesign.test.tsx > evidence list (RCA detail redesign) > keeps its own empty message with the add action when nothing is collected | TestingLibraryElementError: Unable to find an element by: [data-testid="own-empty"] | 5453 |
| src/features/rca/case/evidence/evidence-pages-redesign.test.tsx > evidence list (RCA detail redesign) > offers to clear a search that finds nothing | TestingLibraryElementError: Unable to find a label with the text of: Search evidence | 5241 |
| src/features/rca/case/evidence/page19-evidence.test.tsx > page 19 phase C: the evidence list (rulings 18–20, Ask 4) > the Evidence card: no count, one help, the unlabelled search on the line of the type counts | TestingLibraryElementError: Unable to find an element by: [data-testid="evidence-card"] | 5351 |
| src/features/rca/case/evidence/page19-evidence.test.tsx > page 19 phase C: the evidence list (rulings 18–20, Ask 4) > the help names the 5P categories, the evidence request and the absence words | TestingLibraryElementError: Unable to find an element by: [data-testid="evidence-card"] | 5224 |
| src/features/rca/case/evidence/page19-evidence.test.tsx > page 19 phase C: the evidence list (rulings 18–20, Ask 4) > request status is a badge with its glyph; absence words; short due days; Overdue kept | TestingLibraryElementError: Unable to find an element by: [data-testid="evidence-card"] | 5052 |
| src/features/rca/case/links/page19-links.test.tsx > page 19 phase F: the Links card (ruling 39, Ask 5) > rows name their target from the stored package and open its stop | TestingLibraryElementError: Unable to find an element by: [data-testid="links-card"] | 6000 |
| src/features/rca/case/links/page19-links.test.tsx > page 19 phase F: the Links card (ruling 39, Ask 5) > "Show package" / "Hide package" opens the evidence package under its heading | TestingLibraryElementError: Unable to find an element by: [data-testid="links-card"] | 5064 |
| src/features/rca/case/links/page19-links.test.tsx > page 19 phase F: the Links card (ruling 39, Ask 5) > the Links help: link types, the frozen package, links stay | TestingLibraryElementError: Unable to find an element by: [data-testid="links-card"] | 5122 |
| src/features/rca/case/analysis/page19-analysis-tools.test.tsx > page 19 phase D2: 5-Why (ruling 25) > titled parts, the depth as a neutral badge, and "Ask another why" says why it is disabled | TestingLibraryElementError: Unable to find an element by: [data-testid="five-why-tool"] | 9228 |
| src/features/rca/case/analysis/page19-analysis-tools.test.tsx > page 19 phase D2: 5-Why (ruling 25) > a closed investigation keeps the parts as text, with no disabled reason | TestingLibraryElementError: Unable to find an element by: [data-testid="five-why-tool"] | 5532 |
| src/features/rca/case/analysis/page19-analysis.test.tsx > page 19 phase D1: Analysis methods (ruling 23) > one help, the flat "Definition" link, nine tiles with their statuses, the logic-tree words | TestingLibraryElementError: Unable to find role="region" and name "Analysis methods" | 6068 |
| src/features/rca/case/analysis/page19-analysis.test.tsx > page 19 phase D1: Causes (ruling 31, Ask 3, Ask 5) > a framed card with one help; evidence names open their items; "No supporting evidence linked"; Retired is neutral | TestingLibraryElementError: Unable to find role="region" and name "Causes" | 5251 |
| src/features/rca/case/analysis/page19-analysis.test.tsx > page 19 phase D1: Causes (ruling 31, Ask 3, Ask 5) > in Closure review a neutral "Locked" badge says why on hover and focus; no add, edit or delete | TestingLibraryElementError: Unable to find an element by: [data-testid="causes-root"] | 5056 |

### Already failing: backend ESLint (B1)

Errors per file (298 in 39 files). Rule names drop the `@typescript-eslint/` prefix.

| File | Errors | Rules |
|---|---|---|
| `scripts/bootstrap-admin.ts` | 4 | `no-unsafe-assignment` 2, `no-unsafe-member-access` 2 |
| `scripts/check-database-status.ts` | 21 | `prettier/prettier` 13, `no-unsafe-member-access` 6, `no-unsafe-assignment` 2 |
| `scripts/delete-all-data.ts` | 25 | `prettier/prettier` 9, `no-unsafe-member-access` 6, `no-unsafe-call` 4, `no-unsafe-assignment` 3, `no-unused-vars` 2, `no-require-imports` 1 |
| `scripts/demo-showcase/seed-rca-causes.ts` | 10 | `prettier/prettier` 10 |
| `scripts/ensure-roles-tasks.ts` | 14 | `no-unsafe-call` 6, `no-unsafe-member-access` 6, `no-unsafe-assignment` 1, `prettier/prettier` 1 |
| `scripts/marun-train/publish-production-day.ts` | 1 | `prettier/prettier` 1 |
| `scripts/marun-train/repair-closed-case-texts.ts` | 1 | `prettier/prettier` 1 |
| `scripts/mqtt/publish-sim.ts` | 1 | `prettier/prettier` 1 |
| `scripts/seed-demo-users.ts` | 14 | `prettier/prettier` 11, `no-unsafe-member-access` 2, `no-unsafe-return` 1 |
| `src/auth/decorators/current-user.decorator.ts` | 5 | `no-unsafe-assignment` 2, `no-unsafe-member-access` 2, `no-unsafe-return` 1 |
| `src/auth/dto/register.dto.ts` | 4 | `no-unsafe-return` 4 |
| `src/auth/guards/tenant.guard.ts` | 9 | `no-unsafe-member-access` 6, `no-unsafe-assignment` 3 |
| `src/common/dto/bulk-operations.dto.ts` | 2 | `no-unused-vars` 2 |
| `src/common/filters/api-exception.filter.spec.ts` | 11 | `no-unsafe-return` 5, `no-unsafe-member-access` 4, `no-unsafe-assignment` 2 |
| `src/common/filters/api-exception.filter.ts` | 3 | `no-unsafe-enum-comparison` 3 |
| `src/common/middleware/request-logger.middleware.ts` | 7 | `no-unsafe-return` 3, `no-unsafe-call` 3, `no-unsafe-assignment` 1 |
| `src/common/security/route-guard-inventory.ts` | 1 | `no-unsafe-assignment` 1 |
| `src/database/migrations/1794030000000-ProvisionalFxRates.ts` | 1 | `no-unsafe-assignment` 1 |
| `src/evidence-category/evidence-category.entity.ts` | 3 | `no-unused-vars` 3 |
| `src/evidence-location/evidence-location.entity.ts` | 3 | `no-unused-vars` 3 |
| `src/intake/adapters/mqtt/handlers/mqtt-state.handler.spec.ts` | 1 | `no-unsafe-assignment` 1 |
| `src/periods/policy-bodies.spec.ts` | 2 | `no-unused-vars` 2 |
| `src/production-event/dto/create-production-event.dto.ts` | 3 | `no-unused-vars` 3 |
| `src/rca-template/rca-template.entity.ts` | 5 | `no-unused-vars` 4, `no-unsafe-return` 1 |
| `test/auth.e2e-spec.ts` | 15 | `no-unsafe-member-access` 7, `no-unsafe-assignment` 5, `no-unused-vars` 3 |
| `test/integration/api-contract.int-spec.ts` | 18 | `no-unsafe-member-access` 11, `no-unsafe-assignment` 4, `no-unsafe-call` 3 |
| `test/integration/calendars-api.int-spec.ts` | 6 | `no-unsafe-member-access` 6 |
| `test/integration/event-interval.int-spec.ts` | 29 | `no-unsafe-member-access` 27, `no-unsafe-call` 1, `no-unsafe-assignment` 1 |
| `test/integration/event-revisions.int-spec.ts` | 29 | `no-unsafe-member-access` 25, `no-unsafe-assignment` 4 |
| `test/integration/pi-signal-updates.int-spec.ts` | 1 | `no-unsafe-assignment` 1 |
| `test/integration/plans-legacy.int-spec.ts` | 1 | `no-unsafe-assignment` 1 |
| `test/integration/plans-migration.int-spec.ts` | 1 | `no-unsafe-assignment` 1 |
| `test/integration/reconciliation-draft-lines.int-spec.ts` | 2 | `no-unsafe-assignment` 1, `no-unsafe-call` 1 |
| `test/integration/tenancy.int-spec.ts` | 21 | `no-unsafe-member-access` 20, `no-unsafe-call` 1 |
| `test/organization.e2e-spec.ts` | 2 | `no-unsafe-assignment` 1, `no-unsafe-member-access` 1 |
| `test/organizations.e2e-spec.ts` | 6 | `no-unsafe-member-access` 5, `no-unsafe-assignment` 1 |
| `test/production.e2e-spec.ts` | 6 | `no-unused-vars` 2, `no-unsafe-assignment` 2, `no-unsafe-member-access` 2 |
| `test/run-all-tests.ts` | 4 | `no-unused-vars` 2, `require-await` 1, `no-unsafe-member-access` 1 |
| `test/test-helpers.ts` | 6 | `no-unused-vars` 3, `no-unsafe-assignment` 1, `no-unsafe-member-access` 1, `require-await` 1 |

Warnings (not failures): 156 in 73 files, `@typescript-eslint/no-unsafe-argument` 153 and `@typescript-eslint/no-floating-promises` 3; most are in `test/integration/*.int-spec.ts` and `test/*.e2e-spec.ts`.

<details>
<summary>All 298 backend ESLint errors, verbatim (line:column, message, rule)</summary>

```text
scripts/bootstrap-admin.ts
  56:9 error Unsafe assignment of an `any` value @typescript-eslint/no-unsafe-assignment
  60:16 error Unsafe member access .length on an `any` value @typescript-eslint/no-unsafe-member-access
  61:21 error Unsafe member access [0] on an `any` value @typescript-eslint/no-unsafe-member-access
  77:11 error Unsafe assignment of an `any` value @typescript-eslint/no-unsafe-assignment
scripts/check-database-status.ts
  33:1 error Delete `····` prettier/prettier
  54:11 error Unsafe assignment of an `any` value @typescript-eslint/no-unsafe-assignment
  55:1 error Delete `····` prettier/prettier
  56:16 error Unsafe member access .length on an `any` value @typescript-eslint/no-unsafe-member-access
  58:19 error Replace `'···The·database·might·be·empty·or·schema·not·created·yet.\n'` with `␍⏎········'···The·database·might·be·empty·or·schema·not·created·yet.\n',␍⏎······` prettier/prettier
  60:35 error Unsafe member access .length on an `any` value @typescript-eslint/no-unsafe-member-access
  61:1 error Delete `······` prettier/prettier
  64:1 error Delete `······` prettier/prettier
  66:15 error Unsafe assignment of an `any` value @typescript-eslint/no-unsafe-assignment
  66:33 error Unsafe member access .table_name on an `any` value @typescript-eslint/no-unsafe-member-access
  67:41 error Unsafe member access .row_count on an `any` value @typescript-eslint/no-unsafe-member-access
  69:1 error Delete `········` prettier/prettier
  77:1 error Delete `······` prettier/prettier
  79:43 error Unsafe member access .length on an `any` value @typescript-eslint/no-unsafe-member-access
  83:1 error Delete `······` prettier/prettier
  85:21 error Replace `'\n✅·Database·is·completely·empty·-·all·tables·have·0·rows.'` with `␍⏎··········'\n✅·Database·is·completely·empty·-·all·tables·have·0·rows.',␍⏎········` prettier/prettier
  87:21 error Replace ``\n⚠️··Database·still·contains·${totalRows}·rows·across·${tablesWithData}·table(s).`` with `␍⏎··········`\n⚠️··Database·still·contains·${totalRows}·rows·across·${tablesWithData}·table(s).`,␍⏎········` prettier/prettier
  88:21 error Replace `'···You·may·need·to·run·the·delete·script·again·or·check·for·foreign·key·constraints.'` with `␍⏎··········'···You·may·need·to·run·the·delete·script·again·or·check·for·foreign·key·constraints.',␍⏎········` prettier/prettier
  93:32 error Delete `␍⏎` prettier/prettier
  96:55 error Unsafe member access .message on an `any` value @typescript-eslint/no-unsafe-member-access
  113:1 error Delete `␍⏎` prettier/prettier
scripts/delete-all-data.ts
  3:3 error Delete `·` prettier/prettier
  6:3 error Delete `·` prettier/prettier
  13:13 error 'path' is defined but never used @typescript-eslint/no-unused-vars
  14:13 error 'fs' is defined but never used @typescript-eslint/no-unused-vars
  22:1 error Delete `··` prettier/prettier
  24:9 error Unsafe assignment of an `any` value @typescript-eslint/no-unsafe-assignment
  24:20 error Unsafe call of an `any` typed value @typescript-eslint/no-unsafe-call
  24:20 error A `require()` style import is forbidden @typescript-eslint/no-require-imports
  24:40 error Unsafe member access .createInterface on an `any` value @typescript-eslint/no-unsafe-member-access
  26:27 error Insert `,` prettier/prettier
  30:5 error Unsafe call of an `any` typed value @typescript-eslint/no-unsafe-call
  30:14 error Unsafe member access .question on an `any` value @typescript-eslint/no-unsafe-member-access
  31:7 error Unsafe call of an `any` typed value @typescript-eslint/no-unsafe-call
  31:16 error Unsafe member access .close on an `any` value @typescript-eslint/no-unsafe-member-access
  64:29 error Replace `'EXEC·sp_MSforeachtable·"ALTER·TABLE·?·NOCHECK·CONSTRAINT·all"'` with `⏎······'EXEC·sp_MSforeachtable·"ALTER·TABLE·?·NOCHECK·CONSTRAINT·all"',⏎····` prettier/prettier
  110:15 error Unsafe assignment of an `any` value @typescript-eslint/no-unsafe-assignment
  111:15 error Unsafe assignment of an `any` value @typescript-eslint/no-unsafe-assignment
  111:37 error Unsafe member access .affectedRows on an `any` value @typescript-eslint/no-unsafe-member-access
  118:13 error Unsafe call of an `any` typed value @typescript-eslint/no-unsafe-call
  118:19 error Unsafe member access .message on an `any` value @typescript-eslint/no-unsafe-member-access
  121:69 error Unsafe member access .message on an `any` value @typescript-eslint/no-unsafe-member-access
  127:29 error Replace `'EXEC·sp_MSforeachtable·"ALTER·TABLE·?·CHECK·CONSTRAINT·all"'` with `⏎······'EXEC·sp_MSforeachtable·"ALTER·TABLE·?·CHECK·CONSTRAINT·all"',⏎····` prettier/prettier
  131:17 error Replace ``✅·Data·deletion·complete!·Total·rows·deleted:·${totalDeleted}`` with `⏎······`✅·Data·deletion·complete!·Total·rows·deleted:·${totalDeleted}`,⏎····` prettier/prettier
  135:32 error Delete `⏎` prettier/prettier
  160:1 error Delete `⏎` prettier/prettier
scripts/demo-showcase/seed-rca-causes.ts
  11:12 error Replace `·'Equipment'·|·'Process'·|·'Material'·|·'Personnel'·|·'Environment'` with `⏎····|·'Equipment'⏎····|·'Process'⏎····|·'Material'⏎····|·'Personnel'⏎····|·'Environment'⏎···` prettier/prettier
  15:4 error Replace `·code:·'EQ-WEAR',·name:·'Component·wear·beyond·service·limit',·category:·'Equipment'` with `⏎····code:·'EQ-WEAR',⏎····name:·'Component·wear·beyond·service·limit',⏎····category:·'Equipment',⏎·` prettier/prettier
  17:4 error Replace `·code:·'PR-MELT',·name:·'Melt·temperature·or·pressure·out·of·window',·category:·'Process'` with `⏎····code:·'PR-MELT',⏎····name:·'Melt·temperature·or·pressure·out·of·window',⏎····category:·'Process',⏎·` prettier/prettier
  18:4 error Replace `·code:·'MA-CONTAM',·name:·'Contaminated·or·off-spec·resin·feed',·category:·'Material'` with `⏎····code:·'MA-CONTAM',⏎····name:·'Contaminated·or·off-spec·resin·feed',⏎····category:·'Material',⏎·` prettier/prettier
  19:4 error Replace `·code:·'ME-PM',·name:·'Preventive·maintenance·interval·too·long',·category:·'Method'` with `⏎····code:·'ME-PM',⏎····name:·'Preventive·maintenance·interval·too·long',⏎····category:·'Method',⏎·` prettier/prettier
  20:4 error Replace `·code:·'ME-PROC',·name:·'Operating·procedure·missing·or·unclear',·category:·'Method'` with `⏎····code:·'ME-PROC',⏎····name:·'Operating·procedure·missing·or·unclear',⏎····category:·'Method',⏎·` prettier/prettier
  21:4 error Replace `·code:·'PE-SKILL',·name:·'Task·skill·or·training·gap',·category:·'Personnel'` with `⏎····code:·'PE-SKILL',⏎····name:·'Task·skill·or·training·gap',⏎····category:·'Personnel',⏎·` prettier/prettier
  22:4 error Replace `·code:·'EN-UTIL',·name:·'Utility·supply·disturbance·(power,·cooling·water)',·category:·'Environment'` with `⏎····code:·'EN-UTIL',⏎····name:·'Utility·supply·disturbance·(power,·cooling·water)',⏎····category:·'Environment',⏎·` prettier/prettier
  30:17 error Replace `'rca·causes·(demo)',·missing.length,·DEMO_CAUSES.length·-·missing.length,·'Demo·6M·cause·catalogue'` with `⏎····'rca·causes·(demo)',⏎····missing.length,⏎····DEMO_CAUSES.length·-·missing.length,⏎····'Demo·6M·cause·catalogue',⏎··` prettier/prettier
  33:23 error Replace `'/v2/rca-causes',·{·...cause,·description:·'Demo·cause·(showcase·catalogue)'·},·'demo·rca·cause'` with `⏎······'/v2/rca-causes',⏎······{·...cause,·description:·'Demo·cause·(showcase·catalogue)'·},⏎······'demo·rca·cause',⏎····` prettier/prettier
scripts/ensure-roles-tasks.ts
  9:9 error Unsafe assignment of an error typed value @typescript-eslint/no-unsafe-assignment
  9:22 error Unsafe call of a type that could not be resolved @typescript-eslint/no-unsafe-call
  9:26 error Unsafe member access .connect on a type that cannot be resolved @typescript-eslint/no-unsafe-member-access
  60:9 error Unsafe call of a type that could not be resolved @typescript-eslint/no-unsafe-call
  60:9 error Unsafe call of a type that could not be resolved @typescript-eslint/no-unsafe-call
  60:14 error Unsafe member access .request on a type that cannot be resolved @typescript-eslint/no-unsafe-member-access
  60:24 error Unsafe member access .query on a type that cannot be resolved @typescript-eslint/no-unsafe-member-access
  61:9 error Unsafe call of a type that could not be resolved @typescript-eslint/no-unsafe-call
  61:9 error Unsafe call of a type that could not be resolved @typescript-eslint/no-unsafe-call
  61:14 error Unsafe member access .request on a type that cannot be resolved @typescript-eslint/no-unsafe-member-access
  61:24 error Unsafe member access .query on a type that cannot be resolved @typescript-eslint/no-unsafe-member-access
  62:9 error Unsafe call of a type that could not be resolved @typescript-eslint/no-unsafe-call
  62:14 error Unsafe member access .close on a type that cannot be resolved @typescript-eslint/no-unsafe-member-access
  70:1 error Delete `␍⏎` prettier/prettier
scripts/marun-train/publish-production-day.ts
  20:9 error Replace `⏎··parseCliArgs,⏎··stringFlag,⏎` with `·parseCliArgs,·stringFlag·` prettier/prettier
scripts/marun-train/repair-closed-case-texts.ts
  16:9 error Replace `⏎··parseCliArgs,⏎··stringFlag,⏎` with `·parseCliArgs,·stringFlag·` prettier/prettier
scripts/mqtt/publish-sim.ts
  21:9 error Replace `⏎··parseCliArgs,⏎··stringFlag,⏎` with `·parseCliArgs,·stringFlag·` prettier/prettier
scripts/seed-demo-users.ts
  17:4 error Replace `·email:·'admin@acme.com',·password:·'***',·name:·'Acme·Admin',·role:·'SuperAdmin'` with `⏎····email:·'admin@acme.com',⏎····password:·'***',⏎····name:·'Acme·Admin',⏎····role:·'SuperAdmin',⏎·` prettier/prettier
  18:4 error Replace `·email:·'test@example.com',·password:·'***',·name:·'Test·SuperAdmin',·role:·'SuperAdmin'` with `⏎····email:·'test@example.com',⏎····password:·'***',⏎····name:·'Test·SuperAdmin',⏎····role:·'SuperAdmin',⏎·` prettier/prettier
  19:4 error Replace `·email:·'manager@acme.com',·password:·'***',·name:·'Acme·Plant·Manager',·role:·'TenantAdmin'` with `⏎····email:·'manager@acme.com',⏎····password:·'***',⏎····name:·'Acme·Plant·Manager',⏎····role:·'TenantAdmin',⏎·` prettier/prettier
  20:4 error Replace `·email:·'engineer@acme.com',·password:·'***',·name:·'Acme·Engineer',·role:·'Engineer'` with `⏎····email:·'engineer@acme.com',⏎····password:·'***',⏎····name:·'Acme·Engineer',⏎····role:·'Engineer',⏎·` prettier/prettier
  21:4 error Replace `·email:·'operator@acme.com',·password:·'***',·name:·'Acme·Operator',·role:·'Operator'` with `⏎····email:·'operator@acme.com',⏎····password:·'***',⏎····name:·'Acme·Operator',⏎····role:·'Operator',⏎·` prettier/prettier
  24:26 error Replace `client:·Client,·table:·string,·code:·string,·values:·Record<string,·unknown>` with `⏎··client:·Client,⏎··table:·string,⏎··code:·string,⏎··values:·Record<string,·unknown>,⏎` prettier/prettier
  25:39 error Replace ``SELECT·id·FROM·${table}·WHERE·code·=·$1`,·[code]` with `⏎····`SELECT·id·FROM·${table}·WHERE·code·=·$1`,⏎····[code],⏎··` prettier/prettier
  26:29 error Unsafe return of a value of type `any` @typescript-eslint/no-unsafe-return
  26:53 error Unsafe member access .id on an `any` value @typescript-eslint/no-unsafe-member-access
  49:44 error Replace `client,·'organizations',·'demo-org',·{·name:·'Demo·Org'·}` with `⏎······client,⏎······'organizations',⏎······'demo-org',⏎······{·name:·'Demo·Org'·},⏎····` prettier/prettier
  56:46 error Replace `user.password,·parseInt(process.env.BCRYPT_ROUNDS·||·'10',·10)` with `⏎········user.password,⏎········parseInt(process.env.BCRYPT_ROUNDS·||·'10',·10),⏎······` prettier/prettier
  65:10 error Replace `randomUUID(),·user.name,·user.email.toLowerCase(),·passwordHash,·user.role,·tenantId,·organizationId` with `⏎··········randomUUID(),⏎··········user.name,⏎··········user.email.toLowerCase(),⏎··········passwordHash,⏎··········user.role,⏎··········tenantId,⏎··········organizationId,⏎········` prettier/prettier
  67:19 error Replace ``··${result.rows[0].inserted·?·'created'·:·'updated'}·${user.email}·(${user.role})`` with `⏎········`··${result.rows[0].inserted·?·'created'·:·'updated'}·${user.email}·(${user.role})`,⏎······` prettier/prettier
  67:39 error Unsafe member access .inserted on an `any` value @typescript-eslint/no-unsafe-member-access
src/auth/decorators/current-user.decorator.ts
  5:11 error Unsafe assignment of an `any` value @typescript-eslint/no-unsafe-assignment
  6:11 error Unsafe assignment of an `any` value @typescript-eslint/no-unsafe-assignment
  6:26 error Unsafe member access .user on an `any` value @typescript-eslint/no-unsafe-member-access
  8:5 error Unsafe return of a value of type `any` @typescript-eslint/no-unsafe-return
  8:26 error Unsafe member access [data] on an `any` value @typescript-eslint/no-unsafe-member-access
src/auth/dto/register.dto.ts
  39:30 error Unsafe return of a value of type `any` @typescript-eslint/no-unsafe-return
  49:30 error Unsafe return of a value of type `any` @typescript-eslint/no-unsafe-return
  61:30 error Unsafe return of a value of type `any` @typescript-eslint/no-unsafe-return
  71:30 error Unsafe return of a value of type `any` @typescript-eslint/no-unsafe-return
src/auth/guards/tenant.guard.ts
  11:11 error Unsafe assignment of an `any` value @typescript-eslint/no-unsafe-assignment
  12:11 error Unsafe assignment of an `any` value @typescript-eslint/no-unsafe-assignment
  12:26 error Unsafe member access .user on an `any` value @typescript-eslint/no-unsafe-member-access
  13:11 error Unsafe assignment of an `any` value @typescript-eslint/no-unsafe-assignment
  14:15 error Unsafe member access .params on an `any` value @typescript-eslint/no-unsafe-member-access
  15:15 error Unsafe member access .query on an `any` value @typescript-eslint/no-unsafe-member-access
  16:15 error Unsafe member access .body on an `any` value @typescript-eslint/no-unsafe-member-access
  19:14 error Unsafe member access .role on an `any` value @typescript-eslint/no-unsafe-member-access
  24:26 error Unsafe member access .tenantId on an `any` value @typescript-eslint/no-unsafe-member-access
src/common/dto/bulk-operations.dto.ts
  2:19 error 'IsOptional' is defined but never used @typescript-eslint/no-unused-vars
  2:31 error 'IsString' is defined but never used @typescript-eslint/no-unused-vars
src/common/filters/api-exception.filter.spec.ts
  39:12 error Unsafe member access .statusCode on an `any` value. `this` is typed as `any`. You can try to fix this by turning on the `noImplicitThis` compiler option, or adding a `this` parameter to the function @typescript-eslint/no-unsafe-member-access
  40:7 error Unsafe return of a value of type ``any``. `this` is typed as `any`. You can try to fix this by turning on the `noImplicitThis` compiler option, or adding a `this` parameter to the function @typescript-eslint/no-unsafe-return
  43:12 error Unsafe member access .body on an `any` value. `this` is typed as `any`. You can try to fix this by turning on the `noImplicitThis` compiler option, or adding a `this` parameter to the function @typescript-eslint/no-unsafe-member-access
  44:7 error Unsafe return of a value of type ``any``. `this` is typed as `any`. You can try to fix this by turning on the `noImplicitThis` compiler option, or adding a `this` parameter to the function @typescript-eslint/no-unsafe-return
  47:12 error Unsafe member access .headers on an `any` value. `this` is typed as `any`. You can try to fix this by turning on the `noImplicitThis` compiler option, or adding a `this` parameter to the function @typescript-eslint/no-unsafe-member-access
  50:7 error Unsafe return of a value of type ``any``. `this` is typed as `any`. You can try to fix this by turning on the `noImplicitThis` compiler option, or adding a `this` parameter to the function @typescript-eslint/no-unsafe-return
  50:19 error Unsafe member access .headers on an `any` value. `this` is typed as `any`. You can try to fix this by turning on the `noImplicitThis` compiler option, or adding a `this` parameter to the function @typescript-eslint/no-unsafe-member-access
  72:19 error Unsafe return of a value of type `any` @typescript-eslint/no-unsafe-return
  73:18 error Unsafe return of a value of type `any` @typescript-eslint/no-unsafe-return
  91:7 error Unsafe assignment of an `any` value @typescript-eslint/no-unsafe-assignment
  158:7 error Unsafe assignment of an `any` value @typescript-eslint/no-unsafe-assignment
src/common/filters/api-exception.filter.ts
  47:7 error The two values in this comparison do not have a shared enum type @typescript-eslint/no-unsafe-enum-comparison
  108:33 error The two values in this comparison do not have a shared enum type @typescript-eslint/no-unsafe-enum-comparison
  140:9 error The two values in this comparison do not have a shared enum type @typescript-eslint/no-unsafe-enum-comparison
src/common/middleware/request-logger.middleware.ts
  20:11 error Unsafe assignment of an `any` value @typescript-eslint/no-unsafe-assignment
  45:9 error Unsafe return of a value of type `any` @typescript-eslint/no-unsafe-return
  45:16 error Unsafe call of an `any` typed value @typescript-eslint/no-unsafe-call
  47:9 error Unsafe return of a value of type `any` @typescript-eslint/no-unsafe-return
  47:16 error Unsafe call of an `any` typed value @typescript-eslint/no-unsafe-call
  49:9 error Unsafe return of a value of type `any` @typescript-eslint/no-unsafe-return
  49:16 error Unsafe call of an `any` typed value @typescript-eslint/no-unsafe-call
src/common/security/route-guard-inventory.ts
  133:9 error Unsafe assignment of an `any` value @typescript-eslint/no-unsafe-assignment
src/database/migrations/1794030000000-ProvisionalFxRates.ts
  54:11 error Unsafe assignment of an `any` value @typescript-eslint/no-unsafe-assignment
src/evidence-category/evidence-category.entity.ts
  7:3 error 'ManyToOne' is defined but never used @typescript-eslint/no-unused-vars
  8:3 error 'JoinColumn' is defined but never used @typescript-eslint/no-unused-vars
  10:10 error 'Tenant' is defined but never used @typescript-eslint/no-unused-vars
src/evidence-location/evidence-location.entity.ts
  7:3 error 'ManyToOne' is defined but never used @typescript-eslint/no-unused-vars
  8:3 error 'JoinColumn' is defined but never used @typescript-eslint/no-unused-vars
  10:10 error 'Tenant' is defined but never used @typescript-eslint/no-unused-vars
src/intake/adapters/mqtt/handlers/mqtt-state.handler.spec.ts
  116:9 error Unsafe assignment of an `any` value @typescript-eslint/no-unsafe-assignment
src/periods/policy-bodies.spec.ts
  79:32 error '_omitted' is assigned a value but never used @typescript-eslint/no-unused-vars
  105:43 error '_omitted' is assigned a value but never used @typescript-eslint/no-unused-vars
src/production-event/dto/create-production-event.dto.ts
  9:3 error 'IsEnum' is defined but never used @typescript-eslint/no-unused-vars
  11:10 error 'Type' is defined but never used @typescript-eslint/no-unused-vars
  11:16 error 'Transform' is defined but never used @typescript-eslint/no-unused-vars
src/rca-template/rca-template.entity.ts
  7:3 error 'ManyToOne' is defined but never used @typescript-eslint/no-unused-vars
  8:3 error 'JoinColumn' is defined but never used @typescript-eslint/no-unused-vars
  12:10 error 'Organization' is defined but never used @typescript-eslint/no-unused-vars
  13:10 error 'Tenant' is defined but never used @typescript-eslint/no-unused-vars
  51:11 error Unsafe return of a value of type `any` @typescript-eslint/no-unsafe-return
test/auth.e2e-spec.ts
  1:10 error 'Test' is defined but never used @typescript-eslint/no-unused-vars
  1:16 error 'TestingModule' is defined but never used @typescript-eslint/no-unused-vars
  4:10 error 'AppModule' is defined but never used @typescript-eslint/no-unused-vars
  32:27 error Unsafe member access .email on an `any` value @typescript-eslint/no-unsafe-member-access
  75:27 error Unsafe member access .user on an `any` value @typescript-eslint/no-unsafe-member-access
  110:13 error Unsafe assignment of an `any` value @typescript-eslint/no-unsafe-assignment
  110:42 error Unsafe member access .refresh_token on an `any` value @typescript-eslint/no-unsafe-member-access
  114:17 error Unsafe assignment of an `any` value @typescript-eslint/no-unsafe-assignment
  132:13 error Unsafe assignment of an `any` value @typescript-eslint/no-unsafe-assignment
  132:35 error Unsafe member access .access_token on an `any` value @typescript-eslint/no-unsafe-member-access
  136:17 error Unsafe assignment of an `any` value @typescript-eslint/no-unsafe-assignment
  139:27 error Unsafe member access .valid on an `any` value @typescript-eslint/no-unsafe-member-access
  161:13 error Unsafe assignment of an `any` value @typescript-eslint/no-unsafe-assignment
  161:35 error Unsafe member access .access_token on an `any` value @typescript-eslint/no-unsafe-member-access
  168:27 error Unsafe member access .email on an `any` value @typescript-eslint/no-unsafe-member-access
test/integration/api-contract.int-spec.ts
  42:26 error Unsafe member access .status on an `any` value @typescript-eslint/no-unsafe-member-access
  53:7 error Unsafe assignment of an `any` value @typescript-eslint/no-unsafe-assignment
  58:21 error Unsafe member access .correlationId on an `any` value @typescript-eslint/no-unsafe-member-access
  67:26 error Unsafe member access .code on an `any` value @typescript-eslint/no-unsafe-member-access
  81:24 error Unsafe member access .correlationId on an `any` value @typescript-eslint/no-unsafe-member-access
  93:7 error Unsafe assignment of an `any` value @typescript-eslint/no-unsafe-assignment
  95:33 error Unsafe member access .message on an `any` value @typescript-eslint/no-unsafe-member-access
  105:26 error Unsafe member access .code on an `any` value @typescript-eslint/no-unsafe-member-access
  106:40 error Unsafe member access .message on an `any` value @typescript-eslint/no-unsafe-member-access
  107:12 error Unsafe call of an `any` typed value @typescript-eslint/no-unsafe-call
  107:26 error Unsafe member access .message on an `any` value @typescript-eslint/no-unsafe-member-access
  108:12 error Unsafe call of an `any` typed value @typescript-eslint/no-unsafe-call
  108:26 error Unsafe member access .message on an `any` value @typescript-eslint/no-unsafe-member-access
  109:11 error Unsafe assignment of an `any` value @typescript-eslint/no-unsafe-assignment
  109:20 error Unsafe call of an `any` typed value @typescript-eslint/no-unsafe-call
  109:34 error Unsafe member access .fieldErrors on an `any` value @typescript-eslint/no-unsafe-member-access
  134:42 error Unsafe member access .id on an `any` value @typescript-eslint/no-unsafe-member-access
  173:9 error Unsafe assignment of an `any` value @typescript-eslint/no-unsafe-assignment
test/integration/calendars-api.int-spec.ts
  130:23 error Unsafe member access .items on an `any` value @typescript-eslint/no-unsafe-member-access
  169:73 error Unsafe member access .items on an `any` value @typescript-eslint/no-unsafe-member-access
  271:29 error Unsafe member access .items on an `any` value @typescript-eslint/no-unsafe-member-access
  280:15 error Unsafe member access .items on an `any` value @typescript-eslint/no-unsafe-member-access
  286:23 error Unsafe member access .nextCursor on an `any` value @typescript-eslint/no-unsafe-member-access
  430:70 error Unsafe member access .items on an `any` value @typescript-eslint/no-unsafe-member-access
test/integration/event-interval.int-spec.ts
  74:54 error Unsafe member access .id on an `any` value @typescript-eslint/no-unsafe-member-access
  77:29 error Unsafe member access .duration on an `any` value @typescript-eslint/no-unsafe-member-access
  109:28 error Unsafe member access .endTime on an `any` value @typescript-eslint/no-unsafe-member-access
  118:28 error Unsafe member access .isOpen on an `any` value @typescript-eslint/no-unsafe-member-access
  119:28 error Unsafe member access .durationSeconds on an `any` value @typescript-eslint/no-unsafe-member-access
  121:33 error Unsafe member access .asOf on an `any` value @typescript-eslint/no-unsafe-member-access
  123:28 error Unsafe member access .elapsedSeconds on an `any` value @typescript-eslint/no-unsafe-member-access
  140:28 error Unsafe member access .classification on an `any` value @typescript-eslint/no-unsafe-member-access
  165:28 error Unsafe member access .code on an `any` value @typescript-eslint/no-unsafe-member-access
  187:32 error Unsafe member access .code on an `any` value @typescript-eslint/no-unsafe-member-access
  193:29 error Unsafe member access .fieldErrors on an `any` value @typescript-eslint/no-unsafe-member-access
  204:33 error Unsafe member access .fieldErrors on an `any` value @typescript-eslint/no-unsafe-member-access
  217:26 error Unsafe member access .id on an `any` value @typescript-eslint/no-unsafe-member-access
  217:46 error Unsafe member access .id on an `any` value @typescript-eslint/no-unsafe-member-access
  253:26 error Unsafe member access .items on an `any` value @typescript-eslint/no-unsafe-member-access
  255:7 error Unsafe call of an `any` typed value @typescript-eslint/no-unsafe-call
  255:21 error Unsafe member access .items on an `any` value @typescript-eslint/no-unsafe-member-access
  276:7 error Unsafe assignment of an `any` value @typescript-eslint/no-unsafe-assignment
  276:26 error Unsafe member access .id on an `any` value @typescript-eslint/no-unsafe-member-access
  288:67 error Unsafe member access .code on an `any` value @typescript-eslint/no-unsafe-member-access
  292:69 error Unsafe member access .code on an `any` value @typescript-eslint/no-unsafe-member-access
  312:28 error Unsafe member access .code on an `any` value @typescript-eslint/no-unsafe-member-access
  332:62 error Unsafe member access .id on an `any` value @typescript-eslint/no-unsafe-member-access
  337:28 error Unsafe member access .code on an `any` value @typescript-eslint/no-unsafe-member-access
  359:34 error Unsafe member access .duration on an `any` value @typescript-eslint/no-unsafe-member-access
  360:27 error Unsafe member access .status on an `any` value @typescript-eslint/no-unsafe-member-access
  361:27 error Unsafe member access .rcaState on an `any` value @typescript-eslint/no-unsafe-member-access
  364:53 error Unsafe member access .id on an `any` value @typescript-eslint/no-unsafe-member-access
  390:28 error Unsafe member access .code on an `any` value @typescript-eslint/no-unsafe-member-access
test/integration/event-revisions.int-spec.ts
  92:26 error Unsafe member access .id on an `any` value @typescript-eslint/no-unsafe-member-access
  121:9 error Unsafe assignment of an `any` value @typescript-eslint/no-unsafe-assignment
  132:25 error Unsafe member access .sourceFacts on an `any` value @typescript-eslint/no-unsafe-member-access
  135:25 error Unsafe member access .overriddenFields on an `any` value @typescript-eslint/no-unsafe-member-access
  144:25 error Unsafe member access .states on an `any` value @typescript-eslint/no-unsafe-member-access
  179:9 error Unsafe assignment of an `any` value @typescript-eslint/no-unsafe-assignment
  181:25 error Unsafe member access .rowVersion on an `any` value @typescript-eslint/no-unsafe-member-access
  181:65 error Unsafe member access .rowVersion on an `any` value @typescript-eslint/no-unsafe-member-access
  187:9 error Unsafe assignment of an `any` value @typescript-eslint/no-unsafe-assignment
  206:13 error Unsafe assignment of an `any` value @typescript-eslint/no-unsafe-assignment
  210:18 error Unsafe member access .duplicate_deliveries on an `any` value @typescript-eslint/no-unsafe-member-access
  211:35 error Unsafe member access .rowVersion on an `any` value @typescript-eslint/no-unsafe-member-access
  211:64 error Unsafe member access .rowVersion on an `any` value @typescript-eslint/no-unsafe-member-access
  236:26 error Unsafe member access .description on an `any` value @typescript-eslint/no-unsafe-member-access
  252:25 error Unsafe member access .description on an `any` value @typescript-eslint/no-unsafe-member-access
  253:25 error Unsafe member access .sourceFacts on an `any` value @typescript-eslint/no-unsafe-member-access
  254:25 error Unsafe member access .overriddenFields on an `any` value @typescript-eslint/no-unsafe-member-access
  263:75 error Unsafe member access .code on an `any` value @typescript-eslint/no-unsafe-member-access
  278:25 error Unsafe member access .description on an `any` value @typescript-eslint/no-unsafe-member-access
  279:25 error Unsafe member access .overriddenFields on an `any` value @typescript-eslint/no-unsafe-member-access
  293:67 error Unsafe member access .code on an `any` value @typescript-eslint/no-unsafe-member-access
  312:32 error Unsafe member access .quantity on an `any` value @typescript-eslint/no-unsafe-member-access
  313:32 error Unsafe member access .sourceFacts on an `any` value @typescript-eslint/no-unsafe-member-access
  314:25 error Unsafe member access .overriddenFields on an `any` value @typescript-eslint/no-unsafe-member-access
  372:33 error Unsafe member access .states on an `any` value @typescript-eslint/no-unsafe-member-access
  387:26 error Unsafe member access .id on an `any` value @typescript-eslint/no-unsafe-member-access
  388:26 error Unsafe member access .id on an `any` value @typescript-eslint/no-unsafe-member-access
  392:23 error Unsafe member access .code on an `any` value @typescript-eslint/no-unsafe-member-access
  393:45 error Unsafe member access .id on an `any` value @typescript-eslint/no-unsafe-member-access
test/integration/pi-signal-updates.int-spec.ts
  56:9 error Unsafe assignment of an `any` value @typescript-eslint/no-unsafe-assignment
test/integration/plans-legacy.int-spec.ts
  203:7 error Unsafe assignment of an `any` value @typescript-eslint/no-unsafe-assignment
test/integration/plans-migration.int-spec.ts
  91:11 error Unsafe assignment of an `any` value @typescript-eslint/no-unsafe-assignment
test/integration/reconciliation-draft-lines.int-spec.ts
  344:11 error Unsafe assignment of an `any` value @typescript-eslint/no-unsafe-assignment
  348:15 error Unsafe call of an `any` typed value @typescript-eslint/no-unsafe-call
test/integration/tenancy.int-spec.ts
  131:27 error Unsafe member access .code on an `any` value @typescript-eslint/no-unsafe-member-access
  131:51 error Unsafe member access .code on an `any` value @typescript-eslint/no-unsafe-member-access
  132:27 error Unsafe member access .message on an `any` value @typescript-eslint/no-unsafe-member-access
  132:54 error Unsafe member access .message on an `any` value @typescript-eslint/no-unsafe-member-access
  141:28 error Unsafe member access .items on an `any` value @typescript-eslint/no-unsafe-member-access
  158:28 error Unsafe member access .code on an `any` value @typescript-eslint/no-unsafe-member-access
  189:28 error Unsafe member access .scope on an `any` value @typescript-eslint/no-unsafe-member-access
  190:28 error Unsafe member access .items on an `any` value @typescript-eslint/no-unsafe-member-access
  245:9 error Unsafe call of an `any` typed value @typescript-eslint/no-unsafe-call
  245:23 error Unsafe member access .items on an `any` value @typescript-eslint/no-unsafe-member-access
  282:26 error Unsafe member access .rowVersion on an `any` value @typescript-eslint/no-unsafe-member-access
  297:28 error Unsafe member access .code on an `any` value @typescript-eslint/no-unsafe-member-access
  317:28 error Unsafe member access .code on an `any` value @typescript-eslint/no-unsafe-member-access
  324:21 error Unsafe member access .value on an `any` value @typescript-eslint/no-unsafe-member-access
  325:21 error Unsafe member access .execution on an `any` value @typescript-eslint/no-unsafe-member-access
  325:48 error Unsafe member access .execution on an `any` value @typescript-eslint/no-unsafe-member-access
  364:28 error Unsafe member access .code on an `any` value @typescript-eslint/no-unsafe-member-access
  384:70 error Unsafe member access .code on an `any` value @typescript-eslint/no-unsafe-member-access
  388:66 error Unsafe member access .code on an `any` value @typescript-eslint/no-unsafe-member-access
  390:65 error Unsafe member access .code on an `any` value @typescript-eslint/no-unsafe-member-access
  434:23 error Unsafe member access .code on an `any` value @typescript-eslint/no-unsafe-member-access
test/organization.e2e-spec.ts
  28:11 error Unsafe assignment of an `any` value @typescript-eslint/no-unsafe-assignment
  28:34 error Unsafe member access .id on an `any` value @typescript-eslint/no-unsafe-member-access
test/organizations.e2e-spec.ts
  32:27 error Unsafe member access .name on an `any` value @typescript-eslint/no-unsafe-member-access
  33:11 error Unsafe assignment of an `any` value @typescript-eslint/no-unsafe-assignment
  33:35 error Unsafe member access .id on an `any` value @typescript-eslint/no-unsafe-member-access
  56:27 error Unsafe member access .length on an `any` value @typescript-eslint/no-unsafe-member-access
  68:27 error Unsafe member access .id on an `any` value @typescript-eslint/no-unsafe-member-access
  91:27 error Unsafe member access .description on an `any` value @typescript-eslint/no-unsafe-member-access
test/production.e2e-spec.ts
  8:7 error 'productId' is assigned a value but never used @typescript-eslint/no-unused-vars
  9:7 error 'planId' is assigned a value but never used @typescript-eslint/no-unused-vars
  36:11 error Unsafe assignment of an `any` value @typescript-eslint/no-unsafe-assignment
  36:32 error Unsafe member access .id on an `any` value @typescript-eslint/no-unsafe-member-access
  56:11 error Unsafe assignment of an `any` value @typescript-eslint/no-unsafe-assignment
  56:29 error Unsafe member access .id on an `any` value @typescript-eslint/no-unsafe-member-access
test/run-all-tests.ts
  9:13 error 'fs' is defined but never used @typescript-eslint/no-unused-vars
  29:3 error Async method 'runAllTests' has no 'await' expression @typescript-eslint/require-await
  52:57 error Unsafe member access .message on an `any` value @typescript-eslint/no-unsafe-member-access
  63:14 error 'error' is defined but never used @typescript-eslint/no-unused-vars
test/test-helpers.ts
  35:11 error 'registerResponse' is assigned a value but never used @typescript-eslint/no-unused-vars
  54:5 error Unsafe assignment of an `any` value @typescript-eslint/no-unsafe-assignment
  54:41 error Unsafe member access .access_token on an `any` value @typescript-eslint/no-unsafe-member-access
  130:3 error Static async method 'cleanupTestData' has no 'await' expression @typescript-eslint/require-await
  130:32 error 'app' is defined but never used @typescript-eslint/no-unused-vars
  130:55 error 'token' is defined but never used @typescript-eslint/no-unused-vars
```

</details>

## Integration green start (P0.4 addendum)

- **Date:** 2026-11-29. **Commit:** `bbc565d4` (same code as `c562158b`; only `docs/` and `plans/DECISIONS.md` changed in between).
- **Database:** the throwaway `proact-test-postgres` (127.0.0.1:5434, database `proact_test`), started with `npm run testdb:up`. `proact-postgres` was not touched.
- **Command per chunk** (from `server/pro-act-backend`): `npm run test:int -- <files>`. Each file recreates the schema and runs all 155 migrations; on this machine (CPU 63–81 % busy with other agents) that took about 2.7 min per file.
- **Coverage: partial.** 39 of 229 integration files ran: the six feature chunks of the plan (`calendar*`, `month-close*`, `pla-reports*`, `exports*`, `work-*`, `*-migration*`), then the existing files that the P0 + P1 plan names. The other 190 files were **not run**: at this speed they need about 9 hours (the full suite about 10). Task 1.9 (and any task before it that needs them) runs the missing files first and adds them here.

| # | Files (`test/integration/`) | Result | Suites | Tests | Time |
|---|---|---|---|---|---|
| 01 | calendar* (calendar-migration, calendar-schedule, calendars-api) | pass | 3 (0 failed) | 23 (0 failed) | 753s |
| 02 | month-close* (month-close-declared, month-close) | pass | 2 (0 failed) | 19 (0 failed) | 426s |
| 03 | pla-reports-large-scope pla-reports | **fail** | 2 (1 failed) | 16 (1 failed) | 408s |
| 04 | exports-migration exports-scope exports | pass | 3 (0 failed) | 18 (0 failed) | 544s |
| 05 | work-item-resolution work-item-role-lost work-order-operations work-reminder-notifications | pass | 4 (0 failed) | 22 (0 failed) | 458s |
| 06 | accounting-migration kpi-migration periods-migration plans-migration profiles-migration reconciliation-migration valuation-migration | pass | 7 (0 failed) | 19 (0 failed) | 1562s |
| 07 | hierarchy-edit-v2 sites-v2 migrations downtime-calendar-basis | pass | 4 (0 failed) | 19 (0 failed) | 510s |
| 08 | bad-actor-report admin-config-v2 write-access-coverage v1-admin-access | **fail** | 4 (1 failed) | 24 (1 failed) | 429s |
| 09 | tenancy realtime-scope legacy-realtime-scope rca-case-export | pass | 4 (0 failed) | 33 (0 failed) | 381s |
| 10 | plans-generation mqtt-adapter intake-jobs intake-core | **fail** | 4 (1 failed) | 43 (2 failed) | 369s |
| 11 | domain-events declared-accounting | pass | 2 (0 failed) | 13 (0 failed) | 522s |
| | **total** | | 39 (3 failed) | 249 (4 failed) | 106 min |

`calendar-migration` and `exports-migration` also match `*-migration*`; they ran once, in chunks 01 and 04.

### Already failing: integration

| File | Test | First error line |
|---|---|---|
| `pla-reports-large-scope.int-spec.ts` | PLA analytics over more than 1,500 periods (no period cap) › reconciliation status: 200 with workflow, age and overdue counts of all 1,600 periods | expect(received).toBe(expected) // Object.is equality — Expected: 1600; Received: 0 |
| `write-access-coverage.int-spec.ts` | write access coverage for read-only callers (plan 3.11) › marks only the reviewed routes @ReadOnlyAllowed() | expect(received).toEqual(expected) // deep equality — +   "ReportExportsV2Controller.create", |
| `mqtt-adapter.int-spec.ts` | MQTT adapter API (plan 1.8 step 1) › POST /connections/{id}/test against the Compose broker › connects with MQTT protocol version 5 using a throwaway client id | expect(received).toBe(expected) // Object.is equality — Expected: true; Received: false |
| `mqtt-adapter.int-spec.ts` | MQTT adapter API (plan 1.8 step 1) › POST /connections/{id}/test against the Compose broker › connects with MQTT protocol version 4 using a throwaway client id | expect(received).toBe(expected) // Object.is equality — Expected: true; Received: false |

Notes on these four:

- The two `mqtt-adapter` tests connect to the Compose `mqtt` broker at `mqtt://localhost:1884` (`MQTT_TEST_URL` overrides it). No broker listened there during the run, so they fail on this machine for an environment reason; with the broker up they may pass.
- `write-access-coverage`: `ReportExportsV2Controller.create` carries `@ReadOnlyAllowed()` but is not in the reviewed list `READ_ONLY_ALLOWED_ROUTES`.
- `pla-reports-large-scope`: the reconciliation status returned 0 periods where the test seeds 1,600; not investigated.

<details>
<summary>The 190 integration files not run yet</summary>

```text
accounting-plan-split
accounting-runs
accounting-scope
activity-summary
actuals-role-scope
actuals-running-split
admin-tasks-audit-v2
admin-users-cross-plant
admin-users-v2
analog-state-engine
api-contract
app-settings-scope
approval-changes
approval-decided-changes
approval-decided-read
approval-decided-states
approval-inbox
approval-inbox-titles
approval-role-scope
approval-rule-decisions
approved-ledger
audit-logs-scope
auth-tokens
baseline-recalc
bridge-limits
capacity-gap-report
change-proposal-manual
code-libraries
connections-feed
core-tenant-uuid
data-retention
day-certification
declarative-rules
declared-reconciliation
demo-oee-policy
downtime-drill
downtime-unknown-time
equipment-readiness
event-backfill
event-bulk-code
event-close
event-interval
event-list-duration
event-open-filter
event-operations
event-origin
event-retract
event-revisions
event-revisions-recoding
event-selection
event-span-index
external-report-source-figures
failure-and-loss-libraries
failure-detail
failure-dictionary
feature-flags
grade-transitions
historian-readers
intake-api
intake-pi-pipeline
intake-replay
integration-console
keyset-page
kpi-reports-scope
kpi-results
loss-accounting-policy
loss-accounting-policy-settings
loss-accounting-policy-switch
loss-attribution-reads
loss-statement
m1-vertical-slice
maintenance-overrun
master-data-v2
measurement-uncertainty
micro-stop-policy
money-redaction
mqtt-adapter-auth
mqtt-feeds
mqtt-persist-before-ack-spike
mqtt-state-signal
mqtt-subscriber-burst
mqtt-subscriber-e2e
mqtt-subscriber-lifecycle
mqtt-subscriber-recovery
mqtt-subscriber-redelivery
ops-report-exports
ops-reports
outbox-retention
period-plan-link
period-settle-recompute
periods-actuals
periods-adjustment-guard
periods-adjustments
periods-scope
pi-certified-connection
pi-certified-deletes
pi-certified-frames
pi-certified-paging
pi-real-shape
pi-signal-updates
pi-signals
plan-dashboard-reads
plans-api
plans-legacy
plans-legacy-validation
plans-review
plans-scope
plans-ui-reads
plant-flow
plant-month-key
policy-commissioning-backdate
possible-duplicate-stops
possible-repeat-stops
production-events
production-events-export
production-loss-event
profiles-api
profiles-scope
quality-close-role-scope
quality-dispositions
query-budget
rate-imports
rca-action-owners
rca-action-tasks
rca-baseline-correction
rca-cases
rca-causes
rca-closure-inbox
rca-closure-independence
rca-d17-cost-trigger
rca-d17-triggers
rca-history
rca-investigation-depth
rca-knowledge
rca-knowledge-sharing
rca-policies
rca-portfolio
rca-recurrence-watch
rca-settings-codes
rca-standby-exposure
rca-state-exposure
rca-triggers
rca-workspace
reconciliation-approval
reconciliation-claims
reconciliation-draft-lines
reconciliation-exceptions
reconciliation-late-corrections
reconciliation-scope
reconciliation-sla
reconciliation-sla-notifications
reliability-recalc
request-overhead-budget
restatement-posting-independence
restatement-source-status
reversal-lines
rls-policy-form
role-delegations
route-guard-coverage
security-limits
signals-crosswalk
sla-reminders
source-authority-maker-checker
source-event-rules
source-mapping
source-quantity-unit
source-status-retire
standby-equipment
stop-coding-gate
stop-events
super-admin-approval
tasks-tenant-binding
tenant-display-settings
tenant-rls
transition-allowance-policy
transition-standard-context
typed-attribute-mapping
uncertainty-role-scope
unit-impact-rules
unit-state
unit-streams
units-api
valuation
valuation-backdate
valuation-economic
valuation-provisional-fx
valuation-rates
valuation-valued-zero
weighted-reasons
write-access
```

</details>

## 0.5a intentional changes

Task 0.5a (one validated configuration module, `server/pro-act-backend/src/config`) changes two behaviours on purpose. Neither is a regression against the green start.

- PORT defaults to 4004 (was `|| 3000`; intentional, CLAUDE.md).
- Production `.env` needs a ≥ 32-character `JWT_SECRET`; start-up refuses a missing, `changeme` or shorter secret.

## 0.5b intentional changes

Task 0.5b moves every operational `process.env` / `envInt` read and the listed constants of the backend into `src/config` (`appConfig()`). Only the allowlist in `src/config/legacy-env-readers.ts` (`NOTIFY_*`, `CONCURRENT_PRODUCTS` → P6.6; `PI_*` → P8.1) and the applied migrations still read the environment. Behaviour that changes on purpose (none is a regression against the green start):

- An invalid value (`0`, a negative number, junk, `DB_SSL=TRUE`) refuses start with exit 78; `envInt` and the other readers used to fall back to the default silently.
- Retention is on by default: audit tables 30 days, raw observations 30 days (decision 27), signal samples 90 days (F2). Before, unset meant keep forever (outside Docker). `deploy/.env.example` sets `RAW_RETENTION_DAYS=30` and `SAMPLE_RETENTION_DAYS=90` (DECISIONS: the 2026-10-26 "stay unset in production" line is superseded).
- MQTT event times older than `MQTT_MAX_PAST_DAYS` (400 days, was 7) are stale (decision 27, contract §4.6).
- The downstream recalculation of a stop follows `FLOW_MAX_DEPTH` (8) levels, the same limit as the engine; the SQL used 32.
- `PROCESS_ROLE` and `NODE_ENV` are read case-insensitively (`NODE_ENV=Production` is now production).
- `.env` is loaded before any module is imported, so import-time reads (MQTT host `@Interval`s, rate limit, JWT module) see `.env` values.
- Stored connector credentials (`enc:v1:`) are keyed by `CREDENTIAL_ENCRYPTION_KEY`, else `JWT_SECRET` as configured; the last-resort key string used when neither was set is gone (with no `JWT_SECRET` at all the key now derives from the development fallback `changeme`).

The dev Docker stack runs `NODE_ENV=production`; after the next image rebuild it exits 78 unless `.env` has a `JWT_SECRET` of ≥ 32 characters. Before changing it, set `CREDENTIAL_ENCRYPTION_KEY` to the old `JWT_SECRET` value, because stored connector credentials (`enc:v1:`) are keyed by `CREDENTIAL_ENCRYPTION_KEY`, else `JWT_SECRET` (credential-encryption.service.ts:45 after 0.5b; lines 36-39 before).

**`docker-compose.yml` `x-backend-env`** (rendered with `docker compose config` and placeholder secrets, before and after; backend and worker alike): docker network values render exactly as before (`DB_HOST=postgres`, `DB_PORT=5432`, `DB_NAME=proact`, `DB_USERNAME=postgres`, `MQTT_URL=mqtt://mqtt:1883`, `KAFKA_BROKERS=kafka:29092`, `EXPORT_STORAGE_DIR=/app/storage/exports`, `TRUST_PROXY=loopback, uniquelocal`, `NODE_ENV=production`, the `:?` guards). `RAW_RETENTION_DAYS` 365 → empty (= 30, decision 27). Six keys whose compose default equalled the application default now pass through empty, same effective value (`AUDIT_REQUEST_LOG_RETENTION_DAYS` 30, `AUDIT_TRAIL_RETENTION_DAYS` 30, `SAMPLE_RETENTION_DAYS` 90, `RETENTION_BATCH` 1000, `EXPORT_TTL_HOURS` 168, `AUTH_ALLOW_PUBLIC_REGISTRATION` false). 63 keys are newly listed as `${KEY:-}`. Every schema key is now listed except `APP_VERSION` and `GIT_COMMIT` (baked into the image by its build arguments; an empty compose value would blank them). Loading both renders through `loadAppConfig` gives one difference per service: `RAW_RETENTION_DAYS` 365 → 30.

## 0.3b as-is baseline

Task 0.3b ran `server/pro-act-backend/scripts/foundation/BASELINE_RUNBOOK.md` on 2026-11-29 (owner go-ahead for the database copy given the same day).

- **Dump:** `D:/HMI_Project_Usama/backups/proact-2026-11-29-baseline.dump`, 27,174,802 bytes (25.9 MiB), taken read-only from `proact` on proact-postgres at 19:41:39 UTC (PostgreSQL 15.18, 1915 TOC entries). Restored three times into `proact_baseline` on proact-test-postgres, each with no errors (241 MB): 0.3b's two runs, plus a third that followed the updated runbook. Every later phase restores from this same file.
- **Code:** built and exported at `91b9aea3`. The boot applied **0 migrations**: the dump already holds all 155 of this commit's migrations.
- **Recalculation** (`POST /v2/production-periods/recalculate`, window `2026-10-31T20:30:00Z` → `2026-11-14T20:30:00Z`): 14 jobs queued, one for each Extruder1 day (Extruder1 is the only unit with periods in the window). All 14 completed. Every job reused its actuals run. On the calculation side, by revision lifecycle:
  - **6 approved days (1–6 Nov)** are `revision_locked`. Their approved figures stay. A changed input hash opens or refreshes the change proposal; an unchanged hash does nothing (`workflow-revision-hooks.ts:40-52`, `proposal-writer.ts:271-273`). Today 1, 2, 4 and 6 Nov have an open proposal; 3 and 5 Nov have none.
  - **3 in-review days (7–9 Nov)** are also `revision_locked` (lifecycle ≠ draft, `accounting-run.service.ts:121-131`). A changed hash only marks the revision stale, and all three are already stale in the dump. These days get no new run and no proposal, so they never show an engine change, bumped or not.
  - **5 draft days (10–14 Nov)** are `validated`: new calculation runs. The dump's stored runs (15 Nov) have a different input hash on the same engine version, `2.9.0+kpi.2.7.11+val.2.8.1`, so every restore recomputes these days.

  The queue was empty after 11.5 s on run 1 and 15 s on run 2. A third run, made by following the updated runbook verbatim (commit `59fe4705`), gave the same outcome and `0 differences`.
- **Export:** `server/pro-act-backend/test/baseline/hdpe-2026-11-asis.json`, **5302 figures**, 151 requests. What the figures cover:
  - **Period-based figures are Extruder1 only.** Every report reads the periods' stored runs: the loss statement by revision, and downtime, OEE, loss tree and trend through the shown revision's run (`SHOWN`, `src/v2/reports/report-sql.ts:21-40`). POLY1, DRY1 and BAG1 have no periods, so these reports are empty for them: totals `"0"`, loss-tree `periods` 0, data-quality notes `["no_data"]`.
  - **The other three units' only content is `downtime-day/<unit>/calendarBasis/*`.** It holds the plant days on the 06:00 boundaries, which is useful for P1 day-cut changes. It also holds calendar-time downtime KPIs read live from `production_events` (`src/v2/reports/calendar-basis-sql.ts`): downtime total and unplanned, stop count, calendar availability, and MTBF, which is unavailable because there are no failures.
  - **OEE values are null** for every unit, day and week, Extruder1 included (`no_data` / `actuals_missing`). The baseline therefore cannot catch an OEE calculation regression in Phases 1–3. It checks only the OEE keys (Saturday weeks) and the row and missing counts.
  - EXT-Line2 is not exported; it has no events and no periods in the window.
- **Determinism:** stopped the server, dropped and restored `proact_baseline` from the same dump, started the server the same way, recalculated and exported again. `compare-baseline.ts` printed **`0 differences`**.
- **Time facts:** `docs/foundation/time-facts-2026-11-29.txt`, run at 19:55:07 UTC. `time-facts.sql` ran unchanged with `psql -v ON_ERROR_STOP=1`. Results: plant `Asia/Tehran`, gregorian calendar, week starting Saturday. `loss_accounting` v3: day grain, `dayStart` 00:00. Plant calendar v1 is 3 × 8 h from 06:00. Extruder1 v2 is one `Day` shift starting at 00:00. T06 = 0, A04 (exclusions without seconds) = 0, T13 (time-zone mismatches) = 0.
- **Start line**, which is now the runbook's own start line (commit `59fe4705`). How it differs from the plan's Step 8:
  - Ran the built `node <abs>/server/pro-act-backend/dist/src/main.js` from an **empty working directory**, so no `.env` was found. It did not use `npm run start` from the backend folder.
  - Set the runbook's values plus `DB_USER=postgres`, `NODE_ENV=development`, a throwaway `JWT_SECRET` of 64 hex characters (generated in the shell and never stored), `WORKER_PORT=4015`, and `EXPORT_STORAGE_DIR` as an absolute scratch path.
  - Left `METRICS_PORT` unset (metrics off). Nothing else in the schema connects outward; broker and PI intake are switched off in the copy by the runbook's `UPDATE`.
  - Unset legacy keys such as `CONCURRENT_PRODUCTS` and `NOTIFY_*` took their defaults.
  - Skipped `npm run testdb:up`, because the running proact-test-postgres is shared with other lanes.

## 1.1 Node and the Postgres pool pinned to UTC

Task 1.1 (2026-11-30, on top of `46f30c98`). Every API, worker, CLI and Jest process now runs in UTC, and every pooled Postgres connection sets `TimeZone=UTC` itself.

- **Process:** `pinProcessTimeZone()` (`src/config/process-time-zone.ts`) sets `process.env.TZ = 'UTC'` and checks `Intl`; if the zone does not take, it throws an `AppConfigError` for `TZ` (exit 78). It runs first in `loadConfigOrExit()` (shared by `main.ts` and `worker.ts`, before `.env` is read) and when `src/database/data-source.ts` is imported (TypeORM CLI, scripts). The Docker runtime stage and `x-backend-env` also set `TZ=UTC`.
- **Pool:** `sessionPoolOptions()` (was `schemaPoolOptions`) always sends `-c TimeZone=UTC`, plus `-c search_path=<DB_SCHEMA>` when set. Both `extra` sites (`dataSourceOptionsFrom`, `runtimeDataSourceOptions`) use it.
- **Postgres servers:** `docker-compose.yml` (`TZ`/`PGTZ` and `-c timezone=UTC`) and `docker-compose.testdb.yml` (`-c timezone=UTC`) are edited, but **no container was recreated**. proact-postgres needs the owner's go-ahead and the devdb override; the controller recreates proact-test-postgres at a quiet point. The pool option does not depend on either: the integration test checks `source = 'client'`.
- **Jest:** the first line of `jest.config.js` is `process.env.TZ = process.env.TEST_TZ || 'UTC';`. A plain `TZ=` is overwritten; `TEST_TZ` picks another zone.

| # | Command (from `server/pro-act-backend`) | Result | Counts |
|---|---|---|---|
| 1.1-a | `npx jest src/domain --selectProjects unit` | pass | 93 suites, 1345 tests (green start: 1344; one test was added since) |
| 1.1-b | `npx cross-env TEST_TZ=Asia/Tehran npx jest src/domain --selectProjects unit` | pass | 93 suites, 1345 tests, the same as 1.1-a |
| 1.1-c | `npx cross-env TEST_DB_HOST=127.0.0.1 TEST_DB_PORT=5434 TEST_DB_USERNAME=postgres TEST_DB_PASSWORD=postgres TEST_DB_NAME=proact_test npx jest test/integration/db-session-timezone.int-spec.ts --selectProjects integration --runInBand` | pass | 1 suite, 1 test (`setting UTC, source client`) |
| 1.1-d | `npx jest src/config --selectProjects unit` and `npx jest src/database --selectProjects unit` | pass | 5 suites, 31 tests; 4 suites, 22 tests |
| 1.1-e | `npx tsc --noEmit -p tsconfig.json` | pass | 0 errors |
| 1.1-f | `npx eslint` on the 8 touched `.ts` files | pass | 0 problems before (the 5 that existed) and after |

**`TEST_TZ` really reaches Jest.** With `TEST_TZ=Asia/Tehran`, a suite that imports `src/database/data-source.ts` stops at the import-time pin. `pinProcessTimeZone()` cannot change the zone of a Jest sandbox, because each test file gets its own copy of `process.env`, so it refuses. Today two unit suites do this: `src/database/connection-env.spec.ts` and `src/database/run-migrations-on-boot.spec.ts` (`--findRelatedTests` lists no others). They pass under the default UTC run. A full unit run under `TEST_TZ` other than UTC fails these two at load time by design; it does not mean the code depends on the zone. `src/domain` does not import the data source, so 1.1-b is a real check of its own.

**Before the phase-exit compare:** the 0.3b baseline export ran the built server with Node in the host zone (`Asia/Dubai`, UTC+4, no `TZ` set). From 1.1 on, the server runs in UTC. A difference at the P1 exit compare that comes from Node's local zone is caused by this change, not by a calculation change. The task changes no calculation code, so no engine version is bumped.

## 1.2 Instants need seconds and an offset; dates are real dates

Task 1.2 (2026-11-30, on top of `56a2f2ee`; fix round 1 below). **Contract change.** Covered: every instant field of a request DTO (v1 and v2, body, query and path) takes only RFC 3339 with seconds and `Z` or `±HH:MM` (`@IsInstant()`, domain `isInstant` in `src/domain/time/instant.ts`), and every date-only DTO field takes only a real `YYYY-MM-DD` date (`@IsOperationalDate()`). Anything else is refused naming the field: v1 400, v2 422 `VALIDATION_FAILED`, constraint `isInstant` / `isOperationalDate`. Fix round 1 adds the v1 asset dates, the v1 audit-log window (now a query DTO) and the rate-import rows (JSON and CSV, checked by `isInstant` in `rate-import-rows.ts`, per-row 422). `src/v2/dto-instants.spec.ts` enforces it: no `@IsISO8601`, `@IsDateString`, `Matches(INSTANT)` or `@Type(() => Date)` under `src/`, no validated DTO property declared as `Date`, and `format: 'date-time'` / `'date'` on exactly the `IsInstant` / `IsOperationalDate` fields. Not covered by this rule: the MQTT feed (its own contract, `intake/adapters/mqtt/time-rules.ts`), and generating shifts for a stored calendar version (A04: `calendar-definition.ts` still allows seconds-less exclusions there; new writes are refused).

- **Migrated:** 73 `@IsISO8601` (30 files), 34 `Matches(INSTANT)` (15 files), 16 `@IsDateString` (6 files), the `LOCAL_DATE` copies (14 fields) and two more inline date regexes (`production-days-v2.controller.ts` ×3, `restatement-v2.controller.ts` `postingDate`): 122 instant and 19 date fields. Only `ChangeRecordDto.changeDate` of the former instant validators is a date. The classification table is in the commit body.
- **Calendar (A04):** `assertNewCalendarRules` (`src/domain/calendar/calendar-write-rules.ts`) refuses seconds-less exclusion instants (422 `INVALID_EXCLUSION`) on create, update and publish (`assertValid`). Generating shifts for stored versions is unchanged. The 0.3b time facts found 0 such exclusions (A04 = 0).
- **Newly refused** (accepted before by `IsISO8601` or `Matches(INSTANT)`): date-only `2026-11-03` on an instant field, seconds-less `…T06:00Z` / `…T06:00+03:30`, offset-less `…T06:00:00`, `+0330`, impossible dates. External v1 callers (the PI bridge) must send offsets.
- **OpenAPI:** `format: 'date-time'` / `format: 'date'` on the migrated fields (+331 / −2 lines in `openapi/v2.json`, annotations only); `schema.d.ts` comments only.
- **Frontend:** the standby-log / CMMS paste import check (`isZonedInstant`) requires seconds like the server. Every other builder already sends `toISOString()`.

| # | Command (from `server/pro-act-backend` unless noted) | Result | Counts |
|---|---|---|---|
| 1.2-a | `npx jest <path> --selectProjects unit` in 9 chunks covering every unit folder (`src/v2` in 3 chunks, then `src/production-event src/production-plan src/rca/ src/task src/domain/calendar src/domain/time src/calendar`, `src/audit-log src/common src/plans src/product src/tenant`, `src/domain`, `src/intake src/integration src/periods src/rca-case`, `scripts` + the other 23 folders) | pass | one spec corrected to the new contract (`production-event-list-query.dto.spec.ts` sent `to: '2026-10-02'`); no other change |
| 1.2-b | `npx jest --selectProjects fixtures` | pass | 35 suites, 475 tests |
| 1.2-c | `npm run openapi:v2:update`, then `npx jest src/v2/openapi-v2.spec.ts` | pass | +331 / −2 lines in `openapi/v2.json` |
| 1.2-d | integration, 7 chunks of 3–4 files on `proact_test` (127.0.0.1:5434), 24 files: calendars-api, calendar-schedule, profiles-api, event-operations, standby-equipment, failure-dictionary, code-libraries, admin-tasks-audit-v2, event-revisions, connections-feed, production-events, event-interval, rca-workspace, role-delegations, measurement-uncertainty, work-order-operations, loss-statement, ops-reports, reconciliation-exceptions, declarative-rules, pi-signals, exports, restatement-source-status, day-certification | pass | 24 suites; calendars-api (beforeAll 300 s timeout) and event-revisions (`out of shared memory` in `resetSchema`) failed once while other lanes migrated on the same container, and passed on the re-run |
| 1.2-e | `npx tsc --noEmit -p tsconfig.json`; root `npm run typecheck` | pass | 0 errors |
| 1.2-f | Vitest (root, `D:\`): `row-import.test.ts`, `payload-contract.test.ts`, then `src/features/master-data/reliability src/api/v2` | pass | 2 files / 34 tests; 41 files / 262 tests |
| 1.2-g | `npx eslint` on the 71 touched backend `.ts` files; frontend eslint on the 3 touched files | no new problem | backend 3 errors before and after (all in `create-production-event.dto.ts`, green start); frontend 0 |

No calculation code changed; no engine version is bumped.

**Fix round 1** (review of `6960283d`). v1 contract changes: `POST`/`PUT /api/assets` `installationDate`, `lastMaintenanceDate`, `nextMaintenanceDate` are `@IsInstant()` strings (were `@Type(() => Date)` with no check, so `2026-11-03T06:00:00` was read in the process zone); null still clears. `GET /api/audit-logs` binds `AuditLogQueryDto` (`startDate` / `endDate` `@IsInstant()`, the other seven filters declared as optional strings). v1 `CreateRcaDto` close dates lose `@Type(() => Date)`, so a valid instant passes (it never could). Rate-import rows refuse seconds-less instants (`invalid_interval`, new message). The v2 OpenAPI document does not change (v1 routes are not in it; `rate-v2.dto.ts` untouched). Frontend: links with a date-only or seconds-less `from` / `to` (Event Hub, Downtime, PLA analytics, reliability windows, historian) are read by `urlWindow` / `urlInstant` (`time-window.ts`) and sent as `toISOString()`; an offset-less time falls back to the page's default window. `floorToMinute` / `ceilToMinute` rewrite a seconds-less zoned instant. Checks: backend unit 23 suites / 741 tests on the touched folders; integration audit-logs-scope, rate-imports, profiles-scope (3 suites / 12 tests, with the working tree's uncommitted Task 1.3 migrations applied); Vitest 71 files in 3 chunks (only the green-start failures of `navigation-items`, `page-names` and `pla-analytics-model` fail); `tsc` clean for these files; ESLint 0 errors on the touched files.

## 1.3 Plant clock: domain, SQL function, `GET /v2/plant-clock`, plant weekend days

Task 1.3 (2026-11-30, on top of `d621d03e`). **Contract change: new route `GET /v2/plant-clock`** (any authenticated plant user; `PlantClockV2View`; `openapi/v2.json` and `schema.d.ts` additions only).

- **Domain** (`src/domain/time/`): `PlantClock` (production day, day window, week, month, weekend from the plant zone and the day start of the published site version in force), `resolveDayStart`, `PlantClockError`, `plant-days.ts` (the one day iteration; `calendarDays` in `domain/kpi/calendar-days.ts` is now a wrapper over it with unchanged results).
- **Server:** `loadPlantClock` / `PlantClockService` / `asPlantClockUnprocessable` in `src/calendar/plant-clock.service.ts`. A tenant without a valid IANA zone is refused at load (422 `PLANT_TIMEZONE_MISSING`); without a published calendar the production-day fields are null and a range is 422 `NO_PUBLISHED_CALENDAR`.
- **SQL:** `plant_day_start_on(tenant, date)`, `plant_operational_date(tenant, instant)` (migration `1794800100000-PlantOperationalDateFunction`), pinned equal to `PlantClock` on Tehran boundaries, a gap between versions, a date before the first version and both New York DST days.
- **Weekend days:** `tenants.weekend_days smallint[]` (migration `1794800000000-PlantWeekendDays`): latest approved tenant-wide `month_close` `weekendDays`, else Asia/Tehran or Persian → `{4,5}`, else `{6,7}`. HDPE-TRAIN gets `{4,5}` when the migration runs on the dev DB (not run in this task). Temporary `DEFAULT '{6,7}'` until 1.6.

| # | Command (from `server/pro-act-backend` unless noted) | Result | Counts |
|---|---|---|---|
| 1.3-a | `npx jest src/domain/time src/domain/kpi src/calendar --selectProjects unit` | pass | 13 suites, 706 tests |
| 1.3-b | `npx jest src/v2/dto-instants.spec.ts src/v2/openapi-v2.spec.ts src/tenant src/domain/calendar src/domain/close --selectProjects unit`; `npx jest src/v2/calendars src/v2/sites src/v2/reports --selectProjects unit` | pass | 17 suites / 118 tests; 14 suites / 52 tests |
| 1.3-c | `npx jest test/fixtures/fixtures.spec.ts --selectProjects fixtures` | pass | 1 suite, 140 tests |
| 1.3-d | integration on `proact_test`: plant-clock; plant-weekend-days-migration + migrations; calendars-api; hierarchy-edit-v2; admin-config-v2; plant-clock + route-guard-coverage + write-access-coverage + calendar-schedule | pass except the green-start failure | plant-clock 10/10; migration specs 2 suites / 9 tests; calendars-api pass; hierarchy-edit-v2 4/4 and admin-config-v2 7/7 on a re-run alone (first run: beforeAll 300 s timeout and a missing `public` schema while another lane used the same database); chunk 2: 23/24, the one failure is `write-access-coverage` `ReportExportsV2Controller.create` (integration green start) |
| 1.3-e | `npx tsc --noEmit -p tsconfig.json`; root `npm run api:types:check` | pass | 0 errors; schema up to date |
| 1.3-f | Vitest (root, `D:\`): `src/api/v2/payload-contract.test.ts`, then `src/api/v2` | pass | 1 file / 27 tests; 14 files / 93 tests |
| 1.3-g | `npx eslint` on the 25 new or touched backend `.ts` files | no new error | 0 errors before (8 modified files) and after; 1 warning in the brief's verbatim `plant-clock.spec.ts` (`toThrow(expect.objectContaining(...))`, `no-unsafe-argument`) |

No calculation code changed; no engine version is bumped.

## 1.4 The plant owns the time zone; sites and calendars follow it (T13)

Task 1.4 (2026-11-30, on top of `3f7de7a1`). **Contract change (descriptions + 422 only, no schema shape change):** `POST /v2/sites` `timezone` and `CalendarDefinitionDto.timezone` on `POST` / `PATCH /v2/calendar-versions/:id` (and an inline `POST /v2/calendars/preview` candidate) must be the plant zone, else 422 `TIMEZONE_NOT_PLANT_ZONE`. The site dialog has no zone input any more; it shows the plant zone read-only.

- **Writers:** `assertPlantZone` and `syncPlantZone` (`src/calendar/plant-zone.ts`). `withPlantDefaults(input, clock, scope)` (final signature) on create and update; a site always gets `clock.timeZone`; publishing a draft stored in another zone is refused too. A plant zone change moves every site and every **draft** calendar version (`syncPlantZone`); published versions are never touched, and the zone change stays refused by today's 409 `TIMEZONE_LOCKED` while one exists (pinned by a test, A17c).
- **Readers on the plant clock:** export labels (pinned at request time; a job pinned without a zone fails in the worker with `PLANT_TIMEZONE_MISSING`, no file), the event CSV (422 `PLANT_TIMEZONE_MISSING`), month close (`plantCloseCalendar(manager, tenantId, { from, weekendDays, clock })`), the bad-actor review window (plant day start, no SQL date arithmetic), equipment readiness, calendar in force, `CalendarMaterializerService.today(clock, now?)` (publication, hourly top-up, crew rotations) and day-grain loss accounting.
- **Test world (A17b):** the tenants of `seed-event-world`, `seed-plant` and `admin-world` run on `UTC`; `PlanWorld` sets tenant A to `Asia/Tehran` before its calendar; `CalendarWorld.setPlantZone()` for specs that write calendars in another zone.
- `plans/DECISIONS.md`: the duplicate time columns are dropped in Phase 8 (`DropDuplicateTimeColumns`), not in 1.4 (C09).

| # | Command (from `server/pro-act-backend` unless noted) | Result | Counts |
|---|---|---|---|
| 1.4-a | `npx jest src/calendar src/close src/exports src/v2/sites src/v2/calendars --selectProjects unit`; `npx jest src/v2/administration src/v2/reports src/v2/openapi-v2.spec.ts --selectProjects unit` | pass | 27 suites / 148 tests; 19 suites / 83 tests |
| 1.4-b | `npx jest src/v2 --selectProjects unit`; `npx jest src/calendar src/close src/exports src/periods src/notifications src/domain --selectProjects unit` | pass | 103 suites / 488 tests; 134 suites / 1,622 tests |
| 1.4-c | `npx jest test/fixtures/fixtures.spec.ts --selectProjects fixtures` | pass | 140 tests |
| 1.4-d | integration on the task's own database `proact_main_14_test` (127.0.0.1:5434), chunks of ≤ 3 files | pass | 27 files, 187 tests, 0 failed: calendars-api + sites-v2 + hierarchy-edit-v2 26; bad-actor-report + exports + calendar-schedule 25; calendar-migration + month-close + plant-clock 23; equipment-readiness + loss-accounting-policy-switch + downtime-calendar-basis 19; production-events-export + month-close-declared + external-report-source-figures 17; period-plan-link + change-proposal-manual + quality-close-role-scope 24; admin-config-v2 + tenant-display-settings + activity-summary 16; rca-case-export + ops-report-exports + exports-scope 26; baseline-recalc + work-item-resolution + plant-month-key 11; month-close + equipment-readiness + loss-accounting-policy-switch re-run after the last refactor 24 |
| 1.4-e | `npx tsc --noEmit -p tsconfig.json`; root `npm run typecheck`; root `npm run api:types:check` | pass | 0 errors; schema up to date |
| 1.4-f | Vitest (root, `D:\`): `src/features/admin/plants`; `src/api/v2/payload-contract.test.ts` | pass | 7 files / 46 tests; 1 file / 27 tests |
| 1.4-g | `npx eslint` on the 40 touched or new backend `.ts` files; frontend on the 7 touched files | no new error | backend 6 errors + 4 warnings before (all pre-existing, `calendars-api.int-spec.ts` and `request(app.getHttpServer())`), the same after plus that same pre-existing warning in `production-events-export.int-spec.ts`; frontend clean |

No calculation code changed; no engine version is bumped.

## 1.5 The calendar version in force owns the day start; day start on a shift start (T05, T06)

Task 1.5 (2026-11-30, on top of `fb7b953a`). **Contract change:** `POST /v2/sites` `operationalDayStart` removed (422 `VALIDATION_FAILED` on `/api/v2`); `SiteV2View.operationalDayStart: string | null` (today's day start of the plant clock) and its `timezone` from the plant clock; `LossAccountingVersionDto.dayStart` removed (422 `VALIDATION_FAILED`), the loss-accounting views carry no `dayStart`; calendar versions (create, update, publishing a draft): 422 `DAY_START_OFF_SHIFT_BOUNDARY`, `DAY_START_IN_DST_GAP`, `DAY_START_DIFFERS_FROM_SITE` (`details.siteId`), `DAY_START_DIFFERS_FROM_UNIT_OVERRIDE` (`details.unitIds`), `OPERATIONAL_DAY_START_REQUIRED`, `NO_PUBLISHED_CALENDAR` (a unit override or another site's version before the plant has a published site calendar). The downtime calendar basis is 422 for a plant without a zone or a published site calendar. Migration `1794800200000-SiteDayStartDerived` (`sites.operational_day_start` nullable, no longer written).

- **Step 6, T06 check (A04):** `docs/foundation/time-facts-2026-11-29.txt` reads **0** calendar versions whose day start is no shift start (non-draft 0, all 0) and **0** versions with a seconds-less exclusion instant (non-draft 0, all 0) for HDPE-TRAIN. The write-time rules still leave stored versions generating (pinned in `calendar-write-rules.spec.ts`; re-publishing a stored version only has to generate). HDPE-TRAIN's stored Extruder1 v2 (00:00, one 24 h "Day" shift under the 06:00 site calendar) is a legacy override the guards would refuse today; it stays as it is (Task 4.11 corrects the setup).
- **SQL zone check (ruling 2):** `plant_day_start_on` returns a day start without checking the plant zone, while `plant_operational_date` checks it. Read: no product SQL calls `plant_day_start_on` except `plant_operational_date`; the TS loader refuses a zoneless plant. Not changed here (no migration of this task replaces the functions).
- **DST (ruling 1):** the plant clock resolves an ambiguous day start to the later occurrence, as Postgres does, so SQL and TS agree in every season (pinned for America/New_York 01:30 on 2026-11-01); a day start inside a gap is refused at write time.
- **Engine versions:** none bumped. The accounting engine never read the policy's `dayStart` (its inputs carry only `lossBasis`, `targetSource`, `stopsCrossCheck`, `identityTolerance`), shift generation is unchanged, and the calendar basis is a report computed per request.

| # | Command (from `server/pro-act-backend` unless noted) | Result | Counts |
|---|---|---|---|
| 1.5-a | `npx jest src/domain src/calendar --selectProjects unit`; `npx jest src/periods src/v2/loss-accounting src/v2/sites src/v2/reports src/v2/activity-summary src/exports --selectProjects unit` | pass | 104 suites / 1,426 tests; 43 suites / 242 tests |
| 1.5-b | `npx jest src/v2 --selectProjects unit`; `npx jest src/accounting src/close src/tenant src/notifications src/common src/valuation src/plans src/production-event src/integration src/reconciliation --selectProjects unit` | pass | 104 suites / 491 tests (one spec corrected to the new rule: `plant-provisioning.spec.ts`); 55 suites / 304 tests |
| 1.5-c | `npx jest test/fixtures --selectProjects fixtures` | pass | 35 suites / 475 tests |
| 1.5-d | integration on the task's own database `proact_main_15_test` (127.0.0.1:5434), chunks of ≤ 3 files | pass | 28 files, 0 failed at the end: calendar-day-start (new) + calendars-api 24; downtime-calendar-basis + calendars-api + calendar-schedule 28; calendars-plant-zone + sites-v2 + loss-accounting-policy-switch 12; declared-accounting 7 (re-run alone after a load timeout); loss-accounting-policy + loss-accounting-policy-switch + migrations 16; plant-weekend-days-migration + declared-reconciliation + loss-statement 20; month-close-declared + period-plan-link 16 and approval-inbox-titles 3 (re-run alone after a load timeout); plant-clock + hierarchy-edit-v2 + calendar-migration 17; exports + activity-summary + equipment-readiness 24; downtime-drill + downtime-unknown-time + audit-logs-scope 15; loss-accounting-policy-settings 3 (in the chunk with loss-accounting-policy and declared-accounting) |
| 1.5-e | `npx tsc --noEmit -p tsconfig.json`; root `npm run typecheck`; `npm run openapi:v2:update`; root `npm run api:types`, `npm run api:types:check` | pass | 0 errors; `openapi/v2.json` and `schema.d.ts` regenerated (site `operationalDayStart` and loss-accounting `dayStart` removed, descriptions) |
| 1.5-f | Vitest (root, `D:\`): `src/features/admin/plants src/features/settings/loss-accounting`; `src/api/v2/payload-contract.test.ts`; the other touched tests | pass | 10 files / 68 tests; 27/27; 4 files / 31 tests |
| 1.5-g | `npx eslint` on the 54 new or touched backend `.ts` files; frontend on the 20 touched files | no new problem | backend 6 errors + 2 warnings before (44 pre-existing files at HEAD) and the same after (`calendars-api.int-spec.ts`, brief-verbatim `plant-clock.spec.ts` warning, `sites-v2.int-spec.ts`); frontend clean |

**Fix round 1** (review of `33531f8f`):

- **Daily loss-accounting calendar (until Task 4.8 retires it):** a day-grain approval adopts the marked daily calendar in force (or pending) of its scope **whatever its day start**, with that day start; a settings-only version never re-switches it. HDPE-TRAIN's Extruder1 v2 (00:00, under the 06:00 site) is adopted as before Task 1.5, so the next settings-only approval publishes no calendar and cuts no period (pinned in `loss-accounting-policy-settings.int-spec.ts`). A new version cannot name a day start at all (422 `VALIDATION_FAILED`); grain and accounting-unit changes stay 422 `GRAIN_CHANGE_UNSUPPORTED`. A first switch (no daily calendar in force) still takes the plant clock's day start.
- **T05 closed over the whole span:** a calendar version's day start is checked over `[effectiveFrom, effectiveTo)` against every published version of another scope that wins resolution there (every site's calendar, every unit override) and against the plant clock (including its borrowed day start before the first version or in a gap), whichever was written first; a bounded version is not refused by calendars that apply only after it. Calendar writes of one plant (create, update, publish) are serialised by a plant advisory lock taken before any row lock.
- **Known limitation, owner P7 Task 7.2:** while a unit calendar is open-ended, a site calendar cannot change the plant's day start from a date on which that unit calendar is in force (the two guards together refuse both orders of writing), and an open-ended unit calendar cannot be ended yet. The refusals name each unit (name and code) and day start and say what can be done today: end the site calendar version before they apply, or give the units a version at the site's day start. HDPE-TRAIN: while Extruder1 v2 (00:00) is in force, every new site calendar and every other unit calendar of the plant is refused until Task 4.11 supersedes it with a 06:00 version (allowed).
- Frontend: `ERROR_MESSAGES` maps `NO_PUBLISHED_CALENDAR` ("Publish the site calendar first"), `OPERATIONAL_DAY_START_REQUIRED` and the four `DAY_START_*` codes (titles; the server reason naming the units is the text). The setup guide says site calendar first, unit calendars after; the grain help says an existing daily calendar keeps its day start.
- Hygiene: the scan also catches `s."operational_day_start"` and `SELECT "operational_day_start" … FROM "sites"`.

## 1.7 Close, alerts, work items, SLA and look-backs use the production day (T14)

Task 1.7 (2026-12-07, on top of `39921da7`). **Behaviour change, no route, DTO or response-shape change:** month close reads (`GET /v2/month-closes/:key`, `current`, and every step) are 422 `NO_PUBLISHED_CALENDAR` for a plant without a published site calendar (the month end and `current` are production days); "My queue" (`GET /v2/reconciliation-queue`) is 422 `PLANT_TIMEZONE_MISSING` / `NO_PUBLISHED_CALENDAR` for such a plant. `openapi/v2.json` does not change.

- **Month close:** `current` is the month of `clock.operationalDateAt(now)` (03:00 before a 06:00 day start is the day before), using the clock `loadMonthContext` already loads (A25); `MonthContext.clock` added. `monthCoverage(manager, month, clock)`: `endsAt = max(last shift / period end, clock.dayWindow(last date).end)` (A24); `monthStartedAt(asOf, firstDate, clock)`. `localDateOf` deleted; `defaultSiteOf` returns only the site id, so the hygiene scan's two Task 1.7 exceptions are gone. Deadlines keep `endOfLocalDay` in the plant zone (office working days).
- **Uncoded backlog (`BACKLOG_SQL`, `UNCODED_BACKLOG`, `REFRESH_UNCODED_BACKLOG`):** the fallback day of a stop no period holds is `plant_operational_date(e.tenant_id, e.start_time)`; a stop whose day is NULL (no published calendar) is skipped by the producer and never matches a reminded day. `JOIN "tenants" t` was read only by the old fallback (`t."timezone"`) in all three statements and is dropped (B-1.7 e).
- **Look-backs:** queue, SLA due reminders and SLA escalations start at `queueWindowStart(clock, asOf)` = production day of `asOf` − 62; the escalation job's tenant prefilter is `UTC date − 63` (a superset, B-1.7 b); reversible lines start at `period.localDate − 62`.
- **Engine versions:** none bumped. No accounting, KPI, valuation or actuals calculation changed (month end instant, notifications and list windows only).
- **Step 5, EXPLAIN ANALYZE (A20): pending, deferred to the P1 phase exit (Task 1.9 Step 2)** by the owner's test policy (Docker off). To run on `proact_baseline` (proact-test-postgres, 127.0.0.1:5434) with this branch's migrations, restored per Task 0.3 Step 8, after the owner's go-ahead: `EXPLAIN (ANALYZE, BUFFERS)` of `BACKLOG_SQL` (`src/notifications/downtime-alerts.ts`) with `$1` = the HDPE-TRAIN tenant id, `$2` = `now() - interval '62 days'`, `$3` = `now() - interval '4 hours'` (the notifier's defaults), and the same for `UNCODED_BACKLOG` (`work-item-resolution-sql.ts`, `$1` tenant, `$2` now). `plant_operational_date` is a `LANGUAGE sql` function with table lookups, not inlined, and runs only for stops no period holds (`coalesce` short-circuits). If the time is over the `plans/ENGINEERING_STANDARDS.md` budget, resolve the date once per (tenant, date) with a `LATERAL` join and measure again.

| # | Command (from `server/pro-act-backend`) | Result | Counts |
|---|---|---|---|
| 1.7-a | `npx jest src/v2/close/month-close-v2.view.spec.ts src/close/month-context.spec.ts src/close/plan-coverage-sql.spec.ts src/close/period-plan-sql.spec.ts src/calendar/time-owner-hygiene.spec.ts`; `npx jest src/notifications/role-lost-resolution-sql.spec.ts` | pass | 5 suites / 38 tests; 1 suite / 4 tests |
| 1.7-b | `npx tsc --noEmit -p tsconfig.json` (includes `test/`) | pass | 0 errors |
| 1.7-c | `npx eslint` on the 23 touched or new backend `.ts` files | no new error | 0 errors; 2 pre-existing warnings (`request(app.getHttpServer())` in `work-item-resolution.int-spec.ts` and `work-reminder-notifications.int-spec.ts`) |
| 1.7-d | integration: `month-close`, `work-reminder-notifications`, `work-item-resolution`, `work-item-role-lost` (extended or given a published calendar), and the brief's Step 4 set `month-close-declared`, `reconciliation-*`, `sla-reminders`, `reversal-lines`, `period-plan-link` | **not run** (owner test policy: typecheck only; they run at the P1 phase exit, 1.9) | — |

## P1 exit (Task 1.9)

### Part A — fix wave and full checks without Docker (2026-12-07)

Task 1.9 Part A (on top of `12ee483f`): the 19 items of the P1 review fix wave, then every check that needs no test database. Commits: `5f0643bb` (backend: items 1–3, 6–8, 18), `56639d94` (frontend: items 1, 4, 5, 10–17), `d9fd5a97` (tests that P1 broke; item 19).

**Contract change (flagged):**

- `PATCH /v2/tenants/:id/display-settings` and v1 `PUT /tenants/:id/display-settings`: a `calendarSystem` change is refused **409 `MONTH_CLOSE_OPEN`** (`details.months`, oldest first) while any `month_closes` row of the plant is not `locked`. Other display settings, and a `calendarSystem` equal to the stored one, are not refused. The frontend shows "The month calendar cannot change while a month close is open" with the server reason.
- Documentation only: the report routes (KPI reports, loss value, bad actors, ops reports, PLA reports, loss statement, site loss), month close and "My queue" (`/v2/reconciliation-queue`) list 422 `PLANT_TIMEZONE_MISSING` / `NO_PUBLISHED_CALENDAR`; the `current` month close summary names the current production day. `openapi/v2.json` and `src/api/v2/schema.d.ts` regenerated.
- Migration `1794800400000-MonthCloseWeekendSnapshot`: `month_closes.weekend_days smallint[]` (nullable, backfilled from the plant's current weekend, `CHK_month_closes_weekend_days`; `down` drops the check and the column). A stored month close keeps the weekend it was first acted on under; a month without a row uses the plant setting (DECISIONS 2026-12-07 entry amended).
- **Engine versions:** none bumped. No accounting, KPI, valuation or actuals calculation changed (close deadlines, notification windows, refusals, frontend loading and error states only).

**Fix wave, items by area:**

- Backend: 1 (409 above, `src/tenant/month-close-open-guard.ts`), 2 (snapshot above), 3 (`TenantService.create` stores `weekendDays` sorted), 6 (422s in OpenAPI, `ApiPlantClockResponses()`), 7 (`work-item-resolution.int-spec.ts` codes the HDPE stop with no reason), 8 (SLA escalation prefilter `UTC date − QUEUE_WINDOW_DAYS − 2`), 18 (`month-close.int-spec.ts` 478 → 381 lines; production-day cases in `month-close-production-day.int-spec.ts`, the view type in `test/integration/support/month-close-body.ts`).
- Frontend: 4 (the plant week panel shows the error with a retry), 5 (close help: the weekend comes from Plant settings and a month keeps the weekend it was first acted on under), 10 (`usePlantTimezone` returns `source: 'loading'` while the clock loads; Event Hub, the plan context, adjustment and disposition forms, delegations, flow routes, impact rules, buffer levels and stream runs wait for the zone), 11 (date-only URL bounds on PLA analytics, Downtime analysis and Event Hub resolve through `usePlantDayRange`: `?from=2026-11-01&to=2026-11-15` → `2026-11-01T02:30Z … 2026-11-16T02:30Z` on HDPE), 12 (Historian passes its zone to `useHistorianParams`, plant midnight), 13 (`stubV2Fetch` answers the plant clock only with `{ plantClock }`), 14 (Reports, Bad actors, the downtime date range and the equipment guide show a failed clock as an error with a retry; "not configured" only for a real 422 `PLANT_TIMEZONE_MISSING` / `NO_PUBLISHED_CALENDAR`, `isPlantNotConfigured`), 15 (`usePlantDayRange` returns `error`; the pickers show a refused range in words and keep the applied window), 16 (`keepPreviousData`), 17 (`monthly-statement.tsx` drops `dayStart`), 19 (no `source: 'site' | 'tenant'` mock was left in the touched suites).

**Release note (item 9):** at rollout, open `uncoded_backlog` work items may resolve as `completed` when their stop's production day moves (the fallback day is now `plant_operational_date`, not the UTC date in the plant zone) or when the plant has no published calendar (such stops are skipped). The controller counts them read-only on HDPE-TRAIN before deploy.

**Note only (no change):** client day-name maths in ops reports (`month-to-date.ts`, `window-range.ts:25`, `use-report-own-params.ts:60`) use today's day start for every day of the window. Acceptable in P1 (one day start per plant on HDPE-TRAIN); server month bounds are a later task.

| # | Command (backend from `server/pro-act-backend`, frontend from `D:\HMI_Project_Usama\ProAct`) | Result | Counts / failures beyond the green start |
|---|---|---|---|
| 1.9-a | `npx eslint "{src,test,scripts}/**/*.ts"` | fail, already failing (B1) | 298 errors, 155 warnings (green start 298 / 156); no new error; no new warning in a touched file |
| 1.9-b | `npx tsc --noEmit -p tsconfig.json` | pass | 0 errors |
| 1.9-c | `npx jest <group> --selectProjects unit --maxWorkers=2`: `src/domain`; `src/v2`; `src/calendar src/close src/notifications src/periods`; rest of `src` part 1 and part 2 (as B7, B8); `scripts`; `src/config src/asset` (folders with specs not in the B7/B8 lists) | pass | 98 / 1,409; 106 / 499; 29 / 176; 102 / 827; 56 / 371; 7 / 39; 6 / 33 = **404 suites, 3,354 tests**, none failed |
| 1.9-d | `npx jest --selectProjects fixtures --maxWorkers=2` | pass | 35 suites, 475 tests |
| 1.9-e | `npm run openapi:v2:update`; root `npm run api:types` | done | `openapi/v2.json` and `src/api/v2/schema.d.ts` regenerated, committed in `5f0643bb` |
| 1.9-f | root `npm run lint` | pass | 0 errors, 222 warnings (green start 222) |
| 1.9-g | root `npm run typecheck` | pass | 0 errors |
| 1.9-h | Vitest, one feature folder per run, `--maxWorkers=2` (35 folders) | no failure beyond the green start | see the folder table; the only failures left are green-start F4 tests: `auth` 10 (navigation-items 9, page-names 1), `delegations` 2 (page61, the `IN_FORCE` fixture date), `pla-analytics` 3 (`pla-analytics-model.test.ts`) |
| 1.9-i | Vitest `src/api`, `src/lib`, `src/test` | pass | 15 / 99; 7 / 31; 1 / 3 |

Vitest folders (final run of each folder after the fixes; files / tests, failed in brackets):

| Folder | Files | Tests | Failed |
|---|---|---|---|
| accounting-mode | 1 | 4 | 0 |
| admin | 15 | 111 | 0 (the green-start timeouts passed) |
| analysis-navigation | 5 | 45 | 0 |
| approvals | 14 | 144 | 0 |
| audit | 7 | 45 | 0 |
| auth | 10 | 321 | 10, green start |
| codes-admin | 14 | 103 | 0 |
| delegations | 4 | 36 | 2, green start |
| display-currency | 3 | 10 | 0 |
| downtime-analysis | 47 | 341 | 0 |
| equipment-setup | 7 | 50 | 0 |
| event-hub | 67 | 525 | 0 |
| event-hub-v1 | 1 | 1 | 0 |
| finance | 8 | 60 | 0 |
| integration-console | 30 | 239 | 0 |
| master-data | 62 | 416 | 0 |
| measurement-uncertainty | 7 | 50 | 0 |
| month-close | 22 | 197 | 0 |
| notifications | 2 | 10 | 0 |
| ops-reports | 16 | 60 | 0 |
| permissions | 1 | 4 | 0 |
| pla-analytics | 93 | 631 | 3, green start |
| plan-dashboard | 74 | 456 | 0 |
| plans-profiles-calendars | 38 | 259 | 0 |
| plant-selector | 3 | 11 | 0 |
| policy-backdate | 1 | 4 | 0 |
| rca | 83 | 641 | 0 (the green-start timeouts passed) |
| rca-knowledge | 7 | 61 | 0 |
| settings | 8 | 45 | 0 |
| shell | 12 | 70 | 0 |
| tasks | 7 | 57 | 0 |
| users | 8 | 55 | 0 |
| ux-kit | 77 | 454 | 0 |
| v2-foundation | 1 | 3 | 0 |
| valuation-breakdown | 1 | 9 | 0 |

**Failures P1 caused, fixed in this task** (first folder runs): sites-section (1), stops-help (1), master-data reliability suites (15), use-analytics-scope / qa-reports-window / capacity-gap (8), page52 calendar editor (1), page50 code page (1, instant now `.000Z`), measurement uncertainty (6, the short date needs the clock's production day), month-close contracts/sections (5, the month nav's clock call counted as a monthly read), report-tables (3, `useDaysFrom` needs a QueryClient), period-navigation-flows (1, Go to date is the server's production day), page21 bad actors (15, the clock is opt-in in `stubV2Fetch`), raw-formatting scan (1, `toISOString().slice` in `time-window.ts` and `src/test/plant-clock-view.ts`). Most were left by 1.8a/1.8b (the clock read through `stubV2Fetch`'s default answer or not at all), the rest by item 13; all are test-side except the raw-formatting one (`addCalendarDays` instead of slicing). No product behaviour was changed to make a test pass.

### Part B-1 — P1 integration specs (2026-12-07)

On `e44f675b` (template-database harness: each file clones a migrated template). Database `proact_test` on proact-test-postgres (127.0.0.1:5434); proact-postgres not touched. One file per command, in sequence: `npx cross-env TEST_DB_HOST=127.0.0.1 TEST_DB_PORT=5434 TEST_DB_USERNAME=postgres TEST_DB_PASSWORD=postgres TEST_DB_NAME=proact_test npx jest test/integration/<file> --selectProjects integration --runInBand`.

**Scope (76 files, controller ruling; the full suite runs at P8):** the "not run" lists of the 1.5–1.8b reports and the "Carry into Task 1.9" lines of `progress.md`, plus every spec found by `grep -lE "plant_operational_date|plant-clock|plantClock|PlantClock|day_start|dayStart|operational_day_start|weekend|week_start|weekStart|calendarSystem|calendar_system|month_close|month-close|uncoded_backlog|queueWindow|publishSiteDayStart|seedHdpePlant|calendar_version|calendar-versions|/calendars" test/integration/*.int-spec.ts` (40 files) and the spec names on periods, reports, exports, SLA, notifications and work items:

`tenant-display-settings`, `month-close`, `month-close-production-day`, `month-close-weekend-snapshot-migration`, `month-close-declared`, `work-item-resolution`, `work-item-role-lost`, `work-reminder-notifications`, `plant-clock`, `plant-month-key`, `plant-weekend-days-migration`, `db-session-timezone`, `calendar-day-start`, `calendar-day-start-span`, `calendars-api`, `calendars-plant-zone`, `calendar-schedule`, `calendar-migration`, `sites-v2`, `hierarchy-edit-v2`, `loss-accounting-policy`, `loss-accounting-policy-settings`, `loss-accounting-policy-switch`, `downtime-calendar-basis`, `downtime-drill`, `downtime-unknown-time`, `declared-accounting`, `declared-reconciliation`, `loss-statement`, `periods-adjustments`, `periods-adjustment-guard`, `periods-actuals`, `periods-scope`, `period-settle-recompute`, `period-plan-link`, `day-certification`, `baseline-recalc`, `reconciliation-approval`, `reconciliation-claims`, `reconciliation-draft-lines`, `reconciliation-exceptions`, `reconciliation-late-corrections`, `reconciliation-scope`, `reconciliation-sla`, `reconciliation-sla-notifications`, `reconciliation-migration`, `sla-reminders`, `reversal-lines`, `approval-decided-read`, `approval-decided-states`, `approval-inbox-titles`, `change-proposal-manual`, `quality-close-role-scope`, `bad-actor-report`, `pla-reports`, `pla-reports-large-scope`, `kpi-reports-scope`, `ops-reports`, `ops-report-exports`, `capacity-gap-report`, `external-report-source-figures`, `activity-summary`, `exports`, `exports-scope`, `production-events-export`, `admin-config-v2`, `v1-admin-access`, `tenancy`, `demo-oee-policy`, `pi-certified-connection`, `rca-knowledge-sharing`, `accounting-migration`, `periods-migration`, `plans-migration`, `profiles-migration`, `migrations`.

**Part B-1 results:** 76 files, one per run: **75 pass** (6 of them after a test fix), **1 fails as in the integration green start** (`pla-reports-large-scope`). Total wall time about 33 min for the first pass (the template build on the first file included).

| File (`test/integration/*.int-spec.ts`) | Result | Tests (final) | Time |
|---|---|---|---|
| `tenant-display-settings` | pass | 6 passed, 6 total | 81s |
| `month-close` | pass after fix (`0c4dc2cd`); first run 10 failed, 1 passed, 11 total | 11 passed, 11 total | 73s / 22s |
| `month-close-production-day` | pass | 5 passed, 5 total | 33s |
| `month-close-weekend-snapshot-migration` | pass | 4 passed, 4 total | 15s |
| `month-close-declared` | pass after fix (`0c4dc2cd`); first run 4 failed, 4 passed, 8 total | 8 passed, 8 total | 34s / 15s |
| `work-item-resolution` | pass | 9 passed, 9 total | 16s |
| `work-item-role-lost` | pass | 5 passed, 5 total | 13s |
| `work-reminder-notifications` | pass | 8 passed, 8 total | 18s |
| `plant-clock` | pass | 10 passed, 10 total | 30s |
| `plant-month-key` | pass | 1 passed, 1 total | 14s |
| `plant-weekend-days-migration` | pass | 3 passed, 3 total | 16s |
| `db-session-timezone` | pass | 1 passed, 1 total | 12s |
| `calendar-day-start` | pass | 10 passed, 10 total | 31s |
| `calendar-day-start-span` | pass | 5 passed, 5 total | 29s |
| `calendars-api` | pass | 14 passed, 14 total | 24s |
| `calendars-plant-zone` | pass | 4 passed, 4 total | 22s |
| `calendar-schedule` | pass | 7 passed, 7 total | 28s |
| `calendar-migration` | pass | 2 passed, 2 total | 34s |
| `sites-v2` | pass | 4 passed, 4 total | 29s |
| `hierarchy-edit-v2` | pass | 5 passed, 5 total | 35s |
| `loss-accounting-policy` | pass | 6 passed, 6 total | 40s |
| `loss-accounting-policy-settings` | pass | 4 passed, 4 total | 34s |
| `loss-accounting-policy-switch` | pass | 4 passed, 4 total | 30s |
| `downtime-calendar-basis` | pass | 7 passed, 7 total | 33s |
| `downtime-drill` | pass | 8 passed, 8 total | 27s |
| `downtime-unknown-time` | pass | 4 passed, 4 total | 31s |
| `declared-accounting` | pass | 7 passed, 7 total | 71s |
| `declared-reconciliation` | pass | 9 passed, 9 total | 45s |
| `loss-statement` | pass | 8 passed, 8 total | 33s |
| `periods-adjustments` | pass | 11 passed, 11 total | 29s |
| `periods-adjustment-guard` | pass | 3 passed, 3 total | 25s |
| `periods-actuals` | pass | 10 passed, 10 total | 28s |
| `periods-scope` | pass | 7 passed, 7 total | 24s |
| `period-settle-recompute` | pass | 1 passed, 1 total | 26s |
| `period-plan-link` | pass after fix (`0c4dc2cd`); first run 1 failed, 7 passed, 8 total | 8 passed, 8 total | 26s / 15s |
| `day-certification` | pass | 6 passed, 6 total | 27s |
| `baseline-recalc` | pass | 2 passed, 2 total | 25s |
| `reconciliation-approval` | pass | 9 passed, 9 total | 29s |
| `reconciliation-claims` | pass | 1 passed, 1 total | 25s |
| `reconciliation-draft-lines` | pass | 8 passed, 8 total | 27s |
| `reconciliation-exceptions` | pass | 10 passed, 10 total | 25s |
| `reconciliation-late-corrections` | pass | 6 passed, 6 total | 29s |
| `reconciliation-scope` | pass | 5 passed, 5 total | 26s |
| `reconciliation-sla` | pass | 7 passed, 7 total | 25s |
| `reconciliation-sla-notifications` | pass | 5 passed, 5 total | 22s |
| `reconciliation-migration` | pass | 2 passed, 2 total | 25s |
| `sla-reminders` | pass | 4 passed, 4 total | 22s |
| `reversal-lines` | pass | 4 passed, 4 total | 25s |
| `approval-decided-read` | pass | 6 passed, 6 total | 18s |
| `approval-decided-states` | pass | 6 passed, 6 total | 18s |
| `approval-inbox-titles` | pass | 3 passed, 3 total | 23s |
| `change-proposal-manual` | pass after fix (`0c4dc2cd`); first run 5 failed, 5 total | 5 passed, 5 total | 24s / 17s |
| `quality-close-role-scope` | pass after fix (`0c4dc2cd`); first run 2 failed, 9 passed, 11 total | 11 passed, 11 total | 22s / 14s |
| `bad-actor-report` | pass | 7 passed, 7 total | 33s |
| `pla-reports` | pass | 14 passed, 14 total | 26s |
| `pla-reports-large-scope` | **fail, already failing** (integration green start) | 1 failed, 1 passed, 2 total | 20s |
| `kpi-reports-scope` | pass | 7 passed, 7 total | 19s |
| `ops-reports` | pass | 16 passed, 16 total | 17s |
| `ops-report-exports` | pass | 15 passed, 15 total | 21s |
| `capacity-gap-report` | pass | 5 passed, 5 total | 13s |
| `external-report-source-figures` | pass | 5 passed, 5 total | 16s |
| `activity-summary` | pass | 4 passed, 4 total | 12s |
| `exports` | pass | 11 passed, 11 total | 21s |
| `exports-scope` | pass | 6 passed, 6 total | 18s |
| `production-events-export` | pass | 4 passed, 4 total | 12s |
| `admin-config-v2` | pass | 7 passed, 7 total | 23s |
| `v1-admin-access` | pass | 8 passed, 8 total | 12s |
| `tenancy` | pass after fix (`0c4dc2cd`); first run 1 failed, 19 passed, 20 total | 20 passed, 20 total | 16s / 12s |
| `demo-oee-policy` | pass | 2 passed, 2 total | 10s |
| `pi-certified-connection` | pass | 5 passed, 5 total | 16s |
| `rca-knowledge-sharing` | pass | 3 passed, 3 total | 14s |
| `accounting-migration` | pass | 3 passed, 3 total | 31s |
| `periods-migration` | pass | 3 passed, 3 total | 27s |
| `plans-migration` | pass | 4 passed, 4 total | 25s |
| `profiles-migration` | pass | 3 passed, 3 total | 15s |
| `migrations` | pass | 6 passed, 6 total | 26s |

**Failures P1 caused, fixed in `0c4dc2cd` (test-only):**

- `month-close` (10), `month-close-declared` (4), `period-plan-link` (1), `change-proposal-manual` (5), `quality-close-role-scope` (2): since Task 1.6 the plant (`tenants.calendar_system`, `weekend_days`) owns the month calendar and the weekend, no longer the `month_close` policy's `financialCalendar`. Tenant A of the plan worlds is Gregorian, so the Solar Hijri keys were refused (422 `MONTH_KEY_AMBIGUOUS`) or read as Gregorian. New `PlanWorld.persianMonths()` (Persian months, Saturday weeks, Thursday–Friday weekend) is called after `env.start()` in the five specs.
- `tenancy` (1, the 1.6 case "a new plant needs its week settings"): an authenticated caller's own plant is joined before `tenantName` is read (`AuthService.register`, unchanged behaviour), so the case got 201 instead of 400 `PLANT_WEEK_SETTINGS_REQUIRED`. The case now signs a SuperAdmin token without a home plant.

**Already failing (green start), recorded verbatim:**

| File | Test | First error line |
|---|---|---|
| `pla-reports-large-scope.int-spec.ts` | PLA analytics over more than 1,500 periods (no period cap) › reconciliation status: 200 with workflow, age and overdue counts of all 1,600 periods | expect(received).toBe(expected) // Object.is equality — Expected: 1600; Received: 0 |

ESLint on the touched test files: 21 errors and 3 warnings, all already there (`tenancy.int-spec.ts` 21 errors as at HEAD; the 1.6 report counts them). tsc: 0 errors.

### Part B-2 / B-3 — baseline compare and EXPLAIN ANALYZE (2026-12-07)

Owner go 7 Dec, throwaway test server only. The run followed the repeatable block in `scripts/foundation/BASELINE_RUNBOOK.md`; nothing touched proact-postgres (5432), the dev stack or any `.env`.

**Run**
- Build: `npm run build` at `b4dafe1e` (fix/foundation). Server from `dist/src/main.js`, started from an empty `mktemp -d` folder, `PORT=4014` / `WORKER_PORT=4015`, `DB_MIGRATIONS_RUN=true`; stopped afterwards (4014 and 4015 free).
- Database: `proact_baseline` on proact-test-postgres (127.0.0.1:5434), dropped and restored from `D:/HMI_Project_Usama/backups/proact-2026-11-29-baseline.dump` (27,174,802 bytes, no new dump). Broker and PI connections switched off (4 and 0 rows).
- Migrations the boot applied: 5, the P1 set — `PlantWeekendDays1794800000000`, `PlantOperationalDateFunction1794800100000`, `SiteDayStartDerived1794800200000`, `TenantWeekSettingsRequired1794800300000`, `MonthCloseWeekendSnapshot1794800400000`.
- Recalculation 2026-10-31T20:30Z → 2026-11-14T20:30Z as admin@hdpe-train.mpc: `{"queued":14}`, queue empty at the first poll.
- `$OUT`: `D:/HMI_Project_Usama/backups/baseline-runs/hdpe-2026-11-p1-20261207T120340Z.json` (5302 figures, 151 requests); a copy is committed as `server/pro-act-backend/test/baseline/hdpe-2026-11-asis.p1.json` (new file; the reference is not overwritten). Time facts next to it: identical to `docs/foundation/time-facts-2026-11-29.txt` (diff empty).

**Job outcomes** (`actuals_jobs` of this recalculation)

| state | actuals_reused | calculation | count |
| --- | --- | --- | --- |
| completed | true | revision_locked | 9 |
| completed | true | validated | 5 |

**Engine versions** (runs of this recalculation)

| stage | engine_version | count |
| --- | --- | --- |
| calculation | 2.9.0+kpi.2.7.11+val.2.8.1 | 5 |

Same as the 0.3b outcome (14 jobs; actuals reused 14; `validated` 5 = draft 10–14 Nov; `revision_locked` 9 = approved 1–6 Nov and in review 7–9 Nov). P1 changed no accounting, KPI, valuation or actuals logic and bumped no engine, so reuse and the unchanged `RUN_ENGINE_VERSION` are correct (no missed bump).

**Compare** (`compare-baseline.ts test/baseline/hdpe-2026-11-asis.json $OUT`): `4 differences`, exit 1.

| Key | Before → after | Class |
| --- | --- | --- |
| `downtime-day/{BAG1,DRY1,Extruder1,POLY1}/calendarBasis/operationalDayStart` | `"06:00:00"` → `"06:00"` | **expected from P1** (T05, Task 1.5 + A12): the calendar basis now takes the day start from the plant clock / calendar version in force (`HH24:MI`), no longer the site's `time` copy. Same instant (06:00); the frontend does not parse this field. |

No other difference: no day bucket, week key, month bucket, loss statement, loss tree, OEE, reconciliation trend or change-proposal figure moved. The plan's expected day-bucket diffs (1.9 Step 3) did not appear because the reports already cut HDPE-TRAIN days at the site's 06:00, which equals the plant clock's day start; no month bucket moved because HDPE-TRAIN's `calendar_system` is `gregorian` in the dump (the T12 Persian-month diff applies only to a Persian plant); the week start is unchanged (Saturday, weekend `{4,5}`). No restatement proposal was created. **Defects found: none.**

**Ruling c1 (follow-up):** the public shape is kept — the downtime report's `calendarBasis.operationalDayStart` is written as `HH:MM:SS` again at the response boundary (`responseDayStart`, `src/v2/reports/day-start-text.ts`; the plant clock keeps `HH:MM`), pinned by `day-start-text.spec.ts`; `downtime-calendar-basis.int-spec.ts` now expects `07:00:00` (not re-run). The 4 differences above disappear on the next baseline run; `openapi/v2.json` unchanged.

**Clock-dependence rerun (runbook "Phase 1 only")**: pending — it needs a second run of the same build on another calendar day (`compare-baseline.ts <this $OUT> <second $OUT>`, expect 0 differences).

**Item 9 stand-in count (open `uncoded_backlog` on HDPE-TRAIN in `proact_baseline`)**, read-only session (`default_transaction_read_only=on`):
- Before the P1 boot (dump as is): **99 open** items over **21 unit-days** (production days 16–28 Oct and 12–14 Nov), 16 resolved earlier; all 115 are HDPE-TRAIN.
- After the boot (the resolution job runs every minute; server up about 10 min): **0 resolved** by the new rule, 99 still open. The `UNCODED_BACKLOG` statement run in a rolled-back transaction updates **0 rows**. On this data the rollout resolves nothing: every reminded stop's day is its period's `local_date`, which P1 did not change, and HDPE-TRAIN has a published calendar.

**EXPLAIN (ANALYZE, BUFFERS)** on `proact_baseline` (HDPE volume: 2,339 events, 2,280 stops, 61 periods, 222 notifications; plans in the task report):

| Statement | Execution | Buffers | Index use |
| --- | --- | --- | --- |
| `BACKLOG_SQL` (`downtime-alerts.ts`), notifier defaults `$2 = now − 62 d`, `$3 = now − 4 h` | **12.8 ms** (planning 8.4 ms, first call) | 1,341 hit, 0 read | Bitmap Index Scan `IDX_production_events_uncoded_stops` (292 rows); period day per stop by Index Scan Backward `IDX_production_periods_tenant_start` (292 loops, 0.001 ms each) |
| the same over the plant's whole history | 8.2 ms | 845 hit | same |
| `UNCODED_BACKLOG` resolution (`work-item-resolution-sql.ts`), rolled back | **16.1 ms** | 923 hit | Hash Anti Join; events by `IDX_production_events_uncoded_stops`, periods by `IDX_production_periods_tenant_start`; seq scan of `user_notifications` (222 rows, cheaper than the partial index at this size) |

Verdict: far under the 500 ms slow-query threshold and the 200 ms scoped-read target; `plant_operational_date` runs only for stops no period holds (the `coalesce` short-circuits). The `LATERAL` per-(tenant, date) fallback of 1.7 Step 5 is **not needed**.

### Part B — pending (test server / owner go)

| Step | What | State |
|---|---|---|
| B1 | Integration, one file at a time on the throwaway test database (127.0.0.1:5434): the new and changed specs `tenant-display-settings`, `month-close`, `month-close-production-day`, `month-close-weekend-snapshot-migration`, `work-item-resolution`, then the deferred lists of 1.6 and 1.7 (`work-reminder-notifications`, `work-item-role-lost`, `month-close-declared`, `reconciliation-*`, `sla-reminders`, `reversal-lines`, `period-plan-link`) and the rest of the suite by feature, against the integration green start | done in Part B-1 above (76 files; the rest of the suite runs at P8) |
| B2 | EXPLAIN ANALYZE of `BACKLOG_SQL` and `UNCODED_BACKLOG` (1.7 Step 5) on `proact_baseline` | done in Part B-2 / B-3 above (12.8 ms / 16.1 ms, indexed) |
| B3 | Baseline restore (Task 0.3 Step 8), export `hdpe-2026-11-asis.p1.json`, compare and explain every diff (1.9 Steps 2–3) | done in Part B-2 / B-3 above (4 differences, all expected from P1); the second-day clock rerun pending |
| B4 | Role check on screen (1.9 Step 4): admin, reza, omid, sara, leila, farid | pending — test server / owner go |

## Phase 2 — data check (2.1)

Task 2.1 of [the P2 plan](../superpowers/plans/2026-11-29-p2-usd-only.md): the start check of the USD-only lane and a read-only check of the IRR / FX data that migration `UsdOnlyData` (Task 2.6) deletes or rewrites.

- **Date:** 2026-11-29. **Base:** `6734965f` (Task 0.5b), lane worktree `D:/HMI_Project_Usama/wt/proact-p2`, branch `fix/foundation-p2-usd`. Phase 0 landed: `src/config/app-config.ts` is there and `npx jest src/config` passes (4 suites, 25 tests).
- **Machine load:** other lanes ran tests on the same machine and the same test container; an integration file took about 4 min (2.7 min at the green start).

### Start check

Backend unit and fixtures (from `server/pro-act-backend`):

| # | Command | Result | Counts |
|---|---|---|---|
| U1 | `npx jest src/domain/valuation src/valuation src/v2/valuation --selectProjects unit` | pass | 6 suites, 25 tests |
| U2 | `npx jest src/exports src/rca-case src/domain/rca src/periods src/reconciliation --selectProjects unit` | pass | 61 suites, 407 tests |
| U3 | `npx jest test/fixtures/policies.spec.ts test/fixtures/valuation.spec.ts` | pass | 2 suites, 79 tests |

Integration, on the shared throwaway `proact-test-postgres` (127.0.0.1:5434), database `proact_p2_test`. The lane never runs `testdb:up` / `test:int` (the container is shared, P3 ruling C01); each chunk ran as `cross-env TEST_DB_HOST=127.0.0.1 TEST_DB_PORT=5434 TEST_DB_USERNAME=postgres TEST_DB_PASSWORD=postgres TEST_DB_NAME=proact_p2_test npm run test:int:ci -- <files>`. `TEST_DB_HOST` and friends are needed: the worktree has no `.env`, and without them the connection falls back to `localhost:5432`, which is `proact-postgres`.

| # | Files (`test/integration/`) | Result | Suites | Tests | Time |
|---|---|---|---|---|---|
| I1 | valuation valuation-backdate valuation-economic valuation-migration | pass | 4 (0 failed) | 22 (0 failed) | 998s |
| I2 | valuation-provisional-fx valuation-rates valuation-valued-zero | **fail** (load, see below) | 3 (1 failed) | 11 (5 failed) | 611s |
| I2r | valuation-provisional-fx, alone | pass | 1 (0 failed) | 5 (0 failed) | 141s |
| I3 | exports rca-case-export rca-portfolio rca-d17-cost-trigger | pass | 4 (0 failed) | 21 (0 failed) | 584s |
| I4 | bad-actor-report approval-inbox equipment-readiness money-redaction | pass | 4 (0 failed) | 31 (0 failed) | 583s |
| I5 | profiles-api profiles-migration profiles-scope migrations | pass | 4 (0 failed) | 21 (0 failed) | 617s |
| | **total (19 files)** | pass after the re-run | 19 (0 failed) | 106 (0 failed) | |

`exports`, `rca-case-export`, `bad-actor-report`, `profiles-migration`, `valuation-migration` and `migrations` were in the integration green start and pass again; the other 13 files ran for the first time on this branch (they were among the 190 not run) and pass.

Frontend (working directory `D:\HMI_Project_Usama\wt\proact-p2`):

| # | Command | Result | Counts |
|---|---|---|---|
| F1 | `npx vitest run src/features/finance src/features/display-currency src/api/v2` | pass | 25 files, 161 tests |

**Failures not on the green-start list:** none that hold. One load-sensitive integration file, added here so a later task re-runs it alone before counting it:

| File | Tests | First error line | Alone |
|---|---|---|---|
| `valuation-provisional-fx.int-spec.ts` | all 5 (provisional FX rates (SME V7) › …), failed in `beforeAll` | thrown: "Exceeded timeout of 300000 ms for a hook." (the schema reset and migrations of `env.start()` ran past 5 min; then "Migration "CoreTenantUuid1794070000000" failed, error: Connection terminated") | pass, 141s |

### IRR / FX data in `proact` (read-only)

Script `server/pro-act-backend/scripts/foundation/usd-only-facts.sql` (SELECT only), run once against the dev database with `PGOPTIONS="-c default_transaction_read_only=on"` (the session refuses writes); output in [usd-only-facts-2026-11-29.txt](usd-only-facts-2026-11-29.txt). One tenant: `HDPE-TRAIN`.

**Rows `UsdOnlyData` will delete or rewrite** (HDPE-TRAIN; "rewrite" counts only rows whose stored content changes):

| Table | Action | Rows | Kept (USD) |
|---|---|---|---|
| `loss_line_valuations` | delete IRR | 664 (81 runs) | 664 |
| `period_valuation_totals` | delete IRR | 604 (81 runs) | 604 |
| `approved_loss_line_valuations` | delete IRR | 156 | 156 |
| `approved_valuation_totals` | delete IRR | 121 (18 revisions) | 121 |
| `valuation_rates` | delete non-USD | 0 | 3 (USD, approved) |
| `fx_rates` | table dropped | 1 (approved, `economic`, final, USD→IRR) | — |
| `rca_actions` | clear non-USD claim | 0 | 1 USD claim |
| `accounting_policies` `valuation_basis` | body rewritten | 2 (v1 and v2, both approved, `["IRR", "USD"]`, all four FX keys, `fxPolicy` `snapshot`, no `currency`) | — |
| `accounting_policies` `rca_policy` | cost limit cleared | 0 (v1 and v2 approved, `costThreshold` and `costCurrency` null or absent) | — |
| `period_change_proposals` | IRR amounts removed | 10 (`before` only: 7 open, 3 accepted; `after` has none) | 15 proposals in all |

- **In-review revisions that will need resubmission:** 3, all submitted 2026-11-15 (revision 1 of periods `840d8c42…`, `646a6475…`, `940b8f45…`); their submitted runs hold 14, 10 and 14 IRR line valuations.
- **Pending `outbox` rows with `payload.subject = 'fx_rate'`:** 0 (Task 2.4a's no-op consumer has nothing queued on this database).

## Phase 2 — exit (2.10, Part A)

Task 2.10 of [the P2 plan](../superpowers/plans/2026-11-29-p2-usd-only.md), split by the controller (Docker off): **Part A** = the fix wave of the phase review, the checks that need no Docker (Step 1 without integration), the grep check (Step 2), merge preparation (Step 7) and the decisions entry. **Part B** (Docker + owner go) = integration, Steps 3–6.

- **Date:** 2026-12-07. **Branch:** `fix/foundation-p2-usd` in `D:/HMI_Project_Usama/wt/proact-p2`; base of the exit `5e086a48`; fix wave `15f36fce`.
- **Machine:** Jest and Vitest with `--maxWorkers=2` (owner: do not overburn the CPU); one run at a time.

### Fix wave (`15f36fce`)

Items 1–11 of the controller's list (`.superpowers/sdd/2026-11-29-p2-usd-only/p2-fix-wave.md`), no HTTP contract change:

1. Ops loss breakdown (`loss-breakdown-cards.tsx`): with a USD total and a not-valued total, the value card shows both tables, the second headed "Not valued" (as Lost production). Test: `report-notes.test.tsx` asserts both tables and no IRR.
2. `e2e/test-utils/finance-users.ts`: dead `plantOf` removed (`ensureFinanceUsers` is still used).
3. FX wording in bad-actor help, finance refusal messages and three comments.
4. No user-visible provisional exchange-rate badge or wording (`ValueFlags`, attributed values, approved impact, bad actors, cause report, portfolio, economic breakdown, help texts); `fxProvisional` stays on the wire (D-P2-2). `CURRENCY_UNMAPPED` reads "This value is not in USD" / "The value is not in USD, so it is not valued." Stored reasons `fx_rate_changed`, `fx_rate_missing`, `fx_rate_provisional`, `fx_average_not_representative` keep labels marked "(before USD only)" (D-P2-8). The dead `FINAL_RATE_EXISTS` / `PROVISIONAL_RATE_UNBOUNDED` messages are removed (no backend sends them). Tests flipped to assert absence.
5. `docs/HANDOVER_SEED_AND_E2E.md`: FX part of "Valuation, FX and demand status", the F1 "FX rates" section and the USD→IRR seed line removed.
6. FX comments in `train-catalog.ts`, `catalog-plants.ts`, `docs/HDPE_WORKFLOW_COVERAGE.md`.
7. Notes below; e2e cases written (not run).
8. Recorded in `plans/DECISIONS.md` (Phase 2 entry).
9. `export-v2.dto.ts`, `report-export.dto.ts` descriptions say USD only; `openapi/v2.json` and `src/api/v2/schema.d.ts` regenerated (3 description lines each, no shape change).
10. `rca-portfolio.service.ts`, `bad-actor-v2.service.ts`: default `REPORTING_CURRENCY`.
11. Overlong comment lines rewrapped (`baseline-recalc-scope.ts`, `valuation-roles.ts`).

### Notes carried into the exit (fix wave item 7)

- **Queued export jobs across migration 2.6:** an `ops_report` export job queued before `UsdOnlyData` can print IRR-labelled cells under a USD cover (`export_jobs` is not rewritten). **Ruling: acceptable** — the label is honest and such jobs expire normally.
- **Lost e2e coverage, replaced:** the revaluation-queued check (SME V7) and the `VERSION_OVERLAP` / supersede journey lived only in the deleted FX tests. `e2e/finance-valuation.spec.ts` now has a USD-only demand-status describe: approving on screen shows `revaluation-queued`; a later open-ended draft of the same product is refused with 409 `VERSION_OVERLAP` naming the first, and `supersede: true` closes the first at the draft's start (the response carries the queued revaluation). Written and typechecked, **not run** (Part B Step 5).
- **J3 retry-safety** (`e2e/personas/reliability-rca-case.spec.ts`): the claimed total is asserted as the USD claim read from `GET /v2/rcas/{id}/outcome` before the attempt + 2,500 (a retry adds its actions to the same case). Not run.
- **Owner list:** the production reference seed R040 / R050 and its manifest still insert `fx_rates` / IRR content → re-extract after the owner's go (TF-PREP-001). CLAUDE.md's "USD by default with a user option to switch to IRR" rule is superseded by owner decision 9 (owner edit of CLAUDE.md).

### Step 1 — checks without Docker

Backend (`server/pro-act-backend`):

| # | Command | Result | Counts |
|---|---|---|---|
| P2-B1 | `npx eslint "{src,test,scripts}/**/*.ts"` | fail (already failing) | 452 problems: 298 errors, 154 warnings; the same 39 files with the same error count per file as the green start (B1) |
| P2-B2 | `npx tsc --noEmit -p tsconfig.json` | pass | 0 errors |
| P2-B3 | `npx jest src/domain/ --selectProjects unit --maxWorkers=2` | pass | 97 suites, 1356 tests |
| P2-B4 | `npx jest src/v2/ --selectProjects unit --maxWorkers=2` | pass | 102 suites, 488 tests |
| P2-B5 | `npx jest src/calendar/ src/close/ src/notifications/ src/periods/ --selectProjects unit --maxWorkers=2` | pass | 22 suites, 152 tests |
| P2-B6 | `npx jest src/intake/ src/common/ src/rca-case/ src/exports/ src/auth/ src/integration/ --selectProjects unit --maxWorkers=2` | pass | 101 suites, 829 tests |
| P2-B7 | `npx jest <every other src/ folder>/ --selectProjects unit --maxWorkers=2` (55 folders, trailing `/` so a folder never picks up its neighbours) | pass | 61 suites, 389 tests |
| P2-B8 | `npx jest scripts/ --selectProjects unit --maxWorkers=2` | pass | 8 suites, 40 tests |
| P2-B9 | `npx jest --selectProjects fixtures --maxWorkers=2` | pass | 34 suites, 468 tests |

B3–B8 together: 391 unit suites, 3254 tests (green start 375 / 3176: Tasks 0.5a/0.5b and P2 added suites, P2 deleted `fx-rate-source.dto.spec.ts`). Fixtures 34 suites (green start 35: P2 deleted `valuation-provisional-fx.spec.ts`).

Frontend (repo root, working directory `D:\HMI_Project_Usama\wt\proact-p2`):

| # | Command | Result | Counts |
|---|---|---|---|
| P2-F1 | `npm run lint` | pass | 0 errors, 221 warnings (green start 222) |
| P2-F2 | `npm run typecheck` | pass | 0 errors |
| P2-F3 | `npx vitest run <folder>/ --maxWorkers=2`, one folder per run fail (green-start list only) | 782 files (5 failed), 5687 tests (17 failed) |

| Folder | Files | Files failed | Tests | Tests failed | Result |
|---|---|---|---|---|---|
| `src/api` | 14 | 0 | 91 | 0 | pass |
| `src/app` | 3 | 0 | 38 | 0 | pass |
| `src/contexts` | 2 | 0 | 10 | 0 | pass |
| `src/features/accounting-mode` | 1 | 0 | 4 | 0 | pass |
| `src/features/admin` | 15 | 1 | 109 | 2 | **fail** (green-start list) |
| `src/features/analysis-navigation` | 4 | 0 | 40 | 0 | pass |
| `src/features/approvals` | 14 | 0 | 145 | 0 | pass |
| `src/features/audit` | 7 | 0 | 45 | 0 | pass |
| `src/features/auth` | 10 | 2 | 321 | 10 | **fail** (green-start list) |
| `src/features/codes-admin` | 14 | 0 | 103 | 0 | pass |
| `src/features/delegations` | 4 | 1 | 36 | 2 | **fail** (green-start list) |
| `src/features/downtime-analysis` | 47 | 0 | 342 | 0 | pass |
| `src/features/equipment-setup` | 7 | 0 | 50 | 0 | pass |
| `src/features/event-hub-v1` | 1 | 0 | 1 | 0 | pass |
| `src/features/event-hub` | 66 | 0 | 523 | 0 | pass |
| `src/features/finance` | 8 | 0 | 46 | 0 | pass |
| `src/features/integration-console` | 30 | 0 | 239 | 0 | pass |
| `src/features/login` | 0 | 0 | 0 | 0 | no test file |
| `src/features/master-data` | 62 | 0 | 415 | 0 | pass |
| `src/features/measurement-uncertainty` | 7 | 0 | 50 | 0 | pass |
| `src/features/month-close` | 21 | 0 | 196 | 0 | pass |
| `src/features/notifications` | 2 | 0 | 10 | 0 | pass |
| `src/features/ops-reports` | 16 | 0 | 62 | 0 | pass |
| `src/features/permissions` | 1 | 0 | 4 | 0 | pass |
| `src/features/pla-analytics` | 93 | 1 | 630 | 3 | **fail** (green-start list) |
| `src/features/plan-dashboard` | 74 | 0 | 458 | 0 | pass |
| `src/features/plans-profiles-calendars` | 39 | 0 | 258 | 0 | pass |
| `src/features/plant-selector` | 3 | 0 | 11 | 0 | pass |
| `src/features/policy-backdate` | 1 | 0 | 4 | 0 | pass |
| `src/features/rca-knowledge` | 7 | 0 | 61 | 0 | pass |
| `src/features/rca` | 83 | 0 | 642 | 0 | pass |
| `src/features/settings` | 7 | 0 | 38 | 0 | pass |
| `src/features/shell` | 12 | 0 | 70 | 0 | pass |
| `src/features/tasks` | 7 | 0 | 57 | 0 | pass |
| `src/features/users` | 8 | 0 | 55 | 0 | pass |
| `src/features/ux-kit` | 75 | 0 | 449 | 0 | pass |
| `src/features/v2-foundation` | 1 | 0 | 3 | 0 | pass |
| `src/features/valuation-breakdown` | 1 | 0 | 8 | 0 | pass |
| `src/lib` | 6 | 0 | 29 | 0 | pass |
| `src/pages` | 1 | 0 | 2 | 0 | pass |
| `src/realtime` | 2 | 0 | 10 | 0 | pass |
| `src/services` | 2 | 0 | 10 | 0 | pass |
| `src/styles` | 3 | 0 | 9 | 0 | pass |
| `src/test` | 1 | 0 | 3 | 0 | pass |
| **total (44 runs)** | 782 | 5 | 5687 | 17 | every failure is on the green-start list |

**Failures (17), all on the green-start list (F4/F5):** `navigation-items.test.ts` 9 and `page-names.test.ts` 1 (fail every time), `page61-delegations.test.tsx` 2 (fail every time), `pla-analytics-model.test.ts` 3 (fail every time), `page62-admin-panel.test.tsx` 2 (super administrator: times out also alone; plant administrator: load-sensitive). **No failure beyond the green-start list; none caused by P2.**

**Integration not run in Part A** (run in Part B-1, below): valuation, reconciliation, exports, rca, migrations groups, plus the files the task reports deferred (`usd-only-checks`, `usd-only-data`, `profiles-migration`, `valuation`, `rca-cases` at the default 300 s hook timeout after removing `SETUP_HOOK_MS`; `exports`, `rca-case-export`, `write-access-coverage`).

### Step 2 — grep check

`grep -rn "IRR\|fx-rates\|FxRate\|useDisplayCurrency" server/pro-act-backend/src src e2e --include=*.ts --include=*.tsx` → 201 lines in 73 files, all in the expected classes:

- **Migrations** (6 files): `Valuation`, `ValuationPolicyV3`, `ProvisionalFxRates`, `LegacyRoleMirrorBackfill`, `UsdOnlyData`, `UsdOnlyCurrencyChecks`.
- **Stored-history comments and readers** (25 lines in production code): comments saying a stored list or snapshot approved before USD only may hold IRR and is filtered (exports, PDF, RCA outcome / portfolio, reviewed valuation, reversal valuation, money format, approval changes panel, proposal values, `valuation.ts` type), and one refusal text of `valuation-policies.service.ts` ("an IRR-only body cannot be approved") describing a stored version.
- **Tests:** legacy IRR fixtures fed to USD-only readers, absence assertions (no IRR, no FX tab, no `fx-rates` testid), the hygiene scans themselves, and the audit label of past `FxRates` records (`audit-record-links.test.ts`).
- `src/api/v2/schema.d.ts` has no hit for these words. No `fx-rates` route, `FxRate` class or `useDisplayCurrency` remains outside migrations and tests.

### Step 7 — merge preparation

P1 has **not** merged into `fix/foundation` (tip `9b6a150a`, Task 1.7; 25 commits since the merge base `6734965f`). `git diff --stat $(git merge-base HEAD fix/foundation) fix/foundation`: 376 files changed, 20 321 insertions, 2 144 deletions. Files both sides changed (16):

`docs/foundation/08_PHASE_LOG.md`, `e2e/test-utils/finance-world.ts`, `server/pro-act-backend/openapi/v2.json`, `server/pro-act-backend/scripts/marun-train/train-catalog.ts`, `server/pro-act-backend/src/exports/export-presentation.ts`, `src/v2/exports/export-v2.dto.ts`, `src/v2/openapi-v2.spec.ts`, `src/v2/rca/rca-actions-v2.dto.ts`, `src/v2/reports/loss-value-components.spec.ts`, `src/v2/reports/rca-portfolio-v2.dto.ts`, `src/v2/v2.module.ts`, `src/v2/valuation/valuation-v2.dto.ts`, `test/integration/bad-actor-report.int-spec.ts`, `test/integration/exports.int-spec.ts`, `src/api/v2/schema.d.ts`, `src/features/equipment-setup/setup-steps.ts`.

The plan's merge list also names `route-guard-inventory.spec.ts`, `payload-contract.test.ts`, `invalidation.ts`, `bad-actor-page.tsx`, `server-role-sets.test.ts`: not yet changed on `fix/foundation` (P1 1.8a / 1.8b not landed) — re-run the intersection at merge time.

- **Regeneration rule:** `openapi/v2.json` and `src/api/v2/schema.d.ts` are never hand-merged: take either side, then run `npm run openapi:v2:update` (backend) and `npm run api:types` (root) and commit both.
- **`valuation-v2.dto.ts` rule:** P2's deletion of the FX classes wins; P1's instant decorators on every remaining class are kept. Today P1 changes only `ValuationPolicyCreateDto.effectiveFrom` (`@Matches(INSTANT…)` → `@IsInstant()`, `format: 'date-time'`, import of `INSTANT` / `INSTANT_MESSAGE` dropped): take P1's lines there; P2's file uses `INSTANT` nowhere else.
- **Phase 8 list — shared helpers:** `test/support/dto-validation.ts` exists on `fix/foundation` (P1 1.2, `6960283d`), `src/test/source-scan.ts` does not (P1 1.8a). P1 has not merged here, so the local `rejectedFields` of `src/v2/usd-only-dto.spec.ts` and the local `offenders` of `src/features/ux-kit/format/usd-only-hygiene.test.ts` stay; switching them stays on the Phase 8 list.
- **Owner:** CLAUDE.md's IRR display rule is superseded by owner decision 9 (owner edit).

### Part B-1 — integration (2026-12-07)

On `proact-test-postgres` (127.0.0.1:5434), database `proact_p2_test`, template harness `ebd25d42` (each file clones a migrated template), one file per command: `npx cross-env TEST_DB_HOST=127.0.0.1 TEST_DB_PORT=5434 TEST_DB_USERNAME=postgres TEST_DB_PASSWORD=postgres TEST_DB_NAME=proact_p2_test npx jest test/integration/<file> --selectProjects integration --runInBand`. `SETUP_HOOK_MS` was removed from `usd-only-checks` first; it passes at the default 300 s hook timeout.

**Result: 66 files, 386 tests; all pass.** Three files failed on the first run, all caused by P2 (expectations that predate USD only), fixed in `dba10a90` and re-run alone:

- `valuation`: the export row expected `value_1` / `currency_1` / `value_2` / `currency_2`; since 2.7 (decision 11) the row has one `value_usd` column.
- `approval-decided-read`: expected 27 approval workflows; 26 since 2.4a removed the FX rate workflow.
- `approval-inbox`: the `ApprovalInboxIndexes` down/up round trip failed with `index "IDX_approval_inbox_fx_rates" does not exist` (`UsdOnlyData` dropped `fx_rates`, D-P2-10). The applied migration is not edited; the round trip now runs in a rolled-back transaction with an empty `fx_rates` stand-in carrying that index.

No failure was already there before P2; no `TEST_DB_TEMPLATE=off` re-run was needed (each failure was a P2 contract change, confirmed by its error).

| File | Result | Tests | Time |
|---|---|---|---|
| `usd-only-checks` | pass | 7 passed of 7 | 115s |
| `usd-only-data` | pass | 5 passed of 5 | 48s |
| `valuation-backdate` | pass | 5 passed of 5 | 27s |
| `valuation-economic` | pass | 6 passed of 6 | 26s |
| `valuation-rates` | pass | 4 passed of 4 | 27s |
| `valuation-valued-zero` | pass | 3 passed of 3 | 59s |
| `valuation` | fail → **pass** after fix | first run 1 failed, 8 passed, 9 total; re-run 9 passed | 97s; re-run 42s |
| `reconciliation-approval` | pass | 9 passed of 9 | 47s |
| `reconciliation-claims` | pass | 1 passed of 1 | 31s |
| `reconciliation-draft-lines` | pass | 8 passed of 8 | 52s |
| `reconciliation-exceptions` | pass | 10 passed of 10 | 35s |
| `reconciliation-late-corrections` | pass | 6 passed of 6 | 63s |
| `reconciliation-scope` | pass | 5 passed of 5 | 35s |
| `reconciliation-sla-notifications` | pass | 5 passed of 5 | 28s |
| `reconciliation-sla` | pass | 7 passed of 7 | 32s |
| `declared-reconciliation` | pass | 9 passed of 9 | 41s |
| `exports` | pass | 11 passed of 11 | 37s |
| `exports-scope` | pass | 6 passed of 6 | 34s |
| `ops-report-exports` | pass | 15 passed of 15 | 38s |
| `production-events-export` | pass | 3 passed of 3 | 20s |
| `rca-case-export` | pass | 6 passed of 6 | 22s |
| `rca-action-owners` | pass | 5 passed of 5 | 22s |
| `rca-action-tasks` | pass | 4 passed of 4 | 19s |
| `rca-baseline-correction` | pass | 5 passed of 5 | 20s |
| `rca-cases` | pass | 20 passed of 20 | 26s |
| `rca-causes` | pass | 8 passed of 8 | 26s |
| `rca-closure-inbox` | pass | 8 passed of 8 | 33s |
| `rca-closure-independence` | pass | 4 passed of 4 | 25s |
| `rca-d17-cost-trigger` | pass | 2 passed of 2 | 33s |
| `rca-d17-triggers` | pass | 5 passed of 5 | 22s |
| `rca-history` | pass | 3 passed of 3 | 21s |
| `rca-investigation-depth` | pass | 4 passed of 4 | 23s |
| `rca-knowledge-sharing` | pass | 3 passed of 3 | 15s |
| `rca-knowledge` | pass | 15 passed of 15 | 18s |
| `rca-policies` | pass | 6 passed of 6 | 21s |
| `rca-portfolio` | pass | 5 passed of 5 | 27s |
| `rca-recurrence-watch` | pass | 6 passed of 6 | 18s |
| `rca-settings-codes` | pass | 1 passed of 1 | 9s |
| `rca-standby-exposure` | pass | 2 passed of 2 | 9s |
| `rca-state-exposure` | pass | 4 passed of 4 | 23s |
| `rca-triggers` | pass | 6 passed of 6 | 45s |
| `rca-workspace` | pass | 8 passed of 8 | 29s |
| `money-redaction` | pass | 5 passed of 5 | 22s |
| `bad-actor-report` | pass | 7 passed of 7 | 20s |
| `plan-dashboard-reads` | pass | 6 passed of 6 | 19s |
| `equipment-readiness` | pass | 10 passed of 10 | 18s |
| `baseline-recalc` | pass | 2 passed of 2 | 21s |
| `super-admin-approval` | pass | 7 passed of 7 | 23s |
| `approval-changes` | pass | 5 passed of 5 | 18s |
| `approval-decided-changes` | pass | 3 passed of 3 | 23s |
| `approval-decided-read` | fail → **pass** after fix | first run 1 failed, 5 passed, 6 total; re-run 6 passed | 28s; re-run 35s |
| `approval-decided-states` | pass | 6 passed of 6 | 26s |
| `approval-inbox-titles` | pass | 3 passed of 3 | 22s |
| `approval-inbox` | fail → **pass** after fix | first run 1 failed, 11 passed, 12 total; re-run 12 passed | 43s; re-run 39s |
| `approval-role-scope` | pass | 18 passed of 18 | 53s |
| `approval-rule-decisions` | pass | 3 passed of 3 | 36s |
| `migrations` | pass | 6 passed of 6 | 58s |
| `accounting-migration` | pass | 3 passed of 3 | 50s |
| `calendar-migration` | pass | 2 passed of 2 | 47s |
| `exports-migration` | pass | 2 passed of 2 | 44s |
| `kpi-migration` | pass | 2 passed of 2 | 31s |
| `periods-migration` | pass | 3 passed of 3 | 37s |
| `plans-migration` | pass | 4 passed of 4 | 42s |
| `profiles-migration` | pass | 3 passed of 3 | 33s |
| `reconciliation-migration` | pass | 2 passed of 2 | 38s |
| `valuation-migration` | pass | 2 passed of 2 | 34s |

### Part B-2 — baseline (Steps 3–4, 2026-12-07)

The owner decided: baseline only now. Steps 5 and 6 are not done yet (see the end of this section). The run followed the repeatable block in `BASELINE_RUNBOOK.md`. Nothing touched proact-postgres or the dev stack.

**Run**
- Build: `npm run build` at `027bd209` (branch `fix/foundation-p2-usd`). The server ran from `dist/src/main.js`, started from an empty `mktemp -d` folder (so no `.env` was read), on `PORT=4014` / `WORKER_PORT=4015`.
- Database: `proact_baseline` on proact-test-postgres (127.0.0.1:5434).
  - It did not exist before this run. I created it and restored it from `D:/HMI_Project_Usama/backups/proact-2026-11-29-baseline.dump` (read only, no new dump).
  - Broker and PI connections were switched off (4 and 0 rows).
- Migrations the boot applied: 2, `UsdOnlyData1794900000000` and `UsdOnlyCurrencyChecks1794900100000`.
- Recalculation: from 2026-10-31T20:30Z to 2026-11-14T20:30Z, as admin@hdpe-train.mpc. The answer was `{"queued":14}`. The queue was empty at the second poll (about 30 s).
- `$OUT`: `D:/HMI_Project_Usama/backups/baseline-runs/hdpe-2026-11-p2-20261207T092458Z.json`. It holds 5310 figures from 151 requests. The time facts sit next to it (`…-time-facts.txt`).
  - At the coordinator's request, a copy is committed as `server/pro-act-backend/test/baseline/hdpe-2026-11-asis.p2.json`. It is a new file. The reference is not overwritten.
- Reference: `test/baseline/hdpe-2026-11-asis.json`. It is committed on `fix/foundation` (`468ebb50`) and not on this branch, so I read it with `git show` into scratch, read only.
- The server was stopped afterwards; ports 4014 and 4015 are free.

**Job outcomes** (`actuals_jobs` created by this recalculation)

| state | actuals_reused | calculation | count |
| --- | --- | --- | --- |
| completed | true | revision_locked | 9 |
| completed | true | validated | 5 |

**Engine versions** (runs created by this recalculation)

| stage | engine_version | count |
| --- | --- | --- |
| calculation | 2.9.0+kpi.2.7.11+val.2.9.0 | 5 |

- The counts match the 0.3b outcome: 14 jobs, actuals reused 14, `validated` 5 (draft, 10–14 Nov), `revision_locked` 9 (6 approved on 1–6 Nov, 3 in review on 7–9 Nov). No actuals engine changed in P2, so the actuals reuse is correct.
- The valuation engine changed in P2. The new calculation runs carry `val.2.9.0`, not the baseline's `val.2.8.1`, so the draft days were recomputed by the new engine. There is no missed version bump.

**Compare** (`compare-baseline.ts <reference> $OUT`): `20 differences`, exit 1. Every difference is a `period-change-proposals/Extruder1/<day>/Day` key on the approved days 1–6 Nov. There is no difference in any report figure: loss statement, loss tree, downtime, OEE, or reconciliation trend.

| Day | Keys | Explanation |
| --- | --- | --- |
| 1, 2, 4, 6 Nov (proposal open in the dump) | `before`, `after`, `trigger` | The bumped `RUN_ENGINE_VERSION` (val 2.8.1 → 2.9.0) changes the input hash, so the recalculation refreshes the open proposal (decision 3, `workflow-revision-hooks.ts`). `trigger` changes from `event_change` to `recalculation`. `after` differs from the reference only in `inputHash`: same ledgers and slices, no coding changes, no issues. `before` differs only in `values.amounts`: the IRR entry is gone (D-P2-4), while the USD entry is unchanged (1 Nov 2385, 2 Nov 5100, 4 Nov 4260, 6 Nov 9149.99994, all `valued`), and so are the view (`contribution_margin`) and the policy version. |
| 3, 5 Nov (no proposal in the dump) | `before`, `after`, `state`, `trigger` (all absent → present) | The same hash change opens a new proposal (`state` open, `trigger` recalculation). `after` ledgers and slices equal `before`, with no coding changes and no issues. `before` USD is 4725 (3 Nov) and 4620 (5 Nov), equal to each approved revision's `approved_valuation_totals` contribution margin. There is no non-USD amount. |

- The approved figures stay as they are: all six days remain approved revision 1, and `approved_valuation_totals` is unchanged (see USD values below).
- In review (7–9 Nov): no new run, as expected. All three were already stale in the dump. The stale reason on 9 Nov was re-stamped `manual_recalculate`, and 7 and 8 Nov keep `loss_event_changed`. The export does not include stale reasons, so this is not a compare difference.
- Draft (10–14 Nov): recomputed by `val.2.9.0`. All report figures and USD totals are identical to the reference.

**USD values** (`scripts/foundation/usd-values.sql`, read-only session, `default_transaction_read_only=on`)
- Before: run on the restored dump before the branch booted → `docs/foundation/usd-values-before.txt`.
- After: run after the recalculation → `docs/foundation/usd-values-after.txt`.
- `diff`: **identical**.
  - 137 `run` rows: current run of every revision; 104 approved, 12 in review, 21 draft.
  - 70 `approved` rows.
  - All rows are for HDPE-TRAIN.
- Read revision by revision: there is no difference in any row, including the 5 draft revisions whose `current_run_id` now points at the new `val.2.9.0` runs. No USD figure changed, so no fix was needed.

**Result:** every difference maps to P2. IRR amounts disappear (D-P2-4), and a valuation engine bump refreshes or opens proposals on approved days, with USD before = approved USD and no quantity change. USD values unchanged.

### Steps 5–6 — not done (owner decision 2026-12-07: baseline only now)

- **Step 5** e2e (`finance-valuation`, `manager-4-finance-flags`, `masterdata-4-finance-refusals`, `reliability-rca-case`): not run.
- **Step 6** role check on screen and dev-stack rebuild: not done. The dev stack was untouched.

## P3 start (Task 3.0, lane C)

- **Date:** 2026-11-29, runs 19:05–21:14 UTC. **Commit:** `6734965f` (0.5b), branch `fix/foundation-p3-mqtt`, worktree `D:/HMI_Project_Usama/wt/proact-p3`. No source change in the worktree; `node_modules` (root and backend) are junctions to the main checkout's.
- **Phase 0 present (Step 2):** `RAW_RETENTION_DAYS|MQTT_MAX_PAST_DAYS|MQTT_SESSION_EXPIRY_SECONDS` in `src/config/schema/*.ts`: 3 (`mqtt.config.ts` 2, `retention.config.ts` 1). `resetAppConfigForTests` in `src/config/app-config.ts`: 1. `npx jest src/config --selectProjects unit`: pass, 4 suites, 25 tests.
- **Database:** `proact-test-postgres` (127.0.0.1:5434), database `proact_p3_test`. The container is shared with the P2 lane (`proact_p2_test`, `proact_baseline`); its CPU read 47–180 % during the runs. `testdb:up` was not run; `proact-postgres` was not used.
- **Integration command** (from `server/pro-act-backend`): `npx cross-env TEST_DB_HOST=127.0.0.1 TEST_DB_PORT=5434 TEST_DB_USERNAME=postgres TEST_DB_PASSWORD=postgres TEST_DB_NAME=proact_p3_test npx jest <files> --selectProjects integration --runInBand`. Chunks 01–07 ran the same jest through `npm run test:int:ci -- <files>` with the same five variables exported.
- **No MQTT broker:** nothing listened on `localhost:1884` (anonymous), `1885` (password) or `8885` (TLS); the Compose `mqtt` service (`proact-mqtt-1`) is exited.

### Unit and Vitest

| # | Command | Result | Counts |
|---|---|---|---|
| P3-U1 | `npx jest src/intake src/integration --selectProjects unit` | pass | 40 suites, 482 tests |
| P3-U2 | `npx jest src/signals src/periods src/domain/actuals --selectProjects unit` | pass | 25 suites, 182 tests |
| P3-V1 | `npx vitest run src/features/integration-console` (working directory `D:\HMI_Project_Usama\wt\proact-p3`) | pass after a load re-run | 30 files, 239 tests; 1 failed in the folder run and passed when its file ran alone (7 of 7) |

P3-V1 load-sensitive test (not counted): `src/features/integration-console/page56-connection.test.tsx > page 56 — one connection > tabs: five links in work order, no Production loss events tab; the old tab opens Subscription` (5245 ms in the folder run).

### Integration

The specs that the P3 plan names in a Step 2 or Step 4 and that exist today (`mqtt-*`, `intake-*`, `connections-feed`, `pi-*`, `migrations`, `declared-*`, `data-retention`, `actuals*`, `source-authority-maker-checker`, `api-contract`: 31 files), plus the 8 other files on the Task 3.2 flag list (`grep -ln "pi_web_api\|external-production-reports\|attribute-mappings\|kind: 'feeds'\|_json'" test/integration`; chunks 10–11). Files the plan creates later (`mqtt-gateway-*`, `legacy-intake-off`, `mqtt-feed-monitor`, `raw-retention`, `actuals-sample-horizon`) do not exist yet.

| # | Files (`test/integration/`) | Result | Suites | Tests | Time |
|---|---|---|---|---|---|
| 01 | migrations api-contract source-authority-maker-checker | **fail** (hook timeout) | 3 (1 failed) | 19 (4 failed) | 789s |
| 02 | intake-api intake-core intake-jobs intake-pi-pipeline | pass | 4 (0 failed) | 26 (0 failed) | 730s |
| 03 | intake-replay connections-feed data-retention | pass | 3 (0 failed) | 11 (0 failed) | 292s |
| 04 | declared-accounting declared-reconciliation actuals-role-scope actuals-running-split | pass | 4 (0 failed) | 31 (0 failed) | 973s |
| 05 | mqtt-adapter mqtt-adapter-auth mqtt-feeds mqtt-persist-before-ack-spike | **fail** (no broker) | 4 (3 failed) | 34 (14 failed) | 325s |
| 06 | mqtt-state-signal mqtt-subscriber-burst mqtt-subscriber-e2e mqtt-subscriber-lifecycle | **fail** (no broker) | 4 (3 failed) | 15 (13 failed) | 476s |
| 07 | mqtt-subscriber-recovery mqtt-subscriber-redelivery pi-certified-connection | **fail** (no broker) | 3 (2 failed) | 11 (6 failed) | 259s |
| 08 | pi-certified-deletes pi-certified-frames pi-certified-paging pi-real-shape | pass | 4 (0 failed) | 15 (0 failed) | 494s |
| 09 | pi-signal-updates pi-signals | pass | 2 (0 failed) | 11 (0 failed) | 343s |
| 10 | external-report-source-figures integration-console periods-adjustments periods-scope | pass | 4 (0 failed) | 34 (0 failed) | 991s |
| 11 | restatement-source-status security-limits signals-crosswalk typed-attribute-mapping | **fail** (hook timeout) | 4 (1 failed) | 13 (1 failed) | 1121s |
| 12 | source-authority-maker-checker (alone, re-run of 01) | pass | 1 (0 failed) | 4 (0 failed) | 204s |
| 13 | signals-crosswalk (alone, re-run of 11) | **fail** (hook timeout) | 1 (1 failed) | 1 (1 failed) | 322s |

Chunk 08 started twice before the run shown: the first attempt was stopped by hand, and the second overlapped a stray chunk-09 run on `proact_p3_test` for about two minutes. Both were discarded; 08 to 13 then ran one at a time.

### P3 start: failures not in the green-start list

**No code regression found.** Every failure is an environment failure (no broker, with its teardown follow-on in `support/mqtt-subscriber-world.ts`, see below) or a `beforeAll` timeout at 300 s; one of the timeouts (`signals-crosswalk`) also failed alone and stays unclassified.

**Hook timeouts.** `beforeAll` (schema reset + all migrations) ran out at 300 s while the P2 lane was migrating on the same container:

| File | Test | First error line | Alone |
|---|---|---|---|
| `source-authority-maker-checker.int-spec.ts` | source authority maker-checker (owner, 15 Oct 2026) › a draft is not in force; only production accounting other than the author approves it | thrown: "Exceeded timeout of 300000 ms for a hook. | pass (chunk 12, 4 of 4) |
| `source-authority-maker-checker.int-spec.ts` | source authority maker-checker (owner, 15 Oct 2026) › a rejection records the reason and keeps the version in force | thrown: "Exceeded timeout of 300000 ms for a hook. | pass (chunk 12, 4 of 4) |
| `source-authority-maker-checker.int-spec.ts` | source authority maker-checker (owner, 15 Oct 2026) › the next approved version of the unit ends the one before it | thrown: "Exceeded timeout of 300000 ms for a hook. | pass (chunk 12, 4 of 4) |
| `source-authority-maker-checker.int-spec.ts` | source authority maker-checker (owner, 15 Oct 2026) › a plant-wide draft is listed with the unit and approved by plant-wide production accounting | thrown: "Exceeded timeout of 300000 ms for a hook. | pass (chunk 12, 4 of 4) |
| `signals-crosswalk.int-spec.ts` | SignalsAndSamples crosswalk from historian_tags › seeds exactly the tag bound to one unit, as an unconfigured signal | thrown: "Exceeded timeout of 300000 ms for a hook. | **fail** again, same first error line (chunk 13): unclassified (not in green-start run) |

`signals-crosswalk` (on the Task 3.2 flag list): its `beforeAll` applies all 155 migrations, undoes them back to `SignalsAndSamples1792102400000` (the 10th) and applies them again, about three times the migration work of an ordinary file (about 2.7 min per pass at green start), so it may time out on this machine whatever the code. Task 3.2 re-runs it on an idle container, or on `6734965f` beside its change, before counting it.

**No broker (environment; unclassified, not in green-start run).** 31 tests in 7 files (4 + 8 + 6 + 5 + 2 + 3 + 3), plus 7 suite-level failures in 6 of those files (rows "(suite)"); the two `mqtt-adapter` broker tests are already on the green-start list and failed the same way. Every test-level failure refuses at connect (`ECONNREFUSED` on 1884, 1885 or 8885, or the adapter's `Broker unreachable: …`). The suite-level failures are not all connect refusals: the two in `mqtt-persist-before-ack-spike` are (`AggregateError`), but the five in `mqtt-subscriber-e2e`, `-lifecycle`, `-burst`, `-redelivery` and `-recovery` are a null dereference in teardown: `MqttSubscriberWorld.stop` (`support/mqtt-subscriber-world.ts:103:26`) calls `this.publisher.endAsync()` on a publisher that never connected and throws before `this.app?.close()` and `this.harness.stop()`, so that file's Nest app and harness stay running for the rest of the `--runInBand` chunk. Re-running them on the green-start commit cannot classify them without a broker either; the broker re-run is in "P3 start — with broker" below.

| File | Test | First error line |
|---|---|---|
| `mqtt-persist-before-ack-spike.int-spec.ts` | [SPIKE MQ04] mqtt.js handleMessage delays PUBACK (protocolVersion 5) › redelivers exactly the messages whose callback never ran | AggregateError: — Errors contained in AggregateError: — connect ECONNREFUSED ::1:1884 — connect ECONNREFUSED 127.0.0.1:1884 |
| `mqtt-persist-before-ack-spike.int-spec.ts` | [SPIKE MQ04] mqtt.js handleMessage delays PUBACK (protocolVersion 5) › caveat: a callback held longer than 1.5 x keepalive makes the client drop the connection | AggregateError: — Errors contained in AggregateError: — connect ECONNREFUSED ::1:1884 — connect ECONNREFUSED 127.0.0.1:1884 |
| `mqtt-persist-before-ack-spike.int-spec.ts` | [SPIKE MQ04] mqtt.js handleMessage delays PUBACK (protocolVersion 4) › redelivers exactly the messages whose callback never ran | AggregateError: — Errors contained in AggregateError: — connect ECONNREFUSED ::1:1884 — connect ECONNREFUSED 127.0.0.1:1884 |
| `mqtt-persist-before-ack-spike.int-spec.ts` | [SPIKE MQ04] mqtt.js handleMessage delays PUBACK (protocolVersion 4) › caveat: a callback held longer than 1.5 x keepalive makes the client drop the connection | AggregateError: — Errors contained in AggregateError: — connect ECONNREFUSED ::1:1884 — connect ECONNREFUSED 127.0.0.1:1884 |
| `mqtt-persist-before-ack-spike.int-spec.ts` | (suite) ● Test suite failed to run (1 of 2) | AggregateError: — Errors contained in AggregateError: — connect ECONNREFUSED ::1:1884 — connect ECONNREFUSED 127.0.0.1:1884 |
| `mqtt-persist-before-ack-spike.int-spec.ts` | (suite) ● Test suite failed to run (2 of 2) | AggregateError: — Errors contained in AggregateError: — connect ECONNREFUSED ::1:1884 — connect ECONNREFUSED 127.0.0.1:1884 |
| `mqtt-adapter-auth.int-spec.ts` | MQTT adapter test() on the authenticated Compose listeners (plan 1.8 step 4) › password listener › connects with the right password | expect(received).toBe(expected) // Object.is equality — Expected: true; Received: false |
| `mqtt-adapter-auth.int-spec.ts` | MQTT adapter test() on the authenticated Compose listeners (plan 1.8 step 4) › password listener › reports a wrong password as FAILED with the broker reason, non-retryable (MQTT protocol 5) | expect(received).toMatch(expected) — Received string: "Broker unreachable: AggregateError" |
| `mqtt-adapter-auth.int-spec.ts` | MQTT adapter test() on the authenticated Compose listeners (plan 1.8 step 4) › password listener › reports a wrong password as FAILED with the broker reason, non-retryable (MQTT protocol 4) | expect(received).toMatch(expected) — Received string: "Broker unreachable: AggregateError" |
| `mqtt-adapter-auth.int-spec.ts` | MQTT adapter test() on the authenticated Compose listeners (plan 1.8 step 4) › password listener › the read-only subscriber user may subscribe but not publish (ACL) | AggregateError: — Errors contained in AggregateError: — connect ECONNREFUSED ::1:1885 — connect ECONNREFUSED 127.0.0.1:1885 |
| `mqtt-adapter-auth.int-spec.ts` | MQTT adapter test() on the authenticated Compose listeners (plan 1.8 step 4) › TLS listener › connects with the CA (tls.mode caPem) | expect(received).toBe(expected) // Object.is equality — Expected: true; Received: false |
| `mqtt-adapter-auth.int-spec.ts` | MQTT adapter test() on the authenticated Compose listeners (plan 1.8 step 4) › TLS listener › fails without the CA (tls.mode system) and points at the SAN / servername / CA settings | expect(received).toMatch(expected) — Received string: "Broker unreachable: AggregateError" |
| `mqtt-adapter-auth.int-spec.ts` | MQTT adapter test() on the authenticated Compose listeners (plan 1.8 step 4) › TLS listener › fails with the CA when tls.servername is not in the SAN (IP broker URL: for a DNS host mqtt.js verifies the host itself) | expect(received).toContain(expected) // indexOf — Received string: "Broker unreachable: Error: connect ECONNREFUSED 127.0.0.1:8885" |
| `mqtt-adapter-auth.int-spec.ts` | MQTT adapter test() on the authenticated Compose listeners (plan 1.8 step 4) › TLS listener › connects without verification in tls.mode insecure (dev only) | expect(received).toBe(expected) // Object.is equality — Expected: true; Received: false |
| `mqtt-subscriber-e2e.int-spec.ts` | MQTT subscriber host end to end (plan 1.8 step 3) › creates one running subscribe job per active connection, never due, and connects with the derived client id | AggregateError: — Errors contained in AggregateError: — connect ECONNREFUSED ::1:1884 — connect ECONNREFUSED 127.0.0.1:1884 |
| `mqtt-subscriber-e2e.int-spec.ts` | MQTT subscriber host end to end (plan 1.8 step 3) › open event → created; end_ts revision → closed; delete → retracted (one event, source MQTT) | AggregateError: — Errors contained in AggregateError: — connect ECONNREFUSED ::1:1884 — connect ECONNREFUSED 127.0.0.1:1884 |
| `mqtt-subscriber-e2e.int-spec.ts` | MQTT subscriber host end to end (plan 1.8 step 3) › parks an unplaceable element as unknown_template and an unresolved reason as a linked unknown_code | AggregateError: — Errors contained in AggregateError: — connect ECONNREFUSED ::1:1884 — connect ECONNREFUSED 127.0.0.1:1884 |
| `mqtt-subscriber-e2e.int-spec.ts` | MQTT subscriber host end to end (plan 1.8 step 3) › stores a measurement for a registered signal and quarantines unknown_signal otherwise | AggregateError: — Errors contained in AggregateError: — connect ECONNREFUSED ::1:1884 — connect ECONNREFUSED 127.0.0.1:1884 |
| `mqtt-subscriber-e2e.int-spec.ts` | MQTT subscriber host end to end (plan 1.8 step 3) › availability ONLINE / OFFLINE updates the source health and publishes SourceHealthChanged, never a stop | AggregateError: — Errors contained in AggregateError: — connect ECONNREFUSED ::1:1884 — connect ECONNREFUSED 127.0.0.1:1884 |
| `mqtt-subscriber-e2e.int-spec.ts` | MQTT subscriber host end to end (plan 1.8 step 3) › GET /v2/ingestion-jobs/:id exposes the live health; the job commands work on subscribe jobs | AggregateError: — Errors contained in AggregateError: — connect ECONNREFUSED ::1:1884 — connect ECONNREFUSED 127.0.0.1:1884 |
| `mqtt-subscriber-e2e.int-spec.ts` | (suite) ● Test suite failed to run | TypeError: Cannot read properties of undefined (reading 'endAsync') — at MqttSubscriberWorld.stop (support/mqtt-subscriber-world.ts:103:26) |
| `mqtt-subscriber-lifecycle.int-spec.ts` | MQTT subscriber: duplicate feeds, job transitions, runner guard (plan 1.8 step 3) › (g) the pull runner never claims a subscribe job, even when it looks due | AggregateError: — Errors contained in AggregateError: — connect ECONNREFUSED ::1:1884 — connect ECONNREFUSED 127.0.0.1:1884 |
| `mqtt-subscriber-lifecycle.int-spec.ts` | MQTT subscriber: duplicate feeds, job transitions, runner guard (plan 1.8 step 3) › (e) a later overlapping connection of the tenant is parked as a duplicate-feed loser; deactivating it retires the subscription | AggregateError: — Errors contained in AggregateError: — connect ECONNREFUSED ::1:1884 — connect ECONNREFUSED 127.0.0.1:1884 |
| `mqtt-subscriber-lifecycle.int-spec.ts` | MQTT subscriber: duplicate feeds, job transitions, runner guard (plan 1.8 step 3) › (f) pause keeps the session (the broker queues), resume drains it, stop drops the session | AggregateError: — Errors contained in AggregateError: — connect ECONNREFUSED ::1:1884 — connect ECONNREFUSED 127.0.0.1:1884 |
| `mqtt-subscriber-lifecycle.int-spec.ts` | MQTT subscriber: duplicate feeds, job transitions, runner guard (plan 1.8 step 3) › (f) drain unsubscribes, finishes the message in flight and stops the job (audited drained) | AggregateError: — Errors contained in AggregateError: — connect ECONNREFUSED ::1:1884 — connect ECONNREFUSED 127.0.0.1:1884 |
| `mqtt-subscriber-lifecycle.int-spec.ts` | MQTT subscriber: duplicate feeds, job transitions, runner guard (plan 1.8 step 3) › a configuration change restarts the client at the new version with the new filters | AggregateError: — Errors contained in AggregateError: — connect ECONNREFUSED ::1:1884 — connect ECONNREFUSED 127.0.0.1:1884 |
| `mqtt-subscriber-lifecycle.int-spec.ts` | (suite) ● Test suite failed to run | TypeError: Cannot read properties of undefined (reading 'endAsync') — at MqttSubscriberWorld.stop (support/mqtt-subscriber-world.ts:103:26) |
| `mqtt-subscriber-burst.int-spec.ts` | MQTT subscriber: a burst-delivered lifecycle materialises every revision (INT-04c) › open → close → attribute update → delete in one burst: one event, four revisions, retracted | AggregateError: — Errors contained in AggregateError: — connect ECONNREFUSED ::1:1884 — connect ECONNREFUSED 127.0.0.1:1884 |
| `mqtt-subscriber-burst.int-spec.ts` | MQTT subscriber: a burst-delivered lifecycle materialises every revision (INT-04c) › open → close in one burst: one closed event with two revisions | AggregateError: — Errors contained in AggregateError: — connect ECONNREFUSED ::1:1884 — connect ECONNREFUSED 127.0.0.1:1884 |
| `mqtt-subscriber-burst.int-spec.ts` | (suite) ● Test suite failed to run | TypeError: Cannot read properties of undefined (reading 'endAsync') — at MqttSubscriberWorld.stop (support/mqtt-subscriber-world.ts:103:26) |
| `mqtt-subscriber-redelivery.int-spec.ts` | MQTT subscriber: durable-before-ack, redelivery and poison messages (plan 1.8 step 3) › (b) a persist failure is not acknowledged: the client disconnects, reconnects and the broker redelivers dup=1; accepted once | AggregateError: — Errors contained in AggregateError: — connect ECONNREFUSED ::1:1884 — connect ECONNREFUSED 127.0.0.1:1884 |
| `mqtt-subscriber-redelivery.int-spec.ts` | MQTT subscriber: durable-before-ack, redelivery and poison messages (plan 1.8 step 3) › (c) a retained re-send is a duplicate and a late older revision is stale: one event, end time kept | AggregateError: — Errors contained in AggregateError: — connect ECONNREFUSED ::1:1884 — connect ECONNREFUSED 127.0.0.1:1884 |
| `mqtt-subscriber-redelivery.int-spec.ts` | MQTT subscriber: durable-before-ack, redelivery and poison messages (plan 1.8 step 3) › (d) poison messages are quarantined with the decode code and acknowledged; the next message still flows | AggregateError: — Errors contained in AggregateError: — connect ECONNREFUSED ::1:1884 — connect ECONNREFUSED 127.0.0.1:1884 |
| `mqtt-subscriber-redelivery.int-spec.ts` | (suite) ● Test suite failed to run | TypeError: Cannot read properties of undefined (reading 'endAsync') — at MqttSubscriberWorld.stop (support/mqtt-subscriber-world.ts:103:26) |
| `mqtt-subscriber-recovery.int-spec.ts` | MQTT subscriber: a failed subscription recovers after the connection is corrected (INT-03d) › a wrong password fails the job at config version 1 and later sweeps leave it failed | AggregateError: — Errors contained in AggregateError: — connect ECONNREFUSED ::1:1884 — connect ECONNREFUSED 127.0.0.1:1884 |
| `mqtt-subscriber-recovery.int-spec.ts` | MQTT subscriber: a failed subscription recovers after the connection is corrected (INT-03d) › correcting the secret (config version 2) restarts the job: running and connected, audited config_changed | AggregateError: — Errors contained in AggregateError: — connect ECONNREFUSED ::1:1884 — connect ECONNREFUSED 127.0.0.1:1884 |
| `mqtt-subscriber-recovery.int-spec.ts` | MQTT subscriber: a failed subscription recovers after the connection is corrected (INT-03d) › a job that fails again at the current version stays failed until an operator starts it | AggregateError: — Errors contained in AggregateError: — connect ECONNREFUSED ::1:1884 — connect ECONNREFUSED 127.0.0.1:1884 |
| `mqtt-subscriber-recovery.int-spec.ts` | (suite) ● Test suite failed to run | TypeError: Cannot read properties of undefined (reading 'endAsync') — at MqttSubscriberWorld.stop (support/mqtt-subscriber-world.ts:103:26) |

`mqtt-subscriber-e2e` and `mqtt-subscriber-redelivery` are Step 4 checks of Tasks 3.7 and 3.5: those steps need the Compose broker (`proact-mqtt-1`, ports 1884/1885/8885) running first, or they cannot show green.

Of the four green-start integration failures only the two `mqtt-adapter` tests are in these files; both failed again, same cause (no broker).

## P3 start — with broker (Task 3.1, first step)

- **Date:** 2026-11-30, runs 21:21–21:49 UTC, on the source of `6f1cfb9f` (Task 3.0; the Task 3.1 change was not yet applied). Branch `fix/foundation-p3-mqtt`, worktree `D:/HMI_Project_Usama/wt/proact-p3`.
- **Broker:** the throwaway `proact-mqtt-test` container with the repository's `docker/mosquitto` configuration and no persistence volume, on the Compose ports `1884` (anonymous), `1885` (password), `8885` (TLS) and `8884` (websocket). The dev broker `proact-mqtt-1` was not started or used.
- **Database and command:** as in "P3 start" (`proact_p3_test` on proact-test-postgres 127.0.0.1:5434, `npx cross-env TEST_DB_HOST=127.0.0.1 TEST_DB_PORT=5434 TEST_DB_USERNAME=postgres TEST_DB_PASSWORD=postgres TEST_DB_NAME=proact_p3_test npx jest <files> --selectProjects integration --runInBand`). The seven broker-dependent files of the "no broker" table plus `mqtt-adapter`, at most three files per chunk, so a Nest app left running by the `MqttSubscriberWorld.stop` teardown bug cannot reach more than its own chunk. proact-test-postgres CPU read about 245 % during B2 (other lanes).

| # | Files (`test/integration/`) | Result | Suites | Tests | Time |
|---|---|---|---|---|---|
| B1 | mqtt-persist-before-ack-spike mqtt-adapter-auth mqtt-adapter | **fail** (hook timeout) | 3 (1 failed) | 29 (8 failed) | 593s |
| B2 | mqtt-subscriber-e2e mqtt-subscriber-lifecycle mqtt-subscriber-burst | pass | 3 (0 failed) | 13 (0 failed) | 548s |
| B3 | mqtt-subscriber-redelivery mqtt-subscriber-recovery | **fail** (out of shared memory) | 2 (1 failed) | 6 (3 failed) | 177s |
| B4 | mqtt-adapter-auth (alone, re-run of B1) | pass | 1 (0 failed) | 8 (0 failed) | 156s |
| B5 | mqtt-subscriber-recovery (alone, re-run of B3) | pass | 1 (0 failed) | 3 (0 failed) | 168s |

Per file with the broker: `mqtt-persist-before-ack-spike` 4 of 4, `mqtt-adapter` 17 of 17 (with the two green-start broker tests), `mqtt-subscriber-e2e` 6 of 6, `mqtt-subscriber-lifecycle` 5 of 5, `mqtt-subscriber-burst` 2 of 2, `mqtt-subscriber-redelivery` 3 of 3, `mqtt-adapter-auth` 8 of 8 alone, `mqtt-subscriber-recovery` 3 of 3 alone.

**Result:** once a broker listens, all 31 tests of the "no broker" table and the two green-start `mqtt-adapter` broker tests pass, and its 7 suite-level failures do not recur (apart from the B3 load case below): they were environment failures, none is a code failure. The two chunk failures are load failures in `beforeAll` (schema reset or migrations while other lanes used the container) and pass alone, so they are not counted:

| File | Test | First error line | Alone |
|---|---|---|---|
| `mqtt-adapter-auth.int-spec.ts` | MQTT adapter test() on the authenticated Compose listeners (plan 1.8 step 4) › password listener › connects with the right password | thrown: "Exceeded timeout of 300000 ms for a hook. (second entry: QueryFailedError: relation "integration_connections" does not exist) | pass (B4, 8 of 8) |
| `mqtt-adapter-auth.int-spec.ts` | MQTT adapter test() on the authenticated Compose listeners (plan 1.8 step 4) › password listener › reports a wrong password as FAILED with the broker reason, non-retryable (MQTT protocol 5) | thrown: "Exceeded timeout of 300000 ms for a hook. (second entry: QueryFailedError: relation "integration_connections" does not exist) | pass (B4, 8 of 8) |
| `mqtt-adapter-auth.int-spec.ts` | MQTT adapter test() on the authenticated Compose listeners (plan 1.8 step 4) › password listener › reports a wrong password as FAILED with the broker reason, non-retryable (MQTT protocol 4) | thrown: "Exceeded timeout of 300000 ms for a hook. (second entry: QueryFailedError: relation "integration_connections" does not exist) | pass (B4, 8 of 8) |
| `mqtt-adapter-auth.int-spec.ts` | MQTT adapter test() on the authenticated Compose listeners (plan 1.8 step 4) › password listener › the read-only subscriber user may subscribe but not publish (ACL) | thrown: "Exceeded timeout of 300000 ms for a hook. (second entry: QueryFailedError: relation "integration_connections" does not exist) | pass (B4, 8 of 8) |
| `mqtt-adapter-auth.int-spec.ts` | MQTT adapter test() on the authenticated Compose listeners (plan 1.8 step 4) › TLS listener › connects with the CA (tls.mode caPem) | thrown: "Exceeded timeout of 300000 ms for a hook. (second entry: QueryFailedError: relation "integration_connections" does not exist) | pass (B4, 8 of 8) |
| `mqtt-adapter-auth.int-spec.ts` | MQTT adapter test() on the authenticated Compose listeners (plan 1.8 step 4) › TLS listener › fails without the CA (tls.mode system) and points at the SAN / servername / CA settings | thrown: "Exceeded timeout of 300000 ms for a hook. (second entry: QueryFailedError: relation "integration_connections" does not exist) | pass (B4, 8 of 8) |
| `mqtt-adapter-auth.int-spec.ts` | MQTT adapter test() on the authenticated Compose listeners (plan 1.8 step 4) › TLS listener › fails with the CA when tls.servername is not in the SAN (IP broker URL: for a DNS host mqtt.js verifies the host itself) | thrown: "Exceeded timeout of 300000 ms for a hook. (second entry: QueryFailedError: relation "integration_connections" does not exist) | pass (B4, 8 of 8) |
| `mqtt-adapter-auth.int-spec.ts` | MQTT adapter test() on the authenticated Compose listeners (plan 1.8 step 4) › TLS listener › connects without verification in tls.mode insecure (dev only) | thrown: "Exceeded timeout of 300000 ms for a hook. (second entry: QueryFailedError: relation "integration_connections" does not exist) | pass (B4, 8 of 8) |
| `mqtt-subscriber-recovery.int-spec.ts` | MQTT subscriber: a failed subscription recovers after the connection is corrected (INT-03d) › a wrong password fails the job at config version 1 and later sweeps leave it failed | QueryFailedError: out of shared memory — at IntegrationHarness.resetSchema (harness.ts:123:5) | pass (B5, 3 of 3) |
| `mqtt-subscriber-recovery.int-spec.ts` | MQTT subscriber: a failed subscription recovers after the connection is corrected (INT-03d) › correcting the secret (config version 2) restarts the job: running and connected, audited config_changed | QueryFailedError: out of shared memory — at IntegrationHarness.resetSchema (harness.ts:123:5) | pass (B5, 3 of 3) |
| `mqtt-subscriber-recovery.int-spec.ts` | MQTT subscriber: a failed subscription recovers after the connection is corrected (INT-03d) › a job that fails again at the current version stays failed until an operator starts it | QueryFailedError: out of shared memory — at IntegrationHarness.resetSchema (harness.ts:123:5) | pass (B5, 3 of 3) |
| `mqtt-subscriber-recovery.int-spec.ts` | (suite) ● Test suite failed to run | TypeError: Cannot read properties of undefined (reading 'endAsync') — at MqttSubscriberWorld.stop (support/mqtt-subscriber-world.ts:103:26) | pass (B5) |

The B3 suite row shows the teardown bug once more: when `beforeAll` fails before the publisher connects, `MqttSubscriberWorld.stop` throws on `this.publisher.endAsync()` and never reaches `this.app?.close()` / `this.harness.stop()`. It was not fixed in Task 3.1 (no Step 4 run was blocked by it); it only shows after an earlier `beforeAll` failure.

**Start state for Task 3.1:** with the broker running, every broker-dependent file is green; the remaining unclassified start failure is `signals-crosswalk` (hook timeout, "P3 start").

## e2e to update in 3.11 (P3, from Task 3.2)

Task 3.2 switches PI Web API, external reports, attribute mappings and the five legacy MQTT profile kinds off by default (`LEGACY_INTAKE_ENABLED=false`). With the default, the console hides the PI source type and the "Source mappings" tab, `external-production-reports*` / `attribute-mappings*` / `field-catalog` answer 404 `LEGACY_INTAKE_OFF`, saving a legacy MQTT profile is 422 `INVALID_ENDPOINT_CONFIG` (problem `PROFILE_KIND_SWITCHED_OFF`), and the subscriber host parks every stored legacy-kind connection (`legacy_profile_switched_off`, "Parked: legacy profile switched off"). The e2e specs below were not run or edited in 3.2 (owner-gated); each needs the change named, or a stack started with `LEGACY_INTAKE_ENABLED=true` until Phase 8 deletes the path.

| File:line | Why it fails with the flag off | Change needed |
|---|---|---|
| `e2e/integration-console-ux06.spec.ts:78` | clicks `source-type-pi_web_api`, which is not rendered; the whole UX06 journey (configure, diagnose, discover, map, jobs, quarantine, replay) is a PI journey | run on a flag-on stack, or rewrite as the gateway journey after 3.10 (PI is deleted in P8) |
| `e2e/personas/integration-02-pi-ux06.spec.ts:57` | same PI wizard click (`source-type-pi_web_api`) | as above |
| `e2e/personas/integration-02-pi-ux06.spec.ts:188` | opens `?tab=mappings` to find the rule bound during the PI journey; the journey cannot run, and the tab link is hidden (the deep link still opens it) | goes with the PI journey above |
| `e2e/personas/integration-01-access.spec.ts:32` | expects the "Source mappings" tab link to be visible; it is hidden | expect only Connections and Quarantine (flag off), or run flag-on |
| `e2e/personas/integration-01-access.spec.ts:84-95` | the wizard saves an MQTT connection with a legacy profile (the default kind / contract template) → 422 `PROFILE_KIND_SWITCHED_OFF`, so `connection-detail` never shows | save a `gateway` profile with the 3.10 wizard |
| `e2e/personas/integration-06-mappings-reports.spec.ts:74` | clicks `tab-mappings`, which is hidden | open `/connectivity?tab=mappings` directly or run flag-on |
| `e2e/personas/integration-06-mappings-reports.spec.ts:99,103` | `POST` / `GET /v2/attribute-mappings` → 404 `LEGACY_INTAKE_OFF` | flag-on, or assert 404 `LEGACY_INTAKE_OFF` |
| `e2e/personas/integration-06-mappings-reports.spec.ts:148,152` | `POST` / `GET /v2/external-production-reports` → 404 `LEGACY_INTAKE_OFF` (INT-10, and the CSV import after it) | flag-on, or assert 404 `LEGACY_INTAKE_OFF` |
| `e2e/mqtt-console.spec.ts:94` (save at :111) | selects `interval_event_json` → save is 422; the `connected` checks at :126 and :138 then have no connection | gateway profile (3.10 wizard) |
| `e2e/personas/integration-03-mqtt-wizard.spec.ts:31` (save at :44) | `createMqtt` selects `interval_event_json` → 422; :97 expects `connected`; INT-03b (:116) and INT-03c (:142) also start with `createMqtt`, so their edit-and-save steps (:128, :158) never run | gateway profile (3.10 wizard) |
| `e2e/personas/integration-04-mqtt-subscription.spec.ts:153-154` | `payloadProfilePatch` on the legacy kind is 422, but with `PROFILE_KIND_SWITCHED_OFF` instead of the value-map problem ("running or stopped") the spec reads | patch a gateway connection, or run flag-on |
| `e2e/personas/integration-04-mqtt-subscription.spec.ts:159` | the stale-`If-Match` check itself still answers 412 (the revision check runs before validation), but the connection the spec works on is the legacy-kind one integration-03 creates, so the spec cannot reach it; :37, :82, :97 and :165 expect `connected` and :123 expects `data-kind interval_event_json` | follow the integration-03 change (gateway connection) |
| `e2e/personas/integration-05-quarantine.spec.ts:47` | expects the persona connection (integration-03's legacy kind) `connected`; it cannot be created, and a stored one is parked | follow the integration-03 change |
| `e2e/personas/manager-5-users-mqtt.spec.ts:118` | expects the demo MQTT connection (a legacy kind) `connected` after resume; it is parked (`data-status parked`) | expect parked with the flag off, or use a gateway connection |
| `e2e/downtime-mqtt-journey.spec.ts:213-227` | HDPE-TRAIN's downtime connection is a legacy `feeds` profile: the host parks it, so the page reads "Parked: legacy profile switched off" instead of "Connected" (:227); :217 and :223 read the job and its topics | move the HDPE connection to the gateway profile (3.10 / 3.11), then expect Connected on it |

Checked and expected to stay green (verify in the 3.11 run):

- `e2e/personas/engineer-refusals.spec.ts:57`: the engineer's `POST /v2/connections` with `pi_web_api` is refused 403 `FORBIDDEN_ROLE` by the role guard, which runs before the source-type check.
- `e2e/personas/integration-01-access.spec.ts:62-72`: the engineer's legacy-kind create is refused 403 `FORBIDDEN_ROLE` by the role guard, before validation.
- `e2e/hdpe-route-surface.spec.ts:30`: only allowlists `attribute-mappings/preview` as a read-only POST; no static route calls a guarded endpoint (the attribute-mapping editor sits on a PI connection's discovery tab, not on a static route).


## P3 exit — Part A (Task 3.11)

- **Date:** 2026-12-07. **Branch:** `fix/foundation-p3-mqtt`, worktree `D:/HMI_Project_Usama/wt/proact-p3`, from `3868f1c9`. **Fix-wave commits:** `08d3574b` (ingestion and gateway health, contract change), `7dd7a0a5` (actuals), `11f3d779` (connectivity, contract text change), `14607dc5` (e2e for the gateway tabs), `b4ca5687` (lint fix in a new spec), `5e3fa52e` (Vitest hygiene fix).
- **Scope of Part A:** the P3 fix wave items 1–23 and the checks below, without Docker. Integration, Playwright, the baseline compare and the role checks were not run (Part B).
- **Engine:** `ACTUALS_ENGINE_VERSION` 2.4.5 → 2.4.6 (items 13–16, one bump).
- **New migrations (each with `down`):** `1795000800000-AttributeMappingEventType`, `1795000900000-OpenQuarantineAndAlertIndexes`, `1795001000000-SignalSummaryLagAndLabel`, `1795001100000-PointIssueResolvedAt`. `1795000600000-RawObservationsDailyPartitions` was edited in place (item 9: indexes before the partition drops). It is new in this branch and has been applied nowhere. No migration that exists on `fix/foundation` was edited.
- **Contract changes:**
  - `08d3574b`:
    - attribute mapping versions take `eventType`;
    - gateway health returns `alertsNextCursor`;
    - new route `GET /v2/connections/:id/gateway-health/alerts`.
  - `11f3d779`: the text of the `POST /v2/signals` description changed.
  - Both commits regenerated `openapi/v2.json` and `src/api/v2/schema.d.ts`.
  - The MQTT payload contract (`contracts/mqtt/1.0`, the in-code schemas, doc 06) is unchanged.

### Part A checks

| # | Command | Result | Counts | Against the green start |
|---|---|---|---|---|
| X1 | `npx eslint "{src,test,scripts}/**/*.ts"` (backend) | **fail** (already failing) | 452 problems: 298 errors, 154 warnings | same 298 errors in the same 39 files as B1 (one new error in `gateway-point-binding.spec.ts` was fixed in `b4ca5687`); 2 fewer warnings |
| X2 | `npx tsc --noEmit -p tsconfig.json` (backend) | pass | 0 errors | — |
| X3 | `npx jest src/domain --selectProjects unit --maxWorkers=2` | pass | 94 suites, 1351 tests | — |
| X4 | `npx jest src/v2 --selectProjects unit --maxWorkers=2` | pass | 104 suites, 485 tests | — |
| X5 | `npx jest src/calendar src/close src/notifications src/periods src/accounting --selectProjects unit --maxWorkers=2` | pass | 26 suites, 176 tests | — |
| X6 | `npx jest src/intake src/integration src/signals --selectProjects unit --maxWorkers=2` | pass | 77 suites, 925 tests | — |
| X7 | `npx jest src/common src/rca-case src/exports src/auth src/config src/database --selectProjects unit --maxWorkers=2` | pass | 67 suites, 386 tests | — |
| X8 | `npx jest <every other src folder> src/app.module src/main src/worker src/realtime.gateway --selectProjects unit --maxWorkers=2` | pass | 66 suites, 446 tests | — |
| X9 | `npx jest scripts --selectProjects unit --maxWorkers=2` | pass | 7 suites, 39 tests | — |
| X10 | `npx jest --selectProjects fixtures --maxWorkers=2` | pass | 35 suites, 475 tests | B10 475 |
| X11 | `npm run lint` (root) | pass | 0 errors, 216 warnings | F1: 222 warnings |
| X12 | `npm run typecheck` (root: app, node, e2e) | pass | 0 errors | — |
| X13 | `npx vitest run src/features/<folder> --maxWorkers=2`, one folder per run (36 folders, working directory `D:\HMI_Project_Usama\wt\proact-p3`) | **fail** (already failing) | 757 files (5 failed), 5532 tests (16 failed); after the rename fix (`5e3fa52e`) 4 files, 15 tests fail | all 15 remaining failures are on the green-start list (F4/F5); see below |
| X14 | `npx vitest run src/api --maxWorkers=2` | pass | 14 files, 91 tests | — |
| X15 | `npx vitest run src/lib --maxWorkers=2` | pass | 6 files, 29 tests | F3 (with src/api): 20 files, 120 tests |
| X16 | `npx vitest run src/test --maxWorkers=2` | pass | 1 file, 3 tests | — |

**About the X3–X9 groups.** The groups together cover all 426 unit suites (`npx jest --selectProjects unit --listTests`). Jest reads each path as a pattern, so `src/rca` in X8 also matches `src/rca-case`, and a few suites ran twice. That is why the groups add up to 441 suites.

**Vitest failures (X13).**

Caused by P3 and fixed:
- `integration-console-hygiene.test.ts > no deleted MQTT profile module is imported` failed because item 21 restored `coverageSummaryText` as `mqtt/model/coverage-text.ts`, a file name on the 3.10 deleted-module list.
- The file was renamed `mqtt/model/state-coverage-summary.ts` (`5e3fa52e`).
- Re-run of `src/features/integration-console`: 30 files, 213 tests, pass. That is 239 at the green start; 3.10 deleted the profile-editor tests.

Already failing (verbatim on the green-start list; not changed by P3):

| Folder | Failing tests |
|---|---|
| `auth` | `navigation-items.test.ts`: 9 tests (every item is still listed, in section order; the seven "a legacy … user in its home plant sees the same menu as before"; every item has its own icon). `page-names.test.ts`: the h1 of /equipment-setup is its menu name. |
| `delegations` | `page61-delegations.test.tsx`: phone rows …; revoke: a reason is required … |
| `pla-analytics` | `pla-analytics-model.test.ts`: falls back to the last 7 days …; U2c: a rolling window key …; the dashboard window rolls with the clock … |

The green start's load-sensitive and time-out failures did not recur:
- `admin`, `downtime-analysis`, `plan-dashboard`, `rca` and `shell` all passed;
- `pla-analytics` failed only its 3 assertion tests.

**Folder filter.** The folder filter had no trailing `/`, so:
- `rca` also ran `rca-knowledge` (90 files);
- `event-hub` also ran `event-hub-v1` (68 files);
- `src/features/login` has no test file.

Those files are counted twice in the totals.

### Item 5: worker metrics are not public

The worker's health and metrics port `:4005` (`/health`, `/metrics`) is not routed publicly:
- `docker-compose.yml` and `deploy/docker-compose.forge.yml` publish no `ports:` for the worker service;
- `docker/nginx/default.conf.template` proxies only `/api` and `/socket.io` (to the backend) and `/piwebapi`.

The port is therefore reachable only inside the Compose network.

### Item 22: checked, not changed

The MQTT connection form already enforces the gateway transport limits:
- `INT_RANGES` in `mqtt-validation.ts` keeps the session expiry at 86400 seconds or more (tested in `mqtt-model.test.ts`);
- `transportBlock` in `mqtt-form.ts` never sends an `availabilityTopic`.

### Owner-visible notes

- **Dev HDPE gateway connection.** A stored gateway connection whose `mqtt.sessionExpirySeconds` is below 86400, or that has an `availabilityTopic`, is parked `config_invalid` by the subscriber host (3.8a). Before the deploy, check the dev HDPE gateway connection. If it is affected, it needs the owner-approved re-save in the console (the connection form writes 86400 and no availability topic). `e2e/personas/hdpe-mqtt-workspace.spec.ts` now expects that connection to be a gateway connection: its tabs are Gateway health, Message types and Code aliases.
- **Source authority body.** Existing tenants keep their stored `source_authority` body (D05: PI event frames primary). The new MQTT default of 3.9 applies only to tenants seeded after it. The schema description now says so (item 19).
- **Signal summary backfill.** About a minute after a worker starts, the one-time `SignalSummaryBackfillJob` writes the signal summaries of every computed period that has none and whose samples are still kept. It creates no runs. A period that is already past the sample horizon without summaries keeps its current run, and its recompute returns the finding `signal_summaries_missing`.
- **Point issues.** Binding a gateway point now marks its issues resolved instead of deleting them. Re-binding an already-bound point to a signal of another unit is refused with 422 `POINT_UNIT_MISMATCH`, and the message names the plant unit.

### Part B

**Pending — test server / owner go.** Part B covers:
- the integration files of the fix wave, one at a time;
- the e2e specs rewritten in item 23 (`mqtt-console`, `personas/integration-03`, `-04`, `-07`, `personas/hdpe-mqtt-workspace`) and the rest of the 3.2 carry list above;
- the baseline compare;
- the role checks.

Integration specs written in Part A and not yet run:
- `actuals-sample-horizon`;
- `mqtt-feed-monitor`;
- `mqtt-gateway-status`;
- `mqtt-gateway-measurement`;
- `raw-retention`;
- `typed-attribute-mapping`.

## P3 exit — Part B integration (Task 3.11)

- **Database and command:** `proact-test-postgres` (127.0.0.1:5434), database `proact_p3_test`; this was the only lane on the server. From `server/pro-act-backend`, one file per command, strictly in sequence:
  `npx cross-env TEST_DB_HOST=127.0.0.1 TEST_DB_PORT=5434 TEST_DB_USERNAME=postgres TEST_DB_PASSWORD=postgres TEST_DB_NAME=proact_p3_test npx jest test/integration/<file> --selectProjects integration --runInBand`.
- **Not used:** `proact-postgres` (:5432), the dev stack, docker compose, `npm run test:int`, `testdb:*`, Playwright, seeding and the baseline.
- **No MQTT broker:** nothing listens on 1884, 1885 or 8885, and the broker may not be started under the Part B rules. The nine broker files run last; a connect refusal there is environmental (as in "P3 start").
- **Scope:** 59 files, from four sources:
  - the "not run" lists of the 3.x reports;
  - the carry lines in progress.md;
  - the new integration cases of 3.11;
  - the specs found by grep on mqtt, gateway, intake/ingestion, quarantine, signals, actuals, periods/slices/summaries, source authority, feed monitor, connectivity and retention; plus `migrations`, `api-contract`, `route-guard-coverage` and `write-access-coverage`.

  Files, in run order: `migrations`, `periods-migration`, `legacy-intake-off`, `intake-core`, `intake-api`, `intake-jobs`, `intake-replay`, `intake-pi-pipeline`, `connections-feed`, `mqtt-feeds`, `mqtt-gateway-codes`, `mqtt-gateway-events`, `mqtt-gateway-measurement`, `mqtt-gateway-ordering`, `mqtt-gateway-status`, `mqtt-gateway-subscriber`, `mqtt-feed-monitor`, `raw-retention`, `data-retention`, `typed-attribute-mapping`, `signals-crosswalk`, `pi-signals`, `pi-signal-updates`, `pi-certified-connection`, `pi-certified-frames`, `pi-certified-paging`, `pi-certified-deletes`, `actuals-sample-horizon`, `actuals-role-scope`, `actuals-running-split`, `periods-actuals`, `periods-adjustments`, `periods-adjustment-guard`, `periods-scope`, `period-settle-recompute`, `period-plan-link`, `m1-vertical-slice`, `accounting-runs`, `declared-accounting`, `declared-reconciliation`, `source-authority-maker-checker`, `policy-commissioning-backdate`, `equipment-readiness`, `unit-state`, `measurement-uncertainty`, `event-span-index`, `approval-inbox`, `api-contract`, `route-guard-coverage`, `write-access-coverage`, `mqtt-state-signal`, `mqtt-adapter`, `mqtt-adapter-auth`, `mqtt-persist-before-ack-spike`, `mqtt-subscriber-e2e`, `mqtt-subscriber-lifecycle`, `mqtt-subscriber-burst`, `mqtt-subscriber-redelivery`, `mqtt-subscriber-recovery`.


### P3 exit — Part B results

**First run:** 59 files, 331 tests. 41 files passed; 18 failed. 285 tests passed, 46 failed.

**Failures caused by P3, fixed** (each file then re-run alone):
- **Code:** `actuals-sample-horizon`, in commit `41a785ea`.
  - The actuals input hash serialised the stored summary columns in the order the object's keys came in. jsonb hands `segments` back in its own key order, so a period past the sample horizon hashed differently from its sample-based run. It made a new run (`reused: false`) where the 3.11 ruling I-2 says the run is kept.
  - The stored columns now enter the hash as key-sorted JSON (`canonicalJson`). A unit case was added (`period-signal-summaries.spec.ts`).
  - The same spec also deleted `measurement_samples` rows, which the immutability trigger refuses. It now drops the sample partitions, as retention does.
- **Specs**, in commit `d1c8dcd8`. These assertions were stale after P3 code changes, or wrong:
  - `mqtt-gateway-events`: 3.5 revision-first ordering.
  - `mqtt-gateway-ordering`: a CANCELLED stop keeps the `end_time` of revision 1.
  - `mqtt-feed-monitor`: it counted connection B's alerts; the aged-out case did not allow for the 20 Nov run raising the 17–19 Nov shifts again.
  - `raw-retention`: revision 3 resolves the earlier conflict.
  - `data-retention`: the irrecoverable cutoff is now the bound of a dropped partition.
  - `typed-attribute-mapping`: v2 validation is 422.
  - `measurement-uncertainty`: engine 2.4.6.
- **Re-run after the hash fix:** `periods-actuals`, `actuals-running-split`, `actuals-role-scope`, `period-settle-recompute`, `m1-vertical-slice`, `accounting-runs` and `measurement-uncertainty`. All green.

**Already failing, recorded, not fixed:**
- `write-access-coverage` › "marks only the reviewed routes @ReadOnlyAllowed()": unexpected `ReportExportsV2Controller.create`. This is on the integration green-start list.
- `mqtt-adapter`: 2 broker tests, "connects with MQTT protocol version 5/4 using a throwaway client id". These are on the green-start list.

**Environment (no MQTT broker):**
- The seven broker files fail with the same counts as the P3-start "no broker" table: `mqtt-adapter-auth` 8, `mqtt-persist-before-ack-spike` 4, `mqtt-subscriber-e2e` 6, `-lifecycle` 5, `-burst` 2, `-redelivery` 3 and `-recovery` 3, 31 tests in all. Every one is `ECONNREFUSED`, and there is the same `MqttSubscriberWorld.stop` teardown dereference.
- `mqtt-gateway-subscriber` (P3 3.3a) also needs the broker: 2 tests fail with `ECONNREFUSED` on 1884, plus the same teardown dereference. It was not in the P3-start table because the file is new in P3. It cannot be classified without a broker.

**After the fixes, without a broker:** every failure left was one already there or environmental: 1 + 2 + 31 + 2 = 36 tests.

**Broker follow-up:**
- **Broker:** broker specs run against the dev broker `proact-mqtt-1` (the Compose `mqtt` service; host ports 1884, 1885, 8885 and 8884; the repository `mosquitto.conf`, passwd, acl and certs), on the owner's instruction.
  - The throwaway `proact-mqtt-test` was used briefly and then stopped by the coordinator. All nine files were re-run, each alone, after `proact-mqtt-1` was healthy.
  - No broker container was started, stopped or created by this lane.
- **Teardown fix:** `MqttSubscriberWorld.stop` ends only a connected publisher and always closes the app and harness (`f2f37340`).
- **Results:** `mqtt-adapter` (17), `mqtt-adapter-auth` (8), `mqtt-persist-before-ack-spike` (4), `mqtt-subscriber-e2e` (6), `-lifecycle` (5), `-burst` (2), `-redelivery` (3), `-recovery` (3) and `mqtt-gateway-subscriber` (2): 50 of 50 pass.
  - The two `mqtt-adapter` green-start broker tests pass with the dev broker.
- **Left failing:** only `write-access-coverage` (1, green-start list).

**Ruling (coordinator, concern 1):** a CANCELLED stop is retracted and keeps its last `end_time`; the content of the cancel message is not applied. The handler and the `mqtt-gateway-ordering` spec stay as they are.

**Per file** (time = wall clock of the single-file command):

| File | First run | Time | Re-run after fixes | Note |
|---|---|---|---|---|
| `migrations` | pass 6 passed, 6 total | 60s | — |  |
| `periods-migration` | pass 3 passed, 3 total | 62s | — |  |
| `legacy-intake-off` | pass 9 passed, 9 total | 34s | — |  |
| `intake-core` | pass 11 passed, 11 total | 12s | — |  |
| `intake-api` | pass 4 passed, 4 total | 16s | — |  |
| `intake-jobs` | pass 7 passed, 7 total | 10s | — |  |
| `intake-replay` | pass 4 passed, 4 total | 18s | — |  |
| `intake-pi-pipeline` | pass 4 passed, 4 total | 14s | — |  |
| `connections-feed` | pass 2 passed, 2 total | 18s | — |  |
| `mqtt-feeds` | pass 6 passed, 6 total | 33s | — |  |
| `mqtt-gateway-codes` | pass 11 passed, 11 total | 27s | — |  |
| `mqtt-gateway-events` | FAIL 1 failed, 7 passed, 8 total | 37s | pass 8 passed, 8 total (21s) | P3 spec stale after 3.5; fixed d1c8dcd8 |
| `mqtt-gateway-measurement` | pass 5 passed, 5 total | 19s | — |  |
| `mqtt-gateway-ordering` | FAIL 1 failed, 5 passed, 6 total | 22s | pass 6 passed, 6 total (39s) | P3 spec: CANCELLED end_time; fixed d1c8dcd8 |
| `mqtt-gateway-status` | pass 5 passed, 5 total | 20s | — |  |
| `mqtt-gateway-subscriber` | FAIL 2 failed, 2 total | 25s | pass 2 passed, 2 total (21s, dev broker proact-mqtt-1) | no broker in the first run; passes with the dev broker |
| `mqtt-feed-monitor` | FAIL 3 failed, 2 passed, 5 total | 23s | pass 5 passed, 5 total (33s) | P3 spec: connection B alerts counted; aged-out case; fixed d1c8dcd8 |
| `raw-retention` | FAIL 1 failed, 2 passed, 3 total | 27s | pass 3 passed, 3 total (22s) | P3 spec: conflict resolved by revision 3; fixed d1c8dcd8 |
| `data-retention` | FAIL 1 failed, 5 passed, 6 total | 15s | pass 6 passed, 6 total (9s) | P3 spec: no raw partition to drop; fixed d1c8dcd8 |
| `typed-attribute-mapping` | FAIL 1 failed, 4 passed, 5 total | 17s | pass 5 passed, 5 total (16s) | P3 spec (3.11): v2 validation is 422; fixed d1c8dcd8 |
| `signals-crosswalk` | pass 1 passed, 1 total | 29s | — |  |
| `pi-signals` | pass 7 passed, 7 total | 30s | — |  |
| `pi-signal-updates` | pass 4 passed, 4 total | 22s | — |  |
| `pi-certified-connection` | pass 5 passed, 5 total | 12s | — |  |
| `pi-certified-frames` | pass 5 passed, 5 total | 13s | — |  |
| `pi-certified-paging` | pass 3 passed, 3 total | 24s | — |  |
| `pi-certified-deletes` | pass 3 passed, 3 total | 31s | — |  |
| `actuals-sample-horizon` | FAIL 1 failed, 1 total | 23s | FAIL 1 failed, 1 total (29s); pass 1 passed, 1 total (19s) | P3 code: hash key order (41a785ea) + spec DELETE on immutable samples |
| `actuals-role-scope` | pass 14 passed, 14 total | 28s | pass 14 passed, 14 total (55s) |  |
| `actuals-running-split` | pass 1 passed, 1 total | 32s | pass 1 passed, 1 total (17s) |  |
| `periods-actuals` | pass 10 passed, 10 total | 21s | pass 10 passed, 10 total (20s) |  |
| `periods-adjustments` | pass 11 passed, 11 total | 20s | — |  |
| `periods-adjustment-guard` | pass 3 passed, 3 total | 17s | — |  |
| `periods-scope` | pass 7 passed, 7 total | 19s | — |  |
| `period-settle-recompute` | pass 1 passed, 1 total | 17s | pass 1 passed, 1 total (27s) |  |
| `period-plan-link` | pass 8 passed, 8 total | 17s | — |  |
| `m1-vertical-slice` | pass 1 passed, 1 total | 17s | pass 1 passed, 1 total (36s) |  |
| `accounting-runs` | pass 11 passed, 11 total | 20s | pass 11 passed, 11 total (27s) |  |
| `declared-accounting` | pass 7 passed, 7 total | 31s | — |  |
| `declared-reconciliation` | pass 9 passed, 9 total | 24s | — |  |
| `source-authority-maker-checker` | pass 4 passed, 4 total | 17s | — |  |
| `policy-commissioning-backdate` | pass 3 passed, 3 total | 16s | — |  |
| `equipment-readiness` | pass 9 passed, 9 total | 18s | — |  |
| `unit-state` | pass 4 passed, 4 total | 27s | — |  |
| `measurement-uncertainty` | FAIL 1 failed, 6 passed, 7 total | 29s | pass 7 passed, 7 total (25s); pass 7 passed, 7 total (22s) | P3 spec: engine version 2.4.6; fixed d1c8dcd8 |
| `event-span-index` | pass 3 passed, 3 total | 14s | — |  |
| `approval-inbox` | pass 11 passed, 11 total | 22s | — |  |
| `api-contract` | pass 9 passed, 9 total | 20s | — |  |
| `route-guard-coverage` | pass 4 passed, 4 total | 16s | — |  |
| `write-access-coverage` | FAIL 1 failed, 2 passed, 3 total | 19s | — | already failing (green-start list) |
| `mqtt-state-signal` | pass 2 passed, 2 total | 17s | — |  |
| `mqtt-adapter` | FAIL 2 failed, 15 passed, 17 total | 17s | pass 17 passed, 17 total (18s, dev broker proact-mqtt-1) | green-start broker tests pass with the dev broker |
| `mqtt-adapter-auth` | FAIL 8 failed, 8 total | 20s | pass 8 passed, 8 total (20s, dev broker proact-mqtt-1) | no broker in the first run; passes with the dev broker |
| `mqtt-persist-before-ack-spike` | FAIL 4 failed, 4 total | 6s | pass 4 passed, 4 total (21s, dev broker proact-mqtt-1) | no broker in the first run; passes with the dev broker |
| `mqtt-subscriber-e2e` | FAIL 6 failed, 6 total | 25s | pass 6 passed, 6 total (23s, dev broker proact-mqtt-1) | no broker in the first run; passes with the dev broker |
| `mqtt-subscriber-lifecycle` | FAIL 5 failed, 5 total | 24s | pass 5 passed, 5 total (23s, dev broker proact-mqtt-1) | no broker in the first run; passes with the dev broker |
| `mqtt-subscriber-burst` | FAIL 2 failed, 2 total | 27s | pass 2 passed, 2 total (20s, dev broker proact-mqtt-1) | no broker in the first run; passes with the dev broker |
| `mqtt-subscriber-redelivery` | FAIL 3 failed, 3 total | 32s | pass 3 passed, 3 total (24s, dev broker proact-mqtt-1) | no broker in the first run; passes with the dev broker |
| `mqtt-subscriber-recovery` | FAIL 3 failed, 3 total | 58s | pass 3 passed, 3 total (23s, dev broker proact-mqtt-1) | no broker in the first run; passes with the dev broker |

## P1–P3 e2e (merged)

Run on 7 Dec 2026 against the rebuilt dev stack (frontend :8070, API :4004, DB `proact`, HDPE-TRAIN only; broker proact-mqtt-1), branch `fix/foundation` from `e60de7cd`. Chunks of at most three spec files, `--workers=2`. Report: `.superpowers/sdd/2026-11-29-p0-p1-time-foundation/e2e-p1-p3-report.md`.

### Scope

From the ledgers ("e2e not run" in progress.md and task reports of P1, P2, P3, plus this log's 3.2 carry table and the P2 Step 5 list):

- P1: e2e utils `test-utils/api-helpers.ts`, `finance-world.ts`, `test-fixtures.ts` (via their specs); `personas/masterdata-3-planning`, `support/engineer-world.ts` (1.9 list).
- P2: `finance-valuation`, `personas/manager-4-finance-flags`, `personas/masterdata-4-finance-refusals`, `personas/reliability-rca-case`, `personas/hdpe-settings-operations` (with `support/codes-finance-ui.ts`, `test-utils/finance-users.ts`).
- P3 item 23 (the five rewrites + `support/gateway-world.ts`): `mqtt-console`, `personas/integration-03-mqtt-wizard`, `personas/integration-04-mqtt-subscription`, `personas/integration-07-defect-burst-lifecycle`, `personas/hdpe-mqtt-workspace`.
- P3 3.2 carry: `integration-console-ux06`, `hdpe-route-surface`, `downtime-mqtt-journey`, `personas/integration-01-access`, `-02-pi-ux06`, `-05-quarantine`, `-06-mappings-reports`, `personas/engineer-refusals`, `personas/manager-5-users-mqtt`.

Grep-found (plant day / week / weekend / calendar / month close / backlog; currency / USD / valuation; mqtt / gateway / quarantine), not already listed: `a11y`, `marun-hdpe-tiers-readonly`, `pla-analytics-an02`, `plans-profiles-calendars-plan03`, `pla-declared-mode`, `rca-integration-rca01-03`, and in `personas/`: `engineer-planning`, `hdpe-accounting-operations`, `hdpe-locked-month-readonly`, `hdpe-month-close-workspace`, `manager-1-plans`, `manager-6-analytics`, `viewer-3-allowed-and-boundary`, `masterdata-5-hierarchy-mapping`, `operator-scope-and-roles`, `reliability-refusals`, `viewer-2-refusals`.

Gateway prerequisites: `docker/mosquitto/acl` already gives `proact-sim` readwrite on `proact/#` (the running broker has the same file), so no broker change. `server/pro-act-backend/scripts/mqtt/publish-gateway.ts` exists. The gateway specs also need demo unit `unit100` in Demo Plant.

### Results (7 Dec 2026)

- Ran: `downtime-mqtt-journey`, `marun-hdpe-tiers-readonly`, `pla-declared-mode` (HDPE personas, `MARUN_E2E_PASSWORD`) — final 10/10, 4/4, 5/5 pass. Evidence chunks of the demo specs (`mqtt-console`, `personas/integration-03`, `finance-valuation`, `personas/manager-4`, `personas/hdpe-settings-operations`, `personas/integration-04`) all fail in setup at login (401).
- Phase regressions: none. Spec fixes in `313e3dec`: the HDPE `feeds` connection reads "Parked: legacy profile switched off" (P3 3.2, intended); short date links and "Open stop on …" (pre-existing redesign); Capacity gap shows the declared-plant notice (pre-existing). `pla-declared-mode` failed once under two workers (page stuck loading plants) and passed alone: flake.
- Environment / data gap: the dev DB holds only HDPE-TRAIN and its 14 `@hdpe-train.mpc` users. Every other spec in scope signs in as `manager@acme.com`, `test@example.com` or `*@demo.acme.com` and uses Demo Plant / `unit100`, none of which exist. This covers the five P3 gateway rewrites, all P2 finance specs and P1 `masterdata-3-planning`. No seeding was done (ask-first rule, Marun-only DB). The `hdpe-*-workspace` specs self-skip without the :4006 API.
- Still open: run the gateway and P2 specs on a stack that has the Demo Org seed, or move them onto the HDPE personas.


### Round 2 (2026-12-07): demo organisation seeded into `proact`, blocked specs re-run (P1–P6 e2e)

- **Owner decision (7 Dec).** Seed the demo organisation into `proact` so one database serves every test. HDPE-TRAIN was not touched.
- **Base and backup.** Base `a9439d00` (P6 merged). pg_dump first: `D:/HMI_Project_Usama/backups/proact-pre-p6-2026-12-07.dump`. The P6 migrations applied cleanly, health is OK and admin sign-in returns 200.
- **Seeded (additive):**
  - bootstrap SQL: demo-org and partner-org; Demo Plant, Demo Plant 2 and Partner Plant with the specs' fixed ids, in Asia/Tehran, week start Saturday;
  - `db:seed-demo-users`;
  - `db:seed-demo-personas`: 52 users, 87 scopes, units and products;
  - `db:seed-demo-mqtt -- --demo-plant`: partial, it stops at 404 `LEGACY_INTAKE_OFF`;
  - `db:seed-demo-showcase -- --demo-plant --skip integration`: 180 periods, 731 events, 5 RCA cases, 14 tasks, 30 of 30 days in USD;
  - SQL: an approved source_authority v2 with `primarySource: 'pi_output_ef'` on the 3 demo plants. The v1 body was edited in place first and reverted.
- **Seeder fixes (`7ae9268a`):**
  - the site calendar is published first;
  - no `primary_stale` condition;
  - a coded root cause before closure;
  - the demo source priority is `pi_output_ef`.
- **Specs re-run** (≈ 45 files, chunks of ≤ 3, `--workers=2`):
  - pass after fixes: every P3 gateway spec, every P2 finance spec, masterdata-1..5, the RCA journeys, the planning specs, viewer-1/2, operator, the admin specs, the hdpe-* specs (69 + 14 + 13), a11y 19/19, codes-admin and UX04;
  - full table in `.superpowers/sdd/2026-11-29-p0-p1-time-foundation/e2e-p1-p3-report.md`, "Round 2".
- **Commits:** `3d294d85`, `98c7ad2d`, `1942dbd8`, `7ae9268a`, `cebe650a`, `bb152baf`, `a9b35b62`, `a761d6bd`, `6b6242df`, `77a00845`, `cde3b01c`, `5c370171`, `f7115dbf`, and the product commit `eff8916a` (a11y underline on the candidate cause-event link; frontend rebuilt).
- **Phase regressions: 0.**
  - The P1 rule "the plant owns the time zone" made the e2e worlds out of date: they placed the day at 06:00 UTC. The new `e2e/test-utils/plant-time.ts` places it at 06:00 plant time.
- **Still failing:**
  - redesign, out of date (rewrite): `plan-dashboard-ux05`, `pla-analytics-an02`, `downtime-analysis-an01` (3), `manager-6` AN01 and T24;
  - P3-intended (legacy intake off): `integration-02`, `integration-06`, `integration-console-ux06`;
  - data gap: `viewer-3` A1 (the approved export scope now holds unapproved periods);
  - skipped: the CAL DST case (needs a Europe/Berlin plant);
  - not run: the :4006 `hdpe-*-workspace` specs.
- **Open:**
  - `db:seed-demo-mqtt` and the showcase integration step need a gateway-profile version;
  - RCA case `370e646c…` is stuck from a pre-fix showcase run;
  - the Demo Org plants are now visible in the shared dev stack.

## P6 start (lane D)

Task 6.0 (2026-12-07). Worktree `D:/HMI_Project_Usama/worktrees/p6-config-cleanup`, branch `fix/foundation-p6-config`, created from `39921da7` (P1 Task 1.6).

- **Step 1, P1 state (owner ruling):** P1 has not exited (`git log --oneline fix/foundation | grep "(1.9)"` prints nothing). By owner ruling P6 starts from the Task 1.6 commit; Tasks 1.7–1.9 merge in later. `src/domain/time/plant-clock.ts` and `test/support/dto-validation.ts` exist. The Step 1 jest run is skipped (owner test policy: tests at phase end only).
- **Step 3, lane state:** `git log --oneline fix/foundation | grep -E "\((2\.10|3\.11)\)|\((4\.1|4\.2b), "` prints one line, `11526c7e feat(3.11): security, tenant isolation and performance hardening` (2026-10-11). It is an older plan's task 3.11, committed before the foundation work, not the P3 exit. **P2 (2.10), P3 (3.11) and P4 (4.1, 4.2b) have not merged.** So 6.3b and 6.4d stay gated, and 6.3a calls today's loss-basis function (D-P6-9).
- **Step 4, start delta: deferred to the P6 phase exit** (owner test policy: tests run only at the end of each phase). None of the Step 4 suites ran at the start. At the P6 exit, the backend unit chunks, fixtures, integration chunks and Vitest folders that Step 4 lists run once, and every failure is compared against the green-start lists above ("Green start (P0.4)", "Integration green start (P0.4 addendum)", their "Already failing" lists). A failure on neither list is recorded there verbatim.
- **Steps 5–7, read-only data check: script written, not yet run.** `server/pro-act-backend/scripts/foundation/p6-config-facts.sql` (SELECT only; every table and column checked against the entities and migrations at `39921da7`). Docker Desktop is off; no container was started, and `docs/foundation/p6-config-facts.txt` does not exist yet. The controller runs, from `server/pro-act-backend`, once the owner has started `proact-postgres`:

```bash
docker exec -e PGOPTIONS="-c default_transaction_read_only=on" -i proact-postgres psql -U postgres -d proact -v ON_ERROR_STOP=1 < scripts/foundation/p6-config-facts.sql > ../../docs/foundation/p6-config-facts.txt
```

STOP conditions (Step 7):

| # | Condition | Read from | State |
|---|---|---|---|
| (a) | Any unapproved, unrejected row of `oee_policy`, `reconciliation_tolerance`, `coverage_gate` or `rca_policy`: it resolves today and stops resolving in 6.1a, so the controller hears of it before 6.1a | sections 1 and 1a | **0 rows** (run 7 Dec 2026): nothing to report before 6.1a |
| (b) | Any non-zero `oee_code_id` count on `production_events` or `event_coding`: 6.4d would drop that coding history, so the controller decides before 6.4d | section 7 | **0** (0 oee_codes, 0 coded events): 6.4d drops no history |
| (c) | Missing tenant-wide (tenant, kind) pairs. At 0, Task 6.3a does not create `PolicySeedBackfill` nor its int case, and this log says so (D-P6-4) | sections 2 and 2a | **0 pairs**: Task 6.3a does not create `PolicySeedBackfill` nor its int case (D-P6-4) |
| (d) | Does a deployment set a `NOTIFY_*` override? (N2 promises no reminder change.) If one does, the controller hears of it before 6.6: that deployment's reminders version must carry its values, not `WORK_REMINDER_DEFAULT` | owner | **No override on the VM** (owner, 7 Dec 2026): the reminders version carries `WORK_REMINDER_DEFAULT` |

- **Open owner question (d):** does any deployment (the VM or another) set one of `NOTIFY_DUE_LEAD_DAYS`, `NOTIFY_OVERDUE_ESCALATE_DAYS`, `NOTIFY_UNCODED_AGE_HOURS`, `NOTIFY_UNCODED_ESCALATE_HOURS`, `NOTIFY_LONG_STOP_HOURS`, `NOTIFY_LONG_STOP_ESCALATE_HOURS` or `NOTIFY_LOOKBACK_DAYS` (`src/config/legacy-env-readers.ts`)? The VM backend and worker read their env file (`deploy/docker-compose.forge.yml`, `env_file: ${FORGE_ENV_FILE:-.env}`). No compose file and no `.env.example` names a `NOTIFY_*` key, and `.env` files are never read, so only the owner can answer.

### Task 6.3a (2026-12-07): no writes on GET, draft seeds at plant creation, no code-default fallbacks (C03, C04, C05, N4)

- **`PolicySeedBackfill`: not created.** The 6.0 data check found STOP (c) = 0 missing tenant-wide pairs, so per D-P6-4 neither the migration nor its int case exists. `test/integration/support/migration-steps.ts` (`revertThrough`) is still created for 6.4a–6.7a.
- **Demo seeders get no drafts.** `scripts/seed-demo-users.ts` (raw `pg` client) and `scripts/demo-personas/demo-world.ts` insert tenants directly, so their demo plants get no plant-rule drafts. Every rule-reading route answers 422 POLICY_NOT_APPROVED there until someone drafts and approves the rules. The demo OEE seeder still writes its approved v1 from 1970 (`demo-oee-policy.ts`, isolated). `scripts/bootstrap-admin.ts` drafts the rules when it inserts the tenant.
- New plants (`POST /v2/tenants`, v1 `POST /tenants`, registration with a new plant name) get one draft of each of 8 kinds in the creation transaction: every `accounting_policies` kind except `valuation_basis` (6.3b). Each draft is version 1, plant-wide, carries the template body, takes effect from the creation instant and has no approval.
- Contract change: 422 POLICY_NOT_APPROVED is documented on the rule-reading GETs and on the four N4 routes. Readiness gains the `policy_signoff` check. `CalendarBasisUnitView.policy` is removed (it is hand-written in the frontend and not in the OpenAPI document). `openapi/v2.json` and `schema.d.ts` are regenerated.

## P6 exit (Task 6.8)

### Integration scope (written before the run, 2026-12-07)

On `077d346a` (branch `fix/foundation-p6-config`, template-database harness `c0503d1f`). Database `proact_test` on proact-test-postgres (127.0.0.1:5434); proact-postgres not touched. One file per command, in sequence, from `server/pro-act-backend`: `npx cross-env TEST_DB_HOST=127.0.0.1 TEST_DB_PORT=5434 TEST_DB_USERNAME=postgres TEST_DB_PASSWORD=postgres TEST_DB_NAME=proact_test npx jest test/integration/<file> --selectProjects integration --runInBand`.

**Note:** this branch has P1 up to Task 1.6 only (base `39921da7`); P1 1.7–1.9 (incl. the test fix `0c4dc2cd`) and P2 are not merged. Failures that `0c4dc2cd` fixes on `fix/foundation` are P1-caused, not P6-caused, and are recorded, not fixed.

**Scope (118 files):** the "not run" lists of the 6.0–6.7b and fix-wave B/F reports (incl. the 6.0 Step 4 start-delta list and the 6.3a sweep grep), the "Carry to 6.8" lines of `progress.md` (incl. the 6.7b c2 check of OrgAdmin `POST /v2/tenants` into a foreign organization), every integration spec that `git log 39921da7..HEAD` created or changed (`feature-flags` and `failure-and-loss-libraries` were deleted by 6.7a / 6.4b), and the specs found by name/content grep on policies, plant rules, policy versions, approvals, tolerance, coverage gate, OEE policy, RCA policy/triggers, work reminders, cost/impact codes, valuation rates, units, products, profiles, routes, tenants, display settings, readiness, route-guard coverage, tenant-rls and migrations:

`config-cleanup-migrations`, `migrations`, `test-database-template`, `plant-policies`, `plant-policies-engine`, `policy-seeding`, `equipment-readiness`, `micro-stop-policy`, `transition-allowance-policy`, `policy-commissioning-backdate`, `rca-policies`, `rca-triggers`, `demo-oee-policy`, `measurement-uncertainty`, `super-admin-approval`, `uncertainty-role-scope`, `work-reminder-plant-settings`, `work-reminder-notifications`, `work-item-resolution`, `work-item-role-lost`, `plans-generation`, `plans-ui-reads`, `master-data-v2`, `hierarchy-edit-v2`, `code-libraries`, `declarative-rules`, `plant-flow`, `approved-ledger`, `failure-detail`, `failure-dictionary`, `money-redaction`, `valuation-migration`, `change-proposal-manual`, `route-guard-coverage`, `write-access-coverage`, `write-access`, `request-overhead-budget`, `tenant-display-settings`, `v1-admin-access`, `tenant-rls`, `rls-policy-form`, `tenancy`, `core-tenant-uuid`, `admin-config-v2`, `admin-users-v2`, `admin-users-cross-plant`, `admin-tasks-audit-v2`, `tasks-tenant-binding`, `sites-v2`, `approval-inbox`, `approval-inbox-titles`, `approval-changes`, `approval-decided-changes`, `approval-decided-read`, `approval-decided-states`, `approval-role-scope`, `approval-rule-decisions`, `month-close`, `month-close-declared`, `downtime-calendar-basis`, `day-certification`, `stop-coding-gate`, `stop-events`, `declared-reconciliation`, `reconciliation-sla`, `reconciliation-sla-notifications`, `sla-reminders`, `reconciliation-approval`, `reconciliation-draft-lines`, `reconciliation-exceptions`, `loss-accounting-policy`, `loss-accounting-policy-settings`, `loss-accounting-policy-switch`, `loss-statement`, `accounting-runs`, `bridge-limits`, `pla-reports`, `kpi-results`, `kpi-reports-scope`, `bad-actor-report`, `downtime-drill`, `downtime-unknown-time`, `period-plan-link`, `quality-close-role-scope`, `source-authority-maker-checker`, `source-event-rules`, `rca-d17-triggers`, `rca-d17-cost-trigger`, `rca-settings-codes`, `rca-cases`, `rca-causes`, `rca-closure-independence`, `rca-investigation-depth`, `event-bulk-code`, `unit-impact-rules`, `units-api`, `unit-streams`, `unit-state`, `profiles-api`, `profiles-scope`, `profiles-migration`, `plans-migration`, `accounting-migration`, `periods-migration`, `kpi-migration`, `calendar-migration`, `exports-migration`, `reconciliation-migration`, `plant-weekend-days-migration`, `valuation`, `valuation-rates`, `valuation-backdate`, `valuation-economic`, `valuation-valued-zero`, `valuation-provisional-fx`, `rate-imports`, `signals-crosswalk`, `api-contract`.

### P6 exit — integration (2026-12-07)

**Result:** 118 files and 733 tests, one file per command (about 50 min of test time). On the first run **103 files passed** and **15 failed** (36 tests).
- **6 files failed because of P6.** Each was a P6 spec that had never been run, or a spec whose expectations P6 had made stale. All 6 are fixed in `d8e90c9b` (test only) and pass when re-run alone (10 tests).
- **9 files fail for reasons outside P6** (26 tests). They are recorded below, not fixed.
- **Final:** 109 files pass, 9 files fail. No P6 product code changed.

| # | File (`test/integration/*.int-spec.ts`) | Result | Tests | Time | Note |
|---|---|---|---|---|---|
| 1 | `config-cleanup-migrations` | pass | 9 passed, 9 total | 37s |  |
| 2 | `migrations` | pass | 6 passed, 6 total | 42s |  |
| 3 | `test-database-template` | pass | 12 passed, 12 total | 27s |  |
| 4 | `plant-policies` | fail → **pass** after fix (`d8e90c9b`) | first run 4 failed, 5 passed, 9 total; re-run 9 passed, 9 total | 45s / 32s | P6 spec: Persian months for tenant A (1405-08 → 422 MONTH_KEY_AMBIGUOUS), SLA body `{ sla }`, rejected draft quantities 6 > finance 5, unitId → 422 VALIDATION_FAILED on v2 |
| 5 | `plant-policies-engine` | fail → **pass** after fix (`d8e90c9b`) | first run 1 failed, 3 passed, 4 total; re-run 4 passed, 4 total | 24s / 24s | P6 spec: budget case depended on case 1 having left Extruder1 untouched; now on Poly1 |
| 6 | `policy-seeding` | pass | 6 passed, 6 total | 22s |  |
| 7 | `equipment-readiness` | fail → **pass** after fix (`d8e90c9b`) | first run 2 failed, 9 passed, 11 total; re-run 11 passed, 11 total | 24s / 22s | P6 (6.6): policy_signoff also lists Work reminders |
| 8 | `micro-stop-policy` | pass | 3 passed, 3 total | 21s |  |
| 9 | `transition-allowance-policy` | pass | 2 passed, 2 total | 20s |  |
| 10 | `policy-commissioning-backdate` | pass | 3 passed, 3 total | 21s |  |
| 11 | `rca-policies` | pass | 7 passed, 7 total | 21s |  |
| 12 | `rca-triggers` | pass | 7 passed, 7 total | 22s |  |
| 13 | `demo-oee-policy` | pass | 2 passed, 2 total | 10s |  |
| 14 | `measurement-uncertainty` | fail → **pass** after fix (`d8e90c9b`) | first run 1 failed, 7 passed, 8 total; re-run 8 passed, 8 total | 20s / 17s | P6 spec (6.4c): A3 has an approved profile; the "none" read drafts it |
| 15 | `super-admin-approval` | pass | 8 passed, 8 total | 19s |  |
| 16 | `uncertainty-role-scope` | pass | 6 passed, 6 total | 16s |  |
| 17 | `work-reminder-plant-settings` | pass | 2 passed, 2 total | 16s |  |
| 18 | `work-reminder-notifications` | pass | 6 passed, 6 total | 11s |  |
| 19 | `work-item-resolution` | pass | 8 passed, 8 total | 9s |  |
| 20 | `work-item-role-lost` | pass | 5 passed, 5 total | 10s |  |
| 21 | `plans-generation` | fail → **pass** after fix (`d8e90c9b`) | first run 1 failed, 8 passed, 9 total; re-run 9 passed, 9 total | 19s / 22s | P6 (6.6): MIXED_UOM case used `independent` slices on shared_capacity profiles → CONCURRENT_PRODUCTS_DISABLED |
| 22 | `plans-ui-reads` | pass | 5 passed, 5 total | 21s |  |
| 23 | `master-data-v2` | pass | 10 passed, 10 total | 18s |  |
| 24 | `hierarchy-edit-v2` | pass | 6 passed, 6 total | 16s |  |
| 25 | `code-libraries` | pass | 12 passed, 12 total | 15s |  |
| 26 | `declarative-rules` | pass | 9 passed, 9 total | 18s |  |
| 27 | `plant-flow` | pass | 4 passed, 4 total | 30s |  |
| 28 | `approved-ledger` | pass | 5 passed, 5 total | 72s |  |
| 29 | `failure-detail` | pass | 3 passed, 3 total | 20s |  |
| 30 | `failure-dictionary` | pass | 6 passed, 6 total | 18s |  |
| 31 | `money-redaction` | pass | 5 passed, 5 total | 24s |  |
| 32 | `valuation-migration` | pass | 2 passed, 2 total | 25s |  |
| 33 | `change-proposal-manual` | **fail, not P6** | 5 failed, 5 total | 18s | P1 1.6 (Persian month keys → 422), fixed on fix/foundation in `0c4dc2cd` (not merged here); same counts as P1 first run |
| 34 | `route-guard-coverage` | pass | 4 passed, 4 total | 18s |  |
| 35 | `write-access-coverage` | **fail, not P6** | 1 failed, 2 passed, 3 total | 23s | already failing (integration green start): `ReportExportsV2Controller.create` |
| 36 | `write-access` | **fail, not P6** | 1 failed, 2 passed, 3 total | 17s | not P6: expected READ_ONLY_ROLE, got FORBIDDEN_ROLE; P6 touched no guard; file was among the 190 never run |
| 37 | `request-overhead-budget` | **fail, not P6** | 1 failed, 2 passed, 3 total | 21s | not P6: bootstrap 15 statements > 14; P6 removed one (feature flags); the extra reads are P1 1.5/1.6 (calendar version, tenant week settings) |
| 38 | `tenant-display-settings` | pass | 6 passed, 6 total | 19s |  |
| 39 | `v1-admin-access` | pass | 8 passed, 8 total | 12s |  |
| 40 | `tenant-rls` | pass | 6 passed, 6 total | 18s |  |
| 41 | `rls-policy-form` | pass | 1 passed, 1 total | 11s |  |
| 42 | `tenancy` | **fail, not P6** | 1 failed, 19 passed, 20 total | 17s | P1 1.6 case, fixed on fix/foundation in `0c4dc2cd` (not merged here); same as P1 first run |
| 43 | `core-tenant-uuid` | pass | 6 passed, 6 total | 26s |  |
| 44 | `admin-config-v2` | pass | 7 passed, 7 total | 25s |  |
| 45 | `admin-users-v2` | pass | 10 passed, 10 total | 19s |  |
| 46 | `admin-users-cross-plant` | pass | 9 passed, 9 total | 21s |  |
| 47 | `admin-tasks-audit-v2` | pass | 5 passed, 5 total | 18s |  |
| 48 | `tasks-tenant-binding` | pass | 5 passed, 5 total | 10s |  |
| 49 | `sites-v2` | pass | 4 passed, 4 total | 14s |  |
| 50 | `approval-inbox` | pass | 11 passed, 11 total | 26s |  |
| 51 | `approval-inbox-titles` | pass | 3 passed, 3 total | 21s |  |
| 52 | `approval-changes` | pass | 5 passed, 5 total | 27s |  |
| 53 | `approval-decided-changes` | pass | 3 passed, 3 total | 33s |  |
| 54 | `approval-decided-read` | fail → **pass** after fix (`d8e90c9b`) | first run 1 failed, 5 passed, 6 total; re-run 6 passed, 6 total | 23s / 24s | P6: 27 → 34 workflows (7 plant rules); after the P2 merge (FX workflow gone) it is 33 |
| 55 | `approval-decided-states` | pass | 6 passed, 6 total | 37s |  |
| 56 | `approval-role-scope` | pass | 18 passed, 18 total | 34s |  |
| 57 | `approval-rule-decisions` | pass | 3 passed, 3 total | 18s |  |
| 58 | `month-close` | **fail, not P6** | 10 failed, 1 passed, 11 total | 27s | P1 1.6 (Persian month keys → 422), fixed on fix/foundation in `0c4dc2cd` (not merged here); same counts as P1 first run |
| 59 | `month-close-declared` | **fail, not P6** | 4 failed, 4 passed, 8 total | 24s | P1 1.6 (Persian month keys → 422), fixed on fix/foundation in `0c4dc2cd` (not merged here); same counts as P1 first run |
| 60 | `downtime-calendar-basis` | pass | 7 passed, 7 total | 23s |  |
| 61 | `day-certification` | pass | 6 passed, 6 total | 24s |  |
| 62 | `stop-coding-gate` | pass | 6 passed, 6 total | 23s |  |
| 63 | `stop-events` | pass | 13 passed, 13 total | 26s |  |
| 64 | `declared-reconciliation` | pass | 9 passed, 9 total | 29s |  |
| 65 | `reconciliation-sla` | pass | 7 passed, 7 total | 23s |  |
| 66 | `reconciliation-sla-notifications` | pass | 5 passed, 5 total | 28s |  |
| 67 | `sla-reminders` | pass | 4 passed, 4 total | 21s |  |
| 68 | `reconciliation-approval` | pass | 9 passed, 9 total | 30s |  |
| 69 | `reconciliation-draft-lines` | pass | 8 passed, 8 total | 35s |  |
| 70 | `reconciliation-exceptions` | pass | 10 passed, 10 total | 28s |  |
| 71 | `loss-accounting-policy` | pass | 6 passed, 6 total | 24s |  |
| 72 | `loss-accounting-policy-settings` | pass | 4 passed, 4 total | 25s |  |
| 73 | `loss-accounting-policy-switch` | pass | 4 passed, 4 total | 25s |  |
| 74 | `loss-statement` | pass | 8 passed, 8 total | 44s |  |
| 75 | `accounting-runs` | pass | 11 passed, 11 total | 45s |  |
| 76 | `bridge-limits` | pass | 2 passed, 2 total | 25s |  |
| 77 | `pla-reports` | pass | 14 passed, 14 total | 28s |  |
| 78 | `kpi-results` | pass | 13 passed, 13 total | 30s |  |
| 79 | `kpi-reports-scope` | pass | 7 passed, 7 total | 31s |  |
| 80 | `bad-actor-report` | pass | 7 passed, 7 total | 31s |  |
| 81 | `downtime-drill` | pass | 8 passed, 8 total | 27s |  |
| 82 | `downtime-unknown-time` | pass | 4 passed, 4 total | 33s |  |
| 83 | `period-plan-link` | **fail, not P6** | 1 failed, 7 passed, 8 total | 24s | P1 1.6 (Persian month keys → 422), fixed on fix/foundation in `0c4dc2cd` (not merged here); same counts as P1 first run |
| 84 | `quality-close-role-scope` | **fail, not P6** | 2 failed, 9 passed, 11 total | 22s | P1 1.6 (Persian month keys → 422), fixed on fix/foundation in `0c4dc2cd` (not merged here); same counts as P1 first run |
| 85 | `source-authority-maker-checker` | pass | 4 passed, 4 total | 30s |  |
| 86 | `source-event-rules` | pass | 5 passed, 5 total | 32s |  |
| 87 | `rca-d17-triggers` | pass | 5 passed, 5 total | 28s |  |
| 88 | `rca-d17-cost-trigger` | pass | 2 passed, 2 total | 27s |  |
| 89 | `rca-settings-codes` | pass | 1 passed, 1 total | 12s |  |
| 90 | `rca-cases` | pass | 20 passed, 20 total | 27s |  |
| 91 | `rca-causes` | pass | 8 passed, 8 total | 27s |  |
| 92 | `rca-closure-independence` | pass | 4 passed, 4 total | 29s |  |
| 93 | `rca-investigation-depth` | pass | 4 passed, 4 total | 29s |  |
| 94 | `event-bulk-code` | pass | 10 passed, 10 total | 69s |  |
| 95 | `unit-impact-rules` | pass | 4 passed, 4 total | 25s |  |
| 96 | `units-api` | pass | 5 passed, 5 total | 18s |  |
| 97 | `unit-streams` | pass | 3 passed, 3 total | 25s |  |
| 98 | `unit-state` | pass | 4 passed, 4 total | 24s |  |
| 99 | `profiles-api` | pass | 10 passed, 10 total | 19s |  |
| 100 | `profiles-scope` | pass | 2 passed, 2 total | 18s |  |
| 101 | `profiles-migration` | pass | 3 passed, 3 total | 25s |  |
| 102 | `plans-migration` | pass | 4 passed, 4 total | 41s |  |
| 103 | `accounting-migration` | pass | 3 passed, 3 total | 46s |  |
| 104 | `periods-migration` | pass | 3 passed, 3 total | 40s |  |
| 105 | `kpi-migration` | pass | 2 passed, 2 total | 27s |  |
| 106 | `calendar-migration` | pass | 2 passed, 2 total | 24s |  |
| 107 | `exports-migration` | pass | 2 passed, 2 total | 27s |  |
| 108 | `reconciliation-migration` | pass | 2 passed, 2 total | 29s |  |
| 109 | `plant-weekend-days-migration` | pass | 3 passed, 3 total | 13s |  |
| 110 | `valuation` | pass | 9 passed, 9 total | 27s |  |
| 111 | `valuation-rates` | pass | 3 passed, 3 total | 17s |  |
| 112 | `valuation-backdate` | pass | 5 passed, 5 total | 25s |  |
| 113 | `valuation-economic` | pass | 6 passed, 6 total | 24s |  |
| 114 | `valuation-valued-zero` | pass | 3 passed, 3 total | 25s |  |
| 115 | `valuation-provisional-fx` | pass | 5 passed, 5 total | 58s |  |
| 116 | `rate-imports` | pass | 7 passed, 7 total | 52s |  |
| 117 | `signals-crosswalk` | pass | 1 passed, 1 total | 32s |  |
| 118 | `api-contract` | pass | 9 passed, 9 total | 15s |  |

**Failures P6 caused, fixed in `d8e90c9b` (test only):**
- `plant-policies` (4), new in 6.1a and never run before. Four causes:
  - tenant A had to close Persian months, because since Task 1.6 the plant owns the month calendar;
  - the SLA read returns `{ sla: { submitDueAt } }`;
  - the rejected draft used quantities day 6, which falls after finance day 5, so the server answered 422 `INVALID_POLICY`;
  - an undeclared `unitId` returns 422 `VALIDATION_FAILED` on `/api/v2`, not 400.
- `plant-policies-engine` (1), from 6.1b: the bridge-limit budget case depended on case 1 having left Extruder1 unchanged. It now runs on Poly1, which gets its own budgeted tolerance.
- `equipment-readiness` (2), from 6.6: `policy_signoff` also lists Work reminders.
- `measurement-uncertainty` (1), from 6.4c: in `ActualsWorld`, A3 has an approved profile. The "none" case now sets that profile to draft for the read. The file has 498 lines, under the 500-line hard stop.
- `plans-generation` (1), from 6.6: the `MIXED_UOM` case posted `independent` slices on `shared_capacity` profiles, so the server answered `CONCURRENT_PRODUCTS_DISABLED`. The case now uses `shared` slices.
- `approval-decided-read` (1): 27 workflows became 34, adding the 7 plant-rule workflows. **Merge note:** P2's `dba10a90` sets 26 (the FX workflow is gone), so after the merge the value is **33**.

**Failures outside P6 (recorded verbatim):**

| File | Test | First error line | Why not P6 |
|---|---|---|---|
| `change-proposal-manual` (5) | all 5, e.g. "an open month refuses a manual proposal (409 MONTH_OPEN: revise directly)" | expected 200 "OK", got 422 "Unprocessable Entity" | P1 1.6 (Solar Hijri keys on a Gregorian plant); fixed on `fix/foundation` in `0c4dc2cd`, which is not merged into this branch; same counts as P1's first run |
| `month-close` (10) | e.g. "reads an untouched Solar Hijri month: open, working-day deadlines, prerequisites unmet; no row written" | expected 200 "OK", got 422 "Unprocessable Entity" | as above |
| `month-close-declared` (4) | e.g. "37.6: counts every declared-run period beside the planned unit’s, and names the ones without an OT target" | expected 200 "OK", got 422 "Unprocessable Entity" | as above |
| `period-plan-link` (1) | month close Periods (37.2): the declared period’s row carries its unit’s plan; planned rows keep theirs | expected 200 "OK", got 422 "Unprocessable Entity" | as above |
| `quality-close-role-scope` (2) | "a policy reviewer role limited to one unit cannot be borrowed by a tenant-wide finance role"; "genuine plant-wide management and independent finance roles still close and lock an empty month" | expect(received).toMatchObject(expected); expected 200 "OK", got 422 "Unprocessable Entity" | as above |
| `tenancy` (1) | register is admin-only › a new plant needs its week settings; joining an existing plant needs neither (Task 1.6) | expected 400 "Bad Request", got 201 "Created" | P1 1.6 case, fixed in `0c4dc2cd` (not merged here) |
| `write-access-coverage` (1) | marks only the reviewed routes @ReadOnlyAllowed() | expect(received).toEqual(expected) // deep equality — +   "ReportExportsV2Controller.create", | integration green start "Already failing" |
| `write-access` (1) | lets a viewer read but refuses creates and edits with 403 READ_ONLY_ROLE | expect(received).toBe(expected) // Object.is equality — Expected: "READ_ONLY_ROLE"; Received: "FORBIDDEN_ROLE" | never run before (one of the 190); P6 changed no guard and no guard order |
| `request-overhead-budget` (1) | GET /api/v2/session/bootstrap runs at most 14 statements | /api/v2/session/bootstrap: 15 statements > budget 14 | never run since P1 1.5/1.6, which added the calendar-version and tenant week-setting reads; P6 removed one statement (feature flags) |

**Other checks:**
- 6.7b c2: `hierarchy-edit-v2` "an organization administrator creates no plant in another organization (403 ORGANIZATION_NOT_ALLOWED, 6.7b c2)" passes.
- 6.7b c3: `v1-admin-access` and `tenant-display-settings` pass.
- Migration round trips pass: `config-cleanup-migrations` (9 tests) and `migrations` (6 tests, no pending schema change).
- MQTT specs were not in scope, so the broker was not used.
- tsc: 0 errors. ESLint on the 6 touched specs: clean.

### P6 exit — merged tree (2026-12-07)

- **Branch:** `fix/foundation-p6-config` after merging `fix/foundation` at `84d365b6` (P1 + P2 + P3). **Commits:** merge `3ae5025c`; Task 6.3b `60c28869`; merge-check fixes `f4a7ae1d`; integration fixes `0c241100`.
- **Merge rules applied:** P1 wins time and the plant clock; P2 wins currency (USD only; the cost-code "Cost per hour" form uses `REPORTING_CURRENCY`); P3 wins ingestion and the gateway; P6 wins config and policies. No migration timestamp clash (the duplicate `1794240600000` predates both sides). Only P2 bumped engines (VALUATION 2.9.0, ACTUALS 2.4.6), so there was no extra bump. `approval-decided-read` = 33. `plant-policies` calls `env.persianMonths()`. OpenAPI and `schema.d.ts` were regenerated.

| # | Check | Result | Counts |
|---|---|---|---|
| M1 | backend `npx tsc --noEmit -p tsconfig.json` | pass | 0 errors |
| M2 | root `npm run typecheck` | pass | 0 errors |
| M3 | root `npm run lint` | pass | 0 errors, 216 warnings |
| M4 | backend `npx eslint "{src,test,scripts}/**/*.ts"` | fail (already failing, B1) | 296 errors, 154 warnings; baseline 298 |
| M5 | backend Jest unit, once, `--maxWorkers=2` | pass after fix | 492 suites, 4017 tests; 1 failure (`event-field-catalog.spec`: the contract said "Impact code") fixed in `f4a7ae1d`; the file re-run alone: 11 of 11 |
| M6 | backend Jest fixtures | pass | 34 suites, 468 tests |
| M7 | Vitest, all, once, from `D:\`, `--maxWorkers=2` | fail (green start only after fixes) | 797 files (12 failed), 5774 tests (34 failed); after `f4a7ae1d`: only the 15 green-start F4 assertion tests fail |
| M8 | integration, 54 files, one per command (`proact_test`, dev broker 1884/1885/8885) | pass after fixes | first pass 41 of 54 files, 302 passed / 57 failed; the 13 failing files re-run alone after `0c241100`: 13 of 13 pass (86 tests) |

**Vitest failures (M7).** The fixes are in `f4a7ae1d` and the folders were re-run (settings + admin: 23 files / 156 tests; plant-policies, codes-admin, lib/dates and config-cleanup-hygiene pass):
- P6 rule cards crashed on test stubs that do not answer `policy-versions/current` (6.3a shape `{ inForce, drafts }`). This broke `page62-plant-settings` (11), `admin-panel-cleanup` (2), `administration-routing` (1) and `page62-admin-panel` (1). The stubs now answer it, and page 62 expects the seventh rule card (Work reminders).
- `raw-formatting`: P6 `policy-body.ts` and `use-policy-facts.ts` used `toFixed`. They now use `roundTo`.
- `config-cleanup-hygiene`: the 6.8 fix-wave cost-per-hour helpers matched `/costPerHour/`. They are renamed `hourlyRate*`.
- `charts-ignore-branding` and `plant-clock-hygiene` failed only under load and pass alone.
- Still failing, all green start (F4): `navigation-items` 9, `page-names` 1, `page61-delegations` 2, `pla-analytics-model` 3.

**Integration failures (M8), causes:**
- **Merge (P6 × P3)**, in `change-proposal-manual`, `month-close`, `plant-policies`, `valuation`, `valuation-backdate`, `valuation-valued-zero`, `accounting-runs`, `bad-actor-report`, `rca-d17-cost-trigger`, `usd-only-data` and `usd-only-checks`.
  - The cause: P6 6.3a seeds every world with an approved `source_authority` v1 from `SOURCE_AUTHORITY_DEFAULT`, and P3 3.9 made that default MQTT-only with no fallback. As a result, `ActualsWorld`'s insert-if-absent pin of the pre-MQTT body was skipped.
  - The effect: manual output events gave no actuals. Good output was null, the reconciliation gap was null, a draft-lines save returned 500 `[DecimalError] Invalid argument: null`, and submit returned 422.
  - The fix: the world now overwrites the template row with the pinned body.
- **P1 × P3, already on `fix/foundation`:** `mqtt-gateway-subscriber` (2). The event world has had a plant zone (UTC) since P1 1.4, so "waits for the plant time zone" never saw a missing zone. The case now clears the zone first.
- **Self-inflicted:** `period-plan-link` (8) failed with `duplicate key value violates unique constraint "pg_database_datname_index"` (template clone). A diagnostic jest run overlapped the scope run. Re-run alone: 8 of 8 pass.
- **`write-access` and `request-overhead-budget`.**
  - `write-access`: the cause is `dd04dd24` (19 Oct 2026, QA audit Q3, before the foundation work). It added `@Roles(...EVENT_WRITERS)` to event writes, so RolesGuard refuses a viewer with `FORBIDDEN_ROLE` before WriteAccessGuard runs. The 403 is correct. The spec now expects `FORBIDDEN_ROLE`.
  - `request-overhead-budget`: bootstrap's budget goes from 14 to 15 for the plant-clock sites read (P1 1.4 `4d824264`, 1.5 `33531f8f`), less the feature-flags read P6 removed. Both pass.
- **`write-access-coverage`** passes on the merged tree (3 of 3). It was green-start "already failing".
- **Still failing on the merged tree:** none of the 54 files.

## Phase 4 — start (4.0)

- **Date:** 2026-12-07. **Branch:** `fix/foundation-p4-cadence` from `fix/foundation` `84d365b6` (P0 + P1 + P2 + P3), worktree `D:/HMI_Project_Usama/wt/proact-harness`.
- **Step 1, earlier phases landed (ruling pf 4.0: P3's "P3 exit" subjects count):** `git log --oneline fix/foundation | grep -ci "phase 1 exit\|phase 2 exit\|phase 3 exit\|p3 exit"` → 9 (P1: 2 "phase 1 exit", P2: 3 "phase 2 exit", P3: 4 "P3 exit"); every phase is present. Files present: `src/domain/time/plant-clock.ts`, `src/intake/adapters/mqtt/gateway/handlers/pla-declared.handler.ts`, `src/intake/adapters/mqtt/gateway/monitoring/feed-conditions.ts`, `test/integration/support/gateway-world.ts`, migration `1794800100000-PlantOperationalDateFunction.ts` (`plant_operational_date`).
- **Step 2:** not re-run; `node_modules` (root and backend) were already installed in the worktree. Typecheck in 4.1 confirms them.
- **Step 3, start delta: not run in the lane.** The 7 Dec lane rules allow no folder or full suites, no integration runs and no database access in a lane; the controller runs the start delta at a quiet point (the green-start list stays the reference).
- **Steps 4–5, cadence facts:** `server/pro-act-backend/scripts/foundation/cadence-facts.sql` written (SELECT only): (a) approved `loss_accounting` versions of every tenant with `lossBasis` / `grain` / `accountingUnitId`; (b) published `loss_accounting daily calendar` calendar versions; (c1) periods per unit by the ≥ 23 h rule with first and last `local_date`, (c2) the dates where the rule's result changes; (d) split-shift keys; (e) declared `production_loss` events per unit (window = a period, midpoint date ≠ start date, with a connection); (f) open revisions on ≥ 23 h periods; (g) / (g2) the Step 6 backfill preview. **Not run in the lane** (no database access): `docs/foundation/cadence-facts-2026-11-29.txt` does not exist yet. The controller or owner runs the read-only command in the script header against `proact-postgres` and records the output file.
- **Step 6, backfill preview (D-P4-2, A12):** the rule is query (g) of the script, by `lossBasisForUnit` (`src/periods/loss-accounting-policy.ts:119-128`): a version's `accountingUnitId`; else a unit-scoped version's own unit; else (plant-wide, no `accountingUnitId`) every unit of the tenant with a period on or after `plant_operational_date(tenant, effective_from)`. The per-tenant unit list and counts come from (g) / (g2) when the script runs. No STOP: the 4.2a migration spec pins every form.

## Phase 4 — Task 4.8 (daily-calendar mechanism deleted)

- **Deleted (ruling pf 4.0 list):** `src/v2/loss-accounting/loss-accounting-calendar.service.ts`, `loss-accounting-switch.ts`, `loss-accounting-period-retirement.ts`, `loss-accounting-calendar-apply.spec.ts`, `src/periods/day-grain.ts` + spec, `test/integration/support/legacy-calendar.ts` (`loss-accounting-grain-guard.ts` + spec were already deleted in 4.2b). `src/periods/period-retirement.ts` (4.5) stays: it is the cadence rebuild's retirement, not the daily-calendar one. 23 files changed, 94 insertions, 1007 deletions.
- **Views read `production_periods.grain`:** loss statement rows, production day `isDayGrain` (every period `day`), period summaries and reconciliation `isDayGrain`. The 23 h rule is gone; stored daily periods keep reading as day through the 4.3 backfill.
- **Loss statement:** `data.grain` = `shift` | `day` | `mixed` | null (`window-grain.ts`, every page); the statement page's Per day card shows "Per shift", "Per day" or "Mixed: some periods per shift, some per day".
- **Kept:** `LEGACY_DAILY_CALENDAR_REASON` in `calendar-published-with.ts` reads stored calendar versions that carry the old marker.

## Phase 4 — Task 4.11b (corrected Marun seed and corrected baseline, dev stack)

- **Date:** 2026-12-08. **Base:** `fix/foundation` `d933fdd5` (P4 merged). **Target (ruling 34, owner's 7 Dec standing go):** the dev stack — API :4004, database `proact`, broker `proact-mqtt-1`. No throwaway database or broker was created, so plan Steps 1, 5 (throwaway rerun) and 6 (second go) are answered by the ruling.
- **Backup first:** `D:/HMI_Project_Usama/backups/proact-pre-p4-2026-12-08.dump` (38 MB, `pg_restore -l` lists 1,938 entries).
- **Rebuild:** images built with `docker-compose.devdb.yml` (backend, worker, frontend). The first build failed silently: `scripts/marun-train/test-weeks/schedule.ts` imported `test/fixtures`, which the image does not contain (fixed `6aa71c31`). The 7 P4 migrations, `1795100000000` to `1795450100000`, applied on boot. Health and admin sign-in return 200.
- **Old test data cleared, configuration kept (no tenant reset, ruling review #2):**
  - HDPE-TRAIN's operational rows were deleted from 59 tables in one transaction, with an orphan-FK check: events, periods, revisions, runs, KPI results, inbox and outbox, samples, reconciliations, RCA cases, lots and idempotency keys. That is 446,335 rows on the first pass.
  - Configuration rows (users, master data, codes, calendars, policies, signals, connections) were kept.
  - The 1–14 Nov data from 15 Nov sat on the 00:00 clock. Its approved day periods would have blocked the rebuild.
  - The pass was repeated three times as seeder fixes landed, each before a full re-seed.
- **Supersede gaps fixed (TDD, `scripts/marun-train/**`):**

  | Commit | Fix |
  |---|---|
  | `844012fd` | Product. `requestRows` refused a unit's first shift row (`CADENCE_SAME_GRAIN`: "no row = shift"). A unit with no row is accounted computed, so it could never become declared per shift. |
  | `8dffd336` | An older active connection on `proact/marun/hdpe/*` ("Marun OT feeds (UI e2e)") would double the intake, so it is now switched off. The new state mapping starts after the one in force. |
  | `70af9d51` | The approved plan of the old clock (3 × 224 t) is superseded by a 2 × 336 t version. |
  | `72e0dc9c` | The driver now finds gateway events by their stored id, which carries a `pla:` / `downtime:` prefix. Before, it waited 20 min for nothing. |
  | `56ef25fd` | The 6 Nov 8 t transition off-grade is coded `QUALITY-DOWNGRADE`, a quality loss (DECISIONS 2026-10-14). It was `GRADE-CHANGE`, which has no OEE component, so it went to `unaccounted_classified` and submit was refused with `RESIDUAL_UNEXPLAINED` 8 t. |
  | `b36e1006` | The finished action is owned by leila, so farid can mark it done (`SEPARATION_OF_DUTIES`). |
  | `6ca072f4` | The old authoritative `EXT1-Throughput` signal gets a non-authoritative next version. |
  | `52da7a7d`, `517c5090`, `8c9eeda9` | The source authority in force named the old key `EXT1-Throughput`, so actuals read a signal with no samples: OEE null, `actuals_missing`. It is now superseded from 17 Oct 02:01 with the gateway key `MRN.HDPE.EXT1.FQ1001.TOT`. Also: no retired `primary_stale` condition, and the new version starts after the version in force. |

- **Dev-data actions (owner's standing go):**
  - A stray "Migrated (P4)" day row from 7 Dec was superseded: sara requested shift and reza approved. The old backend had built that day's 00:00 periods before the migration ran.
  - Half-built case A from a failed run and its 4 idempotency replays were deleted before the clean re-seed.
  - The test-weeks publisher must publish as `proact-sim`: the `proact-test` account is read-only and is refused "Not authorized". The runbook is corrected.
- **Final run (clean slate):**
  - `seed-marun-train`: 27/27 checks.
  - `seed-test-weeks --dev-db`: 159 gateway messages; 33 gateway stops and 26 PLA events stored; 12 BAG1 stops; 2 weigher-fault days per day; 20 declared losses coded; 27 stops verified; 26 periods recomputed; 17 submitted; 11 approved; 4 days certified; 2 lots; 4 investigations. No refused move. Actuals queue drained: 116 completed.
- **Step 4 checks (all pass):**
  - **Periods:** every Extruder1 day of 1–14 Nov has Day 02:30Z–14:30Z and Night 14:30Z–02:30Z. 4 and 11 Nov are one `day` period each, 02:30Z → 02:30Z.
  - **Plant day 06:00 everywhere:**
    - the site calendar v2 runs 2 × 12 h from 06:00, effective 17 Oct;
    - the Extruder1 override v3 runs from 06:00, effective 17 Oct;
    - the older override v2 (00:00, from 28 Oct) is still listed as published, but `versionOn` takes the highest version, so v3 governs every date;
    - all 28 Extruder1 instances start at 02:30Z or 14:30Z and last 12 h.
  - **Crews A–D:** each crew works 2 days, then 2 nights, then 4 days off. 1–2 Nov: Day A, Night D. 3–4 Nov: B / A. 5–6 Nov: C / B. 7–8 Nov: D / C. The cycle repeats. No crew is missing.
  - **Planned and declared figures:** planned is 672 t on every day. Declared actual per day, 1–14 Nov: 645.2, 633.533, 638.2, 638.667, 643.334, 637.2, 629.8, 626.066, 619.999, 638.866, 629.334, 654.067, 656.4, 652.2 t (range 620.0–656.4 t).
  - **Revisions:** 10 Nov Night's shortfall is 4 t short of planned − actual, and its identity review item is open. 1–13 Nov are CONFIRMED rev 2; 14 Nov is DETECTED.
  - **Coding:** leila coded every PLA of 1–11 Nov (2–4 reason shares each). 12–14 Nov are uncoded. The `declared_grain_mismatch` items of 4 and 11 Nov are `accepted_source`.
  - **Workflow:** 1–6 Nov approved, 7–9 Nov in review, 10–14 Nov draft. 1–4 Nov certified.
  - **Lots:** T1, transition off-grade 8 t, approved. D1, downgrade 5 t, proposed.
  - **Investigations:** A Closed (1 action done and verified), B Monitoring (2 open actions), C Analysis, D Draft.
  - **Extruder1 OEE is non-null on all 14 days:** 0.9226 (9 Nov) to 0.9768 (13 Nov). Quality is 1 on every day.
- **Known effects (recorded, not fixed):**
  - **6 open restatement proposals** on approved periods: 1, 2 and 3 Nov Day, 4 Nov, 5 Nov Night, 6 Nov Day. Trigger: `loss_event_changed`, from linking the investigations to stops after approval. The figures are equal before and after; only the input hash and run id differ. Category: "fingerprint, figures equal". Not applied (decision 3).
  - **Quality reads 1 on 6 Nov** despite the approved 8 t transition lot. The totaliser rises by the declared actual (4.11a decision), so the off-grade lands in performance (0.979 that day).
  - **`state_coverage` 0** (no state samples): a known limit (DECISIONS 2026-12-08).
- **Baseline:**
  - Exported to `server/pro-act-backend/test/baseline/hdpe-2026-11.json`: 5,692 figures, window 1 Nov 02:30Z → 15 Nov 02:30Z, `dumpFile 'seeded'`.
  - A second export of the same data compares to it with **0 differences**.
  - The seeder-determinism rerun on a throwaway pair (Step 5) was **not run**: no extra database or broker (controller ruling).
  - Diff against `hdpe-2026-11-asis.json`: 2,218 differences (215 keys removed, 605 added, 1,398 changed). The causes are the corrected clock (day windows move from 20:30Z to 02:30Z, so the as-is 31 Oct calendar-basis rows drop out), shift periods replacing day periods (the statement items double), and regenerated test data.
  - Extruder1 statement totals, as-is → corrected: planned 9,408 → 9,408 t; actual 8,909.6 → 8,942.866 t; shortfall 498.4 → 465.134 t; availability 347.7 → 336.0 t; performance 44.6 → 63.8 t; quality 13.0 → 8.0 t; unaccounted 65.1 → 57.333 t.
  - Downtime: Extruder1 total 54,300 → 47,820 s.
  - OEE: null everywhere (`actuals_missing`) → 0.92–0.98.

## Phase 4 — Task 4.12 (phase exit on the dev stack)

- **Date:** 2026-12-08. **Target:** the dev stack (ruling 34, owner's 7 Dec standing go), as in 4.11b. The integration database is reserved for the P5 exit agent (coordinator, 8 Dec), so no int spec ran here.
- **Step 1, partial.** Run here:
  - backend `tsc --noEmit`: clean;
  - `jest scripts/marun-train src/domain/cadence`: 16 suites, 46 tests passed;
  - frontend `npm run typecheck`: clean;
  - Vitest `src/features/settings/cadence`: 9/9 passed.

  Not run: the full lint, jest, Vitest and int sweep. It is listed for the controller to schedule. Backend lint over `scripts/marun-train` shows 2 prettier errors in `publish-production-day.ts` and `repair-closed-case-texts.ts`. Both are from `f1af62c2` (20 Oct), not P4.
- **Step 2, grep check.** Outside migrations, the allowed files and specs, the retired names appear only in two places:
  - the `PUT /v2/loss-accounting` Swagger text, which names `accountingUnitId` as refused (400), and its copy in `src/api/v2/schema.d.ts`;
  - `src/features/ux-kit/errors/messages-accounting.ts`, which still maps the retired `GRAIN_CHANGE_UNSUPPORTED` code; its test asserts that mapping. The server no longer raises the code, so the entry is dead text, left for Phase 8.
- **Step 3/4 (restore the as-is dump, export `asis.p4`, compare): not run.** The dev stack carries the 4.11b data, and no throwaway pair is allowed. The 4.11b comparison of the corrected export with `hdpe-2026-11-asis.json` stands in for it (4.11b entry above).
- **Step 5, e2e** (Playwright, `--workers=2`, at most 3 files per run, against :8070 and :4004):
  - **Totals:** 53 passed, 3 failed, 3 did not run, 11 skipped.
  - **Specs run:** `hdpe-settings-operations` and the 16 period / loss-accounting persona specs (`grep -rln "loss-accounting\|period" e2e/personas`).
  - **Spec drift fixed** in `f872897a`: `engineer-period-accounting` (3/3 pass after the fix). The grid cells carry no unit (owner D8), the statement's `unaccounted` row replaced `figure-residual`, and the adjustment row uses a typographic minus.
  - **Timing failures under parallel load, which pass when the spec runs alone:**
    - `hdpe-accounting-operations` "day certification": the certify INSERT took 7.3 s and the request 9.9 s; alone, 7/7 pass;
    - `manager-1-plans` J2a: the calendar POST took 5.6 s; alone, 5/5 pass.
  - **Still failing (redesign drift from 14–15 Nov, specs updated "not run" in `0bea1a41`, not P4 pages):**
    - `engineer-events-analytics`: the Event Hub unit filter never reaches the request (no `unitIds` in `GET /v2/production-events`), so the world's stop is not listed; 1 failed, 3 did not run;
    - `operator-analytics-tasks`: the Downtime overview no longer holds `reason-pareto` and repeats `kpi-downtime_total` (calendar-basis tiles), and "Mark … complete" sends no request; 2 failed.
  - **Skipped:** `hdpe-period-workspace` and `hdpe-month-close-workspace` need the :4006 database. `hdpe-locked-month-readonly` needs `HDPE_ONLY=1`.
- **Step 6, role check** (read-only, scripted, a screenshot per page): admin, reza, omid, sara, leila and farid on 11 pages.
  - **Plant settings:**
    - admin, reza and sara see the Loss accounting and PLA cadence cards, with Extruder1 labelled "Declared · per shift" per unit;
    - admin and sara have "Change PLA cadence"; reza has no request button;
    - omid, leila and farid have no Plant settings content.
  - **No plant-wide mode label anywhere,** with one exception (see the concern below).
  - **All six roles:**
    - Event page of the 4 Nov day message: day accounting card, "4 Nov 06:00–06:00", review item already accepted, so no action button;
    - period pages of 4 Nov (day) and 5 Nov Day (shift): approved, balanced, "Capacity figures not available (declared basis)";
    - statement over 3–5 Nov: "Mixed";
    - Downtime trends: crew comparison and trend by shift;
    - PLA trends: by-shift view.
  - **Product bug fixed (TDD, `56cdb258`, frontend rebuilt):**
    - **Before:** the PLA cadence line read "per shift 5 – 4 Nov 2026" and "per shift 12 – 11 Nov 2026". The server stores both rows of a bounded request with one `until_date`, and the card took it as the return row's end.
    - **After:** "Per shift from 17 Oct 2026 · per day 4 Nov 2026 · per shift from 5 Nov 2026 · per day 11 Nov 2026 · per shift from 12 Nov 2026 · per shift from 7 Dec 2026 (Today: per shift)".
  - **Concern for the owner (not changed):**
    - The OEE page and the dashboard OEE card with Extruder1, and the dashboard plant-wide (`anyDeclared`), show "Not available: this plant declares its losses, so capacity figures are not computed". That is owner D16 / 4.10b A31.
    - Yet the server now computes Extruder1's OEE: 0.92–0.98 in the 4.11b baseline.
    - The wording also names the plant, not the unit.
  - **Observations:**
    - The Marun plan "Extruder1 HD5502 — 17 Oct 2026" covers one day (17–18 Oct), so its period grid is empty. The 1–14 Nov periods take their target from the declared figures, and the period page notes "outside the plan's window".
    - The event page lists "Cadence: Not recorded / day — Differs from the source".
- **Docs:**
  - 07 P4 rows rewritten (4.2a/b, 4.6b, 4.10a/b, 4.11a/b and 4.12; T07 moved to 4.5).
  - DECISIONS "2026-11-29 — Phase 4 cadence: plan decisions D-P4-1 … D-P4-10".
  - 06 §5: rows for `production_date`, `shift_name` and `cadence`.

## Phase 5 — start (5.0)

- **Date:** 2026-12-08. **Branch:** `fix/foundation-p5-accounting` (worktree `D:/HMI_Project_Usama/wt/proact-p2`), after merging `fix/foundation-p4-cadence` (P4 through 4.11a, `6651b015`) and `fix/foundation` (P6 exit 6.8 + P1–P6 e2e) at `35a939d6`. One conflict: `scripts/demo-mqtt/demo-mqtt-plan.ts` (took `fix/foundation`'s gateway-profile version over P6's OEE-code removal).
- **Step 1, earlier phases:** 17 exit / exit-task subjects (P1–P3 exits present). P4 has **not** exited: 4.11b and 4.12 are not on the P4 branch and `test/baseline/hdpe-2026-11.json` does not exist (the plan's STOP condition). Per the controller's 8 Dec instruction the lane continues with code-only work; 5.15 compares against `hdpe-2026-11-asis.json` until 4.11b lands. Files present: `period-rebuild.service.ts`, `cadence/unit-cadence.loader.ts`, `period-signal-summaries.ts`, `manual-candidate.ts`, `gateway/handlers/reason-split.ts`. P6 has merged (6.2, 6.3a, 6.4c, 6.8 on the tree): 5.1 Step 7 uses P6's draft + `/v2/policy-versions/{id}/approve`; new specs whose world builds its own tenant call `approvedPlantRules`.
- **Step 2:** not re-run (node_modules present in the worktree; typecheck confirms them).
- **Step 3, faults at this HEAD (paths under `server/pro-act-backend/src/`):**
  - P01 `periods/engine-policy-bodies.ts:73` default `'planned'` (type `:29`, parser `:150-156`).
  - P02 fixed in the lane (5.2 `b21c7992`): `plan-approval.service.ts:194` `overlapping` + `plan-overlap.ts`.
  - F1 fixed in the lane (5.3a `8bf2663e` + `52310a44`).
  - D02 `accounting/reason-components.loader.ts:14` live `default_oee_component`.
  - D03 `domain/accounting/segmentation.ts:58` `isStoppingDowntime`.
  - D06 `domain/accounting/ledger-common.ts:286` `isDerate` = slowdown only.
  - T04 `domain/accounting/segmentation.ts:162` `if (input.periodExcluded) return input.periodExclusionKind`.
  - I04 fixed in the lane (5.10 `3286b66e`); I05 dropped (legacy intake only; `attribute-mapping/event-field-catalog.ts:182` `GoodQty` → `quantity` unchanged).
  - I08 fixed in the lane (5.13a `dccb8a77` + bound `0f045e50`); paged quantification (5.13a-b) open.
  - I12 `periods/period-sweep.job.ts:97` `ACTUALS_RECHECK_DAYS`, `:104` `<> 'reconciled'`.
  - F11 `v2/reports/report-sql.ts` still has no `superseded_at` filter.
  - `engineInput` lives in `accounting/run-preparation.ts:144` (P4 4.2b); 5.12 edits that file. `accounting-run.service.ts` is 309 lines.
  - Line counts: `periods/actuals-inputs.loader.ts` 270, `domain/actuals/period/output-distribution.ts` 373, `domain/accounting/accounting.types.ts` 396, `domain/accounting/segmentation.ts` 245.
  - Engine constants: `ACCOUNTING_ENGINE_VERSION` 2.10.2 (P4), `KPI_ENGINE_VERSION` 2.7.11, `VALUATION_ENGINE_VERSION` 2.9.0, `ACTUALS_ENGINE_VERSION` 2.4.9 (P5 lane). P5's first accounting change bumps the minor once (2.11.0), then patches.
- **Step 4, start delta: not run in the lane** (lane rules: no folder suites, no integration). Controller runs it at a quiet point.
- **Step 5:** `server/pro-act-backend/scripts/foundation/accounting-facts.sql` written (SELECT only), items (a)–(k); (d) is split into (d1) units with an approved profile and (d2) approved feed routes in force; (e) into (e1) declared uom, (e2) event `quantity_uom`, (e3) standard `offgrade_uom`; (j) into (j1) slices and (j2) actuals results.
- **Step 6: not run in the lane** (no database access). The controller runs the read-only command in the script header and writes `docs/foundation/accounting-facts-2026-11-29.txt`. If (b) has rows, STOP before deploying 5.2's migration.

## Phase 5 — exit fix wave (2026-12-08)

- **Inputs:** `.superpowers/sdd/2026-11-29-p5-accounting/phase-review.md` (C1, I1–I7, M1–M13), `phase-exit-tests.md` concerns, the controller's 8 Dec rulings (owner OEE decision, P7 restatement ruling).
- **Fixed:** C1 (`db58e41f`), I1 (`afb37db6`), owner OEE decision (`34bfd428`, `99f1c83c`), I2/I4 (`9c78939a`), I7 (`45f92c69`, migration 1795500100000), I3 (`a12b7843`), I6 (`65f39441`), P7 ruling (`c6196c14`, migration 1795500200000), concern 2 boolean body fields (`15d01960`), M1 (`bde945a7`), M5 (`4c7d02e0`), M7 (`803a6c3e`), M8 (`4d96e612`), M9 (`e20a44c1`, test only), M10 (`de2db2bc`), M12 (`47d8389e`), M4 (`d606994c`), M3 (`9075987e`). M6: `npx tsc --noEmit -p tsconfig.json` clean on the merged tree.
- **Recorded, not changed in code (DECISIONS, Phase 5 section):** M2 (product-grouped OEE across the deploy; P8 recalculation note), M11 (exclusion constraint without `tenant_id` first), M13 / I5 deviations: I05 dropped; 5.9 does not queue `calendar_republished`; 5.7a/5.7b migration timestamps below applied P6 migrations (P8 deploy note); 5.10 manual-output check at the baseline compare; 5.13a-b deferred to P8; T8.1 exact figures not pinned.
- **Engines after:** ACCOUNTING 2.12.1, KPI 2.10.1, ACTUALS 2.6.1, VALUATION 2.9.0.
- **Contract changes (OpenAPI + `schema.d.ts` regenerated):** `productFilterBasis` on loss tree / bad actors / loss value; `unit-plant-total-versions` routes; `UnitV2ChangeDto` no longer takes `countsInPlantTotal` (422); `PRODUCT_IN_USE` `details.uses` gains `signal`, `demand_status`, `loss_accounting`.
- **Tests:** see `.superpowers/sdd/2026-11-29-p5-accounting/fix-wave-report.md`.

## Phase 5 — exit on the dev stack (5.15, 2026-12-08)

- **Target:** the dev stack (API :4004, `proact` on proact-postgres, broker `proact-mqtt-1`), as in 4.11b/4.12 (owner's 7 Dec standing go). The throwaway pair of Steps 3–4 was not used, and proact-test-postgres was not touched. Full report: `.superpowers/sdd/2026-11-29-p5-accounting/p5-exit-devstack-report.md`.
- **Backup:** `D:/HMI_Project_Usama/backups/proact-pre-p5-2026-12-08.dump` (16.5 MB, 1,936 entries).
- **Rebuild:** images built with `docker-compose.devdb.yml`. The boot applied `1795200000000`, `1795200100000`, `1795200200000`, `1795200300000`, `1795500100000` and `1795500200000`. Health is OK.
- **5.0 Step 6, facts:**
  - `docs/foundation/accounting-facts-2026-11-29.txt`, read-only, run before the migrations;
  - (b) is empty, so the 5.2 constraint is safe;
  - the HDPE oee_policy was `planned` on the plant scope and on Extruder1.
- **5.0 Step 4, start delta** (run on the merged tree):
  - domain unit: 248/248 passed;
  - service/report unit: 415/415 passed;
  - fixtures: 494/494 passed;
  - Vitest (4 folders): 2,079/2,080 passed; `page10-ui-review-cards` passes alone;
  - INT not run (the test server is reserved for another lane).
- **5.13b:** after the deploy the sweeps queued 0 jobs (I6: inputs unchanged). The window was re-queued by hand.
- **5.1 Step 7 / 5.15 Step 6 (N5, O1):**
  - `p5-hdpe-transition-loss.ts --dev-db`, after a fix to its plant lookup (`cb0e60db`);
  - plant v2 `loss` effective from 2026-12-08T05:12:27.529Z;
  - Extruder1 v3 `loss` effective from 05:12:27.864Z;
  - both drafted by reza and approved by maryam;
  - the dry run afterwards lists nothing. 1–14 Nov keep `planned`.
- **Engines:** start (5.0) ACCOUNTING 2.10.2, KPI 2.7.11, VALUATION 2.9.0, ACTUALS 2.4.9. End: ACCOUNTING 2.12.1, **KPI 2.10.2** (`822604a1`), VALUATION 2.9.0, ACTUALS 2.6.1.
- **Baseline compare** (window 1 Nov 02:30Z → 15 Nov 02:30Z, against `test/baseline/hdpe-2026-11.json`):
  - **Jobs:**
    - recalculation 1: 26 completed; actuals `reused=false` 26 (`2.6.1`); calculation `validated` 9 (`2.12.1+kpi.2.10.1+val.2.9.0`), `revision_locked` 17;
    - recalculation 2 (after the KPI fix): actuals `reused=true` 26; calculation `validated` 9 (`…kpi.2.10.2…`), `revision_locked` 17.
  - **Final export:** `D:/HMI_Project_Usama/backups/baseline-runs/hdpe-2026-11-p5-devstack-20261208T053905Z.json`, 6,037 figures, **640 differences**:

  | Class | Count | Cause |
  |---|---|---|
  | `productFilterBasis` (new key) | 116 | 5.8 / I2 |
  | `plantTotal.basis` (new key) | 126 | 5.7a |
  | `transitionWithinStandard` / `transitionOverStandard` / `idleNoDemand` = 0 | 117 | 5.1 / O2 (O1: none booked on 1–14 Nov) |
  | `readingsLabel` (new key) | 8 | owner OEE decision, 8 Dec |
  | Extruder1 OEE A / P / OEE null, `no_known_time` | 249 | D08 / O3: Extruder1 has a state mapping but the replay sends no state samples, so U = S on every period (DECISIONS 2026-12-08) |
  | 6 open proposals gone | 24 | migration `1795500200000` (P7 ruling, equal figures) |

  - **Unchanged:** statement totals (planned 9,408, actual 8,942.866, shortfall 465.134, unaccounted 57.333 t), loss tree amounts and downtime durations (47,820 s).
  - **Open restatement proposals on HDPE afterwards:** 0.
- **Fixes found by the compare and role check (TDD):**
  - `822604a1`: `downtime_in_schedule` was capped at S − U by M1 and fell to 0 under all-unknown state (Extruder1 47,820 → 35,460 s). The onstream numerator went negative. KPI 2.10.2.
  - `4db48bc5`: performance and OEE of an all-unknown window said `no_scheduled_time`; they now say `no_known_time` (T12.2, report SQL).
- **STOP condition of Step 4: met.** Extruder1 OEE is null on the seeded days. This is not a calculation error but D08 applied to a unit whose state signal sends nothing. The owner chooses: seed state samples, or drop Extruder1's state mapping in the seeder, then re-seed and re-export. Until then P5's OEE/KPI fixes are checked by fixtures and integration specs only.
- **Role check** (admin, reza, omid, sara, leila, farid; 10 pages; screenshots in the session scratchpad `p5-exit/shots`):
  - "OEE from meter readings" label on the OEE page;
  - plant-total note on the statement, loss tree (HD5502 filter), loss value and bad actors;
  - the downtime product note;
  - omid has no access to the money pages;
  - Approvals: the pending EXT-Line2 plant-total draft, where reza sees "A different approver must decide your own request" and admin can approve;
  - units list "Plant total" Counted / Not added (admin).
- **Grep check:**
  - retired keys appear only in the `PERIOD_SAMPLE_CAP` retired-key warning;
  - `planned` appears only in the parser type;
  - the oee_policy default JSON has no `planned`.
- **Not run:** INT sweep, e2e (Step 7), Step 9 merge check (P6 merged before P5).

## Phase 5 exit — seed state samples (5.15 follow-up, 2026-12-08)

- **Why:** after KPI 2.10.2 Extruder1 OEE was null on every day of 1–14 Nov (`no_known_time`): the unit has a state mapping and the Marun replay sent no state samples. Controller ruling: keep the unknown-time rule (D08 / O3) and fix the seed. Owner, same day: in HDPE-TRAIN only BAG1 counts in the plant total. Report: `.superpowers/sdd/2026-11-29-p5-accounting/p5-seed-report.md`.
- **Commits:**
  - `2af93e61` seeder: one RUNSTOP heartbeat sample per minute on `MRN.HDPE.EXT1.YS1001.ST` (STOP from each Extruder1 stop's start to its end, RUN otherwise), own `MRN-HDPE-EXT1-STATE-*` batch ids, published before the stops; only BAG1 counts in the plant total (new units created with it; an existing plant gets an effective-dated version from commissioning, bahram drafts, reza approves, supersede). Specs `state-samples.spec.ts` (the real `stateTimeline` over the window has no unknown second) and `step-plant-total.spec.ts`.
  - `b306e9ac` the seeder's "stop policy before first shift" check follows the approved `oee_policy` chain: P5's Extruder1 loss version from 8 Dec made a re-run report 26/27.
- **Dev DB (target as 4.11b):** backup `D:/HMI_Project_Usama/backups/proact-pre-p5-seed-2026-12-08.dump` (16.8 MB, 1,960 entries). admin@hdpe-train.mpc (SuperAdmin) drafted and self-approved "not counted" from 17 Oct 02:00Z for Extruder1 and EXT-Line2 (supersede) and retired the pending EXT-Line2 draft of the P5 exit role check. HDPE-TRAIN operational rows cleared (29,850 rows, orphan check clean, configuration kept), then `seed-marun-train` 27/27 (plant total settings kept 4) and `seed-test-weeks --dev-db`: 202 gateway messages (159 + 43 state batches); 20,161 state samples stored, 797 STOP minutes = Extruder1's 47,820 s of stops; 0 derived stop events (the state engine only re-derives samples within its 7-day late horizon). Same workflow tally as 4.11b (26 recomputed, 17 submitted, 11 approved, 4 certified, 2 lots, 4 investigations).
- **Recalculation** (06:39:29Z, window 1 Nov 02:30Z → 15 Nov 02:30Z): 26 jobs completed; actuals `reused=true` 26; calculation `revision_locked` 17, `validated` 7, `unchanged` 2; new runs `2.12.1+kpi.2.10.2+val.2.9.0` × 7. Open restatement proposals on HDPE: 0.
- **Compare** (`test/baseline/hdpe-2026-11.json` vs `D:/HMI_Project_Usama/backups/baseline-runs/hdpe-2026-11-p5-seed-20261208T064003Z.json`, 6,035 figures): **409 differences**, down from 640 at the P5 exit:

  | Class | Count | Cause |
  |---|---|---|
  | `plantTotal.basis` (new key) | 126 | 5.7a; per-unit reads are `all_selected`, so the owner's BAG1-only setting does not show here |
  | `transitionWithinStandard` / `transitionOverStandard` / `idleNoDemand` = 0 | 117 | 5.1 / O2 (O1: none booked on 1–14 Nov) |
  | `productFilterBasis` (new key) | 116 | 5.8 / I2 |
  | 6 open proposals gone | 24 | P7 ruling: equal-figure proposals are no longer raised |
  | `readingsLabel` (new key) | 8 | owner OEE decision |
  | Extruder1 downtime summary: data coverage 0 → 1; scheduled availability and onstream 0.9605, controllable availability 0.9745 (were `no_known_time`) | 18 | the state samples: the 4.11b baseline had no state data either, so these rows were unavailable there |

  - **Extruder1 OEE equals the 4.11b baseline on every day** (0.9226 on 9 Nov to 0.9768 on 13 Nov): the 249 null-OEE differences of the P5 exit are gone. Against the P5 exit export: 267 differences, all of them these OEE rows (196 day, 53 week) and the 18 downtime summary rows.
  - Unchanged: statement totals (planned 9,408, actual 8,942.866, shortfall 465.134 t), loss tree amounts, downtime durations (47,820 s).
- **Plant total (owner):** the plant-wide loss tree now counts BAG1 only (`basis: flagged`, `countedFeedsCounted` empty), so the "Extruder1 feeds another counted unit" warning is gone. BAG1 has no accounting periods, so plant-wide totals over 1–14 Nov are empty (= BAG1's); Extruder1's figures are unchanged per unit.
- **Role check on screen** (admin, reza, omid, sara, leila, farid; one headless browser tab per run, signed out and in between roles, closed at the end; screenshots and `roles.tsv` in the session scratchpad `p5-seed/shots`):
  - OEE page, Extruder1 selected, 1–14 Nov: "OEE from meter readings for HDPE Extruder 1 (declares its losses; the losses stay declared)"; OEE 95.1 %, availability 96.0 %, performance 99.0 %, quality 100.0 % for every role. All units: the label, and "Not available: no calculated periods" (the plant total is BAG1 only).
  - Dashboard OEE card, Extruder1 node, 3 months: the label and OEE 95.1 % (availability 96.2 %, performance 98.9 %) for every role. Whole plant: OEE "No calculated periods"; downtime shows BAG1's 12 stops.
  - Statement, loss breakdown, loss valuation and bad actors (whole plant): no "feeds another counted unit" warning for any role; the valuation and bad-actor note reads "Plant total counts BAG1. DRY1, POLY1, EXT-Line2, Extruder1 feed them and are not added"; statement total "No complete period to state in this selection", loss tree "No loss lines in this window". omid: loss valuation and bad actors "No access", as before.
- **Successor baseline:** not written (plan: only 4.11b writes `hdpe-2026-11.json`).
- **Plant total, owner follow-up (same day, supersedes BAG1-only):** in HDPE-TRAIN only Extruder1 counts in the plant total (it owns the production account); BAG1 and EXT-Line2 are not counted. `15f0534e` seeder: catalogue Extruder1 counted and BAG1 not counted; on an existing plant the step retires approved versions starting at or after commissioning, then drafts the setting from commissioning and approves it with supersede (`step-plant-total.spec.ts` updated first). Dev DB: backup `D:/HMI_Project_Usama/backups/proact-pre-p5-plant-total-2026-12-08.dump` (17.6 MB). As admin@hdpe-train.mpc (SuperAdmin, self-approved): retired Extruder1 "not counted" from 17 Oct; approved Extruder1 counted from 17 Oct 02:00Z; approved BAG1 not counted from 17 Oct (supersede closes BAG1's 1970 version). No re-seed. The seeder dry run reports plant total settings kept 4 and 27/27 checks pass. 1–14 Nov, all units: `basis: flagged`, counted Extruder1, `countedFeedsCounted` empty. Statement: 9,408.00 t planned, 8,942.87 t actual, 465.13 t shortfall, 57.33 t unaccounted. Loss breakdown: 407.80 t. Plant OEE: 95.1 % (from meter readings). The dashboard plant cards are populated. Checked on screen as admin and reza (one headless browser tab, closed at the end; `p5-seed/shots-pt`). No "feeds another counted unit" warning. The note reads "Plant total counts Extruder1. DRY1, POLY1, EXT-Line2, BAG1 feed them and are not added".

## Phase 7 — start (7.0)

- **Date:** 2026-12-08. **Branch:** `fix/foundation-p7-hygiene` (worktree `D:/HMI_Project_Usama/wt/proact-p3`) after merging `fix/foundation` `8b248a33` (P5 exit) as `52382a26`. The P5-independent tasks (7.1, 7.2a, 7.2b, 7.3a, 7.6, 7.8) were built earlier in the lane; this entry records the start check for the post-P5 tasks.
- **Step 1, earlier phases:** 20 exit / exit-task subjects on `fix/foundation` (P1–P5). Present: `src/periods/period-retirement.ts`, `src/periods/day-blockers.ts`, `src/cadence/unit-cadence.loader.ts`, `test/fixtures/support/hdpe-engine.ts`, `test/baseline/hdpe-2026-11.json`, `scripts/marun-train/test-weeks/schedule.ts` (under `server/pro-act-backend/`). `withStarvation` is exported from `domain/accounting/period-accounting.ts:87`; `recordedEvents` moved to `domain/kpi/known-time.ts:33` (P5 5.12) and is imported by `period-kpis.ts`. P6 has merged (6.8 exit on `fix/foundation`): 7.7b drops its `yieldFactor` steps (pre-flight ruling), new specs use `approvedPlantRules`.
- **Step 2:** not re-run (node_modules present in the worktree; both typechecks pass).
- **Step 3, faults at this HEAD (paths under `server/pro-act-backend/src/`):**
  - F03 open: `plant-model/plant-flow-routes.service.ts:148` `changed()` (`subject: 'plant_flow'` `:157`), `plant-model/buffer-levels.service.ts:72`, `periods/baseline-recalc-scope.ts:57` `UNIT_SUBJECTS`.
  - F04 open (blocked downstream deferred, OD1): `accounting/loss-event-rows.ts:101` excludes `fractional`; `flow-propagation.ts:150` merges feeds.
  - F05 open: `flow-propagation.ts:78` `usableAt`, `:96` `coverMs`, `:128` `starvedBy`.
  - F06 open: `flow-propagation.ts:24` `merged`, `:164` `starvationStops`.
  - F08, F12, T09, T10, P07, D11, D12 and 02 §8 fixed in the lane (7.1 `6324508b`, 7.2a `85813d95`, 7.2b `a2c0ad3d`, 7.3a `2d44f33a`, 7.6 `4b074c6c`, 7.8 `e9685ecb`).
  - F09 open: `domain/accounting/streams.ts:53` `slicePieces`.
  - P08 open: `periods/slice-resolver.service.ts:227` `"operating_mode" = 'normal'`.
  - D05 open: `domain/rca/rca-triggers.ts:84` `isUnplannedStop`, `:91` `triggerSeconds`, `:134` duration candidate; `rca-case/triggers/trigger-inputs.ts:21,138` unplanned only.
  - D10 open: `domain/kpi/period-kpis.ts:336` exposure `scheduled − stopped`; `domain/kpi/calendar-basis.ts` `calendar − downtime`.
  - D14 open: `reconciliation/coding-gate.loader.ts`, `domain/kpi/downtime-measures.ts`, `notifications/downtime-alerts.ts`, `notifications/work-item-resolution-sql.ts`, `v2/reports/bad-actor-sql.ts` (re-read in 7.5).
  - Engine constants: `ACCOUNTING_ENGINE_VERSION` 2.12.1, `KPI_ENGINE_VERSION` 2.10.1, `VALUATION_ENGINE_VERSION` 2.9.0, `ACTUALS_ENGINE_VERSION` 2.6.1.
  - First-out orderings P5 5.11 left: `allocateCauses` (`domain/accounting/cause-allocator.ts`) ranks occurrences by `starts.get(occurrenceId) ?? event.start`, then occurrence id; `cappedDerates` (`domain/accounting/derate-cap.ts` `rankOf`) the same key plus event id; `domain/kpi/downtime-allocation.ts` calls `allocateCauses` with the same `starts`. Two comparators, one key (`occurrenceStarts` in `occurrence-starts.ts`); 7.7a makes them one `firstOutOrder`.
  - Line counts: `flow-propagation.ts` 196, `accounting.types.ts` 328, `accounting-run.service.ts` 313, `period-kpis.ts` 378.
- **Step 4, start delta: not run in the lane** (owner rule 7 Dec: per task only its own spec files; folder suites and integration at the phase exit).
- **Step 5:** `server/pro-act-backend/scripts/foundation/p7-hygiene-facts.sql` written (SELECT only), items (a)–(n); (d) is split into (d1) same-crew overlaps (STOP), (d2) cross-crew overlapping rotations of one site and (d3) instances without a crew in the next 366 days (crew conflicts are preview warnings, not stored).
- **Step 6:** only (h) was run, read-only, by the controller on 7 Dec (0 NULL-tenant rows, 0 duplicates). The full script is for the controller at the P7 exit (7.9); `docs/foundation/p7-hygiene-facts-2026-11-30.txt` is not written by the lane.

## P8 start (8.0, lane P8-A, 2026-12-08)

- **Lane:** P8-A, worktree `wt/proact-p8a`, branch `fix/foundation-p8-delete` off `fix/foundation`. Started before the P7 exit by the owner's 8 Dec "start p8" ruling (ledger `2026-11-30-p8-delete-verify/progress.md`).
- **P8_START:** `2af93e61db2197fb8b766d5d3041401850c5db2c`. 8.4f reviews `c562158b..HEAD` (green start) and `2af93e61..HEAD`.
- **Step 1, phases landed:** exit commits for P1, P2, P4, P5 match the brief's grep; P3 (`6a887bd1`) and P6 (`202aeb68`) exits carry other wording. P7: **after P7** (still in progress in `wt/proact-p3`). Merged into `fix/foundation`: `fix/foundation-p2-usd`, `fix/foundation-p3-mqtt`, `fix/foundation-p6-config` (also p4, p5).
- **Step 3, containers:** `proact-test-postgres` up; `proact-mqtt-test` **not running**. `proact_p8_test` not created: this lane does not touch the test DB (lane rule). The integration run uses the harness's own database per the lane-rules "Integration concurrency" slot lock.
- **Step 4, start delta:** not run (owner rule 7 Dec: per task only the task's own specs; full suites at phase exit).
- **Step 5, engine versions at P8 start (before P7):** ACCOUNTING `2.12.1`, KPI `2.10.2`, VALUATION `2.9.0`, ACTUALS `2.6.1`. **After P7:** re-read at merge.
- **Step 6, inventory** (files matching each hygiene pattern; `grep -rlE` over `*.ts,*.tsx,*.js,*.json,*.mjs`):

  | Pattern | backend src | src | e2e | backend scripts | backend test |
  |---|---|---|---|---|---|
  | 8.1a backend | 33 | 0 | 0 | 0 | 16 |
  | 8.1a frontend (`-i`) | 14 | 10 | 2 | 0 | 18 |
  | 8.1b backend | 30 | 14 | 1 | 1 | 2 |
  | 8.1b frontend | 0 | 6 | 1 | 1 | 3 |
  | 8.1c backend | 37 | 7 | 1 | 2 | 17 |
  | 8.1d backend | 69 | 33 | 8 | 0 | 39 |
  | 8.1d frontend | 7 | 12 | 4 | 0 | 1 |

  - P3 real paths: `src/intake/legacy-intake.ts`, `src/intake/legacy-intake-modules.ts`, `src/intake/legacy-intake.guard.ts`; capabilities `src/v2/intake/intake-capabilities-v2.controller.ts` + `intake-capabilities-v2.view.ts`; gateway `src/intake/adapters/mqtt/gateway/`.
  - Seeders already on the gateway profile: `scripts/demo-mqtt/demo-gateway-plan.ts`, `scripts/marun-train/publish-production-day.ts`, `scripts/marun-train/train-catalog-setup.ts` (8.1c verifies).
  - Moved paths and P7 moves: **after P7**.
- **Step 7–8, facts:** `server/pro-act-backend/scripts/foundation/p8-delete-facts.sql` run read-only on `proact` (dev DB at migration `DismissEqualFigureProposals1795500200000`) → `docs/foundation/p8-delete-facts-2026-12-08.txt`. Every queried column exists on `proact`, so no throwaway DB was read.
  - (a) rows lost: `pi_open_frames` 1, `pi_page_manifests` 22,710 (HDPE-TRAIN); `source_hierarchy_mappings` 2, `source_mappings` 3 + 3, `source_status_mappings` 2 approved (demo-plant / HDPE-TRAIN); every other dropped table is empty.
  - (b) connections: HDPE-TRAIN `pi_web_api` 1 (inactive), `mqtt` feeds 2 (inactive), `mqtt` measurement_json 1 (**active**: parked `profile_kind_removed` after 8.1c), gateway 1; demo tenants gateway only.
  - (c) signals: one on the HDPE-TRAIN PI connection.
  - (d) approved source-authority versions in force naming a PI or external-report source: tenant defaults `pi_output_ef` on HDPE-TRAIN (fallback `pi_counter`), demo-plant, demo-plant-2, partner-plant; two demo-plant unit versions `pi_output_ef` (hierarchy with `external_report` / `manual`); the HDPE unit `da0560f4…` v2 is primary `mqtt` with fallback `pi_counter`.
  - (e) `actuals_jobs`: 2,616 `recompute` completed; no `report_import`.
  - (f) 8.2a (lane P8-B): 0 FX reasons; `loss_line_valuations.native = false` 1,594; `native_amount <> amount` 1,480 draft totals and 83 approved totals (demo-plant).
  - (g) no valuation_basis body holds FX or currency keys. (h) no `declared_window_mismatch` items. (i) approved `oee_policy` with `transitionAllowanceInPlan = planned`: 7 versions over 5 tenants (8.2d keeps the `planned` branch). (j) application-wide branding stored, no logo. (k) 0 tenants without a default site. (l) 0 raw observations in 30 days on a removed profile kind. (m) HDPE site `operational_day_start` 06:00, zones equal the tenant zone. (n) `test@example.com` and 8 `@acme.com` users on demo-plant / E2E-TENANT-FINANCE.
- **Step 9, STOP conditions:** (k) = 0. (d) lists tenant-default versions with primary `pi_output_ef` and no `mqtt` / `manual` fallback.
  - Ruling: continue — no PI connection is active and P3 switched legacy intake off, so `pi_output_ef` / `pi_counter` / `external_report` already find no new input; 8.1a / 8.1b change no selection for a day with only MQTT or manual data; the dev data is disposable (owner 7 Dec) and 8.0 is no longer an owner STOP (8 Dec ruling) — cost if wrong: draft days on units without their own `mqtt` version show actuals missing until a plant admin approves a source-authority version naming `mqtt`.
  - `pi_output_ef` stays a readable stored source (not in the plan's write list); `WRITABLE_ACTUALS_SOURCES` refuses it for new versions.

## P8 8.2d — compatibility paths from P4, P5 and P7 (2026-12-08)

Branch `fix/foundation-p8-2d` off `dbf38d3a` (worktree `wt/proact-p82d`). Each row per D-P8-7: a path goes only when the 8.0 facts show no stored row reaches it and the code facts show no reader.

| Item | Condition at `dbf38d3a` | Outcome |
|---|---|---|
| Views `production_losses_v`, `loss_categories_v`, `oee_summaries_v` (P4) | the backend `src` scan lists migrations only (integration specs read them, no product code) | **done**: `1795802000000-DropLegacyReportViews` (`DROP VIEW IF EXISTS`; `down` recreates the three from the definitions of `AccountingEngine` / `KpiResults`, which no later migration changes, and grants them to `proact_rls_user`). No data lost. The view cases of `accounting-runs`, `kpi-results` and `periods-actuals` int specs are deleted; the migration specs expect the views absent at the head. |
| Review-item kind `declared_window_mismatch` (P4) | 8.0 (h): 0 rows in any state | **done**: `1795802100000-ReviewItemKindWithoutWindowMismatch` (enum rebuild; refuses to run while a row of the kind exists; `down` restores the value in its place); `REVIEW_ITEM_KINDS`, `DECLARED_REVIEW_KINDS`, the re-review's legacy resolve, the resolve DTO text, the frontend union and its label removed. |
| `legacyAccountingUnitId` read (P4) | none | **kept**: approved runs before P4 have no `loss_basis` and are shown forever (`src/periods/loss-accounting-policy.ts`). |
| `planned` branch of `parseOeePolicy` and `withoutAllowance` (P5) | 8.0 (i): 7 approved `oee_policy` versions say `planned` (E2E-TENANT-FINANCE 1, HDPE-TRAIN 3, demo-plant 1, demo-plant-2 1, partner-plant 1) | **kept**: `src/periods/engine-policy-bodies.ts` `parseOeePolicy`, `src/domain/accounting/plan-ledger.ts` `withoutAllowance`. |
| `transitionExcess` sum figure (P5) | the frontend scan finds no reader: only the hand-written type mirror `src/api/v2/types/loss-statement.ts` and test fixtures name it; every statement model reads `transitionWithinStandard` / `transitionOverStandard` | **done** (contract change, flagged): removed from `LossStatementView` (period, day, window and reconciliation statements). The statement is computed on read from the reconciliation and is not stored in run results, so `ACCOUNTING_ENGINE_VERSION` stays. The view is an interface, so `openapi/v2.json` does not list the figure. The committed baselines still hold `…/statement/transitionExcess` keys: 8.4c maps them as removed. |
| `recordedEvents` (P7) | no consumer outside its own file (`src/domain/kpi/known-time.ts`; the plan named `period-accounting.ts`) | **done**: deleted; no caller, so no output changes and no engine bump. |
| `starvedFrom`-only line flag path (P7) | not met: `starvationFlags` is set only on derived pieces that carry a flag (F05 `buffer_refill_unknown`), and approved lines before P7 carry only the `upstream_starvation` / `origin_unit:<id>` flags | **kept** (expected): `src/domain/accounting/time-lines.ts` `lineFlags` writes the flags from `starvedFrom`; the reconciliation page shows them (`src/features/plan-dashboard/model/candidate-derivation.ts`). Removing it would change new runs' lines (an engine bump) and leave old lines unexplained. |

- Engine versions: none bumped (each removed branch is unreachable from stored input or has no caller; the facts relied on are in the table).
- Contract: `transitionExcess` leaves the statement responses; the resolve-review-item `decision` description no longer names `declared_window_mismatch` (`openapi/v2.json` and `schema.d.ts` regenerated, operation diff: none removed, none added).
- Hygiene: backend `src/intake/legacy-intake-removed.spec.ts` "no removed compatibility path is left (8.2d)"; frontend `legacy-intake-removed.test.ts` 8.2d case (tests included); integration round trips in `test/integration/legacy-tables-dropped.int-spec.ts` (split off: `legacy-intake-removed.int-spec.ts` is past 400 lines).

## Phase 7 + Phase 8 — combined exit (7.9, 8.4a–f, 2026-12-08)

Final merge on `fix/foundation`: `41df2c12`. Ledger: `.superpowers/sdd/2026-11-30-p8-delete-verify/progress.md`; reports in the same folder (`full-int-report.md`, `p8-exit-devstack-report.md`, `final-wave-report.md`, `demo-days-report.md`, `rca-reeval-report.md`, `filter-race-report.md`).

- 8.4a, at 895cc291: backend tsc and root typecheck clean. Backend unit: 548 suites / 4,124 tests. Fixtures: 45 suites / 508 tests. Vitest: 5,933 / 5,937 in the full run (1,898 s under load); the 4 failures pass alone 55/55. Frontend lint: 0 errors (204 warnings). Backend eslint: 199 errors (0.4 baseline 298), none in files changed since 2916268a.
- 8.4b: 283 / 283 integration files in one serial run on `proact_test` (`2916268a`), six test-drift fixes; every later change re-ran its own integration specs (rca-triggers 10/10, crew-rotations 9/9, downtime-derived-starvation 3/3, stop-definition, declarative-rules, migrations, valuation, event-backfill, legacy-tables-dropped).
- 8.4c: compare B, 531 diffs in expected classes. Totals unchanged: 9,408 / 8,942.866 / 465.134 / 57.333 t, downtime 47,820 s, 27 stops. Successor baseline `test/baseline/hdpe-2026-11-corrected-p7.json` (90ded2a4); the runbook gains a post-deploy recalculation step (ec53ebd4).
- 8.4d: 258 e2e passed at the first run. P7/P8 drift fixed; admin-03/04, reliability-trigger-policy T2 and finance-valuation V7 fixed. V7 was a product bug: Approve… approved on the first click (07ea7f5b). On the final build: Event Hub 6/6, the 28/29 Oct journeys 15/15.
- 8.4e: dev stack rebuilt at 41df2c12 with the devdb override. HDPE-TRAIN recalculated Oct–Dec: 14 new runs on `2.16.2+kpi.2.14.7+val.2.10.0`; 19 revision-locked periods, each with zero `downtime_equivalent`, so no OD9 double count remains. Roles 6 × 18 pages at b1a485f5, then admin and reza on the changed pages.
- 8.4f: review of the 12 commits after the P7/P8 phase reviews. I1: an RCA evaluation built from a stale event copy reopened a withdrawn recommendation. Fixed by a FOR SHARE lock on the event row; only re-evaluation withdrawals reopen (24377bf9). M1–M7 fixed (13d782bb, a800ff34, 9812aec4, ec53ebd4; M7 proven against the pre-fix code).

After the phase reviews, in the same exit:

- D-P7-9 twin stops counted once (4f637717, KPI 2.14.6).
- OD9 extended to equivalent downtime: in a multi-unit scope, derived starvation is counted at its origin only (82506d0c, KPI 2.14.7).
- The seeder signs off the HDPE-TRAIN plant rules (df6200e7).
- Hygiene checks (o1)/(o2) and the shift-instance cleanup: dev had 226 post-retirement instances and 12 stale crew ids, now removed (95148bd1).
- Event Hub filter race (cb220e42, then 13d782bb).
- D15: a provisional RCA recommendation that no longer fires is withdrawn on re-evaluation or retraction (48e19c9d, 4ff6bf49). Dev 755b4205 was repaired.
- 28/29 Oct demo days re-seeded through the gateway (64b03e85, 2b5130a7, 6e8dfc71): 240/212/28 and 240/208/32 t, cross-check 41.53 t, both certified.
- The URL filter race fixed app-wide with `useLatestSearchParams` (62198557 … 4a704c65, reviewed twice).

Open after the exit:

- 5.13a paged signal quantification (deferred to P8, not built).
- Owner calls: the merge of `fix/foundation` to `main` and the push; the multi-process API; the M8 31-day late grade-change horizon; regenerating the manuals.

## Known-items wave after the P7 + P8 exit (2026-12-08)

Owner: fix every known open item in this phase. Four lanes from 39dc1d43, each reviewed before merge; final merge `ec275851`. Reports: `known-a-report.md` to `known-d-report.md` in the P8 sdd folder.

- A, 5.13a-b / I08, paged signal quantification (d451cd66, 51547595, 8d87174a, 06341bf2; ACTUALS 2.8.0).
  - Provenance is coalesced into runs (Ruling 8 Dec: historian interval practice; raw samples kept).
  - One paged pass feeds every slice and lag window.
  - Figures are identical to a frozen copy of the per-step engine (property tests; page sizes 1..N; `actuals-sample-paging` on 61,040 samples).
  - Lists are capped at 50,000 in memory and in storage, and figures do not depend on the cap (review I1 and the security review). Samples are parsed once (review I2).
  - `PERIOD_SAMPLE_MAX_TOTAL` stays at 2,000,000. The observed intervals are left uncapped because they feed coverage; they are bounded by that limit.
  - Related integration tests: 7 files / 28 tests pass.
  - Dev: HDPE-TRAIN recalculated Oct–Dec. All 33 actuals runs are on 2.8.0: 14 new calculation runs, 19 revision-locked, 0 proposals (equal figures, `sameFigures`).
- B (cb50854b, 0d1771a9, 87a2c0ef).
  - Pre-deploy check (o3), `retracted-rca-cleanup.sql` and a runbook "Before a deploy" step; dev has 0 rows.
  - Declared loss events can now be verified; before this, 0 of 28 had ever been verified. So Review & close is no longer stuck at "waiting". The bulk verify returns `doneByKind` (a response addition, snapshot regenerated).
  - Dev: reza verified the 28 Oct loss event; the card now reads "Verified by a supervisor: 1 · waiting: 0".
- C (2ba71bf7, c15e5a1b).
  - Undecided loss lines on an approved revision read "Approved as calculated" (read time, no hash change).
  - "Outside the plan's window" is correct: declared-target days were opened under the 17–18 Oct plan. Guide note added.
- D (cd22a948, 12c83658, 25970d6f).
  - URL search boxes keep every typed character (`useDebouncedText`).
  - Every URL reader and writer is on `useLatestSearchParams`; eslint blocks a raw `useSearchParams` outside ux-kit.
- Not a defect: the 28/29 Oct performance and OEE are low because of the 240 t/day plan against about 672 t/day capacity. Changing the plan would change the certified demo figures.
- Housekeeping: 21 worktrees removed and their merged branches deleted. `fix/foundation-int-template` is kept because it is not merged.
- Open product follow-up: how a period with no plan of its own gets its own page link.
