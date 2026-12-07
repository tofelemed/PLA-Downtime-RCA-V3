import type { PlantDay } from '@/api/v2/types/plant-clock';
import { formatShortDate, formatShortDateTime, toDigits, utcToPlantLocal, type CalendarPreference } from '@/lib/dates';

/** One tick of the stop timeline's axis: its place on the window (0..100) and its label. */
export interface AxisTick {
  left: number;
  label: string;
}

export interface AxisPlant {
  timeZone: string;
  pref: CalendarPreference;
}

interface Span {
  from: number;
  to: number;
}

const HOUR_MS = 3_600_000;
const MAX_TICKS = 8;
const DAY_STEPS = [1, 2, 3, 5, 7, 14];
const HOUR_STEPS = [3, 6, 12];
/** Windows up to this length tick in hours on the plant clock. */
const HOURLY_UP_TO_MS = 48 * HOUR_MS;

const leftOf = (at: number, span: Span) => ((at - span.from) / (span.to - span.from)) * 100;
const inside = (at: number, span: Span) => at >= span.from && at < span.to;

/** The first step that keeps the ticks to eight; past the largest, the step that does. */
function stepFor(count: number, steps: readonly number[]): number {
  return steps.find((step) => Math.ceil(count / step) <= MAX_TICKS) ?? Math.ceil(count / MAX_TICKS);
}

/** The server's production-day starts (`range.days[].start`, Task 1.8b) as instants: a 25 h DST day stays 25 h. */
export function dayTicks(days: readonly Pick<PlantDay, 'start'>[]): Date[] {
  return days.map((day) => new Date(day.start));
}

/** Production-day starts inside the window, thinned to at most eight, labelled with the short date ("12 Oct"). */
function dailyTicks(days: readonly PlantDay[], span: Span, plant: AxisPlant): AxisTick[] {
  const starts = dayTicks(days)
    .map((at, i) => ({ date: days[i].date, at: at.getTime() }))
    .filter(({ at }) => inside(at, span));
  const step = stepFor(starts.length, DAY_STEPS);
  return starts.filter((_, i) => i % step === 0).map(({ date, at }) => ({ left: leftOf(at, span), label: formatShortDate(date, plant.pref, false) }));
}

/** The production day (server window) an instant falls in; '' outside the days. */
function dayOf(at: number, days: readonly PlantDay[]): string {
  return days.find((day) => at >= Date.parse(day.start) && at < Date.parse(day.end))?.date ?? '';
}

/** Every 3 (6, 12) hours from the first production-day start; the first tick of each production day carries its date. */
function hourTicks(days: readonly PlantDay[], span: Span, plant: AxisPlant): AxisTick[] {
  const step = stepFor(Math.ceil((span.to - span.from) / (3 * HOUR_MS)), HOUR_STEPS.map((hours) => hours / 3)) * 3 * HOUR_MS;
  const origin = days.length > 0 ? Date.parse(days[0].start) : Number.NaN;
  const ticks: AxisTick[] = [];
  let lastDay = '';
  for (let at = origin; at < span.to && !Number.isNaN(at); at += step) {
    if (!inside(at, span)) continue;
    const iso = new Date(at).toISOString();
    const day = dayOf(at, days);
    const time = toDigits(utcToPlantLocal(iso, plant.timeZone).slice(11, 16), plant.pref.digits);
    ticks.push({ left: leftOf(at, span), label: day === lastDay ? time : formatShortDateTime(iso, { timeZone: plant.timeZone, ...plant.pref }) });
    lastDay = day;
  }
  return ticks;
}

/**
 * The ticks of the stop timeline's time axis (page 14 ruling 18): layout read off the window, no figure. Windows over
 * two days tick at the production-day starts, every 1, 2, 3, 5, 7 or 14 days so at most eight show; shorter windows
 * tick every 3 hours on the plant clock (6 or 12 when 3 would give more than eight). `days` are the server's
 * production days the window touches (`GET /v2/plant-clock` range, oldest first); none while they load: no ticks.
 */
export function axisTicks(range: { from: string; to: string }, plant: AxisPlant, days: readonly PlantDay[]): AxisTick[] {
  const span = { from: Date.parse(range.from), to: Date.parse(range.to) };
  if (!(span.to > span.from)) return [];
  return span.to - span.from > HOURLY_UP_TO_MS ? dailyTicks(days, span, plant) : hourTicks(days, span, plant);
}
