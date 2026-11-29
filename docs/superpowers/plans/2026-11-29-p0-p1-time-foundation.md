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

## Review Focus

1. **R1 DST day (America/New_York, day start 06:00):** operational day 2026-10-31 is 25 h (`2026-10-31T10:00:00Z` → `2026-11-01T11:00:00Z`), 2027-03-13 is 23 h (`2027-03-13T11:00:00Z` → `2027-03-14T10:00:00Z`); consecutive day windows touch with no gap or overlap, in TS and in SQL. Pinned: Task 1.3 (`plant-clock.spec.ts`, `plant-clock.int-spec.ts`).
2. **R4 timestamp without offset** (`2026-11-03T06:00:00`) on any API instant field → 400 naming the field; never read in the server zone. Pinned: Task 1.2 (`instant.validator.spec.ts`, `dto-instants.spec.ts`).
3. **Day-start change between calendar versions** (06:00 → 07:00 effective 2026-12-01, HDPE): 2026-11-30 runs `2026-11-30T02:30:00Z` → `2026-12-01T03:30:00Z` (25 h); `2026-12-01T03:00:00Z` (06:30 local) belongs to 2026-11-30. Pinned: Task 1.3.
4. **Plant without a published calendar:** the clock reports `dayStart: null`; every server path that needs a production day answers 422 `NO_PUBLISHED_CALENDAR`; nothing falls back to 00:00 or 06:00. Pinned: Tasks 1.3, 1.5.
5. **Instant just after local midnight on the 1st:** 03:00 Tehran on 1 Dec 2026 (`2026-11-30T23:30:00Z`, day start 06:00) is operational date 2026-11-30, month `2026-11` (Gregorian) / `1405-09` (Persian); 03:00 on 1 Dey 1405 (`2026-12-21T23:30:00Z`) is month `1405-09`, not `1405-10`. Pinned: Task 1.7 (month close "current month", alerts) and Task 1.3 (`monthKey`).

## Contract changes (OpenAPI) and payloads that must ship together

| Task | Route / DTO / view | Change | Frontend in the same task |
|---|---|---|---|
| 1.2 | every v2 (and remaining v1) instant field | pattern: seconds + offset required (400 otherwise); dates `YYYY-MM-DD` real date | none expected (all payloads use `toISOString()`); `payload-contract.test.ts` must stay green |
| 1.3 | **new** `GET /v2/plant-clock` | response `PlantClockV2View` (Task 1.3) | none (consumed in 1.8) |
| 1.4 | `POST /v2/sites` `timezone`; `CalendarDefinitionDto.timezone` | value ≠ plant zone → 422 `TIMEZONE_NOT_PLANT_ZONE` | site dialog drops its zone input (`site-dialog.tsx`, `site-form-model.ts`) |
| 1.5 | `POST /v2/sites` `operationalDayStart` removed (400); `SiteV2View.operationalDayStart: string \| null` (derived); `LossAccountingVersionDto.dayStart` removed (400); loss-accounting view drops `dayStart`; calendar versions: 422 `DAY_START_OFF_SHIFT_BOUNDARY`, `DAY_START_DIFFERS_FROM_SITE`, `DAY_START_DIFFERS_FROM_UNIT_OVERRIDE`, `OPERATIONAL_DAY_START_REQUIRED` | site dialog, `sites-section.tsx`, loss-accounting form/model, `types/sites.ts` |
| 1.6 | `POST /v2/tenants` `weekStart` required (400); `PATCH /v2/tenants/:id/display-settings` + `weekendDays`; `PlantV2View` + `weekendDays` | plant create form, settings weekend form, `types/` |

Column drops (`sites.timezone`, `sites.timezone_fallback`, `sites.operational_day_start`, `calendar_versions.timezone`) are **deferred to Phase 8** as one contract migration `DropDuplicateTimeColumns` (deviation from 04 table row 1.4, required by MIGRATIONS.md rule 2). Phase 1 leaves them written-equal-to-owner and unread (hygiene test in 1.5).

## Shared test fixture (created in Task 1.3, used by later tasks)

`server/pro-act-backend/test/fixtures/time/hdpe-clock.ts` (not a spec; imported by specs):

```ts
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
- Create: `server/pro-act-backend/scripts/foundation/export-baseline.ts` (HTTP CLI)
- Create: `server/pro-act-backend/scripts/foundation/compare-baseline.ts` (CLI)
- Create: `server/pro-act-backend/scripts/foundation/time-facts.sql` (read-only facts for Tasks 1.4–1.6)
- Create: `server/pro-act-backend/scripts/foundation/BASELINE_RUNBOOK.md` (the restore commands below, verbatim)
- Output: `server/pro-act-backend/test/baseline/hdpe-2026-11-asis.json` (the name `hdpe-2026-11.json` is reserved for the corrected baseline of Task 4.11)

**Interfaces:**
- Produces: `type Figure = string | number | boolean | null`; `interface BaselineFile { meta: { tenantCode: string; window: { from: string; to: string }; gitCommit: string; dumpFile: string; exportedAt: string }; figures: Record<string, Figure> }`; `flattenFigures(source: unknown, prefix: string): Record<string, Figure>`; `interface FigureDiff { key: string; before: Figure | undefined; after: Figure | undefined }`; `diffFigures(before: BaselineFile, after: BaselineFile): FigureDiff[]` (sorted by key; tolerance 0; decimal strings compared as strings).

- [ ] **Step 1: Write the failing test** (`baseline-figures.spec.ts`)

```ts
it('flattens nested report figures into stable keys and drops volatile ids and timestamps', () => {
  const flat = flattenFigures({ items: [{ unitCode: 'Extruder1', localDate: '2026-11-03', shortfall: '41.530', calculationRunId: 'r1', computedAt: '2026-11-29T10:00:00Z' }] }, 'statement');
  expect(flat).toEqual({ 'statement/Extruder1/2026-11-03/shortfall': '41.530' });
});
it('reports a changed, an added and a removed figure; equal files give no diff', () => {
  const a = file({ 'oee/Extruder1/2026-11-03/availability': '0.912', 'downtime/Extruder1/2026-11-03/seconds': 7200 });
  const b = file({ 'oee/Extruder1/2026-11-03/availability': '0.913', 'statement/BAG1/2026-11-03/actual': '640.000' });
  expect(diffFigures(a, a)).toEqual([]);
  expect(diffFigures(a, b).map((d) => d.key)).toEqual(['downtime/Extruder1/2026-11-03/seconds', 'oee/Extruder1/2026-11-03/availability', 'statement/BAG1/2026-11-03/actual']);
});
```

Key rule: array items are keyed by their natural identity (`unitCode`, then `localDate`, then `shiftName` / `reasonCode` / `kind` when present), never by array index; keys matching `/(Id|Ids|At|fingerprint|etag|rowVersion)$/i` are dropped.

- [ ] **Step 2: Run** `npx jest scripts/foundation/baseline-figures.spec.ts` → FAIL "Cannot find module './baseline-figures'".
- [ ] **Step 3: Implement** `flattenFigures` and `diffFigures` in `baseline-figures.ts`.
- [ ] **Step 4: Run** the spec → PASS.
- [ ] **Step 5: Implement the CLIs.** `export-baseline.ts` reads `BASELINE_API` (e.g. `http://127.0.0.1:4014/api`), `BASELINE_EMAIL`, `BASELINE_PASSWORD`, `BASELINE_OUT`, `BASELINE_DUMP` from the environment (scripts are outside the `src/` config hygiene rule); signs in (`POST /auth/login`), resolves the HDPE-TRAIN unit ids by code (POLY1, DRY1, Extruder1, BAG1), then exports for the window `from=2026-10-31T20:30:00Z` (1 Nov 00:00 Tehran) `to=2026-11-14T20:30:00Z`:
  - `GET /v2/reports/loss-statement` with `revision=provisional` and again with `revision=approved` (all pages);
  - `GET /v2/reports/loss-tree?groupBy=reason` once per day window (14 calls, `d 00:00+03:30` → `d+1 00:00+03:30`);
  - `GET /v2/reports/downtime?groupBy=day` and `GET /v2/reports/oee?groupBy=day` over the window;
  - `GET /v2/period-change-proposals` (open ones; their per-period deltas = the restatements of approved days).
  `compare-baseline.ts <before.json> <after.json>` prints one line per `FigureDiff` (`key  before → after`) and exits 1 when any, else prints `0 differences` and exits 0.
