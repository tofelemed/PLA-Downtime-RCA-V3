import { MigrationInterface, QueryRunner } from 'typeorm';

const BATCH_SIZE = 5000;

/** `physical_type = 'production_loss' AND declared_figures IS NOT NULL` of the row aliased `e`. */
const DECLARED = `(e."physical_type"::text = 'production_loss' AND e."declared_figures" IS NOT NULL)`;

/**
 * Production date and shift of an event (I10): the instant read is the window midpoint for a closed declared
 * loss, else the start; the date is the `local_date` of the unit's shift instance holding that instant, else
 * the plant clock's date. The shift is named only for a closed declared loss whose window is exactly the pieces
 * of one shift of that date, and never when those pieces are the whole date (a day window, a 24 h shift).
 */
const EVENT_PRODUCTION_DAY = `
CREATE OR REPLACE FUNCTION "event_production_day"(p_tenant uuid, p_unit uuid, p_start timestamptz,
  p_end timestamptz, p_declared boolean)
RETURNS TABLE ("production_date" date, "shift_name" varchar)
LANGUAGE sql STABLE AS $fn$
  WITH a AS (
    SELECT CASE WHEN p_declared AND p_end IS NOT NULL THEN p_start + (p_end - p_start) / 2 ELSE p_start END AS "at"
  ), d AS (
    SELECT COALESCE(
      (SELECT si."local_date"
         FROM (SELECT x."local_date", x."utc_end" FROM "shift_instances" x
                WHERE x."unit_id" = p_unit AND x."tenant_id" = p_tenant AND x."utc_start" <= a."at"
                ORDER BY x."utc_start" DESC LIMIT 1) si
        WHERE a."at" < si."utc_end"),
      "plant_operational_date"(p_tenant, a."at")) AS "production_date"
      FROM a
  )
  SELECT d."production_date",
         CASE WHEN NOT p_declared OR p_end IS NULL THEN NULL ELSE (
           SELECT s."shift_name"
             FROM (SELECT x."shift_name", min(x."utc_start") AS "first_start", max(x."utc_end") AS "last_end",
                          count(*) AS "pieces"
                     FROM "shift_instances" x
                    WHERE x."tenant_id" = p_tenant AND x."unit_id" = p_unit AND x."local_date" = d."production_date"
                    GROUP BY x."shift_name") s
            WHERE s."first_start" = p_start AND s."last_end" = p_end
              AND s."pieces" < (SELECT count(*) FROM "shift_instances" y
                                 WHERE y."tenant_id" = p_tenant AND y."unit_id" = p_unit AND y."local_date" = d."production_date")
            ORDER BY s."shift_name" LIMIT 1) END::varchar
    FROM d
$fn$`;

/**
 * The one owner of `production_date` / `shift_name` (D-P4-1): a declared gateway event keeps the values the
 * gateway wrote (`EventIngestService.setDeclaredDay`); every other row is derived again on each write.
 */
const SET_DAY_FUNCTION = `
CREATE OR REPLACE FUNCTION "production_events_set_day"() RETURNS trigger LANGUAGE plpgsql AS $fn$
DECLARE
  v_declared boolean := NEW."physical_type"::text = 'production_loss' AND NEW."declared_figures" IS NOT NULL;
BEGIN
  IF v_declared AND NEW."source_connection_id" IS NOT NULL AND NEW."production_date" IS NOT NULL THEN
    RETURN NEW;
  END IF;
  SELECT d."production_date", d."shift_name" INTO NEW."production_date", NEW."shift_name"
    FROM "event_production_day"(NEW."tenant_id", NEW."unit_id", NEW."start_time", NEW."end_time", v_declared) d;
  RETURN NEW;
END $fn$`;

/**
 * One batch of the backfill, in id order after `$1`: a declared event whose latest source revision states a
 * `productionDate` (a gateway PLA) takes it and its `shiftName`; every other row (legacy feed rows linked to a
 * connection included) is derived. Returns the batch's last id (none when the table is done).
 */
const BACKFILL_BATCH = `
WITH b AS (
  SELECT "id" FROM "production_events" WHERE $1::uuid IS NULL OR "id" > $1::uuid ORDER BY "id" LIMIT ${BATCH_SIZE}
), v AS (
  SELECT e."id",
         CASE WHEN g."production_date" IS NOT NULL THEN g."production_date" ELSE d."production_date" END AS "production_date",
         CASE WHEN g."production_date" IS NOT NULL THEN g."shift_name" ELSE d."shift_name" END AS "shift_name"
    FROM b
    JOIN "production_events" e ON e."id" = b."id"
    LEFT JOIN LATERAL (
      SELECT CASE WHEN r."source_facts" ->> 'productionDate' ~ '^\\d{4}-\\d{2}-\\d{2}$'
                  THEN (r."source_facts" ->> 'productionDate')::date END AS "production_date",
             LEFT(r."source_facts" ->> 'shiftName', 64)::varchar AS "shift_name"
        FROM "event_revisions" r
       WHERE r."event_id" = e."id" AND r."kind"::text = 'source' AND ${DECLARED}
       ORDER BY r."revision" DESC LIMIT 1
    ) g ON true
    CROSS JOIN LATERAL "event_production_day"(e."tenant_id", e."unit_id", e."start_time", e."end_time", ${DECLARED}) d
), u AS (
  UPDATE "production_events" e SET "production_date" = v."production_date", "shift_name" = v."shift_name"
    FROM v WHERE e."id" = v."id"
)
SELECT (SELECT "id" FROM b ORDER BY "id" DESC LIMIT 1)::text AS "last"`;

/**
 * Task 4.1 (I10, part 1): `production_events.production_date` / `shift_name`, the SQL rule
 * `event_production_day`, a batched backfill of every stored row, the declared-day index and the trigger that
 * owns both columns from now on. The backfill walks the table by id (a row the rule cannot date stays NULL and
 * is not visited again).
 */
export class ProductionEventDay1795100000000 implements MigrationInterface {
  name = 'ProductionEventDay1795100000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "production_events" ADD "production_date" date, ADD "shift_name" character varying(64)`,
    );
    await queryRunner.query(EVENT_PRODUCTION_DAY);
    let last: string | null = null;
    do {
      const rows = (await queryRunner.query(BACKFILL_BATCH, [last])) as Array<{
        last: string | null;
      }>;
      last = rows[0]?.last ?? null;
    } while (last !== null);
    await queryRunner.query(
      `CREATE INDEX "IDX_production_events_declared_day" ON "production_events" ("tenant_id", "unit_id", "production_date") WHERE "declared_figures" IS NOT NULL AND "retracted_at" IS NULL`,
    );
    await queryRunner.query(SET_DAY_FUNCTION);
    await queryRunner.query(
      `CREATE TRIGGER "trg_production_events_day" BEFORE INSERT OR UPDATE OF ` +
        `"start_time", "end_time", "unit_id", "production_date", "shift_name", "declared_figures", "source_connection_id" ` +
        `ON "production_events" FOR EACH ROW EXECUTE FUNCTION "production_events_set_day"()`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP TRIGGER IF EXISTS "trg_production_events_day" ON "production_events"`,
    );
    await queryRunner.query(
      `DROP FUNCTION IF EXISTS "production_events_set_day"()`,
    );
    await queryRunner.query(
      `DROP FUNCTION IF EXISTS "event_production_day"(uuid, uuid, timestamptz, timestamptz, boolean)`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS "public"."IDX_production_events_declared_day"`,
    );
    await queryRunner.query(
      `ALTER TABLE "production_events" DROP COLUMN "shift_name", DROP COLUMN "production_date"`,
    );
  }
}
