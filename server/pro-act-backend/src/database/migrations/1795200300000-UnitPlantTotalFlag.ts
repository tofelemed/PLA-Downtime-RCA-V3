import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Units that feed a profiled unit (directly or through other units) along approved `feed` routes in force now:
 * the upstream side of a line whose loss reaches the profiled unit as its own stop (T7a.2).
 */
const FEEDS_A_PROFILED_UNIT = `WITH RECURSIVE "upstream" ("unit_id") AS (
    SELECT r."from_unit_id" FROM "plant_flow_routes" r
     WHERE r."route_role" = 'feed' AND r."state" = 'approved'
       AND r."effective_from" <= now() AND (r."effective_to" IS NULL OR r."effective_to" > now())
       AND EXISTS (SELECT 1 FROM "production_profiles" p
                    WHERE p."unit_id" = r."to_unit_id" AND p."state" = 'approved')
    UNION
    SELECT r."from_unit_id" FROM "plant_flow_routes" r
      JOIN "upstream" u ON u."unit_id" = r."to_unit_id"
     WHERE r."route_role" = 'feed' AND r."state" = 'approved'
       AND r."effective_from" <= now() AND (r."effective_to" IS NULL OR r."effective_to" > now())
  )
  UPDATE "units" SET "counts_in_plant_total" = false
   WHERE "id" IN (SELECT "unit_id" FROM "upstream")`;

/**
 * P5 Task 5.7a (F01, decision 19): a unit "counts in the plant total" unless its loss is already counted downstream.
 * Plant statement, loss tree, reconciliation trend and OEE totals sum only these units, so a stop upstream that
 * starves the profiled unit is counted once. Backfill: every unit on, then off for every unit that feeds a unit with
 * an approved production profile through approved feed routes in force (transitively). `down` drops the column.
 */
export class UnitPlantTotalFlag1795200300000 implements MigrationInterface {
  name = 'UnitPlantTotalFlag1795200300000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "units" ADD "counts_in_plant_total" boolean NOT NULL DEFAULT true`,
    );
    await queryRunner.query(FEEDS_A_PROFILED_UNIT);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "units" DROP COLUMN "counts_in_plant_total"`,
    );
  }
}
