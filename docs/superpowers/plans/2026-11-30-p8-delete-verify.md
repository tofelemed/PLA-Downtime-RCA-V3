# Phase 8 (Delete dead code and final verification) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Traverse Forge keeps only the code the MQTT gateway needs. PI, external reports with their CSV import and source status rules, attribute / source / hierarchy mappings and the contract-v1 MQTT profile kinds are deleted, with their routes, tables, screens, seeders and tests (I14, I17 made moot). The compatibility code that earlier phases kept for Phase 8 goes too: FX columns and fields, duplicated time columns, legacy views and dead branches, the last pilot fallbacks. Docs say what the code now does. Then the whole branch is verified once, in full: every suite, the corrected baseline, e2e, a rebuilt dev stack checked by role, and a final whole-branch review.

**Architecture:**
- **Delete by reachability from a keep set.** The keep set is the gateway path built in P3: decoder, handlers, events ingest, subscriber host, raw store, quarantine, replay, signals and source authority (see "Keep set"). A module goes when only the deleted paths reach it. A symbol that a kept file still imports moves into the keep set first.
- **One task per deleted path.** Each task removes the code, the routes, the screens and the specs that only test that path, and drops the path's tables in the same commit as their entities (one migration per task). Its hygiene assertions are added to one shared spec, so the greps that prove the deletion keep running.
- **Stored rows are read, never rewritten** (D-P8-3). A stored PI connection, a stored policy that names a deleted source, or a raw row of a deleted kind stays readable and inert.
- **Verification runs once over the whole branch** after every lane has merged: full suites, the full integration suite in chunks on a recreated UTC test container, the seeded and as-is baseline compares, e2e on a named stack, the dev stack rebuilt and checked by role, then a fresh whole-branch review.

**Tech Stack:** NestJS 11, TypeORM 0.3, PostgreSQL 15, class-validator, Jest; React 18, TanStack Query, Vitest, Playwright. No new dependency.

**Spec:**
- `docs/foundation/04_FIX_PLAN.md`: Phase 8 (8.1–8.4), owner constraints K1–K7, global constraints, review focus R1–R5, phase map, fault coverage (8.1 makes I14 and I17 moot).
- `docs/foundation/02_CURRENT_STATE.md`:
  - I14 (`intake/jobs/job-runner.service.ts:181-182`; at HEAD `e5373532` the failure path is `:170-189`);
  - I17 (`periods/period-actuals.compute.ts:93`; at HEAD `:93-94`);
  - the §9 rows no other phase owns (P6 plan line 307): `marun.png` PDF fallback, "extruder" / "HDPE" in the setup guide;
  - §10 doc gaps.
- `plans/DECISIONS.md`:
  - "2026-11-29 — Foundation fix plan: owner decisions": #9 USD only, #13 PI / external reports / CSV import / contract-v1 profiles / attribute mappings deleted in Phase 8, #22 unused objects deleted with reversible migrations;
  - F3 (lab environment: deletion without archive is accepted);
  - N1 (gateway re-coding);
  - N2–N5 (30 Nov).
- The deferred items earlier plans and ledgers hand to Phase 8 ("Deferred items collected" below).
- Format model: `docs/superpowers/plans/2026-11-29-p2-usd-only.md`. Interfaces: the P0+P1 … P7 plans.

**Path convention:** backend paths are relative to `server/pro-act-backend/` (`src/…`, `test/…`, `scripts/…`, `contracts/…`). Paths starting with `src/features`, `src/api`, `src/app`, `src/lib`, `src/test`, `e2e/`, `docs/`, `.claude/`, `docker/`, `deploy/` are relative to the repo root. Line numbers are at HEAD `e5373532`. P1–P7 move lines, and Task 8.0 Step 6 re-checks every path at the P8 start HEAD.

## Owner decisions this plan implements

- **K1 / #13 (29 Nov).** The MQTT gateway is the only OT source. PI, external reports, CSV import, contract-v1 profiles and attribute mappings were switched off in P3 (`LEGACY_INTAKE_ENABLED`, default off) and are **deleted** here (Tasks 8.1a–8.1d).
- **#9 / F3.** USD only. P2 deleted the IRR values and the `fx_rates` table and froze the FX-derived fields until Phase 8 (D-P2-2). They go in 8.2a and 8.2b.
- **#22.** Unused configuration objects are deleted, each with a reversible migration. Every table drop here has a `down` that restores the structure (D-P8-4).
- **#3.** Approved revisions are immutable. No P8 task changes an approved figure. A calculation-logic change bumps its engine version, so approved days get only hash-only proposals, which are listed and never applied.
- **#29.** Tests use HDPE-TRAIN:
  - Asia/Tehran, UTC+03:30, no DST;
  - Day shift 06:00–18:00 = `02:30Z`–`14:30Z`; Night shift 18:00–06:00 = `14:30Z`–`02:30Z`;
  - HD5502 at 28 t/h: 336 t per shift, 672 t per day;
  - margin 150 USD/t.
  - Use P1's `test/fixtures/time/hdpe-clock.ts`, P2's `test/fixtures/valuation/hdpe-usd.ts` and P3's `test/fixtures/mqtt/gateway.ts` (`HDPE_GATEWAY_PROFILE`, `TOPIC`, `contractSample(n)`).
- **CLAUDE.md** is the owner's file. Its outdated rules (IRR switch, week-start default, date-format setting) change only through the diff the owner approves in Task 8.3b.

## Decisions made in this plan (owner may override; recorded in Task 8.4f)

- **D-P8-1 Keep set and deletion by reachability.**
  - Kept: the gateway path P3 built ("Keep set" below).
  - Deleted: every module, route, screen, seeder, simulator and spec reachable only from PI, external reports + CSV import, source status mappings, attribute / source / hierarchy mappings and the five contract-v1 kinds (`interval_event_json`, `measurement_json`, `state_json`, `availability`, `feeds`).
  - A symbol a kept file imports moves first; each task names its moves.
  - Every route that stays keeps at least one passing integration test. A spec that tests a kept feature through a deleted path is rewritten on a gateway connection, never just deleted.
  - `scripts/mqtt/` (`mqtt:sim`, contract v1), `scripts/demo-mqtt/` and `test/simulators/pi-web-api/` are deleted with their npm scripts. Seeders with one legacy step switch that step to the gateway profile.
- **D-P8-2 A module that serves only deleted paths goes with them.**
  - Source status mappings go with external reports. Their only reader decides `certified_eligible` of external-report rows (`periods/external-reports.service.ts:73`).
  - Source mappings, AF bindings, PI mappings and hierarchy mappings go with PI and the legacy MQTT handlers (their only readers).
  - P3 3.11 left the console "Source mappings" tab to Phase 8: it is deleted.
  - The historian (signals) and `ingestion_jobs` stay. MQTT subscriptions are ingestion jobs (`intake/jobs/job-lease.ts` `SUBSCRIBE_MODE`).
- **D-P8-3 Stored rows that name a deleted path stay readable and inert.**
  - `integration_connections` rows with `source_type = 'pi_web_api'`, or with a removed profile kind, stay. They are listed as "no longer supported". An MQTT one is parked `profile_kind_removed` and can be re-saved as a gateway connection.
  - Postgres enum values with stored rows stay: `pi_web_api`, `actuals_job_kind.report_import`, and `event_review_item_kind.declared_window_mismatch` unless 8.0 counts 0 rows. The entity enum lists keep them too (schema parity), with a "history only (P8)" comment.
  - A stored source-authority body that names `pi_counter`, `pi_rate`, `external_report` or `pi_output_ef` still parses. A removed source simply has no candidate, and the version's own fallback rule applies as for any missing primary.
  - Stored run provenance, stale reasons (`report_import`) and labels (`pi_web_api`) keep their words.
  - New writes accept only what exists: connection `sourceType` `mqtt`; authority sources `mqtt` and `manual` (400 otherwise).
- **D-P8-4 Tables drop in the commit that deletes their entity.**
  - One migration per deletion task.
  - `down` recreates the empty structure from DDL captured with `pg_dump --schema-only` (columns, keys, indexes, RLS policies, grants), without rows.
  - The data loss is stated in the migration's doc comment and in the phase log, with 8.0's counts.
  - `DropExternalReports` first marks queued or running `report_import` jobs `failed`.
  - Deploy note, as P2's D-P2-10: API and worker stop before the migrations run. Dropping a table the previous release reads deviates from MIGRATIONS.md rule 2; the lab owner accepted it (F3).
- **D-P8-5 Deferred column sets are dropped by one contract migration each:**
  - `DropFxColumns` (P2 D-P2-2);
  - `DropDuplicateTimeColumns` (P1 C09).
  - On immutable tables only DDL runs. `down` refills reconstructed values with the named immutability triggers disabled only inside the migration (P2 `UsdOnlyData` pattern).
- **D-P8-6 Reviewed content keeps its old shape for old runs.** The reviewed valuation keeps `fxPolicy`, per-line `fxRateIds` and `fxProvisionalLines` (when present) for runs whose frozen `valuationContext.engineVersion` is below `FX_FREE_REVIEW_FROM`. Newer runs omit them.
  - The reviewed content and hash of every run valued before 8.2a stay exactly what the code at the P8 start computes.
  - So a revision submitted before 8.2a still approves, and the reconciliation view's "content changed" marker does not move for any revision. (Revisions submitted before P2 already changed hash in P2, by D-P2-2.)
  - `VALUATION_ENGINE_VERSION` bumps (minor) and equals `FX_FREE_REVIEW_FROM`.
- **D-P8-7 A compatibility path goes only when no history needs it.**
  - A path an earlier plan handed over "once nothing uses it" is removed only when two facts hold:
    - the 8.0 facts show no stored row reaches it;
    - the code facts show no reader.
  - Approved runs and lines are shown forever. So `legacyAccountingUnitId` (runs without `loss_basis`) and the `starvedFrom`-only flag path stay, each recorded with its reason. Table in Task 8.2d.
- **D-P8-8 Pilot fallbacks become neutral (02 §9, 03 R4).**
  - With no stored branding and no `REPORT_LOGO_PATH`, report PDFs print the plant name with no logo, in `BRANDING_DEFAULTS` colours. `assets/marun.png` leaves the backend image.
  - The setup guide drops "extruder" / "HDPE", exchange rates and "the PI default".
  - To keep the Marun logo, the owner sets `REPORT_LOGO_PATH` or stores a branding logo. 8.0 records whether HDPE-TRAIN has stored branding.
- **D-P8-9 Docs.**
  - The stale `server/pro-act-backend/*.md` are deleted (all but `README.md`, which becomes a pointer).
  - Superseded design docs get a one-line "Superseded" banner rather than deletion (DECISIONS cites them).
  - `02_CURRENT_STATE.md` keeps its 22 Nov audit body and gains §12 "Status after the foundation fix".
  - `db/` (production SQL, "never hand-edited") is not edited. `scripts/deploy/extract/table-plan.ts` stops listing dropped tables, and the export is regenerated at the next production prep (owner item).
- **D-P8-10 Left as they are:**
  - `SitesService.defaultSite` lazy creation (P6 "P7 / P8 hygiene"). Since 6.3a every plant gets its site at creation. 8.0 must count 0 plants without a default site; else STOP.
  - The impact-code API names (`impact_codes`, `impactCodeId`, `/v2/impact-codes`; P6 D-P6-7 "if the owner wants"). Not renamed; asked as an owner question in 8.4f.

| 04 row | Tasks here | Executes |
|---|---|---|
| — | 8.0 start check and facts | 1st |
| 8.1 | 8.1a PI · 8.1b external reports + CSV + status rules · 8.1c contract-v1 MQTT kinds · 8.1d mappings + the legacy flag | 2nd–5th (8.1d last: the flag gates the code 8.1a–8.1c delete) |
| 8.2 | 8.2a FX columns · 8.2b currency leftovers · 8.2c time columns · 8.2d P4 / P5 / P7 compatibility paths · 8.2e pilot leftovers | 6th–10th |
| 8.3 | 8.3a docs · 8.3b CLAUDE.md (owner STOP) | 11th, 12th |
| 8.4 | 8.4a static and unit · 8.4b full integration · 8.4c baselines (STOP) · 8.4d e2e (STOP) · 8.4e dev stack and roles (STOP) · 8.4f final review and exit | 13th–18th |

## Global Constraints

From `04_FIX_PLAN.md` (verbatim):

