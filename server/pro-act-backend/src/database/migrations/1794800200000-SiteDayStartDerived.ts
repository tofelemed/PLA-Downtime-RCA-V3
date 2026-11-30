import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * The day start has one owner, the calendar version in force (Task 1.5, owner #5, T05): `sites.operational_day_start`
 * is no longer written, so it becomes nullable (expand step of MIGRATIONS.md rule 2). Existing values stay as they
 * are and nothing reads them; the column is dropped in Phase 8 (`DropDuplicateTimeColumns`). `down` restores the
 * NOT NULL constraint, giving the sites written meanwhile the old D03 default 06:00.
 */
export class SiteDayStartDerived1794800200000 implements MigrationInterface {
  name = 'SiteDayStartDerived1794800200000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "sites" ALTER COLUMN "operational_day_start" DROP NOT NULL`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `UPDATE "sites" SET "operational_day_start" = '06:00' WHERE "operational_day_start" IS NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "sites" ALTER COLUMN "operational_day_start" SET NOT NULL`,
    );
  }
}
