import { addCalendarDays, formatShortDate, startOfPlantDayUtc, toDigits, utcToPlantLocal, type CalendarPreference } from '@/lib/dates';

/** One tick of the trend's time axis: the instant it stands at and its label. */
export interface TrendTick {
  at: number;
  label: string;
}

export interface TrendAxisPlant {
  timeZone: string;
  pref: CalendarPreference;
}

interface Span {
  from: number;
  to: number;
}

const MINUTE_MS = 60_000;
const DAY_MS = 86_400_000;
/** Minute steps that divide a day, so a tick always falls on the plant midnight a period crosses. */
const MINUTE_STEPS = [1, 2, 5, 10, 15, 30, 60, 120, 180, 360, 720];
const DAY_STEPS = [1, 2, 3, 5, 7, 14];
/** Room one label needs on the axis (px), and the width the value axis and margins take. */
const TICK_ROOM_PX = 64;
const AXIS_ROOM_PX = 60;
/** Until the chart has measured itself. */
const DEFAULT_MAX_TICKS = 8;

/** How many ticks fit a chart of this width (2 to 10); eight before it is measured. */
export function maxTicksFor(width: number | null): number {
  if (width === null) return DEFAULT_MAX_TICKS;
  return Math.min(10, Math.max(2, Math.floor((width - AXIS_ROOM_PX) / TICK_ROOM_PX)));
}

const localDateOf = (at: number, timeZone: string) => utcToPlantLocal(new Date(at).toISOString(), timeZone).slice(0, 10);

/** Every `step` minutes from the plant midnight before the period; the first tick of a new day reads its date ("18 Oct"). */
function minuteTicks(span: Span, plant: TrendAxisPlant, step: number): TrendTick[] {
  const stepMs = step * MINUTE_MS;
  const origin = Date.parse(startOfPlantDayUtc(localDateOf(span.from, plant.timeZone), plant.timeZone) ?? '');
  if (Number.isNaN(origin)) return [];
  const ticks: TrendTick[] = [];
  let lastDay = '';
  for (let at = origin + Math.ceil((span.from - origin) / stepMs) * stepMs; at <= span.to; at += stepMs) {
    const local = utcToPlantLocal(new Date(at).toISOString(), plant.timeZone);
    const day = local.slice(0, 10);
    const newDay = lastDay !== '' && day !== lastDay;
    ticks.push({ at, label: newDay ? formatShortDate(day, plant.pref, false) : toDigits(local.slice(11, 16), plant.pref.digits) });
    lastDay = day;
  }
  return ticks;
}

/** At least this many ticks at `stepMs` fall in the period: more than `max` rules the step out before any is read. */
const tooMany = (span: Span, stepMs: number, max: number) => Math.floor((span.to - span.from) / stepMs) > max;

/** The plant midnights inside the period, every `step` days, labelled with the short date ("17 Oct"). */
function dayTicks(span: Span, plant: TrendAxisPlant, step: number): TrendTick[] {
  const last = localDateOf(span.to, plant.timeZone);
  const ticks: TrendTick[] = [];
  for (let date = localDateOf(span.from, plant.timeZone); date <= last; date = addCalendarDays(date, 1)) {
    const at = Date.parse(startOfPlantDayUtc(date, plant.timeZone) ?? '');
    if (at >= span.from && at <= span.to) ticks.push({ at, label: formatShortDate(date, plant.pref, false) });
  }
  return ticks.filter((_, index) => index % step === 0);
}

/**
 * The trend's time axis (page 59, UI review 59.6): layout read off the period, no figure. The finest step whose ticks
 * fit (`maxTicks`, from the chart's width): minutes or hours from the plant midnight, the first tick of each new day
 * reading its short date; past 12 hours a step, plant midnights every 1, 2, 3, 5, 7 or 14 days.
 */
export function trendTicks(span: Span, plant: TrendAxisPlant, maxTicks: number): TrendTick[] {
  if (!(span.to > span.from)) return [];
  for (const step of MINUTE_STEPS) {
    const ticks = tooMany(span, step * MINUTE_MS, maxTicks) ? null : minuteTicks(span, plant, step);
    if (ticks && ticks.length <= maxTicks) return ticks;
  }
  for (const step of DAY_STEPS) {
    const ticks = tooMany(span, step * DAY_MS, maxTicks) ? null : dayTicks(span, plant, step);
    if (ticks && ticks.length <= maxTicks) return ticks;
  }
  return dayTicks(span, plant, Math.ceil((span.to - span.from) / DAY_MS / maxTicks));
}
