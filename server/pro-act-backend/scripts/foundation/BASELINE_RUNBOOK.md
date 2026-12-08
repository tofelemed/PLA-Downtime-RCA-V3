# Baseline runbook: HDPE-TRAIN 1–14 Nov as-is snapshot (Task 0.3, F0 step 1)

This runbook exports the HDPE-TRAIN report figures of 1–14 Nov 2026 **as they are**, including the wrong 3 × 8 h calendar and the 00:00 day cut. It also compares two exports with zero tolerance. It catches unintended changes in Phases 1–3. It is not the truth about Marun: Task 4.11 makes the corrected baseline, `hdpe-2026-11.json`.

- Exporter: `scripts/foundation/export-baseline.ts` → `BASELINE_OUT`. The committed reference is `test/baseline/hdpe-2026-11-asis.json`, exported by 0.3b and never an output again.
- Compare: `scripts/foundation/compare-baseline.ts <before.json> <after.json>`
  - exit 0: `0 differences`;
  - exit 1: differences;
  - exit 2: usage or read error.
- Time facts: `scripts/foundation/time-facts.sql`. 0.3b's run is committed as `docs/foundation/time-facts-2026-11-29.txt`; later runs write next to `$OUT`.

> **The throwaway DB lives in RAM** (`docker-compose.testdb.yml` mounts its data dir on tmpfs).
> `proact_baseline` is lost on any container restart or `npm run testdb:down`, so every run restores from
> the dump file. **Never run `testdb:down` in the middle of an export.**

## Before you start

1. **Owner go-ahead.** The owner approved the dump and restore on 2026-11-29. Ask again before taking a new dump.
2. Task 0.5b (validated configuration) is green. The start line below sets every value it needs itself and never reads a `.env`.
3. Use only `proact_baseline` on proact-test-postgres.
   - Never `proact_test`: the integration harness recreates its schema.
   - Never another lane's database (`proact_p2_test`, `proact_p3_test`, …).
   - Never `proact` on proact-postgres: only the one-time dump reads it.
4. **proact-test-postgres must already be running.** Do not run `npm run testdb:up` or `npm run testdb:down` while other lanes share the container. Either one can recreate it and wipe their databases. Only when no other lane uses it, `npm run testdb:up` starts it.
5. **Build once** at the commit under test: `npm run build` (in `server/pro-act-backend`). The server runs from `dist/`.
6. Use Git Bash, with the working directory `server/pro-act-backend` unless a line says otherwise. Set `BASELINE_PASSWORD` in the shell beforehand, and never write it down.

## The dump (once; taken 2026-11-29)

```bash
docker exec proact-postgres pg_dump -U postgres -Fc proact > D:/HMI_Project_Usama/backups/proact-2026-11-29-baseline.dump   # read-only
```

The file is 27,174,802 bytes, taken at 19:41:39 UTC. **Do not take it again.** Every run, including each phase exit, restores this same file.

## Restore and run

```bash
DUMP=D:/HMI_Project_Usama/backups/proact-2026-11-29-baseline.dump
REFERENCE=test/baseline/hdpe-2026-11-asis.json   # the committed as-is baseline: read only, never an output
OUT=D:/HMI_Project_Usama/backups/baseline-runs/hdpe-2026-11-$(date -u +%Y%m%dT%H%M%SZ).json   # this run's export: outside the repository, a new name every run
docker exec proact-test-postgres dropdb -U postgres --if-exists proact_baseline   # stop the baseline server first
docker exec proact-test-postgres createdb -U postgres proact_baseline
docker exec -i proact-test-postgres pg_restore -U postgres -d proact_baseline --no-owner --no-privileges < "$DUMP"
docker exec proact-test-postgres psql -U postgres -d proact_baseline -c "UPDATE integration_connections SET is_active = false; UPDATE pi_connections SET is_active = false;"   # throwaway DB only: no broker/PI intake
```

