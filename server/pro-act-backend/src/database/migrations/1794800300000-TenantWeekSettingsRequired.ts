import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Week start and weekend days are explicit plant settings (Task 1.6, A19): chosen when the plant is created,
 * never defaulted. Drops `week_start DEFAULT 'monday'` and the temporary `weekend_days DEFAULT '{6,7}'` of
 * Task 1.3, so an insert that names neither fails on the NOT NULL constraints. Existing rows keep their values.
 * `down` restores both defaults.
 */
export class TenantWeekSettingsRequired1794800300000
  implements MigrationInterface
{
  name = 'TenantWeekSettingsRequired1794800300000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "tenants" ALTER COLUMN "week_start" DROP DEFAULT`,
    );
    await queryRunner.query(
      `ALTER TABLE "tenants" ALTER COLUMN "weekend_days" DROP DEFAULT`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "tenants" ALTER COLUMN "week_start" SET DEFAULT 'monday'`,
    );
    await queryRunner.query(
      `ALTER TABLE "tenants" ALTER COLUMN "weekend_days" SET DEFAULT '{6,7}'`,
    );
  }
}