- Every schema change is a migration with a working `down` (`src/database/MIGRATIONS.md`); applied migrations are never edited.
- Every route, DTO or response change: flag it, run `npm run openapi:v2:update`, regenerate `src/api/v2/schema.d.ts`.
- `ValidationPipe` is whitelist + forbidNonWhitelisted: change backend DTOs and frontend payloads in the same task.
- Approved revisions are immutable. A fix that changes figures recalculates drafts only; approved days get a restatement proposal (decision 3).
- Integration tests run only on `proact-test-postgres` (127.0.0.1:5434, `npm run test:int`). Seeding and full-plant e2e only after the owner says go. *(P8: never `npm run test:int`; see "Integration tests" below. Only the controller recreates the container, in 8.4b.)*
- Files ≤ 400 lines, functions ≤ 40 lines, no `any`, no `console.log`, no new dependency without asking.
- Tests per task (fixtures for maths, integration for SQL, Vitest for UI); lint + typecheck + the touched suites before a task is done; run tests in chunks, Vitest from `D:\`.
- Record each answered decision in `plans/DECISIONS.md`; refer to the product as Traverse Forge.

From the P0 + P1 plan (verbatim):

- Every schema change is a migration with a working `down` (`src/database/MIGRATIONS.md`); applied migrations are never edited; class `<Name><timestamp>`, file `<timestamp>-<Name>.ts`. New timestamps in this plan start at `1794800000000` (latest applied: `1794710000000-RuleRetireReason`). *(P8: `1795500000000`, below.)*
- Every route, DTO or response change: flag it, run `npm run openapi:v2:update` (backend) and `npm run api:types` (root) to regenerate `src/api/v2/schema.d.ts`; commit `openapi/v2.json` and `schema.d.ts` with the change.
- `ValidationPipe` is whitelist + forbidNonWhitelisted: backend DTOs and frontend payloads change in the same task (see "Contract changes" below).
- Approved revisions are immutable; figure changes recalc drafts only; approved days get restatement proposals (decision 3).
- Integration tests only on `proact-test-postgres` (127.0.0.1:5434, `npm run test:int`). The baseline uses a separate database `proact_baseline` on that container, never `proact_test` (the harness recreates its schema) and never `proact` on `proact-postgres`. Seeding, dumps and full-plant e2e only after the owner says go. *(P8: never `npm run test:int`.)*
- Files ≤ 400 lines, functions ≤ 40 lines, ≤ 4 parameters, no `any`, no `console.log`, named exports, kebab-case files, no new dependency.
- Tests per task (fixtures for maths, integration for SQL, Vitest for UI); lint + typecheck + the touched suites before a task is done; run tests in chunks; Vitest from `D:\` (uppercase drive). Backend lint without `--fix` for checks: `npx eslint "{src,test,scripts}/**/*.ts"`.
- Refer to the product as Traverse Forge. Every commit ends with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Instants on the wire: RFC 3339 with seconds and `Z` or `±HH:MM`. Dates on the wire: `YYYY-MM-DD` Gregorian, a real date. Storage: `timestamptz` UTC, half-open intervals.

Controller lines (as in the P4 / P5 / P7 plans, verbatim where they apply):

- **Baseline compares (controller, 30 Nov, from the 0.3b review):** every phase-exit restore + export + compare runs the repeatable block in `server/pro-act-backend/scripts/foundation/BASELINE_RUNBOOK.md` (its `OUT` lies outside the repository, its time facts sit next to `OUT`, it compares the committed `test/baseline/hdpe-2026-11-asis.json` against `$OUT`). Never write `test/baseline/hdpe-2026-11-asis.pN.json`, `hdpe-2026-11.p8.json` or `docs/foundation/time-facts-2026-11-29.txt`; never overwrite a committed baseline or time-facts file, and record the compare result plus the job-outcome counts (and the new runs' engine_version) in `08_PHASE_LOG.md`. P8 compares against the corrected `test/baseline/hdpe-2026-11.json` (P4 4.11b) and, for the record, the as-is one.
- **Integration tests.** In this plan "`INT <files>`" stands for this command, run from `server/pro-act-backend` against the running container (Jest paths or path patterns before `--selectProjects`):
  ```bash
  npx cross-env TEST_DB_HOST=127.0.0.1 TEST_DB_PORT=5434 TEST_DB_USERNAME=postgres TEST_DB_PASSWORD=postgres TEST_DB_NAME=proact_p8_test npx jest <files> --selectProjects integration --runInBand
  ```
  Never run `npm run test:int` or `testdb:up` / `testdb:down`: `test:int` runs `docker compose up` first, which can recreate the tmpfs container and wipe every database on it, `proact_baseline` included. If the container is down, STOP and ask the controller. Only the controller starts or recreates it, and only in Task 8.4b Step 2.
- **Engine versions** (controller standing rule, 30 Nov). Run reuse is keyed on these constants, so a missed bump hides a change from the baseline compare and leaves stale runs. Every task that changes accounting, KPI, valuation or actuals calculation logic bumps the matching constant in that task and adds one comment line naming its rule, in the style of the existing comments:
  - `ACTUALS_ENGINE_VERSION` (`src/periods/actuals-runner.service.ts`): 8.1a (PI signal sources), 8.1b (external-report candidate);
  - `VALUATION_ENGINE_VERSION` (`src/domain/valuation/valuation.types.ts`): 8.2a (D-P8-6);
  - `ACCOUNTING_ENGINE_VERSION` (`src/domain/accounting/period-accounting.ts`): 8.2d only if a removed figure is stored in run results;
  - `KPI_ENGINE_VERSION` (`src/domain/kpi/period-kpis.ts`): no P8 task.
  - A removed branch that 8.0's facts prove no stored input reaches changes no output and bumps nothing. The task records the fact it relied on.
  - 8.0 Step 5 records the values P7 left; 8.4f checks that the comments name every P8 rule.
- **Scratch files** (controller standing rule, 30 Nov): only under `C:\Users\Admin\AppData\Local\Temp\claude\7e1ae1f685e947a2\0f73d35b-b08b-43b2-b898-c22772c9137a\scratchpad\main\p8\` (written `<scratch>` below). Never in another lane's folder.

Phase 8 values. Where the lists above give another phase's own values, these apply instead:

- **Branch and order.**
  - P8 runs on the main lane `fix/foundation` after the P7 exit (7.9), with the P2, P3 and P6 lanes merged. No lane runs in parallel with P8.
  - `git add` only the files a task names. Never run `eslint --fix` or prettier over whole files.
- **Migrations.**
  - P8 timestamps start at **`1795500000000`**, in execution order: `1795500000000-DropPiTables`, `1795500100000-DropExternalReports`, `1795500200000-DropMappingTables`, `1795500300000-DropFxColumns`, `1795500400000-DropDuplicateTimeColumns`, `1795500500000-DropLegacyReportViews`, `1795500600000-ReviewItemKindWithoutWindowMismatch` (conditional).
  - Every migration runs in one transaction (`run-migrations-on-boot.ts:22`). An enum value is removed only by a rebuild (rename → create → `ALTER COLUMN … USING …::text::…` → drop; `src/database/policy-kind-enum.ts`).
  - Entities mirror every index, CHECK and FK (`migrations.int-spec.ts` "no pending schema changes", one table per entity).
  - Round trips use P6's `revertThrough(harness, name)` (`test/integration/support/migration-steps.ts`).
- **Dev DB.**
  - `proact` on `proact-postgres` is read-only (`PGOPTIONS="-c default_transaction_read_only=on"`) until Task 8.4e's owner STOP.
  - Nothing publishes to the dev broker `proact-mqtt-1`. Integration specs use the throwaway broker `proact-mqtt-test` (1884) until 8.4e removes it.
- **Env files.**
  - `.env` and `server/pro-act-backend/.env` are never edited by an agent; the owner edits them (8.4e).
  - The committed templates `.env.example` and `deploy/.env.example` may lose removed keys (the same nature as the template edits the owner allowed in 0.5b); `src/config/env-example.spec.ts` stays green.
- **Jest.** Paths go before the flag: `npx jest src/intake --selectProjects unit`. Fixtures: `npx jest test/fixtures/<file> --selectProjects fixtures`.
- **Vitest** runs from `D:\HMI_Project_Usama\ProAct` (uppercase drive): `npx vitest run <path>`.
- **Test bodies.**
  - No empty test bodies and no test that cannot fail. A body written here as `/* … */` is an outline of real assertions; the reviewer rejects a comment-only body.
  - Shared helpers are imported, never copied: `test/support/source-scan.ts` (`sourceFiles`, `grepSources`), `test/support/dto-validation.ts` (`rejectedFields`), frontend `src/test/source-scan.ts` (`offenders`), `revertThrough`, `approvedPlantRules`, P3's `GatewayWorld` / `deliver`.
  - Every hygiene test also asserts that its scan is not empty.
- **Config.** Every operational value comes from `src/config/app-config.ts`, with no `process.env` / `envInt` read outside `src/config` (after 8.1a with no allowlist at all). Every tenant insert in specs names `week_start` and `weekend_days`.
- **Oversized files.** `production-event.entity.ts`, `v2.module.ts` and `intake/connections/integration-connection.service.ts` take only the lines a task names. A file this plan edits must not grow past its size at the P8 start.
- **UI tasks** load the `traverse-design-system` skill first. Use tokens only. Business numbers are never computed in the browser, and no GET writes.
- **OpenAPI operation diff.** In a contract task, after regenerating, run this from the repo root with `BASE` = the commit before the task. Its `removed` / `added` lists must equal the task's row in "Contract changes":
  ```bash
  node -e 'const cp=require("child_process");const ops=(j)=>Object.entries(j.paths).flatMap(([p,m])=>Object.keys(m).filter((x)=>/^(get|post|put|patch|delete)$/.test(x)).map((x)=>x.toUpperCase()+" "+p));const a=ops(JSON.parse(cp.execSync("git show "+process.argv[1]+":server/pro-act-backend/openapi/v2.json"))),b=ops(require("./server/pro-act-backend/openapi/v2.json"));console.log(JSON.stringify({removed:a.filter((x)=>!b.includes(x)),added:b.filter((x)=>!a.includes(x))},null,1))' "$BASE"
  ```

## Review Focus

1. **A stored connection of a deleted kind after the deploy.**
   - Input: a `pi_web_api` row, or an MQTT row whose profile kind is `feeds` / `interval_event_json`. The R060 reference seed and the dev DB both carry connections from before P3.
   - Expected:
     - `GET /v2/connections` and the connection page answer 200, the row says "no longer supported";
     - the worker parks an MQTT one as `profile_kind_removed`, with no reconnect loop and no crash;
     - the console offers re-saving it as a gateway connection.
   - Pinned: Task 8.1a (PI row), Task 8.1c (MQTT row).
2. **A stored, approved source-authority version that names a removed source.**
   - Input: primary `pi_counter` with fallback `mqtt` on `primary_missing`; primary `external_report` with no fallback.
   - Expected: the first selects the MQTT candidate as fallback. The second selects nothing and never throws, and the draft day shows actuals missing. A new version naming either answers 400.
   - Pinned: Task 8.1a, Task 8.1b (`authority.spec.ts`).
3. **Old bookmarks and clients.**
   - `GET /v2/external-production-reports`, `/v2/source-status-mappings`, `/v2/source-mappings`, `/v2/attribute-mappings`, `/v2/field-catalog`, `/api/hierarchy-mappings` and `GET /v2/connections/{id}/sample` → 404.
   - `GET /v2/approval-inbox?kind=source-status` → 400 "Unknown approval kind".
   - `/connectivity/source-status` and `/connectivity/mappings/<id>` redirect to `/connectivity`.
   - `/approvals?kind=source-status` opens the inbox with no filter and sends no `kind`.
   - Pinned: Task 8.1b, Task 8.1d.
4. **Hashes of revisions submitted or approved before 8.2a.**
   - For a run valued before 8.2a, the content hash after 8.2a equals the hash the code at the P8 start computes. An approved revision's reconciliation view says exactly what it said before 8.2a.
   - An in-review revision submitted between the P2 deploy and 8.2a still matches its `submitted_hash` and can be approved.
   - Pinned: Task 8.2a (`reviewed-content-hash.spec.ts`, golden hash frozen before the change).
5. **A raw observation of a deleted kind, replayed or redelivered.**
   - Input: a raw row from the last 30 days that only a removed legacy handler read (an `interval_event` envelope without `sourceControls.mqtt.messageType`).
   - Expected: a replay quarantines it once as `no_handler` (`intake/normalization/normalization.service.ts:136-141`), with no retry loop, no crash and no event.
   - Pinned: Task 8.1c (`legacy-intake-removed.int-spec.ts`).

Also expected, pinned in Task 8.1d (config spec): an `.env` or compose that still sets a removed key (`LEGACY_INTAKE_ENABLED`, `PI_BATCH_SIZE`, `PI_SERVER`, `INTAKE_MAX_RETRIES`) still starts. `loadAppConfig` reads schema keys only.

## Contract changes (OpenAPI) and payloads that ship together

| Task | Route / DTO / view | Change | Frontend in the same task |
|---|---|---|---|
| 8.1a | `POST /v2/connections` and `PATCH /v2/connections/{id}`: `sourceType` | `enum: ['mqtt']`; `pi_web_api` → 400 | no source-type picker; "New connection" opens the gateway form |
| 8.1a | `GET /v2/connections/{id}/sample` | removed (404) | sample hooks and the PI discovery / sample / pull-job panels removed |
| 8.1a | source-authority version DTO `primarySource`, `fallback.source`; measurement-hierarchy entry `source` | `enum: ['mqtt', 'manual']` (400 otherwise) | `source-authority/policy-sources.tsx`, `hierarchy-form.ts` options |
| 8.1b | `GET/POST /v2/external-production-reports`, `POST …/import`, `GET …/{id}`; `GET/POST /v2/source-status-mappings`, `POST …/{id}/approve`, `POST …/{id}/retire` | removed (404) | status-rules page, hooks, menu entry removed; `/connectivity/source-status` → `/connectivity` |
| 8.1b | `GET /v2/approval-inbox?kind=source-status` | 400 "Unknown approval kind" | approvals kind, label, icon, workspace link removed |
| 8.1b | period view external-report fields (`v2/periods/period-v2.view.ts`, DTO text `period-v2.dto.ts:304`) | removed | period page section removed |
| 8.1c | `endpointConfig.payloadProfile.kind` of `POST/PATCH /v2/connections` | only `gateway`; any other kind → 422 problem `payloadProfile.kind: PROFILE_KIND_REMOVED (<kind>)` | none (P3's form is gateway-only) |
| 8.1d | `GET /v2/field-catalog`, `GET/POST /v2/attribute-mappings`, `POST /v2/attribute-mappings/preview`; `GET/POST /v2/source-mappings`, `POST …/preview`, `GET/PUT …/{id}`; v1 `hierarchy-mappings` (6 routes, not in `v2.json`) | removed (404) | mapping editor, console "Source mappings" tab, master-data source-mapping section removed; `/connectivity/mappings/*` → `/connectivity` |
| 8.1d | `GET /v2/intake/capabilities` | `legacyIntakeEnabled` removed | `useIntakeCapabilities` callers |
| 8.2a | valuation fields `fxRateIds`, `fxMissingLines`, `fxProvisionalLines`, `fxProvisional`, valuation `provisional`, `native`, `nativeAmount` in period accounting, event attributed losses, loss tree, loss value, bad actors, RCA impact views and exports | removed | `src/api/v2/types/*` and the cells that read them |
| 8.2c | `POST /v2/sites` `timezone`; `CalendarDefinitionDto.timezone` (calendar-version POST / PATCH) | removed (400 "should not exist") | site and calendar payload builders |
| 8.2d | `transitionExcess` (only if 8.2d's condition holds) | removed | none (the condition is "no frontend reader") |

## Deferred items collected from earlier phases

| # | Source | Item | Here |
|---|---|---|---|
| 1 | P0+P1 plan :67, C09 | contract migration `DropDuplicateTimeColumns` (`sites.timezone`, `sites.timezone_fallback`, `sites.operational_day_start`, `calendar_versions.timezone`) | 8.2c |
| 2 | P0+P1 :324; `src/config/legacy-env-readers.ts:30-55` | allowlist entries `PI_*` (and `EXTERNAL_REPORT_*`, which has no reader); `legacy-env.ts` | 8.1a |
| 3 | P0+P1 :256 (04 0.5) | PI and external-report keys go with their code | 8.1a, 8.1b |
| 4 | P0+P1 :823 | `src/periods/external-reports.service.ts` "dead code, deleted in P8.1" | 8.1b |
| 5 | P2 "Left for Phase 8"; D-P2-2 | `DropFxColumns`, FX response fields, reviewed-content `fxPolicy` | 8.2a |
| 6 | P2 "Left for Phase 8" | inline `COST_CURRENCIES`, `CLAIM_CURRENCIES`, `PDF_CURRENCIES`, `BAD_ACTOR_CURRENCIES`, `RCA_PORTFOLIO_CURRENCIES` | 8.2b |
| 7 | P2 "Left for Phase 8"; 04 8.2 | FX reason labels and the parser's legacy-key tolerance, once no stored row carries them; `fx.ts` pass-through | 8.2b (conditional) |
| 8 | P2 2.10 Step 7 | local `rejectedFields` (`src/v2/usd-only-dto.spec.ts`) and `offenders` (frontend USD hygiene test) → shared helpers, if not switched | 8.2b |
| 9 | P3 decision 13; Architecture | PI, external reports, CSV import, contract-v1 kinds, attribute mappings behind `LEGACY_INTAKE_ENABLED` | 8.1a–8.1d |
| 10 | P3 3.11 | the console "Source mappings" tab, "Phase 8 decides" | 8.1d (deleted, D-P8-2) |
| 11 | P3 3.2 | the flag, `LegacyIntakeGuard`, `legacyIntakeModules`, `assertSourceTypeOn`, `legacy-intake-off.int-spec.ts`, capabilities `legacyIntakeEnabled`, the flag lines in about 18 int specs | 8.1a, 8.1d |
| 12 | P4 :343, :1100 | drop views `production_losses_v`, `loss_categories_v`, `oee_summaries_v` | 8.2d |
| 13 | P4 :1100 | drop `declared_window_mismatch` once no open item uses it | 8.2d (conditional) |
| 14 | P4 :1100 | stop reading `legacyAccountingUnitId` once no run without `loss_basis` is shown | 8.2d (kept, D-P8-7) |
| 15 | P5 "Phase 8" | drop the `planned` branch of `parseOeePolicy` and `withoutAllowance` | 8.2d (conditional) |
| 16 | P5 "Phase 8" | drop the `transitionExcess` sum figure if the frontend no longer reads it | 8.2d (conditional) |
| 17 | P5 "Phase 8"; 5.10 | delete the attribute-mapping catalog (the `GoodQty` fix lives there) | 8.1d |
| 18 | P6 :1829, :1777 | `source-status-mappings.service.ts:96-100` seed with `1970-01-01`; its hygiene exception | 8.1b |
| 19 | P6 :1776 | the `process.env` hygiene allowlist for PI / external-report files | 8.1a |
| 20 | P6 :1392 | `attribute-rules.ts`, `event-field-catalog.ts` (behind P3's flag) | 8.1d |
| 21 | P6 :1828 | `SitesService.defaultSite` lazy creation ("P7 / P8 hygiene") | kept (D-P8-10), 8.0 fact |
| 22 | P6 :1837 (D-P6-7) | impact-code rename reaching the API, if the owner wants | not done (D-P8-10), owner question in 8.4f |
| 23 | P7 "Phase 8" | drop `recordedEvents` if no consumer is left | 8.2d (conditional) |
| 24 | P7 "Phase 8" | delete the `starvedFrom`-only line flag path if every line carries `starvationFlags` | 8.2d (kept, D-P8-7) |
| 25 | P7 "Phase 8"; 04 8.3 | update 02 per fault ID | 8.3a |
| 26 | P0+P1 ledger :22 | the full integration suite (never run in full) runs at 8.4 | 8.4b |
| 27 | P0+P1 ledger :49 | P8 migration range | Global Constraints |
| 28 | P2 ledger :127 | merge the "190 not run" list with the lane start results | 8.4b |
| 29 | P0+P1 ledger :82; 08 "1.1" | recreate `proact-test-postgres` with `-c timezone=UTC` (controller, after all lanes) | 8.4b |
| 30 | P0+P1 ledger :105 | remove the throwaway broker `proact-mqtt-test` | 8.4e Step 1 |
| 31 | P0+P1 ledger :54, :60; 08 "0.5b" | dev `.env`: `CREDENTIAL_ENCRYPTION_KEY` = old `JWT_SECRET`, then a ≥ 32-char `JWT_SECRET` | 8.4e (owner STOP) |
| 32 | P2 ledger :122 | a stray `proact_test` database on `proact-postgres` | 8.4f owner list |
| 33 | P3 ledger :155 | `test/integration/support/mqtt-subscriber-world.ts:103` teardown leak | 8.1c (that world is rewritten) and 8.4b check |
| 34 | 08 green start | parked failures: `write-access-coverage`, `pla-reports-large-scope`, delegations fixture date rot, `mqtt-adapter` broker, `signals-crosswalk` 300 s | 8.4b classification |
| 35 | every foundation ledger | `minor (deferred)` lines | 8.4f sweep |
| 36 | 02 §9 (P6 :307: no other owner) | `marun.png` fallback and Marun default colours | 8.2e |
| 37 | 02 §9 | "extruder" / "HDPE" in the setup guide; its FX and "PI default" sentences | 8.2e |

## Keep set (P8 never deletes these)

- **Intake core.**
  - `src/intake/intake.service.ts`, `raw-store.ts`, `raw-row.ts`, `rejected-delivery.ts`, `source-object-store.ts`, `source-object-ordering.ts`;
  - `partitions/`, `replay/`, `exceptions/`, `normalization/`, `envelope/` (source enum values stay: decision 28);
  - `connections/`, minus the `sample` path;
  - all `entities/`;
  - `jobs/job-lease.ts`, `jobs/ingestion-jobs.service.ts`, `jobs/job-transitions.ts`.
- **Events and adapters.**
  - `src/intake/events/` (P3 3.1, 3.3b), minus `frame-ingest.service.ts` and the frame-only files 8.1d lists;
  - `src/intake/adapters/adapter-registry.ts`, `adapter.interface.ts` (minus `sample?`), `adapter-error.ts`;
  - in `adapters/mqtt/`: `mqtt.adapter.ts`, `mqtt-config.ts`, `payload-profile.ts`, `broker-url.ts`, `mqtt-client-options.ts`, `mqtt-connack.ts`, `mqtt-probe.ts`, `topic-filter.ts`, `time-rules.ts`, `decode-result.ts`, `decode-stages.ts`, `envelope-base.ts`, `profiles/index.ts`, `host/**`, `gateway/**`.
- **Data and screens.**
  - `src/signals/**` (except the legacy `values.sample` path of `measurement.handler.ts`);
  - source authority (`src/periods/policy-bodies.ts`, `measurement-hierarchy-body.ts`, `src/domain/actuals/period/authority.ts`);
  - the historian page; the console tabs P3 3.10 defines;
  - tables `integration_connections`, `secrets`, `raw_observations`, `raw_identities`, `source_objects`, `ingestion_jobs`, `ingestion_job_transitions`, `ingestion_exceptions`, `replay_runs`, P3's `gateway_status`, `gateway_point_issues`, `gateway_code_aliases`.

## Shared hygiene specs (created in Task 8.1a, extended by 8.1b–8.1d, 8.2a, 8.2b, 8.2d)

- Backend: `server/pro-act-backend/src/intake/legacy-intake-removed.spec.ts`.
  - One `it` per task, each `grepSources(<pattern>, { except })` → `[]`.
  - The scan-not-empty assertion comes first.
  - An `except` entry needs a comment naming why it stays (a migration, a stored-history label). The reviewer checks each one.
- Frontend: `src/features/integration-console/legacy-intake-removed.test.ts`, using `offenders(patterns)` from `src/test/source-scan.ts`.
- Integration: `server/pro-act-backend/test/integration/legacy-intake-removed.int-spec.ts`.
  - It holds the "route is gone", "table is gone", "down restores the structure" and stored-row cases of every P8 task.
  - Its world builds its tenant through `seedEventWorld` and calls `approvedPlantRules(world)`.
  - It splits into `legacy-tables-dropped.int-spec.ts` before it passes 400 lines.

---

### Task 8.0: Start check and read-only facts

**Files:**
- Create: `server/pro-act-backend/scripts/foundation/p8-delete-facts.sql` (SELECT only)
- Create: `docs/foundation/p8-delete-facts-2026-11-30.txt` (its output; use the run date in the name)
- Modify: `docs/foundation/08_PHASE_LOG.md` (section "P8 start")

- [ ] **Step 1: Phases and lanes landed.**
  - `git log --oneline fix/foundation | grep -E "docs\(foundation/p[1-7]\): phase [1-7] exit"` prints seven lines (P1–P7).
  - `git branch --merged fix/foundation` lists the P2, P3 and P6 lane branches (names in `07_BUILD_CHECKLIST.md` "Lanes").
  - Otherwise STOP and report.
- [ ] **Step 2: Start commit.** Record `P8_START=$(git rev-parse HEAD)` in the phase log. 8.4f reviews `c562158b..HEAD` (green start) and `$P8_START..HEAD`.
- [ ] **Step 3: Containers and lane database.**
  - `docker ps --format "{{.Names}} {{.Status}}"` shows `proact-test-postgres` and `proact-mqtt-test` up. Otherwise STOP and ask the controller; never start or recreate either.
  - Run `docker exec proact-test-postgres createdb -U postgres proact_p8_test` (skip if it exists) and create `<scratch>`.
- [ ] **Step 4: Start delta.**
  - Unit: `npx jest src/intake src/periods src/domain/actuals src/valuation src/domain/valuation src/reconciliation src/calendar src/config --selectProjects unit` (chunks).
  - Integration: `INT` over the specs this plan edits or deletes, in chunks of three or four: `legacy-intake-off`, `intake-*`, `mqtt-*`, `pi-*`, `connections-feed`, `integration-console`, `periods-adjustments`, `periods-scope`, `restatement-source-status`, `source-*`, `typed-attribute-mapping`, `external-report-source-figures`, `approval-inbox`, `actuals-role-scope`, `security-limits`, `signals-crosswalk`, `write-access*`, `route-guard-coverage`, `api-contract`, `migrations`, `valuation*`, `sites-v2`, `calendars-api`.
  - Frontend: `npx vitest run src/features/integration-console src/features/master-data src/features/approvals src/api/v2`.
  - Record under "P8 start", verbatim, every failure not already in the green-start list or a P1–P7 delta.
- [ ] **Step 5: Engine versions.** Read and record `ACCOUNTING_ENGINE_VERSION`, `KPI_ENGINE_VERSION`, `VALUATION_ENGINE_VERSION`, `ACTUALS_ENGINE_VERSION`.
- [ ] **Step 6: Inventory.**
  - Run each pattern of Tasks 8.1a–8.1d's hygiene `it`s with `grep -rlnE` over `server/pro-act-backend/src`, `src`, `e2e`, `server/pro-act-backend/scripts` and `server/pro-act-backend/test`. Record file counts: they are non-zero now and must be zero after 8.1d.
  - Record every path of this plan's Files lists that P1–P7 moved, by its new path.
  - Record P3's real paths for `legacy-intake.ts`, the capabilities controller and the gateway folder.
  - Record which seeders P4 4.11a already switched to the gateway profile.
- [ ] **Step 7: Write `p8-delete-facts.sql`** grouped by tenant code. Wherever a query needs a column that a P1–P7 migration added, read it from the newest throwaway DB that still exists and say so in the output.
  - (a) row counts of every table P8 drops: `pi_open_frames`, `pi_page_manifests`, `pi_sync_job_links`, `pi_connections`, `pi_sync_watermarks`, `pi_sync_jobs`, `external_production_reports`, `source_status_mappings` (by `state`), `attribute_mapping_versions`, `source_mappings`, `source_hierarchy_mappings`, `pi_mappings`, `af_bindings`;
  - (b) `integration_connections` by `source_type`, `is_active` and `endpoint_config->'payloadProfile'->>'kind'`;
  - (c) signals per connection `source_type`;
  - (d) `accounting_policies` of kind `source_authority` that are approved and in force, with `body->>'primarySource'`, `body->'fallback'->>'source'` and hierarchy entry sources outside `('mqtt','manual')`;
  - (e) `actuals_jobs` by `kind` and `state`;
  - (f) `loss_line_valuations` and `approved_loss_line_valuations` with `reason IN ('fx_rate_missing','fx_rate_provisional','fx_average_not_representative')`, and the rows that 8.2a loses: `native = false`, `provisional = true`, `jsonb_array_length(fx_rate_ids) > 0`, plus the same for both totals tables (`fx_missing_lines > 0`, `native_amount <> amount`);
  - (g) `valuation_basis` bodies that still hold `fxPolicy`, `fxRateType`, `fxDateRule`, `fxAverageMaxDeviation` or `currency`;
  - (h) `event_review_items` of kind `declared_window_mismatch` by `state`;
  - (i) `oee_policy` (and any policy kind that carries it) versions whose body has `transitionAllowanceInPlan = 'planned'`, with `approved_at IS NOT NULL`;
  - (j) stored branding (the `app_settings` row `export-brand.ts` reads) per tenant, logo present yes / no;
  - (k) tenants without a default site;
  - (l) `raw_observations` of the last 30 days whose connection's profile kind is one P8 removes;
  - (m) `sites` (`timezone`, `timezone_fallback`, `operational_day_start`) and `calendar_versions.timezone` that differ from the tenant zone;
  - (n) users `test@example.com` and `%@acme.com` (for 8.3b).
- [ ] **Step 8: Run read-only** from `server/pro-act-backend`:
  ```bash
  docker exec -e PGOPTIONS="-c default_transaction_read_only=on" -i proact-postgres psql -U postgres -d proact -v ON_ERROR_STOP=1 < scripts/foundation/p8-delete-facts.sql > ../../docs/foundation/p8-delete-facts-2026-11-30.txt
  ```
  If `proact-postgres` is down, ask the owner before starting it.
- [ ] **Step 9: STOP conditions.** Report and wait for the owner when:
  - (k) ≠ 0 (D-P8-10);
  - (d) lists an approved version in force whose primary is `pi_counter`, `pi_rate` or `external_report` with no `mqtt` / `manual` fallback, for a unit with periods not yet approved. Those days would show actuals missing after 8.1a / 8.1b.
  Otherwise record in the phase log:
  - the counts;
  - the decisions they settle (8.2b labels, 8.2d conditions, D-P8-8 branding);
  - the stated data loss per table.
- [ ] **Step 10: Commit** `git add server/pro-act-backend/scripts/foundation/p8-delete-facts.sql docs/foundation/p8-delete-facts-2026-11-30.txt docs/foundation/08_PHASE_LOG.md && git commit -m "docs(foundation/p8): start check and read-only deletion facts (8.0)"`.

### Task 8.1a: The PI connector is deleted (I14 moot)

**Files:**
- Delete (backend):
  - `src/integration/` (everything P3 3.1 did not move: `pi/` 39 files, `pi-web-api.adapter.ts`, `pi-envelope.ts`, `pi-event-mapper.ts`, `pi-intake-bridge.ts`, `pi-interval.handler.ts`, `integration.module.ts`);
  - `src/pi-sync-job/`, `src/pi-proxy/`, `src/pi-connection/`, `src/pi-sync-watermark/`;
  - `src/intake/jobs/job-runner.service.ts`, `job-runner.job.ts` (the pull runner: I14);
  - `src/config/legacy-env.ts` and `src/config/legacy-env-readers.ts` (P6.6 emptied the other entries; if one is left, STOP);
  - `test/simulators/pi-web-api/`;
  - `test/integration/pi-*.int-spec.ts`, `intake-pi-pipeline.int-spec.ts`;
  - `test/integration/support/fake-pi-server.ts`, `pi-certification.ts`, `pi-signal-world.ts`.
- Modify (backend):
  - `src/app.module.ts:28,32,85,91` and `src/worker.module.ts` (P3's `...legacyIntakeModules()` goes);
  - P3's `src/intake/legacy-intake.ts`: delete `legacyIntakeModules` and `assertSourceTypeOn`, and its one call in `integration-connection.service.ts` `assertValidConfig`;
  - `src/intake/intake.module.ts:19-20,60-61,74`;
  - `src/intake/adapters/adapter.interface.ts:108-111` (`sample?`);
  - `src/intake/connections/integration-connection.service.ts:182-188` (`sample`);
  - `src/v2/intake/connections-v2.controller.ts:170-205` (`GET :id/sample`) and its DTO;
  - the connection create / patch DTO (`sourceType: @IsIn(WRITABLE_SOURCE_TYPES)`);
  - `src/intake/entities/integration-connection.entity.ts`: the enum keeps `pi_web_api` with the comment "history only (P8)", and `WRITABLE_SOURCE_TYPES` is added;
  - `src/periods/actuals-inputs.loader.ts:379-390` (`sourceOf`: no `pi_web_api` branch);
  - `src/domain/actuals/period/period-actuals.types.ts` (`WRITABLE_ACTUALS_SOURCES`);
  - `src/v2/source-authority/source-authority-v2.dto.ts`, `src/periods/measurement-hierarchy-body.ts:22-23` (write list only);
  - `src/periods/actuals-runner.service.ts` (engine bump);
  - `src/config/schema/intake.config.ts:14,19` (`INTAKE_READ_TIMEOUT_MS`, `INTAKE_MAX_RETRIES`: only the deleted runner read them; `INTAKE_LEASE_SECONDS` stays for the host);
  - `src/config/config-hygiene.spec.ts` (no allowlist);
  - `src/common/scheduling/scheduler.module.spec.ts`, `src/common/security/route-guard-inventory.spec.ts`, `src/v2/openapi-v2.spec.ts`;
  - `src/common/security/egress-allowlist.ts:5-6` (doc examples without PI);
  - rewrite the PI cases of `test/integration/intake-api`, `intake-replay`, `intake-jobs`, `integration-console`, `security-limits`, `signals-crosswalk`, `actuals-role-scope`, `m1-vertical-slice`, `source-event-rules`, `source-quantity-unit` on a gateway connection (P3 `GatewayWorld`), or delete a case whose feature is PI-only; each kept route keeps a passing test (D-P8-1);
  - `scripts/deploy/extract/table-plan.ts:1-6` (doc comment without `pi_connections`).
- Modify (infra):
  - `.env.example:67`, `deploy/.env.example:65` (`PI_SERVER`), and `INTAKE_READ_TIMEOUT_MS` / `INTAKE_MAX_RETRIES` lines if present;
  - `docker-compose.yml:253`, `deploy/docker-compose.forge.yml:74-75`;
  - `docker/nginx/default.conf.template:2,21,70-76` (`/piwebapi` location), `Dockerfile:34-36`;
  - `vite.config.ts:38-46` (dev proxy);
  - `scripts/hdpe-ui-test-stack.ps1` (its `PI_SERVER` lines).
- Delete / modify (frontend):
  - delete `src/features/integration-console/connections/pi-connection-fields.tsx`, `source-type-picker.tsx`, `discovery/` (3), `jobs/job-create-form.tsx`, `jobs/jobs-panel.tsx`, `model/job-presets.ts`, `model/discovery.ts`, and the PI-only parts of `connections/connection-detail.tsx`, `connection-wizard.tsx`, `model/source-types.ts`, `hooks/use-source-scope.ts`;
  - `src/api/v2/queries/integration-connections.ts`, `src/api/v2/types/integrations.ts` (sample hooks and types);
  - a stored `pi_web_api` row shows "PI Web API — no longer supported. Traverse Forge reads the MQTT gateway only." in the list cell and the page band, read-only.
  - `src/features/ux-kit/labels/integration-labels.ts:33` keeps its label (stored rows).
- e2e:
  - delete `e2e/personas/integration-02-pi-ux06.spec.ts`;
  - edit `e2e/personas/engineer-refusals.spec.ts` (`PI_SERVER`), `integration-01-access.spec.ts`, `e2e/personas/support/integration-world.ts`, `e2e/test-utils/integration-world.ts` (PI helpers).
- Create: `src/database/migrations/1795500000000-DropPiTables.ts` and the three shared hygiene specs.
- Modify: `openapi/v2.json`, `src/api/v2/schema.d.ts`.

**Interfaces:**
- Produces:
  - `WRITABLE_SOURCE_TYPES = ['mqtt'] as const` (`integration-connection.entity.ts`);
  - `WRITABLE_ACTUALS_SOURCES = ['mqtt', 'manual'] as const` (`period-actuals.types.ts`).
- `ACTUALS_SOURCES` and `parseSourceAuthority` are unchanged (stored bodies).
- `sourceOf(connectionType, semanticType)` returns the type for `mqtt` / `kafka` and `null` otherwise.
- `DropPiTables1795500000000` drops `pi_sync_job_links`, `pi_page_manifests`, `pi_open_frames`, `pi_sync_watermarks`, `pi_sync_jobs`, `pi_connections` (FK order). `down` recreates them empty.
- The three shared hygiene specs (later tasks add their `it`s).

- [ ] **Step 1: Write the failing tests**

```ts
// src/intake/legacy-intake-removed.spec.ts
it('the scan is not empty', () => expect(sourceFiles()).toContain('src/main.ts'));
it('no PI connector code is left (8.1a; I14 moot)', () => {
  expect(grepSources(/from '[./]*(integration|pi-sync-job|pi-proxy|pi-connection|pi-sync-watermark)\/|PiWebApi|legacyEnvInt|legacyIntakeModules|assertSourceTypeOn|JobRunnerService|INTAKE_READ_TIMEOUT_MS|INTAKE_MAX_RETRIES/,
    { except: ['src/database/migrations/'] })).toEqual([]);
});
// src/domain/actuals/period/authority.spec.ts (review focus 2; STORED = a stored body built with the spec's helpers)
it('a stored primary pi_counter with an MQTT fallback on primary_missing uses MQTT (8.1a)', () => {
  const policy = parseSourceAuthority({ ...STORED, primarySource: 'pi_counter', fallback: { conditions: ['primary_missing'], source: 'mqtt' } });
  expect(selectAuthority(policy, { candidates: { mqtt: mqttCandidate('336') }, ambiguous: [] }, DAY_SHIFT)).toMatchObject({ role: 'fallback', selected: { source: 'mqtt' } });
});
it('a stored primary pi_rate without a fallback selects nothing and does not throw', () => {
  expect(selectAuthority(parseSourceAuthority({ ...STORED, primarySource: 'pi_rate', fallback: null }), { candidates: {}, ambiguous: [] }, DAY_SHIFT).selected).toBeNull();
});
// test/integration/legacy-intake-removed.int-spec.ts (review focus 1 and 3)
it('PI is gone: 400 on create, a stored PI row still lists, /sample is 404', async () => {
  await env.post('connections', { sourceType: 'pi_web_api', displayName: 'Marun PI', endpointConfig: {} }).expect(400);
  const id = await insertStoredConnection(world, { sourceType: 'pi_web_api', isActive: false });   // raw INSERT, as a pre-P8 row
  expect((await env.get('connections').expect(200)).body.items.map((c: { id: string }) => c.id)).toContain(id);
  await env.get(`connections/${id}`).expect(200);
  await env.get(`connections/${id}/sample`).expect(404);
});
it('a new source-authority version naming pi_counter is 400', async () => { /* POST the 8.0 HDPE body with primarySource 'pi_counter' → 400 on primarySource */ });
it('DropPiTables: tables gone; down recreates them empty with the captured columns', async () => {
  expect(await tableExists('pi_sync_jobs')).toBe(false);
  await revertThrough(harness, 'DropPiTables1795500000000');
  expect(await columnsOf('pi_sync_jobs')).toEqual(PI_SYNC_JOBS_COLUMNS);   // from Step 3's DDL
  expect(await rowCount('pi_sync_jobs')).toBe(0);
  await harness.runMigrations();
});
```

Frontend:
- `legacy-intake-removed.test.ts`: `offenders([/pi-connection-fields|integration-console\/discovery\/|job-create-form|source-type-picker|useConnectionSample|piwebapi/i])` → `[]`.
- Flows test: "New connection" opens the gateway form directly. A stored `pi_web_api` row reads "PI Web API — no longer supported" and offers no edit.

- [ ] **Step 2: Run** `npx jest src/intake/legacy-intake-removed.spec.ts src/domain/actuals/period/authority.spec.ts --selectProjects unit` and `INT test/integration/legacy-intake-removed.int-spec.ts`. Expect FAIL (the two stored-body cases may pass: they pin behaviour that must survive).
- [ ] **Step 3: Capture the DDL.**
  - After any `INT` run, the harness schema sits in `proact_p8_test`. Run `docker exec proact-test-postgres pg_dump -U postgres -d proact_p8_test --schema-only -t pi_sync_job_links -t pi_page_manifests -t pi_open_frames -t pi_sync_watermarks -t pi_sync_jobs -t pi_connections > <scratch>/pi-tables.sql`.
  - `down` keeps the `CREATE TABLE`, `ALTER TABLE … ADD CONSTRAINT`, `CREATE INDEX`, `ENABLE / FORCE ROW LEVEL SECURITY`, `CREATE POLICY` and `GRANT` statements; drop `SET` and `OWNER TO`.
  - The doc comment states: "Drops the PI connector's tables (owner decision 13). down restores the empty structure; their rows (8.0: <counts>) are lost."
- [ ] **Step 4: Implement** the deletions and edits. Bump `ACTUALS_ENGINE_VERSION`, with the comment "PI signal sources removed (P8 8.1a)". Then run `npx tsc --noEmit -p tsconfig.json` and sort each compile error:
  - a deleted importer: it goes;
  - an importer that 8.1b–8.1d delete and that serves only PI: delete it now;
  - a keep-set importer of a deleted symbol: STOP and report.
- [ ] **Step 5: Run.**
  - `npx jest src/intake src/config src/periods src/domain/actuals src/common src/v2/intake src/v2/source-authority --selectProjects unit` (chunks).
  - `INT test/integration/legacy-intake-removed.int-spec.ts test/integration/migrations.int-spec.ts test/integration/api-contract.int-spec.ts test/integration/route-guard-coverage.int-spec.ts`, then the rewritten specs of Files in chunks of three.
  - Backend lint (no `--fix`) on the touched files.
  - Expect PASS.
- [ ] **Step 6: Contract and frontend.**
  - `npm run openapi:v2:update`; root `npm run api:types`.
  - The OpenAPI operation diff gives `removed: ["GET /v2/connections/{id}/sample"]` and `added: []` (plus any PI-only operation 8.0 Step 6 found; list it).
  - Edit the frontend. `npx vitest run src/features/integration-console src/api/v2`, then `npm run typecheck` and `npm run lint`. Expect PASS.
- [ ] **Step 7: Commit** `git commit -m "feat(foundation/p8): delete the PI connector, its pull jobs, proxy and tables (8.1a, I14 moot) — contract change"`.

### Task 8.1b: External reports, their CSV import and source status rules are deleted (I17 moot)

**Files:**
- Delete:
  - `src/periods/external-reports.service.ts` (385 lines) + spec, `src/periods/entities/external-production-report.entity.ts`;
  - `src/domain/actuals/period/external-report.ts`, `external-line-candidate.ts` (+ specs);
  - `src/v2/periods/external-reports-v2.controller.ts`, `external-report-list-query.dto.ts`;
  - `src/periods/source-status-mappings.service.ts` + spec, `src/periods/entities/source-status-mapping.entity.ts`, `src/v2/close/source-status-mappings-v2.controller.ts`;
  - `src/v2/approvals/source-status-pending.spec.ts`;
  - `test/integration/external-report-source-figures.int-spec.ts`, `source-status-retire.int-spec.ts`.
- Modify (backend):
  - `src/periods/actuals-jobs.service.ts:46,57,98-111,237-240`: no import job, no `ExternalReportsService`;
  - `src/periods/entities/actuals-job.entity.ts:5,19-20`: `ACTUALS_JOB_KINDS` keeps `report_import` with "history only (P8): never created"; `csv?` removed;
  - `src/v2/periods/actuals-jobs-v2.controller.ts:25` (summary);
  - `src/periods/actuals-inputs.loader.ts:333-346` and the `reportLines` input;
  - `src/periods/period-actuals.compute.ts:6,93-94` (I17);
  - `src/v2/periods/period-v2.dto.ts:304`, `period-v2.view.ts` (report fields);
  - `src/periods/periods.module.ts:21,60,80`, `src/v2/close/close-v2.module.ts`, `src/v2/v2.module.ts:152,325`;
  - `src/v2/approvals/approval-workflows.ts:148-157`, `approval-outcomes.ts:176`, `approval-decided-states.spec.ts:157`, `changes/workflow-changes.ts`;
  - `src/v2/close/close-roles.ts` (`STATUS_MAPPING_AUTHORS`, `SOURCE_OWNERS` if no reader is left);
  - P6's `1970-01-01` hygiene exception for `source-status-mappings.service.ts`;
  - `src/periods/actuals-runner.service.ts` (engine bump);
  - `scripts/deploy/extract/table-plan.ts:74` (`source_status_mappings`) and `table-plan.spec.ts`;
  - rewrite: `test/integration/restatement-source-status.int-spec.ts` keeps its restatement-delta and posting-date cases and loses the status-mapping cases; `periods-adjustments`, `periods-scope`, `actuals-role-scope` lose their external-report cases; `approval-inbox` replaces its `source-status` case with the 400 case.
- Delete / modify (frontend):
  - delete `src/features/integration-console/status-mappings/` (11), `src/api/v2/queries/external-reports.ts`, `status-mappings.ts`, `src/api/v2/types/external-reports.ts`, `status-mappings.ts`;
  - `src/app/routes/integration.tsx`: `/connectivity/source-status` becomes `<Navigate to="/connectivity" replace />`, and `STATUS_RULES` goes;
  - `src/features/integration-console/paths.ts:7`;
  - the `source-status` entries in every file `grep -rln "source-status\|sourceStatus" src/features/approvals src/lib --include=*.ts --include=*.tsx` lists (at HEAD among them `approval-kinds.ts`, `model/detail-help.ts`, `model/state-look.ts`, `model/workspace-links.ts`, `use-approval-record.ts`);
  - `src/features/auth/server-role-sets.ts:89-90` and its test;
  - `src/api/v2/queries/invalidation.ts`, `query-keys.ts`, `stale-times.ts` (their entries);
  - `src/features/plan-dashboard/model/stale-reason.ts:20` keeps `report_import` (stored stale reasons).
- e2e: delete `e2e/personas/integration-06-mappings-reports.spec.ts` (reports and mappings; mappings go in 8.1d).
- Create: `src/database/migrations/1795500100000-DropExternalReports.ts`.
- Modify: the three shared hygiene specs, `openapi/v2.json`, `src/api/v2/schema.d.ts`.

**Interfaces:**
- Produces: `DropExternalReports1795500100000`.
  - `up`: `UPDATE "actuals_jobs" SET "state" = 'failed', "error_code" = 'REPORT_IMPORT_REMOVED', "error_message" = 'External report import was removed (Phase 8)', "finished_at" = now(), "lease_owner" = NULL, "lease_expiry" = NULL WHERE "kind" = 'report_import' AND "state" IN ('queued','running')`; then drop `external_production_reports` and `source_status_mappings`.
  - `down`: recreates both tables empty (captured DDL, the `IDX_approval_inbox_source_status_mappings` index included). Failed jobs stay failed (stated).
- The candidate set of a slice (`period-actuals.compute.ts`) has no `external_report` key.

- [ ] **Step 1: Write the failing tests**

```ts
// legacy-intake-removed.spec.ts
it('no external-report, CSV import or source-status-rule code is left (8.1b; I17 moot)', () => {
  expect(grepSources(/ExternalReport|external-report|externalLineCandidate|importCsv|reportsFromCsv|SourceStatusMapping|source_status_mappings|IMPORT_SOURCE/,
    { except: ['src/database/migrations/'] })).toEqual([]);
});
// period-actuals.compute.spec.ts
it('a slice gets no external_report candidate: report lines are no longer an input (I17 moot)', () => {
  expect(Object.keys(candidatesFor(hd5502DaySlice(), inputsWithOutputs()).candidates)).not.toContain('external_report');
});
// authority.spec.ts (review focus 2)
it('a stored primary external_report without a fallback selects nothing (8.1b)', () => { /* as the pi_rate case, primarySource 'external_report' */ });
// legacy-intake-removed.int-spec.ts (review focus 3)
it('external reports, their import and source status rules are gone', async () => {
  await env.get('external-production-reports').expect(404);
  await env.post('external-production-reports/import', { csv: 'externalReportId,externalRevision\n' }).expect(404);
  await env.get('source-status-mappings').expect(404);
  await env.get('approval-inbox?kind=source-status', env.manager).expect(400);
});
it('DropExternalReports fails a queued report import; down recreates both tables empty', async () => {
  await revertThrough(harness, 'DropExternalReports1795500100000');
  const job = await insertActualsJob(world, { kind: 'report_import', state: 'queued' });
  await harness.runMigrations();
  expect(await jobRow(job.id)).toMatchObject({ state: 'failed', error_code: 'REPORT_IMPORT_REMOVED' });
  expect([await tableExists('external_production_reports'), await tableExists('source_status_mappings')]).toEqual([false, false]);
});
```

Frontend:
- Rendering the router at `/connectivity/source-status` lands on `/connectivity`.
- `mount('/approvals?kind=source-status')` sends no `kind`, and the Workflow select has no "Source status rules" option.
- `offenders([/status-mappings\/|useExternalReports|useStatusMappings/])` → `[]`.

- [ ] **Step 2: Run** the unit and `INT` specs above. Expect FAIL.
- [ ] **Step 3: Capture the DDL** of the two tables (as 8.1a Step 3). The doc comment states the loss (8.0 counts (a), (e)).
- [ ] **Step 4: Implement.** Bump `ACTUALS_ENGINE_VERSION`, with the comment "external-report candidate removed (P8 8.1b, I17 moot)". Run `npx tsc --noEmit -p tsconfig.json`.
- [ ] **Step 5: Run.**
  - `npx jest src/periods src/domain/actuals src/v2/periods src/v2/close src/v2/approvals --selectProjects unit` and `npx jest test/fixtures/period-actuals.spec.ts --selectProjects fixtures`.
  - `INT` over `legacy-intake-removed`, `migrations`, `approval-inbox`, `restatement-source-status`, `periods-adjustments`, `periods-scope`, `actuals-role-scope`, `periods-actuals`, `write-access-coverage`, `route-guard-coverage`.
  - Expect PASS.
- [ ] **Step 6: Contract and frontend.**
  - Regenerate. The operation diff `removed` equals the eight operations of the contract row and `added` is `[]`.
  - `npx vitest run src/features/integration-console src/features/approvals src/features/auth src/features/plan-dashboard src/api/v2`, then `npm run typecheck` and `npm run lint`.
- [ ] **Step 7: Commit** `git commit -m "feat(foundation/p8): delete external reports, their CSV import and source status rules (8.1b, I17 moot) — contract change"`.

### Task 8.1c: The contract-v1 MQTT profile kinds are deleted

**Files:**
- Delete (backend), each only once `tsc` shows that no kept file imports it; a needed symbol moves into `src/intake/adapters/mqtt/gateway/` first and is named in the commit message:
  - `src/intake/adapters/mqtt/profiles/{availability,interval-event,measurement,state,feeds}.decoder.ts` and the legacy cases of `profiles.spec.ts`, `decode-stages.spec.ts`, `decode-spec-support.ts`;
  - `feeds/` (5 files);
  - `handlers/{mqtt-pla-feed.handler,mqtt-downtime-feed.handler,mqtt-interval-event.handler,mqtt-state.handler,mqtt-frame,pla-declared-figures}.ts` (+ specs);
  - `contracts/` (3 TS files) and `server/pro-act-backend/contracts/mqtt/*.v1.schema.json` (4). The gateway schemas under `contracts/mqtt/1.0/` stay. If the gateway imports `RFC3339_PATTERN` from `contracts/mqtt-message-schemas.ts`, move it to `gateway/contract/rfc3339.ts`;
  - `topic-template.ts`, `value-maps.ts`, `identity.ts`, `quality-decoder.ts`, `duplicate-feed.ts`, `message-fields.ts`, `mqtt-decode.example.ts`, `mqtt-config.example.ts`;
  - the legacy `values.sample` path of `src/signals/measurement.handler.ts`. Delete the handler if nothing else is left: the gateway's `MeasurementBatchHandler` stores samples;
  - `test/integration/mqtt-feeds.int-spec.ts`.
- Modify (backend):
  - `payload-profile.ts:16-20` (`PAYLOAD_PROFILE_KINDS = ['gateway'] as const`; P3's `LEGACY_PROFILE_KINDS` and flag check go);
  - `profiles/index.ts` (gateway only), `mqtt-config.ts` (legacy defaults), `mqtt-adapter.module.ts` (legacy handlers);
  - `host/mqtt-subscriber-host.ts`, `host/subscription-health.ts` (parked reason `profile_kind_removed` replaces P3's `legacy_profile_switched_off`), `host/feed-status.ts` (label);
  - `src/v2/intake/mqtt-preview-v2.service.ts`;
  - rewrite on a gateway connection (P3 fixtures, `contractSample(n)`, `TOPIC`): `test/integration/support/mqtt-subscriber-world.ts` (fix its `stop()` teardown at `:103` while there, P3 ledger), `mqtt-subscriber-lifecycle`, `-redelivery`, `-burst`, `-e2e`, `mqtt-state-signal`, `mqtt-adapter`, `connections-feed`.
- Scripts:
  - delete `scripts/mqtt/` (5) and `scripts/demo-mqtt/` with the npm scripts `mqtt:sim` and `db:seed-demo-mqtt` (`server/pro-act-backend/package.json:49,56`);
  - switch the legacy step of `scripts/marun-train/train-catalog-setup.ts:97` (`kind: 'measurement_json'`), `scripts/demo-showcase/seed-integration.ts` and `seed-hdpe-telemetry.ts` to `HDPE_GATEWAY_PROFILE`'s shape, or drop it (verify only, where 8.0 Step 6 found P4 4.11a already did);
  - `scripts/marun-train/train-catalog-setup.spec.ts` (if present) asserts the gateway kind.
- Frontend: delete what `offenders` lists under `src/features/integration-console/mqtt/` that only the removed kinds used (P3 3.10 removed the wizard parts). Parked label: "Parked: this message profile is no longer supported. Re-save the connection as a gateway connection."
- e2e: `e2e/personas/integration-03-mqtt-wizard.spec.ts`, `integration-04-mqtt-subscription.spec.ts`, `e2e/mqtt-console.spec.ts`, `integration-console-ux06.spec.ts`, `downtime-mqtt-journey.spec.ts`, `hdpe-route-surface.spec.ts`, `e2e/personas/manager-5-users-mqtt.spec.ts`, `hdpe-operational-governance.spec.ts`. Switch to the gateway form and the 06 contract samples, or delete the legacy-only cases. P3 3.10 changed the wizard but no e2e.
- No migration (D-P8-3: stored connections stay).

**Interfaces:**
- Produces:
  - `PAYLOAD_PROFILE_KINDS = ['gateway'] as const`;
  - `validatePayloadProfile(profile, topics)` returns `['payloadProfile.kind: PROFILE_KIND_REMOVED (<kind>)']` for any other stored or sent kind;
  - parked reason `'profile_kind_removed'` (union in `subscription-health.ts`).

- [ ] **Step 1: Write the failing tests**

```ts
// payload-profile.spec.ts
it('only the gateway kind is valid; a removed kind is named in the problem', () => {
  expect(validatePayloadProfile({ kind: 'feeds', feeds: [] }, [])).toEqual(['payloadProfile.kind: PROFILE_KIND_REMOVED (feeds)']);
  expect(validatePayloadProfile(HDPE_GATEWAY_PROFILE, ['proact/marun/hdpe/#'])).toEqual([]);
});
// legacy-intake-removed.spec.ts
it('no contract-v1 profile code is left (8.1c)', () => {
  expect(grepSources(/interval_event_json|measurement_json|state_json|kind === 'feeds'|feeds\.decoder|MqttPlaFeedHandler|MqttDowntimeFeedHandler|MqttIntervalEventHandler|MqttStateHandler|\.v1\.schema|LEGACY_PROFILE_KINDS|legacy_profile_switched_off/,
    { except: ['src/database/migrations/'] })).toEqual([]);
});
// legacy-intake-removed.int-spec.ts (review focus 1 and 5)
it('a stored feeds-profile connection is parked profile_kind_removed; list and page answer 200', async () => {
  const id = await insertStoredConnection(world, { sourceType: 'mqtt', isActive: true, endpointConfig: LEGACY_FEEDS_CONFIG });
  await hostTick(env);                               // one subscriber-host reconcile pass
  expect((await env.get(`connections/${id}`).expect(200)).body).toMatchObject({ /* parked reason field of P3's view */ });
  expect(await subscriptionAttempts(id)).toBe(0);
});
it('a replayed raw row that only a removed handler read is quarantined once as no_handler', async () => {
  const raw = await insertRawObservation(world, gatewayConnId, LEGACY_INTERVAL_ENVELOPE);   // kind interval_event, no sourceControls.mqtt.messageType
  await env.post(`connections/${gatewayConnId}/replays`, { from: '2026-11-03T02:30:00Z', to: '2026-11-03T14:30:00Z' }).expect(202);
  await drainReplay(env);
  expect(await exceptionsFor(raw.id)).toEqual([expect.objectContaining({ errorCode: 'no_handler' })]);
  expect(await eventsFromRaw(raw.id)).toEqual([]);
});
```

Frontend: a parked legacy connection shows the parked label and an "Edit as gateway connection" link.

- [ ] **Step 2: Run** the unit and `INT` specs. Expect FAIL.
- [ ] **Step 3: Implement.** Delete in the listed order, then run `npx tsc --noEmit -p tsconfig.json` after each group. Engine versions: none (intake, not calculation).
- [ ] **Step 4: Run** with `proact-mqtt-test` up.
  - `npx jest src/intake src/signals --selectProjects unit`.
  - `INT` over `legacy-intake-removed`, `mqtt-gateway-*`, `mqtt-subscriber-*`, `mqtt-state-signal`, `mqtt-adapter`, `connections-feed`, `raw-retention`, `migrations` in chunks of three.
  - `npx jest scripts --selectProjects unit`.
  - Expect PASS. No script runs, not even `--dry-run`.
- [ ] **Step 5: Contract and frontend.**
  - Regenerate. The operation diff shows no path change, only the profile description.
  - `npx vitest run src/features/integration-console src/api/v2`, then root `npm run typecheck` (includes `e2e/`) and `npm run lint`.
- [ ] **Step 6: Commit** `git commit -m "feat(foundation/p8): delete the contract-v1 MQTT profile kinds, their handlers, simulator and demo seeder (8.1c) — contract change"`.

### Task 8.1d: Attribute, source and hierarchy mappings are deleted; the legacy-intake flag goes

**Files:**
- Create: `src/intake/events/code-diagnostic.ts`. It holds the `MappingDiagnostic` type and `diagnostic()`, moved verbatim from `src/attribute-mapping/attribute-conversion.ts`. `master-data-code-resolver.service.ts` (`:4-7` at HEAD, now under `src/intake/events/`) imports them from there.
- Delete (backend):
  - `src/attribute-mapping/` (11), `src/v2/attribute-mappings/` (4), `contracts/event-field-catalog.json` (if only the catalog reads it);
  - `src/source-mapping/` (9), `src/v2/source-mappings/` (4), `src/hierarchy-mapping/` (7; v1 `hierarchy-mappings`), `src/pi-mapping/`, `src/af-binding/`;
  - `src/intake/events/frame-ingest.service.ts` + spec, and `frame-types.ts` and `unresolved-reason.ts` if no kept importer is left;
  - P3's `src/intake/legacy-intake.ts`, `legacy-intake.guard.ts`, `legacy-intake.spec.ts`, `test/integration/legacy-intake-off.int-spec.ts`;
  - `test/integration/typed-attribute-mapping.int-spec.ts`, `source-mapping.int-spec.ts`.
- Modify (backend):
  - `src/config/schema/intake.config.ts` (`LEGACY_INTAKE_ENABLED`), `.env.example`, `docker-compose.yml` (pass-through);
  - `src/app.module.ts:33,92`, `src/v2/v2.module.ts`, `src/intake/events/intake-events.module.ts`, `src/intake/adapters/mqtt/mqtt-adapter.module.ts`;
  - P3's `src/v2/intake/intake-capabilities-v2.view.ts` (`legacyIntakeEnabled`);
  - `test/integration/support/route-allowlists.ts:27,35` (`AttributeMappingsV2Controller.preview`, `SourceMappingsV2Controller.preview`);
  - `src/common/security/route-guard-inventory.spec.ts`, `src/v2/openapi-v2.spec.ts`;
  - `scripts/deploy/extract/table-plan.ts:72,75,76` and `.spec.ts`;
  - the flag lines (`process.env.LEGACY_INTAKE_ENABLED = 'true'; resetAppConfigForTests();`) are gone from every remaining spec: `grep -rln "LEGACY_INTAKE_ENABLED" test` returns nothing.
- Delete / modify (frontend):
  - delete `src/features/integration-console/mapping/` (11), `pages/source-mapping-editor-page.tsx`, `hooks/use-mapping-draft.ts`, `use-mapping-targets.ts`, `model/mapping-draft.ts`, `mapping-form.ts`;
  - delete the mapping parts of `src/api/v2/queries/integration-mappings.ts` and `types/integration-mappings.ts` (keep the signal parts: the historian imports `SignalView`);
  - delete `src/features/master-data/api/use-source-mappings.ts`, `components/source-mappings-section.tsx`, and its use in `record-extras.tsx` and the unit and asset pages;
  - `console/console-tabs.ts` ("Source mappings" tab);
  - `src/app/routes/integration.tsx`: `/connectivity/mappings/new` and `/connectivity/mappings/:mappingId` become `<Navigate to="/connectivity" replace />`;
  - P3's `src/api/v2/queries/intake-capabilities.ts` callers (no `legacyIntakeEnabled` branch).
- e2e: delete `e2e/personas/masterdata-5-hierarchy-mapping.spec.ts`.
- Create: `src/database/migrations/1795500200000-DropMappingTables.ts`.
- Modify: the shared hygiene specs, `src/config/app-config.spec.ts`, `openapi/v2.json`, `src/api/v2/schema.d.ts`.

**Interfaces:**
- Produces:
  - `src/intake/events/code-diagnostic.ts`: `interface MappingDiagnostic` and `diagnostic(…)`, same signatures as today;
  - `DropMappingTables1795500200000` drops `attribute_mapping_versions`, `source_mappings`, `source_hierarchy_mappings`, `pi_mappings`, `af_bindings`; `down` recreates them empty;
  - `IntakeCapabilitiesV2View` without `legacyIntakeEnabled`.

- [ ] **Step 1: Write the failing tests**

```ts
// legacy-intake-removed.spec.ts
it('no mapping module and no legacy-intake flag is left (8.1d)', () => {
  expect(grepSources(/attribute-mapping|AttributeMapping|source-mapping\/|SourceMapping|hierarchy-mapping|HierarchyMapping|pi-mapping|af-binding|FrameIngestService|LEGACY_INTAKE_ENABLED|legacyIntake|LegacyIntakeGuard|LEGACY_INTAKE_OFF/,
    { except: ['src/database/migrations/'] })).toEqual([]);
});
// src/config/app-config.spec.ts (removed keys)
it('an .env that still sets a removed key starts', () => {
  expect(() => loadAppConfig({ ...VALID_ENV, LEGACY_INTAKE_ENABLED: 'true', PI_BATCH_SIZE: '250', PI_SERVER: 'https://pi.plant.local', INTAKE_MAX_RETRIES: '10' })).not.toThrow();
});
// legacy-intake-removed.int-spec.ts (review focus 3)
it('mapping routes are gone and capabilities carry no legacy flag', async () => {
  for (const path of ['attribute-mappings', 'field-catalog', 'source-mappings']) await env.get(path).expect(404);
  await rawRequest(env).get('/api/hierarchy-mappings').expect(404);
  expect((await env.get('intake/capabilities').expect(200)).body).not.toHaveProperty('legacyIntakeEnabled');
});
it('DropMappingTables: the five tables are gone; down recreates them empty', async () => { /* as DropPiTables */ });
```

Frontend:
- `/connectivity/mappings/0b1d…` lands on `/connectivity`.
- The console shows no "Source mappings" tab, and the unit page no source-mapping section.
- `offenders([/integration-console\/mapping\/|source-mapping-editor|useSourceMappings|legacyIntakeEnabled/])` → `[]`.

- [ ] **Step 2: Run** the specs above. Expect FAIL.
- [ ] **Step 3: Move** `diagnostic` / `MappingDiagnostic` first, then run `npx jest src/intake/events --selectProjects unit` (it stays green).
- [ ] **Step 4: Capture the DDL** of the five tables, then implement the deletions and run `npx tsc --noEmit -p tsconfig.json`. P5 5.10's `GoodQty` rule leaves with the catalog. The gateway maps PLA quantities by schema (P3 3.3b `pla-figures.ts`), so no test of a kept feature depended on it. Confirm with `grep -rn "GoodQty" src test` → nothing.
- [ ] **Step 5: Run.**
  - `npx jest src/intake src/config src/v2 src/common --selectProjects unit` (chunks).
  - `INT` over `legacy-intake-removed`, `migrations`, `api-contract`, `route-guard-coverage`, `write-access`, `write-access-coverage`, `mqtt-gateway-codes` (P3 3.4) and `mqtt-gateway-events`.
  - `npx jest scripts/deploy --selectProjects unit`.
  - Expect PASS.
- [ ] **Step 6: Contract and frontend.**
  - Regenerate. The operation diff `removed` equals the eight v2 operations of the contract row and `added` is `[]`; the v1 removal shows in `route-guard-inventory.spec.ts`.
  - `npx vitest run src/features/integration-console src/features/master-data src/api/v2`, then `npm run typecheck` and `npm run lint`.
- [ ] **Step 7: Inventory check.** Every pattern of 8.0 Step 6 returns zero files in `server/pro-act-backend/src`, `src`, `e2e`, `server/pro-act-backend/scripts` and `server/pro-act-backend/test`, except the `except` entries of the hygiene spec. Record the counts.
- [ ] **Step 8: Commit** `git commit -m "feat(foundation/p8): delete attribute, source and hierarchy mappings and the legacy-intake flag (8.1d) — contract change"`.

### Task 8.2a: FX columns and fields dropped; reviewed content keeps its old shape for old runs (D-P2-2, D-P8-6)

**Files:**
- Create:
  - `src/database/migrations/1795500300000-DropFxColumns.ts`;
  - `src/reconciliation/reviewed-content-hash.spec.ts`, with a local builder `hdpeRevisionState(engineVersion: string): RevisionState` (one Extruder1 line: `EXTRUDER1_STOP`, 56 t × 150 USD/t = 8 400 USD, from P2's `test/fixtures/valuation/hdpe-usd.ts`).
- Modify (entities):
  - `src/valuation/entities/loss-line-valuation.entity.ts:87,102,108`;
  - `period-valuation-total.entity.ts:102,111,131`;
  - `approved-valuation-total.entity.ts:84,93,113`;
  - `src/reconciliation/entities/approved-loss-line-valuation.entity.ts:62`.
- Modify (readers, writers, views): every non-test file that `grep -rlnE "fxRateIds|fxMissingLines|fxProvisionalLines|fxProvisional|nativeAmount|\bnative\b|fx_rate_ids|fx_missing_lines|native_amount" server/pro-act-backend/src --include=*.ts` lists, except migrations. There are 30 at HEAD: `domain/valuation/*`, `valuation/*`, `reconciliation/reviewed-valuation.ts`, `exports/*`, `rca-case/approved-impact.ts`, `rca-case/triggers/approved-trigger-inputs.ts`, `auth/money/money-redaction.ts`, `v2/accounting/*`, `v2/pla-reports/*`, `v2/reports/*`.
- Modify:
  - `src/reconciliation/reviewed-valuation.ts` (the D-P8-6 gate);
  - `src/domain/valuation/valuation.types.ts` (`VALUATION_ENGINE_VERSION` minor bump, comment "FX fields and columns removed; reviewed content without FX keys from this version (P8 8.2a)"; `FX_FREE_REVIEW_FROM = VALUATION_ENGINE_VERSION`);
  - the frontend types and cells that `grep -rlnE "fxRateIds|fxMissingLines|fxProvisionalLines|fxProvisional|nativeAmount" src --include=*.ts --include=*.tsx` lists, minus `schema.d.ts`: `src/api/v2/types/{bad-actors,events,period-overview,pla-analytics,rca}.ts`, `event-hub/components/attributed-value-text.tsx`, `pla-analytics/components/{loss-table,value-flags}.tsx`, `pla-analytics/reports/loss-value-table.tsx`, `rca/bad-actors/bad-actor-cells.tsx`, and their tests and fixtures;
  - `openapi/v2.json`, `src/api/v2/schema.d.ts`;
  - P2's `src/valuation/usd-only-hygiene.spec.ts` (+ the field pattern).

**Interfaces:**
- Produces:
  - `FX_FREE_REVIEW_FROM: string` (`valuation.types.ts`);
  - `keepsFxReviewShape(engineVersion: string): boolean` (`reviewed-valuation.ts`): true when the semver is below `FX_FREE_REVIEW_FROM`, compared numerically per part;
  - `reviewedValuation(state)` keeps its signature and emits `fxPolicy`, per-line `fxRateIds` and `fxProvisionalLines` only when `keepsFxReviewShape(context.engineVersion)`.
- Values for old runs come from the frozen `valuation_context` exactly as today (`fxPolicy: 'none'`, `fxRateIds: []`), never from the dropped columns.
- `DropFxColumns1795500300000` drops `loss_line_valuations.native`, `.provisional`, `.fx_rate_ids`; `approved_loss_line_valuations.provisional`; and `period_valuation_totals` / `approved_valuation_totals` `.native_amount`, `.fx_missing_lines`, `.fx_rate_ids`.
- Its `down` re-adds them with the P2-era meaning: `native = true`, `provisional = false`, `fx_rate_ids = '[]'`, `fx_missing_lines = 0`, `native_amount = amount`. The fill runs with the approved tables' immutability triggers (names from the captured DDL, as P2 `UsdOnlyData`) disabled only inside `down`. The comment states: "exact for every row written after P2".

- [ ] **Step 1: Freeze the golden hash before any change.** Write `reviewed-content-hash.spec.ts` with `const GOLDEN = ''`. Run `npx jest src/reconciliation/reviewed-content-hash.spec.ts --selectProjects unit` on the unchanged code and paste the printed hash into `GOLDEN`. The first test then passes on today's code: it pins behaviour that must survive.

```ts
it('a run valued before Phase 8 keeps its reviewed content and hash (review focus 4)', () => {
  const state = hdpeRevisionState('2.9.0');
  expect(contentHashOf(state)).toBe(GOLDEN);
  expect(reviewedValuation(state)).toMatchObject({ fxPolicy: 'none', lines: [expect.objectContaining({ fxRateIds: [] })] });
});
it('a run valued from FX_FREE_REVIEW_FROM has no FX key in its reviewed valuation', () => {
  expect(JSON.stringify(reviewedValuation(hdpeRevisionState(FX_FREE_REVIEW_FROM)))).not.toMatch(/fxPolicy|fxRateIds|fxProvisional/);
});
it('keepsFxReviewShape compares versions numerically', () => {
  expect([keepsFxReviewShape('2.9.0'), keepsFxReviewShape('2.10.0'), keepsFxReviewShape(FX_FREE_REVIEW_FROM)]).toEqual([true, false, false]);   // assumes FX_FREE_REVIEW_FROM = '2.10.0'; use 8.0's value
});
// legacy-intake-removed.int-spec.ts (or legacy-tables-dropped.int-spec.ts once split)
it('DropFxColumns: the eight columns are gone; down restores them with USD-native values', async () => { /* columnsOf each table; revertThrough; a seeded USD row reads native true, native_amount = amount */ });
it('the period accounting view of Extruder1 Day 3 Nov has no FX field and still values 8400 USD', async () => { /* GET the period accounting view; JSON has no /fxRateIds|fxMissingLines|nativeAmount|"native"/; value '8400' */ });
```

Frontend: the value cells of the period view, loss value report and bad actors render "8,400 USD" from fixtures without the dropped fields. `offenders([/fxRateIds|fxMissingLines|fxProvisional|nativeAmount/])` → `[]`.

- [ ] **Step 2: Run** the second and third tests and the int specs. Expect FAIL.
- [ ] **Step 3: Implement**: the gate, the field removals, the entities, the migration (capture the six tables' column DDL and the trigger names first) and the engine bump. The first test must stay green: the golden hash does not move.
- [ ] **Step 4: Run.**
  - `npx jest src/domain/valuation src/valuation src/reconciliation src/exports src/rca-case src/auth src/v2/accounting src/v2/pla-reports src/v2/reports --selectProjects unit` (chunks).
  - `npx jest test/fixtures/valuation.spec.ts test/fixtures/valuation-economic.spec.ts --selectProjects fixtures`.
  - `INT` over `valuation*`, `exports*`, `rca-case-export`, `rca-portfolio`, `bad-actor-report`, `money-redaction`, `migrations`, `approval-inbox`, `legacy-intake-removed`.
  - Expect PASS.
- [ ] **Step 5: Contract and frontend.**
  - Regenerate. The operation diff is empty (field changes only); `git diff --stat openapi/v2.json` shows only removed properties.
  - `npx vitest run src/features/pla-analytics src/features/plan-dashboard src/features/event-hub src/features/rca src/features/downtime-analysis src/api/v2`, then `npm run typecheck` and `npm run lint`.
- [ ] **Step 6: Commit** `git commit -m "feat(foundation/p8): drop FX columns and fields; reviewed content of old runs unchanged (8.2a) — contract change"`.

### Task 8.2b: Currency leftovers

**Files:**
- Modify: `src/domain/rca/rca-policy.ts:30` (`COST_CURRENCIES`), `src/v2/rca/rca-actions-v2.dto.ts:43` (`CLAIM_CURRENCIES`), `src/exports/pdf/pdf-model.ts:8` (`PDF_CURRENCIES`), `src/v2/reports/bad-actor-v2.dto.ts:23`, `src/v2/reports/rca-portfolio-v2.dto.ts:23`. Each use reads `REPORTING_CURRENCIES` (P2 `src/domain/valuation/reporting-currency.ts`); the five names go.
- Modify, only when 8.0 (f) counts 0 rows with those reasons: the stored-history reason labels `fx_rate_missing`, `fx_rate_provisional` and `fx_average_not_representative`, in the backend reason union and the frontend labels. Otherwise keep them and record the count.
- Modify, only when 8.0 (g) counts 0 bodies with FX keys: the legacy-key tolerance in `parseValuationPolicy`. `assertUsdOnlyBody` and `LEGACY_BODY_KEYS` stay; they refuse those keys in new bodies.
- Delete `src/domain/valuation/fx.ts` if its exports are only same-currency pass-throughs after 8.2a: callers use the amount directly.
- Modify: `src/v2/usd-only-dto.spec.ts` (local `rejectedFields` → `test/support/dto-validation.ts`) and P2's frontend `src/features/ux-kit/format/usd-only-hygiene.test.ts` (local `offenders` → `src/test/source-scan.ts`), if P2 2.10 Step 7 did not switch them.

- [ ] **Step 1: Write the failing test** (`src/domain/valuation/reporting-currency.spec.ts`)

```ts
it('no per-module copy of the currency list is left (8.2b)', () => {
  expect(grepSources(/COST_CURRENCIES|CLAIM_CURRENCIES|PDF_CURRENCIES|BAD_ACTOR_CURRENCIES|RCA_PORTFOLIO_CURRENCIES/)).toEqual([]);
});
```

- [ ] **Step 2: Run** `npx jest src/domain/valuation/reporting-currency.spec.ts --selectProjects unit`. Expect FAIL.
- [ ] **Step 3: Implement.** No engine bump: the values are unchanged and the removed tolerance and labels are unreachable by 8.0's facts.
- [ ] **Step 4: Run.**
  - `npx jest src/domain/valuation src/domain/rca src/v2/rca src/v2/reports src/exports src/v2/usd-only-dto.spec.ts --selectProjects unit` → PASS.
  - Regenerate the contract: `git diff --exit-code server/pro-act-backend/openapi/v2.json src/api/v2/schema.d.ts` reports no change.
  - `npx vitest run src/features/ux-kit src/features/rca src/features/pla-analytics`.
  - `npm run typecheck`.
- [ ] **Step 5: Commit** `git commit -m "refactor(foundation/p8): one reporting-currency list; FX history leftovers removed where no stored row needs them (8.2b)"`.

### Task 8.2c: Duplicated time columns dropped (P1 C09)

**Files:**
- Create: `src/database/migrations/1795500400000-DropDuplicateTimeColumns.ts`.
- Modify:
  - `src/calendar/entities/site.entity.ts` (`timezone`, `timezone_fallback` at `:26`, `operational_day_start`) and `src/calendar/entities/calendar-version.entity.ts` (`timezone`);
  - every writer that P1 kept writing them equal to the plant zone: `grep -rnE "timezoneFallback|timezone_fallback|operationalDayStart\s*[:=]|\.timezone\s*=" src/calendar src/v2/sites src/v2/calendars src/tenant --include=*.ts`, non-spec;
  - `src/v2/sites/*` (create DTO `timezone` removed) and the calendar-version DTO (`CalendarDefinitionDto.timezone` removed);
  - the views keep `timezone` read from the plant clock, so its value is unchanged;
  - P1's hygiene spec (the 1.5 pattern `site\.timezone|version\.timezone…`: its `except` entries for the writers go);
  - frontend payload builders that still send `timezone` (`grep -rn "timezone" src/features/plans-profiles-calendars/model src/features/admin --include=*.ts`, non-test) and their tests;
  - `openapi/v2.json`, `src/api/v2/schema.d.ts`.

**Interfaces:**
- Produces: `DropDuplicateTimeColumns1795500400000`.
  - `down` re-adds the four columns from the captured DDL.
  - It fills `sites.timezone` and `calendar_versions.timezone` from `tenants.timezone`, `timezone_fallback` with its old default, and leaves `operational_day_start` NULL (nullable since P1's `1794800200000-SiteDayStartDerived`).
  - The fill runs with the calendar-version immutability trigger (`1792188800000-Calendars.ts:225-239`; name from the DDL) disabled only inside `down`.
  - Stated loss: none, because P1 wrote these columns equal to the plant zone. 8.0 (m) must count 0 differences; else STOP before this task.

- [ ] **Step 1: Write the failing tests** (`legacy-intake-removed.int-spec.ts`, HDPE-TRAIN on Asia/Tehran)

```ts
it('sites and calendar versions no longer store a zone or a day start; views still show the plant zone', async () => {
  expect(await columnsOf('sites')).not.toEqual(expect.arrayContaining(['timezone']));
  await env.post('sites', { code: 'MRN-2', name: 'Marun second site', timezone: 'Asia/Tehran' }).expect(400);   // "timezone should not exist"
  expect((await env.post('sites', { code: 'MRN-2', name: 'Marun second site' }).expect(201)).body).toMatchObject({ timezone: 'Asia/Tehran' });
});
it('DropDuplicateTimeColumns down restores the columns filled with the plant zone', async () => { /* revertThrough; sites.timezone = calendar_versions.timezone = 'Asia/Tehran' */ });
```

Frontend: the site dialog and the calendar draft send no `timezone` (payload-contract case).

- [ ] **Step 2: Run** `INT test/integration/legacy-intake-removed.int-spec.ts`. Expect FAIL.
- [ ] **Step 3: Implement.** No engine bump (no reader since P1).
- [ ] **Step 4: Run.**
  - `npx jest src/calendar src/v2/sites src/v2/calendars src/domain/time --selectProjects unit`.
  - `INT` over `sites-v2`, `calendars-api`, `calendar-*`, `hierarchy-edit-v2`, `migrations`, `legacy-intake-removed`.
  - Regenerate. The operation diff is empty (DTO fields only).
  - `npx vitest run src/features/admin src/features/plans-profiles-calendars src/api/v2/payload-contract.test.ts`, then `npm run typecheck`.
  - Expect PASS.
- [ ] **Step 5: Commit** `git commit -m "feat(foundation/p8): drop duplicated time-zone and day-start columns (8.2c, P1 C09) — contract change"`.

### Task 8.2d: Compatibility paths from P4, P5 and P7

Each row is done only when its condition holds (D-P8-7). Record every row's outcome, done or kept with its reason, in the phase log.

| Item | Condition | If met | Else |
|---|---|---|---|
| Views `production_losses_v`, `loss_categories_v`, `oee_summaries_v` (P4) | `grep -rn "production_losses_v\|loss_categories_v\|oee_summaries_v" server/pro-act-backend/src --include=*.ts` lists migrations only | migration `1795500500000-DropLegacyReportViews` (`DROP VIEW IF EXISTS`; `down` recreates each from `pg_get_viewdef` captured on `proact_p8_test`, for the views that still exist) | keep; name the reader |
| Review-item kind `declared_window_mismatch` (P4) | 8.0 (h) counts 0 rows in any state | migration `1795500600000-ReviewItemKindWithoutWindowMismatch` (enum rebuild; `down` re-adds the value), TS union and label | keep as a history-only kind (label kept); record the count |
| `legacyAccountingUnitId` read (P4) | — | — | keep: approved runs before P4 have no `loss_basis` and are shown forever |
| `planned` branch of `parseOeePolicy` and `withoutAllowance` (P5) | 8.0 (i) counts 0 stored versions with `planned` | delete both; no bump (unreachable) | keep; record the versions |
| `transitionExcess` sum figure (P5) | `grep -rn "transitionExcess" src --include=*.ts --include=*.tsx` (frontend, non-test, not `schema.d.ts`) lists nothing | remove from the response (contract); bump `ACCOUNTING_ENGINE_VERSION` if it is stored in run results | keep |
| `recordedEvents` (P7) | no consumer outside its own file and specs (`grep -rn "recordedEvents" server/pro-act-backend/src`) | delete | keep |
| `starvedFrom`-only line flag path (P7) | every stored line carries `starvationFlags` | delete | keep (expected): approved lines before P7 carry only `starvedFrom` |

**Files:** the two conditional migrations; `src/domain/accounting/period-accounting.ts` (`recordedEvents`), the P5 OEE policy parser file (`parseOeePolicy`, `withoutAllowance`), the review-item kind union and `src/features/…/labels` entry, the `transitionExcess` producer and view if removed; the hygiene spec; `openapi/v2.json`, `schema.d.ts` only if `transitionExcess` goes.

- [ ] **Step 1: Write the failing tests** for each row whose condition holds:
  - the hygiene `it` "no removed compatibility path is left (8.2d)", whose `grepSources` pattern lists the removed names only;
  - a `revertThrough` round-trip case per migration in the int spec (views gone, `down` recreates them; enum value gone, `down` re-adds it).
- [ ] **Step 2: Run** them. Expect FAIL.
- [ ] **Step 3: Implement** the rows that hold. Rows kept change nothing.
- [ ] **Step 4: Run.**
  - `npx jest src/domain/accounting src/domain/kpi src/periods src/v2/event-review-items --selectProjects unit`.
  - `npx jest --selectProjects fixtures` (full: 35+ suites).
  - `INT` over `migrations`, `legacy-intake-removed`, `declared-*`, `accounting-*`.
  - The frontend Vitest folders the rows touched.
  - Expect PASS.
- [ ] **Step 5: Commit** `git commit -m "chore(foundation/p8): remove the P4/P5/P7 compatibility paths no history needs; record the kept ones (8.2d)"` (add "— contract change" if `transitionExcess` went).

### Task 8.2e: Pilot leftovers in product code (02 §9)

**Files:**
- Modify (backend):
  - `src/exports/report/report-pdf-kit.ts:109-118` (`reportLogo`: `REPORT_LOGO_PATH`, else `null`);
  - `src/exports/export-brand.ts:38-41`: with no stored branding, exports use `BRANDING_DEFAULTS` colours, and the doc says so;
  - the export code that applies "the Marun colours" when `exportBrandOf` is null (`grep -rn "Marun\|marun" src/exports`);
  - `src/config/schema/exports.config.ts:55` (doc "null = no logo");
  - delete `server/pro-act-backend/assets/marun.png` and remove `server/pro-act-backend/Dockerfile:37-38` (`COPY … assets`) if nothing else is in `assets/`;
  - `deploy/.env.example` (comment for `REPORT_LOGO_PATH`: "set to keep a plant logo on PDF exports").
- Modify (frontend):
  - `src/features/equipment-setup/setup-steps.ts`: unit step `:32`, assets step `:33`, authority step (`:44` at HEAD) and finance step (`:45` at HEAD) as below;
  - `src/features/equipment-setup/steps-help.ts:6`;
  - their tests.
- Copy (exact):
  - unit `action`: "Create the production unit whose output is accounted, or open its existing unit record. After saving, choose that unit in the selector above so the links below open it directly."
  - assets `action`: "Create the unit's equipment (main machine, drives, gearboxes, instruments) as assets under the chosen production unit. Review their classes, criticality and parent relationships."
  - authority `verify`: "The approved priority names the MQTT gateway output for this unit. A connected broker alone does not make it the source."
  - finance `title`: "Valuation".
  - finance `action`: "Approve the valuation policy (USD), then add and approve the product margin or other valuation rates on the profile. Match their units and effective dates."
  - finance `verify`: "The policy and the profile valuation rates cover the production window. A missing margin shows as not valued, never invented."
  - steps-help: "Set up a production unit in ${n} phases and ${m} steps. Each step links to the page where you …" (rest unchanged).

- [ ] **Step 1: Write the failing tests**

```ts
// report-pdf-kit.spec.ts
it('no logo unless REPORT_LOGO_PATH is set (D-P8-8)', () => {
  expect(reportLogo({ REPORT_LOGO_PATH: null })).toBeNull();
  expect(reportLogo({ REPORT_LOGO_PATH: FIXTURE_PNG })).toBeInstanceOf(Buffer);
});
it('no pilot name is left in export code', () => expect(grepSources(/marun/i, { except: ['src/database/migrations/'] }).filter((f) => f.startsWith('src/exports/'))).toEqual([]));
// setup-steps.test.ts
it('no setup step names a pilot plant, exchange rates or a PI default', () => {
  expect(SETUP_STEPS.filter((s) => /extruder|HDPE|exchange|\bFX\b|\bPI\b/i.test(`${s.title} ${s.action} ${s.verify}`)).map((s) => s.id)).toEqual([]);
});
```

- [ ] **Step 2: Run** `npx jest src/exports/report --selectProjects unit` and `npx vitest run src/features/equipment-setup`. Expect FAIL.
- [ ] **Step 3: Implement.** Load the `traverse-design-system` skill before the setup-guide edit; the copy is text only. No engine bump.
- [ ] **Step 4: Run.**
  - `npx jest src/exports --selectProjects unit` and `INT test/integration/exports.int-spec.ts test/integration/rca-case-export.int-spec.ts`.
  - `npx vitest run src/features/equipment-setup`, then `npm run typecheck`.
  - Expect PASS.
- [ ] **Step 5: Commit** `git commit -m "fix(foundation/p8): neutral export branding fallback; setup guide without pilot, FX or PI wording (8.2e, 02 §9)"`.

### Task 8.3a: Docs say what the code now does

**Files:**
- Modify `docs/foundation/02_CURRENT_STATE.md`:
  - header line: "Audit of 22 Nov 2026; status after the foundation fix in §12";
  - new §12, one table row per fault ID of §§2–7: ID · status (fixed / moot / deferred by decision 28) · phase task · commit(s) · the test that pins it.
  - Sources: `07_BUILD_CHECKLIST.md` and `08_PHASE_LOG.md`. A fault with no pinning test is reported to the controller, not marked fixed.
  - §9 rows get their phase; §10 rows say "corrected in 8.3".
- Modify `docs/PROACT_APPLICATION_GUIDE.md`, the sections that changed in P1–P8:
  - §2.3 plant clock, week start and weekend at creation, month calendar;
  - §3.1 day start = calendar version, crews editable, unit override can end;
  - §4.3 the MQTT gateway is the only source, with code mapping and aliases;
  - §5.1 cadence per unit (shift / day), retired periods, actuals without a sample cap;
  - §5.3 transition loss per decision 20;
  - §5.5 USD only;
  - §5.7 declared matching by production date;
  - §6.1 two-person sign-off for plant rules;
  - §7.2 one stop and one failure definition, derived starvation;
  - §8.5 trigger per occurrence;
  - §9 Integration: gateway, health, message types, aliases; PI, external reports, CSV import and mappings removed;
  - §11 known limits from decision 28;
  - §12.2 module list without the deleted modules.
- Modify `docs/GLOSSARY.md`: canonical terms for cadence, plant clock, gateway / message type / code alias, cost code, "starved by upstream (derived)", go-live; remove PI / FX terms.
- Modify the SME skills:
  - `.claude/Skills/pla-sme/SKILL.md`: §3.2 (cadence replaces the D10 calendar switch), §3.7 (USD only), §3.11 (the IRR and week-start disagreements are gone), §5 invariant 13 (USD only);
  - `.claude/Skills/pla-sme/references/figure-sources.md`;
  - `.claude/Skills/downtime-sme/SKILL.md`: the §3 rows "Schedule class" (cost code), "Coding gate" (writable, P6 6.1), "MQTT feed" (gateway handlers, N1 re-coding), "Overlap" (first-out by occurrence start); the K1 list keeps only faults still open;
  - `.claude/Skills/downtime-sme/references/doc-code-gaps.md`, `domain-model.md`;
  - `.claude/Skills/rca-sme/SKILL.md` triggers (two-person `rca_policy`, D05 fixed) and K1, plus `references/doc-code-gaps.md`, `app-model.md`.
- Add a "Superseded" banner (first line: "> Superseded (Phase 8, 2026-11-30): <what replaced it>. Kept as history.") to `docs/MQTT_OT_CONTRACT.md` and `docs/MQTT_FEEDS_PAYLOADS.md` (→ `docs/foundation/06_MQTT_PAYLOAD_CONTRACT.md`), `docs/PI_SAMPLE_SERVER.md`, `docs/INTEGRATION_ANALYSIS.md`, `docs/DATA_SOURCE_TESTING_GUIDE.md` (→ PI removed), and `docs/DOWNTIME_AND_LOSS_ACCOUNTING_GAP_ANALYSIS.md` (→ `docs/foundation/02_CURRENT_STATE.md`).
- Delete the 42 stale root-level `server/pro-act-backend/*.md` (43 at HEAD, all but `README.md`; list with `git ls-files "server/pro-act-backend/*.md" | awk -F/ 'NF==3'`). The `*.md` under `src/`, `scripts/` and `test/` stay. First confirm nothing links them: `grep -rn` of each basename over `docs`, `plans`, `CLAUDE.md`, `server/pro-act-backend/src`, `scripts`. A link found is repointed or reported.
- Rewrite `server/pro-act-backend/README.md` to ≤ 20 lines: what the backend is; `CLAUDE.md` commands; `src/database/MIGRATIONS.md`; `scripts/foundation/BASELINE_RUNBOOK.md`.
- Modify `docs/manuals/source/*.json` entries that the grep below lists, if the manuals generator reads them.
- Modify `docs/foundation/07_BUILD_CHECKLIST.md`: P8 rows become 8.0, 8.1a–8.1d, 8.2a–8.2e, 8.3a, 8.3b, 8.4a–8.4f; boxes ticked with commits; the "Phase plans" P8 row says written.

- [ ] **Step 1: Stale-claim grep (before).** Run `grep -rniE "IRR|exchange rate|FX rate|PI Web API|display currency|external report|attribute mapping|source mapping|week starts? (on )?monday|feeds profile|primary_stale|self-approved" docs/PROACT_APPLICATION_GUIDE.md docs/GLOSSARY.md .claude/Skills docs/manuals/source` and record the hit list.
- [ ] **Step 2: Edit** every hit and section above. State behaviour as the code does it at HEAD, citing the file where the SME skills cite files. Use the `pla-sme`, `downtime-sme` and `rca-sme` skills for wording.
- [ ] **Step 3: Grep again.** Every remaining hit is a history sentence that says "removed in Phase 2" or "removed in Phase 8". `grep -c "" docs/foundation/02_CURRENT_STATE.md` grows only by §12.
- [ ] **Step 4: Commit** `git add docs .claude/Skills server/pro-act-backend/README.md && git rm <the 42 files> && git commit -m "docs(foundation/p8): guide, glossary, SME skills and 02 status follow the code; stale backend docs removed (8.3a)"`.

### Task 8.3b: CLAUDE.md drift, through the owner (STOP)

**Files:** Modify `CLAUDE.md` (only the approved lines) and `docs/foundation/08_PHASE_LOG.md` (the diff as asked and as approved).

- [ ] **Step 1: Prepare the proposed diff** against `CLAUDE.md` at HEAD. Conditional lines depend on 8.0 (n) and `git ls-files`.

```diff
-- Plan of record: `plans/README.md` (phase checklist), `plans/SPEC_ANALYSIS.md`, `plans/ENGINEERING_STANDARDS.md`. Business logic: `docs/PROACT_APPLICATION_GUIDE.md`. Verified gaps: `docs/DOWNTIME_AND_LOSS_ACCOUNTING_GAP_ANALYSIS.md`. Other `*.md` under `server/pro-act-backend/` are stale.
+- Plan of record: `plans/README.md` (phase checklist), `plans/SPEC_ANALYSIS.md`, `plans/ENGINEERING_STANDARDS.md`. Business logic: `docs/PROACT_APPLICATION_GUIDE.md`. Domain rules and fault IDs with their fix status: `docs/foundation/01_PLA_DA_PHILOSOPHY.md`, `docs/foundation/02_CURRENT_STATE.md` (§12). The gateway contract: `docs/foundation/06_MQTT_PAYLOAD_CONTRACT.md`.
-- Existing oversized files (`EventHub.tsx`, `PlanDashboard.tsx`, `RCAModule.tsx`): don't grow them; move new code into `features/<area>/` modules.
+- Existing oversized files (<the list 8.4a Step 4 reports>): don't grow them; move new code into `features/<area>/` modules.      # only if the three files no longer exist (they do not at e5373532)
-- When changing a plant setting such as date or time format, apply the change everywhere that setting is displayed in the app.
+- When changing a plant setting (time zone, week start, weekend days, month calendar, digits), apply the change everywhere that setting is displayed in the app. There is no date or time format setting.
-- Treat the MQTT feed as owned by the data engineering team; Pro-Act only subscribes to it and does not handle the PI-to-MQTT publishing.
+- The MQTT gateway is the only OT source (owner, 29 Nov 2026). The data engineering team owns the gateway and its PI-to-MQTT publishing; Traverse Forge only subscribes and parses the payloads of `docs/foundation/06_MQTT_PAYLOAD_CONTRACT.md`.
-- Default the plant week start to Saturday, since Iran's weekend is Thursday and Friday, not Monday.
+- Week start and weekend days are explicit plant settings chosen at plant creation (Saturday and Thursday + Friday pre-selected); never derive them from the time zone or the calendar.
-- Display monetary amounts in USD by default, with a user option to switch the display to IRR.
+- Money is USD only: no second currency, no exchange rates, no display switch (owner decision 9, 29 Nov 2026).
-- Use the single proact-postgres container (port 5432) for all dev data; do not use the other Postgres instance. Integration tests run only on the throwaway `proact-test-postgres` container (`npm run test:int`, 127.0.0.1:5434), never on proact-postgres.
+- Use the single proact-postgres container (port 5432) for all dev data; do not use the other Postgres instance. Integration tests run only on the throwaway `proact-test-postgres` container (127.0.0.1:5434), never on proact-postgres. While several agents or lanes share that container, run `npx cross-env TEST_DB_HOST=127.0.0.1 TEST_DB_PORT=5434 TEST_DB_USERNAME=postgres TEST_DB_PASSWORD=postgres TEST_DB_NAME=<own db> npx jest <files> --selectProjects integration --runInBand` from `server/pro-act-backend`, never `npm run test:int` or `testdb:*`: they can recreate the container and wipe every database on it.
+- Regression compares follow `server/pro-act-backend/scripts/foundation/BASELINE_RUNBOOK.md`, with outputs outside the repository; never overwrite a committed baseline under `server/pro-act-backend/test/baseline/`.
-Docker: … Logins: `test@example.com` / `Test123!@#`, `*@acme.com` / `demo123`.
+Docker: … Logins: the `@hdpe-train.mpc` accounts below.      # only if 8.0 (n) finds neither account
```

- [ ] **Step 2: STOP — owner approval.** Show the diff and ask: "These are the CLAUDE.md lines the foundation fix made outdated (02 §10, decisions 6, 9, 13, the controller's test and baseline rules). May I apply them as shown? Strike or reword any line." Do not edit `CLAUDE.md` without an explicit answer.
- [ ] **Step 3: Apply exactly the approved lines.** Record the asked and the approved diff in the phase log. Lines the owner struck stay as they are.
- [ ] **Step 4: Commit** `git add CLAUDE.md docs/foundation/08_PHASE_LOG.md && git commit -m "docs(foundation/p8): CLAUDE.md learned rules follow the foundation fix (owner-approved, 8.3b)"`.

### Task 8.4a: Full static checks, unit, fixtures and Vitest, and whole-branch greps

**Files:** Modify `docs/foundation/08_PHASE_LOG.md` (section "P8 final checks").

- [ ] **Step 1: Backend.**
  - Lint: `npx eslint "{src,test,scripts}/**/*.ts"` (no `--fix`). The error count is at most the green-start 298 minus those fixed since; list any error in a file the branch touched.
  - Typecheck: `npx tsc --noEmit -p tsconfig.json` → 0.
  - Unit, folder by folder, so every suite runs exactly once (check with `--listTests`): `src/domain`; `src/v2`; `src/calendar src/close src/notifications src/periods`; `src/intake src/common src/rca-case src/exports src/auth`; the remaining `src/*` folders; `scripts`. Each `npx jest <folders> --selectProjects unit`.
  - Fixtures: `npx jest --selectProjects fixtures`.
