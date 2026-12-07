import { EntityManager } from 'typeorm';
import { loadCadenceRows } from '../cadence/unit-cadence.loader';
import type { PeriodGrain } from '../domain/cadence/period-grain';
import { cadenceOn, CadenceRow, grainOn } from '../domain/cadence/unit-cadence';
import type { InstancePiece } from '../domain/periods/period-builder';
import { parseLossAccounting, unitLossBasis } from './loss-accounting-policy';
import { policyBodiesInForce } from './policy-bodies-in-force';

export type GrainOf = (unitId: string, localDate: string) => PeriodGrain;

/** The first piece of each unit date (pieces in any order). */
function firstPieces(pieces: readonly InstancePiece[]): InstancePiece[] {
  const first = new Map<string, InstancePiece>();
  for (const piece of pieces) {
    const key = `${piece.unitId}|${piece.localDate}`;
    const seen = first.get(key);
    if (!seen || piece.utcStart < seen.utcStart) first.set(key, piece);
  }
  return [...first.values()];
}

/** Whether the unit is declared on the date: the version in force at the date's start says so and a row applies. */
function declaredOn(
  body: unknown,
  rows: readonly CadenceRow[],
  piece: InstancePiece,
): boolean {
  if (body === undefined) return false;
  const row = cadenceOn(rows, piece.unitId, piece.localDate);
  return unitLossBasis(parseLossAccounting(body), row) === 'declared';
}

/**
 * The grain of each unit date the pieces cover (P4 4.4): the PLA cadence's grain where the unit is declared on that
 * date, else shift — a day row left on a unit that turned computed builds shift periods (decision 18, A17).
 */
export async function grainLookup(
  manager: EntityManager,
  tenantId: string,
  pieces: readonly InstancePiece[],
): Promise<GrainOf> {
  const firsts = firstPieces(pieces);
  const unitIds = [...new Set(firsts.map((piece) => piece.unitId))];
  const [rows, bodies] = await Promise.all([
    loadCadenceRows(manager, { tenantId, unitIds }),
    policyBodiesInForce(
      manager,
      'loss_accounting',
      firsts.map((p) => ({ tenantId, unitId: p.unitId, at: p.utcStart })),
    ),
  ]);
  const grains = new Map(
    firsts.map((piece, i): [string, PeriodGrain] => [
      `${piece.unitId}|${piece.localDate}`,
      declaredOn(bodies[i], rows, piece)
        ? grainOn(rows, piece.unitId, piece.localDate)
        : 'shift',
    ]),
  );
  return (unitId, localDate) => grains.get(`${unitId}|${localDate}`) ?? 'shift';
}