Start the server in a **second terminal**, from `server/pro-act-backend`. Ctrl+C stops it; an agent runs it as a background task and stops that task. It runs the built entry from an **empty working directory**, so `appConfig()` finds no `.env` (it loads `.env` from the working directory):

```bash
BACKEND=$(pwd -W)                               # server/pro-act-backend, as a Windows path
BASELINE_CWD=$(cd "$(mktemp -d)" && pwd -W)     # empty folder: no .env there
cd "$BASELINE_CWD" && JWT_SECRET=$(node -e "process.stdout.write(require('crypto').randomBytes(32).toString('hex'))") DB_HOST=127.0.0.1 DB_PORT=5434 DB_NAME=proact_baseline DB_USERNAME=postgres DB_USER=postgres DB_PASSWORD=postgres PORT=4014 PROCESS_ROLE=all DB_MIGRATIONS_RUN=true RAW_RETENTION_DAYS=3650 SAMPLE_RETENTION_DAYS=3650 NODE_ENV=development WORKER_PORT=4015 EXPORT_STORAGE_DIR="$BASELINE_CWD/storage/exports" node "$BACKEND/dist/src/main.js"
```

What the start line does:
- `JWT_SECRET` is a throwaway value generated in the shell. It is never written to a file.
- `DB_USER` overrides `DB_USERNAME`.
- `DB_MIGRATIONS_RUN=true` runs the branch's migrations on boot, because `run-migrations-on-boot.ts` is opt-in. The log names any migration it applies; on the 2026-11-29 dump at `91b9aea3` it applied none.
- Long raw and sample retention means no sweep deletes window data on a re-run (throwaway DB only).
- The listeners stay off the dev ports:
  - `PORT=4014`;
  - `WORKER_PORT=4015`;
  - `METRICS_PORT` unset, which turns metrics off.
- Nothing connects outward. The schema has no MQTT URL or Kafka key, and the `UPDATE` above switches off the database's broker and PI connections.
- Legacy keys outside the schema (`CONCURRENT_PRODUCTS`, `NOTIFY_*`, `PI_*`) stay unset, so they take their defaults.

Back in the first terminal:

```bash
until curl -sf http://127.0.0.1:4014/api/health > /dev/null; do sleep 2; done
export BASELINE_API=http://127.0.0.1:4014/api BASELINE_EMAIL=admin@hdpe-train.mpc   # BASELINE_PASSWORD: already set in this shell, never written here
TENANT_ID=$(docker exec proact-test-postgres psql -U postgres -d proact_baseline -tAc "SELECT id FROM tenants WHERE code = 'HDPE-TRAIN'")
TOKEN=$(node -e 'fetch(process.env.BASELINE_API + "/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: process.env.BASELINE_EMAIL, password: process.env.BASELINE_PASSWORD }) }).then((r) => r.json()).then((b) => process.stdout.write(b.access_token))')
RECALC_FROM=$(date -u +%Y-%m-%dT%H:%M:%SZ)
curl -sS -X POST "$BASELINE_API/v2/production-periods/recalculate" -H "Authorization: Bearer $TOKEN" -H "X-Tenant-Id: $TENANT_ID" -H "Idempotency-Key: $(node -p 'crypto.randomUUID()')" -H "Content-Type: application/json" -d '{"from":"2026-10-31T20:30:00Z","to":"2026-11-14T20:30:00Z"}'   # {"queued":14} on this dump
until [ "$(docker exec proact-test-postgres psql -U postgres -d proact_baseline -tAc "SELECT count(*) FROM actuals_jobs WHERE state IN ('queued','running')")" = 0 ]; do sleep 30; done   # ~15 s on 2026-11-29; give up after 60 min
docker exec proact-test-postgres psql -U postgres -d proact_baseline -c "SELECT state, result->>'reused' AS actuals_reused, result->>'calculation' AS calculation, count(*) FROM actuals_jobs WHERE created_at >= '$RECALC_FROM' GROUP BY 1, 2, 3 ORDER BY 1, 2, 3"   # record it next to the compare result
docker exec proact-test-postgres psql -U postgres -d proact_baseline -c "SELECT 'actuals' AS stage, engine_version, count(*) FROM actuals_runs WHERE created_at >= '$RECALC_FROM' GROUP BY 2 UNION ALL SELECT 'calculation', engine_version, count(*) FROM calculation_runs WHERE created_at >= '$RECALC_FROM' GROUP BY 2 ORDER BY 1, 2"   # engine versions of the runs this recalculation created; record it too
mkdir -p "$(dirname "$OUT")"
docker exec -i proact-test-postgres psql -v ON_ERROR_STOP=1 -U postgres -d proact_baseline < scripts/foundation/time-facts.sql > "${OUT%.json}-time-facts.txt"
BASELINE_DUMP="$DUMP" BASELINE_OUT="$OUT" npx ts-node scripts/foundation/export-baseline.ts
npx ts-node scripts/foundation/compare-baseline.ts "$REFERENCE" "$OUT"
```

