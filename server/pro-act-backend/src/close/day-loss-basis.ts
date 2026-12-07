import { EntityManager } from 'typeorm';
import {
  LossBasis,
  parseLossAccounting,
  runLossBasis,
} from '../periods/loss-accounting-policy';

/**
 * The basis each revision's current run recorded (P4), the `loss_accounting` body it was calculated with (its policy
 * snapshot, not today's policy; null for a run older than declared mode) and the period's unit. Uses the primary keys of accounting_revisions, production_periods,
 * calculation_runs and accounting_policies.
 */
const RUN_BASIS_SQL = `SELECT p."body", pp."unit_id", c."loss_basis"
  FROM "accounting_revisions" r
  JOIN "current_production_periods" pp ON pp."id" = r."period_id"
  JOIN "calculation_runs" c ON c."id" = r."current_run_id"
  LEFT JOIN LATERAL jsonb_array_elements(c."policy_versions") v ON v->>'kind' = 'loss_accounting'
  LEFT JOIN "accounting_policies" p ON p."id" = (v->>'id')::uuid
 WHERE r."tenant_id" = $1 AND r."id" = ANY($2::uuid[])`;

/**
 * The loss basis of the day's current runs: `declared` when any run was calculated in declared mode (the
 * figures the gate must follow: the run's recorded basis, else a declared snapshot on its legacy accounting unit), `computed` when the
 * runs were not, null when no period of the day has a run yet.
 */
export async function dayLossBasis(
  manager: EntityManager,
  tenantId: string,
  revisionIds: readonly string[],
): Promise<LossBasis | null> {
  if (revisionIds.length === 0) return null;
  const rows: Array<{
    body: unknown;
    unit_id: string;
    loss_basis: LossBasis | null;
  }> = await manager.query(RUN_BASIS_SQL, [tenantId, revisionIds]);
  if (rows.length === 0) return null;
  const declared = rows.some((row) =>
    row.loss_basis !== null
      ? row.loss_basis === 'declared'
      : row.body !== null &&
        runLossBasis(
          { lossBasis: null },
          parseLossAccounting(row.body),
          row.unit_id,
        ) === 'declared',
  );
  return declared ? 'declared' : 'computed';
}

/** True when any of the day's runs was calculated in declared mode (see `dayLossBasis`). */
export async function dayIsDeclared(
  manager: EntityManager,
  tenantId: string,
  revisionIds: readonly string[],
): Promise<boolean> {
  return (await dayLossBasis(manager, tenantId, revisionIds)) === 'declared';
}

/**
 * Revisions whose current run has no figures, whatever its loss basis (a run resolved before the period's
 * policy existed carries no basis): the period has no active slice or the run no plan-ledger total. A period
 * without computable figures is never certifiable. Uses the primary keys,
 * IDX_period_product_slices_period and UQ_period_ledger_totals_run_slice_ledger.
 */
const EMPTY_RUN_SQL = `SELECT r."id"
  FROM "accounting_revisions" r
  JOIN "calculation_runs" c ON c."id" = r."current_run_id"
 WHERE r."tenant_id" = $1 AND r."id" = ANY($2::uuid[])
   AND (NOT EXISTS (SELECT 1 FROM "period_ledger_totals" t WHERE t."run_id" = c."id" AND t."ledger" = 'plan')
     OR NOT EXISTS (SELECT 1 FROM "period_product_slices" s
                     WHERE s."period_id" = r."period_id" AND s."superseded_at" IS NULL))`;

/** Ids of the revisions (of `revisionIds`) whose current run has no computable figures. */
export async function emptyRunRevisions(
  manager: EntityManager,
  tenantId: string,
  revisionIds: readonly string[],
): Promise<string[]> {
  if (revisionIds.length === 0) return [];
  const rows: Array<{ id: string }> = await manager.query(EMPTY_RUN_SQL, [
    tenantId,
    revisionIds,
  ]);
  return rows.map((row) => row.id);
}
