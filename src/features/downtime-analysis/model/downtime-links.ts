import { withAnalysisContext, type AnalysisContext } from '@/features/analysis-navigation/analysis-context';
import type { LossTreeGroupView } from '@/api/v2/types/pla-analytics';
import type { KpiDrill } from '@/features/pla-analytics/dashboard/kpi-tile';
import { toSearchParams, type DowntimeFilters, type ScheduleClass } from './downtime-filters';

/** What a Stop records link narrows besides the page's filters. */
export interface StopRecordsPatch {
  scheduleClass?: ScheduleClass;
  unitIds?: string[];
}

/**
 * Stops & timeline › Stop records with the page's filters (the same module keeps them: units, window, schedule class),
 * optionally one class or the calendar section's units; the reason drill path is not carried (page 13 ruling 16).
 */
export function stopRecordsHref(filters: DowntimeFilters, patch: StopRecordsPatch = {}): string {
  const unitIds = patch.unitIds ? [...patch.unitIds].sort() : filters.unitIds;
  const scheduleClass = patch.scheduleClass ?? filters.scheduleClass;
  return `/downtime/stops?${toSearchParams({ ...filters, unitIds, scheduleClass, reasonPath: [] })}`;
}

/**
 * Causes & Pareto › Downtime reasons for one crew (page 16 ruling 13): the crew replaces the band's crews, every other
 * filter is kept (units, window, products, shifts, schedule class, micro-stops, revision, measure); the reason drill
 * path starts at the top. No stop list filters by crew, and the reasons of the crew add up to its row.
 */
export function crewReasonsHref(filters: DowntimeFilters, crewId: string): string {
  const params = toSearchParams({ ...filters, crewIds: [crewId], reasonPath: [] });
  params.set('analysis', 'reasons');
  return `/downtime/causes?${params}`;
}

/** The units and window of the filters, as the shared analysis context carries them (no revision or other narrowing). */
function unitsAndWindow(filters: DowntimeFilters): AnalysisContext {
  const window = filters.relativeWindow ? { relativeWindow: filters.relativeWindow } : { from: filters.from, to: filters.to, windowLabel: filters.windowLabel };
  return filters.unitIds.length > 0 ? { ...window, unitIds: filters.unitIds } : window;
}

/** Event Hub "To code": the uncoded stops of the same units and window, with Code for event writers (ruling 16). */
export function stopsToCodeHref(filters: DowntimeFilters): string {
  return withAnalysisContext('/events?kinds=downtime&coding=uncoded', unitsAndWindow(filters));
}

/**
 * Event Hub: the stops coded in one reason, same units and window (page 15 ruling 14). Not the schedule class, products,
 * shifts or crews: the Lost production card does not apply them. Every coding state; the reason's own id only.
 */
export function reasonStopsHref(filters: DowntimeFilters, reasonId: string): string {
  return withAnalysisContext(`/events?${new URLSearchParams({ kinds: 'downtime', reasons: reasonId })}`, unitsAndWindow(filters));
}

/** Event Hub: the stops of one asset, same units, window and schedule class (page 15 ruling 21, the dashboard's pattern). */
export function assetStopsHref(filters: DowntimeFilters, assetId: string): string {
  const own = new URLSearchParams({ kinds: 'downtime', assets: assetId });
  if (filters.scheduleClass !== 'all') own.set('classes', filters.scheduleClass);
  return withAnalysisContext(`/events?${own}`, unitsAndWindow(filters));
}

/**
 * Where a Lost production row leads (page 15 ruling 14): nowhere when its lines explain no event (manual lines), Event Hub
 * "To code" for "Not coded", else the stops of its reason.
 */
/** The plant's accounting basis: on a declared plant a Lost production row stands for production loss events, not stops. */
export interface LossRowPlant {
  declared: boolean;
}

/** Event Hub: the OT-declared production loss events of one reason, or the uncoded ones (`null`), same units and window. */
function declaredEventsHref(filters: DowntimeFilters, reasonId: string | null): string {
  const own = reasonId === null ? { kinds: 'production_loss', coding: 'uncoded' } : { kinds: 'production_loss', reasons: reasonId };
  return withAnalysisContext(`/events?${new URLSearchParams(own)}`, unitsAndWindow(filters));
}

/**
 * Where a Lost production row leads: nowhere for manual lines; on a computed plant the stops of its reason (Not coded:
 * "To code"); on a declared plant the production loss events its tonnes come from (owner 2026-11-13, page 15 review 15.5).
 */
export function lostProductionLink(filters: DowntimeFilters, group: Pick<LossTreeGroupView, 'key' | 'eventLines'>, plant?: LossRowPlant): string | null {
  if (group.eventLines === 0) return null;
  if (plant?.declared) return declaredEventsHref(filters, group.key);
  return group.key === null ? stopsToCodeHref(filters) : reasonStopsHref(filters, group.key);
}

/** Where a tile sits: the period summary, or the calendar-basis section with its units. */
export type DrillScope = { basis: 'summary' } | { basis: 'calendar'; unitIds: readonly string[] };

const STOP_RECORDS = 'Stop records';

/** Summary figures whose stops are the page's Stop records list as it is. */
const SUMMARY_RECORDS = new Set([
  'downtime_total', 'stop_count', 'scheduled_availability', 'controllable_availability', 'downtime_in_schedule', 'carry_in_count', 'mean_stop_duration', 'onstream_factor',
]);

/** Class figures open the list with their class. */
const CLASS_OF: Readonly<Record<string, ScheduleClass>> = {
  downtime_planned: 'planned',
  downtime_unplanned: 'unplanned',
  downtime_external: 'external',
  unknown_time: 'unknown',
};

const CALENDAR_RECORDS = new Set(['calendar_availability', 'downtime_total', 'stop_count']);

function calendarDrill(metric: string, filters: DowntimeFilters, unitIds: readonly string[]): KpiDrill | null {
  if (CALENDAR_RECORDS.has(metric)) return { to: stopRecordsHref(filters, { unitIds: [...unitIds] }), label: STOP_RECORDS };
  if (metric === 'downtime_unplanned') return { to: stopRecordsHref(filters, { unitIds: [...unitIds], scheduleClass: 'unplanned' }), label: STOP_RECORDS };
  return null;
}

/**
 * The drill of a tile (page 13 ruling 16, owner rule: every KPI drills down), or null where no list holds only its
 * stops: micro-stops, equivalent downtime, maintenance overrun and the calendar MTBF (never unplanned stops as
 * failures, downtime-sme D5). The help says why.
 */
export function tileDrill(metric: string, filters: DowntimeFilters, scope: DrillScope): KpiDrill | null {
  if (scope.basis === 'calendar') return calendarDrill(metric, filters, scope.unitIds);
  if (SUMMARY_RECORDS.has(metric)) return { to: stopRecordsHref(filters), label: STOP_RECORDS };
  const scheduleClass = CLASS_OF[metric];
  if (scheduleClass) return { to: stopRecordsHref(filters, { scheduleClass }), label: STOP_RECORDS };
  if (metric === 'coded_downtime_ratio') return { to: stopsToCodeHref(filters), label: 'To code' };
  return null;
}
