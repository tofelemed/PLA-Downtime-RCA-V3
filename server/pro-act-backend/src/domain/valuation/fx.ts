import { Dec } from '../actuals/decimal';

/** D-P2-8: why an amount priced in another currency than the reporting one has no value (never converted). */
export const CURRENCY_NOT_USD = 'currency_not_usd';

export interface Conversion {
  amount: Dec | null;
  reason: string | null;
}

/**
 * USD only (owner decision 9, valuation 2.9.0): nothing is converted. An amount already in the target currency
 * passes through; any other pair has no value, with reason `currency_not_usd` — never a guessed rate. Approved FX
 * rates are gone; contexts frozen before 2.9.0 are read through `runValuationContext`, which drops their FX snapshot.
 */
export function convert(
  amount: Dec,
  pair: { from: string; to: string },
): Conversion {
  if (pair.from === pair.to) return { amount, reason: null };
  return { amount: null, reason: CURRENCY_NOT_USD };
}