After the export, stop the server (Ctrl+C in its terminal). Check that `netstat -ano | grep -E ':4014 .*LISTENING'` prints nothing.

The block never writes into the repository:
- `$OUT` and its `-time-facts.txt` file get a new name on every run, outside the repository. `test/baseline/` is not git-ignored.
- The committed files come from 0.3b's own run and are never written again: `test/baseline/hdpe-2026-11-asis.json`, and `docs/foundation/time-facts-2026-11-29.txt` (run at 19:55:07 UTC, with the run time added as its first line).

Notes:

- The exporter sends GET requests only (after the sign-in), paced under the API rate limit.
  - It prints one `exporting <unit>` line per unit on stderr, then the figure and request count on stdout. On 2026-11-29 that was 5302 figures and 151 requests.
  - Any non-2xx answer, a response for another plant, or a figure key produced twice stops it with exit 1 and no file is written.
- **Differences from the plan's Step 8**, which is the block as first written in this file:
  - The plan started the server with `cross-env … npm run start` from `server/pro-act-backend`. That would load the developer's `.env` for every key the line does not set.
  - It ran `npm run testdb:up`.
  - It took the dump on every run.

## Prove determinism

At the as-is code, the block's final compare (`$REFERENCE` against a fresh `$OUT`) must print `0 differences`. On 2026-11-29 it did so on two reruns at `91b9aea3`, both within 25 minutes of the reference export.

## After each of Phases 1–3

1. Restore and run the block from the **same dump**, on that phase's build. The block exports to a new `$OUT` outside the repository and compares it with `$REFERENCE`. Never write into `test/baseline/hdpe-2026-11-asis.json`.
2. Record in `docs/foundation/08_PHASE_LOG.md`:
   - the `$OUT` path and the compare output;
   - the job-outcome table and the engine-version table;
   - any migrations the boot applied.
3. Every difference must map to a fault ID fixed in that phase. Every engine-logic change of the phase must show a recompute in its stage (next section).
4. **Phase 1 only:** run the block again **on a different calendar day** with the same build. Compare the two Phase 1 exports (`compare-baseline.ts <first $OUT> <second $OUT>`); expect `0 differences`. Any difference is a clock-dependent figure. The 0.3b reruns came minutes after the reference, and the `month_close` version, for one, is resolved at `now()`.

## Reading a phase-exit compare

The recalculation does not always recompute. It reuses work whose input hash is unchanged:

