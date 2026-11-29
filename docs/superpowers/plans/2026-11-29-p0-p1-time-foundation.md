# Phase 0 + Phase 1 (Safety net, configuration, time foundation) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give Traverse Forge an as-is regression snapshot, one validated configuration module, and one plant clock: UTC everywhere in the backend, plant (tenant) zone, calendar-version day start, explicit week start / weekend / month calendar, computed only on the server and shown by the frontend in the plant zone.

**Architecture:** Phase 0 adds a read-only as-is regression snapshot (dump → throwaway DB → recompute → JSON → zero-tolerance compare; F0 step 1) and moves every operational `process.env` read into `src/config`. Phase 1 pins Node and Postgres to UTC, refuses offset-less instants at the boundary, and introduces one pure domain object `PlantClock` (`src/domain/time/`) loaded per tenant by `loadPlantClock()`, mirrored by one SQL function for cross-tenant SQL, exposed as `GET /v2/plant-clock`, and consumed by one frontend hook `usePlantClock()`. Every duplicate copy of zone, day start, week start, weekend and month calendar is either guarded (writes must equal the owner) or no longer read; physical column drops wait for Phase 8 (MIGRATIONS.md rule 2, expand/contract).

**Tech Stack:** NestJS 11, TypeORM 0.3, PostgreSQL 15, luxon (already a dependency), class-validator / class-transformer (already dependencies), Jest; React 18, TanStack Query, Vitest. No new dependency.

**Spec:** `docs/foundation/04_FIX_PLAN.md` (Phase 0 tasks 0.2–0.5, Phase 1 tasks 1.1–1.8, global constraints, review focus R1, R4) · `docs/foundation/02_CURRENT_STATE.md` §3.3 (T05, T06, T12–T14), §9 · `docs/foundation/05_DECISIONS_NEEDED.md` with the owner's answers of 29 Nov (#1–#8, #29), restated below. Task 0.1 (DECISIONS entry) is done separately and is out of this plan.

## Owner answers this plan implements (29 Nov 2026)

- **#1** All fixes on ONE branch `fix/foundation` (exists, created from `feat/forge-redesign`).
- **#2** Baseline = Marun HDPE-TRAIN 1–14 Nov test data (DECISIONS "2026-11-15 — Marun only"): pg_dump `proact` on `proact-postgres` (read-only) → restore into `proact-test-postgres` (:5434) → compute and export there. Never recalculate on the dev DB. Starting containers and dumping need the owner's go-ahead at execution time.
- **#3** Approved days are never changed; fixes produce restatement proposals.
- **#4** Time zone owner = plant (tenant). **#5** Day start owner = calendar version in force; removed from `loss_accounting` and site; day start must equal a shift start.
- **#6** Week start explicit at plant creation (Saturday pre-selected), editable; Tehran auto-rule removed.
- **#7** Weekend days and month calendar are editable plant settings used by reports AND month close; Gregorian and Persian (Jalali) both supported, the plant chooses one (the existing tenant `calendar_system`).
- **#8** DB/API UTC ISO 8601 `Z`; incoming times must carry an offset or 400; production day/shift/week/month computed only on the server in the plant zone; frontend displays in the plant zone and converts typed plant-local times with one helper; Node and Postgres pool pinned to UTC.
- **#29** Tests use HDPE-TRAIN (Asia/Tehran, UTC+03:30, no DST; grade HD5502 28 t/h; units POLY1 → DRY1 → Extruder1 → BAG1) plus one DST fixture America/New_York.
- **F8** Marun's production day starts 06:00 Tehran with two 12-hour shifts, "Day" 06:00–18:00 and "Night" 18:00–06:00 (planned 336 t per shift, 672 t per day at 28 t/h). The seeded 3 × 8 h A/B/C calendar and the 00:00 day cut of loss-accounting policy v3 are wrong. Every HDPE fixture in this plan uses 2 × 12 h from 06:00.
- **F0** Task 0.3 is an **as-is regression snapshot** (`test/baseline/hdpe-2026-11-asis.json`) of the current, wrongly configured data, used through Phases 1–3 to catch unintended changes. The corrected Marun setup, regenerated test data and the true baseline `hdpe-2026-11.json` are Task 4.11 — not in this plan.
- **Owner, 29 Nov (task 0.5):** operational values live in `.env`, not in code; plant business rules are NOT env.

## Global Constraints

- **Baseline compares (controller, 30 Nov, from the 0.3b review):** every phase-exit restore + export + compare runs the repeatable block in `server/pro-act-backend/scripts/foundation/BASELINE_RUNBOOK.md` (its `OUT` lies outside the repository, its time facts sit next to `OUT`, it compares the committed `test/baseline/hdpe-2026-11-asis.json` against `$OUT`). Wherever this plan says "Task 0.3 Step 8" or names `test/baseline/hdpe-2026-11-asis.pN.json` or `docs/foundation/time-facts-2026-11-29.txt` as an output, read the runbook block instead; never overwrite a committed baseline or time-facts file, and record the compare result plus the job-outcome counts in `08_PHASE_LOG.md`. Only P4 Task 4.11b writes a new committed baseline (`hdpe-2026-11.json`, the corrected one).
- Every schema change is a migration with a working `down` (`src/database/MIGRATIONS.md`); applied migrations are never edited; class `<Name><timestamp>`, file `<timestamp>-<Name>.ts`. New timestamps in this plan start at `1794800000000` (latest applied: `1794710000000-RuleRetireReason`).
- Every route, DTO or response change: flag it, run `npm run openapi:v2:update` (backend) and `npm run api:types` (root) to regenerate `src/api/v2/schema.d.ts`; commit `openapi/v2.json` and `schema.d.ts` with the change.
- `ValidationPipe` is whitelist + forbidNonWhitelisted: backend DTOs and frontend payloads change in the same task (see "Contract changes" below).
- Approved revisions are immutable; figure changes recalc drafts only; approved days get restatement proposals (decision 3).
- Integration tests only on `proact-test-postgres` (127.0.0.1:5434, `npm run test:int`). The baseline uses a separate database `proact_baseline` on that container, never `proact_test` (the harness recreates its schema) and never `proact` on `proact-postgres`. Seeding, dumps and full-plant e2e only after the owner says go.
- Files ≤ 400 lines, functions ≤ 40 lines, ≤ 4 parameters, no `any`, no `console.log`, named exports, kebab-case files, no new dependency.
- Tests per task (fixtures for maths, integration for SQL, Vitest for UI); lint + typecheck + the touched suites before a task is done; run tests in chunks; Vitest from `D:\` (uppercase drive). Backend lint without `--fix` for checks: `npx eslint "{src,test,scripts}/**/*.ts"`.
- Refer to the product as Traverse Forge. Every commit ends with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Instants on the wire: RFC 3339 with seconds and `Z` or `±HH:MM`. Dates on the wire: `YYYY-MM-DD` Gregorian, a real date. Storage: `timestamptz` UTC, half-open intervals.
- No server-side cache for the plant clock (two small indexed queries per request; YAGNI). Frontend: TanStack Query, `staleTime` 60 s, invalidated with calendar and plant-settings notices.
- Pre-flight rules (29 Nov, `.superpowers/sdd/2026-11-29-p0-p1-time-foundation/preflight.md`; list at the end of this plan):
  - Tasks 1.2 → 1.3 → 1.4 → 1.5 → 1.6 run strictly in sequence, never in parallel; each regenerates `openapi/v2.json` and `schema.d.ts` from its own HEAD; generated files are never hand-merged (A15, A22).
  - No empty test bodies and no test that cannot fail (an empty loop, an empty file scan, a `process.env` copy): every `it` asserts what its title claims before RED is accepted; reviewers reject anything else (C01, C02).
  - Shared test helpers (section below) are imported, never copied again (C03).
  - New calendar-definition rules (seconds on exclusion instants, Task 1.2; day start on a shift start, Task 1.5) apply only at the write boundary (create / update / publish in `calendar-versions.service`). Generating shifts for stored versions keeps today's validation, because published records are immutable and must keep generating (A04).
  - The root `.env.example` is a committed template, edited as F7 and spec 0.5 order; `.env` files are never read or edited (C08).
  - proact-postgres is never recreated without the owner's go-ahead and the `docker-compose.devdb.yml` override. Compose changes to its service take effect only when it is recreated (A08, C14).
  - Weekend days follow week start (A19, controller 29 Nov). `tenants.weekend_days` carries a temporary DB default `{6,7}` from Task 1.3 to Task 1.6. From Task 1.6, `weekStart` and `weekendDays` are both required at plant creation (Saturday and Thu + Fri pre-selected) and editable in Plant settings, so every tenant insert (seeders, fixtures, integration support and specs) names both values.

## Review Focus

1. **R1 DST day (America/New_York, day start 06:00):** operational day 2026-10-31 is 25 h (`2026-10-31T10:00:00Z` → `2026-11-01T11:00:00Z`), 2027-03-13 is 23 h (`2027-03-13T11:00:00Z` → `2027-03-14T10:00:00Z`); consecutive day windows touch with no gap or overlap, in TS and in SQL. Pinned: Task 1.3 (`plant-clock.spec.ts`, `plant-clock.int-spec.ts`).
2. **R4 timestamp without offset** (`2026-11-03T06:00:00`) on any API instant field → 400 naming the field; never read in the server zone. Pinned: Task 1.2 (`instant.validator.spec.ts`, `dto-instants.spec.ts`).
3. **Day-start change between calendar versions** (06:00 → 07:00 effective 2026-12-01, HDPE): 2026-11-30 runs `2026-11-30T02:30:00Z` → `2026-12-01T03:30:00Z` (25 h); `2026-12-01T03:00:00Z` (06:30 local) belongs to 2026-11-30. Pinned: Task 1.3.
4. **Plant without a published calendar:** the clock reports `dayStart: null`; every server path that needs a production day answers 422 `NO_PUBLISHED_CALENDAR`; nothing falls back to 00:00 or 06:00. Pinned: Tasks 1.3, 1.5.
5. **Instant just after local midnight on the 1st:** 03:00 Tehran on 1 Dec 2026 (`2026-11-30T23:30:00Z`, day start 06:00) is operational date 2026-11-30, month `2026-11` (Gregorian) / `1405-09` (Persian); 03:00 on 1 Dey 1405 (`2026-12-21T23:30:00Z`) is month `1405-09`, not `1405-10`. Pinned: Task 1.7 (month close "current month", alerts) and Task 1.3 (`monthKey`).

## Contract changes (OpenAPI) and payloads that must ship together

| Task | Route / DTO / view | Change | Frontend in the same task |
|---|---|---|---|
| 1.2 | every v2 (and remaining v1) instant field; date-only fields | instants: seconds + offset required (400 otherwise). Fields classified as dates (e.g. `ChangeRecordDto.changeDate`, Task 1.2) take `@IsOperationalDate()`: a real `YYYY-MM-DD` date, and an instant is 400 | none expected (instant payloads use `toISOString()`; `change-tool.tsx:64` already sends `plantToday(...)` for `changeDate`); `payload-contract.test.ts` must stay green |
| 1.3 | **new** `GET /v2/plant-clock` | response `PlantClockV2View` (Task 1.3); `calendarSystem` is described as "month calendar of reports and month close" (C10) | none (consumed in 1.8) |
| 1.4 | `POST /v2/sites` `timezone`; `CalendarDefinitionDto.timezone` on `POST` and `PATCH /v2/calendar-versions/:id` | value ≠ plant zone → 422 `TIMEZONE_NOT_PLANT_ZONE`. A plant zone change while a published calendar version exists stays refused by today's 409 `TIMEZONE_LOCKED` (no change; Task 1.4, A17c) | site dialog drops its zone input (`site-dialog.tsx`, `site-form-model.ts`) |
| 1.5 | `POST /v2/sites` `operationalDayStart` removed (400); `SiteV2View.operationalDayStart: string \| null` (derived); `LossAccountingVersionDto.dayStart` removed (400); loss-accounting view drops `dayStart`; calendar versions: 422 `DAY_START_OFF_SHIFT_BOUNDARY`, `DAY_START_DIFFERS_FROM_SITE` (also for a non-default site version whose day start ≠ the plant clock, with `details.siteId`), `DAY_START_DIFFERS_FROM_UNIT_OVERRIDE`, `OPERATIONAL_DAY_START_REQUIRED` | site dialog, `sites-section.tsx`, loss-accounting form/model, `types/sites.ts` |
| 1.6 | `POST /v2/tenants`: `weekStart` and `weekendDays` both required (400 without either); `PATCH /v2/tenants/:id/display-settings` + `weekendDays`; `PlantV2View` + `weekendDays` | plant create form (Saturday and Thu + Fri pre-selected, both always sent), settings weekend form, `types/` |

Column drops (`sites.timezone`, `sites.timezone_fallback`, `sites.operational_day_start`, `calendar_versions.timezone`) are **deferred to Phase 8** as one contract migration `DropDuplicateTimeColumns` (deviation from 04 table row 1.4, required by MIGRATIONS.md rule 2; Task 1.4 records it in `plans/DECISIONS.md`, C09). Phase 1 keeps `sites.timezone`, `sites.timezone_fallback` and `calendar_versions.timezone` written equal to the plant zone and unread. `sites.operational_day_start` becomes nullable and is no longer written (Task 1.5): a dated owner has no single site value (B-1.5 e). The hygiene test is in 1.5.

## Shared test fixture (created in Task 1.3, used by later tasks)

`server/pro-act-backend/test/fixtures/time/hdpe-clock.ts` (not a spec; imported by specs):

```ts
import type { PlantClockSettings } from '../../../src/domain/time/plant-clock';

/** F8: Marun runs 2 × 12 h from 06:00 — 28 t/h × 12 h = 336 t per shift, 672 t per production day (HD5502). */
export const HDPE_RATE_T_PER_H = 28;
export const HDPE_PLANNED_PER_SHIFT_T = 336;
export const HDPE_PLANNED_PER_DAY_T = 672;
export const HDPE_SHIFTS_06 = [
  { name: 'Day', startLocal: '06:00', endLocal: '18:00' },
  { name: 'Night', startLocal: '18:00', endLocal: '06:00' },
];
/** Only for the day-start-change cases (review focus 3, Task 1.5): the same pattern moved to 07:00. */
export const HDPE_SHIFTS_07 = [
  { name: 'Day', startLocal: '07:00', endLocal: '19:00' },
  { name: 'Night', startLocal: '19:00', endLocal: '07:00' },
];
export const HDPE_06: PlantClockSettings = {
  timeZone: 'Asia/Tehran', weekStart: 'saturday', weekendDays: [4, 5], calendarSystem: 'persian',
  dayStarts: [{ calendarVersionId: 'cv-hdpe-1', version: 1, effectiveFrom: '2026-10-01', effectiveTo: null, dayStart: '06:00' }],
};
export const HDPE_06_THEN_07: PlantClockSettings = { ...HDPE_06, calendarSystem: 'gregorian', dayStarts: [
  { calendarVersionId: 'cv-hdpe-1', version: 1, effectiveFrom: '2026-10-01', effectiveTo: '2026-12-01', dayStart: '06:00' },
  { calendarVersionId: 'cv-hdpe-2', version: 2, effectiveFrom: '2026-12-01', effectiveTo: null, dayStart: '07:00' },
] };
export const NEW_YORK_06: PlantClockSettings = {
  timeZone: 'America/New_York', weekStart: 'sunday', weekendDays: [6, 7], calendarSystem: 'gregorian',
  dayStarts: [{ calendarVersionId: 'cv-ny-1', version: 1, effectiveFrom: '2026-01-01', effectiveTo: null, dayStart: '06:00' }],
};
export const NO_CALENDAR: PlantClockSettings = { ...HDPE_06, dayStarts: [] };
```

## Shared test helpers (pre-flight C03)

| Helper | Created in | API | Used by |
|---|---|---|---|
| `server/pro-act-backend/test/support/source-scan.ts` | 0.5b | `sourceFiles(root = 'src'): string[]`: the `.ts` files under the backend root, as paths relative to that root with `/` separators (`src/main.ts`), skipping `*.spec.ts`, `*.int-spec.ts` and `.d.ts`. `grepSources(pattern: RegExp, options?: { except?: readonly string[] }): string[]`: the `sourceFiles()` whose text matches, minus paths that start with an `except` entry. Both resolve from the helper's own `__dirname`, never from the cwd | hygiene specs of 0.5b, 1.2, 1.5, 1.6 |
| `server/pro-act-backend/test/support/dto-validation.ts` | 1.2 | `rejectedFields(dto: Type<unknown>, input: Record<string, unknown>): Promise<string[]>`: follows `production-event-list-query.dto.spec.ts` (`createValidationPipe().transform(...)`) and returns the sorted `ValidationFailedException.fieldErrors[].field`, or `[]` when the input is valid | DTO specs of 1.2, 1.5, 1.6 |
| `src/test/source-scan.ts` (frontend, next to `code-hygiene.test.ts`) | 1.8a | `offenders(patterns: readonly RegExp[]): string[]`: the `src/` `.ts`/`.tsx` files (skipping `*.test.*`, `*.spec.*` and `.d.ts`) whose text matches any pattern, as `src/`-relative `/` paths | hygiene tests of 1.8a, 1.8b |

The six existing local copies of `rejectedFields` stay as they are. Every hygiene test also asserts that its scan is not empty (backend `expect(sourceFiles()).toContain('src/main.ts')`, frontend `expect(offenders([/./])).toContain('src/main.tsx')`), so a broken scan cannot pass.

---

## Phase 0 — Safety net

### Task 0.2: Branch check

**Files:** none.

- [ ] **Step 1: Verify the branch**

Run: `git rev-parse --abbrev-ref HEAD` → `fix/foundation`. Run: `git log --oneline -1 feat/forge-redesign` and `git merge-base --is-ancestor feat/forge-redesign fix/foundation; echo $?` → `0`.

- [ ] **Step 2: Clean start**

Run: `git status --short` → no modified tracked source files under `src/`, `server/pro-act-backend/src/`. Untracked `docs/foundation/`, `.claude/` worktrees and `xlsx from sme/` are allowed; do not commit them in this plan's tasks (`git add` only the files each task names).

### Task 0.3: As-is regression snapshot and zero-tolerance compare (F0 step 1)

The HDPE-TRAIN 1–14 Nov data is exported **as it is** — built on the wrong 3 × 8 h calendar and the 00:00 day cut (F8). It is good enough to catch unintended changes in Phases 1–3, not the truth about Marun; nothing in this task corrects the setup (Task 4.11 does).

**Files:**
- Create: `server/pro-act-backend/scripts/foundation/baseline-figures.ts` (pure flatten + diff)
- Create: `server/pro-act-backend/scripts/foundation/baseline-figures.spec.ts`
- Create: `server/pro-act-backend/scripts/foundation/export-baseline.ts` (HTTP CLI; one function per report kind, each ≤ 40 lines, C06)
- Create: `server/pro-act-backend/scripts/foundation/compare-baseline.ts` (CLI)
- Create: `server/pro-act-backend/scripts/foundation/time-facts.sql` (read-only facts; Task 1.5 reads its T06 count and its seconds-less exclusion count, A04)
- Create: `server/pro-act-backend/scripts/foundation/BASELINE_RUNBOOK.md` (the restore commands below, verbatim; env variable names only, never a password, B-0.3 c)
- Output: `server/pro-act-backend/test/baseline/hdpe-2026-11-asis.json` (the name `hdpe-2026-11.json` is reserved for the corrected baseline of Task 4.11)

**Interfaces:**
- Produces: `type Figure = string | number | boolean | null`; `interface BaselineFile { meta: { tenantCode: string; window: { from: string; to: string }; gitCommit: string; dumpFile: string; exportedAt: string }; figures: Record<string, Figure> }`; `flattenFigures(source: unknown, prefix: string): Record<string, Figure>`; `interface FigureDiff { key: string; before: Figure | undefined; after: Figure | undefined }`; `diffFigures(before: BaselineFile, after: BaselineFile): FigureDiff[]` (sorted by key; tolerance 0; decimal strings compared as strings).
- Key rule of `flattenFigures` (B-0.3 a, b):
  - Array items are keyed by their identity keys `unitCode, localDate, shiftName, reasonCode, kind, key, metric`, in that order, using the ones present and non-null. Identity keys become path segments, not figures. Array indexes and array property names never appear in a key.
  - Volatile keys matching `/(Id|Ids|At)$|^(id|fingerprint|etag|rowVersion)$/` are dropped. The match is case-sensitive, so `flat`, `paid` and `valid` are kept.
  - A key produced twice throws `Error('duplicate figure key <key>')` instead of overwriting a figure.
- The exporter calls each report **once per unit** (`unitIds=<id>`) and passes the prefix `<report>/<unitCode>`, because report rows carry `unitId` but no `unitCode` (`loss-statement/statement-rows.ts:18-25`). Instant parameters are `date.toISOString()` (seconds and `Z`). Query strings are built with `URLSearchParams` (A02). When two arrays of one response collide (e.g. per-day rows and a `total` array), the exporter flattens them under separate prefixes (`<report>/<unitCode>/total`). It never weakens the duplicate check.

- [ ] **Step 1: Write the failing test** (`baseline-figures.spec.ts`)

```ts
it('flattens nested report figures into stable keys and drops volatile ids and timestamps', () => {
  const flat = flattenFigures({ items: [{ unitCode: 'Extruder1', localDate: '2026-11-03', shortfall: '41.530', calculationRunId: 'r1', computedAt: '2026-11-29T10:00:00Z' }] }, 'statement');
  expect(flat).toEqual({ 'statement/Extruder1/2026-11-03/shortfall': '41.530' });
});
it('keeps keys that merely end in "at" or "id" (case-sensitive volatile rule)', () => {
  expect(flattenFigures({ flat: 1, paid: true, valid: false, unitId: 'u1', createdAt: 'x', id: 'y' }, 'r')).toEqual({ 'r/flat': 1, 'r/paid': true, 'r/valid': false });
});
it('keys KPI groups by key and their metrics by metric (kpi-reports-v2.view.ts ReportGroupView)', () => {
  expect(flattenFigures({ groups: [{ key: '2026-11-03', label: '3 Nov', metrics: [{ metric: 'availability', value: '0.912' }] }] }, 'oee-day/Extruder1'))
    .toEqual({ 'oee-day/Extruder1/2026-11-03/label': '3 Nov', 'oee-day/Extruder1/2026-11-03/availability/value': '0.912' });
});
it('throws on a duplicate key instead of overwriting a figure', () => {
  expect(() => flattenFigures({ items: [{ localDate: '2026-11-03', shortfall: '1' }, { localDate: '2026-11-03', shortfall: '2' }] }, 'statement/Extruder1'))
    .toThrow('duplicate figure key statement/Extruder1/2026-11-03/shortfall');
});
it('reports a changed, an added and a removed figure; equal files give no diff', () => {
  const a = file({ 'oee/Extruder1/2026-11-03/availability': '0.912', 'downtime/Extruder1/2026-11-03/seconds': 7200 });
  const b = file({ 'oee/Extruder1/2026-11-03/availability': '0.913', 'statement/BAG1/2026-11-03/actual': '640.000' });
  expect(diffFigures(a, a)).toEqual([]);
  expect(diffFigures(a, b).map((d) => d.key)).toEqual(['downtime/Extruder1/2026-11-03/seconds', 'oee/Extruder1/2026-11-03/availability', 'statement/BAG1/2026-11-03/actual']);
});
```

- [ ] **Step 2: Run** `npx jest scripts/foundation/baseline-figures.spec.ts` → FAIL "Cannot find module './baseline-figures'".
- [ ] **Step 3: Implement** `flattenFigures` and `diffFigures` in `baseline-figures.ts`.
- [ ] **Step 4: Run** the spec → PASS.
- [ ] **Step 5: Implement the CLIs.** `export-baseline.ts` reads `BASELINE_API` (e.g. `http://127.0.0.1:4014/api`), `BASELINE_EMAIL`, `BASELINE_PASSWORD`, `BASELINE_OUT` and `BASELINE_DUMP` from the environment. Scripts are outside the `src/` config hygiene rule, and the password is never written to a file. It signs in (`POST /auth/login`) and resolves the HDPE-TRAIN unit ids by code (POLY1, DRY1, Extruder1, BAG1). Then, **once per unit** (`unitIds=<id>`, keys prefixed `<report>/<unitCode>`), it exports for the window `from=2026-10-31T20:30:00Z` (1 Nov 00:00 Tehran) `to=2026-11-14T20:30:00Z`:
  - `GET /v2/reports/loss-statement` with `revision=provisional` and again with `revision=approved` (all pages);
  - `GET /v2/reports/loss-tree`, once with `groupBy=reason` and once with `groupBy=kind` ("loss lines by kind/reason", spec 04 0.3), for each day window. That makes 14 days × 2 calls per unit. Day d runs `${d−1}T20:30:00Z` → `${d}T20:30:00Z` (00:00 Tehran to 00:00 Tehran);
  - `GET /v2/reports/downtime?groupBy=day`, `GET /v2/reports/oee?groupBy=day` and `GET /v2/reports/oee?groupBy=week` over the window;
  - `GET /v2/reports/reconciliation-trend?groupBy=month` over the window. With the week-grouped OEE, this makes P1's week-start and month-key changes visible (A03);
  - `GET /v2/period-change-proposals` (open ones; their per-period deltas = the restatements of approved days): per unit when the route takes `unitIds`, else keyed by the identity list (a collision throws).
  Every instant parameter is `date.toISOString()`, never `+03:30`: a raw `+` in a query string decodes to a space, and Task 1.2 refuses seconds-less instants (A02). `compare-baseline.ts <before.json> <after.json>` writes one line per `FigureDiff` (`key  before → after`) and exits 1 when there is any; otherwise it writes `0 differences` and exits 0. Both CLIs write through `process.stdout.write` / `process.stderr.write`, never `console.log` (B-0.3 d).
