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
