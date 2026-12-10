import { EntityManager, IsNull, MoreThan } from 'typeorm';
import { parseLossAccounting } from '../periods/loss-accounting-policy';
import { invalid } from '../profiles/profile-errors';
import { PlanPeriod } from './entities/plan-period.entity';
import { PlanProductSlice } from './entities/plan-product-slice.entity';
import { StoredManualTarget } from './entities/plan-version.entity';

/** 422 code: a scheduled period of the version has no target because no planning rate covers it (owner 10 Dec 2026, S2). */
export const PERIODS_WITHOUT_TARGET = 'PERIODS_WITHOUT_TARGET';

export interface TargetCheckVersion {
  id: string;
  tenantId: string;
  unitId: string;
  manualTargets: StoredManualTarget[] | null;
}

/** The unit's loss-accounting version in force now (its own, else the plant-wide one); approved only. */
const LOSS_POLICY_SQL = `SELECT "body" FROM "accounting_policies"
  WHERE "tenant_id" = $1 AND "policy_kind" = 'loss_accounting' AND "approved_at" IS NOT NULL
    AND ("unit_id" = $2 OR "unit_id" IS NULL) AND "effective_from" <= now()
    AND ("effective_to" IS NULL OR "effective_to" > now())
  ORDER BY "unit_id" NULLS LAST, "version" DESC LIMIT 1`;

/** Declared targets in force: the plan's target is not what the accounting reads, so a missing one blocks nothing. */
async function declaredTargetsInForce(
  manager: EntityManager,
  version: TargetCheckVersion,
): Promise<boolean> {
  const rows = await manager.query<Array<{ body: unknown }>>(LOSS_POLICY_SQL, [
    version.tenantId,
    version.unitId,
  ]);
  if (rows.length === 0) return false;
  const policy = parseLossAccounting(rows[0].body);
  return policy.lossBasis === 'declared' && policy.targetSource === 'declared';
}

const keyOf = (sliceId: string, utcStart: Date | string) =>
  `${sliceId}|${new Date(utcStart).toISOString()}`;

/** The (slice, leaf start) keys a planner entered a target for; slice positions resolve as the generator does. */
async function manualKeys(
  manager: EntityManager,
  version: TargetCheckVersion,
): Promise<Set<string>> {
  const entries = version.manualTargets ?? [];
  if (entries.length === 0) return new Set();
  const slices = await manager.find(PlanProductSlice, {
    where: { planVersionId: version.id },
    order: { position: 'ASC' },
  });
  return new Set(
    entries
      .filter((entry) => slices[entry.slicePosition])
      .map((entry) => keyOf(slices[entry.slicePosition].id, entry.utcStart)),
  );
}

/**
 * Refuses (422 PERIODS_WITHOUT_TARGET) to approve a plan version while one of its generated, scheduled, not excluded
 * periods has a zero target and no planning rate (generation warned `missing_planning_rate`). Passes: a zero a planner
 * entered as a manual target, and every version while the plant books declared targets (declared basis, declared
 * target source). A data-completeness rule, so a super administrator is refused too.
 */
export async function assertPeriodsHaveTargets(
  manager: EntityManager,
  version: TargetCheckVersion,
): Promise<void> {
  if (await declaredTargetsInForce(manager, version)) return;
  const gaps = await manager.find(PlanPeriod, {
    select: { sliceId: true, utcStart: true },
    where: {
      tenantId: version.tenantId,
      planVersionId: version.id,
      scheduledSeconds: MoreThan(0),
      isExcluded: false,
      planningRateVersionId: IsNull(),
      target: '0',
    },
  });
  if (gaps.length === 0) return;
  const manual = await manualKeys(manager, version);
  const missing = gaps.filter(
    (gap) => !manual.has(keyOf(gap.sliceId, gap.utcStart)),
  ).length;
  if (missing === 0) return;
  throw invalid(
    PERIODS_WITHOUT_TARGET,
    `${missing} scheduled period(s) have no target because no planning rate covers them: add the planning rate in Profiles & rates and generate the periods again`,
  );
}
