import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * UI review 42.5 (fix round 8, 15 Nov 2026): the retire dialog of a rule asks for a reason that was never stored, so a
 * retired rule's approval record could not show it. One nullable column keeps it with the rule; existing retired rules
 * keep null (read as "Not recorded"). No index (never filtered).
 */
export class RuleRetireReason1794710000000 implements MigrationInterface {
  name = 'RuleRetireReason1794710000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "rules" ADD COLUMN IF NOT EXISTS "retire_reason" text NULL`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "rules" DROP COLUMN IF EXISTS "retire_reason"`,
    );
  }
}
