import { useOeeReport } from '@/api/v2/queries/reports';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { AnalyticsCard } from '@/features/pla-analytics/components/analytics-card';
import { DeclaredUnavailable } from '@/features/pla-analytics/components/declared-unavailable';
import { ReportCard } from '@/features/pla-analytics/components/report-card';
import { OeeTiles } from '@/features/pla-analytics/dashboard/oee-section';
import { OPERATIONAL_LABEL } from '@/features/pla-analytics/dashboard/oee-tile-model';
import { oeeQuery, type AnalyticsScope } from '@/features/pla-analytics/model/analytics-scope';
import { reportText } from '@/features/pla-analytics/model/report-text';
import { useDeclaredCapacity } from '@/features/pla-analytics/reports/use-declared-capacity';
import { DataState } from '@/features/ux-kit/data-state';
import { cardHelpOf, ruleHelpOf } from '@/features/pla-analytics/reports/report-help';
import { OPS_REPORT_HELP } from '../model/ops-report-help';

/**
 * The operational OEE of the report's days with its availability, performance and quality, in a card titled with the
 * policy label as the Reports page says it, "OEE" (the reconciled OEE is not part of R1). The figures carry their own
 * "Provisional" markers (Revision = Provisional). On a declared plant page 5's not-available line, and no OEE request
 * (owner D22, page 40 Ask 1).
 */
export function DailyOeeCard({ scope }: { scope: AnalyticsScope }) {
  const env = useEventHubEnv();
  const capacity = useDeclaredCapacity();
  const asked = !capacity.loading && !capacity.declared;
  const query = useOeeReport(asked ? oeeQuery(scope, 'unit', 'operational') : null, env.timezone);
  if (capacity.loading) return <DataState state="loading" />;
  if (capacity.declared) {
    return (
      <ReportCard title="OEE" testId="dashboard-oee-operational" help={cardHelpOf(OPS_REPORT_HELP.dailyOee)}>
        <DeclaredUnavailable />
      </ReportCard>
    );
  }
  return (
    <AnalyticsCard title={reportText(query.data?.data.label ?? OPERATIONAL_LABEL)} testId="dashboard-oee-operational" query={query} response={query.data} approvedOnly={scope.approvedOnly} provisionalRows info={OPS_REPORT_HELP.dailyOee.shows} help={ruleHelpOf(OPS_REPORT_HELP.dailyOee)}>
      <OeeTiles scope={scope} operationalOnly />
    </AnalyticsCard>
  );
}
