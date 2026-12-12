import { useOeeReport } from '@/api/v2/queries/reports';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { AnalyticsCard } from '@/features/pla-analytics/components/analytics-card';
import { ReadingsNote } from '@/features/pla-analytics/components/readings-note';
import { OeeTiles } from '@/features/pla-analytics/dashboard/oee-section';
import { OPERATIONAL_LABEL } from '@/features/pla-analytics/dashboard/oee-tile-model';
import { oeeQuery, type AnalyticsScope } from '@/features/pla-analytics/model/analytics-scope';
import { reportText } from '@/features/pla-analytics/model/report-text';
import { ruleHelpOf } from '@/features/pla-analytics/reports/report-help';
import { OPS_REPORT_HELP } from '../model/ops-report-help';

/**
 * The operational OEE of the report's days with its availability, performance and quality, in a card titled with the
 * policy label as the Reports page says it, "OEE" (the reconciled OEE is not part of R1). The figures carry their own
 * "Provisional" markers (Revision = Provisional). A unit that declares its losses shows OEE from its declared
 * production (PLA actual good tonnes over the ideal; performance and quality blank), labelled so (owner 2026-12-12).
 */
export function DailyOeeCard({ scope }: { scope: AnalyticsScope }) {
  const env = useEventHubEnv();
  const query = useOeeReport(oeeQuery(scope, 'unit', 'operational'), env.timezone);
  return (
    <AnalyticsCard title={reportText(query.data?.data.label ?? OPERATIONAL_LABEL)} testId="dashboard-oee-operational" query={query} response={query.data} approvedOnly={scope.approvedOnly} provisionalRows info={OPS_REPORT_HELP.dailyOee.shows} help={ruleHelpOf(OPS_REPORT_HELP.dailyOee)}>
      <ReadingsNote report={query.data?.data} />
      <OeeTiles scope={scope} operationalOnly />
    </AnalyticsCard>
  );
}
