import { useOeeReport } from '@/api/v2/queries/reports';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { AnalyticsCard } from '../components/analytics-card';
import { OeeGroupTable } from '../components/oee-group-table';
import { ReadingsBadge } from '../components/readings-note';
import { oeeQuery, type AnalyticsScope } from '../model/analytics-scope';
import { NO_CALCULATED_PERIOD } from '../model/display';
import { lossEventsLink } from '../model/links';
import { oeeGroupHelp } from '../model/oee-trend-help';
import { TREND_POLICY_LABELS } from '../model/view-modes';

export interface OeeComparisonCardProps {
  scope: AnalyticsScope;
  group: 'unit' | 'product';
  /** display name of a group key (unit or product name, never an id) */
  labelOf: (key: string | null) => string;
}

/**
 * OEE by unit / by product (page 4): one row per unit or product over the whole window on the band's policy. The
 * title repeats the views row and the band, so screen readers alone read it; rows keep their own Provisional marks
 * (ruling 18). A unit row opens its loss events (ruling 9); products have no filter to drill into. The slim head carries
 * the OEE basis badge, the "?" (formula) and one "!" (owner 13 Dec 2026).
 */
export function OeeComparisonCard({ scope, group, labelOf }: OeeComparisonCardProps) {
  const env = useEventHubEnv();
  const query = useOeeReport(oeeQuery(scope, group), env.timezone);
  const report = query.data?.data;
  const rowLink = group === 'unit' ? (key: string | null) => (key ? lossEventsLink(scope, { unitIds: [key], eventOee: 'all' }) : null) : undefined;
  return (
    <AnalyticsCard
      oeeBasis
      title={`${report?.label ?? TREND_POLICY_LABELS[scope.policy]} by ${group}`}
      testId={`pla-oee-${group}s`}
      query={query}
      response={query.data}
      approvedOnly={scope.approvedOnly}
      isEmpty={report?.groups.length === 0}
      emptyText={NO_CALCULATED_PERIOD}
      splitHead
      help={oeeGroupHelp(group, scope.policy)}
      badge={<ReadingsBadge report={report} />}
      titleHidden
      provisionalRows
    >
      {report && <OeeGroupTable report={report} groupTitle={group === 'unit' ? 'Unit' : 'Product'} labelOf={labelOf} testId={`oee-by-${group}`} rowLink={rowLink} noteAsGlyph />}
    </AnalyticsCard>
  );
}
