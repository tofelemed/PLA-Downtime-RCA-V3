import type { OeeReportView } from '@/api/v2/types/reports';
import type { CalendarDisplayOptions } from '@/lib/dates';
import { findKpi } from './display';
import { seriesOnTimeAxis, type SeriesRowModel } from './series';

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** One shift as a chart series: a safe data key and the shift's name as the server keys it ("Day", "Night"). */
export interface ShiftSeries {
  key: string;
  label: string;
}

/** "2026-11-01 Day" → the day and the shift's name; null for a key that is not "<date> <shift>". */
function splitShiftKey(key: string | null): { day: string; shift: string } | null {
  const [day, ...rest] = (key ?? '').split(' ');
  const shift = rest.join(' ');
  return DATE.test(day) && shift ? { day, shift } : null;
}

/** The shifts of an OEE-by-shift report in the order they first appear, each with its series key. */
export function shiftSeriesOf(report: OeeReportView | undefined): ShiftSeries[] {
  const names = [...new Set((report?.groups ?? []).map((group) => splitShiftKey(group.key)?.shift).filter((name): name is string => Boolean(name)))];
  return names.map((label, index) => ({ key: `shift-${index}`, label }));
}

/**
 * OEE by shift on a day axis (owner 13 Dec 2026, round 3): one row per production day, one value per shift for the
 * chosen metric — the server's value or null, never filled — so each shift is its own line and the axis reads as dates.
 * Days with no shift row (accounted as one daily total, or not calculated) are gaps.
 */
export function shiftRowsOnTimeAxis(report: OeeReportView | undefined, metric: string, pref: CalendarDisplayOptions): SeriesRowModel[] {
  const keyOf = new Map(shiftSeriesOf(report).map((series) => [series.label, series.key]));
  const byDay = new Map<string, Record<string, string | null>>();
  for (const group of report?.groups ?? []) {
    const parts = splitShiftKey(group.key);
    const key = parts ? keyOf.get(parts.shift) : undefined;
    if (!parts || !key) continue;
    byDay.set(parts.day, { ...byDay.get(parts.day), [key]: findKpi(group.metrics, metric)?.value ?? null });
  }
  return seriesOnTimeAxis([...byDay].map(([day, values]) => ({ label: day, values })), 'day', pref);
}
