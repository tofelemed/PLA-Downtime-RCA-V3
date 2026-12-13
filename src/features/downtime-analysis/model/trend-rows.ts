import type { DowntimeGroupView } from '@/api/v2/types/reports';
import { withMonthTicks } from '@/features/pla-analytics/model/series';
import { axisSlots, type AxisSpan } from '@/features/pla-analytics/model/time-axis';
import type { CalendarDisplayOptions } from '@/lib/dates';
import type { ScheduleClass } from './downtime-filters';

export interface TrendSeries {
  scheduleClass: ScheduleClass;
  groups: readonly DowntimeGroupView[];
}

/** One time bucket of the trend: the server value of each schedule class (decimal strings, absent = none). */
export interface TrendRow {
  key: string;
  label: string;
  /** the chart's axis tick (the short date, without the year inside one year) */
  tick?: string;
  /** a bucket between two server buckets with no data of its own: an empty slot on the chart's time axis */
  gap?: boolean;
  /** a labelled tick of a long day axis (a month's first day): when any row has one, only those ticks are drawn */
  major?: boolean;
  values: Partial<Record<ScheduleClass, string>>;
}

/**
 * Lines the per-class server series up by their site-local key (day, ISO week, month or
 * "date shift") in chronological order. Values are placed, never added: the stack is drawn by the chart.
 */
export function trendRows(series: readonly TrendSeries[]): TrendRow[] {
  const rows = new Map<string, TrendRow>();
  for (const { scheduleClass, groups } of series) {
    for (const group of groups) {
      if (group.key === null) continue;
      const row = rows.get(group.key) ?? { key: group.key, label: group.label ?? group.key, values: {} };
      row.values[scheduleClass] = group.value;
      rows.set(group.key, row);
    }
  }
  return [...rows.values()].sort((a, b) => a.key.localeCompare(b.key));
}

/**
 * The chart's rows on a time axis (UI review 39.5): the trend rows in their order, with an empty row for each bucket
 * missing between two of them, each ticked in the short date (no year inside one year). With a `span` (a month trend,
 * owner 13 Dec 2026) the axis runs over the whole window: a month without figures is an empty slot, never a zero bar.
 * A long day axis ticks by month (`major`).
 */
export function trendChartRows(rows: readonly TrendRow[], groupBy: string, pref: CalendarDisplayOptions, span?: AxisSpan): TrendRow[] {
  const byKey = new Map(rows.map((row) => [row.key, row]));
  const slots = axisSlots(rows.map((row) => row.key), groupBy, pref, span).map((slot): TrendRow => {
    const row = slot.gap ? undefined : byKey.get(slot.key ?? '');
    if (!row) return { key: slot.key ?? '', label: slot.label, tick: slot.tick, gap: true, values: {} };
    return { ...row, tick: row.label === slot.label ? slot.tick : row.label };
  });
  if (groupBy !== 'day') return slots;
  const ticked = withMonthTicks(slots.map((slot) => ({ label: slot.label, values: {} })));
  return slots.map((slot, index) => (ticked[index].major ? { ...slot, major: true, tick: ticked[index].tick } : slot));
}

/** One bar of the chart: the row's label and each class's value as a number, or null where the report sent none. */
export type TrendPoint = { label: string } & Partial<Record<ScheduleClass, number | null>>;

/**
 * The chart's points (page 16 ruling 10, downtime-sme G11): one per row, each class's value as the report sent it, and
 * null — never 0 — for a class the report sent no value for, so the chart draws no segment and the tooltip reads "—".
 */
export function trendPoints(rows: readonly TrendRow[], classes: readonly ScheduleClass[]): TrendPoint[] {
  return rows.map((row) => ({
    label: row.label,
    ...Object.fromEntries(classes.map((scheduleClass) => {
      const value = row.values[scheduleClass];
      return [scheduleClass, value === undefined ? null : Number(value)];
    })),
  }));
}

/** A tooltip line's value: "—" where the class has no value, else the value in the chart's format. */
export function tooltipValue(value: unknown, format: (value: unknown) => string): string {
  return value === null || value === undefined ? '—' : format(value);
}
