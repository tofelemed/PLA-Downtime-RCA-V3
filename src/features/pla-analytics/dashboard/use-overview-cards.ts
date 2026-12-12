import { useOeeReport } from '@/api/v2/queries/reports';
import { useReconciliationStatus, useReconciliationTrend } from '@/api/v2/queries/pla-analytics';
import { useRcaSummary } from '@/api/v2/queries/rca-cases';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { useCalendarPreference } from '@/lib/dates';
import { oeeQuery, statusQuery, trendQuery, type AnalyticsScope } from '../model/analytics-scope';
import type { DashboardNode } from '../model/dashboard-scope';
import { readingsNoteText } from '../model/readings-note';
import { downtimeCards, oeeCard, periodsCard, planCards, rcaCards, type OverviewCard } from './overview-cards';
import { defaultUom, totalsByUom } from './plan-tile-model';
import { useDowntimeSeries } from './use-downtime-series';

/** A card with how its source query stands: loading shows a placeholder, a failed one says so in place of the figure. */
export interface OverviewCardState extends OverviewCard {
  loading: boolean;
  failed: boolean;
}

const withState = (cards: readonly OverviewCard[], query: { isLoading: boolean; isError: boolean }): OverviewCardState[] =>
  cards.map((card) => ({ ...card, loading: query.isLoading, failed: query.isError }));

/** The plan totals of the scope in its default unit of measure (units are never added), and the trend's buckets. */
export function usePlanTotals(scope: AnalyticsScope) {
  const env = useEventHubEnv();
  const query = useReconciliationTrend(trendQuery(scope), env.timezone);
  const totals = totalsByUom(query.data?.data.totals ?? []);
  const uom = defaultUom(totals);
  return { query, total: totals.find((row) => row.uom === uom), uom: uom ?? '', buckets: query.data?.data.buckets ?? [] };
}

/**
 * The Overview's ten cards (owner P01 D1, 12 Dec 2026) from the server figures the module pages show: production, OEE,
 * downtime, investigations and periods. Nothing is computed here; each source loads, fails and retries on its own.
 */
export function useOverviewCards(scope: AnalyticsScope, node: DashboardNode): OverviewCardState[] {
  const env = useEventHubEnv();
  const { digits } = useCalendarPreference();
  const plan = usePlanTotals(scope);
  const oee = useOeeReport(oeeQuery(scope, 'unit', 'operational'), env.timezone);
  const downtime = useDowntimeSeries(scope, node.assetId);
  const rca = useRcaSummary();
  const status = useReconciliationStatus(statusQuery(scope), env.timezone);
  const readings = readingsNoteText(oee.data?.data, env.unitName);
  return [
    ...withState(planCards(plan.total, digits), plan.query),
    ...withState([oeeCard(oee.data?.data.total, readings, digits)], oee),
    ...withState(downtimeCards(downtime.summary, downtime.asset, digits), downtime.query),
    ...withState(rcaCards(rca.data, digits), rca),
    ...withState([periodsCard(status.data?.data, digits)], status),
  ];
}
