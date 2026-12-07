import type { DigitSystem } from '@/lib/dates';
import { formatDecimal } from './decimal';
import { withUnit } from './units';

/**
 * The one currency Traverse Forge values and shows money in (owner decision 9, 29 Nov 2026: USD only; the display
 * currency switch and every IRR option are removed). Mirrors the backend `REPORTING_CURRENCY`.
 */
export const REPORTING_CURRENCY = 'USD';

/** Fraction digits money is shown with (USD has a two-digit minor unit). */
export const USD_DIGITS = 2;

/** `"1234.5", "USD"` → `"1,234.50 USD"` (rounded for display only; two decimals for every code). */
export function formatCurrencyAmount(amount: string, currency: string, digits?: DigitSystem): string {
  return withUnit(formatDecimal(amount, USD_DIGITS, digits), currency);
}

/**
 * The USD entries of a list the server returns per currency. Stored history (decided proposals, legacy
 * snapshots) can still hold an IRR entry beside the USD one: only USD is shown, and a list without a USD
 * entry shows nothing rather than another currency. Nothing is converted here.
 */
export function usdEntries<T>(entries: readonly T[], currencyOf: (entry: T) => string | null): T[] {
  return entries.filter((entry) => currencyOf(entry) === REPORTING_CURRENCY);
}