| Stage | Reused when | Hash includes | Job result |
| --- | --- | --- | --- |
| Actuals (plan 2.4), every day | actuals input hash unchanged | `ACTUALS_ENGINE_VERSION` (`src/periods/actuals-runner.service.ts:264`) | `reused: true`; recomputed: `reused: false` |
| Calculation run (plan 2.5), draft day (10–14 Nov) | run input hash unchanged | `RUN_ENGINE_VERSION` = accounting + KPI + valuation engine versions (`src/accounting/run-input-hash.ts:12,21`) | `calculation: unchanged`; recomputed: `validated` (or `failed`) |
| In-review day (7–9 Nov) | always kept (lifecycle ≠ draft, `src/accounting/accounting-run.service.ts:121-131`) | — | `calculation: revision_locked`. No new run and no proposal: a changed hash only marks the revision stale (`src/reconciliation/workflow-revision-hooks.ts:40-52`), and all three are already stale in this dump. **These days never show an engine change, bumped or not.** |
| Approved day (1–6 Nov) | always kept | — | `calculation: revision_locked`. The approved figures stay. A changed hash (inputs, policies, or a bumped engine version) opens or refreshes the change proposal with a preview from the current engine (`period-change-proposals/…` figures). An unchanged hash does nothing (`workflow-revision-hooks.ts:40-52`, `src/reconciliation/proposal-writer.ts:271-273`). Today 1, 2, 4 and 6 Nov have an open proposal; 3 and 5 Nov have none |

**The baseline outcome** was the same on all three 2026-11-29 runs. There were 14 jobs, all `completed`:
- actuals reused 14 of 14;
- calculation `validated` 5 (draft, 10–14 Nov);
- calculation `revision_locked` 9: 6 approved (1–6 Nov) and 3 in review (7–9 Nov).

The engine-version table showed `calculation | 2.9.0+kpi.2.7.11+val.2.8.1 | 5` and no new actuals runs. The 5 draft days are recomputed on every restore of this dump. Their stored runs (15 Nov) were made by the same engine as now but carry a different input hash.

**What the reports show.**
- Downtime, OEE, loss tree and reconciliation trend read the shown revision's **stored run** (`SHOWN`, `src/v2/reports/report-sql.ts:21-40`): the approved revision's run, else the open revision's run. The loss statement also reads stored runs, by revision.
- Only two things are computed at read time:
  - the grouping (day, week and month keys and their boundaries);
  - the downtime report's calendar basis. It holds day boundaries plus calendar-time downtime KPIs read live from `production_events` (`src/v2/reports/calendar-basis-sql.ts`).
- So engine-output changes reach the report figures only through the recomputed draft days (10–14 Nov). For approved days, a changed hash reaches only the proposal figures.

How to read a result:

- **Every phase-exit run records the job-outcome table and the engine-version table** next to the compare result.
- **After any engine-logic change in a phase, that stage's rows must show a recompute, whatever the difference count:**
  - for an actuals change, actuals runs recomputed (`actuals_reused = false`) with the new `ACTUALS_ENGINE_VERSION` in the engine-version table;
  - for an accounting, KPI or valuation change, the draft days recomputed.
- **A changed stage that shows only reuse means a missed engine-version bump: a defect, not a pass.** On this dump the 5 draft days are recomputed on every restore anyway. So for a calculation change, the proof is the engine-version table: the new calculation runs must carry a `RUN_ENGINE_VERSION` other than `2.9.0+kpi.2.7.11+val.2.8.1`.

## What the export contains

Each unit (POLY1, DRY1, Extruder1, BAG1) is read with `unitIds=<id>`. The window is `2026-10-31T20:30:00Z` → `2026-11-14T20:30:00Z` (1 Nov 00:00 → 15 Nov 00:00 Tehran). Keys are `<report>/<unitCode>/…`:

| Key prefix | Source |
| --- | --- |
| `loss-statement-provisional`, `loss-statement-approved` | `GET /v2/reports/loss-statement?revision=…` (every page) |
| `loss-tree-reason/<unit>/<date>`, `loss-tree-kind/<unit>/<date>` | `GET /v2/reports/loss-tree?groupBy=reason\|kind`, one plant day (00:00 → 00:00 Tehran) per call |
| `downtime-day` | `GET /v2/reports/downtime?groupBy=day` |
| `oee-day`, `oee-week` | `GET /v2/reports/oee?groupBy=day\|week` |
| `reconciliation-trend-month` | `GET /v2/reports/reconciliation-trend?groupBy=month` |
| `period-change-proposals/<unit>/<date>[/<shift>]` | open proposals of each period, `GET /v2/production-periods/{id}/change-proposals` (there is no `GET /v2/period-change-proposals` list) |

