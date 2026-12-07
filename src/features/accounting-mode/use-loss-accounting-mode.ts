import { useLossAccountingInForce } from '@/api/v2/queries/loss-accounting';
import type { LossAccountingInForceView, LossBasis, LossGrain, LossTargetSource } from '@/api/v2/types/loss-accounting';

export interface LossAccountingMode {
  grain: LossGrain;
  lossBasis: LossBasis;
  targetSource: LossTargetSource;
  isDeclared: boolean;
  isDay: boolean;
  isLoading: boolean;
  /**
   * F10: no unit was given, so the mode is per unit and none is stated (computed per shift here); callers show no
   * plant-wide mode label and read `anyDeclared` for the page structure
   */
  perUnit: boolean;
  /** the server's: some unit of the plant is declared today (4.2b) */
  anyDeclared: boolean;
}

/** What the server applies without a version or a PLA cadence row: computed from the plan, per shift. */
const COMPUTED_SHIFT: Pick<LossAccountingMode, 'grain' | 'lossBasis' | 'targetSource'> = {
  grain: 'shift',
  lossBasis: 'computed',
  targetSource: 'plan',
};

/**
 * Basis and grain as the server states them for a unit: its `unit` block (declared only where the unit's PLA cadence row
 * applies, P4). Without a unit the mode is per unit (F10, 4.10b): computed per shift, never the plant-wide version's.
 */
function modeOf(data: LossAccountingInForceView | undefined, unitId?: string): Pick<LossAccountingMode, 'grain' | 'lossBasis' | 'targetSource'> {
  if (!unitId || !data?.policy) return COMPUTED_SHIFT;
  const lossBasis = data.unit?.lossBasis ?? 'computed';
  const grain = data.unit?.grain ?? 'shift';
  return { grain, lossBasis, targetSource: lossBasis === 'declared' ? data.policy.targetSource : 'plan' };
}

/**
 * The loss accounting mode in force for a unit on the plant's operational date today, fresh for 5 minutes. Without a unit
 * `perUnit` is true and the mode reads computed per shift; `anyDeclared` is the server's either way. When the read fails
 * or has no data the computed / per-shift defaults are returned and `isLoading` is false, so a page never breaks on it.
 */
export function useLossAccountingMode(unitId?: string): LossAccountingMode {
  const inForce = useLossAccountingInForce(unitId ?? null);
  const mode = modeOf(inForce.data, unitId);
  return {
    ...mode,
    isDeclared: mode.lossBasis === 'declared',
    isDay: mode.grain === 'day',
    isLoading: inForce.isLoading,
    perUnit: !unitId,
    anyDeclared: inForce.data?.anyDeclared ?? false,
  };
}
