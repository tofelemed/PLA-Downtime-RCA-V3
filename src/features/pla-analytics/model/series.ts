import type { ReconciliationTrendView, TrendGroup } from '@/api/v2/types/pla-analytics';
import type { OeeReportView } from '@/api/v2/types/reports';
import type { CalendarDisplayOptions } from '@/lib/dates';
import { axisSlots } from './time-axis';

export interface SeriesRowModel {
  label: string;
  /** the axis tick, where the row sits on a time axis */
  tick?: string;
  /** an empty slot between two server rows on a time axis */
  gap?: boolean;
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
 * a time scale and a line breaks there. Server rows keep their order and values.
 */
export function seriesOnTimeAxis(rows: readonly SeriesRowModel[], groupBy: TrendGroup, pref: CalendarDisplayOptions): SeriesRowModel[] {
  const byKey = new Map(rows.map((row) => [row.label, row]));
  return axisSlots(rows.map((row) => row.label), groupBy, pref).map((slot) => ({
    values: (slot.gap ? undefined : byKey.get(slot.key ?? ''))?.values ?? {},
    label: slot.label,
    tick: slot.tick,
    gap: slot.gap,
  }));
}