- [ ] **Step 6: Write `time-facts.sql`** (SELECT only) for tenant `code = 'HDPE-TRAIN'`: tenant `timezone, calendar_system, week_start`; latest approved `month_close` body `weekendDays, financialCalendar` (`accounting_policies.policy_kind = 'month_close' AND approved_at IS NOT NULL`); latest approved `loss_accounting` body `grain, dayStart`; every site `name, timezone, timezone_fallback, operational_day_start, is_default`; every non-draft calendar version `site_id, unit_id, version, state, effective_from, effective_to, timezone, operational_day_start, shift_templates`; count of versions whose `operational_day_start` is no template's `startLocal` (T06); sites / versions whose zone ≠ tenant zone (T13).
- [ ] **Step 7: STOP — owner go-ahead required.** Ask the owner: "May I dump `proact` read-only from proact-postgres and restore it into proact-test-postgres as `proact_baseline`?" Do not continue without an explicit yes.
- [ ] **Step 8: Restore and run (after the go-ahead)** — exactly as written into `BASELINE_RUNBOOK.md`:

```bash
docker exec proact-postgres pg_dump -U postgres -Fc proact > D:/HMI_Project_Usama/backups/proact-2026-11-29-baseline.dump   # read-only
cd server/pro-act-backend && npm run testdb:up
docker exec proact-test-postgres createdb -U postgres proact_baseline
docker exec -i proact-test-postgres pg_restore -U postgres -d proact_baseline --no-owner --no-privileges < D:/HMI_Project_Usama/backups/proact-2026-11-29-baseline.dump
docker exec proact-test-postgres psql -U postgres -d proact_baseline -c "UPDATE integration_connections SET is_active = false; UPDATE pi_connections SET is_active = false;"   # throwaway DB only: no broker/PI intake
cross-env DB_HOST=127.0.0.1 DB_PORT=5434 DB_NAME=proact_baseline DB_USERNAME=postgres DB_PASSWORD=postgres PORT=4014 PROCESS_ROLE=all npm run start   # separate terminal
# POST /api/v2/production-periods/recalculate {"from":"2026-10-31T20:30:00Z","to":"2026-11-14T20:30:00Z"} (Idempotency-Key) as admin@hdpe-train.mpc
# wait until: psql -d proact_baseline -c "SELECT count(*) FROM actuals_jobs WHERE state IN ('queued','running')"  → 0
docker exec -i proact-test-postgres psql -U postgres -d proact_baseline < scripts/foundation/time-facts.sql > ../../docs/foundation/time-facts-2026-11-29.txt
BASELINE_OUT=test/baseline/hdpe-2026-11-asis.json npx ts-node scripts/foundation/export-baseline.ts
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

- [ ] **Step 1: Backend checks in chunks** (from `server/pro-act-backend`): `npx eslint "{src,test,scripts}/**/*.ts"`; `npx tsc --noEmit -p tsconfig.json`; `npx jest --selectProjects unit src/domain`, then `src/v2`, `src/calendar src/close src/notifications src/periods`, the rest of `src`, `scripts`; `npx jest --selectProjects fixtures`.
- [ ] **Step 2: Frontend checks in chunks** (from `D:\HMI_Project_Usama\ProAct`): `npm run lint`; `npm run typecheck`; `npx vitest run src/lib src/api`, then `src/features/<area>` folder by folder.
- [ ] **Step 3: Record** in `08_PHASE_LOG.md` a "Green start (P0.4)" section: date, commit, each command, pass/fail counts, and every pre-existing failure verbatim (test name + first error line). Later tasks are not blamed for these.
- [ ] **Step 4: Commit** `git add docs/foundation/08_PHASE_LOG.md && git commit -m "docs(foundation/p0): green-start log (0.4)"`.

### Task 0.5a: Configuration module (schema, load-once, refuse invalid start)

**Files:**
- Create: `server/pro-act-backend/src/config/app-config.ts` (`loadAppConfig`, `appConfig`, `AppConfigError`, `AppConfig`)
- Create: `server/pro-act-backend/src/config/schema/{database,http,auth,jobs,intake,mqtt,retention,exports,realtime,calendar}.config.ts` (one class each, flat env key names as properties, default assigned once on the property)
- Create: `server/pro-act-backend/src/config/app-config.spec.ts`, `src/config/env-example.spec.ts`
- Modify: `.env.example` (root) — new section "Application (backend API + worker)": every schema key `KEY=default` (empty after `=` when the key has no default), one comment line each
- Modify: `server/pro-act-backend/env.template` — keep only local-dev connection values; first line points to `../../.env.example` for every other key
- Modify: `server/pro-act-backend/src/main.ts`, `src/worker.ts` (call `appConfig()` first, before `NestFactory`)

**Interfaces:**
- Produces: `loadAppConfig(env: NodeJS.ProcessEnv): AppConfig` (pure; empty string = unset; throws `AppConfigError`); `class AppConfigError extends Error { readonly keys: string[] }` (message lists every invalid key and why); `appConfig(): AppConfig` (runs `dotenv.config()` once, then `loadAppConfig(process.env)` once, memoised); `type AppConfig = DatabaseConfig & HttpConfig & AuthConfig & JobsConfig & IntakeConfig & MqttConfig & RetentionConfig & ExportsConfig & RealtimeConfig & CalendarConfig`; `configDefaults(): Record<string, string>` (each key's default as `.env.example` text).
- Values pinned by the spec (new keys): `RAW_RETENTION_DAYS=30`, `SAMPLE_RETENTION_DAYS=90`, `CALENDAR_HORIZON_DAYS=90`, `CALENDAR_BACKFILL_DAYS=366`, `PERIOD_MATERIALIZE_MAX_DAYS=92`, `REPORT_MAX_WINDOW_DAYS=400`, `FLOW_MAX_DEPTH=8`, `MQTT_MAX_FUTURE_SKEW_SECONDS=300`, `MQTT_MAX_PAST_DAYS=400`, `MQTT_SESSION_EXPIRY_SECONDS=86400` (today's `MQTT_DEFAULTS`), `MQTT_KEEPALIVE_SECONDS=60`, `PERIOD_SAMPLE_CAP=50000`. Every existing `envInt(name, default)` keeps its current default (list: `grep -rhoE "envInt\('[A-Z_0-9]+', *[^)]+\)" src`). Keys that today mean "unset = keep forever" (`AUDIT_*_RETENTION_DAYS`) stay optional (`number | null`).
- **Decided (owner, 29 Nov, decision 27):** `RAW_RETENTION_DAYS=30`; `docker-compose.yml` stops passing 365 and passes the value through. `MQTT_MAX_PAST_DAYS=400` replaces today's 7-day default (`intake/adapters/mqtt/time-rules.ts:26`) on purpose: raw retention (30 days) is independent of how old a correction may be — a late correction with a higher revision must still apply (06 contract §4.6).
- **`JWT_SECRET`:** no silent fallback in production. With `NODE_ENV=production`, start-up fails when it is missing, shorter than 32 characters or equal to `changeme`; outside production the fallback stays with a logged warning. Test: `loadAppConfig({ NODE_ENV: 'production', JWT_SECRET: 'changeme' })` throws naming `JWT_SECRET`.
- **Not in env (do not move):** `NOTIFY_*` (→ plant settings, decision 26), `CONCURRENT_PRODUCTS` (→ per unit, 6.6), flow look-back / buffer age, coding gates, micro-stop, duplicate window, RCA triggers, cadence; PI and external-report keys (deleted with their code in P8). `TZ` is not a key: fixed to UTC (Task 1.1).

- [ ] **Step 1: Write the failing tests**

```ts
// app-config.spec.ts
it('applies schema defaults when keys are unset or empty', () => {
  const config = loadAppConfig({ PORT: '', JWT_SECRET: 's' });
  expect(config.PORT).toBe(4004);
  expect(config.CALENDAR_HORIZON_DAYS).toBe(90);
  expect(config.FLOW_MAX_DEPTH).toBe(8);
});
it('refuses to start and names every invalid key', () => {
  expect(() => loadAppConfig({ PORT: 'abc', DB_POOL_MAX: '0', DB_SSL: 'maybe' })).toThrow(AppConfigError);
  try { loadAppConfig({ PORT: 'abc', DB_POOL_MAX: '0', DB_SSL: 'maybe' }); } catch (e) {
    expect((e as AppConfigError).keys).toEqual(['DB_POOL_MAX', 'DB_SSL', 'PORT']);
  }
});
// env-example.spec.ts
it('documents every schema key in .env.example with the schema default', () => {
  const documented = parseEnvExample(readFileSync(join(__dirname, '../../../../.env.example'), 'utf8'));
  expect(documented).toMatchObject(configDefaults());
});
```

- [ ] **Step 2: Run** `npx jest src/config` → FAIL (module missing).
- [ ] **Step 3: Implement** the schema classes (class-validator: `@IsInt() @Min(1)`, `@IsIn([...])`, `@IsBoolean()`, `@IsOptional()`; `plainToInstance(..., { enableImplicitConversion: true, exposeDefaultValues: true })` after mapping `''` to `undefined`; `validateSync` per class; collect `property` of every error, sorted). Keep each key's current required/optional semantics; the `JWT_SECRET` `'changeme'` fallback is kept as is and listed as an open item in `08_PHASE_LOG.md`.
- [ ] **Step 4: Write the `.env.example` section** and trim `env.template`. Run `npx jest src/config` → PASS.
- [ ] **Step 5: Wire start-up.** `main.ts` / `worker.ts`: `appConfig()` is the first call of `bootstrap()` / `bootstrapWorker()`; an `AppConfigError` is logged once (`Logger('Config').error(error.message)`) and the process exits with code 78. Verify: `cross-env PORT=abc npm run start` → exits naming `PORT`.
- [ ] **Step 6: Commit** `git add server/pro-act-backend/src/config server/pro-act-backend/src/main.ts server/pro-act-backend/src/worker.ts .env.example server/pro-act-backend/env.template && git commit -m "feat(foundation/p0): one validated configuration module (0.5a)"`.

### Task 0.5b: Move every scattered env read and the listed constants into the config

**Files:**
- Modify: every file listed by `grep -rlnE "process\.env|envInt\(" server/pro-act-backend/src --include=*.ts | grep -v spec` (29 `process.env` files, 51 `envInt` calls today) except the allowlist below; `src/common/helpers/time-bounds.ts` (delete `envInt`); `src/database/data-source.ts`, `src/database/connection-env.ts` (take `AppConfig`, drop `dotenv.config()`); `src/app.module.ts` (drop `dotenv.config()`); `src/common/retention/retention-policy.ts` (reads config)
- Modify (constants → config): `src/calendar/calendar-publish.service.ts:24-26` (`HORIZON_DAYS`, `BACKFILL_DAYS`), `src/periods/periods.service.ts:19` (`MATERIALIZE_MAX_DAYS`), `src/v2/reports/report-scope.ts:17` (`MAX_DAYS`), `src/domain/accounting/flow-propagation.ts:19` and `src/plant-model/flow-inputs.loader.ts:148-155` (`depth < 32` → `$5` = `FLOW_MAX_DEPTH`), `src/intake/adapters/mqtt/time-rules.ts:25-26`, `src/intake/adapters/mqtt/mqtt-config.ts:61-62` (`MQTT_DEFAULTS`), `src/periods/actuals-inputs.loader.ts:60` (`PERIOD_SAMPLE_CAP`)
- Create: `server/pro-act-backend/src/config/legacy-env-readers.ts` (allowlist: file → keys → removing phase) and `src/config/config-hygiene.spec.ts`
- Modify: `docker-compose.yml` `x-backend-env`: every key passes through as `${KEY:-}` (no repeated defaults); keep the required `:?` guards on secrets

**Interfaces:**
- Consumes: `appConfig()` (0.5a). Produces for 1.1: `AppConfig` fields `DB_SCHEMA`, `DB_SSL`, … read by `sessionPoolOptions(config)` (Task 1.1).
- Allowlist (the only `process.env` / `envInt` reads left outside `src/config`): `src/notifications/work-reminder-config.ts` (`NOTIFY_*` → P6.6), `src/plans/plan-period-generator.service.ts` (`CONCURRENT_PRODUCTS` → P6.6), PI files (`PI_*` → P8.1), external-report files (`EXTERNAL_REPORT_*` → P8.1). Those files keep a local `envInt` copy each until their phase.

- [ ] **Step 1: Write the failing hygiene test**

```ts
it('reads process.env and envInt only inside src/config or an allowlisted legacy reader', () => {
  const offenders = sourceFiles(SRC).filter((f) => !f.includes('/config/') && !f.endsWith('.spec.ts'))
    .filter((f) => /process\.env|envInt\(/.test(readFileSync(f, 'utf8')))
    .map((f) => relative(SRC, f).replace(/\\/g, '/'))
    .filter((f) => !(f in LEGACY_ENV_READERS));
  expect(offenders).toEqual([]);
});
```

- [ ] **Step 2: Run** `npx jest src/config/config-hygiene.spec.ts` → FAIL listing ~29 files.
- [ ] **Step 3: Migrate** each reader to `appConfig().<KEY>` (module-level constants become functions or are read inside the function body, so tests can load a config); delete `envInt` from `time-bounds.ts`.
- [ ] **Step 4: Run** hygiene spec → PASS; then the suites of every touched folder in chunks (`npx jest src/common`, `src/intake`, `src/periods`, `src/calendar`, `src/exports`, `src/v2/reports`, `src/domain/accounting`) and `npx tsc --noEmit -p tsconfig.json` → green except failures already in `08_PHASE_LOG.md`.
- [ ] **Step 5: Compose.** Edit `x-backend-env` to pass-through form; `docker compose config` → renders without error.
- [ ] **Step 6: Commit** `git commit -m "refactor(foundation/p0): every operational env read and constant through src/config (0.5b)"` (add only the touched files).

---

## Phase 1 — Time foundation

### Task 1.1: Pin Node and Postgres to UTC

**Files:**
- Create: `server/pro-act-backend/src/config/process-time-zone.ts`, `src/config/process-time-zone.spec.ts`
- Modify: `src/main.ts`, `src/worker.ts`, `src/database/data-source.ts` (call `pinProcessTimeZone()` before anything else)
- Modify: `src/database/connection-env.ts` — rename `schemaPoolOptions` → `sessionPoolOptions(config: Pick<AppConfig, 'DB_SCHEMA'>): { options: string }`; update `data-source.ts` callers; `src/database/connection-env.spec.ts` (create or extend)
- Modify: `server/pro-act-backend/Dockerfile` runtime stage `ENV TZ=UTC`; `docker-compose.yml` (`x-backend-env` `TZ: UTC`; `postgres` `environment: TZ: UTC, PGTZ: UTC` and `-c timezone=UTC`); `docker-compose.testdb.yml` (`-c timezone=UTC`); `server/pro-act-backend/jest.config.js` (first line `process.env.TZ = 'UTC';`)
- Create: `server/pro-act-backend/test/integration/db-session-timezone.int-spec.ts`

**Interfaces:**
- Produces: `pinProcessTimeZone(env?: NodeJS.ProcessEnv): void` (sets `env.TZ = 'UTC'`, then asserts `Intl.DateTimeFormat().resolvedOptions().timeZone === 'UTC'`, else throws `AppConfigError(['TZ'])`); `sessionPoolOptions(config)`.

- [ ] **Step 1: Write the failing tests**

```ts
it('pins a process started in Asia/Tehran to UTC', () => {
  process.env.TZ = 'Asia/Tehran';
  pinProcessTimeZone(process.env);
  expect(Intl.DateTimeFormat().resolvedOptions().timeZone).toBe('UTC');
  expect(new Date(2026, 10, 3, 4, 0).toISOString()).toBe('2026-11-03T04:00:00.000Z');
});
it('sets the Postgres session zone to UTC, with and without a schema', () => {
  expect(sessionPoolOptions({ DB_SCHEMA: null })).toEqual({ options: '-c TimeZone=UTC' });
  expect(sessionPoolOptions({ DB_SCHEMA: 'forge' })).toEqual({ options: '-c TimeZone=UTC -c search_path=forge' });
});
// db-session-timezone.int-spec.ts
it('every pooled connection reports TimeZone UTC', async () => {
  const [row] = await harness.dataSource.query('SHOW TimeZone');
  expect(row.TimeZone).toBe('UTC');
});
```

- [ ] **Step 2: Run** `npx jest src/config/process-time-zone.spec.ts src/database/connection-env.spec.ts` → FAIL.
- [ ] **Step 3: Implement** both functions; wire the calls; edit Dockerfile / compose / jest config.
- [ ] **Step 4: Run** the unit specs → PASS; `npm run test:int -- test/integration/db-session-timezone.int-spec.ts` → PASS.
- [ ] **Step 5: Zone-independence check.** `npx jest --selectProjects unit src/domain` and `npx cross-env TZ=Asia/Tehran npx jest --selectProjects unit src/domain` → identical pass/fail counts (record both in `08_PHASE_LOG.md`).
- [ ] **Step 6: Commit** `git commit -m "fix(foundation/p1): pin Node and the Postgres pool to UTC (1.1)"`.

### Task 1.2: `@IsInstant()` / `@IsOperationalDate()` on every boundary field

**Files:**
- Create: `server/pro-act-backend/src/common/validation/instant.validator.ts`, `instant.validator.spec.ts`
- Create: `server/pro-act-backend/src/v2/dto-instants.spec.ts` (sweep over the DTO classes)
- Modify: the 31 files with `@IsISO8601` (73 decorators; `grep -rln "@IsISO8601(" src | grep -v spec`), the 15 files with `Matches(INSTANT` (34 fields), the 6 legacy files with `@IsDateString` (`src/production-event/dto/create-production-event.dto.ts`, `src/production-plan/dto/create-production-plan.dto.ts`, `src/rca/dto/create-rca.dto.ts`, `src/task/dto/create-task.dto.ts`, `src/task/dto/update-task.dto.ts`, `src/v2/equipment-setup/readiness-v2.dto.ts`), the 5 `LOCAL_DATE` regex copies (`v2/calendars/calendar-version-v2.dto.ts:31`, `v2/ops-reports/ops-reports-v2.dto.ts:45`, `v2/periods/period-v2.dto.ts:28`, `v2/reconciliation/exceptions-v2.dto.ts:44`, plus `calendar-query-v2.dto.ts` / `crew-v2.dto.ts` imports); `src/v2/profiles/profile-v2.dto.ts:25-27` (`INSTANT`, `INSTANT_MESSAGE` deleted after callers move); `src/domain/calendar/calendar-definition.ts:17-18` (`INSTANT_WITH_OFFSET` → `isInstant`)
- Modify: `server/pro-act-backend/openapi/v2.json`, `src/api/v2/schema.d.ts` (regenerated)

**Interfaces:**
- Produces: `INSTANT_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,9})?(Z|[+-]\d{2}:\d{2})$/`; `isInstant(value: unknown): value is string` (pattern + a real calendar date/time: `2026-02-30T00:00:00Z` false); `IsInstant(options?: ValidationOptions): PropertyDecorator` (message `"<property> must be an RFC 3339 instant with seconds and an offset (Z or ±HH:MM)"`; also sets swagger `format: 'date-time'` via `ApiProperty` left to each DTO); `isOperationalDate(value: unknown): value is string` (reuses `isLocalDate` of `domain/calendar/wall-clock.ts`); `IsOperationalDate(options?)` (message `"<property> must be a date YYYY-MM-DD"`).

- [ ] **Step 1: Write the failing tests**

```ts
// instant.validator.spec.ts
it.each(['2026-11-03T02:30:00Z', '2026-11-03T06:00:00+03:30', '2026-11-03T06:00:00.123-05:00'])('accepts %s', (v) => expect(isInstant(v)).toBe(true));
it.each(['2026-11-03T06:00:00', '2026-11-03T06:00Z', '2026-11-03 06:00:00Z', '2026-02-30T00:00:00Z', '2026-11-03T06:00:00+0330'])('refuses %s', (v) => expect(isInstant(v)).toBe(false));
it.each([['2026-11-03', true], ['2026-02-30', false], ['1405-08-12', true], ['2026-11-3', false]])('date %s → %s', (v, ok) => expect(isOperationalDate(v)).toBe(ok));
// dto-instants.spec.ts (R4)
it('refuses an offset-less start time on a production event with 400 naming the field', async () => {
  expect(await rejectedFields(ProductionEventV2CreateDto, { ...validEvent, startTime: '2026-11-03T06:00:00' })).toContain('startTime');
});
it('refuses an offset-less window on the loss statement query', async () => {
  expect(await rejectedFields(LossStatementQueryDto, { from: '2026-11-01T00:00:00', to: '2026-11-15T00:00:00Z' })).toEqual(['from']);
});
it('no DTO under src/ still uses IsISO8601, IsDateString or Matches(INSTANT)', () => {
  expect(grepSources(/@IsISO8601\(|@IsDateString\(|Matches\(INSTANT/)).toEqual([]);
});
```

(`rejectedFields` follows `production-event-list-query.dto.spec.ts`: `createValidationPipe().transform(...)`, collect `ValidationFailedException.fieldErrors[].field`.)

- [ ] **Step 2: Run** `npx jest src/common/validation src/v2/dto-instants.spec.ts` → FAIL.
- [ ] **Step 3: Implement** the validators (`registerDecorator`), then replace every decorator / regex listed above. `@ValidateIf((_, v) => v !== null)` guards stay as they are.
- [ ] **Step 4: Run** the two specs → PASS; then `npx jest src/v2 src/production-event src/production-plan src/rca src/task src/domain/calendar` in chunks → green (DTO specs that sent seconds-less or offset-less values are corrected to the new contract, never the validator loosened).
- [ ] **Step 5: Contract.** `npm run openapi:v2:update`; root `npm run api:types`; `npx vitest run src/api/v2/payload-contract.test.ts` → PASS (frontend builders already send `toISOString()`; any failure is fixed in the builder in this task).
- [ ] **Step 6: Commit** `git commit -m "fix(foundation/p1): instants need seconds and an offset, dates are real dates (1.2, R4) — contract change"`.

### Task 1.3: Plant clock (domain, loader, SQL function, `GET /v2/plant-clock`)

**Files:**
- Create: `server/pro-act-backend/src/domain/time/plant-clock.ts`, `src/domain/time/day-start-resolution.ts`, `src/domain/time/plant-clock.spec.ts`
- Create: `server/pro-act-backend/test/fixtures/time/hdpe-clock.ts` (fixture above)
- Create: `server/pro-act-backend/src/calendar/plant-clock.service.ts` (`loadPlantClock`, `PlantClockService`, `asPlantClockUnprocessable`); register in `src/calendar/calendar.module.ts` providers + exports
- Create: `server/pro-act-backend/src/database/migrations/1794800000000-PlantWeekendDays.ts`
- Create: `server/pro-act-backend/src/database/migrations/1794800100000-PlantOperationalDateFunction.ts`
- Modify: `src/tenant/tenant.entity.ts` (`weekendDays: number[]`, column `weekend_days smallint[]`)
- Create: `src/v2/calendars/plant-clock-v2.controller.ts`, `plant-clock-v2.dto.ts`, `plant-clock-v2.view.ts`; register the controller in `src/v2/v2.module.ts`
- Create: `server/pro-act-backend/test/integration/plant-clock.int-spec.ts`
- Modify: `openapi/v2.json`, `src/api/v2/schema.d.ts`

**Interfaces:**
- Produces (domain):
  - `interface DayStartVersion { calendarVersionId: string; version: number; effectiveFrom: string; effectiveTo: string | null; dayStart: string }`
  - `interface PlantClockSettings { timeZone: string; weekStart: WeekStart; weekendDays: readonly number[]; calendarSystem: PlantCalendar; dayStarts: readonly DayStartVersion[] }` (`WeekStart` from `domain/calendar/week-start.ts`, `PlantCalendar` from `domain/calendar/plant-month.ts`)
  - `class PlantClockError extends Error { constructor(readonly code: 'NO_PUBLISHED_CALENDAR' | 'PLANT_TIMEZONE_MISSING', message: string) }`
  - `resolveDayStart(versions: readonly DayStartVersion[], date: string): DayStartVersion` in `day-start-resolution.ts`
  - `class PlantClock { constructor(settings: PlantClockSettings); readonly settings; get timeZone(): string; hasCalendar(): boolean; dayStartOn(date: string): DayStartVersion; dayWindow(date: string): BoundedInterval; operationalDateAt(instant: Date): string; daysIn(window: BoundedInterval): CalendarDay[]; weekKey(date: string): string; monthKey(date: string): string; isWeekend(date: string): boolean }` (`BoundedInterval` from `domain/time/interval-algebra.ts`; `CalendarDay` moves here from `domain/kpi/calendar-days.ts`)
- Produces (server): `loadPlantClock(manager: EntityManager, tenantId: string): Promise<PlantClock>` (tenant `timezone, week_start, weekend_days, calendar_system`; published **site** versions (`unit_id IS NULL`) of the default site: `id, version, effective_from, effective_to, operational_day_start::text`); `PlantClockService.forTenant(tenantId: string): Promise<PlantClock>`; `PlantClockService.view(context: RequestContext, query: PlantClockQueryDto): Promise<PlantClockV2View>`; `asPlantClockUnprocessable<T>(work: () => T): T` (PlantClockError → 422 with its code).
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

Naming: `calendarSystem` is the field 04 calls `financialCalendar` — decision 7 keeps one month calendar per plant, the existing tenant `calendar_system`, so the API reuses that name. `operationalDate`, `dayWindow`, `weekKey`, `monthKey` and `range` are added so the frontend never computes a production day (decision 8).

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

Migration `PlantWeekendDays1794800000000` up: `ADD COLUMN "weekend_days" smallint[] NULL`; backfill from the latest approved tenant-wide `month_close` body `weekendDays`; remaining tenants get `{4,5}` when `timezone = 'Asia/Tehran' OR calendar_system = 'persian'`, else `{6,7}` (one-time preservation of today's behaviour, the last use of the Tehran rule); `SET NOT NULL`; `CHECK ("weekend_days" <@ ARRAY[1,2,3,4,5,6,7]::smallint[] AND cardinality("weekend_days") < 7)` named `CHK_tenants_weekend_days`. Down: drop constraint and column. Migration `PlantOperationalDateFunction1794800100000`: the two functions (same resolution as `resolveDayStart`, default site = `sites.is_default`); down: `DROP FUNCTION IF EXISTS` both.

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

- [ ] **Step 2: Run** `npx jest src/domain/time/plant-clock.spec.ts` → FAIL.
- [ ] **Step 3: Implement** `day-start-resolution.ts` and `plant-clock.ts` (move `CalendarDay` and the day iteration of `domain/kpi/calendar-days.ts` into `daysIn`; keep the 402-day guard).
- [ ] **Step 4: Run** → PASS.
- [ ] **Step 5: Write the failing integration test** (`plant-clock.int-spec.ts`, on the harness): seed tenant `timezone 'Asia/Tehran'`, `week_start 'saturday'`, `weekend_days {4,5}`, `calendar_system 'persian'`, default site, published site versions v1 06:00 `[2026-10-01, 2026-12-01)` with `HDPE_SHIFTS_06` and v2 07:00 from `2026-12-01` with `HDPE_SHIFTS_07`, unit Extruder1.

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
it('SQL plant_operational_date equals PlantClock.operationalDateAt on boundary instants', async () => {
  const clock = await loadPlantClock(manager, tenantId);
  for (const at of ['2026-11-02T02:29:59Z', '2026-11-02T02:30:00Z', '2026-11-03T00:30:00Z', '2026-11-30T23:30:00Z', '2026-12-01T03:00:00Z', '2026-12-01T03:30:00Z']) {
    const [row] = await manager.query(`SELECT to_char(plant_operational_date($1, $2), 'YYYY-MM-DD') AS d`, [tenantId, at]);
    expect(row.d).toBe(clock.operationalDateAt(new Date(at)));
  }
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
it('a plant without a published calendar gets nulls, and 422 for a range', async () => { /* tenant B */ });
```

- [ ] **Step 6: Run** `npm run test:int -- test/integration/plant-clock.int-spec.ts` → FAIL.
- [ ] **Step 7: Implement** migrations, entity column, loader, service, DTO, view, controller (`@ApiTags('v2 · Calendars')`, `@UseGuards(TenantQueryParamGuard)`, `@Controller({ path: 'plant-clock', version: '2' })`, `@Get()`, read-only — no `@Roles`).
- [ ] **Step 8: Run** the int spec and `npm run test:int -- test/integration/migrations.int-spec.ts` (round trip + entity parity) → PASS; `npx jest src/domain/time src/calendar` → PASS.
- [ ] **Step 9: Contract.** `npm run openapi:v2:update`; root `npm run api:types`.
- [ ] **Step 10: Commit** `git commit -m "feat(foundation/p1): plant clock — domain, SQL function, GET /v2/plant-clock, plant weekend days (1.3) — contract change"`.

### Task 1.4: Time zone single owner = plant

**Files:**
- Create: `server/pro-act-backend/src/calendar/plant-zone.ts` (`assertPlantZone`), `src/calendar/plant-zone.spec.ts`
- Modify: `src/v2/sites/sites-v2.service.ts:77-91` (zone = plant zone; a different `timezone` → 422); `src/calendar/calendar-versions.service.ts:180-191` (`withSiteDefaults` → `withPlantDefaults`: zone always the plant's, a different `input.timezone` → 422) and `update`; `src/calendar/calendar-preview.service.ts:132`; `src/v2/administration/hierarchy/hierarchy-edit-v2.service.ts:240-252` (`syncDefaultSite` → `syncPlantZone`: all sites of the tenant and its draft calendar versions follow the plant zone)
- Modify (readers → plant clock zone): `src/exports/export-labels.ts:52-62` (`plantTimezoneOf`), `src/v2/production-events/production-events-export-labels.ts:90-100` (`exportTimezoneOf`), `src/close/close-calendar.ts:72` (`timezone`), `src/close/month-close.service.ts:155`, `src/v2/reports/bad-actor-sql.ts:254-273` (`reviewWindow`), `src/v2/equipment-setup/readiness-records.service.ts:130-170`, `src/v2/calendars/calendar-in-force-v2.service.ts:36-42` (`todayAt`), `src/calendar/calendar-materializer.service.ts:64-71` (`today(clock: PlantClock, now?: Date)`), `src/v2/loss-accounting/loss-accounting-calendar.service.ts` (every `site.timezone` → `clock.timeZone`)
- Modify (test world): `test/integration/support/seed-event-world.ts` (tenants get `timezone = 'UTC'`; specs that publish `threeShiftCalendar('Asia/Tehran' | 'Europe/Berlin')` first set their tenant's zone)
- Modify (frontend, same task): `src/features/admin/plants/site-dialog.tsx`, `site-form-model.ts` (no zone input; the plant zone is shown read-only), `sites-section.test.tsx` / `page44-site-dialog.test.tsx`
- Modify: `openapi/v2.json` (descriptions + 422), `src/api/v2/schema.d.ts`

**Interfaces:**
- Consumes: `loadPlantClock`, `PlantClockService.forTenant` (1.3).
- Produces: `assertPlantZone(plantZone: string, given: string | undefined | null, field: string): void` → 422 `{ code: 'TIMEZONE_NOT_PLANT_ZONE', message: '<field> must be the plant time zone <plantZone>' }`.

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
it('a new site always gets the plant zone; another zone is 422', async () => { /* POST /v2/sites */ });
// bad-actor-report.int-spec.ts (extend)
it('the review window of Aban 1405 ends at the plant day start of 1 Azar, not at UTC or local midnight', async () => {
  expect(await reviewWindow(manager, { tenantId, month: '1405-08', days: 90 }))
    .toMatchObject({ to: new Date('2026-11-22T02:30:00Z'), from: new Date('2026-08-24T02:30:00Z') });
});
```

(Tenant: Asia/Tehran, persian, site calendar 06:00 with `HDPE_SHIFTS_06`. 1 Azar 1405 = 2026-11-22; 90 days earlier = 2026-08-24.)

- [ ] **Step 2: Run** `npx jest src/calendar/plant-zone.spec.ts` and `npm run test:int -- test/integration/calendars-api.int-spec.ts test/integration/bad-actor-report.int-spec.ts` → FAIL.
- [ ] **Step 3: Implement** the guard and the writer changes; move every listed reader to `clock.timeZone` / `clock.operationalDateAt` / `clock.dayWindow`; `reviewWindow` returns `{ from: clock.dayWindow(addDays(dates.next, -days)).start, to: clock.dayWindow(dates.next).start }` (no SQL date arithmetic).
- [ ] **Step 4: Run** the specs above → PASS; `npm run test:int -- test/integration/calendar-schedule.int-spec.ts test/integration/calendar-migration.int-spec.ts test/integration/exports.int-spec.ts` → PASS; `npx jest src/calendar src/close src/exports src/v2/sites src/v2/calendars src/v2/administration` → green.
- [ ] **Step 5: Frontend** — remove the zone input; `npx vitest run src/features/admin/plants` (from `D:\`) → PASS.
- [ ] **Step 6: Contract.** `npm run openapi:v2:update`; root `npm run api:types`; `npx vitest run src/api/v2/payload-contract.test.ts` → PASS.
- [ ] **Step 7: Commit** `git commit -m "fix(foundation/p1): the plant owns the time zone; sites and calendars follow it (1.4, T13) — contract change"`.

### Task 1.5: Day start single owner = calendar version in force

**Files:**
- Modify: `src/domain/calendar/calendar-definition.ts` (`assertCalendarDefinition` calls new `assertDayStartOnShiftStart(definition)`), `src/domain/calendar/calendar-definition.spec.ts` (create or extend)
- Modify: `src/calendar/calendar-versions.service.ts` (`withPlantDefaults(input, clock, scope)`: default day start = `clock.dayStartOn(effectiveFrom).dayStart`; none given and `!clock.hasCalendar()` → 422 `OPERATIONAL_DAY_START_REQUIRED`; a unit override whose day start ≠ the site's on `effectiveFrom` → 422 `DAY_START_DIFFERS_FROM_SITE`; a site version whose day start ≠ a unit override in force on or after `effectiveFrom` → 422 `DAY_START_DIFFERS_FROM_UNIT_OVERRIDE` with `details.unitIds`)
- Modify: `src/periods/loss-accounting-policy.ts` (remove `dayStart` from `LossAccountingPolicy`, `LOSS_ACCOUNTING_DEFAULT`, `FIELDS`; `withDefaults` drops a legacy stored `dayStart` key silently), `src/v2/loss-accounting/loss-accounting-v2.dto.ts:58-59` (field removed), `loss-accounting-v2.service.ts:185`, `loss-accounting-v2.view.ts`, `loss-accounting-grain-guard.ts:51`, `loss-accounting-calendar.service.ts` (day start from `clock.dayStartOn(date)`), `loss-accounting-switch.ts` (`scope.dayStart` from the clock)
- Create: `src/database/migrations/1794800200000-SiteDayStartDerived.ts` (`sites.operational_day_start DROP NOT NULL`; down: `UPDATE … SET operational_day_start = '06:00' WHERE NULL`, `SET NOT NULL`)
- Modify: `src/calendar/entities/site.entity.ts` (`operationalDayStart: string | null`, nullable), `src/calendar/default-site.ts` (stop writing it; delete `DEFAULT_OPERATIONAL_DAY_START`), `src/v2/sites/site-v2.dto.ts:72-83` (field removed), `src/v2/sites/sites-v2.service.ts:90-91`, `src/v2/sites/site-v2.view.ts` (`operationalDayStart: string | null` from the plant clock today), `src/v2/sites/sites-v2.controller.ts:45` (description)
- Modify: `src/v2/reports/calendar-basis-sql.ts:13-36` (delete `PlantDay`, `loadPlantDay`), `src/v2/reports/calendar-basis-report.ts:205-230` (`clock.daysIn(window)`; `operationalDayStart` of the view = `clock.dayStartOn(firstDay)`), delete `src/domain/kpi/calendar-days.ts` functions `calendarDays` / `operationalDateOf` (moved in 1.3), `src/domain/calendar/schedule-metrics.ts:101-112` (`operationalDateAt` deleted; `productionDate` stays for the generator)
- Create: `server/pro-act-backend/src/calendar/time-owner-hygiene.spec.ts`
- Modify (frontend, same task): `src/features/admin/plants/site-dialog.tsx`, `site-form-model.ts`, `sites-section.tsx:21` (null-safe), `src/features/settings/loss-accounting/loss-accounting-form.tsx`, `loss-accounting-model.ts` (no Day start field; `periodLabel` reads "Daily accounting"), `src/api/v2/types/sites.ts`, their tests
- Modify: `openapi/v2.json`, `src/api/v2/schema.d.ts`

**Interfaces:**
- Consumes: `PlantClock.dayStartOn`, `daysIn`, `hasCalendar` (1.3).
- 04's "policy version bump" is met without rewriting any stored policy row (approved records are immutable): stored v1–v3 bodies keep parsing with `dayStart` dropped, new versions cannot carry it.
- Produces: `assertDayStartOnShiftStart(definition: CalendarDefinition): void` → `CalendarDefinitionError('DAY_START_OFF_SHIFT_BOUNDARY', 'the operational day must start when a shift starts (<HH:mm> on <weekday>)')` — rule: for every ISO weekday on which at least one template applies (`appliesOn`), a template applying that weekday has `startLocal === operationalDayStart`.

- [ ] **Step 1: Write the failing tests**

```ts
// calendar-definition.spec.ts (T06)
it('refuses day start 06:00 with Day 08:00–20:00 / Night 20:00–08:00', () => {
  expect(() => assertCalendarDefinition({ ...base, operationalDayStart: '06:00', shiftTemplates: [s('Day', '08:00', '20:00'), s('Night', '20:00', '08:00')] }))
    .toThrow(expect.objectContaining({ code: 'DAY_START_OFF_SHIFT_BOUNDARY' }));
});
it('accepts HDPE Day 06:00–18:00 / Night 18:00–06:00 with day start 06:00 (F8), and the as-is 24 h Day shift 00:00 with day start 00:00', () => { /* no throw */ });
it('checks each weekday on its own: a Thursday-only Day shift from 08:00 breaks a 06:00 day start', () => { /* throws */ });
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
// calendars-api.int-spec.ts (extend)
it('a unit override with day start 07:00 under a 06:00 site calendar is 422 DAY_START_DIFFERS_FROM_SITE', async () => {});
it('the first calendar of a plant without operationalDayStart is 422 OPERATIONAL_DAY_START_REQUIRED', async () => {});
// time-owner-hygiene.spec.ts
it('nothing reads the site day-start copy or the site/calendar zone copies any more', () => {
  expect(grepSources(/site\.operationalDayStart|sites"?\."?operational_day_start|site\.timezone\b|version\.timezone\b|loadPlantDay|DEFAULT_OPERATIONAL_DAY_START/, { except: ['src/database/migrations/', 'src/calendar/entities/', 'src/domain/calendar/shift-generator.ts', 'src/calendar/calendar-resolution.ts'] })).toEqual([]);
});
```

(The shift generator and `calendar-resolution.ts` keep reading a version's own `timezone`/`operationalDayStart`: after 1.4 the zone equals the plant's, and the day start IS the owner.)

- [ ] **Step 2: Run** the unit specs and `npm run test:int -- test/integration/downtime-calendar-basis.int-spec.ts test/integration/calendars-api.int-spec.ts` → FAIL.
- [ ] **Step 3: Implement** in the order: validator → calendar-versions defaults/guards → migration + site entity/DTO/view → loss-accounting policy/DTO/switch → calendar-basis → deletions.
- [ ] **Step 4: Run** the specs → PASS; `npx jest src/domain src/calendar src/periods src/v2/loss-accounting src/v2/sites src/v2/reports` in chunks; `npm run test:int -- test/integration/migrations.int-spec.ts test/integration/calendar-schedule.int-spec.ts test/integration/declared-accounting.int-spec.ts` → green.
- [ ] **Step 5: Frontend** — site dialog and loss-accounting form; `npx vitest run src/features/admin/plants src/features/settings/loss-accounting` → PASS.
- [ ] **Step 6: Contract.** `npm run openapi:v2:update`; root `npm run api:types`; `npx vitest run src/api/v2/payload-contract.test.ts` → PASS.
- [ ] **Step 7: Commit** `git commit -m "fix(foundation/p1): the calendar version in force owns the day start; day start on a shift start (1.5, T05, T06) — contract change"`.

### Task 1.6: Week start, weekend days, month calendar = explicit plant settings

**Files:**
- Modify: `src/domain/calendar/week-start.ts` (delete `defaultWeekStart`), `src/v2/administration/hierarchy/hierarchy-v2.dto.ts:77-85` (`weekStart` required, description "First day of the reporting week, chosen at creation"), `src/v2/administration/hierarchy/hierarchy-v2.service.ts:166-170` (no default), `hierarchy-v2.dto.ts:88-107` (`PlantDisplaySettingsV2Dto` + `weekendDays?: number[]` — `@IsArray() @ArrayMaxSize(6) @IsInt({ each: true }) @Min(1, { each: true }) @Max(7, { each: true }) @ArrayUnique()`), `hierarchy-v2.view.ts` (`weekendDays: number[]`), `src/tenant/tenant.service.ts:115-155` (`updateDisplaySettings` writes and audits `weekendDays`; label "Weekend days"), `src/tenant/tenant-display-settings.ts` (labels)
- Create: `src/database/migrations/1794800300000-TenantWeekStartRequired.ts` (`ALTER COLUMN "week_start" DROP DEFAULT`; down: `SET DEFAULT 'monday'`); modify `src/tenant/tenant.entity.ts:100-107` (no default)
- Modify: `src/domain/close/month-close-policy.ts` (`MonthClosePolicy` without `financialCalendar` / `weekendDays`; parser ignores those two legacy keys; `monthCloseDefault()` takes no argument — Tehran rule deleted), `src/close/workflow-policies.service.ts:108-123`, `src/close/month-context.ts` (calendar = `clock.settings.calendarSystem`, weekend = `clock.settings.weekendDays`), `src/close/close-calendar.ts:42-75` (`plantCloseCalendar(manager, tenantId, { from, clock })`), `src/v2/close/month-close-v2.view.ts:59,236` (`policy.weekendDays` filled from the plant setting; response shape unchanged), `contracts/policies/month_close.schema.json` (two fields no longer required; marked deprecated)
- Modify: `src/v2/reports/report-scope.ts:111-120` (`tenantWeekStart` → plant clock, no `'monday'` fallback), `src/v2/pla-reports/reconciliation-trend.ts:37-46` (`bucketOf(state, groupBy, clock: PlantClock)`: week = `clock.weekKey`, month = `clock.monthKey` — fixes the Gregorian `slice(0, 7)` month on Persian plants, T12)
- Modify: `src/domain/calendar/tzdata-check.ts` (`tzdataProblems(zonesInUse: readonly string[], tzVersion: string | undefined = process.versions.tz)`: invalid zone → problem; `tzVersion < '2022b'` → problem), `src/common/startup/report-tzdata.ts` (runs after the DB is reachable with `SELECT DISTINCT "timezone" FROM "tenants" WHERE "timezone" IS NOT NULL`)
- Modify (frontend, same task): `src/features/admin/plants/hierarchy-form-model.ts` (no `AUTO_WEEK`; initial `weekStart: 'saturday'`; always sent), `hierarchy-fields.tsx` (required select), `form-help.ts:5` (WEEK_TERM: "Chosen when the plant is created (Saturday pre-selected); editable in Plant settings."), `src/features/settings/weekend-days-form.tsx` (new, ≤ 150 lines, checkboxes Mon–Sun, at least one working day), `src/features/settings/use-tenant-display-settings.ts` (`useSaveWeekendDays`), `src/features/settings/settings-page.tsx` (renders it under the week start), `src/features/ux-kit/date-inputs/calendar-month-model.ts:28-37` (`weekStartIndex(weekStart: WeekStart)`; `DEFAULT_WEEK_START` deleted), `calendar-popover.tsx:75-80` (waits for the plant week start), `src/api/v2/types/` plant types
- Modify: `openapi/v2.json`, `src/api/v2/schema.d.ts`

**Interfaces:**
- Consumes: `PlantClock` (1.3; `weekend_days` column from 1.3).
- Produces: `plantCloseCalendar(manager: EntityManager, tenantId: string, input: { from: string; clock: PlantClock }): Promise<PlantCloseCalendar>`; `bucketOf(state: PeriodState, groupBy: TrendGroup, clock: PlantClock): string`.

- [ ] **Step 1: Write the failing tests**

```ts
// hierarchy-v2.service.spec.ts / DTO spec
it('creating a plant without weekStart is 400', async () => {
  expect(await rejectedFields(CreatePlantV2Dto, { code: 'HDPE-2', name: 'HDPE 2', organizationId: ORG, timezone: 'Asia/Tehran' })).toContain('weekStart');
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
it('a stored month_close body with financialCalendar gregorian no longer overrides the plant calendar', () => {});
// tzdata-check.spec.ts
it('reports an unknown zone in use and tzdata older than 2022b', () => {
  expect(tzdataProblems(['Asia/Tehran', 'Mars/Olympus'], '2024a')).toEqual([expect.stringContaining('Mars/Olympus')]);
  expect(tzdataProblems(['Asia/Tehran'], '2021e')).toEqual([expect.stringContaining('2022b')]);
});
// week-start hygiene (unit)
it('no Tehran rule and no week-start fallback remain', () => {
  expect(grepSources(/'Asia\/Tehran'/, { except: ['src/database/migrations/', '.spec.ts'] })).toEqual([]);
  expect(grepSources(/defaultWeekStart|\?\? 'monday'|weekStart: WeekStart = 'monday'/)).toEqual([]);
});
```

Frontend (`hierarchy-edit.test.tsx`, new `weekend-days-form.test.tsx`): the create form shows "First day of the week" pre-set to Saturday with no "Automatic" option and the POST body contains `weekStart: 'saturday'`; saving Thu + Fri sends `PATCH …/display-settings { weekendDays: [4, 5] }`; unticking all but nothing is refused with "Leave at least one working day".

- [ ] **Step 2: Run** the backend specs (`npx jest src/v2/administration src/domain/close src/domain/calendar src/v2/pla-reports src/close`) and `npm run test:int -- test/integration/month-close.int-spec.ts` (or the file holding month context) → FAIL.
- [ ] **Step 3: Implement** backend, migration, then frontend.
- [ ] **Step 4: Run** → PASS; `npm run test:int -- test/integration/migrations.int-spec.ts test/integration/reports-week.int-spec.ts` (whichever spec covers week buckets, `grep -ln week_start test/integration`) → green; `npx vitest run src/features/admin/plants src/features/settings src/features/ux-kit/date-inputs src/features/month-close` → PASS.
- [ ] **Step 5: Contract.** `npm run openapi:v2:update`; root `npm run api:types`; `npx vitest run src/api/v2/payload-contract.test.ts` → PASS.
- [ ] **Step 6: Commit** `git commit -m "fix(foundation/p1): week start, weekend and month calendar are explicit plant settings used by reports and close (1.6, T12, Tehran rules) — contract change"`.

### Task 1.7: Operational-day fixes

(The bad-actor review window is fixed in Task 1.4.)

**Files:**
- Modify: `src/close/month-context.ts:41-62` (`'current'` = month of `clock.operationalDateAt(now)`), `src/v2/close/month-close-v2.view.ts:185-192` (`monthStartedAt(asOf, firstDate, clock)` uses `clock.operationalDateAt`), `src/close/month-coverage.ts:90-108` (`endsAt` = `clock.dayWindow(addDays(month.endDate, -1)).end`), delete `localDateOf` from `src/close/close-calendar.ts:84-87` (deadlines keep `endOfLocalDay` in `clock.timeZone`: office working days, not production days)
- Modify (SQL): `src/notifications/downtime-alerts.ts:48-66` (`BACKLOG_SQL`) and `src/notifications/work-item-resolution-sql.ts:21-36,125-140`: the fallback `(e."start_time" AT TIME ZONE coalesce(t."timezone", 'UTC'))::date` → `plant_operational_date(e."tenant_id", e."start_time")`; drop the `JOIN "tenants" t` that only served it; rows whose date is NULL (no calendar) are skipped (`AND … IS NOT NULL`)
- Modify (look-backs): `src/notifications/sla-reminders.ts:36-40` and `src/close/reconciliation-queue.service.ts:136-145` (`since` = `addDays(clock.operationalDateAt(asOf), -QUEUE_WINDOW_DAYS)`), `src/notifications/sla-escalation.job.ts:34-41` (tenant prefilter `addDays(utcDate(now), -QUEUE_WINDOW_DAYS - 1)`, a superset; the per-tenant notifier applies the exact plant date), `src/v2/reconciliation/reversible-lines.ts:98-106` (`since` = `addDays(period.localDate, -REVERSIBLE_WINDOW_DAYS)`)
- Test: `src/close/month-context.spec.ts` (create or extend), `test/integration/notifications-backlog.int-spec.ts` (create, or extend the existing downtime-alert spec found by `grep -ln uncoded_backlog test/integration`)

**Interfaces:**
- Consumes: `loadPlantClock`, `PlantClock.operationalDateAt`, `dayWindow`, SQL `plant_operational_date` (1.3).
- Produces: `monthStartedAt(asOf: Date, firstDate: string, clock: PlantClock): boolean`; `monthCoverage(manager: EntityManager, month: MonthDates, clock: PlantClock): Promise<MonthCoverage>` (was `timezone: string`); `loadMonthContext` keeps its signature and loads the clock itself with `loadPlantClock(manager, tenantId)`.

- [ ] **Step 1: Write the failing tests** (HDPE: Asia/Tehran, site calendar 06:00 with `HDPE_SHIFTS_06`)

```ts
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
// notifications-backlog.int-spec.ts
it('an uncoded Extruder1 stop at 04:00 local on 3 Nov without a period is backlog of production day 2 Nov', async () => {
  // stop 2026-11-03T00:30:00Z–01:00:00Z, closed, uncoded, unplanned; no production period covers it
  const rows = await backlog(tenantId, window);
  expect(rows).toEqual([expect.objectContaining({ unit_name: 'HDPE Extruder 1', local_date: '2026-11-02', stops: 1, uncoded_seconds: 1800 })]);
});
it('the backlog reminder of 2 Nov resolves once that stop is coded', async () => {});
```

- [ ] **Step 2: Run** `npx jest src/close src/notifications src/v2/reconciliation src/v2/close` and the int spec → FAIL.
- [ ] **Step 3: Implement** the changes listed.
- [ ] **Step 4: Run** → PASS; `npm run test:int -- test/integration/month-close*.int-spec.ts test/integration/reconciliation*.int-spec.ts` (files that exist) → green.
- [ ] **Step 5: Commit** `git commit -m "fix(foundation/p1): close, alerts, work items, SLA and look-backs use the production day (1.7, T14)"`.

### Task 1.8a: Frontend — one plant-clock hook, duplicates deleted

04 places the hook in `src/lib/dates`; in this codebase server-query hooks live in `src/api/v2/queries/` (TanStack Query, tenant keys), so the hook goes there and `src/lib/dates` keeps only pure helpers.

**Files:**
- Create: `src/api/v2/queries/plant-clock.ts` (`usePlantClock`, `usePlantDayRange`), `src/api/v2/queries/plant-clock.test.tsx`
- Create: `src/api/v2/types/plant-clock.ts` (aliases of `components['schemas']['PlantClockV2View']` from `schema.d.ts`)
- Modify: `src/api/v2/queries/invalidation.ts:23` (`calendar_version` adds `'plant-clock'`; the plant-settings notice invalidates `'plant-clock'`)
- Modify: `src/features/ux-kit/use-plant-timezone.ts` (returns `{ timezone: clock.timeZone, source: 'plant', loading }`, `source: 'utc-fallback'` only on error, shown by `plant-timezone-readout.tsx`); `src/api/v2/queries/reference-data.ts:66-71` (`choosePlantTimezone` deleted)
- Delete: `src/features/event-hub/model/plant-local-time.ts` (callers `event-hub/components/plant-time-field.tsx`, `event-hub/model/event-form.ts`, `event-hub-model.test.ts` → `@/lib/dates`), `src/features/ux-kit/use-operational-day-start.ts`, `src/features/pla-analytics/hooks/use-production-day-start.ts`, `src/features/ux-kit/production-day-window.ts`, the local `plantToday` in `src/features/ux-kit/date-inputs/date-range-input.tsx:62`, `plantTimeParts` + `normalizeOffset` in `src/features/ux-kit/format/plant-time.ts` (`scope-header.tsx` → `zonedParts` / `offsetMinutesAt` of `@/lib/dates`), `currentPlantMonth` in `src/lib/dates/plant-month.ts:18-23` (+ its export in `src/lib/dates/index.ts:38`)
- Create: `src/lib/dates/plant-clock-hygiene.test.ts`

**Interfaces:**
- Consumes: `GET /v2/plant-clock` (1.3).
- Produces: `usePlantClock(): { clock: PlantClockView | null; loading: boolean; error: unknown }` (query key includes the acting tenant `plantSelection?.tenant?.id || session?.tenant?.id`; `staleTime` 60 s; `refetchInterval` 60 s so "today" rolls at the plant day start); `usePlantDayRange(fromDate: string | null, toDate: string | null): { range: PlantDayRange | null; loading: boolean }` (`PlantDayRange = NonNullable<PlantClockView['range']>`; disabled until both dates are set). The single helper for typed plant-local times stays `plantLocalToUtc(local, timeZone)` / `utcToPlantLocal(iso, timeZone)` in `src/lib/dates/zoned-time.ts`; `plantToday(timeZone)` there remains the plant **calendar** date for display (due dates, calendar "today" highlight), never a production day.

- [ ] **Step 1: Write the failing tests**

```ts
// plant-clock.test.tsx
it('today is the server production day: 04:00 Tehran on 3 Nov shows 2 Nov whatever the browser clock says', async () => {
  vi.setSystemTime(new Date('2026-11-03T00:30:00Z'));
  serve('/v2/plant-clock', { timeZone: 'Asia/Tehran', operationalDate: '2026-11-02', dayStart: '06:00', weekStart: 'saturday', weekendDays: [4, 5], calendarSystem: 'persian', monthKey: '1405-08', /* … */ });
  const { result } = renderHook(() => usePlantClock(), { wrapper });
  await waitFor(() => expect(result.current.clock?.operationalDate).toBe('2026-11-02'));
});
it('a 1–14 Nov pick asks the server for the window and returns its bounds', async () => {
  const { result } = renderHook(() => usePlantDayRange('2026-11-01', '2026-11-14'), { wrapper });
  await waitFor(() => expect(result.current.range).toMatchObject({ start: '2026-11-01T02:30:00.000Z', end: '2026-11-15T02:30:00.000Z' }));
  expect(lastRequest().search).toBe('?fromDate=2026-11-01&toDate=2026-11-14');
});
// plant-clock-hygiene.test.ts
it('no removed time helper is imported and no page builds a production-day window from a day start', () => {
  expect(offenders([/plant-local-time'/, /use-operational-day-start/, /use-production-day-start/, /production-day-window/, /currentPlantMonth/, /plantTimeParts/, /choosePlantTimezone/, /T\$\{[^}]*dayStart/, /T\$\{boundary\}/])).toEqual([]);
});
```

- [ ] **Step 2: Run** (from `D:\HMI_Project_Usama\ProAct`) `npx vitest run src/api/v2/queries/plant-clock.test.tsx src/lib/dates/plant-clock-hygiene.test.ts` → FAIL.
- [ ] **Step 3: Implement** the hook, the types, the invalidation, `usePlantTimezone`, and the deletions (callers of the deleted event-hub/ux-kit helpers switch to `@/lib/dates`). The hygiene test still fails on the 1.8b callers — expected.
- [ ] **Step 4: Run** `npx vitest run src/api/v2/queries/plant-clock.test.tsx src/features/event-hub src/features/ux-kit src/features/shell` → PASS; `npm run typecheck` → only the 1.8b callers fail.
- [ ] **Step 5: Commit** `git commit -m "feat(foundation/p1): usePlantClock — one server plant clock in the frontend; duplicate time helpers deleted (1.8a)"`.

### Task 1.8b: Frontend — business windows from the server

**Files (each moves from client day-start maths to `usePlantClock()` / `usePlantDayRange()`):**
- `src/features/pla-analytics/model/window-range.ts:50-55`, `components/window-range-control.tsx`, `components/plant-days-input.tsx`, `components/pla-foot-strip.tsx`, `hooks/use-band-summary.ts`, `hooks/use-dates-label.ts`, `capacity-gap/capacity-gap-model.ts`, `reports/reports-page.tsx`
- `src/features/downtime-analysis/model/production-day-range.ts:18`, `model/timeline-axis.ts:42,53` (ticks from `range.days[].start`), `components/production-date-range.tsx`, `components/window-column.tsx`, `hooks/use-downtime-band-summary.ts`, `hooks/use-stop-timeline.ts`
- `src/features/ops-reports/model/month-to-date.ts:40,65`, `model/month-window.ts:6-7`
- `src/features/month-close/components/month-nav.tsx` (current month = `clock.monthKey`)
- `src/features/equipment-setup/readiness-model.ts`, `use-guide-readiness.ts`; `src/features/master-data/reliability/shared/use-plant-window.ts`, `unit-state/coverage-panel.tsx`; `src/features/master-data/units/site-select.tsx:31` (day start from the clock)
- `src/features/plan-dashboard/model/period-grid-params.ts`; `src/features/rca/bad-actors/bad-actor-page.tsx`, `src/features/rca/model/plant-day.ts`
- their tests (fixtures stub `/v2/plant-clock` instead of `/sites` day starts)

**Interfaces:** Consumes `usePlantClock`, `usePlantDayRange` (1.8a). A page whose window comes from picked dates sends exactly `range.start` / `range.end`; while the range loads it sends nothing (no guessed boundary).

- [ ] **Step 1: Write the failing tests** (extend existing page tests)

```ts
// page1-overview.test.tsx (PLA)
it('picking 1–14 Nov sends the server window, never midnight or a browser-computed boundary', async () => {
  serveClockRange({ fromDate: '2026-11-01', toDate: '2026-11-14', start: '2026-11-01T02:30:00.000Z', end: '2026-11-15T02:30:00.000Z' });
  await pickDates('2026-11-01', '2026-11-14');
  expect(lastRequest('/v2/reports/loss-statement').search).toContain('from=2026-11-01T02%3A30%3A00.000Z&to=2026-11-15T02%3A30%3A00.000Z');
});
// month-nav test
it('the month navigator opens on the server month 1405-08, not the browser month', async () => {});
// timeline-axis test
it('day ticks sit on the server day starts, including a 25 h DST day', () => {});
```

- [ ] **Step 2: Run** `npx vitest run src/features/pla-analytics src/features/downtime-analysis` → FAIL.
- [ ] **Step 3: Implement** folder by folder.
- [ ] **Step 4: Run** in chunks: `npx vitest run src/features/pla-analytics`, `src/features/downtime-analysis`, `src/features/ops-reports src/features/month-close`, `src/features/equipment-setup src/features/master-data`, `src/features/plan-dashboard src/features/rca`, `src/lib/dates/plant-clock-hygiene.test.ts` → PASS; `npm run typecheck`; `npm run lint` → green.
- [ ] **Step 5: Commit** `git commit -m "fix(foundation/p1): every business window comes from the server plant clock (1.8b)"`.

### Task 1.9: Phase 1 exit

**Files:** Modify `docs/foundation/08_PHASE_LOG.md`.

- [ ] **Step 1: Full checks in chunks** (as Task 0.4) → no failure beyond the green-start list.
- [ ] **Step 2: STOP — owner go-ahead** for the snapshot restore. Then Task 0.3 Step 8 from the same dump (the branch's migrations run on boot), export to `test/baseline/hdpe-2026-11-asis.p1.json`, compare with `hdpe-2026-11-asis.json`.
- [ ] **Step 3: Explain every diff** in the phase log: expected are day-bucket diffs of downtime / OEE reports caused by T05 / T14 (reports used the site's 06:00 copy while the as-is data's calendar in force cuts days at 00:00 — itself wrong per F8, corrected in Task 4.11, not here), and month buckets on a Persian plant (T12). Any other diff is a defect to fix before exit. Restatement proposals for approved days are listed, not applied (decision 3).
- [ ] **Step 4: Role check on screen** (owner go-ahead for the stack rebuild, `docker-compose.devdb.yml` override): Plant settings, Plants (create), Sites, Calendars, PLA overview, Downtime analysis, Month close as admin, reza, omid, sara, leila, farid (`<name>@hdpe-train.mpc`); record what each role saw.
- [ ] **Step 5: Commit** `git add docs/foundation/08_PHASE_LOG.md && git commit -m "docs(foundation/p1): phase 1 exit — baseline diffs explained, roles checked"`.
