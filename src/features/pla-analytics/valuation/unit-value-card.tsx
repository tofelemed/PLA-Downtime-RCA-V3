import { useReport } from '@/api/v2/queries/reports';
import type { LossValueReportView } from '@/api/v2/types/period-overview';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { AnalyticsCard } from '../components/analytics-card';
import { lossValueQuery, type AnalyticsScope } from '../model/analytics-scope';
import { plantTotalNotice } from '../model/plant-total-text';
import { withValuationMark, type UnitValuationMetric } from '../model/valuation-card';
import { lossValueHelp } from '../model/valuation-help';
import { nothingValued, unitRows } from '../model/valuation-page';
import { NotValuedBadge } from './not-valued-badge';
import { ValuationBody } from './valuation-body';

export interface UnitValueCardProps {
  scope: AnalyticsScope;
  metric: UnitValuationMetric;
  isDeclared: boolean;
}

/**
 * Loss value by unit (contribution margin, standard cost or operational cost; the view is the filter row's): the slim head
 * — title and Provisional at the start, the "?" with the formula and ONE "!" at the end — then the KPI row, the chart and
 * the table of every unit, largest first. Provisional means a draft period is included (ruling 9).
 */
export function UnitValueCard({ scope, metric, isDeclared }: UnitValueCardProps) {
  const env = useEventHubEnv();
  const reportQuery = { ...lossValueQuery(scope), metric };
  const query = useReport<LossValueReportView>('loss-value', reportQuery, env.timezone);
  const data = query.data?.data;
  return (
    <AnalyticsCard
      splitHead
      title="Loss value by unit"
      testId="report-loss-value"
      query={query}
      response={withValuationMark(query.data)}
      approvedOnly={scope.approvedOnly}
      isEmpty={data?.groups.length === 0}
      emptyText="Nothing valued in these periods."
      help={lossValueHelp({ metric, isDeclared })}
      badge={nothingValued(data) ? <NotValuedBadge /> : undefined}
      notices={[plantTotalNotice(data?.plantTotal, env.units)]}
    >
      {data && <ValuationBody report={data} rows={unitRows(data, scope, env.unitName)} kind="unit" scope={scope} byTime={metric === 'operational_cost'} />}
    </AnalyticsCard>
  );
}
