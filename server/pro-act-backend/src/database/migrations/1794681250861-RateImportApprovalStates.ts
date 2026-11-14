import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Owner D24, page 53 Ask 53.2 ("Second person for both"): a validated rate import waits for another manager
 * approver. `rate_import_state` gains `awaiting_approval` (validated, nothing stored yet) and `returned` (sent back
 * with a reason, nothing stored). In its own migration, as `SourceReasonChangedReviewKind`: a new enum value cannot
 * be used in the transaction that adds it. `down` leaves both values in place (Postgres cannot drop an enum value
 * while a column uses the type, and an unused value is harmless); the decision columns of the next migration are
 * the part that `down` removes.
 */
export class RateImportApprovalStates1794681250861
  implements MigrationInterface
{
  name = 'RateImportApprovalStates1794681250861';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TYPE "public"."rate_import_state" ADD VALUE IF NOT EXISTS 'awaiting_approval'`,
    );
    await queryRunner.query(
      `ALTER TYPE "public"."rate_import_state" ADD VALUE IF NOT EXISTS 'returned'`,
    );
  }

  public async down(): Promise<void> {
    // intentionally empty: see the class comment
  }
}
