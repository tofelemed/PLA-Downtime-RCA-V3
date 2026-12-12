import { useMemo } from 'react';
import { type DigitSystem, localizeNumber, useCalendarPreference } from '@/lib/dates';
import { formatDecimal, formatNumber, type DecimalDisplayOptions } from './format/decimal';

/** Most fraction digits a percentage is shown with. */
const PERCENT_DIGITS = 1;

/** Number formatters bound to the plant's digits setting (Latin or Persian digits and separators). */
export interface NumberFormat {
  digits: DigitSystem;
  /** a decimal string from the API, without trailing zeros: `"12345.678"` → `"12,345.68"` / `"۱۲٬۳۴۵٫۶۸"`, `"5.00"` → `"5"` */
  decimal: (value: string | null | undefined, fractionDigits?: number, options?: DecimalDisplayOptions) => string;
  /** a JS number (count, length, chart tick): `1234` → `"1,234"` / `"۱٬۲۳۴"` */
  number: (value: number | null | undefined, fractionDigits?: number, options?: DecimalDisplayOptions) => string;
  /** a percentage of a JS number already scaled to 0..100, at most 1 decimal: `87.5` → `"87.5 %"` / `"۸۷٫۵ %"` */
  percent: (value: number | null | undefined, fractionDigits?: number) => string;
  /** a chart axis tick: whole numbers without decimals (`2,500`), others with at most two (`0.25`) */
  axis: (value: number) => string;
  /** number text already formatted in Latin digits (`"87.5 %"`) in the plant's digits */
  text: (latin: string) => string;
}

/**
 * The plant's number formatters for every displayed number (quantities, money, counts, ratios, chart
 * ticks). Re-created when the digits setting changes, so the screen re-renders with it. Never for form
 * input values, exports, URLs, payloads or identifiers — those keep Latin digits.
 */
export function useNumberFormat(): NumberFormat {
  const { digits } = useCalendarPreference();
  return useMemo(
    () => ({
      digits,
      decimal: (value, fractionDigits = 2, options) => formatDecimal(value, fractionDigits, digits, options),
      number: (value, fractionDigits = 0, options) => formatNumber(value, fractionDigits, digits, options),
      percent: (value, fractionDigits = 0) => {
        const text = formatNumber(value, Math.min(fractionDigits, PERCENT_DIGITS));
        return text === '—' ? text : localizeNumber(`${text} %`, digits);
      },
      axis: (value) => formatNumber(value, Number.isInteger(value) ? 0 : 2, digits),
      text: (latin) => localizeNumber(latin, digits),
    }),
    [digits],
  );
}