- [ ] **Step 2: Frontend** from `D:\HMI_Project_Usama\ProAct`.
  - `npm run lint`, `npm run typecheck`, `npm run api:types:check`.
  - Vitest in groups: `src/lib src/api`; `src/features/[a-d]*`; `src/features/[e-l]*`; `src/features/[m-p]*`; `src/features/[q-z]*`; the 14 files outside (`src/app src/contexts src/pages src/realtime src/services src/styles src/test`).
  - A failing file is re-run alone before it counts (load-sensitive tests, green start F4 / F5).
  - Do not run `npm run ci`: its integration step uses `test:int`.
- [ ] **Step 3: Whole-branch greps.** Each must print nothing outside the stated exceptions:
  - `grep -rniE "\bIRR\b|fx-rates|FxRate|useDisplayCurrency" server/pro-act-backend/src src e2e --include=*.ts --include=*.tsx`: migrations, P2's stored-history labels, `schema.d.ts` history text;
  - `grep -rnE "process\.env|envInt\(" server/pro-act-backend/src --include=*.ts`: `src/config/`, migrations, specs;
  - `grep -rnE "@IsISO8601\(|@IsDateString\(" server/pro-act-backend/src --include=*.ts`: nothing;
  - `grep -rnE "Asia/Tehran" server/pro-act-backend/src --include=*.ts`: specs and migrations only (no product logic branches on a zone name);
  - `grep -rnE "'1970-01-01" server/pro-act-backend/src --include=*.ts`: migrations, specs, `domain/valuation/currency-amounts.ts` (`EPOCH`) if it still exists;
  - the four 8.1 hygiene patterns: none outside their spec's `except` entries.
