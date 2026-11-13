import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Owner decision D21 (13 Nov 2026, page 34 Ask 34.1): an approver's reason is kept apart from the author's change
 * reason, which it used to overwrite. One nullable text column; no index (never filtered). Versions approved before
 * this migration keep the reason as it was stored (an overwritten change reason is recoverable from the audit log only).
 */
export class PlanVersionApprovalReason1794242357000
  implements MigrationInterface
{
  name = 'PlanVersionApprovalReason1794242357000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "plan_versions" ADD COLUMN IF NOT EXISTS "approval_reason" text NULL`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "plan_versions" DROP COLUMN IF EXISTS "approval_reason"`,
    );
  }
}
