/**
 * Stable time windows for query keys (docs/UI_UX_AUDIT.md §4: "keys never repeat"). A preset such as
 * "last 7 days" computed from `Date.now()` changes every millisecond, so its cached report was never hit
 * again. The shared factories widen every instant bound to whole minutes (`from` down, `to` up): a
 * window already on minute boundaries is unchanged, a rolling one maps to the same key for a minute,
 * and nothing inside the requested window is ever cut off.
 */
import { addCalendarDays, startOfPlantDayUtc } from '@/lib/dates/zoned-time';

export const MINUTE_MS = 60_000;

const INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;
/** A zoned time without seconds (`…T06:30+03:30`, `…T06:30Z`): the API refuses it (R4), so it is rewritten. */
const SECONDS_LESS_ZONED = /T\d{2}:\d{2}(Z|[+-]\d{2}:\d{2})$/;
const URL_DATE = /^\d{4}-\d{2}-\d{2}$/;
const URL_ZONED = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/;

function roundInstant(value: string | undefined | null, direction: 'down' | 'up'): string | undefined | null {
  if (typeof value !== 'string' || !INSTANT.test(value)) return value;
  const ms = Date.parse(value);
  if (Number.isNaN(ms)) return value;
  const rounded = direction === 'down' ? Math.floor(ms / MINUTE_MS) * MINUTE_MS : Math.ceil(ms / MINUTE_MS) * MINUTE_MS;
  return rounded === ms && !SECONDS_LESS_ZONED.test(value) ? value : new Date(rounded).toISOString();
}

/** `YYYY-MM-DD` digits that name a real day (2026-02-30 rolls over to another day, so it does not). */
const isCalendarDay = (day: string): boolean => addCalendarDays(day, 0) === day;

/** True for a date-only address bound (`2026-11-01`). */
export const isUrlDate = (value: string | null | undefined): boolean => typeof value === 'string' && URL_DATE.test(value.trim());

/**
 * A window bound read from an address (`from` / `to` of a bookmark or an old link) in the API's shape
 * (`toISOString()`, R4). A date-only bound is the start of that plant day, 00:00 in `timeZone` (the server plant
 * clock's zone, Task 1.8b), else UTC midnight while the zone is unknown; a seconds-less zoned time keeps its instant;
 * a `+` the query string decoded to a space is restored. An offset-less time is not guessed in the browser's zone:
 * it, an impossible date and anything unreadable give null (the page's default window).
 */
export function urlInstant(value: string | null | undefined, timeZone?: string): string | null {
  if (!value) return null;
  const text = value.trim().replace(/ (\d{2}:\d{2})$/, '+$1');
  if (!URL_DATE.test(text) && !URL_ZONED.test(text)) return null;
  const ms = Date.parse(text);
  if (Number.isNaN(ms) || !isCalendarDay(text.slice(0, 10))) return null;
  if (URL_DATE.test(text) && timeZone) return startOfPlantDayUtc(text, timeZone);
  return new Date(ms).toISOString();
}

/**
 * The `from` / `to` window of an address in the API's shape (`urlInstant`, date-only bounds on the plant clock of
 * `timeZone` when known), or null when absent, unreadable or not ordered.
 */
export function urlWindow(params: URLSearchParams, timeZone?: string): { from: string; to: string } | null {
  const from = urlInstant(params.get('from'), timeZone);
  const to = urlInstant(params.get('to'), timeZone);
  return from && to && Date.parse(from) < Date.parse(to) ? { from, to } : null;
}

/** `from` floored to the minute (date-only and non-instant values are returned unchanged). */
export function floorToMinute<T extends string | undefined | null>(value: T): T {
  return roundInstant(value, 'down') as T;
}

/** `to` raised to the next whole minute (half-open windows: never drops data inside the window). */
export function ceilToMinute<T extends string | undefined | null>(value: T): T {
  return roundInstant(value, 'up') as T;
}

/** A copy of `params` with `from` / `to` widened to whole minutes; other fields untouched. */
export function stabilizeWindowParams<T extends object>(params: T): T {
  const record = params as Record<string, unknown>;
  const from = record.from;
  const to = record.to;
  if (typeof from !== 'string' && typeof to !== 'string') return params;
  return {
    ...params,
    ...(typeof from === 'string' ? { from: floorToMinute(from) } : {}),
    ...(typeof to === 'string' ? { to: ceilToMinute(to) } : {}),
  };
}

export interface RollingWindow {
  from: string;
  to: string;
}

/**
 * A rolling window ending "now" with minute-stable bounds, for presets (`rollingWindow(7 * DAY_MS)`).
 * Feature code should compute presets with this instead of `new Date().toISOString()`.
 */
export function rollingWindow(durationMs: number, nowMs: number = Date.now()): RollingWindow {
  const to = Math.ceil(nowMs / MINUTE_MS) * MINUTE_MS;
  return { from: new Date(to - durationMs).toISOString(), to: new Date(to).toISOString() };
}

export const HOUR_MS = 60 * MINUTE_MS;
export const DAY_MS = 24 * HOUR_MS;
