import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * The latest approved tenant-wide `month_close` version's `weekendDays`, when it is a list of distinct ISO
 * weekdays that leaves a working day (anything else is skipped; the CASE keeps the element scan off a
 * non-array whatever order Postgres evaluates the conditions in). `policy_kind` is compared as text: the enum
 * value `month_close` may have been added earlier in the same migration transaction, where it cannot be used.
 */
const BACKFILL_FROM_MONTH_CLOSE = `
WITH "latest" AS (
  SELECT DISTINCT ON (p."tenant_id") p."tenant_id", p."body" -> 'weekendDays' AS "days"
    FROM "accounting_policies" p
   WHERE p."policy_kind"::text = 'month_close' AND p."unit_id" IS NULL
     AND p."approved_at" IS NOT NULL AND p."rejected_at" IS NULL
   ORDER BY p."tenant_id", p."version" DESC
), "valid" AS (
  SELECT l."tenant_id",
         ARRAY(SELECT DISTINCT e.value::text::smallint FROM jsonb_array_elements(l."days") e ORDER BY 1) AS "days"
    FROM "latest" l
   WHERE jsonb_typeof(l."days") = 'array'
     AND NOT EXISTS (
       SELECT 1 FROM jsonb_array_elements(CASE WHEN jsonb_typeof(l."days") = 'array' THEN l."days" END) e
        WHERE e.value::text !~ '^[1-7]$')
)
UPDATE "tenants" t SET "weekend_days" = v."days"
  FROM "valid" v
 WHERE t."id" = v."tenant_id" AND cardinality(v."days") < 7`;

/**
 * Weekend days become a plant setting (Task 1.3, owner #7, A19): `tenants.weekend_days`, the ISO weekdays
 * (1 = Monday … 7 = Sunday) that are not working days, read by reports and month close. Backfilled once from
 * the latest approved tenant-wide `month_close` policy; any other plant gets today's rule a last time
 * (Asia/Tehran or the Persian calendar → Thu + Fri `{4,5}`, else Sat + Sun `{6,7}`), so HDPE-TRAIN gets
 * `{4,5}`. The `{6,7}` default is temporary, like `week_start DEFAULT 'monday'`: it keeps existing inserts
 * working until Task 1.6 makes both values required and drops both defaults. `down` drops the column.
 */
export class PlantWeekendDays1794800000000 implements MigrationInterface {
  name = 'PlantWeekendDays1794800000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "tenants" ADD COLUMN "weekend_days" smallint[] NULL`,
    );
    await queryRunner.query(BACKFILL_FROM_MONTH_CLOSE);
    await queryRunner.query(
      `UPDATE "tenants" SET "weekend_days" = CASE
         WHEN "timezone" = 'Asia/Tehran' OR "calendar_system" = 'persian' THEN '{4,5}'::smallint[]
         ELSE '{6,7}'::smallint[] END
       WHERE "weekend_days" IS NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "tenants" ALTER COLUMN "weekend_days" SET DEFAULT '{6,7}'`,
    );
    await queryRunner.query(
      `ALTER TABLE "tenants" ALTER COLUMN "weekend_days" SET NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "tenants" ADD CONSTRAINT "CHK_tenants_weekend_days" ` +
        `CHECK ("weekend_days" <@ ARRAY[1,2,3,4,5,6,7]::smallint[] AND cardinality("weekend_days") < 7)`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "tenants" DROP CONSTRAINT IF EXISTS "CHK_tenants_weekend_days"`,
    );
    await queryRunner.query(
      `ALTER TABLE "tenants" DROP COLUMN IF EXISTS "weekend_days"`,
    );
  }
}
