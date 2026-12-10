import { EntityManager, IsNull, MoreThan } from 'typeorm';
import { invalid } from '../profiles/profile-errors';
import { PlanPeriod } from './entities/plan-period.entity';

/** 422 code: a scheduled period of the version has no target because no planning rate covers it (owner 10 Dec 2026, S2). */
export const PERIODS_WITHOUT_TARGET = 'PERIODS_WITHOUT_TARGET';

/**
 * Refuses (422 PERIODS_WITHOUT_TARGET) to approve a plan version while one of its generated, scheduled, not excluded
 * periods has a zero target and no planning rate (generation warned `missing_planning_rate`). A zero target that a
 * planner entered on a rated period is a plan, not a gap, so it passes.
 */
export async function assertPeriodsHaveTargets(
  manager: EntityManager,
  version: { id: string; tenantId: string },
): Promise<void> {
  const gaps = await manager.count(PlanPeriod, {
    where: {
      tenantId: version.tenantId,
      planVersionId: version.id,
      scheduledSeconds: MoreThan(0),
      isExcluded: false,
      planningRateVersionId: IsNull(),
      target: '0',
    },
  });
  if (gaps === 0) return;
  throw invalid(
    PERIODS_WITHOUT_TARGET,
    `${gaps} scheduled period(s) have no target because no planning rate covers them: add the planning rate in Profiles & rates and generate the periods again`,
  );
}
