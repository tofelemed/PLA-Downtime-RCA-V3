import { useDowntimeReport, useOeeReport } from '@/api/v2/queries/reports';
import type { DowntimeReportView } from '@/api/v2/types/reports';
import { formatShortDate, useCalendarPreference } from '@/lib/dates';
import { DataTable, type DataTableColumn } from '@/features/ux-kit/data-table';
import { DurationText } from '@/features/ux-kit/duration-text';
import { LocalizedNumber } from '@/features/ux-kit/localized-number';
import { NumberText } from '@/features/ux-kit/number-text';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { AnalyticsCard } from '../components/analytics-card';
import { OeeGroupTable } from '../components/oee-group-table';
import { oeeQuery, scopeBase, type AnalyticsScope } from '../model/analytics-scope';
import { shareText } from '../model/display';
import { reportText } from '../model/report-text';
import { windowCrossesYear } from '../model/reconciliation-card';
import { DeclaredUnavailable } from '../components/declared-unavailable';
import { ReportCard } from '../components/report-card';
import { useDeclaredCapacity } from './use-declared-capacity';

const OEE_DAY_INFO = 'Operational OEE with its availability, performance and quality per plant date the periods start on.';

/** OEE per plant date of a computed plant: the server's rows, dates in the short plant form (page 40 ruling 10). */
function OeeDayTable({ scope }: { scope: AnalyticsScope }) {
  const env = useEventHubEnv();
  const pref = useCalendarPreference();
  const query = useOeeReport(oeeQuery(scope, 'day', 'operational'), env.timezone);
  const data = query.data?.data;
  const attributes = { 'data-unit-ids': scope.unitIds.join(','), 'data-run-ids': [...(data?.calculationRunIds ?? [])].sort().join(',') };
  return (
    <AnalyticsCard
      title={reportText(data?.label ?? 'OEE')}
      testId="report-oee"
      query={query}
      response={query.data}
      approvedOnly={scope.approvedOnly}
      isEmpty={data?.groups.length === 0}
      emptyText="No periods start on these dates."
      info={OEE_DAY_INFO}
      attributes={attributes}
      provisionalRows
    >
      {data && <OeeGroupTable report={data} groupTitle="Plant date" caption={`${reportText(data.label)} by day`} labelOf={(key) => formatShortDate(key, pref, windowCrossesYear(scope))} testId="report-oee-days" />}
    </AnalyticsCard>
  );
}

/**
 * OEE per plant date (operational policy): one row per day the periods start on, 20 per page. The card carries
 * the shown units and calculation runs (`data-unit-ids`, `data-run-ids`) for the end-to-end tests (T24). On a declared
 * plant page 5's not-available line and no OEE request (owner D22, page 40 Ask 1); none while the mode is not known.
 */
export function OeeByDay({ scope }: { scope: AnalyticsScope }) {
  const capacity = useDeclaredCapacity();
  if (capacity.loading) return null;
  if (!capacity.declared) return <OeeDayTable scope={scope} />;
  return (
    <ReportCard title="OEE" testId="report-oee">
      <DeclaredUnavailable />
    </ReportCard>
  );
}

type Group = DowntimeReportView['groups'][number];

const DOWNTIME_COLUMNS: Array<DataTableColumn<Group>> = [
  {
    id: 'reason',
    header: 'Reason',
    cell: (group) => (
      <span data-testid="report-downtime-row" data-key={group.key ?? ''}>
        {group.label ?? (group.key ? 'Unknown' : 'Not coded')}
      </span>
    ),
  },
  { id: 'downtime', header: 'Downtime', align: 'right', nowrap: true, cell: (group) => <DurationText seconds={group.value} /> },
  { id: 'share', header: 'Share', align: 'right', nowrap: true, cell: (group) => <LocalizedNumber text={shareText(group.share)} /> },
  { id: 'periods', header: 'Periods', align: 'right', cell: (group) => <NumberText value={group.periods} /> },
];

const DOWNTIME_INFO = 'Stopped time per reason over the chosen periods, largest first, with its share and the number of periods it appears in. "Not coded" collects the stops without a reason.';

/** Downtime by reason: the 2.7 report's allocated seconds per reason in server order (Pareto), 20 per page. */
export function DowntimeReasonCard({ scope }: { scope: AnalyticsScope }) {
  const env = useEventHubEnv();
  const query = useDowntimeReport({ ...scopeBase(scope), groupBy: 'reason' }, env.timezone);
  const data = query.data?.data;
  return (
    <AnalyticsCard title="Downtime by reason" testId="report-downtime" query={query} response={query.data} approvedOnly={scope.approvedOnly} isEmpty={data?.groups.length === 0} emptyText="No downtime in these periods." info={DOWNTIME_INFO}>
      {data && <DataTable caption="Downtime by reason" columns={DOWNTIME_COLUMNS} rows={data.groups} getRowKey={(group) => group.key ?? '-'} density="compact" />}
    </AnalyticsCard>
  );
}
