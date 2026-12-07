import { useLossAccountingInForce } from '@/api/v2/queries/loss-accounting';
import type { LossAccountingInForceView, LossBasis, LossGrain, LossTargetSource } from '@/api/v2/types/loss-accounting';

export interface LossAccountingMode {
  grain: LossGrain;
  lossBasis: LossBasis;
  targetSource: LossTargetSource;
  isDeclared: boolean;
  isDay: boolean;
  isLoading: boolean;
}

/** What the server applies without a version or a PLA cadence row: computed from the plan, per shift. */
const COMPUTED_SHIFT: Pick<LossAccountingMode, 'grain' | 'lossBasis' | 'targetSource'> = {
  grain: 'shift',
  lossBasis: 'computed',
  targetSource: 'plan',
};

/**
 * Basis and grain as the server states them: with a unit its `unit` block (declared only where the unit's PLA cadence
 * row applies, P4); without one the plant-wide version's basis, per shift (the no-unit rule is Task 4.10b).
 */
function modeOf(data: LossAccountingInForceView | undefined, unitId?: string): Pick<LossAccountingMode, 'grain' | 'lossBasis' | 'targetSource'> {
  if (!data?.policy) return COMPUTED_SHIFT;
  const lossBasis = unitId ? (data.unit?.lossBasis ?? 'computed') : data.policy.lossBasis;
  const grain = unitId ? (data.unit?.grain ?? 'shift') : 'shift';
  return { grain, lossBasis, targetSource: lossBasis === 'declared' ? data.policy.targetSource : 'plan' };
}

/**
 * The loss accounting mode in force for the acting plant (a unit's own version, else plant-wide), fresh for 5 minutes.
 * When the read fails or has no data the computed / per-shift defaults are returned and `isLoading` is false, so a page
 * never breaks on it.
 */
export function useLossAccountingMode(unitId?: string): LossAccountingMode {
  const inForce = useLossAccountingInForce(unitId ?? null);
  const mode = modeOf(inForce.data, unitId);
  return {
    ...mode,
    isDeclared: mode.lossBasis === 'declared',
    isDay: mode.grain === 'day',
    isLoading: inForce.isLoading,
  };
}
