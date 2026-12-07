import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * P3 phase fix wave (3.11, item 20): binding a gateway point to a signal marks its listed issues resolved
 * (`resolved_at`) instead of deleting them, so the unit code the gateway last sent the point under is kept and a
 * later binding to another unit's signal is still refused (POINT_UNIT_MISMATCH). Gateway health lists only the
 * open rows (`resolved_at IS NULL`); a point listed again re-opens its row. `down` deletes the resolved rows (the
 * earlier behaviour) before dropping the column, so no resolved issue reappears as open.
 */
export class PointIssueResolvedAt1795001100000 implements MigrationInterface {
  name = 'PointIssueResolvedAt1795001100000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "gateway_point_issues" ADD "resolved_at" TIMESTAMP WITH TIME ZONE`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DELETE FROM "gateway_point_issues" WHERE "resolved_at" IS NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "gateway_point_issues" DROP COLUMN "resolved_at"`,
    );
  }
}
