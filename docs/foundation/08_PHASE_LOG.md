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
