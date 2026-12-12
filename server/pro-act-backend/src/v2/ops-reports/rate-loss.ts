import { EntityManager } from 'typeorm';
import { Dec } from '../../domain/actuals/decimal';
import { KpiMetric } from '../../domain/kpi/kpi.types';
import { AnalyticsResponse } from '../common/response';
import {
  aggregateView,
  KpiAggregateView,
  reportEnvelope,
} from '../reports/kpi-reports-v2.view';
import {
  kpiGroups,
  periodStats,
  policyVersions,
  TIME_GROUPS,
} from '../reports/report-sql';
import { oeeReadingsBasis } from '../reports/oee-readings-basis';
import { ReportScope } from '../reports/report-scope';
import {
  equivalentAtOrigin,
  withoutEquivalentAtOrigin,
} from '../reports/starvation-origin';

/** Equivalent downtime (SME Q5) beside the performance component it lowers. */
const METRICS: readonly KpiMetric[] = ['downtime_equivalent', 'performance'];

export interface RateLossMonthView {
  /** plant month `YYYY-MM` */
  month: string;
  /** seconds of rate lost by partial-impact events, as time at the reference rate */
  equivalentDowntime: KpiAggregateView;
  performance: KpiAggregateView;
}

export interface RateLossView {
  months: RateLossMonthView[];
  total: {
    equivalentDowntime: KpiAggregateView;
    performance: KpiAggregateView;
  };
  calculationRunIds: string[];
  /**
   * Owner decision 2026-12-08: units of the shown runs that declare their losses; their OEE components come from the
   * meter readings (losses stay declared). A declared unit without readings has no figure (null with its reason).
   */
  declaredUnitIds: string[];
  /** "from declared production" when `declaredUnitIds` is not empty, else null */
  readingsLabel: string | null;
}

/** Final wave 9 (OD9): a multi-unit scope counts derived starvation's equivalent downtime at its origin unit only. */
function equivalentView(
  terms: Parameters<typeof aggregateView>[1],
  atOrigin: Dec | undefined,
): KpiAggregateView {
  const [view] = withoutEquivalentAtOrigin(
    [aggregateView('downtime_equivalent', terms)],
    atOrigin,
  );
  return view;
}

/**
 * `GET /reports/rate-loss` (R8): the hidden loss of running below rate — equivalent downtime (fraction ×
 * duration of partial-impact events) and the operational performance component, per plant month and in
 * total, Σ of the stored terms of the shown runs (a multi-unit scope counts derived starvation at its origin unit,
 * OD9). The loss by cause comes from `/reports/loss-tree` with
 * `kinds=performance`.
 */
export async function rateLoss(
  manager: EntityManager,
  scope: ReportScope,
): Promise<AnalyticsResponse<RateLossView>> {
  const [months, total, stats, atOriginByMonth, atOrigin] = await Promise.all([
    kpiGroups(manager, scope, {
      groupSql: TIME_GROUPS.month,
      metrics: METRICS,
      level: 'period',
    }),
    kpiGroups(manager, scope, {
      groupSql: `'total'`,
      metrics: METRICS,
      level: 'period',
    }),
    periodStats(manager, scope),
    equivalentAtOrigin(manager, scope, TIME_GROUPS.month),
    equivalentAtOrigin(manager, scope),
  ]);
  const totals = total.get('total');
  const data: RateLossView = {
    months: [...months.entries()]
      .flatMap(([month, terms]) => (month ? [{ month, terms }] : []))
      .sort((a, b) => a.month.localeCompare(b.month))
      .map(({ month, terms }) => ({
        month,
        equivalentDowntime: equivalentView(
          terms.get('downtime_equivalent'),
          atOriginByMonth.get(month),
        ),
        performance: aggregateView('performance', terms.get('performance')),
      })),
    total: {
      equivalentDowntime: equivalentView(
        totals?.get('downtime_equivalent'),
        atOrigin.get('total'),
      ),
      performance: aggregateView('performance', totals?.get('performance')),
    },
    calculationRunIds: stats.runIds,
    ...(await oeeReadingsBasis(manager, scope.tenantId, stats.runIds)),
  };
  return reportEnvelope(data, {
    scope,
    stats,
    policyVersions: await policyVersions(manager, stats.runIds),
    provisionalData: data.total.performance.quality === 'provisional',
    notes: [],
  });
}
