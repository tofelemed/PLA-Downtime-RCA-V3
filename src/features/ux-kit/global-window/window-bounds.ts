import { HOUR_MS, MINUTE_MS, rollingWindow } from '@/api/v2/queries/time-window';
import { addCalendarDays, isoDateToJalali, jalaliToIsoDate, parsePlantMonth, plantLocalToUtc, plantMonthOf, shiftPlantMonth, utcToPlantLocal, type CalendarSystem } from '@/lib/dates';
import type { GlobalWindow } from './global-window-store';
import { windowPresetOf, type WindowPresetKey } from './window-presets';

/**
 * What a month window needs of the plant clock (the server's `GET /plant-clock`): its zone, the production-day start
 * (`HH:mm`; null = calendar days, 00:00) and the month calendar reports and month close use.
 */
export interface PlantMonthClock {
  timeZone: string;
  dayStart: string | null;
  calendarSystem: CalendarSystem;
}

export interface WindowBounds {
  from: string;
  to: string;
}

/** The month presets (owner 14 Dec 2026): whole plant months, the current one to date. Day presets stay rolling. */
const PRESET_MONTHS: Partial<Readonly<Record<WindowPresetKey, number>>> = { '3m': 3, '6m': 6, '1y': 12 };

/** The months a preset covers, or null for a rolling day preset (24 h, 7 days, 30 days). */
export const presetMonthsOf = (key: WindowPresetKey): number | null => PRESET_MONTHS[key] ?? null;

const dayStartOf = (clock: PlantMonthClock) => clock.dayStart ?? '00:00';

/** The plant month (`YYYY-MM`, in the plant's calendar) of the production day an instant falls in. */
export function plantMonthAt(instant: number, clock: PlantMonthClock): string | null {
  const local = utcToPlantLocal(new Date(instant).toISOString(), clock.timeZone);
  if (!local) return null;
  const date = local.slice(11, 16) < dayStartOf(clock) ? addCalendarDays(local.slice(0, 10), -1) : local.slice(0, 10);
  if (clock.calendarSystem !== 'persian') return date.slice(0, 7);
  const jalali = isoDateToJalali(date);
  return jalali ? plantMonthOf(jalali.jy, jalali.jm) : null;
}

/** UTC instant (ms) of the production-day start of the 1st of a plant month; null for a malformed month. */
export function plantMonthStart(month: string, clock: PlantMonthClock): number | null {
  const parsed = parsePlantMonth(month);
  if (!parsed) return null;
  const first = clock.calendarSystem === 'persian' ? jalaliToIsoDate(parsed.year, parsed.month, 1) : `${month}-01`;
  const iso = first ? plantLocalToUtc(`${first}T${dayStartOf(clock)}`, clock.timeZone) : null;
  return iso ? Date.parse(iso) : null;
}

/**
 * Whole plant months: the `months` ending with the plant month of `now`, stepped back `offset` times; to `end` (now, with
 * any look-ahead) at offset 0, else to the start of the month after the last.
 */
function monthBounds(months: number, header: { offset: number; now: number; end: number }, clock: PlantMonthClock): WindowBounds | null {
  const current = plantMonthAt(header.now, clock);
  if (!current) return null;
  const last = shiftPlantMonth(current, header.offset * months);
  const from = plantMonthStart(shiftPlantMonth(last, months - 1), clock);
  const to = header.offset > 0 ? plantMonthStart(shiftPlantMonth(last, -1), clock) : Math.ceil(header.end / MINUTE_MS) * MINUTE_MS;
  return from === null || to === null || to <= from ? null : { from: new Date(from).toISOString(), to: new Date(to).toISOString() };
}

/**
 * The one place the header's preset becomes dates (owner 14 Dec 2026, "Month windows cover whole months"). 3 months,
 * 6 months and 1 year cover whole calendar months in the plant clock: from the production-day start of the 1st of the
 * month N − 1 months before the current plant month, to now (1 year on 14 Dec 2026 = 1 Jan 2026 06:00 plant time → now,
 * 12 month slots). 24 h, 7 days and 30 days stay rolling, minute-stable. Stepped back (`offset`), a month preset is the
 * N whole months before, a day preset ends whole window lengths earlier. `lookaheadMs` extends a window ending now (the
 * Event Hub's). While the plant clock is unknown a month preset falls back to its rolling length.
 */
export function presetBounds(header: Pick<GlobalWindow, 'key' | 'offset'>, now: number, clock: PlantMonthClock | null | undefined, lookaheadMs = 0): WindowBounds {
  const offset = Math.max(0, header.offset);
  const ahead = offset > 0 ? 0 : lookaheadMs;
  const months = presetMonthsOf(header.key);
  const whole = months !== null && clock ? monthBounds(months, { offset, now, end: now + ahead }, clock) : null;
  if (whole) return whole;
  const length = windowPresetOf(header.key).hours * HOUR_MS;
  return rollingWindow(length + ahead, now - offset * length + ahead);
}