- [ ] **Step 4: Size check.**
  - `git diff --name-only c562158b..HEAD -- "*.ts" "*.tsx" | xargs wc -l | awk '$1 > 500'`. Each file listed was already over 500 at `c562158b` (compare `git show c562158b:<file> | wc -l`) and has not grown. Otherwise it is a defect to fix before 8.4f.
  - Record the list; 8.3b uses it.
- [ ] **Step 5: Record and commit.**
  - Record per command: result, counts, failures with their classification (green start / lane delta / new).
  - A new failure is fixed (superpowers:systematic-debugging) in its own commit before 8.4b.
  - `git add docs/foundation/08_PHASE_LOG.md && git commit -m "docs(foundation/p8): full static, unit, fixture and Vitest checks (8.4a)"`.

### Task 8.4b: The test container gets UTC; the full integration suite runs once

**Files:** Modify `docs/foundation/08_PHASE_LOG.md` (section "Integration: full suite (8.4b)", which replaces the "190 integration files not run yet" details block with a pointer to it).

- [ ] **Step 1: Quiet time (controller).** No lane or agent uses the container (all lanes merged; no running agent holds a `TEST_DB_NAME`). The run takes about 10 hours (2.7 min per file at green start).
- [ ] **Step 2: Recreate the container (controller only).**
  - From `server/pro-act-backend`, run `npm run testdb:down`, then `npm run testdb:up`. This applies P1's `-c timezone=UTC` (`docker-compose.testdb.yml`).
  - Check `docker exec proact-test-postgres psql -U postgres -tAc "SHOW TimeZone"` → `UTC`.
  - Run `docker exec proact-test-postgres createdb -U postgres proact_p8_test`.
  - This wipes `proact_baseline` and `proact_seedweeks_test`; 8.4c recreates them.
  - `proact-mqtt-test` stays up: `mqtt-adapter`, `mqtt-subscriber-*` and `mqtt-gateway-*` need it on 1884.
