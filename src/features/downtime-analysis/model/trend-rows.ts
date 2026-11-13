import type { DowntimeGroupView } from '@/api/v2/types/reports';
import type { ScheduleClass } from './downtime-filters';

export interface TrendSeries {
  scheduleClass: ScheduleClass;
  groups: readonly DowntimeGroupView[];
}

/** One time bucket of the trend: the server value of each schedule class (decimal strings, absent = none). */
export interface TrendRow {
  key: string;
  label: string;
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
