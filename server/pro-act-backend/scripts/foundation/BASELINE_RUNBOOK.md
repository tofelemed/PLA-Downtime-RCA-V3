# Baseline runbook: HDPE-TRAIN 1–14 Nov as-is snapshot (Task 0.3, F0 step 1)

This runbook exports the HDPE-TRAIN report figures of 1–14 Nov 2026 **as they are**, including the wrong 3 × 8 h calendar and the 00:00 day cut. It also compares two exports with zero tolerance. It catches unintended changes in Phases 1–3. It is not the truth about Marun: Task 4.11 makes the corrected baseline, `hdpe-2026-11.json`.

- Exporter: `scripts/foundation/export-baseline.ts` → `test/baseline/hdpe-2026-11-asis.json`
- Compare: `scripts/foundation/compare-baseline.ts <before.json> <after.json>`
  - exit 0: `0 differences`;
  - exit 1: differences;
  - exit 2: usage or read error.
- Time facts: `scripts/foundation/time-facts.sql` → `docs/foundation/time-facts-2026-11-29.txt`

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
docker exec -i proact-test-postgres psql -v ON_ERROR_STOP=1 -U postgres -d proact_baseline < scripts/foundation/time-facts.sql > ../../docs/foundation/time-facts-2026-11-29.txt   # 0.3b only; add the run time as the file's first line
BASELINE_DUMP="$DUMP" BASELINE_OUT=test/baseline/hdpe-2026-11-asis.json npx ts-node scripts/foundation/export-baseline.ts
```

After the export, stop the server (Ctrl+C in its terminal). Check that `netstat -ano | grep -E ':4014 .*LISTENING'` prints nothing.

Notes:

- The exporter sends GET requests only (after the sign-in), paced under the API rate limit.
  - It prints one `exporting <unit>` line per unit on stderr, then the figure and request count on stdout. On 2026-11-29 that was 5302 figures and 151 requests.
  - Any non-2xx answer, a response for another plant, or a figure key produced twice stops it with exit 1 and no file is written.
- **Differences from the plan's Step 8**, which is the block as first written in this file:
  - The plan started the server with `cross-env … npm run start` from `server/pro-act-backend`. That would load the developer's `.env` for every key the line does not set.
  - It ran `npm run testdb:up`.
  - It took the dump on every run.

## Prove determinism

Restore and run again (the block above, server stopped first). Use `BASELINE_OUT=test/baseline/hdpe-2026-11-asis.rerun.json` and skip the time-facts line. Then compare:

```bash
npx ts-node scripts/foundation/compare-baseline.ts test/baseline/hdpe-2026-11-asis.json test/baseline/hdpe-2026-11-asis.rerun.json
```

Expect `0 differences`, then delete the rerun file. On 2026-11-29 the result was `0 differences`.

**Rerun the export on a different calendar day at least once (at Phase 1 exit) to catch clock-dependent figures.** The 0.3b rerun came 6 minutes after the first run, and the `month_close` version, for one, is resolved at `now()`.

## After each of Phases 1–3

1. Restore and run from the **same dump**, on that phase's build.
2. Export to a new file, e.g. `test/baseline/hdpe-2026-11-asis.p1.json`. Never overwrite the committed baseline.
3. Compare the new file with `test/baseline/hdpe-2026-11-asis.json`. Every difference must map to a fault ID fixed in that phase.
4. Record the job-outcome table next to the compare result (next section).

## Reading a phase-exit compare

The recalculation does not always recompute. It reuses work whose input hash is unchanged:

| Stage | Reused when | Hash includes | Job result |
| --- | --- | --- | --- |
| Actuals (plan 2.4) | actuals input hash unchanged | `ACTUALS_ENGINE_VERSION` (`src/periods/actuals-runner.service.ts:264`) | `reused: true`; recomputed: `reused: false` |
| Calculation run (plan 2.5), draft day | run input hash unchanged | `RUN_ENGINE_VERSION` = accounting + KPI + valuation engine versions (`src/accounting/run-input-hash.ts:12,21`) | `calculation: unchanged`; recomputed: `validated` (or `failed`) |
| Approved day | always kept | — | `calculation: revision_locked`. The approved figures stay. The current engine's result appears only as an open change proposal (`period-change-proposals/…` figures) |

**The baseline outcome** was the same on both 2026-11-29 runs. There were 14 jobs, all `completed`:
- actuals reused 14 of 14;
- calculation `validated` 5 (10–14 Nov) and `revision_locked` 9 (1–9 Nov).

The 5 draft days are recomputed on every restore of this dump. Their stored runs (15 Nov, engine `2.9.0+kpi.2.7.11+val.2.8.1`) carry a different input hash than the same engine computes now.

How to read a result:

- **Every phase-exit run records the job-outcome table** (the `SELECT state, actuals_reused, calculation …` line above) next to the compare result.
- **"0 differences" with every job reused (`reused: true`, `unchanged`, `revision_locked`) after an engine-logic change is a defect, not a pass.** It means the change forgot to bump its engine version constant. For example, an actuals change that still shows 14 of 14 `actuals_reused = true` did not bump `ACTUALS_ENGINE_VERSION`.
- Read-time reports are computed on every request, so their changes show without any recalculation: downtime, OEE, loss tree and reconciliation trend.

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

Only Extruder1 has production periods in the window. For POLY1, DRY1 and BAG1 the loss statement carries only its envelope figures. EXT-Line2 is not exported; it has no events and no periods in the window.
