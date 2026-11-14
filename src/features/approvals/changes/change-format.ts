import type { ApprovalChangeField } from '@/api/v2/types/approvals';
import { QUANTITY_DIGITS } from '@/features/ux-kit/format/units';

/** Most fraction digits a change shows. */
const MAX_DIGITS = 4;

/** Fraction digits a plain number needs (at most 4), so `0.985` is not shown as `0.99` and `600000` stays whole. */
export function fractionDigitsOf(value: string): number {
  const fraction = value.split('.')[1]?.replace(/0+$/, '') ?? '';
  return Math.min(fraction.length, MAX_DIGITS);
}

/** Enum-like server words (`contribution_margin`) read as words; free text stays as written. */
export function wordsOf(value: string): string {
  return /^[a-z0-9]+(_[a-z0-9]+)+$/.test(value) ? value.replace(/_/g, ' ') : value;
}

const sides = (field: Pick<ApprovalChangeField, 'before' | 'after'>) => [field.before, field.after].filter((value): value is string => value !== null);
/** The step between the two sides is below the last digit shown, so at that count the change would vanish or read wrong. */
const belowLastDigit = (a: string, b: string, digits: number) => Math.abs(Number(a) - Number(b)) < 10 ** -digits;

/**
 * One digit count for both sides of a change (page 41 ruling 14, D16). Quantities, and numbers with a unit, read in the
 * plant's quantity digits (2), unless the change is finer than that (28.004 → 28.006): then up to 4, so a change is
 * never invisible. A number without a unit shows the digits its values carry. Only the digits shown change, never a value.
 */
export function changeDigits(field: Pick<ApprovalChangeField, 'format' | 'unit' | 'before' | 'after' | 'changed'>): number {
  const values = sides(field);
  const own = Math.max(0, ...values.map(fractionDigitsOf));
  const quantityLike = field.format === 'quantity' || (field.format === 'number' && field.unit !== null);
  if (!quantityLike) return own;
  const [before, after] = [field.before, field.after];
  if (field.changed && before !== null && after !== null && before !== after && belowLastDigit(before, after, QUANTITY_DIGITS)) {
    return Math.max(QUANTITY_DIGITS, Math.min(own, MAX_DIGITS));
  }
  return QUANTITY_DIGITS;
}
