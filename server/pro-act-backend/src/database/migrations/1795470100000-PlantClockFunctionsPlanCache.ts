import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * `plant_day_start_on` as created by 1794800100000, for `down`. Kept verbatim: the spec compares it with that
 * migration's statement.
 */
const DAY_START_ON_SQL = `
CREATE OR REPLACE FUNCTION "plant_day_start_on"(p_tenant uuid, p_date date) RETURNS time
LANGUAGE sql STABLE PARALLEL SAFE AS $fn$
  SELECT r."day_start"
    FROM (
      SELECT v."operational_day_start" AS "day_start", v."version", v."effective_from",
             CASE WHEN v."effective_from" > p_date THEN 2
                  WHEN v."effective_to" IS NULL OR p_date < v."effective_to" THEN 0
                  ELSE 1 END AS "rank"
        FROM "calendar_versions" v
        JOIN "sites" s ON s."id" = v."site_id" AND s."tenant_id" = v."tenant_id" AND s."is_default"
       WHERE v."tenant_id" = p_tenant AND v."unit_id" IS NULL AND v."state"::text = 'published'
    ) r
   ORDER BY r."rank",
            CASE WHEN r."rank" = 1 THEN r."effective_from" END DESC NULLS LAST,
            CASE WHEN r."rank" = 2 THEN r."effective_from" END ASC NULLS LAST,
            r."version" DESC
   LIMIT 1
$fn$`;

/** `plant_operational_date` as created by 1794800100000, for `down`. */
const OPERATIONAL_DATE_SQL = `
CREATE OR REPLACE FUNCTION "plant_operational_date"(p_tenant uuid, p_at timestamptz) RETURNS date
LANGUAGE sql STABLE PARALLEL SAFE AS $fn$
  SELECT CASE WHEN ((d."local_date" + d."day_start") AT TIME ZONE d."zone") <= p_at
              THEN d."local_date" ELSE d."local_date" - 1 END
    FROM (
      SELECT z."zone", z."local_date", "plant_day_start_on"(p_tenant, z."local_date") AS "day_start"
        FROM (
          SELECT t."timezone" AS "zone", (p_at AT TIME ZONE t."timezone")::date AS "local_date"
            FROM "tenants" t
           WHERE t."id" = p_tenant AND NULLIF(t."timezone", '') IS NOT NULL
        ) z
    ) d
   WHERE d."day_start" IS NOT NULL
$fn$`;

/** The same query as `DAY_START_ON_SQL`, in PL/pgSQL. */
const DAY_START_ON_PLPGSQL = `
CREATE OR REPLACE FUNCTION "plant_day_start_on"(p_tenant uuid, p_date date) RETURNS time
LANGUAGE plpgsql STABLE PARALLEL SAFE AS $fn$
BEGIN
  RETURN (
SELECT r."day_start"
    FROM (
      SELECT v."operational_day_start" AS "day_start", v."version", v."effective_from",
             CASE WHEN v."effective_from" > p_date THEN 2
                  WHEN v."effective_to" IS NULL OR p_date < v."effective_to" THEN 0
                  ELSE 1 END AS "rank"
        FROM "calendar_versions" v
        JOIN "sites" s ON s."id" = v."site_id" AND s."tenant_id" = v."tenant_id" AND s."is_default"
       WHERE v."tenant_id" = p_tenant AND v."unit_id" IS NULL AND v."state"::text = 'published'
    ) r
   ORDER BY r."rank",
            CASE WHEN r."rank" = 1 THEN r."effective_from" END DESC NULLS LAST,
            CASE WHEN r."rank" = 2 THEN r."effective_from" END ASC NULLS LAST,
            r."version" DESC
   LIMIT 1
  );
END
$fn$`;

/** The same query as `OPERATIONAL_DATE_SQL`, in PL/pgSQL. */
const OPERATIONAL_DATE_PLPGSQL = `
CREATE OR REPLACE FUNCTION "plant_operational_date"(p_tenant uuid, p_at timestamptz) RETURNS date
LANGUAGE plpgsql STABLE PARALLEL SAFE AS $fn$
BEGIN
  RETURN (
SELECT CASE WHEN ((d."local_date" + d."day_start") AT TIME ZONE d."zone") <= p_at
              THEN d."local_date" ELSE d."local_date" - 1 END
    FROM (
      SELECT z."zone", z."local_date", "plant_day_start_on"(p_tenant, z."local_date") AS "day_start"
        FROM (
          SELECT t."timezone" AS "zone", (p_at AT TIME ZONE t."timezone")::date AS "local_date"
            FROM "tenants" t
           WHERE t."id" = p_tenant AND NULLIF(t."timezone", '') IS NOT NULL
        ) z
    ) d
   WHERE d."day_start" IS NOT NULL
  );
END
$fn$`;

/**
 * P7 perf C (P4 exit EXPLAIN: about 3–4 ms per row re-dated by `trg_production_events_day`, against 0.1–0.4 ms for
 * the same rule in the re-derive statement). A SQL function whose body has a FROM clause is never inlined, and its
 * parsed plan lives only as long as the calling statement. The trigger runs one statement per row, so
 * `plant_operational_date` and the nested `plant_day_start_on` were parsed and planned again for every row.
 * PL/pgSQL keeps each statement's plan for the session. Each function still returns the same query (one row at most:
 * a tenant by id, a `LIMIT 1`), so results do not change. `down` restores the SQL functions.
 */
export class PlantClockFunctionsPlanCache1795470100000
  implements MigrationInterface
{
  name = 'PlantClockFunctionsPlanCache1795470100000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(DAY_START_ON_PLPGSQL);
    await queryRunner.query(OPERATIONAL_DATE_PLPGSQL);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(DAY_START_ON_SQL);
    await queryRunner.query(OPERATIONAL_DATE_SQL);
  }
}
