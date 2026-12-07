import { DeclaredEnginePolicy } from '../domain/accounting/declared.types';
import {
  LossAccountingPolicy,
  LossBasis,
  policyForBasis,
} from '../periods/loss-accounting-policy';

/**
 * The `loss_accounting` fields the accounting engine applies to a unit's period (declared mode, spec §4.4) with the
 * unit's basis on that date (D-P4-2: declared only where a PLA cadence row applies; computed reads the plan target).
 */
export function declaredPolicyOf(
  policy: LossAccountingPolicy,
  basis: LossBasis,
): Required<DeclaredEnginePolicy> {
  const applied = policyForBasis(policy, basis);
  return {
    lossBasis: applied.lossBasis,
    targetSource: applied.targetSource,
    stopsCrossCheck: applied.stopsCrossCheck,
    identityTolerance: applied.identityTolerance,
  };
}