- [ ] **Step 3: Runner.**
  - Write `<scratch>/int/run-chunks.sh`. It sorts `test/integration/*.int-spec.ts` and splits them into chunks of 8.
  - For each chunk it runs `INT <chunk> --json --outputFile=<scratch>/int/chunk-NN.json`, appends `chunk · files · suites failed · tests failed · wall time` to `<scratch>/int/summary.txt`, and continues past a failing chunk.
- [ ] **Step 4: Run every file once.** Check `ls test/integration/*.int-spec.ts | wc -l` against the files in the chunk JSONs: they must match.
- [ ] **Step 5: Classify each failing file.**
  1. Re-run it alone (`INT <file>`).
  2. If it still fails: it is pre-existing when it is in the green-start list or a P1–P7 / P8-start delta, verbatim (`08_PHASE_LOG.md`).
  3. If it is in no list and existed at `3db4af30`: run it on a worktree at the green-start commit (P0 ruling, `.superpowers/sdd/2026-11-29-p0-p1-time-foundation/progress.md:22`), on `TEST_DB_NAME=proact_p8_greenstart` with the same command. Failing there = pre-existing.
  4. Anything else is a regression. Fix it (superpowers:systematic-debugging) in its own commit and re-run its file.
  - Name the classification of the parked items: `write-access-coverage` (P2 2.7 decided it), `pla-reports-large-scope`, the delegations fixture date, `mqtt-adapter`, `signals-crosswalk`, `source-authority-maker-checker`, and the `mqtt-subscriber-world.ts` teardown (8.1c).
