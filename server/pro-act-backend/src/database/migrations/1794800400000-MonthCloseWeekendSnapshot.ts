import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * A month close keeps the weekend days it was opened under (1.9 review fix): `month_closes.weekend_days`, the
 * ISO weekdays (1 = Monday … 7 = Sunday) its working-day deadlines count past. New rows copy the plant's
 * `tenants.weekend_days` when they are created; existing rows are backfilled once from the plant's current
 * setting, so a later weekend edit no longer moves the deadlines of a month already acted on. Nullable: a row
 * without a snapshot uses the plant setting. Same CHECK as the tenant column. `down` drops the column.
 */
export class MonthCloseWeekendSnapshot1794800400000
  implements MigrationInterface
{
  name = 'MonthCloseWeekendSnapshot1794800400000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "month_closes" ADD COLUMN "weekend_days" smallint[] NULL`,
    );
    await queryRunner.query(
      `UPDATE "month_closes" mc SET "weekend_days" = t."weekend_days"
         FROM "tenants" t WHERE t."id" = mc."tenant_id"`,
    );
    await queryRunner.query(
      `ALTER TABLE "month_closes" ADD CONSTRAINT "CHK_month_closes_weekend_days" ` +
        `CHECK ("weekend_days" IS NULL OR ("weekend_days" <@ ARRAY[1,2,3,4,5,6,7]::smallint[] ` +
        `AND cardinality("weekend_days") < 7))`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "month_closes" DROP CONSTRAINT IF EXISTS "CHK_month_closes_weekend_days"`,
    );
    await queryRunner.query(
      `ALTER TABLE "month_closes" DROP COLUMN IF EXISTS "weekend_days"`,
    );
  }
}
