import { MigrationInterface, QueryRunner } from 'typeorm';

const MARK = 'DismissEqualFigureProposals1795500200000';
const REASON =
  'figures unchanged: the new inputs give the approved figures (no restatement)';

/** A figures part (ledgers or slices) as one jsonb array in a stable order (slice, ledger). */
const ordered = (side: 'before' | 'after', part: 'ledgers' | 'slices') =>
  `(SELECT COALESCE(jsonb_agg(x ORDER BY x->>'sliceId', x->>'ledger'), '[]'::jsonb)
      FROM jsonb_array_elements(COALESCE(p."${side}"->'${part}', '[]'::jsonb)) x)`;

/**
 * P5 review (P7 ruling, 5.5 T5.1): open system proposals whose preview has the approved figures — equal ledgers and
 * reconciled slices, no re-coded line — were raised by a new input hash alone (an engine-key change, an event edit, a
 * linked investigation). They are dismissed with the reason the service now gives; manual proposals and those of a
 * revision approved without a calculation stay. `down`
 * re-opens exactly the proposals this migration dismissed (marked in `detail`) unless their revision has another open
 * proposal by then (one open proposal per approved revision).
 */
export class DismissEqualFigureProposals1795500200000
  implements MigrationInterface
{
  name = MARK;

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `UPDATE "period_change_proposals" p
          SET "state" = 'dismissed', "resolved_at" = now(), "resolution_reason" = $1,
              "detail" = COALESCE(p."detail", '{}'::jsonb) || jsonb_build_object('dismissedBy', $2::text)
        WHERE p."state" = 'open' AND p."input_hash" IS NOT NULL AND p."after" IS NOT NULL
          AND p."before"->>'inputHash' IS NOT NULL
          AND NOT (COALESCE(p."detail", '{}'::jsonb) ? 'manual')
          AND jsonb_array_length(COALESCE(p."after"->'codingChanges', '[]'::jsonb)) = 0
          AND ${ordered('before', 'ledgers')} = ${ordered('after', 'ledgers')}
          AND ${ordered('before', 'slices')} = ${ordered('after', 'slices')}`,
      [REASON, MARK],
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `UPDATE "period_change_proposals"
          SET "state" = 'open', "resolved_at" = NULL, "resolution_reason" = NULL,
              "detail" = "detail" - 'dismissedBy'
        WHERE "state" = 'dismissed' AND "detail"->>'dismissedBy' = $1
          AND NOT EXISTS (SELECT 1 FROM "period_change_proposals" o
                           WHERE o."approved_revision_id" = "period_change_proposals"."approved_revision_id"
                             AND o."state" = 'open')`,
      [MARK],
    );
  }
}
