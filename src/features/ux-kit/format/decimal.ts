import { type DigitSystem, localizeNumber, toLatinNumber } from '@/lib/dates';

/**
 * Decimal strings from the API (quantities, money, ratios) formatted without going through binary
 * floating point (plan 3.1, API conventions §5): rounding half away from zero on the digits themselves.
 */
const DECIMAL = /^(-?)(\d+)(?:\.(\d+))?$/;

export const MAX_SCALE = 8;

function addOne(digits: string): string {
  const chars = digits.split('');
  for (let i = chars.length - 1; i >= 0; i -= 1) {
    if (chars[i] !== '9') {
      chars[i] = String(Number(chars[i]) + 1);
      return chars.join('');
    }
    chars[i] = '0';
  }
  return `1${chars.join('')}`;
}

/** `value` rounded to `digits` fraction digits, as a plain decimal string (no grouping). */
export function roundDecimal(value: string, digits: number): string | null {
  const match = DECIMAL.exec(value.trim());
  if (!match) return null;
  const [, sign, int, frac = ''] = match;
  const padded = frac.padEnd(digits + 1, '0');
  let kept = `${int}${padded.slice(0, digits)}`;
  if (Number(padded[digits]) >= 5) kept = addOne(kept);
  const intPart = kept.slice(0, kept.length - digits).replace(/^0+(?=\d)/, '') || '0';
  const fracPart = digits > 0 ? `.${kept.slice(kept.length - digits)}` : '';
  const isZero = /^[0.]+$/.test(`${intPart}${fracPart}`);
  return `${sign && !isZero ? '-' : ''}${intPart}${fracPart}`;
}

/** `"12.50"` → `"12.5"`, `"5.00"` → `"5"`: a plain decimal string without needless fraction zeros. */
export function dropTrailingZeros(plain: string): string {
  return plain.includes('.') ? plain.replace(/\.?0+$/, '') : plain;
}

/** The value is exactly zero (`"0"`, `"-0.000"`), whatever digits it is later shown with. */
export function isExactZero(value: string): boolean {
  return /^-?0+(?:\.0+)?$/.test(value.trim());
}

export interface DecimalDisplayOptions {
  /** opt-in for breakdown tables: an exact zero reads "—" instead of "0" */
  zeroAsDash?: boolean;
}

/**
 * `"12345.678"` → `"12,345.68"` (Persian `digits`: `"۱۲٬۳۴۵٫۶۸"`): rounded to at most `fractionDigits`, with no
 * trailing fraction zeros (`"3696.00"` → `"3,696"`, `"12.50"` → `"12.5"`, owner 9 Dec 2026); non-decimal input is
 * returned unchanged, null/empty → "—". Display only: inputs, exports and payloads keep the canonical string.
 */
export function formatDecimal(value: string | null | undefined, fractionDigits = 2, digits?: DigitSystem, options?: DecimalDisplayOptions): string {
  if (value === null || value === undefined || value.trim() === '') return '—';
  if (options?.zeroAsDash && isExactZero(value)) return '—';
  const rounded = roundDecimal(value, fractionDigits);
  if (rounded === null) return value;
  return localizeNumber(groupThousands(dropTrailingZeros(rounded)), digits);
}

/** `"-1234567.5"` → `"-1,234,567.5"` (Latin digits). */
function groupThousands(plain: string): string {
  const [int, frac] = plain.split('.');
  const negative = int.startsWith('-');
  const grouped = (negative ? int.slice(1) : int).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${negative ? '-' : ''}${grouped}${frac !== undefined ? `.${frac}` : ''}`;
}

/** A JS number (a count, a length) as display text: `1234` → `"1,234"`; not finite or absent → "—". */
export function formatNumber(value: number | null | undefined, fractionDigits = 0, digits?: DigitSystem, options?: DecimalDisplayOptions): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  return formatDecimal(String(value), fractionDigits, digits, options);
}

/** `9.50001` → `"9.5"` with `significant` digits, trailing zeros dropped (no grouping); not finite → "—". */
export function formatSignificant(value: number | null | undefined, significant = 4, digits?: DigitSystem): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  return localizeNumber(String(Number(value.toPrecision(significant))), digits);
}

export interface DecimalInputResult {
  /** canonical decimal string, or null when the field is empty */
  value: string | null;
  error: string | null;
}

/**
 * Validates typed text as a decimal with at most `scale` fraction digits (no float conversion). Persian
 * or Arabic-Indic digits and separators typed by the user are read as Latin.
 */
export function parseDecimalInput(text: string, scale = MAX_SCALE, allowNegative = false): DecimalInputResult {
  const trimmed = toLatinNumber(text).trim().replace(/,/g, '');
  if (trimmed === '') return { value: null, error: null };
  const match = DECIMAL.exec(trimmed);
  if (!match) return { value: null, error: 'Enter a number' };
  if (match[1] && !allowNegative) return { value: null, error: 'Must not be negative' };
  if ((match[3] ?? '').length > scale) return { value: null, error: `At most ${scale} decimal places` };
  const int = match[2].replace(/^0+(?=\d)/, '');
  return { value: `${match[1]}${int}${match[3] ? `.${match[3]}` : ''}`, error: null };
}
