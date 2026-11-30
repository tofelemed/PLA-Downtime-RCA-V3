import { isReportingCurrency } from '../domain/valuation/reporting-currency';
import {
  ValuationContext,
  ValuationPolicySnapshot,
} from '../domain/valuation/valuation.types';

/** Keys of contexts frozen before valuation 2.9.0 that nothing reads any more (owner decision 9: no FX). */
const LEGACY_CONTEXT_KEYS: readonly string[] = ['fx', 'fxAverage'];
const LEGACY_POLICY_KEYS: readonly string[] = ['fx'];

function without<T extends object>(value: T, keys: readonly string[]): T {
  return Object.fromEntries(
    Object.entries(value).filter(([key]) => !keys.includes(key)),
  ) as T;
}

/**
 * The valuation context a run froze (`calculation_runs.valuation_context`), as every reader of stored runs uses it
 * (D-P2-6): the policy's reporting currencies filtered to USD in their stored order — the same filter
 * `loadLineValuation` applies to each line's amounts, so `amounts[i]` stays paired with `currencies[i]` (review
 * focus 1) — `fxPolicy` 'none' and no FX snapshot, month window or FX rule (D-P2-2). Everything else is the stored
 * value (engine version, policy ref, rates): nothing is recomputed and the stored run is never changed. Null for runs
 * calculated before plan 2.6 (no context).
 */
export function runValuationContext(
  run: { valuationContext: ValuationContext | null } | null | undefined,
): ValuationContext | null {
  const stored = run?.valuationContext;
  if (!stored) return null;
  const policy: ValuationPolicySnapshot = {
    ...without(stored.policy, LEGACY_POLICY_KEYS),
    currencies: stored.policy.currencies.filter(isReportingCurrency),
    fxPolicy: 'none',
  };
  return { ...without(stored, LEGACY_CONTEXT_KEYS), policy };
}
