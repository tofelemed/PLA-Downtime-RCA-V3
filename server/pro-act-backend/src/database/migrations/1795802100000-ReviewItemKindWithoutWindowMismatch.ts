import { MigrationInterface, QueryRunner } from 'typeorm';

const REMOVED_KIND = 'declared_window_mismatch';

/** `event_review_item_kind` as `DeclaredDayReviewKinds` left it, in its order; `down` restores exactly this. */
const KINDS_BEFORE = [
  'source_vs_override_conflict',
  'late_correction',
  'retraction',
  'pending_source_confirmation',
  'declared_identity_mismatch',
  REMOVED_KIND,
  'duplicate_declared_loss',
  'source_reason_changed',
  'declared_grain_mismatch',
  'declared_unknown_shift',
  'declared_date_window_mismatch',
  'production_date_mismatch',
];

const KINDS_AFTER = KINDS_BEFORE.filter((kind) => kind !== REMOVED_KIND);

/**
 * Phase 8 (8.2d, P4 handover): the review-item kind `declared_window_mismatch` goes. P4 4.7 stopped opening it (the
 * declared-day findings replaced it) and re-review only resolved a legacy one; 8.0 fact (h) counts 0 rows of the kind
 * in any state, so nothing stored names it. Postgres cannot drop an enum value, so `up` rebuilds the type without it
 * (rename, create, retype the column, drop the old type); no index, view or function depends on the column.
 *
 * DATA LOSS: none (fact h = 0). A database that still holds a row of the kind stops here with that count: stored rows
 * are read, never rewritten (D-P8-3). `down` rebuilds the type with the value back in its place.
 */
export class ReviewItemKindWithoutWindowMismatch1795802100000
  implements MigrationInterface
{
  name = 'ReviewItemKindWithoutWindowMismatch1795802100000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    const [{ n }] = (await queryRunner.query(
      `SELECT count(*)::int AS "n" FROM "event_review_items" WHERE "kind"::text = $1`,
      [REMOVED_KIND],
    )) as Array<{ n: number }>;
    if (n > 0) {
      throw new Error(
        `${n} event_review_items still have kind ${REMOVED_KIND}; the kind stays until none does`,
      );
    }
    await rebuildKinds(queryRunner, KINDS_AFTER);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await rebuildKinds(queryRunner, KINDS_BEFORE);
  }
}

/** Recreates `event_review_item_kind` with exactly `kinds`, as `1795100400000-DeclaredDayReviewKinds` does. */
async function rebuildKinds(
  queryRunner: QueryRunner,
  kinds: readonly string[],
): Promise<void> {
  await queryRunner.query(
    `ALTER TYPE "public"."event_review_item_kind" RENAME TO "event_review_item_kind_old"`,
  );
  await queryRunner.query(
    `CREATE TYPE "public"."event_review_item_kind" AS ENUM(${kinds.map((kind) => `'${kind}'`).join(', ')})`,
  );
  await queryRunner.query(
    `ALTER TABLE "event_review_items" ALTER COLUMN "kind" TYPE "public"."event_review_item_kind" ` +
      `USING "kind"::"text"::"public"."event_review_item_kind"`,
  );
  await queryRunner.query(`DROP TYPE "public"."event_review_item_kind_old"`);
}