- [ ] **Step 6: Record.** Per-chunk table, totals (files, suites, tests, failed), each failure with its first error line and class. Then the merged picture: 229 green-start files, plus files added by P1–P8, minus files deleted by P8, equals the count that ran (P2 2.1 minor).
- [ ] **Step 7: Commit** `git add docs/foundation/08_PHASE_LOG.md && git commit -m "docs(foundation/p8): full integration suite on the UTC test container, every failure classified (8.4b)"`.

### Task 8.4c: Final baseline compares (STOP)

**Files:** Modify `docs/foundation/08_PHASE_LOG.md`. No baseline file is committed.

- [ ] **Step 1: STOP — owner go-ahead.** Ask:

  > "May I run the two final compares on proact-test-postgres only?
  > (1) Seeded: recreate `proact_seedweeks_test`, start the throwaway API of P4 Task 4.11b on port 4014 with its own broker `proact-seedweeks-mqtt` (host port 1895, no volume), seed HDPE-TRAIN with the corrected setup and the two test weeks through MQTT, export outside the repository and compare with `test/baseline/hdpe-2026-11.json`.
  > (2) As-is: restore the 29 Nov dump into `proact_baseline`, run the runbook's repeatable block with this branch (every P1–P8 migration runs on boot, P2 `UsdOnlyData` and P8's table drops included), and compare with `hdpe-2026-11-asis.json`.
  > Nothing touches `proact` or the dev broker."

  Do not continue without an explicit yes.
