import { ConflictException } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { lockPeriod } from '../reconciliation/revision-access';
import type { Actor } from '../reconciliation/workflow-recorder';
import { DayBlocker, periodBlockers } from './day-blockers';
import { retirePeriods } from './period-retirement';

/** `production_periods.retired_reason` of the periods a unit retirement takes away (P7 7.1, F08). */
export const UNIT_RETIRED = 'unit_retired';

/** Rows that start before their unit's retirement; units without one keep every row (P7 7.1, F08). */
export function beforeRetirement<T extends { unitId: string; utcStart: Date }>(
  rows: readonly T[],
  retiredAt: ReadonlyMap<string, Date>,
): T[] {
  return rows.filter((row) => {
    const at = retiredAt.get(row.unitId);
    return !at || row.utcStart.getTime() < at.getTime();
  });
}

/** Retirement instant of each retired unit among `unitIds`. */
export async function retiredAtOf(
  manager: EntityManager,
  tenantId: string,
  unitIds: readonly string[],
): Promise<Map<string, Date>> {
  if (unitIds.length === 0) return new Map();
  const rows = await manager.query<Array<{ id: string; retired_at: Date }>>(
    `SELECT "id", "retired_at" FROM "units"
      WHERE "tenant_id" = $1 AND "id" = ANY($2::uuid[]) AND "retired_at" IS NOT NULL`,
    [tenantId, [...unitIds]],
  );
  return new Map(rows.map((row) => [row.id, new Date(row.retired_at)]));
}

export interface UnitRetirementInput {
  tenantId: string;
  unitId: string;
  at: Date;
  actor: Actor;
}

/** 409 `UNIT_HAS_ACCOUNTED_PERIODS`: a later period is approved, adjusted or on hold, so the unit cannot retire yet. */
function accountedPeriodsRefusal(
  blockers: readonly DayBlocker[],
): ConflictException {
  const dates = [...new Set(blockers.map((blocker) => blocker.date))];
  return new ConflictException({
    code: 'UNIT_HAS_ACCOUNTED_PERIODS',
    message: `The unit has accounted periods after the retirement: ${dates.join(', ')}`,
    details: { dates, blockers },
  });
}

/**
 * Takes away what a unit retired at `at` would still get (P7 7.1, F08): locks its current periods starting at or after
 * `at` in id order (`lockPeriod`), checks only those for blockers (the period holding `at` stays and is never checked),
 * refuses with 409 when one has a blocker, else deletes the shift instances starting at or after `at` and retires the
 * periods (`unit_retired`). Retired periods lose their shift-instance link (`ON DELETE SET NULL`). The caller stamps
 * `units.retired_at = at` in the same transaction.
 */
export async function retireUnitFuture(
  manager: EntityManager,
  input: UnitRetirementInput,
): Promise<{ instancesDeleted: number; periodsRetired: number }> {
  const periods = await manager.query<Array<{ id: string }>>(
    `SELECT "id" FROM "current_production_periods"
      WHERE "tenant_id" = $1 AND "unit_id" = $2 AND "utc_start" >= $3 ORDER BY "id"`,
    [input.tenantId, input.unitId, input.at],
  );
  const periodIds = periods.map((period) => period.id);
  for (const id of periodIds) await lockPeriod(manager, id);
  const blockers = await periodBlockers(manager, {
    tenantId: input.tenantId,
    periodIds,
  });
  if (blockers.length > 0) throw accountedPeriodsRefusal(blockers);
  // a DELETE answers [rows, affected count]
  const [, instancesDeleted] = await manager.query<[unknown[], number]>(
    `DELETE FROM "shift_instances" WHERE "tenant_id" = $1 AND "unit_id" = $2 AND "utc_start" >= $3`,
    [input.tenantId, input.unitId, input.at],
  );
  const periodsRetired = await retirePeriods(manager, {
    tenantId: input.tenantId,
    periodIds,
    reason: UNIT_RETIRED,
    actor: input.actor,
  });
  return { instancesDeleted, periodsRetired };
}
