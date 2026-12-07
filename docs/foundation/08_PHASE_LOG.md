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