- [ ] **Step 6: Write `time-facts.sql`** (SELECT only) for tenant `code = 'HDPE-TRAIN'`:
  - tenant `timezone, calendar_system, week_start`;
  - latest approved `month_close` body `weekendDays, financialCalendar` (`accounting_policies.policy_kind = 'month_close' AND approved_at IS NOT NULL`);
  - latest approved `loss_accounting` body `grain, dayStart`;
  - every site `name, timezone, timezone_fallback, operational_day_start, is_default`;
  - every non-draft calendar version `site_id, unit_id, version, state, effective_from, effective_to, timezone, operational_day_start, shift_templates`;
  - count of versions whose `operational_day_start` is no template's `startLocal` (T06);
  - count of versions with an `exclusions[].from` or `.to` that has no seconds (`jsonb_array_elements(exclusions)`, value not matching `T\d{2}:\d{2}:\d{2}`). These legacy rows are refused at write time from Task 1.2 on but must keep generating shifts (A04);
  - sites / versions whose zone ≠ tenant zone (T13).
- [ ] **Step 7: STOP — owner go-ahead required.** Ask the owner: "May I dump `proact` read-only from proact-postgres and restore it into proact-test-postgres as `proact_baseline`?" Do not continue without an explicit yes. Steps 8–9 run only after Task 0.5b is green: the start line uses the validated configuration (A01).
- [ ] **Step 8: Restore and run (after the go-ahead)** — exactly as written into `BASELINE_RUNBOOK.md`. The runbook first states (C13): "the throwaway DB lives in RAM (`docker-compose.testdb.yml` mounts its data dir on tmpfs). `proact_baseline` is lost on any container restart or `npm run testdb:down`, so every run restores from the dump file. Never run `testdb:down` in the middle of an export." The start line sets every value it needs itself and never relies on the untracked `.env` (A01). `DB_MIGRATIONS_RUN=true` makes the branch's migrations run on boot (`run-migrations-on-boot.ts` is opt-in). Long raw and sample retention means no sweep deletes window data on a later re-run (throwaway DB only). The export line sets four `BASELINE_*` values; `BASELINE_PASSWORD` must already be set in the operator's shell and is never written down.

```bash
docker exec proact-postgres pg_dump -U postgres -Fc proact > D:/HMI_Project_Usama/backups/proact-2026-11-29-baseline.dump   # read-only
cd server/pro-act-backend && npm run testdb:up
docker exec proact-test-postgres createdb -U postgres proact_baseline
docker exec -i proact-test-postgres pg_restore -U postgres -d proact_baseline --no-owner --no-privileges < D:/HMI_Project_Usama/backups/proact-2026-11-29-baseline.dump
docker exec proact-test-postgres psql -U postgres -d proact_baseline -c "UPDATE integration_connections SET is_active = false; UPDATE pi_connections SET is_active = false;"   # throwaway DB only: no broker/PI intake
cross-env DB_HOST=127.0.0.1 DB_PORT=5434 DB_NAME=proact_baseline DB_USERNAME=postgres DB_PASSWORD=postgres PORT=4014 PROCESS_ROLE=all DB_MIGRATIONS_RUN=true RAW_RETENTION_DAYS=3650 SAMPLE_RETENTION_DAYS=3650 npm run start   # separate terminal; never relies on .env
# POST /api/v2/production-periods/recalculate {"from":"2026-10-31T20:30:00Z","to":"2026-11-14T20:30:00Z"} (Idempotency-Key) as admin@hdpe-train.mpc
# wait until: psql -d proact_baseline -c "SELECT count(*) FROM actuals_jobs WHERE state IN ('queued','running')"  → 0
docker exec -i proact-test-postgres psql -U postgres -d proact_baseline < scripts/foundation/time-facts.sql > ../../docs/foundation/time-facts-2026-11-29.txt
# BASELINE_PASSWORD: set in the operator's shell beforehand, never written here
BASELINE_API=http://127.0.0.1:4014/api BASELINE_EMAIL=admin@hdpe-train.mpc BASELINE_DUMP=D:/HMI_Project_Usama/backups/proact-2026-11-29-baseline.dump BASELINE_OUT=test/baseline/hdpe-2026-11-asis.json npx ts-node scripts/foundation/export-baseline.ts
```

- [ ] **Step 9: Prove determinism.** Restore again (drop + recreate `proact_baseline`, steps above), export to `test/baseline/hdpe-2026-11-asis.rerun.json`, run `npx ts-node scripts/foundation/compare-baseline.ts test/baseline/hdpe-2026-11-asis.json test/baseline/hdpe-2026-11-asis.rerun.json` → `0 differences`. Delete the rerun file.
- [ ] **Step 10: Commit**

```bash
git add server/pro-act-backend/scripts/foundation server/pro-act-backend/test/baseline/hdpe-2026-11-asis.json docs/foundation/time-facts-2026-11-29.txt
git commit -m "chore(foundation/p0): HDPE-TRAIN 1–14 Nov as-is regression snapshot and zero-tolerance compare (0.3, F0 step 1)"
```

Phases 1–3 each end with Step 8 (restore from the same dump) + export + compare against `hdpe-2026-11-asis.json`; each diff must map to a fault ID fixed in that phase.

### Task 0.4: Green-start log

**Files:** Create `docs/foundation/08_PHASE_LOG.md`.

- [ ] **Step 1: Backend checks in chunks** (from `server/pro-act-backend`): `npx eslint "{src,test,scripts}/**/*.ts"`; `npx tsc --noEmit -p tsconfig.json`; `npx jest src/domain --selectProjects unit`, then `src/v2`, `src/calendar src/close src/notifications src/periods`, the rest of `src`, `scripts`; `npx jest --selectProjects fixtures`.
- [ ] **Step 2: Frontend checks in chunks** (from `D:\HMI_Project_Usama\ProAct`): `npm run lint`; `npm run typecheck`; `npx vitest run src/lib src/api`, then `src/features/<area>` folder by folder.
- [ ] **Step 3: Record** in `08_PHASE_LOG.md` a "Green start (P0.4)" section: date, commit, each command, pass/fail counts, and every pre-existing failure verbatim (test name + first error line). Later tasks are not blamed for these.
- [ ] **Step 4: Commit** `git add docs/foundation/08_PHASE_LOG.md && git commit -m "docs(foundation/p0): green-start log (0.4)"`.
- [ ] **Step 5 (addendum, A05 — must be done before Task 1.1 starts): Integration green start.** From `server/pro-act-backend`: `npm run testdb:up`, then `npm run test:int -- <files>` in chunks by feature (`test/integration/calendar*`, `…/month-close*`, `…/pla-reports*`, `…/exports*`, `…/work-*`, `…/*-migration*`, then the rest a few files at a time). Append an "Integration green start (P0.4 addendum)" section to `08_PHASE_LOG.md` with the commit, each chunk and its pass/fail counts, and every pre-existing failure verbatim (test name + first error line). Commit `git add docs/foundation/08_PHASE_LOG.md && git commit -m "docs(foundation/p0): integration green start (0.4 addendum)"`. Task 1.9 compares against this list as well. P1 adds NOT NULL columns that can break fixtures outside the touched specs.

### Task 0.5a: Configuration module (schema, load-once, refuse invalid start)

**Files:**
- Create: `server/pro-act-backend/src/config/app-config.ts` (`loadAppConfig`, `appConfig`, `AppConfigError`, `AppConfig`, `SECRET_KEYS`, `BooleanConfigKey`)
- Create: `server/pro-act-backend/src/config/schema/{database,http,auth,jobs,intake,mqtt,retention,exports,realtime,calendar}.config.ts` (one class each, flat env key names as properties, default assigned once on the property)
- Create: `server/pro-act-backend/src/config/schema/env-parsers.ts` (`@EnvInt()`, `@EnvBoolean()`: explicit `@Transform`s, B-0.5a b)
- Create: `server/pro-act-backend/src/config/app-config.spec.ts`, `src/config/env-example.spec.ts`
- Create: `server/pro-act-backend/src/bootstrap-api.ts` and `src/bootstrap-worker.ts`: today's `bootstrap()` / `setupSwagger()` from `main.ts` and `bootstrapWorker()` from `worker.ts`, moved unchanged (A07)
- Modify: `.env.example` (root; a committed template, edited per F7 and spec 0.5; `.env` is never touched, B-0.5a e / C08). New section "Application (backend API + worker)" written **commented out**: every non-secret schema key as `# KEY=default`, secrets as `# KEY=` (no value), one comment line each. The existing docker lines (`#DB_HOST=postgres`, `JWT_SECRET=change-me-…`) stay as they are, because this file is also the docker compose env file (B-0.5a d)
- Modify: `server/pro-act-backend/env.template` — keep only local-dev connection values; first line points to `../../.env.example` for every other key
- Modify: `server/pro-act-backend/src/main.ts`, `src/worker.ts` → thin entry points (A07, below)
- Modify: `docs/foundation/08_PHASE_LOG.md` (two intentional changes logged, Step 3)