These are left out:
- ids, id lists and timestamps (`…Id`, `…Ids`, `…At`, `id`, `fingerprint`, `etag`, `rowVersion`);
- the response clock (`asOf`).

Decimals stay strings and are compared as strings.

**Coverage limits.** Each phase exit must read its compare with these in mind:

- **Only Extruder1 has production periods in the window.** For POLY1, DRY1 and BAG1, every period-based report is empty: totals `"0"`, loss-tree `periods` 0, data-quality notes `["no_data"]`.
- **The other three units' only content is `downtime-day/<unit>/calendarBasis/*`.** It holds the plant days on the 06:00 boundaries, which is useful for P1 day-cut changes. It also holds calendar-time downtime KPIs read live from `production_events`: downtime total and unplanned, stop count, calendar availability, and MTBF (unavailable: no failures).
- **OEE values are null for every unit, day and week, Extruder1 included** (`no_data` / `actuals_missing`). The baseline cannot catch an OEE calculation regression in Phases 1–3. It checks only the OEE keys (Saturday weeks) and the row and missing counts.
- **Engine-output changes reach the report figures only through the 5 recomputed draft days** (10–14 Nov; see "What the reports show"). In-review days (7–9 Nov) never show them. Approved days (1–6 Nov) show them only in the proposal figures, and only when the hash changes.
- EXT-Line2 is not exported; it has no events and no periods in the window.

## Corrected baseline (4.11b)

Task 4.11b regenerates the two test weeks on the corrected setup (2 × 12 h from 06:00, Extruder1 per shift, the full HDPE line) and exports `test/baseline/hdpe-2026-11.json`, the baseline of Phases 5–8. Code: `scripts/marun-train/seed-marun-train.ts` (configuration), `scripts/marun-train/seed-test-weeks.ts` (1–14 Nov through the MQTT intake).

Since P7 (7.7e) the seeder publishes no Extruder1 "No powder feed" (`FEED-STARVED`) twin of the six POLY1 and DRY1 stops: the app derives that starvation (7.7a), the declared PLA figures and the totaliser keep their values, and a fresh run differs from `hdpe-2026-11.json` by the missing twin stops (27 gateway stops instead of 33), which the P7 exit compare explains.

### Successor baseline after P7 and P8 (OD6)

From the P8 exit on, the reference of a compare is **`test/baseline/hdpe-2026-11-corrected-p7.json`**; `hdpe-2026-11.json` stays as the 4.11b record and is never an output again. The successor is export B of the P8 exit (8.4c, 8 Dec 2026), copied byte for byte from `D:/HMI_Project_Usama/backups/baseline-runs/hdpe-2026-11-p8-exit-b-reseed-20261208T113658Z.json`: the dev stack after clearing and reseeding the test weeks with 7.7e (no twin stops), 17 revision-locked, 2 unchanged and 7 validated periods, 0 open proposals. Against `hdpe-2026-11.json` it has 531 differences, all in the classes of the P8 exit dev-stack report (plant-total basis, P5 statement figures and product filter basis, FX-provisional keys removed, 6 gateway stops fewer, the starvation origin key, BAG1 calendar-basis unplanned time, Extruder1 state samples, controllable availability, coded downtime ratio, the 6 Nov quality lot); the statement totals (9,408 / 8,942.866 / 465.134 t, unaccounted 57.333 t), downtime 47,820 s and the 27 stops are unchanged. Engine changes after the export (final wave: KPI 2.14.6 twin stop count, 2.14.7 equivalent downtime origin cells) change no figure of the seed, which has no twin stops and no upstream slowdowns.

