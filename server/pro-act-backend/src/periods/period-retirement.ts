import { EntityManager, In } from 'typeorm';
import { AccountingRevision } from '../accounting/entities/accounting-revision.entity';
import { cancelOpenRevision } from '../reconciliation/revision-cancel';
import type { Actor } from '../reconciliation/workflow-recorder';

export interface RetirementInput {
  tenantId: string;
  periodIds: readonly string[];
  reason: string;
  actor: Actor;
}

/**
 * Retires current periods (P4 4.5): each open revision (draft or in review) is cancelled, queued recompute jobs are
 * dropped, and the rows leave the current set (`retired_at`, `retired_reason`) while staying for history. The caller
 * holds `lockPeriod` on each period and found no blocker in the same transaction (A20). Returns the periods retired.
 */
export async function retirePeriods(
  manager: EntityManager,
  input: RetirementInput,
): Promise<number> {
  if (input.periodIds.length === 0) return 0;
  const ids = [...input.periodIds];
  const open = await manager.find(AccountingRevision, {
    where: { periodId: In(ids), lifecycle: In(['draft', 'in_review']) },
    order: { periodId: 'ASC', revision: 'ASC' },
  });
  for (const revision of open) {
    await cancelOpenRevision(manager, revision, input.actor, input.reason);
  }
  await manager.query(
    `DELETE FROM "actuals_jobs" WHERE "tenant_id" = $1 AND "period_id" = ANY($2::uuid[]) AND "state" = 'queued'`,
    [input.tenantId, ids],
  );
  // an UPDATE answers [rows, affected count]
  const [, retired] = await manager.query<[unknown[], number]>(
    `UPDATE "production_periods" SET "retired_at" = now(), "retired_reason" = $3, "row_version" = "row_version" + 1
      WHERE "tenant_id" = $1 AND "id" = ANY($2::uuid[]) AND "retired_at" IS NULL`,
    [input.tenantId, ids, input.reason],
  );
  return retired;
}

/** A job's finding on a retired period: it ends without writing (P4 4.5). */
export const PERIOD_RETIRED = 'period_retired';

/**
 * Whether the period was retired, read with its row locked (as a retirement holds it), so a job that finds it current
 * keeps it current until it commits.
 */
export async function isRetired(
  manager: EntityManager,
  periodId: string,
): Promise<boolean> {
  const [row] = await manager.query<Array<{ retired: boolean }>>(
    `SELECT "retired_at" IS NOT NULL AS "retired" FROM "production_periods" WHERE "id" = $1 FOR UPDATE`,
    [periodId],
  );
  return row?.retired === true;
}
