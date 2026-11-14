import type { GridWorkflowState } from '@/api/v2/types/period-overview';
import type { DowntimeGroupView } from '@/api/v2/types/reports';
import { analysisContextParams } from '@/features/analysis-navigation/analysis-context';
import { parseFilters, type DowntimeFilters } from '@/features/downtime-analysis/model/downtime-filters';
import { tileDrill } from '@/features/downtime-analysis/model/downtime-links';
import type { ChartDrillItem } from '../components/chart-drills';
import type { AnalyticsScope } from '../model/analytics-scope';
import { COVERED_PARAM, PERIODS_PARAM } from '../model/period-list';
import { dashboardDrillContext, drillHref, eventsHref, RCA_LIST_LINKS, stopsToCodeHref } from './dashboard-links';
import type { KpiDrill } from './kpi-tile';
import type { QuantityField } from './plan-tile-model';

/**
 * One place for the Dashboard's tile drills (page 39 ruling 8): every tile opens its rows through the existing link
 * builders, carrying "Approved only" (ruling 9), so the target's figures are the tile's.
 */

/** Plan, Actual and Below plan → the statement's days; Explained → the loss breakdown; Not explained → the Unaccounted periods. */
export function planTileDrill(scope: AnalyticsScope, id: QuantityField): KpiDrill {
  if (id === 'explained') return { to: drillHref(scope, '/pla-analytics/losses'), label: 'Loss breakdown' };
  if (id === 'unexplained') return { to: drillHref(scope, '/pla-analytics/reconciliation', { [PERIODS_PARAM]: 'unaccounted' }), label: 'Reconciliation' };
  return { to: drillHref(scope, '/pla-analytics/statement', {}, '#per-day'), label: 'Per day' };
}

/** Every OEE tile → PLA › OEE (none on a declared plant: the card shows no tile, Ask 2). */
export function oeeTileDrill(scope: AnalyticsScope): KpiDrill {
  return { to: drillHref(scope, '/pla-analytics/oee'), label: 'OEE' };
}

/** The Downtime pages' filters of the dashboard scope: its units and window, approved only (page 13's `tileDrill` reads them). */
export function dashboardDowntimeFilters(scope: AnalyticsScope): DowntimeFilters {
  return parseFilters(analysisContextParams(dashboardDrillContext(scope)), Date.parse(scope.to));
}

/** A downtime tile → its stop records, through page 13's `tileDrill` (Planned and Unplanned with their class). */
export function downtimeTileDrill(scope: AnalyticsScope, metric: string): KpiDrill | undefined {
  return tileDrill(metric, dashboardDowntimeFilters(scope), { basis: 'summary' }) ?? undefined;
}

/**
 * A workflow count → the cross-plan list of its periods on Reconciliation & data quality, holding only the periods the
 * tile counts (the month close coverage rule, UI review 39.2).
 */
export function workflowTileDrill(scope: AnalyticsScope, state: GridWorkflowState): KpiDrill {
  return { to: drillHref(scope, '/pla-analytics/reconciliation', { [PERIODS_PARAM]: state, [COVERED_PARAM]: '1' }), label: 'Periods' };
}

/** Overdue → the overdue card of Reconciliation & data quality. */
export function overdueTileDrill(scope: AnalyticsScope): KpiDrill {
  return { to: drillHref(scope, '/pla-analytics/reconciliation', {}, '#overdue'), label: 'Overdue periods' };
}

export type RcaCountKey = 'open' | 'overdue' | 'critical' | 'overdueActions' | 'effectivenessPending';

const RCA_TARGETS: Readonly<Record<RcaCountKey, { to: string; label: string }>> = {
  open: { to: RCA_LIST_LINKS.open, label: 'Investigations' },
  overdue: { to: RCA_LIST_LINKS.overdue, label: 'Investigations' },
  critical: { to: RCA_LIST_LINKS.critical, label: 'Investigations' },
  overdueActions: { to: RCA_LIST_LINKS.overdueActions, label: 'Actions' },
  effectivenessPending: { to: RCA_LIST_LINKS.effectivenessPending, label: 'Actions' },
};

/** An investigation or action count → its filtered list on RCA analysis (investigations and actions are not windowed). */
export function rcaTileDrill(key: RcaCountKey): KpiDrill {
  return RCA_TARGETS[key];
}

/** Top unplanned causes → each reason's stops; "Not coded" → the stops to code (page 39 ruling 8, downtime-sme D4). */
export function paretoDrills(scope: AnalyticsScope, groups: readonly DowntimeGroupView[]): ChartDrillItem[] {
  return groups.map((group) =>
    group.key === null
      ? { key: 'not-coded', label: 'Not coded', to: stopsToCodeHref(scope) }
      : { key: group.key, label: group.label ?? 'Not coded', to: eventsHref(scope, { kinds: 'downtime', reasons: group.key }) },
  );
}