**Before a deploy (pre-deploy checks).** Run `p7-hygiene-facts.sql` read-only; its pre-deploy sections must be empty: (o1) and (o2) are cleaned per plant with `shift-instance-cleanup.sql`, and (o3), open RCA recommendations of events retracted before the D15 withdrawal shipped, with `retracted-rca-cleanup.sql` (owner-approved run, one plant per run).

**After a deploy that bumps the engine (final review M3).** A KPI or accounting engine bump changes no stored run until its periods are recalculated: `RUN_ENGINE_VERSION` is part of a run's input hash, so the recalculation below makes a new run for every period, and an unchanged input set makes none. Until then, HDPE-TRAIN runs from before KPI 2.14.7 lack the per-origin `downtime_equivalent` rows, so a multi-unit scope still counts a slowdown twice (once at the origin, once as the derived starvation downstream). After the deploy, queue every HDPE-TRAIN period with one call per window of at most 92 days. Run it as a period writer with a tenant-wide grant (the plant's SuperAdmin `admin@hdpe-train.mpc`). Leaving out `unitIds` covers every unit:

```bash
TENANT_ID=433c1a69-7a32-4b32-ab20-c4139423abd2   # HDPE-TRAIN
curl -sS -X POST "$BASELINE_API/v2/production-periods/recalculate" -H "Authorization: Bearer $TOKEN" -H "X-Tenant-Id: $TENANT_ID" -H "Idempotency-Key: $(node -p 'crypto.randomUUID()')" -H "Content-Type: application/json" -d '{"from":"2026-10-01T00:00:00Z","to":"2026-12-31T00:00:00Z"}'   # 202 {"queued":N}
```

The worker runs the queued jobs. Before comparing, wait until each period's latest run (`GET /v2/production-periods/{id}/runs`) records the new engine (`kpi.2.14.7`). On an approved or revision-locked period, a changed figure becomes a change proposal to review and never an overwrite. A later window needs another call with a new Idempotency-Key.

