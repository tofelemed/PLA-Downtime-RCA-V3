# Baseline runbook: HDPE-TRAIN 1–14 Nov as-is snapshot (Task 0.3, F0 step 1)

Exports the HDPE-TRAIN report figures of 1–14 Nov 2026 **as they are** (wrong 3 × 8 h calendar and 00:00 day
cut included) and compares two exports with zero tolerance. It catches unintended changes in Phases 1–3; it
is not the truth about Marun (Task 4.11 makes the corrected baseline `hdpe-2026-11.json`).

- Exporter: `scripts/foundation/export-baseline.ts` → `test/baseline/hdpe-2026-11-asis.json`
- Compare: `scripts/foundation/compare-baseline.ts <before.json> <after.json>` (exit 0 = `0 differences`,
  1 = differences, 2 = usage or read error)
- Time facts: `scripts/foundation/time-facts.sql` → `docs/foundation/time-facts-2026-11-29.txt`

> **The throwaway DB lives in RAM** (`docker-compose.testdb.yml` mounts its data dir on tmpfs).
> `proact_baseline` is lost on any container restart or `npm run testdb:down`, so every run restores from
> the dump file. **Never run `testdb:down` in the middle of an export.**

## Before you start

1. **Owner go-ahead.** Ask the owner: "May I dump `proact` read-only from proact-postgres and restore it into
   proact-test-postgres as `proact_baseline`?" Do not continue without an explicit yes.
2. Task 0.5b (validated configuration) is green: the start line below relies on it, never on `.env`.
3. Only `proact_baseline` is used on proact-test-postgres; never `proact_test` (the integration harness
   recreates its schema) and never `proact` on proact-postgres (read by the dump only).

## Restore and run

The start line sets every value it needs itself and never relies on the untracked `.env`.
`DB_MIGRATIONS_RUN=true` makes the branch's migrations run on boot (`run-migrations-on-boot.ts` is opt-in).
Long raw and sample retention means no sweep deletes window data on a later re-run (throwaway DB only).
The export line sets four `BASELINE_*` values; `BASELINE_PASSWORD` must already be set in the operator's
shell and is never written down.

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

Notes:

- Run the `cross-env …` line from `server/pro-act-backend`; if `cross-env` is not on the shell's `PATH`, prefix
  it with `npx` (it is a dev dependency of the backend).
- The exporter sends GET requests only (after the sign-in), paced under the API rate limit; it prints one
  `exporting <unit>` line per unit on stderr and the figure count on stdout. Any non-2xx answer, a response
  for another plant, or a figure key produced twice stops it with exit 1 and no file is written.

## Prove determinism

Restore again (stop the server, drop and recreate `proact_baseline`, then the steps above), export to
`test/baseline/hdpe-2026-11-asis.rerun.json`, and compare:

```bash
docker exec proact-test-postgres dropdb -U postgres --if-exists proact_baseline   # server stopped first
# createdb … export: the restore-and-run lines above, with BASELINE_OUT=test/baseline/hdpe-2026-11-asis.rerun.json
npx ts-node scripts/foundation/compare-baseline.ts test/baseline/hdpe-2026-11-asis.json test/baseline/hdpe-2026-11-asis.rerun.json
```

Expect `0 differences`, then delete the rerun file.

## After each of Phases 1–3

Restore from the **same dump** (steps above, on that phase's code), export to a new file and compare it with
`test/baseline/hdpe-2026-11-asis.json`. Every difference must map to a fault ID fixed in that phase.

## What the export contains

Per unit (POLY1, DRY1, Extruder1, BAG1; each report read with `unitIds=<id>`), window
`2026-10-31T20:30:00Z` → `2026-11-14T20:30:00Z` (1 Nov 00:00 → 15 Nov 00:00 Tehran), keys `<report>/<unitCode>/…`:

| Key prefix | Source |
| --- | --- |
| `loss-statement-provisional`, `loss-statement-approved` | `GET /v2/reports/loss-statement?revision=…` (every page) |
| `loss-tree-reason/<unit>/<date>`, `loss-tree-kind/<unit>/<date>` | `GET /v2/reports/loss-tree?groupBy=reason\|kind`, one plant day (00:00 → 00:00 Tehran) per call |
| `downtime-day` | `GET /v2/reports/downtime?groupBy=day` |
| `oee-day`, `oee-week` | `GET /v2/reports/oee?groupBy=day\|week` |
| `reconciliation-trend-month` | `GET /v2/reports/reconciliation-trend?groupBy=month` |
| `period-change-proposals/<unit>/<date>[/<shift>]` | open proposals of each period, `GET /v2/production-periods/{id}/change-proposals` (there is no `GET /v2/period-change-proposals` list) |

Ids, id lists, timestamps (`…Id`, `…Ids`, `…At`, `id`, `fingerprint`, `etag`, `rowVersion`) and the response
clock (`asOf`) are left out; decimals stay strings and are compared as strings.
