import { EntityManager } from 'typeorm';
import { policyNotInForce } from '../policies/policy-not-in-force';
import { ProductionPeriod } from './entities/production-period.entity';
import {
  LossAccountingPolicy,
  parseLossAccounting,
} from './loss-accounting-policy';
import { policyBodiesInForce } from './policy-bodies-in-force';

/** A period and the `loss_accounting` version in force at its start. */
export interface CoveredPeriod {
  period: ProductionPeriod;
  policy: LossAccountingPolicy;
}

/**
 * The periods with the `loss_accounting` version in force at their start. No basis is ever assumed (owner N4, C04): a
 * period no approved version covers answers 422 POLICY_NOT_APPROVED, or with `skipUncovered` is left out.
 */
export async function coveredPeriods(
  manager: EntityManager,
  periods: readonly ProductionPeriod[],
  skipUncovered: boolean,
): Promise<CoveredPeriod[]> {
  const bodies = await policyBodiesInForce(
    manager,
    'loss_accounting',
    periods.map((p) => ({
      tenantId: p.tenantId,
      unitId: p.unitId,
      at: p.utcStart,
    })),
  );
  const missing = periods.find((_, i) => bodies[i] === undefined);
  if (missing && !skipUncovered) {
    throw await policyNotInForce(manager, {
      tenantId: missing.tenantId,
      unitId: missing.unitId,
      kind: 'loss_accounting',
      at: missing.utcStart,
    });
  }
  return periods.flatMap((period, i) =>
    bodies[i] === undefined
      ? []
      : [{ period, policy: parseLossAccounting(bodies[i]) }],
  );
}