Target (ledger ruling 34, the owner's 7 Dec standing go): the **dev stack** — the dev API on 4004, the dev database `proact` and the dev broker `proact-mqtt-1` (Compose service `mqtt`). The throwaway pair below stays for the determinism rerun (plan 4.11b Step 5).

Rules for every line below (A35):

- Every line sets its database, `PROCESS_ROLE` and broker values itself and runs where no `.env` is read for them.
- Set `MARUN_TRAIN_PASSWORD` and `BASELINE_PASSWORD` in the shell beforehand; never write them down.
- `seed-test-weeks.ts` refuses the dev API (4004) and the dev broker (host `mqtt`, ports 1884, 1885, 8884, 8885) unless `--dev-db`.

### Primary: the dev stack

The dev backend and worker run with `docker-compose.devdb.yml` (without it every sign-in breaks). HDPE-TRAIN already exists there: the seeder **supersedes** its older setup, it never deletes the tenant (P4 review #2). It publishes a 06:00 Extruder1 override first when the override in force starts the day elsewhere, adds the corrected crew rotations, then publishes a new 2 × 12 h site calendar version that regenerates instances from 17 Oct, and rejects the provisioning computed loss-accounting draft (P4 review #6).

```bash
docker exec proact-postgres pg_dump -U postgres -Fc proact > D:/HMI_Project_Usama/backups/proact-$(date -u +%Y%m%d)-before-p4-marun.dump
# the connection the seeder saves is used by the containers: the broker's password listener on the Compose network
PROACT_API_URL=http://127.0.0.1:4004 MARUN_TRAIN_MQTT_URL=mqtt://mqtt:1885 npx ts-node scripts/marun-train/seed-marun-train.ts
# the publisher runs on this host: the same listener through its host port
PROACT_API_URL=http://127.0.0.1:4004 MARUN_TRAIN_MQTT_URL=mqtt://127.0.0.1:1885 MARUN_TRAIN_MQTT_USER=proact-sim MARUN_TRAIN_MQTT_PASSWORD=proact-sim-dev npx ts-node scripts/marun-train/seed-test-weeks.ts --dev-db
```

The configuration seeder stores the connection with the dev password listener's read-only `proact-test` account; the test-weeks publisher has no default user and must publish as the read-write simulated gateway `proact-sim` (public dev passwords in `docker/mosquitto/passwd`) — `proact-test` is refused ("Not authorized"), 4.11b. Export with `BASELINE_API=http://127.0.0.1:4004/api` and the export line below.

### Determinism rerun: the throwaway pair (plan 4.11b Steps 2 and 5)

Database `proact_seedweeks_test` on proact-test-postgres (127.0.0.1:5434), broker container `proact-seedweeks-mqtt` on 127.0.0.1:1895, API on 4014. The `eclipse-mosquitto` 2.x images ship `/mosquitto-no-auth.conf` (anonymous listener on 1883), the file the plan's line names.

```bash
docker exec proact-test-postgres dropdb -U postgres --if-exists proact_seedweeks_test   # stop the 4014 server first
docker exec proact-test-postgres createdb -U postgres proact_seedweeks_test
docker run -d --rm --name proact-seedweeks-mqtt -p 127.0.0.1:1895:1883 eclipse-mosquitto:2.1.2-alpine mosquitto -c /mosquitto-no-auth.conf
```

Start the API in a second terminal as in "Restore and run", with `DB_NAME=proact_seedweeks_test` instead of `proact_baseline` (same empty working directory, `PORT=4014`, `WORKER_PORT=4015`, `PROCESS_ROLE=all`, `DB_MIGRATIONS_RUN=true`). Then, from `server/pro-act-backend`:

```bash
SEED_ENV="DB_HOST=127.0.0.1 DB_PORT=5434 DB_NAME=proact_seedweeks_test DB_USERNAME=postgres DB_USER=postgres DB_PASSWORD=postgres PROCESS_ROLE=api"
env $SEED_ENV PROACT_API_URL=http://127.0.0.1:4014 MARUN_TRAIN_MQTT_URL=mqtt://127.0.0.1:1895 npx ts-node scripts/marun-train/seed-marun-train.ts
env $SEED_ENV PROACT_API_URL=http://127.0.0.1:4014 MARUN_TRAIN_MQTT_URL=mqtt://127.0.0.1:1895 npx ts-node scripts/marun-train/seed-test-weeks.ts
```

### Export (either target)

```bash
OUT=D:/HMI_Project_Usama/backups/baseline-runs/hdpe-2026-11-corrected-$(date -u +%Y%m%dT%H%M%SZ).json
BASELINE_API=http://127.0.0.1:4014/api BASELINE_EMAIL=admin@hdpe-train.mpc BASELINE_OUT="$OUT"   BASELINE_WINDOW_FROM=2026-11-01T02:30:00Z BASELINE_WINDOW_TO=2026-11-15T02:30:00Z   npx ts-node scripts/foundation/export-baseline.ts   # no BASELINE_DUMP: meta dumpFile reads "seeded"; 4004 on the dev stack
```

Checks before the export is copied to `test/baseline/hdpe-2026-11.json` (Step 4):

- every Extruder1 day of 1–14 Nov has Day and Night periods, except 4 and 11 Nov, accounted per day after reza approved sara's requests;
- Extruder1 OEE is not null on any day (the measured totaliser; the as-is baseline had `actuals_missing` everywhere) and `state_coverage` reads 1 (the replay sends Extruder1's RUN / STOP state every minute since the P5 exit, DECISIONS 2026-12-08; before it, every second was unknown and OEE was null with `no_known_time`);
- 10 Nov Night keeps its identity review item; 1–6 Nov approved, 7–9 in review, 1–4 certified; investigation A Closed, B Monitoring, C Analysis, D Draft — the seeder's tally names any move a gate refused.

Afterwards stop the 4014 server and the broker (`docker stop proact-seedweeks-mqtt`), and drop `proact_seedweeks_test`.
