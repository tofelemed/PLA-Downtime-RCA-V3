import type { DigitSystem } from '@/lib/dates';
import { formatDecimal } from './decimal';

/**
 * The one separator between a figure and its unit or currency (QA: "28t", "4,200USD"): a space,
 * kept inside the figure's own text so it never collapses between inline elements.
 */
export const UNIT_SEPARATOR = ' ';

/** The plant's quantity precision: tonnes and other quantities show at most 1 decimal (owner 9 Dec 2026). */
export const QUANTITY_DIGITS = 1;

/** `"28", "t"` → `"28 t"`; no unit, or no figure ("—"), leaves the figure as it is. */
export function withUnit(figure: string, unit: string | null | undefined): string {
  if (!unit || figure === '—') return figure;
  return `${figure}${UNIT_SEPARATOR}${unit}`;
}

/** A decimal string with its unit of measure: `"28.04", "t"` → `"28 t"`; null → "—". */
export function formatQuantity(value: string | null | undefined, uom: string | null | undefined, fractionDigits = QUANTITY_DIGITS, digits?: DigitSystem): string {
  return withUnit(formatDecimal(value, fractionDigits, digits), uom);
}
