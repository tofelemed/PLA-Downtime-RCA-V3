import { UnprocessableEntityException } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import {
  asPlantClockUnprocessable,
  loadPlantClock,
} from '../calendar/plant-clock.service';
import { appConfig } from '../config/app-config';
import { addDays, daysBetween } from '../domain/calendar/wall-clock';
import {
  BasisVersion,
  declaredThroughout,
} from '../domain/cadence/declared-window';
import { parseLossAccounting } from '../periods/loss-accounting-policy';
import { dayBlockers, DayRange } from '../periods/day-blockers';
import { invalid } from '../profiles/profile-errors';

interface VersionRow {
  unit_id: string | null;
  effective_from: Date;
  effective_to: Date | null;
  body: unknown;
}

/**
 * A version that says declared (the cadence row then makes the unit declared, D-P4-2); a stored body the parser
 * refuses accounts nothing declared.
 */
function declaredFor(body: unknown): boolean {
  try {
    return parseLossAccounting(body).lossBasis === 'declared';
  } catch {
    return false;
  }
}

/**
 * 422 `CADENCE_DAY_APPROVED` when a date of the range has an approved revision, an approved or proposed actuals
 * adjustment or an open data hold (`dayBlockers`, decision 3): its periods may not be rebuilt.
 */
export async function assertNoApprovedDay(
  manager: EntityManager,
  scope: DayRange,
): Promise<void> {
  const blockers = await dayBlockers(manager, scope);
  if (blockers.length === 0) return;
  const dates = [...new Set(blockers.map((blocker) => blocker.date))];
  throw new UnprocessableEntityException({
    code: 'CADENCE_DAY_APPROVED',
    message: `approved days cannot change their cadence: ${dates.join(', ')}`,
    details: { dates, blockers },
  });
}

/**
 * 422 `DAY_CADENCE_NEEDS_DECLARED` unless every date of the range has an approved `loss_accounting` version in force
 * that accounts the unit declared (decision 18): every version over the range counts, so a computed version approved
 * to start inside it is caught (A13). Reads the approved rows itself (never `inForce`, B24).
 */
export async function assertDayNeedsDeclared(
  manager: EntityManager,
  scope: DayRange,
): Promise<void> {
  const clock = await asPlantClockUnprocessable(() =>
    loadPlantClock(manager, scope.tenantId),
  );
  const window = await asPlantClockUnprocessable(() => ({
    start: clock.dayWindow(scope.fromDate).start,
    end: scope.toDate ? clock.dayWindow(scope.toDate).start : null,
  }));
  const rows = await manager.query<VersionRow[]>(
    `SELECT "unit_id", "effective_from", "effective_to", "body" FROM "accounting_policies"
      WHERE "tenant_id" = $1 AND "policy_kind" = 'loss_accounting' AND "approved_at" IS NOT NULL
        AND "effective_from" IS NOT NULL AND ("unit_id" = $2 OR "unit_id" IS NULL)`,
    [scope.tenantId, scope.unitId],
  );
  const versions = rows.map(
    (row): BasisVersion => ({
      scope: row.unit_id ? 'unit' : 'tenant',
      from: new Date(row.effective_from),
      to: row.effective_to ? new Date(row.effective_to) : null,
      declared: declaredFor(row.body),
    }),
  );
  if (declaredThroughout(versions, window)) return;
  throw invalid(
    'DAY_CADENCE_NEEDS_DECLARED',
    'a production-day cadence needs the declared loss basis on every date of its range',
  );
}

/**
 * 422 `WINDOW_TOO_LARGE` when the range rebuilds more than `PERIOD_MATERIALIZE_MAX_DAYS` days, as period
 * materialisation (A22); an open-ended range runs to the unit's last current period.
 */
export async function assertRangeSize(
  manager: EntityManager,
  scope: DayRange,
): Promise<void> {
  let end = scope.toDate;
  if (end === null) {
    const [row] = await manager.query<Array<{ last: string | null }>>(
      `SELECT to_char(max("local_date"), 'YYYY-MM-DD') AS "last" FROM "current_production_periods"
        WHERE "tenant_id" = $1 AND "unit_id" = $2 AND "local_date" >= $3::date`,
      [scope.tenantId, scope.unitId, scope.fromDate],
    );
    end = row?.last ? addDays(row.last, 1) : null;
  }
  const maxDays = appConfig().PERIOD_MATERIALIZE_MAX_DAYS;
  if (end === null || daysBetween(scope.fromDate, end) <= maxDays) return;
  throw invalid(
    'WINDOW_TOO_LARGE',
    `a cadence change rebuilds at most ${maxDays} days at once`,
  );
}
