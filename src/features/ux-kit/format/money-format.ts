import type { DigitSystem } from '@/lib/dates';
import { formatDecimal } from './decimal';
import { withUnit } from './units';

/**
 * The one currency Traverse Forge values and shows money in (owner decision 9, 29 Nov 2026: USD only; the display
 * currency switch and every IRR option are removed). Mirrors the backend `REPORTING_CURRENCY`.
 */
export const REPORTING_CURRENCY = 'USD';

/**
 * Fraction digits money is shown with: whole dollars (owner 9 Dec 2026). Display only: stored amounts, inputs and
 * exports keep their cents.
 */
export const USD_DIGITS = 0;

/** Most fraction digits money per unit (a valuation rate, USD/t) is shown with: whole dollars would misstate every rate. */
export const USD_RATE_DIGITS = 2;

/** `"13165.05", "USD"` → `"13,165 USD"` (rounded for display only). */
export function formatCurrencyAmount(amount: string, currency: string, digits?: DigitSystem, fractionDigits = USD_DIGITS): string {
  return withUnit(formatDecimal(amount, fractionDigits, digits), currency);
}

/**
 * The USD entries of a list the server returns per currency. Stored history (decided proposals, legacy
 * snapshots) can still hold an IRR entry beside the USD one: only USD is shown, and a list without a USD
 * entry shows nothing rather than another currency. Nothing is converted here.
 */
export function usdEntries<T>(entries: readonly T[], currencyOf: (entry: T) => string | null): T[] {
  return entries.filter((entry) => currencyOf(entry) === REPORTING_CURRENCY);
}

/**
 * The value groups of a loss tree that may be shown: the US dollar one and the "not valued" one (no currency: lines
 * without a value, with their reasons). Only a stored amount in another currency (legacy IRR) is dropped, so a window
 * before finance approves a policy still shows its not-valued lines rather than nothing.
 */
export function usdOrNotValued<T>(entries: readonly T[], currencyOf: (entry: T) => string | null): T[] {
  return entries.filter((entry) => {
    const currency = currencyOf(entry);
    return currency === null || currency === REPORTING_CURRENCY;
  });
}