- [ ] **Step 2: Seeded run.**
  - Repeat P4 Task 4.11b Step 2 exactly, start lines included (DB, role and broker set explicitly, never from `.env`).
  - Export with the 4.11b Step 3 line, with `BASELINE_OUT=D:/HMI_Project_Usama/backups/baseline-runs/hdpe-2026-11-seeded-p8-<UTC stamp>.json`.
  - Run `npx ts-node scripts/foundation/compare-baseline.ts test/baseline/hdpe-2026-11.json "$OUT"`.
- [ ] **Step 3: As-is run.**
  - Run the repeatable block "Restore and run" of `scripts/foundation/BASELINE_RUNBOOK.md` exactly: its start line (built `dist/src/main.js` from an empty working directory), `$OUT` outside the repository, time facts next to `$OUT`.
  - The block's final compare is `hdpe-2026-11-asis.json` against `$OUT`.
- [ ] **Step 4: Record**, for both runs:
  - the `$OUT` path and the compare output;
  - the job-outcome table (reused / validated / revision_locked vs recomputed);
  - the engine-version table: start values (8.0 Step 5), P8 values, the `RUN_ENGINE_VERSION` of the new runs;
  - the migrations applied on boot.
- [ ] **Step 5: Explain every diff**, read as the runbook's "Reading a phase-exit compare" says (draft days recompute; approved and in-review days stay `revision_locked`, and a changed hash opens or refreshes a proposal).
  - **Seeded vs `hdpe-2026-11.json`.** These are the cumulative P5–P8 diffs. Each maps to a fault ID through the P5, P6 and P7 exit explanations in the phase log. P8's own expected diffs:
    - figure keys the exporter took from fields 8.2a removed (`fxRateIds`, `nativeAmount`, …), and `transitionExcess` if 8.2d removed it;
    - hash-only proposals from the 8.1a / 8.1b / 8.2a bumps, listed and never applied (decision 3);
    - no figure change otherwise: the seeded data has no PI, external-report or legacy-kind input.
  - **As-is vs `hdpe-2026-11-asis.json`.** The cumulative P1–P8 record. Map each diff to the explanation recorded at the exit of the phase that caused it.
  - A diff that maps to no fault ID is a defect: fix it before 8.4f. A changed stage that shows only reuse is a missed engine bump: also a defect.
