import { EntityManager } from 'typeorm';
import { loadPlantCadenceRows } from '../../cadence/unit-cadence.loader';
import { loadPlantClock } from '../../calendar/plant-clock.service';
import { PeriodGrain } from '../../domain/cadence/period-grain';
import {
  cadenceOn,
  CadenceRow,
  grainOn,
} from '../../domain/cadence/unit-cadence';
import { PlantClockError } from '../../domain/time/plant-clock-error';
import {
  LossBasis,
  parseLossAccounting,
  unitLossBasis,
} from '../../periods/loss-accounting-policy';
import { policyBodiesInForce } from '../../periods/policy-bodies-in-force';

/** A unit's loss basis and period grain on an operational date (P4 4.2b, D-P4-2). */
export interface LossAccountingUnitV2View {
  unitId: string;
  date: string;
  lossBasis: LossBasis;
  grain: PeriodGrain;
  /** the PLA cadence row in force; null = the unit is accounted per shift, computed */
  cadenceRowId: string | null;
}

export interface UnitBasis {
  /** null without `unitId`, or when the plant has no operational date (no time zone or published calendar) */
  unit: LossAccountingUnitV2View | null;
  /** some unit of the plant is declared on the date: a declared version in force for it and a cadence row */
  anyDeclared: boolean;
}

const NONE: UnitBasis = { unit: null, anyDeclared: false };

/**
 * The unit block and `anyDeclared` of GET /v2/loss-accounting. The date defaults to the plant's operational date now;
 * a version counts when in force at the date's end (or now, for today). A plant without a clock answers `NONE`, never
 * 422 (A16): Plant settings of a new plant keeps working.
 */
export async function unitBasisOf(
  manager: EntityManager,
  scope: { tenantId: string; unitId?: string; date?: string },
  now: Date = new Date(),
): Promise<UnitBasis> {
  const day = await dayOf(manager, scope.tenantId, scope.date, now);
  if (!day) return NONE;
  const rows = await loadPlantCadenceRows(manager, scope.tenantId);
  const units = [
    ...new Set([
      ...(scope.unitId ? [scope.unitId] : []),
      ...rows.map((row) => row.unitId),
    ]),
  ];
  const bodies = await policyBodiesInForce(
    manager,
    'loss_accounting',
    units.map((unitId) => ({ tenantId: scope.tenantId, unitId, at: day.at })),
  );
  const basisOf = (unitId: string): LossBasis => {
    const body = bodies[units.indexOf(unitId)];
    if (body === undefined) return 'computed';
    return unitLossBasis(
      parseLossAccounting(body),
      cadenceOn(rows, unitId, day.date),
    );
  };
  return {
    unit: scope.unitId ? unitView(rows, scope.unitId, day.date, basisOf) : null,
    anyDeclared: units.some((unitId) => basisOf(unitId) === 'declared'),
  };
}

function unitView(
  rows: readonly CadenceRow[],
  unitId: string,
  date: string,
  basisOf: (unitId: string) => LossBasis,
): LossAccountingUnitV2View {
  return {
    unitId,
    date,
    lossBasis: basisOf(unitId),
    grain: grainOn(rows, unitId, date),
    cadenceRowId: cadenceOn(rows, unitId, date)?.id ?? null,
  };
}

/** The operational date and the instant its versions are read at, or null when the plant has no clock. */
async function dayOf(
  manager: EntityManager,
  tenantId: string,
  date: string | undefined,
  now: Date,
): Promise<{ date: string; at: Date } | null> {
  try {
    const clock = await loadPlantClock(manager, tenantId);
    const day = date ?? clock.operationalDateAt(now);
    const end = clock.dayWindow(day).end.getTime() - 1;
    return { date: day, at: new Date(Math.min(end, now.getTime())) };
  } catch (error) {
    if (error instanceof PlantClockError) return null;
    throw error;
  }
}
