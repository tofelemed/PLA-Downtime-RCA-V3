import { UnprocessableEntityException } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { loadPlantClock } from '../../calendar/plant-clock.service';
import { cadenceOn, CadenceRow } from '../../domain/cadence/unit-cadence';
import { PeriodGrain } from '../../domain/cadence/period-grain';
import { PlantClockError } from '../../domain/time/plant-clock-error';
import { AccountingPolicy } from '../../periods/entities/accounting-policy.entity';
import { parseLossAccounting } from '../../periods/loss-accounting-policy';

interface CadenceSqlRow {
  id: string;
  unit_id: string;
  from_date: string;
  grain: PeriodGrain;
}

/**
 * Approved cadence rows of the units a draft applies to: its own unit, or — plant-wide — every unit without an
 * approved unit version in force at `$3` (that override, not the draft, decides its basis). Uses
 * UQ_unit_period_grains_approved.
 */
const ROWS_SQL = `SELECT g."id", g."unit_id", to_char(g."from_date", 'YYYY-MM-DD') AS "from_date", g."grain"
  FROM "unit_period_grains" g
 WHERE g."tenant_id" = $1 AND g."state" = 'approved'
   AND ($2::uuid IS NULL OR g."unit_id" = $2::uuid)
   AND ($2::uuid IS NOT NULL OR NOT EXISTS (SELECT 1 FROM "accounting_policies" ap
         WHERE ap."tenant_id" = $1 AND ap."policy_kind" = 'loss_accounting' AND ap."unit_id" = g."unit_id"
           AND ap."approved_at" IS NOT NULL AND ap."effective_from" <= $3
           AND (ap."effective_to" IS NULL OR ap."effective_to" > $3)))
 ORDER BY g."unit_id", g."from_date"`;

/**
 * 422 `DAY_CADENCE_IN_FORCE` (decision 18) when approving a `computed` draft from `from` would leave a unit it applies
 * to with an approved production-day row in force on or after the operational date of `from`: daily periods need the
 * declared basis. `details.unitIds` names the units; their PLA cadence goes back to shifts first.
 */
export async function assertNoDayCadence(
  manager: EntityManager,
  draft: AccountingPolicy,
  from: Date,
): Promise<void> {
  if (parseLossAccounting(draft.body).lossBasis !== 'computed') return;
  const sqlRows = await manager.query<CadenceSqlRow[]>(ROWS_SQL, [
    draft.tenantId,
    draft.unitId,
    from,
  ]);
  if (!sqlRows.some((row) => row.grain === 'day')) return;
  const rows = sqlRows.map(
    (row): CadenceRow => ({
      id: row.id,
      unitId: row.unit_id,
      fromDate: row.from_date,
      grain: row.grain,
    }),
  );
  const date = await operationalDateOf(manager, draft.tenantId, from);
  const unitIds = dayUnits(rows, date);
  if (unitIds.length === 0) return;
  throw new UnprocessableEntityException({
    code: 'DAY_CADENCE_IN_FORCE',
    message: `units with production-day periods need the declared basis: ${unitIds.join(', ')}`,
    details: { unitIds },
  });
}

/** Units whose row in force on `date`, or a later row, is a production day. */
function dayUnits(rows: readonly CadenceRow[], date: string): string[] {
  const units = [...new Set(rows.map((row) => row.unitId))];
  return units.filter(
    (unitId) =>
      cadenceOn(rows, unitId, date)?.grain === 'day' ||
      rows.some(
        (row) =>
          row.unitId === unitId && row.fromDate > date && row.grain === 'day',
      ),
  );
}

/**
 * The operational date of an instant on the plant clock. A plant without a clock (no time zone or published calendar)
 * cannot have approved a day row since P4 (the request needs the clock), so its UTC date is close enough.
 */
async function operationalDateOf(
  manager: EntityManager,
  tenantId: string,
  at: Date,
): Promise<string> {
  try {
    const clock = await loadPlantClock(manager, tenantId);
    return clock.operationalDateAt(at);
  } catch (error) {
    if (error instanceof PlantClockError) return at.toISOString().slice(0, 10);
    throw error;
  }
}
