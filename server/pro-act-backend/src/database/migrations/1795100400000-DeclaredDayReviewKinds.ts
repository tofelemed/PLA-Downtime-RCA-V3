import { MigrationInterface, QueryRunner } from 'typeorm';

const NEW_KINDS = [
  'declared_grain_mismatch',
  'declared_unknown_shift',
  'declared_date_window_mismatch',
  'production_date_mismatch',
];

const KINDS_BEFORE =
  `'source_vs_override_conflict', 'late_correction', 'retraction', 'pending_source_confirmation', ` +
  `'declared_identity_mismatch', 'declared_window_mismatch', 'duplicate_declared_loss', 'source_reason_changed'`;

/**
 * P4 4.7 (I10, R2): `event_review_item_kind` gains the declared-day findings (`declared_grain_mismatch`,
 * `declared_unknown_shift`, `declared_date_window_mismatch`) and the gateway stop's `production_date_mismatch`.
 * Each value is added in its own statement and not used here (a new enum value cannot be used in the transaction
 * that adds it). `down` deletes the items of the four kinds, then rebuilds the type without them, as
 * `1791843200000-EventOperations` does.
 */
export class DeclaredDayReviewKinds1795100400000 implements MigrationInterface {
  name = 'DeclaredDayReviewKinds1795100400000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    for (const kind of NEW_KINDS) {
      await queryRunner.query(
        `ALTER TYPE "public"."event_review_item_kind" ADD VALUE IF NOT EXISTS '${kind}'`,
      );
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DELETE FROM "event_review_items" WHERE "kind"::text = ANY($1::text[])`,
      [NEW_KINDS],
    );
    await queryRunner.query(
      `ALTER TYPE "public"."event_review_item_kind" RENAME TO "event_review_item_kind_old"`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."event_review_item_kind" AS ENUM(${KINDS_BEFORE})`,
    );
    await queryRunner.query(
      `ALTER TABLE "event_review_items" ALTER COLUMN "kind" TYPE "public"."event_review_item_kind" ` +
        `USING "kind"::"text"::"public"."event_review_item_kind"`,
    );
    await queryRunner.query(`DROP TYPE "public"."event_review_item_kind_old"`);
  }
}
