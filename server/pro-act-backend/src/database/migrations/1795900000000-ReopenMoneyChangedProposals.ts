import { MigrationInterface, QueryRunner } from 'typeorm';

const MARK = 'ReopenMoneyChangedProposals1795900000000';
/** The applied migration whose dismissals this one reviews (never edited, CLAUDE.md). */
const DISMISSED_BY = 'DismissEqualFigureProposals1795500200000';

/**
 * Ruling 8 Dec (money-only restatement): a change after approval that changes only the valued amounts (USD) is a
 * restatement, so `sameFigures` now compares them too. `DismissEqualFigureProposals1795500200000` compared quantities
 * only. This migration re-opens the proposals it dismissed whose valued amounts differ: the after side's amounts differ
 * from the approved ones, or the after side holds none (written before the after side was valued, so the amounts were
 * never compared and a money change cannot be ruled out; the approver dismisses it, or the next input change compares
 * with money and dismisses it as figures unchanged). Only while the proposal's revision is still the period's latest
 * approved one, with no open revision superseding it, and no other proposal of it is open (one per approved revision).
 * The dismissal time and reason go into `detail`, so `down` restores exactly the dismissals this migration re-opened.
 */
export class ReopenMoneyChangedProposals1795900000000
  implements MigrationInterface
{
  name = MARK;

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `UPDATE "period_change_proposals" p
          SET "state" = 'open', "resolved_at" = NULL, "resolution_reason" = NULL,
              "detail" = (p."detail" - 'dismissedBy') || jsonb_build_object(
                'reopenedBy', $1::text, 'dismissedBy', $2::text,
                'dismissedAt', p."resolved_at", 'dismissedReason', p."resolution_reason")
        WHERE p."state" = 'dismissed' AND p."detail"->>'dismissedBy' = $2
          AND p."before" ? 'values'
          AND (NOT (COALESCE(p."after", '{}'::jsonb) ? 'values')
               OR p."before"->'values'->'amounts' IS DISTINCT FROM p."after"->'values'->'amounts')
          AND NOT EXISTS (SELECT 1 FROM "accounting_revisions" r, "accounting_revisions" a
                           WHERE a."id" = p."approved_revision_id" AND r."period_id" = a."period_id"
                             AND ((r."lifecycle" = 'approved' AND r."revision" > a."revision")
                                  OR (r."lifecycle" IN ('draft', 'in_review') AND r."supersedes_id" = a."id")))
          AND NOT EXISTS (SELECT 1 FROM "period_change_proposals" o
                           WHERE o."approved_revision_id" = p."approved_revision_id" AND o."state" = 'open')`,
      [MARK, DISMISSED_BY],
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `UPDATE "period_change_proposals"
          SET "state" = 'dismissed',
              "resolved_at" = ("detail"->>'dismissedAt')::timestamptz,
              "resolution_reason" = "detail"->>'dismissedReason',
              "detail" = ("detail" - 'reopenedBy' - 'dismissedAt' - 'dismissedReason')
                         || jsonb_build_object('dismissedBy', "detail"->>'dismissedBy')
        WHERE "state" = 'open' AND "detail"->>'reopenedBy' = $1`,
      [MARK],
    );
  }
}
