import type { ApprovalChangeField } from '@/api/v2/types/approvals';
import { USD_DIGITS, USD_RATE_DIGITS } from '@/features/ux-kit/format/money-format';
import { QUANTITY_DIGITS } from '@/features/ux-kit/format/units';

/** Most fraction digits a change shows. */
const MAX_DIGITS = 4;

/** Fraction digits a plain number needs (at most 4), so `0.985` is not shown as `0.99` and `600000` stays whole. */
export function fractionDigitsOf(value: string): number {
  const fraction = value.split('.')[1]?.replace(/0+$/, '') ?? '';
  return Math.min(fraction.length, MAX_DIGITS);
}

/**
 * Fields whose text is written by people, names a record or is a unit of measure (`notes`, `toUnitId` named by the
 * server, `quantityUom`): never a stored word, so never re-cased. Matched on the key's last part.
 */
const AS_WRITTEN = /(id|ref|uom|unit|timebase|name|code|key|reason|note|notes|evidence|comment|title|risk|cause|by)$/i;
/** Lower-case letters only, three or more ("alternate", "contribution margin"); a one- or two-letter unit ("h", "t") never. */
const STORED_WORD = /^[a-z][a-z ]{2,}$/;

/**
 * Enum-like server words (`contribution_margin`) read as words; free text stays as written. With the field's `key`, a
 * stored word of a word field reads in sentence case, its label ("alternate" → "Alternate", UI review 42.4).
 */
export function wordsOf(value: string, key?: string): string {
  const words = /^[a-z0-9]+(_[a-z0-9]+)+$/.test(value) ? value.replace(/_/g, ' ') : value;
  if (key === undefined || AS_WRITTEN.test(key.split('.').pop() ?? key) || !STORED_WORD.test(words)) return words;
  return words.charAt(0).toUpperCase() + words.slice(1);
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

/**
 * Money reads in whole dollars; a rate per unit (USD/t), or a change finer than a dollar (12.40 → 12.45), keeps its
 * cents, so no rate is misstated and no change is invisible.
 */
export function moneyDigits(field: Pick<ApprovalChangeField, 'unit' | 'before' | 'after' | 'changed'>): number {
  if (field.unit !== null) return USD_RATE_DIGITS;
  const { before, after } = field;
  const finer = field.changed && before !== null && after !== null && before !== after && belowLastDigit(before, after, USD_DIGITS);
  return finer ? USD_RATE_DIGITS : USD_DIGITS;
}
