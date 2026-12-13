import { useReport } from '@/api/v2/queries/reports';
import type { LossValueReportView } from '@/api/v2/types/period-overview';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { AnalyticsCard } from '../components/analytics-card';
import { lossValueComponentsQuery, type AnalyticsScope } from '../model/analytics-scope';
import { economicHelp } from '../model/economic-help';
import { plantTotalNotice } from '../model/plant-total-text';
import { withValuationMark } from '../model/valuation-card';
import { componentRows, nothingValued } from '../model/valuation-page';
import { NotValuedBadge } from './not-valued-badge';
import { ValuationBody } from './valuation-body';

export interface EconomicValueCardProps {
  scope: AnalyticsScope;
  isDeclared: boolean;
}

/**
 * Economic impact by component (VA-04): the parts as the server summed them — lost contribution, scrap, downgrade, rework
 * — with the server's economic-impact total as the table's footer; the same head, KPI row and bento as the unit card.
 * Never added to the other views (pla-sme invariant 8).
 */
export function EconomicValueCard({ scope, isDeclared }: EconomicValueCardProps) {
  const env = useEventHubEnv();
  const query = useReport<LossValueReportView>('loss-value', lossValueComponentsQuery(scope), env.timezone);
  const data = query.data?.data;
  return (
    <AnalyticsCard
      splitHead
      title="Economic impact by component"
      testId="report-economic-breakdown"
      query={query}
      response={withValuationMark(query.data)}
      approvedOnly={scope.approvedOnly}
      isEmpty={data !== undefined && (data.components ?? []).length === 0}
      emptyText="No economic value in these periods."
      help={economicHelp({ isDeclared })}
      badge={nothingValued(data) ? <NotValuedBadge /> : undefined}
      notices={[plantTotalNotice(data?.plantTotal, env.units)]}
    >
      {data && <ValuationBody report={data} rows={componentRows(data.components ?? [], scope)} kind="component" scope={scope} />}
    </AnalyticsCard>
  );
}
