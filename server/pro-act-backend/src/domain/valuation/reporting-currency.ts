/**
 * The one currency Traverse Forge values, stores and shows money in (owner decision 9, 29 Nov 2026: USD only; FX
 * rates and every IRR option are removed). Every DTO enum, parser and check reads it from here.
 */
export const REPORTING_CURRENCY = 'USD';

/** The per-currency lists keep their shape with this one entry (plan decision D-P2-1). */
export const REPORTING_CURRENCIES = [REPORTING_CURRENCY] as const;

/** Fraction digits USD is shown with (exports, PDFs, screens); stored amounts keep 8. */
export const REPORTING_MINOR_UNITS = 2;

export type ReportingCurrency = (typeof REPORTING_CURRENCIES)[number];

export function isReportingCurrency(
  value: unknown,
): value is ReportingCurrency {
  return value === REPORTING_CURRENCY;
}

/** The USD entries of a stored per-currency list (older rows may still list IRR), in their stored order. */
export function onlyReported<T extends { currency: string | null }>(
  entries: readonly T[],
): T[] {
  return entries.filter((entry) => isReportingCurrency(entry.currency));
}
