import type { ReconciliationTrendView, TrendGroup } from '@/api/v2/types/pla-analytics';
import type { OeeReportView } from '@/api/v2/types/reports';
import type { CalendarDisplayOptions } from '@/lib/dates';
import { axisSlots, type AxisSpan } from './time-axis';

export interface SeriesRowModel {
  label: string;
  /** the axis tick, where the row sits on a time axis */
  tick?: string;
  /** an empty slot between two server rows on a time axis */
  gap?: boolean;
  /** a labelled tick of a long axis (the first day of a month): only these ticks are drawn */
  major?: boolean;
  values: Record<string, string | null>;
}

/** OEE report groups as chart rows: one value per component, the server's value or null (never filled). */
export function oeeRows(report: OeeReportView | undefined, labelOf: (key: string | null) => string = (key) => key ?? '—'): SeriesRowModel[] {
  return (report?.groups ?? []).map((group) => ({
    label: labelOf(group.key),
    values: Object.fromEntries(group.metrics.map((m) => [m.metric, m.value])),
  }));
}

/** Units of measure of a reconciliation trend, in server order (never mixed in one series). */
export function trendUnits(view: ReconciliationTrendView | undefined): Array<string | null> {
  return [...new Set((view?.buckets ?? []).filter((b) => b.uom !== null || b.excludedSlices === 0).map((b) => b.uom))];
}

/** Reconciliation trend buckets of one unit of measure as chart rows. */
export function residualRows(view: ReconciliationTrendView | undefined, uom: string | null): SeriesRowModel[] {
  return (view?.buckets ?? [])
    .filter((b) => b.uom === uom)
    .map((b) => ({ label: b.key, values: { unaccounted: b.unaccounted, overAccounted: b.overAccounted, overproduction: b.overproduction } }));
}

/**
 * Rows labelled with their server bucket keys (`oeeRows(report)`, `residualRows`) on a time axis (UI review 39.5, D16):
 * the plant short date as label and tick, and an empty row for each bucket missing between two of them, so the axis is
 * a time scale and a line breaks there. Server rows keep their order and values. With a `span` the axis also runs from the
 * window's first step to its last (a 1-year month trend: its 12 months, empty slots where no bucket came).
 */
export function seriesOnTimeAxis(rows: readonly SeriesRowModel[], groupBy: TrendGroup, pref: CalendarDisplayOptions, span?: AxisSpan): SeriesRowModel[] {
  const byKey = new Map(rows.map((row) => [row.label, row]));
  const slots = axisSlots(rows.map((row) => row.label), groupBy, pref, span).map((slot) => ({
    values: (slot.gap ? undefined : byKey.get(slot.key ?? ''))?.values ?? {},
    label: slot.label,
    tick: slot.tick,
    gap: slot.gap,
  }));
  return groupBy === 'day' ? withMonthTicks(slots) : slots;
}

/** A day axis longer than this many slots ticks by month (owner 13 Dec 2026: a 1-year trend reads as its months). */
export const MONTH_TICK_SLOTS = 62;

/** "Oct 2026" from the plant short date "17 Oct 2026": the label without its day (any plant calendar and digits). */
const monthOf = (label: string) => label.split(' ').slice(1).join(' ');

/**
 * Day rows on a long axis (more than `MONTH_TICK_SLOTS`): the first row of each month is a `major` tick reading the month
 * ("Nov", or "Nov 2026" when the axis spans years); the others keep their labels for the tooltip and the values table.
 */
export function withMonthTicks(rows: readonly SeriesRowModel[]): SeriesRowModel[] {
  if (rows.length <= MONTH_TICK_SLOTS) return [...rows];
  const years = new Set(rows.map((row) => monthOf(row.label).split(' ').at(-1)));
  return rows.map((row, index) => {
    const month = monthOf(row.label);
    if (index > 0 && monthOf(rows[index - 1].label) === month) return row;
    return { ...row, major: true, tick: years.size > 1 ? month : month.split(' ')[0] };
  });
}
