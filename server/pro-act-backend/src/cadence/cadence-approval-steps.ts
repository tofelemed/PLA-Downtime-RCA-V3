import { EntityManager } from 'typeorm';
import { appendAudit } from '../common/audit/audit-trail';
import { RequestContext } from '../common/context/request-context';
import { rebuildRange } from '../domain/cadence/unit-cadence';
import type { DayRange } from '../periods/day-blockers';
import { UnitPeriodGrain } from './entities/unit-period-grain.entity';
import { loadCadenceRows } from './unit-cadence.loader';

/** A request's first row: its own date (a return row starts on the until date). */
export function firstRow(rows: readonly UnitPeriodGrain[]): UnitPeriodGrain {
  return [...rows].sort((a, b) => a.fromDate.localeCompare(b.fromDate))[0];
}

/** The dates the approval rebuilds (`rebuildRange` over the unit's approved rows). */
export async function approvalRange(
  manager: EntityManager,
  rows: readonly UnitPeriodGrain[],
): Promise<DayRange> {
  const first = firstRow(rows);
  return {
    tenantId: first.tenantId,
    unitId: first.unitId,
    ...rebuildRange(
      first,
      await loadCadenceRows(manager, {
        tenantId: first.tenantId,
        unitIds: [first.unitId],
      }),
    ),
  };
}

/** Each row becomes approved; an older approved row of its unit and date is superseded by it. */
export async function applyApproval(
  manager: EntityManager,
  context: RequestContext,
  rows: readonly UnitPeriodGrain[],
): Promise<void> {
  const now = new Date();
  for (const row of rows) {
    await manager.query(
      `UPDATE "unit_period_grains" SET "state" = 'superseded', "superseded_by_id" = $4, "updated_by" = $5,
              "updated_at" = now(), "row_version" = "row_version" + 1
        WHERE "tenant_id" = $1 AND "unit_id" = $2 AND "from_date" = $3::date AND "state" = 'approved'`,
      [row.tenantId, row.unitId, row.fromDate, row.id, context.userId],
    );
    await manager.update(UnitPeriodGrain, row.id, {
      state: 'approved',
      approvedBy: context.userId,
      approvedAt: now,
      updatedBy: context.userId,
    });
  }
}

export async function auditCadence(
  manager: EntityManager,
  context: RequestContext,
  rows: readonly UnitPeriodGrain[],
  decision: {
    step: 'requested' | 'approved' | 'rejected';
    reason: string | null;
  },
): Promise<void> {
  const first = firstRow(rows);
  await appendAudit(manager, [
    {
      tenantId: first.tenantId,
      actorId: context.userId,
      action: `unit_cadence.${decision.step}`,
      entityType: 'unit_period_grain',
      entityId: first.requestId,
      reason: decision.reason?.trim() || null,
      correlationId: context.correlationId || null,
      detail: {
        unitId: first.unitId,
        rows: rows.map((row) => ({ fromDate: row.fromDate, grain: row.grain })),
        untilDate: first.untilDate,
      },
    },
  ]);
}
