import { isLocalDate } from '../calendar/wall-clock';

/**
 * An instant on the wire (owner #8, R4): RFC 3339 with seconds and an explicit offset, `Z` or `±HH:MM`; a
 * fraction of up to 9 digits is allowed. A time without an offset would be read in the server's zone, so it
 * is refused; a time without seconds is refused so every client sends one shape.
 */
export const INSTANT_PATTERN =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,9})?(Z|[+-]\d{2}:\d{2})$/;

const CLOCK = /T(\d{2}):(\d{2}):(\d{2})/;
const OFFSET = /[+-](\d{2}):(\d{2})$/;

/** Hours, minutes and seconds within a day (no 24:00 and no leap second) and an offset within ±23:59. */
function hasRealClock(value: string): boolean {
  const [hour, minute, second] = (CLOCK.exec(value) ?? []).slice(1).map(Number);
  if (hour > 23 || minute > 59 || second > 59) return false;
  const offset = OFFSET.exec(value);
  return !offset || (Number(offset[1]) <= 23 && Number(offset[2]) <= 59);
}

/** The wire shape and a real calendar date and time: `2026-02-30T00:00:00Z` is not an instant. */
export function isInstant(value: unknown): value is string {
  if (typeof value !== 'string' || !INSTANT_PATTERN.test(value)) return false;
  return (
    isLocalDate(value.slice(0, 10)) &&
    hasRealClock(value) &&
    !Number.isNaN(Date.parse(value))
  );
}

/** An operational (production) date on the wire: a real Gregorian `YYYY-MM-DD` date, never an instant. */
export function isOperationalDate(value: unknown): value is string {
  return typeof value === 'string' && isLocalDate(value);
}
