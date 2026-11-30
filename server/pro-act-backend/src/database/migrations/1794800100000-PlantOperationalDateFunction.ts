import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Day start in force on `p_date`, resolved like `resolveDayStart` (domain/time/day-start-resolution.ts) over
 * the published site versions of the plant's default site: the highest version covering the date (rank 0);
 * else the highest version of the latest one that started before it (rank 1: a gap or after the last
 * version); else the highest version of the earliest one (rank 2: before the first version). `state` is
 * compared as text so the body never parses an enum literal.
 */
const DAY_START_ON = `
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

/**
 * Production day of an instant, like `PlantClock.operationalDateAt`: the local date `d0` of `p_at` in the
 * plant zone if the day `d0` has started (wall time `d0` + its day start, in the zone), else `d0 − 1`.
 */
const OPERATIONAL_DATE = `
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

/**
 * The plant clock in SQL (Task 1.3) for cross-tenant SQL that cannot call `loadPlantClock`:
 * `plant_day_start_on(tenant, date)` and `plant_operational_date(tenant, instant)`, both NULL when the plant
 * has no zone or no published site calendar (an unknown zone name raises, as the loader refuses it). The
 * integration spec pins them equal to `PlantClock` on boundary, gap, pre-first-version and DST instants.
 */
export class PlantOperationalDateFunction1794800100000
  implements MigrationInterface
{
  name = 'PlantOperationalDateFunction1794800100000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(DAY_START_ON);
    await queryRunner.query(OPERATIONAL_DATE);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP FUNCTION IF EXISTS "plant_operational_date"(uuid, timestamptz)`,
    );
    await queryRunner.query(
      `DROP FUNCTION IF EXISTS "plant_day_start_on"(uuid, date)`,
    );
  }
}
