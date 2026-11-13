import { type DigitSystem, toDigits, toLatinDigits } from '@/lib/dates';

/** UI review X23: the time of a date-time field is typed on the 24-hour clock, whatever the browser's locale. */
export const INVALID_TIME_MESSAGE = 'Enter the time as HH:MM (24-hour).';

/** `HH:MM`, `H:MM`, `HHMM` or `HMM` (Latin or Persian digits); the colon may be left out on a numeric keypad. */
const TYPED_TIME = /^(\d{1,2}):?(\d{2})$/;

/** Result of reading typed text: `value` is `HH:MM` or `''` (blank); `error` when it is not a 24-hour time. */
export interface ParsedTimeText {
  value: string;
  error: string | null;
}

/** `0830`, `8:30`, `۰۸:۳۰` → `08:30`; blank → `''`; `24:00`, `12:60`, `8:30 PM` → the error. */
export function parseTimeText(text: string): ParsedTimeText {
  const trimmed = toLatinDigits(text.trim());
  if (trimmed === '') return { value: '', error: null };
  const match = TYPED_TIME.exec(trimmed);
  const [hours, minutes] = match ? [Number(match[1]), Number(match[2])] : [Number.NaN, Number.NaN];
  if (!(hours <= 23 && minutes <= 59)) return { value: '', error: INVALID_TIME_MESSAGE };
  const pad = (n: number) => String(n).padStart(2, '0');
  return { value: `${pad(hours)}:${pad(minutes)}`, error: null };
}

const WHOLE_TIME = /^\d{2}:?\d{2}$/;

/** A whole typed time, `HH:MM` or `HHMM` (Persian digits too): taken as soon as it is typed. */
export function isCompleteTimeText(text: string): boolean {
  return WHOLE_TIME.test(toLatinDigits(text.trim()));
}

/** `HH:MM` → the text shown in the field, in the plant's digits (typed Persian digits read back, `parseTimeText`). */
export function timeToText(time: string, digits: DigitSystem = 'latin'): string {
  return time ? toDigits(time, digits) : '';
}