- [ ] **Step 6: Leave the seeded stack up** for 8.4d if the owner says yes there; otherwise stop the 4014 API and run `docker rm -f proact-seedweeks-mqtt`.
- [ ] **Step 7: Commit** `git add docs/foundation/08_PHASE_LOG.md && git commit -m "docs(foundation/p8): final seeded and as-is baseline compares, every diff mapped to a fault ID (8.4c)"`.

### Task 8.4d: e2e on a named stack (STOP)

**Files:** Modify `docs/foundation/08_PHASE_LOG.md`.

- [ ] **Step 1: STOP — owner go-ahead, naming the stack.** Ask:

  > "Playwright reuses whatever answers on :4004 and :8070 (`playwright.config.ts:47-58`, `reuseExistingServer` unless `CI`), so the stack decides which database the suite writes to.
  > Proposal A (recommended):
  > - stop the dev Docker backend, worker and frontend, so nothing else answers on :4004 / :8070;
  > - start the throwaway API on :4004 against `proact_seedweeks_test` (8.4c's seeded HDPE-TRAIN and personas), with the runbook start line and `PORT=4004`;
  > - start the frontend with `npm run dev` on :8070; the broker is `proact-mqtt-test` on 1884 (throwaway).
  > The suite then writes test records into `proact_seedweeks_test` only.
  > Proposal B: run against the dev stack, which writes into `proact`. That needs `pg_dump -Fc proact` first and your explicit go for those writes.
  > Which one?"

  Without an answer, record "e2e not run (owner)" and continue to 8.4e.
- [ ] **Step 2: Start the chosen stack**, then check `curl -s http://localhost:4004/api/health` and that the API's database is the one named (`docker exec proact-test-postgres psql -U postgres -tAc "SELECT count(*) FROM pg_stat_activity WHERE datname='proact_seedweeks_test'"` > 0 for A).
- [ ] **Step 3: Run in chunks** from the repo root: `npx playwright test e2e/*.spec.ts`, then `e2e/personas` in groups of about ten files (`npx playwright test e2e/personas/<files>`).
- [ ] **Step 4: Classify each failure**; re-run the spec alone first.
  1. A spec of a path P8 deleted, not updated: a defect, fix it.
  2. Data the seeded DB lacks: demo plants deleted on 15 Nov, `*@acme.com`, other plants. Listed for the owner, with the spec and the missing data.
  3. Flaky: passes alone. Listed.
  4. Anything else: a regression, fixed before 8.4f.
- [ ] **Step 5: Record** the stack, the database, per-chunk results and the classified failures. Stop the throwaway stack and run `docker rm -f proact-seedweeks-mqtt`.
- [ ] **Step 6: Commit** `git add docs/foundation/08_PHASE_LOG.md && git commit -m "docs(foundation/p8): e2e on the owner-named stack, failures classified (8.4d)"`.

### Task 8.4e: Dev stack rebuilt; pages checked by role (STOP)

**Files:** Modify `docs/foundation/08_PHASE_LOG.md`.

- [ ] **Step 1: Throwaway broker removed.** Once 8.4b–8.4d no longer need it, run `docker rm -f proact-mqtt-test`. The dev broker `proact-mqtt-1` can bind 1884 again.
- [ ] **Step 2: STOP — owner go-ahead.** Ask, naming every write:

  > "The dev stack rebuild changes `proact`. May I do this?
  > (1) You first edit the env files (agents never do):
  > - root `.env`: `DEV_CREDENTIAL_ENCRYPTION_KEY` = today's `DEV_JWT_SECRET`;
  > - `server/pro-act-backend/.env`: `CREDENTIAL_ENCRYPTION_KEY` = today's `JWT_SECRET`;
  > - then a new `JWT_SECRET` / `DEV_JWT_SECRET` of at least 32 characters.
  > Stored connector credentials stay readable. Every open session signs out. A production-mode container refuses a shorter secret (exit 78).
  > (2) Backup: `pg_dump -Fc proact` to `D:/HMI_Project_Usama/backups/proact-<date>-before-p8-rebuild.dump`.
  > (3) Rebuild backend, worker and frontend with the devdb override. The backend then runs every pending foundation migration on `proact`: <list from `SELECT name FROM migrations` vs `src/database/migrations`>. These include P2 `UsdOnlyData` (deletes the IRR valuation rows and `fx_rates`), P4 backfills, P6 seed rows (N2), P7 migrations, and P8's table and column drops (8.0 counts).
  > (4) The dev broker starts again. If P3 3.11 Step 3 has not done it, the HDPE-TRAIN MQTT connection is re-saved as a gateway connection (prefix `proact/marun/hdpe`, `MRN-HDPE-`, PLA unit Extruder1).
  > Optional, its own go: recreate `proact-postgres` with `-c timezone=UTC`. The pool already pins UTC."

  Without a yes, skip to Step 5's fallback.
- [ ] **Step 3: Rebuild** per the devdb rule: secrets inline, never written to disk; build and up with the same `-f` flags.
  ```bash
  DEV_DB_PASSWORD=… DEV_JWT_SECRET=… DEV_CREDENTIAL_ENCRYPTION_KEY=… DEV_DB_HOST=proact-postgres docker compose -f docker-compose.yml -f docker-compose.devdb.yml build backend worker frontend
  DEV_DB_PASSWORD=… DEV_JWT_SECRET=… DEV_CREDENTIAL_ENCRYPTION_KEY=… DEV_DB_HOST=proact-postgres docker compose -f docker-compose.yml -f docker-compose.devdb.yml up -d --no-deps --force-recreate backend worker frontend
  ```
  Then check:
  - `docker exec proact-backend-1 sh -c 'echo $DB_HOST'` prints `proact-postgres`;
  - `curl -s http://localhost:4004/api/health` answers ok;
  - the backend log lists the migrations applied;
  - `admin@hdpe-train.mpc` signs in.
- [ ] **Step 4: Role check on screen**, on :8070. Load the `traverse-design-system` skill. Send each screenshot as its own file (owner rule).
  - Roles: admin, reza, omid, sara, leila, farid at `<name>@hdpe-train.mpc`; add mina (integration) for Connectivity.
  - Pages, read-only browsing (no write without a separate go):
    - Connectivity: the connection list (a stored PI or legacy row reads "no longer supported" / parked); "New connection" opens the gateway form; no "Source mappings" or "Source status" tab; `/connectivity/source-status` and `/connectivity/mappings/x` redirect;
    - Source priority: options MQTT and manual only;
    - Approvals inbox: no "Source status rules";
    - the plan dashboard period page (no external-report section; values in USD);
    - PLA value tiles and the loss value report (no FX flags);
    - Setup guide (new copy);
    - Plant settings and the site dialog (no zone input);
    - a PDF export (logo per D-P8-8 and 8.0 (j)).
  - Record per role what was seen:
    - omid sees no money and no Connectivity writes;
    - sara reads only;
    - mina and admin reach Connectivity;
    - reza approves;
    - leila and farid see their analysis pages.
- [ ] **Step 5: Fallback** when the owner declined Step 2: the same check on 8.4d's throwaway stack, if it still runs. Record "dev stack not rebuilt (owner); roles checked on the throwaway stack" or "not checked".
- [ ] **Step 6: Commit** `git add docs/foundation/08_PHASE_LOG.md && git commit -m "docs(foundation/p8): dev stack rebuilt, pages checked by role (8.4e)"`.

### Task 8.4f: Final whole-branch review and Phase 8 exit

**Files:**
- Modify `docs/foundation/08_PHASE_LOG.md`, `docs/foundation/07_BUILD_CHECKLIST.md`, `docs/foundation/02_CURRENT_STATE.md` (§12 final).
- Modify `plans/DECISIONS.md`: one entry, "2026-11-30 — Phase 8 delete and verify: plan decisions D-P8-1 … D-P8-10 (owner may override)". It also records:
  - the deviation from MIGRATIONS.md rule 2 (D-P8-4);
  - the kept compatibility paths with their reasons (8.2d);
  - the owner questions of Step 4.

- [ ] **Step 1: Ledger sweep.**
  - Run `grep -n "minor (deferred)" .superpowers/sdd/2026-11-*/progress.md`.
  - Classify each line in a phase-log table: fixed (commit), obsolete (code deleted), or open (owner list).
  - The P0+P1 ledger items include: the CLIs with their own `pg.Client` (1.1); `test/jest-e2e.json` and the `test:e2e` script (0.5b, 1.1); `src/exports/pdf/export-pdf.spec.ts` over 500 lines (0.5b); compose `DB_USER` pass-through (0.5b); the `export-baseline` items (0.3a, 0.3b).
- [ ] **Step 2: Final whole-branch review.** Dispatch one fresh reviewer (model opus, superpowers:requesting-code-review). Brief:
  - base `c562158b` (green start) .. HEAD, with `$P8_START..HEAD` for P8;
  - specs 01–06, `04_FIX_PLAN.md` "Fault coverage", `08_PHASE_LOG.md`, `07_BUILD_CHECKLIST.md`.
  - Focus:
    - every fault ID of 04's coverage table has a commit and a test that pins it (02 §12);
    - the global-constraint greps of 8.4a;
    - every migration since `1794710000000` has a working `down` and entity parity;
    - `openapi/v2.json` equals the code (`openapi-v2.spec.ts`), and `schema.d.ts` equals the snapshot;
    - each engine version has comment lines naming every rule that bumped it;
    - no approved revision row is changed outside P2 `UsdOnlyData`;
    - 04 R1–R5 and each phase's Review Focus are pinned;
    - every row of "Deferred items collected" is placed;
    - no `.env*` change except the committed templates.
  - Findings go to fix rounds: each a commit, then a re-review. Stop at Approved, or after five rounds report what is still open to the owner.
- [ ] **Step 3: Engine versions.** Read the four constants and check the comments name 8.1a, 8.1b and 8.2a (and 8.2d if it bumped).
- [ ] **Step 4: Owner list in the phase log:**
  - the stray `proact_test` database on `proact-postgres`;
  - `db/` production SQL to regenerate (migration export and reference extract) at the next production prep;
  - `REPORT_LOGO_PATH` for the Marun logo (D-P8-8);
  - the impact-code API rename question (D-P6-7);
  - P6's N3-scope question;
  - P7's D-P7-7 (blocked downstream) and D-P7-10 (what "live" gates);
  - the powder silo (06 open point 6);
  - the dev DB correction status (P4 4.11b Step 6);
  - the e2e data gaps (8.4d);
  - the open ledger minors (Step 1).
- [ ] **Step 5: Checklist and status.** Tick the P8 rows of `07_BUILD_CHECKLIST.md` with commits. In 02 §12, mark I14 and I17 "moot (P8 8.1a / 8.1b)".
- [ ] **Step 6: Commit** `git add docs/foundation/08_PHASE_LOG.md docs/foundation/07_BUILD_CHECKLIST.md docs/foundation/02_CURRENT_STATE.md plans/DECISIONS.md && git commit -m "docs(foundation/p8): phase 8 exit — whole-branch review approved, deferred items closed, owner list recorded"`. Hand over with superpowers:finishing-a-development-branch. Merging `fix/foundation` into `main` is the owner's decision.

## Left for later (not in this plan)

- **The impact-code API rename** (`impact_codes`, `impactCodeId`, `/v2/impact-codes` → cost code): owner question (D-P6-7, D-P8-10).
- **Production SQL** (`db/migrations/V003+`, re-extracted reference seed): regenerated at the next production prep, which needs the dev DB with every foundation migration applied (8.4e).
- **Enum values kept for stored rows** (`pi_web_api`, `report_import`, and `declared_window_mismatch` if kept): a later rebuild once the owner decides to purge that history.
- **Owner questions handed on unchanged** (P5, P6, P7): product-exact downtime KPIs (D-P5-8), N3 scope, blocked downstream (D-P7-7), live gating (D-P7-10), the powder silo.
- **Deferred by decision 28:** C06 scope chain, the UoM catalogue, i18n / RTL, multi-zone sites, area level, onboarding templates, other adapters (the `kafka` source and connection type stay as they are).
