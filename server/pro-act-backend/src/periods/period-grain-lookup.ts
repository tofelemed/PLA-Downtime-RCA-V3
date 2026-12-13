import { EntityManager } from 'typeorm';
import { loadCadenceRows } from '../cadence/unit-cadence.loader';
import type { PeriodGrain } from '../domain/cadence/period-grain';
import { cadenceOn, CadenceRow, grainOn } from '../domain/cadence/unit-cadence';
import type { InstancePiece } from '../domain/periods/period-builder';
import { policyNotInForce } from '../policies/policy-not-in-force';
import { parseLossAccounting, unitLossBasis } from './loss-accounting-policy';
import { policyBodiesInForce } from './policy-bodies-in-force';

export type GrainOf = (unitId: string, localDate: string) => PeriodGrain;

export interface UnitDateGrains {
  grainOf: GrainOf;
  /** the first piece of each unit date no approved `loss_accounting` version covers; such a date has no grain */
  uncovered: InstancePiece[];
}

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
  const row = cadenceOn(rows, piece.unitId, piece.localDate);
  return unitLossBasis(parseLossAccounting(body), row) === 'declared';
}

/** `readGrains` for dates that must all have a grain: an uncovered one answers 422 POLICY_NOT_APPROVED (N4, C04). */
export async function grainLookup(
  manager: EntityManager,
  tenantId: string,
  pieces: readonly InstancePiece[],
): Promise<GrainOf> {
  const { grainOf, uncovered } = await readGrains(manager, tenantId, pieces);
  if (uncovered.length === 0) return grainOf;
  throw await policyNotInForce(manager, {
    tenantId,
    unitId: uncovered[0].unitId,
    kind: 'loss_accounting',
    at: uncovered[0].utcStart,
  });
}

/**
 * The grain of each unit date the pieces cover (P4 4.4): the PLA cadence's grain where the unit is declared on that
 * date, else shift — a day row left on a unit that turned computed builds shift periods (decision 18, A17). No grain is
 * assumed for a date no approved version covers: it is listed in `uncovered`.
 */
export async function readGrains(
  manager: EntityManager,
  tenantId: string,
  pieces: readonly InstancePiece[],
): Promise<UnitDateGrains> {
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
    firsts.flatMap((piece, i): Array<[string, PeriodGrain]> => {
      if (bodies[i] === undefined) return [];
      const grain = declaredOn(bodies[i], rows, piece)
        ? grainOn(rows, piece.unitId, piece.localDate)
        : 'shift';
      return [[`${piece.unitId}|${piece.localDate}`, grain]];
    }),
  );
  return {
    grainOf: (unitId, localDate) =>
      grains.get(`${unitId}|${localDate}`) ?? 'shift',
    uncovered: firsts.filter((_, i) => bodies[i] === undefined),
  };
}
