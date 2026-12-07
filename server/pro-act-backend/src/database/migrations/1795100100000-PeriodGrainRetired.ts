import { MigrationInterface, QueryRunner } from 'typeorm';

const OVERLAP = `USING gist ("unit_id" WITH =, tstzrange("utc_start", "utc_end", '[)') WITH &&)`;

/**
 * P4 Task 4.3: a production period carries its grain (`shift` / `day`) and may be retired by a cadence switch
 * (`retired_at`, `retired_reason`); the row stays for history. The unique start and the no-overlap exclusion hold
 * over current periods only, and raw SQL reads them through `current_production_periods` (`SELECT *`: a later
 * migration that changes the table's columns recreates the view, src/database/MIGRATIONS.md). The backfill uses
 * today's `spansOperationalDay` rule (23 h or longer is a day) so stored periods read as before. `down` refuses
 * while a retired period exists: the old constraints would reject its history.
 */
export class PeriodGrainRetired1795100100000 implements MigrationInterface {
  name = 'PeriodGrainRetired1795100100000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "production_periods" ADD "grain" character varying(8) NOT NULL DEFAULT 'shift', ADD "retired_at" TIMESTAMP WITH TIME ZONE, ADD "retired_reason" text`,
    );
    await queryRunner.query(
      `ALTER TABLE "production_periods" ADD CONSTRAINT "CHK_production_periods_grain" CHECK ("grain" IN ('shift','day'))`,
    );
    await queryRunner.query(
      `UPDATE "production_periods" SET "grain" = 'day' WHERE "utc_end" - "utc_start" >= interval '23 hours'`,
    );
    await queryRunner.query(
      `ALTER TABLE "production_periods" DROP CONSTRAINT "UQ_production_periods_unit_start"`,
    );
    await queryRunner.query(
      `ALTER TABLE "production_periods" DROP CONSTRAINT "EX_production_periods_unit_no_overlap"`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_production_periods_unit_start" ON "production_periods" ("tenant_id", "unit_id", "utc_start") WHERE "retired_at" IS NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "production_periods" ADD CONSTRAINT "EX_production_periods_unit_no_overlap" EXCLUDE ${OVERLAP} WHERE ("retired_at" IS NULL)`,
    );
    await queryRunner.query(
      `CREATE VIEW "current_production_periods" WITH (security_invoker = true) AS SELECT * FROM "production_periods" WHERE "retired_at" IS NULL`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DO $$ BEGIN IF EXISTS (SELECT 1 FROM "production_periods" WHERE "retired_at" IS NOT NULL) THEN RAISE EXCEPTION 'retired periods exist: reverting would break their history'; END IF; END $$`,
    );
    await queryRunner.query(`DROP VIEW "current_production_periods"`);
    await queryRunner.query(
      `ALTER TABLE "production_periods" DROP CONSTRAINT "EX_production_periods_unit_no_overlap"`,
    );
    await queryRunner.query(`DROP INDEX "UQ_production_periods_unit_start"`);
    await queryRunner.query(
      `ALTER TABLE "production_periods" ADD CONSTRAINT "UQ_production_periods_unit_start" UNIQUE ("tenant_id", "unit_id", "utc_start")`,
    );
    await queryRunner.query(
      `ALTER TABLE "production_periods" ADD CONSTRAINT "EX_production_periods_unit_no_overlap" EXCLUDE ${OVERLAP}`,
    );
    await queryRunner.query(
      `ALTER TABLE "production_periods" DROP CONSTRAINT "CHK_production_periods_grain"`,
    );
    await queryRunner.query(
      `ALTER TABLE "production_periods" DROP COLUMN "retired_reason", DROP COLUMN "retired_at", DROP COLUMN "grain"`,
    );
  }
}