**Interfaces:**
- Produces: `loadAppConfig(env: NodeJS.ProcessEnv): AppConfig` (pure; empty string = unset; throws `AppConfigError`); `class AppConfigError extends Error { constructor(problems: ReadonlyArray<{ key: string; reason: string }>); readonly problems: ReadonlyArray<{ key: string; reason: string }>; readonly keys: string[] }` (`keys` = the problems' keys, sorted and unique; message = one `KEY: reason` line per problem; Task 1.1 throws it for `TZ`, A07); `appConfig(): AppConfig` (runs `dotenv.config()` once, then `loadAppConfig(process.env)` once, memoised); `type AppConfig = DatabaseConfig & HttpConfig & AuthConfig & JobsConfig & IntakeConfig & MqttConfig & RetentionConfig & ExportsConfig & RealtimeConfig & CalendarConfig`; `type BooleanConfigKey` (the `AppConfig` keys whose value is `boolean`; used by `PublicIf` in 0.5b); `SECRET_KEYS: readonly string[]` (every credential key: `JWT_SECRET`, `DB_PASSWORD`, …); `configDefaults(): Record<string, string>` (each **non-secret** key's default as `.env.example` text).
- Thin entry points (A07). `main.ts` and `worker.ts` statically import only `reflect-metadata`, `@nestjs/common` (`Logger`) and `src/config`. `appConfig()` runs inside `try/catch`: an `AppConfigError` is logged once (`Logger('Config').error(message)`) and the process exits with code 78; any other error is rethrown. Then `await import('./bootstrap-api')` runs, or `./bootstrap-worker` for `PROCESS_ROLE=worker`. No module that reads env or config at import time (`AppModule`, `WorkerModule`, `auth/jwt.constants.ts:9`) is loaded before the check. Task 1.1 adds `pinProcessTimeZone()` before `appConfig()` in the same `try`.
- `DB_SCHEMA: string | null`: empty → null. The lowercase-identifier check `^[a-z_][a-z0-9_]*$` moves into the schema (A08).
- Parsing (B-0.5a b): **no `enableImplicitConversion`**, because it turns every non-empty string into `true` for a boolean (`'false'` → `true`). Integer keys use `@EnvInt()` (`Number(value)` of a non-empty string, so `'abc'` → NaN fails `@IsInt()`). Boolean keys use `@EnvBoolean()`: `'true'` → true, `'false'` → false, and anything else stays the raw string so that `@IsBoolean()` fails.
- Values pinned by the spec (new keys): `RAW_RETENTION_DAYS=30`, `SAMPLE_RETENTION_DAYS=90`, `CALENDAR_HORIZON_DAYS=90`, `CALENDAR_BACKFILL_DAYS=366`, `PERIOD_MATERIALIZE_MAX_DAYS=92`, `REPORT_MAX_WINDOW_DAYS=400`, `FLOW_MAX_DEPTH=8`, `MQTT_MAX_FUTURE_SKEW_SECONDS=300`, `MQTT_MAX_PAST_DAYS=400`, `MQTT_SESSION_EXPIRY_SECONDS=86400` (today's `MQTT_DEFAULTS`), `MQTT_KEEPALIVE_SECONDS=60`, `PERIOD_SAMPLE_CAP=50000`. Every existing `envInt(name, default)` keeps its current default (list: `grep -rhoE "envInt\('[A-Z_0-9]+', *[^)]+\)" src`).
- Retention defaults (A06, decisions of record): `AUDIT_REQUEST_LOG_RETENTION_DAYS=30` and `AUDIT_TRAIL_RETENTION_DAYS=30` (owner 2026-10-14; compose passes 30 today, so docker keeps 30 when 0.5b passes the keys through), `RAW_RETENTION_DAYS=30` (D27), `SAMPLE_RETENTION_DAYS=90` (F2).
- `PORT` default 4004 (B-0.5a c): CLAUDE.md says the API "must run on 4004". Today's `main.ts:96` falls back to 3000; the change is intentional and logged.
- **Decided (owner, 29 Nov, decision 27):** `RAW_RETENTION_DAYS=30`; `docker-compose.yml` stops passing 365 and passes the value through. `MQTT_MAX_PAST_DAYS=400` replaces today's 7-day default (`intake/adapters/mqtt/time-rules.ts:26`) on purpose: raw retention (30 days) is independent of how old a correction may be — a late correction with a higher revision must still apply (06 contract §4.6).
- **`JWT_SECRET`:** no silent fallback in production. With `NODE_ENV=production`, start-up fails when it is missing, shorter than 32 characters or equal to `changeme`; outside production the fallback stays with a logged warning. Test: `loadAppConfig({ NODE_ENV: 'production', JWT_SECRET: 'changeme' })` throws naming `JWT_SECRET`.
- **Not in env (do not move):** `NOTIFY_*` (→ plant settings, decision 26), `CONCURRENT_PRODUCTS` (→ per unit, 6.6), flow look-back / buffer age, coding gates, micro-stop, duplicate window, RCA triggers, cadence; PI and external-report keys (deleted with their code in P8). `TZ` is not a key: fixed to UTC (Task 1.1).

- [ ] **Step 1: Write the failing tests**

```ts
// app-config.spec.ts
const keysOf = (env: NodeJS.ProcessEnv): string[] => { try { loadAppConfig(env); return []; } catch (e) { return (e as AppConfigError).keys; } };
it('applies schema defaults when keys are unset or empty', () => {
  const config = loadAppConfig({ PORT: '', JWT_SECRET: 's' });
  expect(config.PORT).toBe(4004);                          // CLAUDE.md: the API runs on 4004 (was `|| 3000`)
  expect(config.CALENDAR_HORIZON_DAYS).toBe(90);
  expect(config.FLOW_MAX_DEPTH).toBe(8);
  expect(config.AUDIT_REQUEST_LOG_RETENTION_DAYS).toBe(30);
  expect(config.AUDIT_TRAIL_RETENTION_DAYS).toBe(30);
  expect(config.RAW_RETENTION_DAYS).toBe(30);
  expect(config.SAMPLE_RETENTION_DAYS).toBe(90);
  expect(config.DB_SCHEMA).toBeNull();
});
it('parses booleans explicitly: "false" is false and "true" is true', () => {
  expect(loadAppConfig({ JWT_SECRET: 's', DB_SSL: 'false' }).DB_SSL).toBe(false);
  expect(loadAppConfig({ JWT_SECRET: 's', DB_SSL: 'true' }).DB_SSL).toBe(true);
});
it('refuses to start and names every invalid key', () => {
  expect(() => loadAppConfig({ PORT: 'abc', DB_POOL_MAX: '0', DB_SSL: 'maybe', DB_SCHEMA: 'Forge' })).toThrow(AppConfigError);
  expect(keysOf({ PORT: 'abc', DB_POOL_MAX: '0', DB_SSL: 'maybe', DB_SCHEMA: 'Forge' })).toEqual(['DB_POOL_MAX', 'DB_SCHEMA', 'DB_SSL', 'PORT']);
});
it('refuses a missing, default or short JWT_SECRET in production and names it', () => {
  for (const JWT_SECRET of [undefined, 'changeme', 'x'.repeat(31)]) {
    expect(keysOf({ NODE_ENV: 'production', JWT_SECRET })).toContain('JWT_SECRET');
  }
  expect(keysOf({ NODE_ENV: 'production', JWT_SECRET: 'x'.repeat(32) })).not.toContain('JWT_SECRET');
  expect(keysOf({ NODE_ENV: 'development' })).not.toContain('JWT_SECRET');   // outside production: fallback + logged warning
});
// env-example.spec.ts
// parseEnvExample(text) reads only the "Application (backend API + worker)" section (its header line up to the next
// section header) and accepts `KEY=v` and `# KEY=v` lines, so the docker section's `#DB_HOST=postgres` is never read.
it('documents every non-secret schema key in the Application section of .env.example with the schema default', () => {
  const documented = parseEnvExample(readFileSync(join(__dirname, '../../../../.env.example'), 'utf8'));
  expect(documented).toMatchObject(configDefaults());
  for (const key of SECRET_KEYS) expect(documented[key]).toBe('');   // listed as `# KEY=`, never with a value
});
```

- [ ] **Step 2: Run** `npx jest src/config` → FAIL (module missing).
- [ ] **Step 3: Implement** the schema classes. Use class-validator `@IsInt() @Min(1)`, `@IsIn([...])`, `@IsBoolean()` and `@IsOptional()`, together with the `@EnvInt()` / `@EnvBoolean()` transforms of `env-parsers.ts`. Map `''` to `undefined`, then call `plainToInstance(..., { exposeDefaultValues: true })` **without** `enableImplicitConversion`. Run `validateSync` per class and collect `{ key: property, reason }` for every error, plus the cross-key rules (`JWT_SECRET` in production, `DB_SCHEMA` identifier). Keep each key's current required/optional semantics, except where this task pins a value: `PORT` 4004, the four retention defaults, and `JWT_SECRET` in production. The Interfaces text above wins over the old fallback (B-0.5a a). Log in `08_PHASE_LOG.md`: "PORT defaults to 4004 (was `|| 3000`; intentional, CLAUDE.md)" and "production `.env` needs a ≥ 32-character `JWT_SECRET`; start-up refuses a missing, `changeme` or shorter secret".
- [ ] **Step 4: Write the `.env.example` section** (commented out, secrets as `# KEY=`) and trim `env.template`. Run `npx jest src/config` → PASS.
- [ ] **Step 5: Wire start-up.** Move the bodies into `bootstrap-api.ts` / `bootstrap-worker.ts` and turn `main.ts` / `worker.ts` into the thin entry points described above. The `require.main === module` guard stays in `worker.ts`. Verify: `cross-env PORT=abc npm run start` → one `Config` error line naming `PORT`, no stack trace, exit code 78 (`echo $?`).
- [ ] **Step 6: Commit** `git add server/pro-act-backend/src/config server/pro-act-backend/src/main.ts server/pro-act-backend/src/worker.ts server/pro-act-backend/src/bootstrap-api.ts server/pro-act-backend/src/bootstrap-worker.ts .env.example server/pro-act-backend/env.template docs/foundation/08_PHASE_LOG.md && git commit -m "feat(foundation/p0): one validated configuration module (0.5a)"`.

### Task 0.5b: Move every scattered env read and the listed constants into the config

**Files:**
- Modify: every file listed by `grep -rlnE "process\.env|envInt\(" server/pro-act-backend/src --include=*.ts | grep -v spec` (29 `process.env` files, 51 `envInt` calls today) except the allowlist below and `src/database/migrations/` (applied migrations are never edited; `1794010200000-RestatementPostingSourceStatus.ts:66` keeps its read, B-0.5b b); `src/common/helpers/time-bounds.ts` (delete `envInt`); `src/database/data-source.ts`, `src/database/connection-env.ts` (take `AppConfig`, drop `dotenv.config()`); `src/app.module.ts` (drop `dotenv.config()`); `src/common/retention/retention-policy.ts` (reads config)
- Modify (constants → config): `src/calendar/calendar-publish.service.ts:24-26` (`HORIZON_DAYS`, `BACKFILL_DAYS`), `src/periods/periods.service.ts:19` (`MATERIALIZE_MAX_DAYS`), `src/v2/reports/report-scope.ts:17` (`MAX_DAYS`), `src/domain/accounting/flow-propagation.ts:19` (takes `maxDepth` as a parameter; the domain never reads config, B-0.5b d) and `src/plant-model/flow-inputs.loader.ts:148-155` (passes `appConfig().FLOW_MAX_DEPTH` into the domain and as `$5`, replacing `depth < 32`), `src/intake/adapters/mqtt/time-rules.ts:25-26`, `src/intake/adapters/mqtt/mqtt-config.ts:61-62` (`MQTT_DEFAULTS`), `src/periods/actuals-inputs.loader.ts:60` (`PERIOD_SAMPLE_CAP`)
- Modify: `src/common/decorators/public.decorator.ts` (`PublicIf(key: BooleanConfigKey)`; `isPublicRoute` reads `appConfig()[key]` instead of `process.env[envVar]`, B-0.5b e), `public.decorator.spec.ts`, `src/auth/auth.controller.ts:61`
- Modify: `src/config/app-config.ts`: add `resetAppConfigForTests(): void`, which drops the memoised config (B-0.5b f)
- Create: `server/pro-act-backend/src/config/legacy-env-readers.ts` (allowlist: file → keys → removing phase), `src/config/legacy-env.ts` (`legacyEnvInt(name: string, fallback: number): number`, the one copy the allowlisted files import until their phase; B-0.5b c, C04) and `src/config/config-hygiene.spec.ts`
- Create: `server/pro-act-backend/test/support/source-scan.ts` (shared helper, see "Shared test helpers"; C03)
- Modify (integration specs that set `process.env` at runtime; each calls `resetAppConfigForTests()` after changing `process.env` and again after restoring it, B-0.5b f): `test/integration/setup-env.ts`, `support/use-test-database.ts`, `support/export-world.ts`, `support/pi-certification.ts`, `exports.int-spec.ts`, `rca-case-export.int-spec.ts`, `tenancy.int-spec.ts`, `v1-admin-access.int-spec.ts`, `write-access-coverage.int-spec.ts`, `mqtt-adapter.int-spec.ts`, `legacy-realtime-scope.int-spec.ts`, `realtime-scope.int-spec.ts`, `domain-events.int-spec.ts`, `plans-generation.int-spec.ts`, `intake-jobs.int-spec.ts`, `intake-core.int-spec.ts`
- Modify: `docker-compose.yml` `x-backend-env` (A06):
  - Keep as values the docker network mappings: `DB_HOST: ${DB_HOST:-postgres}`, `DB_NAME: ${POSTGRES_DB:-proact}`, `MQTT_URL` → `mqtt://mqtt:1883`, `KAFKA_BROKERS` → `kafka:29092`, and any other value that names a compose service.
  - Keep any compose default that differs from the schema default where no decision changes it.
  - Pass every other key through as `${KEY:-}` (F7: keys are listed in compose).
  - `RAW_RETENTION_DAYS` stops passing 365 (decision 27). The audit keys pass through and get the schema default 30.
  - Keep the required `:?` guards on secrets.

**Interfaces:**
- Consumes: `appConfig()` (0.5a). Produces for 1.1: `AppConfig` fields `DB_SCHEMA: string | null`, `DB_SSL`, … read by `sessionPoolOptions(config)` (Task 1.1).
- Allowlist (the only `process.env` / `envInt` reads left outside `src/config` and `src/database/migrations/`): `src/notifications/work-reminder-config.ts` (`NOTIFY_*` → P6.6), `src/plans/plan-period-generator.service.ts` (`CONCURRENT_PRODUCTS` → P6.6), PI files (`PI_*` → P8.1: `pi-batch`, `pi-client-factory`, `pi-frame-reader`, `pi-inventory`), external-report files (`EXTERNAL_REPORT_*` → P8.1). Those files import the one `legacyEnvInt` from `src/config/legacy-env.ts` (no local copies) until their phase.
- Readers read `appConfig()` at call time (inside the function body), so a spec that changes `process.env` and calls `resetAppConfigForTests()` sees the new value.

- [ ] **Step 1: Write the failing hygiene test** (paths come normalised from the shared helper, so the test also holds on Windows, B-0.5b a)

```ts
it('reads process.env and envInt only inside src/config, applied migrations or an allowlisted legacy reader', () => {
  expect(sourceFiles()).toContain('src/main.ts');   // the scan is not empty
  const offenders = grepSources(/process\.env|envInt\(/, { except: ['src/config/', 'src/database/migrations/'] })
    .filter((f) => !(f in LEGACY_ENV_READERS));
  expect(offenders).toEqual([]);
});
```

`public.decorator.spec.ts`: rewrite its existing case "opens a @PublicIf() route only while its flag is true" to use `PublicIf('AUTH_ALLOW_PUBLIC_REGISTRATION')`. Set the key through `process.env` and call `resetAppConfigForTests()` before each assertion. Keep both existing assertions (flag unset → guarded; `'true'` → public) and add one for `'false'` → guarded, which implicit conversion would have opened.

- [ ] **Step 2: Run** `npx jest src/config/config-hygiene.spec.ts` → FAIL listing ~29 files.
- [ ] **Step 3: Migrate** each reader to `appConfig().<KEY>` (module-level constants become functions or are read inside the function body, so tests can load a config); delete `envInt` from `time-bounds.ts`; allowlisted files switch to `legacyEnvInt`; `PublicIf` takes a `BooleanConfigKey`.
- [ ] **Step 4: Run** hygiene spec → PASS; then the suites of every touched folder in chunks (`npx jest src/common`, `src/auth`, `src/intake`, `src/periods`, `src/calendar`, `src/exports`, `src/v2/reports`, `src/domain/accounting`, `src/plant-model`) and `npx tsc --noEmit -p tsconfig.json` → green except failures already in `08_PHASE_LOG.md`. Then run the 16 integration files listed above in chunks of 3–4 (`npm run test:int -- <files>`) → no failure beyond the integration green start (0.4 Step 5).
- [ ] **Step 5: Compose.** Save `docker compose config` output before the edit, edit `x-backend-env` as described above, and render again. Diff the backend and worker `environment`. The only differences allowed are `RAW_RETENTION_DAYS` (365 → unset = 30, decision 27) and keys newly listed with an empty value; every docker network value must render exactly as before. Put the diff summary in the commit body.
- [ ] **Step 6: Commit** `git commit -m "refactor(foundation/p0): every operational env read and constant through src/config (0.5b)"` (add only the touched files, including `test/support/source-scan.ts` and the integration files).

---

## Phase 1 — Time foundation

### Task 1.1: Pin Node and Postgres to UTC

**Files:**
- Create: `server/pro-act-backend/src/config/process-time-zone.ts`, `src/config/process-time-zone.spec.ts`
- Modify: `src/main.ts`, `src/worker.ts` (the 0.5a thin entry points: `pinProcessTimeZone(); appConfig();` inside the same `try/catch`, before the dynamic `import('./bootstrap-…')`, A07), `src/database/data-source.ts` (`pinProcessTimeZone()` first)
- Modify: `src/database/connection-env.ts` — rename `schemaPoolOptions` → `sessionPoolOptions(config: Pick<AppConfig, 'DB_SCHEMA'>): { options: string }` (`DB_SCHEMA: string | null`). Switch **both** `extra` sites, `dataSourceOptionsFrom` and `runtimeDataSourceOptions` (A08). `src/database/connection-env.spec.ts` (create or extend)
- Modify: `server/pro-act-backend/Dockerfile` runtime stage `ENV TZ=UTC`; `docker-compose.yml` (`x-backend-env` `TZ: UTC`; `postgres` `environment: TZ: UTC, PGTZ: UTC` and `-c timezone=UTC`, which takes effect only when proact-postgres is recreated, so **do not recreate it in this task**: that needs the owner's go-ahead and the devdb override, A08 / C14); `docker-compose.testdb.yml` (`-c timezone=UTC`; the throwaway test container may be recreated); `server/pro-act-backend/jest.config.js` (first line `process.env.TZ = process.env.TEST_TZ || 'UTC';`, so Step 5 can really run under Tehran, B-1.1 a)
- Create: `server/pro-act-backend/test/integration/db-session-timezone.int-spec.ts`

**Interfaces:**
- Produces: `pinProcessTimeZone(): void`. It sets `process.env.TZ = 'UTC'` and asserts `Intl.DateTimeFormat().resolvedOptions().timeZone === 'UTC'`; otherwise it throws `new AppConfigError([{ key: 'TZ', reason: 'the process time zone could not be pinned to UTC' }])`. There is no `env` parameter: it checks the real process, so it writes the real process (B-1.1 d). Also produces `sessionPoolOptions(config)`.

- [ ] **Step 1: Write the failing tests**

```ts
// process-time-zone.spec.ts: Jest gives each test file its own copy of process.env, so an in-process
// `process.env.TZ = 'Asia/Tehran'` changes nothing. The cases run a child process started in Tehran (B-1.1 b).
const inTehran = (code: string): string => execFileSync(process.execPath, [require.resolve('ts-node/dist/bin'), '-T', '-e', code],
  { cwd: BACKEND_ROOT, env: { ...process.env, TZ: 'Asia/Tehran' }, encoding: 'utf8' });
it('the child really starts in Asia/Tehran (control: proves the next case can fail)', () => {
  expect(inTehran(`process.stdout.write(Intl.DateTimeFormat().resolvedOptions().timeZone)`)).toBe('Asia/Tehran');
});
it('pins a process started in Asia/Tehran to UTC', () => {
  expect(inTehran(`require('./src/config/process-time-zone').pinProcessTimeZone();
    process.stdout.write(Intl.DateTimeFormat().resolvedOptions().timeZone + ' ' + new Date(2026, 10, 3, 4, 0).toISOString())`))
    .toBe('UTC 2026-11-03T04:00:00.000Z');
});
it('sets the Postgres session zone to UTC, with and without a schema', () => {
  expect(sessionPoolOptions({ DB_SCHEMA: null })).toEqual({ options: '-c TimeZone=UTC' });
  expect(sessionPoolOptions({ DB_SCHEMA: 'forge' })).toEqual({ options: '-c TimeZone=UTC -c search_path=forge' });
});
// db-session-timezone.int-spec.ts: source 'client' proves the pool option sets the zone, whatever the server default (B-1.1 c)
it('every pooled connection sets TimeZone UTC itself', async () => {
  const [row] = await harness.dataSource.query(`SELECT setting, source FROM pg_settings WHERE name = 'TimeZone'`);
  expect(row).toEqual({ setting: 'UTC', source: 'client' });
});
```

- [ ] **Step 2: Run** `npx jest src/config/process-time-zone.spec.ts src/database/connection-env.spec.ts` → FAIL (the control case passes; the pin case fails).
- [ ] **Step 3: Implement** both functions; wire the calls; edit Dockerfile / compose / jest config.
- [ ] **Step 4: Run** the unit specs → PASS; `npm run test:int -- test/integration/db-session-timezone.int-spec.ts` → PASS.
- [ ] **Step 5: Zone-independence check.** `npx jest src/domain --selectProjects unit` and `npx cross-env TEST_TZ=Asia/Tehran npx jest src/domain --selectProjects unit` (paths before the flag: `--selectProjects` takes a list, so a path after it is read as a project name) → identical pass/fail counts (record both in `08_PHASE_LOG.md`). `TEST_TZ` is honoured by `jest.config.js`; a plain `TZ=` would be overwritten by its first line.
- [ ] **Step 6: Commit** `git commit -m "fix(foundation/p1): pin Node and the Postgres pool to UTC (1.1)"`.

### Task 1.2: `@IsInstant()` / `@IsOperationalDate()` on every boundary field

**Files:**
- Create: `server/pro-act-backend/src/domain/time/instant.ts` (pure `INSTANT_PATTERN`, `isInstant`, `isOperationalDate`; no framework import, A14), `src/domain/time/instant.spec.ts`
- Create: `server/pro-act-backend/src/common/validation/instant.validator.ts` (decorators that re-use the domain functions), `instant.validator.spec.ts`
- Create: `server/pro-act-backend/src/domain/calendar/calendar-write-rules.ts` (`assertNewCalendarRules`), `calendar-write-rules.spec.ts` (A04)
- Create: `server/pro-act-backend/test/support/dto-validation.ts` (`rejectedFields`, shared helper; C03)
- Create: `server/pro-act-backend/src/v2/dto-instants.spec.ts` (sweep over the DTO classes)
- Modify: the 30 files with `@IsISO8601` (73 decorators; `grep -rln "@IsISO8601(" src | grep -v spec`), the 15 files with `Matches(INSTANT` (34 fields), the 6 legacy files with `@IsDateString` (`src/production-event/dto/create-production-event.dto.ts`, `src/production-plan/dto/create-production-plan.dto.ts`, `src/rca/dto/create-rca.dto.ts`, `src/task/dto/create-task.dto.ts`, `src/task/dto/update-task.dto.ts`, `src/v2/equipment-setup/readiness-v2.dto.ts`), the 5 `LOCAL_DATE` regex copies (`v2/calendars/calendar-version-v2.dto.ts:31`, `v2/ops-reports/ops-reports-v2.dto.ts:45`, `v2/periods/period-v2.dto.ts:28`, `v2/reconciliation/exceptions-v2.dto.ts:44`, plus `calendar-query-v2.dto.ts` / `crew-v2.dto.ts` imports); `src/v2/profiles/profile-v2.dto.ts:25-27` (`INSTANT`, `INSTANT_MESSAGE` deleted after callers move)
- Modify: `src/calendar/calendar-versions.service.ts`: `assertValid` (`:160`) also calls `assertNewCalendarRules` on create, update and publish. **Not modified:** `src/domain/calendar/calendar-definition.ts`. Its `INSTANT_WITH_OFFSET` (seconds optional) stays as the generator path's check, so stored versions keep generating (A04)
- Modify: `server/pro-act-backend/openapi/v2.json`, `src/api/v2/schema.d.ts` (regenerated)

**Interfaces:**
- Produces (domain, `src/domain/time/instant.ts`): `INSTANT_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,9})?(Z|[+-]\d{2}:\d{2})$/`; `isInstant(value: unknown): value is string` (pattern + a real calendar date/time: `2026-02-30T00:00:00Z` false); `isOperationalDate(value: unknown): value is string` (reuses `isLocalDate` of `domain/calendar/wall-clock.ts`).
- Produces (`src/common/validation/instant.validator.ts`): `IsInstant(options?: ValidationOptions): PropertyDecorator` (message `"<property> must be an RFC 3339 instant with seconds and an offset (Z or ±HH:MM)"`; swagger `format: 'date-time'` via `ApiProperty` left to each DTO); `IsOperationalDate(options?)` (message `"<property> must be a date YYYY-MM-DD"`).
- Produces: `assertNewCalendarRules(definition: CalendarDefinition): void`. It refuses an exclusion `from`/`to` that fails `isInstant`, using today's exclusion `CalendarDefinitionError` code with the message "exclusion instants need seconds and an offset". Only `calendar-versions.service` calls it (write boundary); `shift-generator.ts` never does. Task 1.5 adds the day-start rule to it (A04, A14).
- Field classification (B-1.2 c). Before replacing a decorator, classify the field as **instant** or **date** from its `ApiProperty` description / example and from its frontend sender (`grep` the field name under the root `src/`). Date fields get `@IsOperationalDate()` and instants get `@IsInstant()`.
  - Known date field: `ChangeRecordDto.changeDate` (`v2/rca/rca-analyses-v2.dto.ts:196`, "Calendar date (YYYY-MM-DD)", sent by `change-tool.tsx:64` as `plantToday(...)`).
  - Check explicitly: `dueDate`, `targetCloseDate`, `actualCloseDate`, and v1 `startDate` / `endDate`.
  - The classification table (file · field · instant|date · evidence) goes in the commit message body.

- [ ] **Step 1: Write the failing tests**

```ts
// instant.spec.ts (domain, pure)
it.each(['2026-11-03T02:30:00Z', '2026-11-03T06:00:00+03:30', '2026-11-03T06:00:00.123-05:00'])('accepts %s', (v) => expect(isInstant(v)).toBe(true));
it.each(['2026-11-03T06:00:00', '2026-11-03T06:00Z', '2026-11-03 06:00:00Z', '2026-02-30T00:00:00Z', '2026-11-03T06:00:00+0330'])('refuses %s', (v) => expect(isInstant(v)).toBe(false));
it.each([['2026-11-03', true], ['2026-02-30', false], ['1405-08-12', true], ['2026-11-3', false]])('date %s → %s', (v, ok) => expect(isOperationalDate(v)).toBe(ok));
// instant.validator.spec.ts (Probe = a two-field test class: @IsInstant() at, @IsOperationalDate() on)
it('IsInstant and IsOperationalDate each name their own field', async () => {
  expect(await rejectedFields(Probe, { at: '2026-11-03T06:00:00', on: '2026-11-03' })).toEqual(['at']);
  expect(await rejectedFields(Probe, { at: '2026-11-03T02:30:00Z', on: '2026-11-03T00:00:00Z' })).toEqual(['on']);
});
// dto-instants.spec.ts (R4)
it('refuses an offset-less start time on a production event with 400 naming the field', async () => {
  expect(await rejectedFields(CreateProductionEventV2Dto, { ...validEvent, startTime: '2026-11-03T06:00:00' })).toContain('startTime');
});
it('refuses an offset-less window on the loss statement query', async () => {
  expect(await rejectedFields(LossStatementQueryDto, { from: '2026-11-01T00:00:00', to: '2026-11-15T00:00:00Z' })).toEqual(['from']);
});
it('a date-only field takes a calendar date and refuses an instant (ChangeRecordDto.changeDate)', async () => {
  expect(await rejectedFields(ChangeRecordDto, { ...validChange, changeDate: '2026-11-03' })).toEqual([]);
  expect(await rejectedFields(ChangeRecordDto, { ...validChange, changeDate: '2026-11-03T00:00:00Z' })).toContain('changeDate');
});
it('no DTO under src/ still uses IsISO8601, IsDateString or Matches(INSTANT)', () => {
  expect(sourceFiles()).toContain('src/main.ts');
  expect(grepSources(/@IsISO8601\(|@IsDateString\(|Matches\(INSTANT/)).toEqual([]);
});
// calendar-write-rules.spec.ts (A04): `legacy` = an HDPE 06:00 definition whose one exclusion is
// { from: '2026-11-05T08:00+03:30', to: '2026-11-05T10:00+03:30' } (no seconds, as legacy rows may hold)
it('refuses a seconds-less exclusion for a new version, while a stored version with one still generates shifts', () => {
  expect(() => assertNewCalendarRules(legacy)).toThrow(CalendarDefinitionError);
  expect(() => generateShifts(legacy, { from: '2026-11-01', to: '2026-11-08' })).not.toThrow();   // the materializer path; arguments as generateShifts takes them
});
```

- [ ] **Step 2: Run** `npx jest src/domain/time src/common/validation src/domain/calendar/calendar-write-rules.spec.ts src/v2/dto-instants.spec.ts` → FAIL.
- [ ] **Step 3: Implement** the domain functions, the validators (`registerDecorator`) and `assertNewCalendarRules`. Classify every field (above), then replace every decorator and regex listed above. `@ValidateIf((_, v) => v !== null)` guards stay as they are.
- [ ] **Step 4: Run** the specs → PASS; then `npx jest src/v2 src/production-event src/production-plan src/rca src/task src/domain/calendar src/domain/time src/calendar` in chunks → green (DTO specs that sent seconds-less or offset-less values are corrected to the new contract, never the validator loosened).
- [ ] **Step 5: Contract.** `npm run openapi:v2:update`; root `npm run api:types`; `npx vitest run src/api/v2/payload-contract.test.ts` → PASS (frontend builders already send `toISOString()`; any failure is fixed in the builder in this task).
- [ ] **Step 6: Commit** `git commit -m "fix(foundation/p1): instants need seconds and an offset, dates are real dates (1.2, R4) — contract change"` with the field classification table in the body.

### Task 1.3: Plant clock (domain, loader, SQL function, `GET /v2/plant-clock`)

**Files:**
- Create: `server/pro-act-backend/src/domain/time/plant-clock.ts`, `src/domain/time/day-start-resolution.ts`, `src/domain/time/plant-clock.spec.ts`
- Create: `server/pro-act-backend/src/domain/time/plant-days.ts` (A18a): the day iteration and `CalendarDay`, extracted from `domain/kpi/calendar-days.ts` with its 402-day guard. Used by `PlantClock.daysIn` and by a 3-line legacy `calendarDays` wrapper.
- Modify: `src/domain/kpi/calendar-days.ts` (`calendarDays` becomes the 3-line wrapper over `plant-days.ts` and re-exports `CalendarDay`; `calendar-basis-report.ts` is a 1.5 file and keeps importing it; 1.5 deletes the wrapper and the file)
- Create: `server/pro-act-backend/test/fixtures/time/hdpe-clock.ts` (fixture above, with its `PlantClockSettings` import)
- Create: `server/pro-act-backend/src/calendar/plant-clock.service.ts` (`loadPlantClock`, `PlantClockService`, `asPlantClockUnprocessable`), `src/calendar/plant-clock.service.spec.ts`; register in `src/calendar/calendar.module.ts` providers + exports
- Create: `server/pro-act-backend/src/database/migrations/1794800000000-PlantWeekendDays.ts`
- Create: `server/pro-act-backend/src/database/migrations/1794800100000-PlantOperationalDateFunction.ts`
- Modify: `src/tenant/tenant.entity.ts` (`weekendDays: number[]`, column `weekend_days smallint[]`, `default: () => "'{6,7}'"`, a temporary default that Task 1.6 removes, A19)
- Modify (test world, A17a): `test/integration/support/seed-plant.ts:18`, `test/integration/support/admin-world.ts:34`, `test/integration/support/seed-event-world.ts:77` name `week_start` and `weekend_days` explicitly in their tenant inserts, ready for Task 1.6
- Create: `src/v2/calendars/plant-clock-v2.controller.ts`, `plant-clock-v2.dto.ts`, `plant-clock-v2.view.ts`; register the controller in `src/v2/v2.module.ts` (+2 lines in a 418-line registration-only module; accepted, a split would be an unrelated refactor; say so in the commit; B-1.3 e, C05)
- Create: `server/pro-act-backend/test/integration/plant-clock.int-spec.ts`
- Modify: `openapi/v2.json`, `src/api/v2/schema.d.ts`
- Modify: `plans/DECISIONS.md` (C10). Add an engineering deviation entry from spec 04: the API field is `calendarSystem`, not `financialCalendar` (decision 7 keeps one month calendar per plant, the tenant `calendar_system`). The frontend hook lives in `src/api/v2/queries/`, not `src/lib/dates` (Task 1.8a; server-query hooks live there).

**Interfaces:**
- Produces (domain):
  - `interface DayStartVersion { calendarVersionId: string; version: number; effectiveFrom: string; effectiveTo: string | null; dayStart: string }`
  - `interface PlantClockSettings { timeZone: string; weekStart: WeekStart; weekendDays: readonly number[]; calendarSystem: PlantCalendar; dayStarts: readonly DayStartVersion[] }` (`WeekStart` from `domain/calendar/week-start.ts`, `PlantCalendar` from `domain/calendar/plant-month.ts`)
  - `class PlantClockError extends Error { constructor(readonly code: 'NO_PUBLISHED_CALENDAR' | 'PLANT_TIMEZONE_MISSING', message: string) }`
  - `resolveDayStart(versions: readonly DayStartVersion[], date: string): DayStartVersion` in `day-start-resolution.ts`
  - `class PlantClock { constructor(settings: PlantClockSettings); readonly settings; get timeZone(): string; hasCalendar(): boolean; dayStartOn(date: string): DayStartVersion; dayWindow(date: string): BoundedInterval; operationalDateAt(instant: Date): string; daysIn(window: BoundedInterval): CalendarDay[]; weekKey(date: string): string; monthKey(date: string): string; isWeekend(date: string): boolean }` (`BoundedInterval` from `domain/time/interval-algebra.ts`; `CalendarDay` moves to `domain/time/plant-days.ts`, A18a)
- Produces (server): `loadPlantClock(manager: EntityManager, tenantId: string): Promise<PlantClock>`. It reads tenant `timezone, week_start, weekend_days, calendar_system`, then the published **site** versions (`unit_id IS NULL`) of the default site: `id, version, to_char(effective_from, 'YYYY-MM-DD'), to_char(effective_to, 'YYYY-MM-DD'), to_char(operational_day_start, 'HH24:MI')`. The `to_char` text is independent of the process zone and gives `HH:mm` as the view does (A12). It throws `PlantClockError('PLANT_TIMEZONE_MISSING')` at load when the tenant `timezone` is NULL or not a valid IANA zone (A17b). Also produces `PlantClockService.forTenant(tenantId: string): Promise<PlantClock>`, `PlantClockService.view(context: RequestContext, query: PlantClockQueryDto): Promise<PlantClockV2View>` (range validation and mapping in a separate `rangeView(clock, query)`, so each stays ≤ 40 lines, C06), and `asPlantClockUnprocessable<T>(work: () => T | Promise<T>): Promise<T>`. That last one awaits the work, maps a `PlantClockError`, sync or async, to 422 with its code, and rethrows anything else (B-1.3 d).
- Produces (SQL): `plant_day_start_on(p_tenant uuid, p_date date) RETURNS time` and `plant_operational_date(p_tenant uuid, p_at timestamptz) RETURNS date` (both `LANGUAGE sql STABLE PARALLEL SAFE`; NULL when the plant has no published site calendar or no zone).
- Produces (HTTP): `GET /v2/plant-clock?at=&fromDate=&toDate=` (any authenticated plant user; tenant from `@Ctx()`):

```ts
export interface PlantClockV2View {
  timeZone: string;                 // 'Asia/Tehran'
  at: string;                       // the instant asked about (default now), ISO Z
  operationalDate: string | null;   // null = no published calendar
  dayStart: string | null;          // 'HH:mm' of the version in force on operationalDate
  dayWindow: { start: string; end: string } | null;
  calendarVersionId: string | null;
  weekStart: WeekStart;
  weekKey: string | null;
  weekendDays: number[];            // ISO 1 = Monday … 7 = Sunday
  calendarSystem: 'gregorian' | 'persian';   // month calendar of reports and month close (decision 7)
  monthKey: string | null;
  range: { fromDate: string; toDate: string; start: string; end: string;
           days: Array<{ date: string; start: string; end: string }> } | null;  // only with fromDate + toDate
}
```

Naming: `calendarSystem` is the field 04 calls `financialCalendar` — decision 7 keeps one month calendar per plant, the existing tenant `calendar_system`, so the API reuses that name. Its OpenAPI description reads "Month calendar of reports and month close" (C10; recorded in `plans/DECISIONS.md` by this task). `operationalDate`, `dayWindow`, `weekKey`, `monthKey` and `range` are added so the frontend never computes a production day (decision 8).

Query DTO `PlantClockQueryDto`: `at?` `@IsInstant()`, `fromDate?` / `toDate?` `@IsOperationalDate()`. Service: only one of the two dates, `toDate < fromDate`, or more than `REPORT_MAX_WINDOW_DAYS` days → 422 `INVALID_DATE_RANGE`; a range without a calendar → 422 `NO_PUBLISHED_CALENDAR`; tenant without a valid zone → 422 `PLANT_TIMEZONE_MISSING`.

Algorithms the signatures do not fix:

```text
resolveDayStart(versions, d):
  covering = versions with effectiveFrom <= d < (effectiveTo ?? +∞); if any → the highest version
  earlier  = versions with effectiveFrom <= d; if any → highest version among those with the latest effectiveFrom
  else     → highest version among those with the earliest effectiveFrom
  (empty → PlantClockError NO_PUBLISHED_CALENDAR)
start(d)            = UTC instant of wall time `${d}T${resolveDayStart(d).dayStart}` in timeZone
                      (luxon DateTime.fromISO(..., { zone }); a wall time in a DST gap moves forward)
dayWindow(d)        = [start(d), start(d + 1))
operationalDateAt(t)= d0 = local calendar date of t in timeZone; start(d0) <= t ? d0 : d0 − 1
monthKey(d)         = monthOfDate(d, calendarSystem).key   (domain/close/financial-month.ts)
weekKey(d)          = weekKey(d, weekStart)                (domain/calendar/week-start.ts)
```

Migration `PlantWeekendDays1794800000000` up:
1. `ADD COLUMN "weekend_days" smallint[] NULL`.
2. Backfill from the latest approved tenant-wide `month_close` body `weekendDays`.
3. Remaining tenants get `{4,5}` when `timezone = 'Asia/Tehran' OR calendar_system = 'persian'`, else `{6,7}`. This preserves today's behaviour once, the last use of the Tehran rule; HDPE-TRAIN gets Thu + Fri `{4,5}`.
4. `SET DEFAULT '{6,7}'`. This **temporary** default mirrors today's `week_start DEFAULT 'monday'`, so the existing inserts (repository saves, 10 raw `INSERT INTO tenants` in integration support and specs, seeders) keep working until Task 1.6 drops both defaults (A17a, A19).
5. `SET NOT NULL`.
6. `CHECK ("weekend_days" <@ ARRAY[1,2,3,4,5,6,7]::smallint[] AND cardinality("weekend_days") < 7)` named `CHK_tenants_weekend_days`.

Down: drop the constraint and the column. Migration `PlantOperationalDateFunction1794800100000`: the two functions (same resolution as `resolveDayStart`, default site = `sites.is_default`); down: `DROP FUNCTION IF EXISTS` both.

- [ ] **Step 1: Write the failing domain tests** (`plant-clock.spec.ts`)

```ts
it('04:00 Tehran on 3 Nov belongs to production day 2 Nov (day start 06:00)', () => {
  const clock = new PlantClock(HDPE_06);
  expect(clock.operationalDateAt(new Date('2026-11-03T00:30:00Z'))).toBe('2026-11-02');
  expect(clock.dayWindow('2026-11-02')).toEqual({ start: new Date('2026-11-02T02:30:00Z'), end: new Date('2026-11-03T02:30:00Z') });
});
it('keys HDPE weeks from Saturday and months in the Persian calendar', () => {
  const clock = new PlantClock(HDPE_06);
  expect(clock.weekKey('2026-11-02')).toBe('2026-10-31');
  expect(clock.monthKey('2026-11-02')).toBe('1405-08');
  expect(clock.isWeekend('2026-11-05')).toBe(true);   // Thursday
  expect(clock.isWeekend('2026-11-07')).toBe(false);  // Saturday
});
it('a day-start change 06:00 → 07:00 on 1 Dec makes 30 Nov 25 h with no gap (review focus 3)', () => {
  const clock = new PlantClock(HDPE_06_THEN_07);
  expect(clock.dayWindow('2026-11-30')).toEqual({ start: new Date('2026-11-30T02:30:00Z'), end: new Date('2026-12-01T03:30:00Z') });
  expect(clock.operationalDateAt(new Date('2026-12-01T03:00:00Z'))).toBe('2026-11-30');
  expect(clock.dayWindow('2026-12-01').start).toEqual(clock.dayWindow('2026-11-30').end);
});
it('New York DST days are 25 h and 23 h and touch (R1)', () => {
  const clock = new PlantClock(NEW_YORK_06);
  expect(clock.dayWindow('2026-10-31')).toEqual({ start: new Date('2026-10-31T10:00:00Z'), end: new Date('2026-11-01T11:00:00Z') });
  expect(clock.dayWindow('2027-03-13')).toEqual({ start: new Date('2027-03-13T11:00:00Z'), end: new Date('2027-03-14T10:00:00Z') });
  const days = clock.daysIn({ start: new Date('2026-10-30T10:00:00Z'), end: new Date('2026-11-03T11:00:00Z') });
  expect(days).toHaveLength(4);   // 30 Oct, 31 Oct (25 h), 1 Nov, 2 Nov — an empty list must fail (B-1.3 a)
  days.slice(1).forEach((d, i) => expect(d.start).toEqual(days[i].end));
});
it('03:00 on 1 Dey 1405 is still Azar (review focus 5)', () => {
  const clock = new PlantClock(HDPE_06);
  const date = clock.operationalDateAt(new Date('2026-12-21T23:30:00Z'));
  expect(date).toBe('2026-12-21');
  expect(clock.monthKey(date)).toBe('1405-09');
});
it('without a published calendar it refuses day maths instead of guessing (review focus 4)', () => {
  const clock = new PlantClock(NO_CALENDAR);
  expect(clock.hasCalendar()).toBe(false);
  expect(() => clock.operationalDateAt(new Date('2026-11-03T00:30:00Z'))).toThrow(expect.objectContaining({ code: 'NO_PUBLISHED_CALENDAR' }));
  expect(clock.weekKey('2026-11-02')).toBe('2026-10-31');
});
it('resolves a date before the first version to the first version, between versions to the earlier one', () => {
  expect(resolveDayStart(HDPE_06_THEN_07.dayStarts, '2026-09-01').dayStart).toBe('06:00');
  expect(resolveDayStart([{ ...HDPE_06_THEN_07.dayStarts[0], effectiveTo: '2026-11-15' }, HDPE_06_THEN_07.dayStarts[1]], '2026-11-20').dayStart).toBe('06:00');
});
```

```ts
// plant-clock.service.spec.ts (B-1.3 d)
it('maps an async PlantClockError to 422 with its code and rethrows anything else', async () => {
  await expect(asPlantClockUnprocessable(() => Promise.reject(new PlantClockError('PLANT_TIMEZONE_MISSING', 'no zone'))))
    .rejects.toMatchObject({ status: 422, response: expect.objectContaining({ code: 'PLANT_TIMEZONE_MISSING' }) });
  await expect(asPlantClockUnprocessable(() => Promise.reject(new Error('db down')))).rejects.toThrow('db down');
});
```

- [ ] **Step 2: Run** `npx jest src/domain/time/plant-clock.spec.ts src/calendar/plant-clock.service.spec.ts` → FAIL.
- [ ] **Step 3: Implement** `day-start-resolution.ts`, `plant-days.ts` (the day iteration and `CalendarDay` extracted from `domain/kpi/calendar-days.ts`, keeping the 402-day guard), `plant-clock.ts` (`daysIn` uses `plant-days.ts`) and `asPlantClockUnprocessable`. `calendarDays` in `calendar-days.ts` becomes a 3-line wrapper over `plant-days.ts`, so only one copy of the iteration exists (A18a, C04).
- [ ] **Step 4: Run** → PASS; `npx jest src/domain/kpi` → PASS (the wrapper keeps `calendar-basis.spec.ts` green).
- [ ] **Step 5: Write the failing integration test** (`plant-clock.int-spec.ts`, on the harness):
  - Tenant A: `timezone 'Asia/Tehran'`, `week_start 'saturday'`, `weekend_days {4,5}`, `calendar_system 'persian'`, a default site, published site versions v1 06:00 `[2026-10-01, 2026-12-01)` with `HDPE_SHIFTS_06` and v2 07:00 from `2026-12-01` with `HDPE_SHIFTS_07`, and unit Extruder1.
  - Tenant B: same zone, no calendar version (`worldB`, a second seeded tenant world).
  - Tenant C (A20): site versions seeded directly with SQL leaving a gap: v1 06:00 `[2026-10-01, 2026-11-15)` and v2 07:00 from `2026-12-01`.
  - Tenant D: `timezone` NULL, inserted with a raw `INSERT INTO tenants` that names neither `week_start` nor `weekend_days`.

```ts
it('the 2 Nov production day is exactly the union of its Day and Night shift instances (F8)', async () => {
  const clock = await loadPlantClock(manager, tenantId);
  const shifts = await instancesOf(extruder1, '2026-11-02');   // shift_instances, ordered by utc_start
  expect(shifts.map((s) => [s.shiftName, s.utcStart.toISOString(), s.utcEnd.toISOString()])).toEqual([
    ['Day', '2026-11-02T02:30:00.000Z', '2026-11-02T14:30:00.000Z'],
    ['Night', '2026-11-02T14:30:00.000Z', '2026-11-03T02:30:00.000Z'],
  ]);
  expect({ start: shifts[0].utcStart, end: shifts[1].utcEnd }).toEqual(clock.dayWindow('2026-11-02'));
  expect(shifts.map((s) => (s.utcEnd.getTime() - s.utcStart.getTime()) / 3_600_000 * HDPE_RATE_T_PER_H))
    .toEqual([HDPE_PLANNED_PER_SHIFT_T, HDPE_PLANNED_PER_SHIFT_T]);   // 336 t + 336 t = 672 t
});
it('SQL plant_operational_date equals PlantClock.operationalDateAt on boundary instants, a date before the first version and a gap date (A20)', async () => {
  const cases: Array<[string, string[]]> = [
    [tenantId, ['2026-09-15T02:29:59Z', '2026-09-15T02:30:00Z',   // before the first version → v1 06:00
      '2026-11-02T02:29:59Z', '2026-11-02T02:30:00Z', '2026-11-03T00:30:00Z', '2026-11-30T23:30:00Z', '2026-12-01T03:00:00Z', '2026-12-01T03:30:00Z']],
    [tenantC, ['2026-11-20T02:29:59Z', '2026-11-20T02:30:00Z', '2026-11-20T03:30:00Z']],   // gap 15 Nov–1 Dec → the earlier version, 06:00
  ];
  for (const [tenant, instants] of cases) {
    const clock = await loadPlantClock(manager, tenant);
    for (const at of instants) {
      const [row] = await manager.query(`SELECT to_char(plant_operational_date($1, $2), 'YYYY-MM-DD') AS d`, [tenant, at]);
      expect(row.d).toBe(clock.operationalDateAt(new Date(at)));
    }
  }
});
it('a tenant without a time zone is refused at load (A17b)', async () => {
  await expect(loadPlantClock(manager, tenantD)).rejects.toMatchObject({ code: 'PLANT_TIMEZONE_MISSING' });
});
it('GET /v2/plant-clock answers the HDPE 04:00 case and a 1–14 Nov range', async () => {
  const res = await world.get('plant-clock?at=2026-11-03T00:30:00Z&fromDate=2026-11-01&toDate=2026-11-14').expect(200);
  expect(res.body).toMatchObject({ timeZone: 'Asia/Tehran', operationalDate: '2026-11-02', dayStart: '06:00',
    dayWindow: { start: '2026-11-02T02:30:00.000Z', end: '2026-11-03T02:30:00.000Z' }, weekStart: 'saturday', weekKey: '2026-10-31',
    weekendDays: [4, 5], calendarSystem: 'persian', monthKey: '1405-08',
    range: { start: '2026-11-01T02:30:00.000Z', end: '2026-11-15T02:30:00.000Z' } });
  expect(res.body.range.days).toHaveLength(14);
});
it('refuses an offset-less at and a half range', async () => {
  await world.get('plant-clock?at=2026-11-03T04:00:00').expect(400);
  await world.get('plant-clock?fromDate=2026-11-01').expect(422);
});
it('a plant without a published calendar gets nulls, and 422 for a range (B-1.3 b)', async () => {
  const res = await worldB.get('plant-clock?at=2026-11-03T00:30:00Z').expect(200);
  expect(res.body).toMatchObject({ timeZone: 'Asia/Tehran', operationalDate: null, dayStart: null, dayWindow: null,
    calendarVersionId: null, weekKey: null, monthKey: null, range: null });
  const range = await worldB.get('plant-clock?fromDate=2026-11-01&toDate=2026-11-14').expect(422);
  expect(range.body.code).toBe('NO_PUBLISHED_CALENDAR');
});
it('a new tenant row without weekend_days gets the temporary default {6,7} (A19)', async () => {
  const [row] = await manager.query(`SELECT weekend_days FROM tenants WHERE id = $1`, [tenantD]);
  expect(row.weekend_days).toEqual([6, 7]);
});
```

- [ ] **Step 6: Run** `npm run test:int -- test/integration/plant-clock.int-spec.ts` → FAIL.
- [ ] **Step 7: Implement** migrations, entity column (with the temporary default), loader, service, DTO, view, controller (`@ApiTags('v2 · Calendars')`, `@UseGuards(TenantQueryParamGuard)`, `@Controller({ path: 'plant-clock', version: '2' })`, `@Get()`, read-only — no `@Roles`), the three test-world inserts (`seed-plant.ts`, `admin-world.ts`, `seed-event-world.ts` name `week_start` and `weekend_days`), and the `plans/DECISIONS.md` entry (C10).
- [ ] **Step 8: Run** the int spec and `npm run test:int -- test/integration/migrations.int-spec.ts` (round trip + entity parity) → PASS; `npx jest src/domain/time src/domain/kpi src/calendar` → PASS; integration specs that use the three test-world builders (`npm run test:int -- test/integration/hierarchy-edit-v2.int-spec.ts test/integration/admin-config-v2.int-spec.ts test/integration/calendars-api.int-spec.ts`) → no failure beyond the integration green start.
- [ ] **Step 9: Contract.** `npm run openapi:v2:update`; root `npm run api:types`.
- [ ] **Step 10: Commit** `git commit -m "feat(foundation/p1): plant clock — domain, SQL function, GET /v2/plant-clock, plant weekend days (1.3) — contract change"`. The body notes the +2 lines in `v2.module.ts` (registration only, C05) and includes `plans/DECISIONS.md`.

### Task 1.4: Time zone single owner = plant

**Files:**
- Create: `server/pro-act-backend/src/calendar/plant-zone.ts` (`assertPlantZone`), `src/calendar/plant-zone.spec.ts`
- Modify: `src/v2/sites/sites-v2.service.ts:77-91` (zone = plant zone; a different `timezone` → 422)
- Modify: `src/calendar/calendar-versions.service.ts:180-191`. `withSiteDefaults` becomes `withPlantDefaults(input, clock, scope)`, already with its **final signature**; Task 1.5 only adds day-start defaults and guards (A22). The zone is always the plant's, and a different `input.timezone` → 422. The same applies on the `update` path.
- Modify: `src/calendar/calendar-preview.service.ts:132`
- Modify: `src/v2/administration/hierarchy/hierarchy-edit-v2.service.ts:240-252`. `syncDefaultSite` becomes `syncPlantZone`: all sites of the tenant and its **draft** calendar versions follow the plant zone. Published versions are immutable (trigger `calendar_versions_published_immutable`) and are never touched.
- Plant zone vs published calendars (A17c). The invariant "every version's zone = the plant zone", which Task 1.5 relies on, is already enforced on the only zone-change path. `updatePlant` (`PATCH /v2/tenants/:id`, `hierarchy-edit-v2.service.ts:166-168`) refuses any zone change with **409 `TIMEZONE_LOCKED`** while a non-draft calendar version exists (`plant-timezone-lock.ts`, `publishedCalendars`). Keep that lock and pin it with a test. The pre-flight's proposed 422 `TIMEZONE_LOCKED_BY_PUBLISHED_CALENDAR` is **not** added: it would duplicate the existing refusal under a second code and change a response the plant form already handles (`timezoneEditable` / `timezoneLockedReason`).
- Modify (readers → plant clock zone): `src/exports/export-labels.ts:52-62` (`plantTimezoneOf`), `src/v2/production-events/production-events-export-labels.ts:90-100` (`exportTimezoneOf`), `src/close/month-close.service.ts:155`, `src/v2/reports/bad-actor-sql.ts:254-273` (`reviewWindow`), `src/v2/equipment-setup/readiness-records.service.ts:130-170`, `src/v2/calendars/calendar-in-force-v2.service.ts:36-42` (`todayAt`), `src/calendar/calendar-materializer.service.ts:64-71` (`today(clock: PlantClock, now?: Date)`), `src/v2/loss-accounting/loss-accounting-calendar.service.ts` (every `site.timezone` → `clock.timeZone`). A tenant without a zone gets `PLANT_TIMEZONE_MISSING` from the loader, with no fallback to the site or UTC. Worker jobs that need the clock (exports) fail with that code (A17b).
- Modify: `src/close/close-calendar.ts:42-75`: the signature becomes `plantCloseCalendar(manager, tenantId, { from, weekendDays, clock })` (zone from `clock.timeZone`, replacing `:72`). Its caller `src/close/month-context.ts:97` passes them. Task 1.6 drops `weekendDays` (A23).
- File size (C05): extract helpers so `loss-accounting-calendar.service.ts` (355 lines), `close/month-close.service.ts` (341) and `calendar-versions.service.ts` stay ≤ 400 lines after this task.
- Modify (test world, A17b): `test/integration/support/seed-event-world.ts`, `support/seed-plant.ts` and `support/admin-world.ts`: their tenants get a zone (`timezone = 'UTC'`). Specs that publish `threeShiftCalendar('Asia/Tehran' | 'Europe/Berlin')` first set their tenant's zone.
- Modify (frontend, same task): `src/features/admin/plants/site-dialog.tsx`, `site-form-model.ts` (no zone input; the plant zone is shown read-only), `sites-section.test.tsx` / `page44-site-dialog.test.tsx`
- Modify: `openapi/v2.json` (descriptions + 422), `src/api/v2/schema.d.ts`
- Modify: `plans/DECISIONS.md` (C09). Add an engineering deviation from spec 04 row 1.4: the column drops wait for Phase 8 as one contract migration `DropDuplicateTimeColumns` (MIGRATIONS.md rule 2, expand/contract).

**Interfaces:**
- Consumes: `loadPlantClock`, `PlantClockService.forTenant` (1.3).
- Produces: `assertPlantZone(plantZone: string, given: string | undefined | null, field: string): void` → 422 `{ code: 'TIMEZONE_NOT_PLANT_ZONE', message: '<field> must be the plant time zone <plantZone>' }`; `withPlantDefaults(input, clock: PlantClock, scope)` (final signature); `plantCloseCalendar(manager: EntityManager, tenantId: string, input: { from: string; weekendDays: readonly number[]; clock: PlantClock }): Promise<PlantCloseCalendar>`.

- [ ] **Step 1: Write the failing tests**

```ts
// plant-zone.spec.ts
it('accepts the plant zone or nothing, refuses another zone', () => {
  expect(() => assertPlantZone('Asia/Tehran', undefined, 'timezone')).not.toThrow();
  expect(() => assertPlantZone('Asia/Tehran', 'Asia/Tehran', 'timezone')).not.toThrow();
  expect(() => assertPlantZone('Asia/Tehran', 'Asia/Dubai', 'timezone')).toThrow(UnprocessableEntityException);
});
// calendars-api.int-spec.ts (extend)
it('a calendar version in a zone other than the plant zone is 422 TIMEZONE_NOT_PLANT_ZONE', async () => {
  const res = await world.post('calendar-versions', { ...threeShiftCalendar('Europe/Berlin'), effectiveFrom: '2026-11-01' }).expect(422);
  expect(res.body.code).toBe('TIMEZONE_NOT_PLANT_ZONE');
});
it('updating a draft calendar version to another zone is 422 TIMEZONE_NOT_PLANT_ZONE (update path, B-1.4)', async () => {
  const draft = await world.post('calendar-versions', { ...threeShiftCalendar('Asia/Tehran'), effectiveFrom: '2026-11-01' }).expect(201);
  const res = await world.patch(`calendar-versions/${draft.body.id}`, { timezone: 'Europe/Berlin' }).expect(422);   // If-Match as the spec's other PATCH calls
  expect(res.body.code).toBe('TIMEZONE_NOT_PLANT_ZONE');
});
// sites-v2.int-spec.ts (extend; siteBody = the spec's existing valid site payload)
it('a new site always gets the plant zone; another zone is 422', async () => {
  const created = await world.post('sites', { ...siteBody, name: 'Bagging hall' }).expect(201);
  expect(created.body.timezone).toBe('Asia/Tehran');
  const refused = await world.post('sites', { ...siteBody, name: 'Warehouse', timezone: 'Asia/Dubai' }).expect(422);
  expect(refused.body.code).toBe('TIMEZONE_NOT_PLANT_ZONE');
});
// hierarchy-edit-v2.int-spec.ts (extend, A17c): plant with one published site version in Asia/Tehran and no events
it('a plant with a published calendar version keeps its zone: 409 TIMEZONE_LOCKED, the version zone unchanged', async () => {
  const res = await admin.patch(`tenants/${plantId}`, { timezone: 'Asia/Dubai' }).expect(409);
  expect(res.body).toMatchObject({ code: 'TIMEZONE_LOCKED', details: expect.objectContaining({ publishedCalendars: 1 }) });
  const [version] = await manager.query(`SELECT timezone FROM calendar_versions WHERE id = $1`, [publishedVersionId]);
  expect(version.timezone).toBe('Asia/Tehran');
});
// bad-actor-report.int-spec.ts (extend)
it('the review window of Aban 1405 ends at the plant day start of 1 Azar, not at UTC or local midnight', async () => {
  expect(await reviewWindow(manager, { tenantId, month: '1405-08', days: 90 }))
    .toMatchObject({ to: new Date('2026-11-22T02:30:00Z'), from: new Date('2026-08-24T02:30:00Z') });
});
```

(Tenant: Asia/Tehran, persian, site calendar 06:00 with `HDPE_SHIFTS_06`. 1 Azar 1405 = 2026-11-22; 90 days earlier = 2026-08-24.)

`exports.int-spec.ts` (extend, A17b): for a plant whose `timezone` is NULL, the export job ends in its failed state with error code `PLANT_TIMEZONE_MISSING`. Assert the job row's state and code; no UTC-labelled file is written.

- [ ] **Step 2: Run** `npx jest src/calendar/plant-zone.spec.ts` and `npm run test:int -- test/integration/calendars-api.int-spec.ts test/integration/sites-v2.int-spec.ts test/integration/hierarchy-edit-v2.int-spec.ts test/integration/bad-actor-report.int-spec.ts test/integration/exports.int-spec.ts` → FAIL (the 409 pin may already pass: it documents existing behaviour).
- [ ] **Step 3: Implement** the guard and the writer changes (`withPlantDefaults` with its final signature, `syncPlantZone` on drafts only); move every listed reader to `clock.timeZone` / `clock.operationalDateAt` / `clock.dayWindow`; `reviewWindow` returns `{ from: clock.dayWindow(addDays(dates.next, -days)).start, to: clock.dayWindow(dates.next).start }` (no SQL date arithmetic); `plantCloseCalendar` gets `{ from, weekendDays, clock }`; give the test-world tenants a zone; extract helpers where a file would pass 400 lines; write the `plans/DECISIONS.md` entry (C09).
- [ ] **Step 4: Run** the specs above → PASS; `npm run test:int -- test/integration/calendar-schedule.int-spec.ts test/integration/calendar-migration.int-spec.ts test/integration/month-close.int-spec.ts` → PASS; `npx jest src/calendar src/close src/exports src/v2/sites src/v2/calendars src/v2/administration src/v2/reports` → green.
- [ ] **Step 5: Frontend** — remove the zone input; `npx vitest run src/features/admin/plants` (from `D:\`) → PASS.
- [ ] **Step 6: Contract.** `npm run openapi:v2:update`; root `npm run api:types`; `npx vitest run src/api/v2/payload-contract.test.ts` → PASS.
- [ ] **Step 7: Commit** `git commit -m "fix(foundation/p1): the plant owns the time zone; sites and calendars follow it (1.4, T13) — contract change"` (include `plans/DECISIONS.md`).

### Task 1.5: Day start single owner = calendar version in force

**Files:**
- Modify: `src/domain/calendar/calendar-write-rules.ts` (1.2's `assertNewCalendarRules` also calls the new `assertDayStartOnShiftStart(definition)`), `calendar-write-rules.spec.ts`. **Not modified:** `assertCalendarDefinition` and the generator path (`shift-generator.ts:58`). A stored version with an off-boundary day start (T06) keeps generating shifts and periods (A04, A14).
- Create: `src/calendar/day-start-guards.ts`. It holds the default day start and the three guards below, so `withPlantDefaults` stays ≤ 40 lines and `calendar-versions.service.ts` stays ≤ 400 (B-1.5 f, C05, C06).
- Modify: `src/calendar/calendar-versions.service.ts`: `withPlantDefaults(input, clock, scope)` (signature from 1.4) adds:
  - default day start = `clock.dayStartOn(effectiveFrom).dayStart`;
  - none given and `!clock.hasCalendar()` → 422 `OPERATIONAL_DAY_START_REQUIRED`;
  - guards from `day-start-guards.ts`:
    1. a unit override whose day start ≠ its site's on `effectiveFrom` → 422 `DAY_START_DIFFERS_FROM_SITE`;
    2. a version of a **non-default** site whose day start ≠ `clock.dayStartOn(effectiveFrom).dayStart` → 422 `DAY_START_DIFFERS_FROM_SITE` with `details.siteId`. Decision 5 gives one production day per plant, and the plant clock reads the default site (A18c);
    3. a site version whose day start ≠ a unit override in force on some date on or after `effectiveFrom` → 422 `DAY_START_DIFFERS_FROM_UNIT_OVERRIDE` with `details.unitIds`. "In force" means the override that wins resolution (the highest covering version) on that date. An old open-ended override superseded by a newer one does not block (B-1.5 d; that is Task 4.11's correction path, and overrides cannot be ended before P7.2).
- Modify: `src/periods/loss-accounting-policy.ts` (remove `dayStart` from `LossAccountingPolicy`, `LOSS_ACCOUNTING_DEFAULT`, `FIELDS`; `withDefaults` drops a legacy stored `dayStart` key silently), `src/v2/loss-accounting/loss-accounting-v2.dto.ts:58-59` (field removed), `loss-accounting-v2.service.ts:185`, `loss-accounting-v2.view.ts`, `loss-accounting-grain-guard.ts:51`, `loss-accounting-calendar.service.ts` (day start from `clock.dayStartOn(date)`; extract helpers so it stays ≤ 400 lines), `loss-accounting-switch.ts` (`scope.dayStart` from the clock)
- Create: `src/database/migrations/1794800200000-SiteDayStartDerived.ts` (`sites.operational_day_start DROP NOT NULL`; down: `UPDATE … SET operational_day_start = '06:00' WHERE NULL`, `SET NOT NULL`)
- Modify: `src/calendar/entities/site.entity.ts` (`operationalDayStart: string | null`, nullable), `src/calendar/default-site.ts` (stop writing it; delete `DEFAULT_OPERATIONAL_DAY_START`), `src/v2/sites/site-v2.dto.ts:72-83` (field removed), `src/v2/sites/sites-v2.service.ts:90-91`, `src/v2/sites/site-v2.view.ts` (`operationalDayStart: string | null` from the plant clock today; `:28` `site.timezone` → `clock.timeZone`, B-1.5 a), `src/v2/sites/sites-v2.controller.ts:45` (description)
- Modify: `src/calendar/calendar-preview.service.ts:134` (`site.operationalDayStart` → `clock.dayStartOn(date)`; 1.4 covered only `:132`, B-1.5 a)
- Modify: `src/v2/reports/calendar-basis-sql.ts:13-36` (delete `PlantDay`, `loadPlantDay`), `src/v2/reports/calendar-basis-report.ts:205-230` (`clock.daysIn(window)`; `operationalDayStart` of the view = `clock.dayStartOn(firstDay)`), `src/domain/calendar/schedule-metrics.ts:101-112` (`operationalDateAt` deleted; `productionDate` stays for the generator)
- Delete: `src/domain/kpi/calendar-days.ts` (the 1.3 `calendarDays` wrapper and `operationalDateOf`). Importers of `CalendarDay` switch to `domain/time/plant-days.ts` (A18a).
- Modify: `src/domain/kpi/calendar-basis.spec.ts` (`:10` imports both deleted functions). Its `calendarDays` / `operationalDateOf` cases move into `src/domain/time/plant-clock.spec.ts`, rewritten against `PlantClock.daysIn` / `operationalDateAt` (A18b).
- Create: `server/pro-act-backend/src/calendar/time-owner-hygiene.spec.ts`
- Modify: `docs/foundation/08_PHASE_LOG.md` (T06 count, Step 6)
- Modify (frontend, same task): `src/features/admin/plants/site-dialog.tsx`, `site-form-model.ts`, `sites-section.tsx:21` (null-safe), `src/features/settings/loss-accounting/loss-accounting-form.tsx`, `loss-accounting-model.ts` (no Day start field; `periodLabel` reads "Daily accounting"), `src/api/v2/types/sites.ts`, their tests
- Modify: `openapi/v2.json`, `src/api/v2/schema.d.ts`

**Interfaces:**
- Consumes: `PlantClock.dayStartOn`, `daysIn`, `hasCalendar` (1.3); `assertNewCalendarRules` (1.2); `withPlantDefaults(input, clock, scope)` (1.4).
- 04's "policy version bump" is met without rewriting any stored policy row (approved records are immutable): stored v1–v3 bodies keep parsing with `dayStart` dropped, new versions cannot carry it.
- Produces: `assertDayStartOnShiftStart(definition: CalendarDefinition): void` → `CalendarDefinitionError('DAY_START_OFF_SHIFT_BOUNDARY', 'the operational day must start when a shift starts (<HH:mm> on <weekday>)')`. The rule: for every ISO weekday on which at least one template applies (`appliesOn`), a template that applies that weekday has `startLocal === operationalDayStart`. It is called only through `assertNewCalendarRules` (create / update / publish).
- Produces: `assertDayStartConsistent(manager: EntityManager, input: { tenantId: string; siteId: string; unitId: string | null; effectiveFrom: string; dayStart: string }, clock: PlantClock): Promise<void>` in `day-start-guards.ts` (guards 1–3).

- [ ] **Step 1: Write the failing tests**

```ts
// calendar-write-rules.spec.ts (T06). s(name, start, end, weekdays?) builds a template; weekdays fill the
// template's existing applies-on field (all seven when omitted).
it('refuses day start 06:00 with Day 08:00–20:00 / Night 20:00–08:00', () => {
  expect(() => assertNewCalendarRules({ ...base, operationalDayStart: '06:00', shiftTemplates: [s('Day', '08:00', '20:00'), s('Night', '20:00', '08:00')] }))
    .toThrow(expect.objectContaining({ code: 'DAY_START_OFF_SHIFT_BOUNDARY' }));
});
it('accepts HDPE Day 06:00–18:00 / Night 18:00–06:00 with day start 06:00 (F8), and the as-is 24 h Day shift 00:00 with day start 00:00', () => {
  expect(() => assertNewCalendarRules({ ...base, operationalDayStart: '06:00', shiftTemplates: [s('Day', '06:00', '18:00'), s('Night', '18:00', '06:00')] })).not.toThrow();
  expect(() => assertNewCalendarRules({ ...base, operationalDayStart: '00:00', shiftTemplates: [s('Day', '00:00', '00:00')] })).not.toThrow();
});
it('checks each weekday on its own: a Thursday-only Day shift from 08:00 breaks a 06:00 day start', () => {
  const templates = [s('Day', '06:00', '18:00', [1, 2, 3, 5, 6, 7]), s('Day Thu', '08:00', '20:00', [4]), s('Night', '18:00', '06:00')];
  expect(() => assertNewCalendarRules({ ...base, operationalDayStart: '06:00', shiftTemplates: templates }))
    .toThrow(expect.objectContaining({ code: 'DAY_START_OFF_SHIFT_BOUNDARY', message: expect.stringContaining('Thursday') }));
});
it('a stored version with an off-boundary day start still generates shifts (write-time rule only, A04)', () => {
  const legacy = { ...base, operationalDayStart: '06:00', shiftTemplates: [s('Day', '08:00', '20:00'), s('Night', '20:00', '08:00')] };
  expect(() => generateShifts(legacy, { from: '2026-11-01', to: '2026-11-08' })).not.toThrow();   // arguments as generateShifts takes them
});
// loss-accounting-policy.spec.ts
it('reads a stored v3 body with dayStart 00:00 and drops the field', () => {
  expect(parseLossAccounting({ grain: 'day', dayStart: '00:00', lossBasis: 'declared', targetSource: 'declared' })).not.toHaveProperty('dayStart');
});
// loss-accounting DTO spec
it('a new loss-accounting version carrying dayStart is 400', async () => {
  expect(await rejectedFields(LossAccountingVersionDto, { grain: 'day', dayStart: '00:00', effectiveFrom: '2026-12-01T00:00:00+03:30' })).toContain('dayStart');
});
// downtime-calendar-basis.int-spec.ts (extend): HDPE Extruder1 producing HD5502
it('day buckets follow a 07:00 calendar day start, not the site copy or midnight', async () => {
  // site version 07:00 with HDPE_SHIFTS_07 (Day 07–19, Night 19–07); Extruder1 stop 2026-11-03 06:30–07:30 local
  const report = await calendarBasis({ from: '2026-11-02T03:30:00Z', to: '2026-11-04T03:30:00Z', groupBy: 'day' });
  expect(report.buckets.map((b) => b.key)).toEqual(['2026-11-02', '2026-11-03']);
  expect(secondsOf(report, '2026-11-02')).toBe(1800);  // 06:30–07:00 belongs to 2 Nov
  expect(secondsOf(report, '2026-11-03')).toBe(1800);
});
// calendars-api.int-spec.ts (extend). HDPE plant: default site with a 06:00 site version (HDPE_SHIFTS_06) published from
// 2026-10-01, a second (non-default) site, unit Extruder1; hdpeCalendar(shifts, dayStart) = a valid version body.
it('a unit override with day start 07:00 under a 06:00 site calendar is 422 DAY_START_DIFFERS_FROM_SITE', async () => {
  const res = await world.post('calendar-versions', { ...hdpeCalendar(HDPE_SHIFTS_07, '07:00'), unitId: extruder1Id, effectiveFrom: '2026-11-10' }).expect(422);
  expect(res.body.code).toBe('DAY_START_DIFFERS_FROM_SITE');
});
it('a version of a non-default site with day start 07:00 under the 06:00 plant clock is 422 DAY_START_DIFFERS_FROM_SITE naming the site (A18c)', async () => {
  const res = await world.post('calendar-versions', { ...hdpeCalendar(HDPE_SHIFTS_07, '07:00'), siteId: secondSiteId, effectiveFrom: '2026-11-10' }).expect(422);
  expect(res.body).toMatchObject({ code: 'DAY_START_DIFFERS_FROM_SITE', details: { siteId: secondSiteId } });
});
it('a 07:00 site version is 422 DAY_START_DIFFERS_FROM_UNIT_OVERRIDE while a winning 06:00 Extruder1 override is in force on a later date', async () => {
  await publish({ ...hdpeCalendar(HDPE_SHIFTS_06, '06:00'), unitId: extruder1Id, effectiveFrom: '2026-12-01' });   // open-ended override
  const res = await world.post('calendar-versions', { ...hdpeCalendar(HDPE_SHIFTS_07, '07:00'), effectiveFrom: '2026-11-20' }).expect(422);
  expect(res.body).toMatchObject({ code: 'DAY_START_DIFFERS_FROM_UNIT_OVERRIDE', details: { unitIds: [extruder1Id] } });
});
it('the first calendar of a plant without operationalDayStart is 422 OPERATIONAL_DAY_START_REQUIRED', async () => {
  const { operationalDayStart, ...body } = hdpeCalendar(HDPE_SHIFTS_06, '06:00');
  expect(operationalDayStart).toBe('06:00');
  const res = await worldWithoutCalendar.post('calendar-versions', { ...body, effectiveFrom: '2026-11-01' }).expect(422);
  expect(res.body.code).toBe('OPERATIONAL_DAY_START_REQUIRED');
});
// time-owner-hygiene.spec.ts (grepSources skips specs, so the pattern below never matches itself, B-1.5 b)
it('nothing reads the site day-start copy or the site/calendar zone copies any more', () => {
  expect(sourceFiles()).toContain('src/main.ts');
  expect(grepSources(/site\.operationalDayStart|sites"?\."?operational_day_start|site\.timezone\b|version\.timezone\b|loadPlantDay|DEFAULT_OPERATIONAL_DAY_START/, { except: [
    'src/database/migrations/', 'src/calendar/entities/', 'src/domain/calendar/shift-generator.ts', 'src/calendar/calendar-resolution.ts',
    'src/periods/external-reports.service.ts',   // dead code, deleted in P8.1
    'src/v2/calendars/calendar-v2.view.ts',      // shows the version's own stored zone
  ] })).toEqual([]);
});
```

(The shift generator, `calendar-resolution.ts` and `calendar-v2.view.ts` keep reading a version's own `timezone`/`operationalDayStart`. After 1.4 every new version's zone equals the plant's, and the plant zone cannot change once a version is published (existing 409 `TIMEZONE_LOCKED`). The day start of a version IS the owner. Legacy T13 rows counted by `time-facts.sql` are corrected in Task 4.11.)

- [ ] **Step 2: Run** the unit specs and `npm run test:int -- test/integration/downtime-calendar-basis.int-spec.ts test/integration/calendars-api.int-spec.ts` → FAIL.
- [ ] **Step 3: Implement** in the order: write-time validator → `day-start-guards.ts` + calendar-versions defaults → migration + site entity/DTO/view (`site-v2.view.ts:28`, `calendar-preview.service.ts:134`) → loss-accounting policy/DTO/switch → calendar-basis → move the `calendar-basis.spec.ts` cases into `plant-clock.spec.ts` → deletions (`calendar-days.ts`).
- [ ] **Step 4: Run** the specs → PASS; `npx jest src/domain src/calendar src/periods src/v2/loss-accounting src/v2/sites src/v2/reports` in chunks; `npm run test:int -- test/integration/migrations.int-spec.ts test/integration/calendar-schedule.int-spec.ts test/integration/declared-accounting.int-spec.ts test/integration/sites-v2.int-spec.ts` → green. `wc -l` the four files C05 names → each ≤ 400.
- [ ] **Step 5: Frontend** — site dialog and loss-accounting form; `npx vitest run src/features/admin/plants src/features/settings/loss-accounting` → PASS.
- [ ] **Step 6: T06 check before merge (A04).** Read the T06 count and the seconds-less exclusion count in `docs/foundation/time-facts-2026-11-29.txt` (Task 0.3). When either is > 0, those stored versions must keep generating; the "stored version … still generates shifts" cases above cover that. Record both counts in `08_PHASE_LOG.md`.
- [ ] **Step 7: Contract.** `npm run openapi:v2:update`; root `npm run api:types`; `npx vitest run src/api/v2/payload-contract.test.ts` → PASS.
- [ ] **Step 8: Commit** `git commit -m "fix(foundation/p1): the calendar version in force owns the day start; day start on a shift start (1.5, T05, T06) — contract change"` (include `08_PHASE_LOG.md`).

### Task 1.6: Week start, weekend days, month calendar = explicit plant settings

**Files:**
- Modify: `src/domain/calendar/week-start.ts` (delete `defaultWeekStart`)
- Modify: `src/v2/administration/hierarchy/hierarchy-v2.dto.ts`:
  - `:77-85` `CreatePlantV2Dto.weekStart` required (description "First day of the reporting week, chosen at creation").
  - `CreatePlantV2Dto.weekendDays: number[]` **required** (A19). Validators: `@IsArray() @ArrayMaxSize(6) @IsInt({ each: true }) @Min(1, { each: true }) @Max(7, { each: true }) @ArrayUnique()`, no `@IsOptional()`; an empty array (no weekend) is allowed. Description: "Weekend days, ISO 1 = Monday … 7 = Sunday; chosen at creation, editable in Plant settings".
  - `:88-107` `PlantDisplaySettingsV2Dto` + `weekendDays?: number[]` with the same validators.
- Modify: `src/v2/administration/hierarchy/hierarchy-v2.service.ts:166-170` (no week-start default; writes `weekStart` and `weekendDays` as given)
- Modify: `hierarchy-v2.view.ts` (`weekendDays: number[]`), `src/tenant/tenant.service.ts:115-155` (`updateDisplaySettings` writes and audits `weekendDays`; label "Weekend days"), `src/tenant/tenant-display-settings.ts` (labels)
- Create: `src/database/migrations/1794800300000-TenantWeekSettingsRequired.ts` (A19). Up: `ALTER COLUMN "week_start" DROP DEFAULT` and `ALTER COLUMN "weekend_days" DROP DEFAULT` (the temporary `{6,7}` of 1.3). Down: `SET DEFAULT 'monday'` and `SET DEFAULT '{6,7}'`. Modify `src/tenant/tenant.entity.ts:100-107` (no default on either column).
- Modify (every tenant insert names `week_start` and `weekend_days`; after the migration an insert without them fails, A19):
  - integration support: `test/integration/support/seed-plant.ts`, `support/admin-world.ts`, `support/seed-event-world.ts` (already explicit since 1.3; check);
  - the 8 specs with a raw `INSERT INTO tenants`: `accounting-migration`, `calendar-migration`, `demo-oee-policy`, `periods-migration`, `pi-certified-connection`, `plans-migration`, `profiles-migration`, `rca-knowledge-sharing` (`.int-spec.ts`);
  - `test/integration/plant-clock.int-spec.ts` (1.3): tenant D's insert names both values, and its "temporary default {6,7}" case is deleted, superseded by this task's "raw insert fails" case;
  - scripts: `scripts/marun-train/step-admin.ts` and `train-catalog.ts` (`weekendDays: [4, 5]` next to `weekStart: 'saturday'` in the `POST /v2/tenants` body), and the demo seeders `scripts/bootstrap-admin.ts:88`, `scripts/seed-demo-users.ts:50`, `scripts/demo-personas/demo-world.ts`. Also any other `grep -rln "'tenants'" scripts` hit that inserts.
- **Controller ruling (29 Nov) — the two other tenant-creating paths follow v2.** `TenantService.create` takes `weekStart` and `weekendDays` as required parameters (no defaults anywhere). (a) v1 `POST /tenants` (`src/tenant/tenant.controller.ts:78`): `CreateTenantDto` gains required `weekStart` and `weekendDays` with the same validators as v2 → 400 when missing (the v1 route is deleted in 6.7). (b) Registration (`src/auth/auth.service.ts:217`, admin-only, public only with `AUTH_ALLOW_PUBLIC_REGISTRATION=true`): the register DTO gains optional `weekStart` and `weekendDays`; they are **required only when the call creates a new plant** → 400 `PLANT_WEEK_SETTINGS_REQUIRED` naming both fields; joining an existing plant needs neither. Update every test helper / e2e util that registers into a new plant to pass both (HDPE values: `saturday`, `[4,5]`). Tests: v1 create without `weekendDays` → 400; register into a new plant without them → 400 `PLANT_WEEK_SETTINGS_REQUIRED`; register into an existing plant without them → 201. Contract change: both DTOs (OpenAPI update).
- Modify: `src/domain/close/month-close-policy.ts` (`MonthClosePolicy` without `financialCalendar` / `weekendDays`; parser ignores those two legacy keys; `monthCloseDefault()` takes no argument — Tehran rule deleted), `src/close/workflow-policies.service.ts:108-123`
- Modify: `src/close/month-context.ts` (A25). `loadMonthContext` loads the clock **once** (`loadPlantClock(manager, tenantId)`) and passes it to `monthFor` and `plantCloseCalendar`. Calendar = `clock.settings.calendarSystem`, weekend = `clock.settings.weekendDays`.
- Modify: `src/close/close-calendar.ts:42-75` (`plantCloseCalendar(manager, tenantId, { from, clock })`: this task drops the `weekendDays` input added in 1.4, A23), `src/v2/close/month-close-v2.view.ts:59,236` (`policy.weekendDays` filled from the plant setting; response shape unchanged), repo-root `contracts/policies/month_close.schema.json` (not under the backend; two fields no longer required, marked deprecated; B-1.6 d)
- Modify: `src/v2/reports/report-scope.ts:111-120` (`tenantWeekStart` → plant clock, no `'monday'` fallback), `src/v2/pla-reports/reconciliation-trend.ts:37-46` (`bucketOf(state, groupBy, clock: PlantClock)`: week = `clock.weekKey`, month = `clock.monthKey` — fixes the Gregorian `slice(0, 7)` month on Persian plants, T12)
- Modify: `src/domain/calendar/tzdata-check.ts` (`tzdataProblems(zonesInUse: readonly string[], tzVersion: string | undefined = process.versions.tz)`: invalid zone → problem; `tzVersion < '2022b'` → problem)
- Modify: `src/common/startup/report-tzdata.ts` (`reportTzdataProblems(dataSource: DataSource): Promise<void>`, querying `SELECT DISTINCT "timezone" FROM "tenants" WHERE "timezone" IS NOT NULL`). Modify its callers `src/bootstrap-api.ts` and `src/bootstrap-worker.ts` (the bodies moved out of `main.ts:22` / `worker.ts:13` in 0.5a). They call `reportTzdataProblems(app.get(DataSource))` right after `NestFactory.create` / `createApplicationContext`, because there is no DB before Nest starts. The entry calls in `main.ts` / `worker.ts` (pin + config, A07) stay first (A11).
- Modify: `plans/DECISIONS.md` (A25): "a weekend (or month calendar) edit in Plant settings moves the close deadlines of months not yet closed; a closed `month_close` row keeps its stored calendar".
- Modify (frontend, same task):
  - `src/features/admin/plants/hierarchy-form-model.ts` (no `AUTO_WEEK`; initial `weekStart: 'saturday'` and `weekendDays: [4, 5]`; both always sent);
  - `hierarchy-form-page.tsx:54`: the "Automatic" option lives here, not in `hierarchy-fields.tsx`; remove it (A26);
  - `hierarchy-fields.tsx` (required week-start select and the weekend checkboxes);
  - `form-help.ts:5` (WEEK_TERM: "Chosen when the plant is created (Saturday pre-selected); editable in Plant settings."; add a weekend term "Chosen when the plant is created (Thursday and Friday pre-selected); editable in Plant settings.");
  - new `src/features/settings/weekend-days-field.tsx`: the presentational Mon–Sun checkbox group, used by the create form and by `weekend-days-form.tsx`;
  - `src/features/settings/weekend-days-form.tsx` (new, ≤ 150 lines; at least one working day);
  - `src/features/settings/use-tenant-display-settings.ts` (`useSaveWeekendDays`), `src/features/settings/settings-page.tsx` (renders the weekend form under the week start);
  - `src/features/ux-kit/date-inputs/calendar-month-model.ts:28-37` (`weekStartIndex(weekStart: WeekStart)`; `DEFAULT_WEEK_START` deleted) and its other caller `src/features/plans-profiles-calendars/model/calendar-days.ts:25` (A26);
  - `calendar-popover.tsx:75-80` (waits for the plant week start), `src/api/v2/types/` plant types.
- Modify: `openapi/v2.json`, `src/api/v2/schema.d.ts`

**Interfaces:**
- Consumes: `PlantClock` (1.3; `weekend_days` column from 1.3).
- Produces: `plantCloseCalendar(manager: EntityManager, tenantId: string, input: { from: string; clock: PlantClock }): Promise<PlantCloseCalendar>`; `bucketOf(state: PeriodState, groupBy: TrendGroup, clock: PlantClock): string`; `reportTzdataProblems(dataSource: DataSource): Promise<void>`.

- [ ] **Step 1: Write the failing tests**

```ts
// hierarchy-v2.service.spec.ts / DTO spec
it('creating a plant without weekStart or weekendDays is 400 naming both (A19)', async () => {
  expect(await rejectedFields(CreatePlantV2Dto, { code: 'HDPE-2', name: 'HDPE 2', organizationId: ORG, timezone: 'Asia/Tehran' }))
    .toEqual(expect.arrayContaining(['weekStart', 'weekendDays']));
  expect(await rejectedFields(CreatePlantV2Dto, { code: 'HDPE-2', name: 'HDPE 2', organizationId: ORG, timezone: 'Asia/Tehran', weekStart: 'saturday', weekendDays: [4, 5] })).toEqual([]);
  expect(await rejectedFields(CreatePlantV2Dto, { code: 'HDPE-2', name: 'HDPE 2', organizationId: ORG, timezone: 'Asia/Tehran', weekStart: 'saturday', weekendDays: [] })).toEqual([]);
});
// int spec that creates plants (POST /v2/tenants; e.g. hierarchy-edit-v2.int-spec.ts)
it('a plant created with Saturday and Thu + Fri stores and shows both', async () => {
  const created = await admin.post('tenants', { ...plantBody, weekStart: 'saturday', weekendDays: [4, 5] }).expect(201);
  expect(created.body).toMatchObject({ weekStart: 'saturday', weekendDays: [4, 5] });
});
it('a raw tenant insert without week_start or weekend_days fails once the defaults are gone', async () => {
  await expect(manager.query(`INSERT INTO tenants (id, code, name, organization_id, is_active) VALUES ($1, 'x', 'x', $2, true)`, [randomUUID(), ORG]))
    .rejects.toThrow(/null value in column "(week_start|weekend_days)"/);
});
it('weekend days must be distinct ISO weekdays leaving a working day', async () => {
  expect(await rejectedFields(PlantDisplaySettingsV2Dto, { weekendDays: [4, 4] })).toContain('weekendDays');
  expect(await rejectedFields(PlantDisplaySettingsV2Dto, { weekendDays: [1, 2, 3, 4, 5, 6, 7] })).toContain('weekendDays');
});
// month-close.int-spec / month-context spec
it('changing the plant weekend moves the close deadlines of Aban 1405', async () => {
  // tenant persian, weekend {4,5}, close days 3 / 5, no holidays
  expect((await context('1405-08')).deadlines).toEqual({ quantitiesDue: '2026-11-24', financeDue: '2026-11-28' });
  await setWeekend([6, 7]);
  expect((await context('1405-08')).deadlines.quantitiesDue).toBe('2026-11-25');
});
it('reports and month close use the same month: 2026-11-03 is 1405-08 in both', async () => {
  expect(bucketOf(stateOn('2026-11-03'), 'month', clock)).toBe('1405-08');
  expect((await context('current', at('2026-11-03T08:00:00Z'))).month.key).toBe('1405-08');
});
it('a stored month_close body with financialCalendar gregorian and weekendDays [6,7] no longer overrides the plant settings', async () => {
  await approveMonthClosePolicy({ ...monthCloseBody, financialCalendar: 'gregorian', weekendDays: [6, 7] });   // legacy keys of a stored body
  expect((await context('current', at('2026-11-03T08:00:00Z'))).month.key).toBe('1405-08');   // plant: persian
  expect((await context('1405-08')).deadlines.quantitiesDue).toBe('2026-11-24');               // plant weekend {4,5}, not {6,7}
});
// tzdata-check.spec.ts
it('reports an unknown zone in use and tzdata older than 2022b', () => {
  expect(tzdataProblems(['Asia/Tehran', 'Mars/Olympus'], '2024a')).toEqual([expect.stringContaining('Mars/Olympus')]);
  expect(tzdataProblems(['Asia/Tehran'], '2021e')).toEqual([expect.stringContaining('2022b')]);
});
// report-tzdata.spec.ts (create, A11): once Nest has started, the zones in use come from the DB
it('reads the zones in use from tenants and reports an invalid one', async () => {
  const dataSource = { query: jest.fn().mockResolvedValue([{ timezone: 'Mars/Olympus' }]) } as unknown as DataSource;
  const logged = jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);   // the level report-tzdata uses today
  await reportTzdataProblems(dataSource);
  expect(dataSource.query).toHaveBeenCalledWith(expect.stringContaining('SELECT DISTINCT "timezone" FROM "tenants"'));
  expect(logged).toHaveBeenCalledWith(expect.stringContaining('Mars/Olympus'));
});
// week-start hygiene (unit). Rule shapes only: a comparison with 'Asia/Tehran' is a rule, while a swagger
// `example: 'Asia/Tehran'` is legitimate API documentation (B-1.6 a). grepSources skips specs, so no self-match.
it('no Tehran rule and no week-start fallback remain', () => {
  expect(sourceFiles()).toContain('src/main.ts');
  expect(grepSources(/[!=]==\s*'Asia\/Tehran'|'Asia\/Tehran'\s*[!=]==/, { except: ['src/database/migrations/'] })).toEqual([]);
  expect(grepSources(/defaultWeekStart|\?\? 'monday'|weekStart: WeekStart = 'monday'/)).toEqual([]);
});
```

Frontend (`hierarchy-edit.test.tsx`, new `weekend-days-form.test.tsx`):
- The create form shows "First day of the week" pre-set to Saturday with no "Automatic" option, and the weekend with Thursday and Friday pre-ticked.
- The POST body contains `weekStart: 'saturday', weekendDays: [4, 5]`.
- In Plant settings, saving Thu + Fri sends `PATCH …/display-settings { weekendDays: [4, 5] }`.
- Ticking all seven days is refused with "Leave at least one working day" (B-1.6 e).

- [ ] **Step 2: Run** the backend specs (`npx jest src/v2/administration src/domain/close src/domain/calendar src/v2/pla-reports src/close src/common/startup`) and `npm run test:int -- test/integration/month-close.int-spec.ts test/integration/hierarchy-edit-v2.int-spec.ts` → FAIL.
- [ ] **Step 3: Implement** (after the controller has answered the STOP above): backend, the migration, every listed tenant insert, `reportTzdataProblems` after Nest starts, the `plans/DECISIONS.md` entry, then the frontend.
- [ ] **Step 4: Run** → PASS; `npm run test:int -- test/integration/migrations.int-spec.ts test/integration/admin-config-v2.int-spec.ts test/integration/month-close-declared.int-spec.ts test/integration/pla-reports.int-spec.ts` (the existing specs that read `week_start`; `reports-week.int-spec.ts` does not exist, B-1.6 c) → green. The 8 raw-insert specs listed above, in chunks of 3–4 → no failure beyond the integration green start. `npx vitest run src/features/admin/plants src/features/settings src/features/ux-kit/date-inputs src/features/month-close src/features/plans-profiles-calendars` → PASS.
- [ ] **Step 5: Contract.** `npm run openapi:v2:update`; root `npm run api:types`; `npx vitest run src/api/v2/payload-contract.test.ts` → PASS.
- [ ] **Step 6: Commit** `git commit -m "fix(foundation/p1): week start, weekend and month calendar are explicit plant settings used by reports and close (1.6, T12, Tehran rules) — contract change"` (include `plans/DECISIONS.md`, the seeders and the integration files touched).

### Task 1.7: Operational-day fixes

(The bad-actor review window is fixed in Task 1.4.)

**Files:**
- Modify: `src/close/month-context.ts:41-62`: only the `'current'` branch changes (month of `clock.operationalDateAt(now)`), using the clock that Task 1.6 already loads once in `loadMonthContext` (A25)
- Modify: `src/v2/close/month-close-v2.view.ts:185-192` (`monthStartedAt(asOf, firstDate, clock)` uses `clock.operationalDateAt`) and `src/v2/close/month-close-v2.view.spec.ts` (it tests the `monthStartedAt` signature; A24)
- Modify: `src/close/month-coverage.ts:90-108`: `endsAt = max(lastPeriodEnd, clock.dayWindow(addDays(month.endDate, -1)).end)`, keeping today's `max(lastEnd, localEnd)` guard for periods that end late (A24). Its caller `src/close/month-close.service.ts:152` passes the clock (A24).
- Delete `localDateOf` from `src/close/close-calendar.ts:84-87` (deadlines keep `endOfLocalDay` in `clock.timeZone`: office working days, not production days)
- Modify (SQL): `src/notifications/downtime-alerts.ts:48-66` (`BACKLOG_SQL`) and `src/notifications/work-item-resolution-sql.ts:21-36,125-140`. The fallback `(e."start_time" AT TIME ZONE coalesce(t."timezone", 'UTC'))::date` becomes `plant_operational_date(e."tenant_id", e."start_time")`. Rows whose date is NULL (no calendar) are skipped (`AND … IS NOT NULL`). Before dropping `JOIN "tenants" t`, check that `t` serves only that fallback; keep the join if any other column of `t` is read (B-1.7 e).
- Modify (look-backs): `src/notifications/sla-reminders.ts:36-40` and `src/close/reconciliation-queue.service.ts:136-145` (`since` = `addDays(clock.operationalDateAt(asOf), -QUEUE_WINDOW_DAYS)`), `src/notifications/sla-escalation.job.ts:34-41` (tenant prefilter `addDays(now.toISOString().slice(0, 10), -QUEUE_WINDOW_DAYS - 1)`; no `utcDate` helper exists, B-1.7 b; a superset, and the per-tenant notifier applies the exact plant date), `src/v2/reconciliation/reversible-lines.ts:98-106` (`since` = `addDays(period.localDate, -REVERSIBLE_WINDOW_DAYS)`)
- Test: `test/integration/month-close.int-spec.ts` (extend). The month-context and month-coverage cases call `loadMonthContext` / `monthCoverage` against SQL, so they are integration tests, not a unit spec (B-1.7 c). Also extend `test/integration/work-item-resolution.int-spec.ts` (backlog item resolution) and `test/integration/work-reminder-notifications.int-spec.ts` (the `BACKLOG_SQL` backlog), the existing specs that cover `uncoded_backlog`.
- Modify: `docs/foundation/08_PHASE_LOG.md` (EXPLAIN ANALYZE, Step 5)

**Interfaces:**
- Consumes: `loadPlantClock`, `PlantClock.operationalDateAt`, `dayWindow`, SQL `plant_operational_date` (1.3); the clock loaded once by `loadMonthContext` (1.6).
- Produces: `monthStartedAt(asOf: Date, firstDate: string, clock: PlantClock): boolean`; `monthCoverage(manager: EntityManager, month: MonthDates, clock: PlantClock): Promise<MonthCoverage>` (was `timezone: string`); `loadMonthContext` keeps its signature (the clock is loaded inside it since 1.6).

- [ ] **Step 1: Write the failing tests** (HDPE: Asia/Tehran, site calendar 06:00 with `HDPE_SHIFTS_06`)

```ts
// month-close.int-spec.ts (extend; SQL-backed, B-1.7 c)
it('03:00 local on 1 Dec belongs to 30 Nov and to November (Gregorian plant)', async () => {
  const context = await loadMonthContext(manager, policies, { tenantId, selector: 'current', now: new Date('2026-11-30T23:30:00Z') });
  expect(context.month.key).toBe('2026-11');
});
it('03:00 local on 1 Dey 1405 is still Azar on a Persian plant', async () => {
  expect((await current(new Date('2026-12-21T23:30:00Z'))).month.key).toBe('1405-09');
});
it('a month is over at the day start after its last production day', async () => {
  expect((await monthCoverage(manager, aban1405, clock)).endsAt).toEqual(new Date('2026-11-22T02:30:00Z'));
});
it('a period that ends after that day start keeps the month open until it ends (A24)', async () => {
  // an Extruder1 production period of 1405-08-30 ending 2026-11-22T06:00:00Z (a late-closing last period)
  expect((await monthCoverage(manager, aban1405, clock)).endsAt).toEqual(new Date('2026-11-22T06:00:00Z'));
});
// work-reminder-notifications.int-spec.ts (extend)
it('an uncoded Extruder1 stop at 04:00 local on 3 Nov without a period is backlog of production day 2 Nov', async () => {
  // stop 2026-11-03T00:30:00Z–01:00:00Z, closed, uncoded, unplanned; no production period covers it
  const rows = await backlog(tenantId, window);
  expect(rows).toEqual([expect.objectContaining({ unit_name: 'HDPE Extruder 1', local_date: '2026-11-02', stops: 1, uncoded_seconds: 1800 })]);
});
// work-item-resolution.int-spec.ts (extend; helpers as that spec already has them)
it('the backlog reminder of 2 Nov resolves once that stop is coded', async () => {
  const item = await openBacklogItem(tenantId, extruder1Id, '2026-11-02');   // the uncoded_backlog work item of the stop above
  await codeStop(stopId, reasonCode);
  await resolveWorkItems(tenantId);                                         // runs work-item-resolution-sql
  expect(await workItemState(item.id)).toBe('resolved');
});
```

- [ ] **Step 2: Run** `npx jest src/close src/notifications src/v2/reconciliation src/v2/close` and `npm run test:int -- test/integration/month-close.int-spec.ts test/integration/work-reminder-notifications.int-spec.ts test/integration/work-item-resolution.int-spec.ts` → FAIL.
- [ ] **Step 3: Implement** the changes listed (check the `JOIN "tenants" t` before deleting it).
- [ ] **Step 4: Run** → PASS; `npm run test:int -- test/integration/month-close*.int-spec.ts test/integration/reconciliation*.int-spec.ts test/integration/work-item-role-lost.int-spec.ts` (files that exist) → green.
- [ ] **Step 5: EXPLAIN ANALYZE (A20).** `plant_operational_date` is a `LANGUAGE sql` function with table lookups. It is not inlined and runs once per event row. Record `EXPLAIN (ANALYZE, BUFFERS)` of `BACKLOG_SQL` at HDPE volume in `08_PHASE_LOG.md`. Run it on `proact_baseline` with this branch's migrations, restored per Task 0.3 Step 8 (owner go-ahead; it may be combined with Task 1.9 Step 2). When the time is over the budget in `plans/ENGINEERING_STANDARDS.md`, resolve the date once per (tenant, date) with a `LATERAL` join and measure again.
- [ ] **Step 6: Commit** `git commit -m "fix(foundation/p1): close, alerts, work items, SLA and look-backs use the production day (1.7, T14)"` (include `08_PHASE_LOG.md`).

### Task 1.8a: Frontend — one plant-clock hook, duplicates deleted

04 places the hook in `src/lib/dates`; in this codebase server-query hooks live in `src/api/v2/queries/` (TanStack Query, tenant keys), so the hook goes there and `src/lib/dates` keeps only pure helpers (recorded in `plans/DECISIONS.md` by Task 1.3, C10).

This task deletes only the helpers whose callers it migrates itself. The day-start hooks, `production-day-window.ts` and `currentPlantMonth` have their callers in 1.8b, so they are deleted at the end of 1.8b together with their hygiene patterns. Every commit builds: typecheck stays green (A26, C07).

**Files:**
- Create: `src/api/v2/queries/plant-clock.ts` (`usePlantClock`, `usePlantDayRange`), `src/api/v2/queries/plant-clock.test.tsx`
- Create: `src/api/v2/types/plant-clock.ts` (aliases of `components['schemas']['PlantClockV2View']` from `schema.d.ts`)
- Create: `src/test/source-scan.ts` (frontend twin of the shared source scan: `offenders(patterns)`, skipping `*.test.*`; C03, B-1.8a e)
- Modify: `src/api/v2/queries/invalidation.ts:23`. The `calendar_version` mapping adds `v2Keys.resource(tenant, 'plant-clock')`. The plant-settings notice already refetches every v2 query of the tenant (`invalidation.ts:99-118`) and needs no change (B-1.8a d).
- Modify: `src/features/ux-kit/use-plant-timezone.ts` (returns `{ timezone: clock.timeZone, source: 'plant', loading }`, `source: 'utc-fallback'` only on error, shown by `src/features/shell/plant-timezone-readout.tsx`); `src/api/v2/queries/reference-data.ts:66-71` (`choosePlantTimezone` deleted)
- Delete: `src/features/event-hub/model/plant-local-time.ts` (callers `event-hub/components/plant-time-field.tsx`, `event-hub/model/event-form.ts`, `event-hub-model.test.ts` → `@/lib/dates`), the local `plantToday` in `src/features/ux-kit/date-inputs/date-range-input.tsx:62`, `plantTimeParts` + `normalizeOffset` in `src/features/ux-kit/format/plant-time.ts` (`scope-header.tsx` → `zonedParts` / `offsetMinutesAt` of `@/lib/dates`), `choosePlantTimezone` (above)
- Not deleted here (moved to the end of 1.8b, A26): `src/features/ux-kit/use-operational-day-start.ts`, `src/features/pla-analytics/hooks/use-production-day-start.ts`, `src/features/ux-kit/production-day-window.ts`, `currentPlantMonth` in `src/lib/dates/plant-month.ts:18-23`
- Create: `src/lib/dates/plant-clock-hygiene.test.ts` (patterns of this task only; 1.8b adds its own)

**Interfaces:**
- Consumes: `GET /v2/plant-clock` (1.3).
- Produces: `usePlantClock(): { clock: PlantClockView | null; loading: boolean; error: unknown }` (query key `v2Keys.resource(tenant, 'plant-clock')` with the acting tenant `plantSelection?.tenant?.id || session?.tenant?.id`; `staleTime` 60 s; `refetchInterval` 60 s so "today" rolls at the plant day start); `usePlantDayRange(fromDate: string | null, toDate: string | null): { range: PlantDayRange | null; loading: boolean }` (`PlantDayRange = NonNullable<PlantClockView['range']>`; disabled until both dates are set). The single helper for typed plant-local times stays `plantLocalToUtc(local, timeZone)` / `utcToPlantLocal(iso, timeZone)` in `src/lib/dates/zoned-time.ts`; `plantToday(timeZone)` there remains the plant **calendar** date for display (due dates, calendar "today" highlight), never a production day.

- [ ] **Step 1: Write the failing tests**

```ts
// plant-clock.test.tsx. hdpeClockView(overrides) builds a complete PlantClockView (every field of PlantClockV2View).
// Only Date is faked: fully fake timers stall TanStack Query and waitFor (B-1.8a a).
beforeEach(() => vi.useFakeTimers({ toFake: ['Date'] }));
afterEach(() => vi.useRealTimers());
it('today is the server production day: 04:00 Tehran on 3 Nov shows 2 Nov whatever the browser clock says', async () => {
  vi.setSystemTime(new Date('2026-11-03T00:30:00Z'));
  serve('/v2/plant-clock', hdpeClockView({ operationalDate: '2026-11-02', dayStart: '06:00', weekStart: 'saturday', weekendDays: [4, 5], calendarSystem: 'persian', monthKey: '1405-08' }));
  const { result } = renderHook(() => usePlantClock(), { wrapper });
  await waitFor(() => expect(result.current.clock?.operationalDate).toBe('2026-11-02'));
});
it('a 1–14 Nov pick asks the server for the window and returns its bounds', async () => {
  const { result } = renderHook(() => usePlantDayRange('2026-11-01', '2026-11-14'), { wrapper });
  await waitFor(() => expect(result.current.range).toMatchObject({ start: '2026-11-01T02:30:00.000Z', end: '2026-11-15T02:30:00.000Z' }));
  expect(lastRequest().search).toBe('?fromDate=2026-11-01&toDate=2026-11-14');
});
// plant-clock-hygiene.test.ts (offenders() skips *.test.*, so these patterns never match this file)
it('no helper removed in 1.8a is still imported', () => {
  expect(offenders([/./])).toContain('src/main.tsx');   // the scan is not empty
  expect(offenders([/plant-local-time'/, /plantTimeParts/, /choosePlantTimezone/])).toEqual([]);
});
```

- [ ] **Step 2: Run** (from `D:\HMI_Project_Usama\ProAct`) `npx vitest run src/api/v2/queries/plant-clock.test.tsx src/lib/dates/plant-clock-hygiene.test.ts` → FAIL.
- [ ] **Step 3: Implement** `src/test/source-scan.ts`, the hook, the types, the invalidation, `usePlantTimezone`, and the deletions listed (callers of the deleted event-hub/ux-kit helpers switch to `@/lib/dates`).
- [ ] **Step 4: Run** `npx vitest run src/api/v2/queries/plant-clock.test.tsx src/lib/dates/plant-clock-hygiene.test.ts src/features/event-hub src/features/ux-kit src/features/shell` → PASS; `npm run typecheck` and `npm run lint` → green (no accepted red build).
- [ ] **Step 5: Commit** `git commit -m "feat(foundation/p1): usePlantClock — one server plant clock in the frontend; duplicate time helpers deleted (1.8a)"`.

### Task 1.8b: Frontend — business windows from the server

**Files (each moves from client day-start maths to `usePlantClock()` / `usePlantDayRange()`):**
- `src/features/pla-analytics/model/window-range.ts:50-55`, `components/window-range-control.tsx`, `components/plant-days-input.tsx`, `components/pla-foot-strip.tsx`, `hooks/use-band-summary.ts`, `hooks/use-dates-label.ts`, `capacity-gap/capacity-gap-model.ts`, `reports/reports-page.tsx`
- `src/features/downtime-analysis/model/production-day-range.ts:18`, `model/timeline-axis.ts:42,53` (ticks from `range.days[].start`), `components/production-date-range.tsx`, `components/window-column.tsx`, `hooks/use-downtime-band-summary.ts`, `hooks/use-stop-timeline.ts`
- `src/features/ops-reports/model/month-to-date.ts:40,65`, `model/month-window.ts:6-7`
- `src/features/month-close/components/month-nav.tsx` (current month = `clock.monthKey`)
- `src/features/equipment-setup/readiness-model.ts`, `use-guide-readiness.ts`; `src/features/master-data/reliability/shared/use-plant-window.ts`, `unit-state/coverage-panel.tsx`; `src/features/master-data/units/site-select.tsx:31` (day start from the clock)
- `src/features/plan-dashboard/model/period-grid-params.ts`; `src/features/rca/bad-actors/bad-actor-page.tsx`, `src/features/rca/model/plant-day.ts`
- `src/features/measurement-uncertainty/model/budget-dates.ts` (`currentPlantMonth` → `clock.monthKey`); `src/features/audit/work-summary-navigation.test.tsx` (mocks `use-production-day-start`; it stubs `/v2/plant-clock` instead) (A26)
- their tests (fixtures stub `/v2/plant-clock` instead of `/sites` day starts)
- Delete at the end of this task, once no caller is left (moved from 1.8a, A26): `src/features/ux-kit/use-operational-day-start.ts`, `src/features/pla-analytics/hooks/use-production-day-start.ts`, `src/features/ux-kit/production-day-window.ts`, `currentPlantMonth` in `src/lib/dates/plant-month.ts:18-23` (+ its export in `src/lib/dates/index.ts:38`)
- Modify: `src/lib/dates/plant-clock-hygiene.test.ts` (adds this task's patterns)

**Interfaces:** Consumes `usePlantClock`, `usePlantDayRange` (1.8a). A page whose window comes from picked dates sends exactly `range.start` / `range.end`; while the range loads it sends nothing (no guessed boundary).

- [ ] **Step 1: Write the failing tests** (extend existing page tests)

```ts
// page1-overview.test.tsx (PLA)
it('picking 1–14 Nov sends the server window, never midnight or a browser-computed boundary', async () => {
  serveClockRange({ fromDate: '2026-11-01', toDate: '2026-11-14', start: '2026-11-01T02:30:00.000Z', end: '2026-11-15T02:30:00.000Z' });
  await pickDates('2026-11-01', '2026-11-14');
  expect(lastRequest('/v2/reports/loss-statement').search).toContain('from=2026-11-01T02%3A30%3A00.000Z&to=2026-11-15T02%3A30%3A00.000Z');
});
// month-nav test (fake only Date, as in 1.8a)
it('the month navigator opens on the server month 1405-08, not the browser month', async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-25T12:00:00Z'));   // browser month: Dey 1405 / December 2026
  serve('/v2/plant-clock', hdpeClockView({ monthKey: '1405-08', calendarSystem: 'persian' }));
  renderMonthNav();
  expect(await screen.findByText(monthLabelOf('1405-08'))).toBeInTheDocument();   // the label month-nav renders for 1405-08
  vi.useRealTimers();
});
// timeline-axis test (New York, 31 Oct 2026 is 25 h)
it('day ticks sit on the server day starts, including a 25 h DST day', () => {
  const days = [
    { date: '2026-10-30', start: '2026-10-30T10:00:00.000Z', end: '2026-10-31T10:00:00.000Z' },
    { date: '2026-10-31', start: '2026-10-31T10:00:00.000Z', end: '2026-11-01T11:00:00.000Z' },
    { date: '2026-11-01', start: '2026-11-01T11:00:00.000Z', end: '2026-11-02T11:00:00.000Z' },
  ];
  const ticks = dayTicks(days);   // the day-tick function of timeline-axis.ts, now fed with range.days
  expect(ticks.map((t) => t.toISOString())).toEqual(days.map((d) => d.start));
  expect(ticks[2].getTime() - ticks[1].getTime()).toBe(25 * 3_600_000);
});
// plant-clock-hygiene.test.ts (extend)
it('no page builds a production-day window from a day start, and the day-start hooks are gone', () => {
  expect(offenders([/use-operational-day-start/, /use-production-day-start/, /production-day-window/, /currentPlantMonth/, /T\$\{[^}]*dayStart/, /T\$\{boundary\}/])).toEqual([]);
});
```

- [ ] **Step 2: Run** `npx vitest run src/features/pla-analytics src/features/downtime-analysis src/features/month-close` → FAIL.
- [ ] **Step 3: Implement** folder by folder; then delete the four helpers listed above (their callers are gone).
- [ ] **Step 4: Run** in chunks: `npx vitest run src/features/pla-analytics`, `src/features/downtime-analysis`, `src/features/ops-reports src/features/month-close`, `src/features/equipment-setup src/features/master-data`, `src/features/plan-dashboard src/features/rca`, `src/features/audit src/features/measurement-uncertainty`, `src/lib/dates` → PASS; `npm run typecheck`; `npm run lint` → green.
- [ ] **Step 5: Commit** `git commit -m "fix(foundation/p1): every business window comes from the server plant clock (1.8b)"`.

### Task 1.9: Phase 1 exit

**Files:** Modify `docs/foundation/08_PHASE_LOG.md`.

- [ ] **Step 1: Full checks in chunks** (as Task 0.4, **including the full integration suite in chunks by feature**, A05) → no failure beyond the green-start lists (unit, from 0.4 Steps 1–3, and integration, from the 0.4 Step 5 addendum).
- [ ] **Step 2: STOP — owner go-ahead** for the snapshot restore. Then run Task 0.3 Step 8 from the same dump. Its start line sets `DB_MIGRATIONS_RUN=true`, so the branch's migrations run on boot without relying on `.env` (A01). Export to `test/baseline/hdpe-2026-11-asis.p1.json` and compare with `hdpe-2026-11-asis.json`.
- [ ] **Step 3: Explain every diff** in the phase log. Expected diffs:
  - day buckets of the downtime / OEE reports caused by T05 / T14. Reports used the site's 06:00 copy, while the as-is data's calendar in force cuts days at 00:00 (itself wrong per F8, corrected in Task 4.11, not here);
  - month buckets on a Persian plant (T12), seen in the `reconciliation-trend?groupBy=month` export (A03);
  - week keys in the `oee?groupBy=week` export, only if the plant's week start changed.
  Any other diff is a defect to fix before exit. Restatement proposals for approved days are listed, not applied (decision 3).
- [ ] **Step 4: Role check on screen** (owner go-ahead for the stack rebuild, `docker-compose.devdb.yml` override): Plant settings, Plants (create), Sites, Calendars, PLA overview, Downtime analysis, Month close as admin, reza, omid, sara, leila, farid (`<name>@hdpe-train.mpc`); record what each role saw.
- [ ] **Step 5: Commit** `git add docs/foundation/08_PHASE_LOG.md && git commit -m "docs(foundation/p1): phase 1 exit — baseline diffs explained, roles checked"`.

---

## Pre-flight rulings applied (29 Nov)

Source: `.superpowers/sdd/2026-11-29-p0-p1-time-foundation/preflight.md` (54 rows, 47 rulings). Every ruling was adopted by the controller. A19 follows the controller's weekend decision.

- A01 → 0.3 Steps 7–8 (run after 0.5b; start line sets `DB_MIGRATIONS_RUN=true` + long retention; export line sets four `BASELINE_*`), 1.9 Step 2
- A02 → 0.3 Interfaces + Step 5 (`toISOString()` `Z` instants, `URLSearchParams`)
- A03 → 0.3 Step 5 (loss-tree `groupBy=kind`, `oee?groupBy=week`, `reconciliation-trend?groupBy=month`), 1.9 Step 3
- A04 → Global Constraints; 0.3 Step 6 (seconds-less exclusion count); 1.2 (`assertNewCalendarRules` at write time, `calendar-definition.ts` untouched); 1.5 (day-start rule write-time only, generator test, Step 6 T06 check)
- A05 → 0.4 Step 5 (integration green start addendum), 0.5b Step 4, 1.9 Step 1
- A06 → 0.5a Interfaces (retention defaults 30/30/30/90), 0.5b Files + Step 5 (compose keeps docker network values and differing defaults)
- A07 → 0.5a (thin entry points, `bootstrap-api.ts` / `bootstrap-worker.ts`, `AppConfigError(problems)` constructor), 1.1 Files
- A08 → 0.5a (`DB_SCHEMA: string | null`, identifier check in schema), 1.1 (both `extra` sites; no proact-postgres recreate), Global Constraints
- A09 → agrees; no change
- A10 → agrees; no change
- A11 → 1.6 Files (`reportTzdataProblems(dataSource)` called in `bootstrap-api.ts` / `bootstrap-worker.ts` after Nest starts), Step 4
- A12 → 1.3 Interfaces (`to_char` dates and `HH24:MI` in `loadPlantClock`)
- A13 → agrees; no change
- A14 → 1.2 (pure `src/domain/time/instant.ts`, decorators re-use it), 1.5 Files
- A15 → Global Constraints (1.2→1.6 strictly in sequence, no hand-merged generated files)
- A16 → agrees; covered by C03 and B-1.6
- A17 → (a) 1.3 (temporary default, test-world inserts named); (b) 1.3 loader throws `PLANT_TIMEZONE_MISSING` + tests, 1.4 (test tenants get a zone, export job fails with the code); (c) 1.4 — **applied differently**: an existing 409 `TIMEZONE_LOCKED` (`plant-timezone-lock.ts`, counts published versions) already refuses the zone change on the only path, so 1.4 keeps it and pins it with a test instead of adding a duplicate 422 `TIMEZONE_LOCKED_BY_PUBLISHED_CALENDAR`; contract table and the 1.5 note updated
- A18 → (a) 1.3 (`domain/time/plant-days.ts` + 3-line legacy wrapper); (b) 1.5 (`calendar-basis.spec.ts` cases move into `plant-clock.spec.ts`, `calendar-days.ts` deleted); (c) 1.5 guard 2 (non-default site version, `details.siteId`) + test, contract table
- A19 → Global Constraints; 1.3 migration + entity (temporary `{6,7}` default, test); 1.6 (migration `TenantWeekSettingsRequired` drops both defaults, `weekendDays` required on `POST /v2/tenants`, Thu + Fri pre-selected in the create form, editable in Plant settings, every tenant insert listed, tests), contract table
- A20 → 1.3 parity test (date before the first version, gap tenant C), 1.7 Step 5 (EXPLAIN ANALYZE, LATERAL fallback)
- A21 → agrees; no change
- A22 → 1.4 (`withPlantDefaults(input, clock, scope)` final signature), 1.5 Interfaces, Global Constraints (1.4 and 1.5 never parallel)
- A23 → 1.4 (`plantCloseCalendar` takes `{ from, weekendDays, clock }`), 1.6 (drops `weekendDays`)
- A24 → 1.7 Files (`month-close.service.ts:152`, `month-close-v2.view.spec.ts`, `endsAt = max(...)`) + late-period test
- A25 → 1.6 (clock loaded once in `loadMonthContext`; DECISIONS entry on re-dated deadlines), 1.7 (`'current'` branch only)
- A26 → 1.6 (`hierarchy-form-page.tsx`, `plans-profiles-calendars/model/calendar-days.ts`, Vitest chunk), 1.8a (deletes only its own callers' helpers; typecheck green), 1.8b (`budget-dates.ts`, `features/audit`, deletions + hygiene patterns at the end, chunks)
- B-0.3 → 0.3 Interfaces, Step 1 (identity keys, case-sensitive volatile rule, duplicate key throws, KPI case), Step 5 (per unit, `process.stdout.write`), runbook without password
- B-0.4 → see A05
- B-0.5a → 0.5a (a) JWT test added, old fallback sentence removed, phase-log line; (b) `@EnvInt` / `@EnvBoolean`, no `enableImplicitConversion`; (c) PORT 4004 logged; (d) commented-out Application section, section-only parser, secrets as `# KEY=`; (e) F7 note in Files
- B-0.5b → 0.5b (a) normalised hygiene paths via shared scan; (b) migrations excluded; (c) one `legacyEnvInt`; (d) `maxDepth` passed into the domain; (e) `PublicIf(BooleanConfigKey)`; (f) `resetAppConfigForTests()` + the 16 integration files listed and run
- B-1.1 → 1.1 (a) `TEST_TZ` in jest config, Step 5; (b) child-process test with a control case; (c) `pg_settings` source `client`; (d) `pinProcessTimeZone(): void`
- B-1.2 → 1.2 (a) `CreateProductionEventV2Dto`; (b) 30 files; (c) field classification step, `changeDate` test, table in the commit; (d) shared `grepSources`
- B-1.3 → 1.3 (a) `toHaveLength(4)`; (b) tenant B test filled; (c) see A12; (d) async `asPlantClockUnprocessable` + service spec; (e) v2.module +2 noted; (f) fixture import
- B-1.4 → 1.4 site test filled (`sites-v2.int-spec.ts`), update-path test added
- B-1.5 → 1.5 (a) `calendar-preview.service.ts:134`, `site-v2.view.ts:28` added, except-list extended; (b) shared scan skips specs; (c) four empty tests filled + unit-override test; (d) "in force" defined; (e) column-drops paragraph fixed; (f) `day-start-guards.ts`
- B-1.6 → 1.6 (a) comparison-only Tehran regex; (b) stored month_close test filled; (c) the three existing specs; (d) repo-root `contracts/` path; (e) "Ticking all seven days" wording; (f) A11, A19, A26
- B-1.7 → 1.7 (a) backlog-resolution test filled; (b) `now.toISOString().slice(0, 10)`; (c) cases in `month-close.int-spec.ts`; (d) A24; (e) check the join before deleting it
- B-1.8a → 1.8a (a) `vi.useFakeTimers({ toFake: ['Date'] })`; (b) A26; (d) `v2Keys.resource(tenant, 'plant-clock')`, only `calendar_version` mapping changes; (e) `offenders` skips tests
- B-1.8b → 1.8b month-nav and timeline-axis tests filled
- B-1.9 → see A01, A03, A05
- C01 → Global Constraints; empty bodies filled in 1.3, 1.4, 1.5 (×4), 1.6, 1.7, 1.8b (×2)
- C02 → Global Constraints; 1.1 (child process, `TEST_TZ`, `pg_settings`), 1.3 (`toHaveLength`)
- C03 → "Shared test helpers" section; created in 0.5b (`source-scan.ts`), 1.2 (`dto-validation.ts`), 1.8a (frontend `src/test/source-scan.ts`); non-empty-scan assertions in every hygiene test
- C04 → 0.5b (`legacyEnvInt`), 1.3 (one day iteration), 1.3 parity test keeps the SQL mirror honest
- C05 → 1.3 (v2.module +2 accepted), 1.4 and 1.5 (extract helpers, files ≤ 400, `wc -l` check)
- C06 → 0.3 (one function per report kind), 1.3 (`rangeView`), 1.5 (`day-start-guards.ts`)
- C07 → 1.8a Step 4 (typecheck green), see A26
- C08 → Global Constraints, 0.5a Files
- C09 → column-drops paragraph; 1.4 records the deviation in `plans/DECISIONS.md`
- C10 → 1.3 (DECISIONS entry for `calendarSystem` and the hook location; OpenAPI description), contract table, 1.8a intro
- C11 → accepted; 1.9 wording unchanged (T12 now observable through A03)
- C12 → see A02
- C13 → 0.3 Step 8 (runbook states the RAM-backed DB; no `testdb:down` mid-export)
- C14 → Global Constraints, 1.1 Files (see A08)

Open point raised while amending, settled by the controller on 29 Nov: registration and v1 `POST /tenants` require `weekStart` + `weekendDays` when they create a plant (Task 1.6 ruling). A17(c): the existing 409 `TIMEZONE_LOCKED` stays; no new 422.
