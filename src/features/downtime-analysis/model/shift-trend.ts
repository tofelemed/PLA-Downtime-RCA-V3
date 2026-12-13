import { seriesOnTimeAxis, type SeriesRowModel } from '@/features/pla-analytics/model/series';
import type { CalendarDisplayOptions } from '@/lib/dates';
import type { ScheduleClass } from './downtime-filters';
import type { TrendRow } from './trend-rows';

const SHIFT_KEY = /^(\d{4}-\d{2}-\d{2}) (.+)$/;

/** One shift as a line: a safe data key and the shift's name as the server keys it ("Day", "Night"). */
export interface ShiftLine {
  key: string;
  label: string;
}

/** "2026-11-01 Day" → the production day and the shift's name; null for any other key. */
function splitShiftKey(key: string): { day: string; shift: string } | null {
  const match = SHIFT_KEY.exec(key);
  return match ? { day: match[1], shift: match[2] } : null;
}

/** The shifts of a by-shift trend in the order they first appear, each with its line key. */
export function shiftLinesOf(rows: readonly TrendRow[]): ShiftLine[] {
  const names = [...new Set(rows.map((row) => splitShiftKey(row.key)?.shift).filter((name): name is string => Boolean(name)))];
  return names.map((label, index) => ({ key: `shift-${index}`, label }));
}

/**
 * A by-shift trend on a day axis (owner 13 Dec 2026, the PLA by-shift ruling): one row per production day, one value per
 * shift for the chosen schedule class — the server's value or null, never filled — so each shift is its own line and the
 * axis reads as dates. A day with no shift row (one daily total, or not calculated) is a gap; nothing is added here.
 */
export function shiftRowsOf(rows: readonly TrendRow[], scheduleClass: ScheduleClass, pref: CalendarDisplayOptions): SeriesRowModel[] {
  const keyOf = new Map(shiftLinesOf(rows).map((line) => [line.label, line.key]));
  const byDay = new Map<string, Record<string, string | null>>();
  for (const row of rows) {
    const parts = splitShiftKey(row.key);
    const key = parts ? keyOf.get(parts.shift) : undefined;
    if (!parts || !key) continue;
    byDay.set(parts.day, { ...byDay.get(parts.day), [key]: row.values[scheduleClass] ?? null });
  }
  return seriesOnTimeAxis([...byDay].map(([day, values]) => ({ label: day, values })), 'day', pref);
}
