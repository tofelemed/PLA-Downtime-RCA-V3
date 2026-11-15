import { useDowntimeReport, useOeeReport } from '@/api/v2/queries/reports';
import type { DowntimeReportView } from '@/api/v2/types/reports';
import { NoPlanLink } from '@/features/month-close/components/no-plan-notice';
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
import { useReportColumns } from './report-columns';
import { reasonStopsDrill, stopsToCodeDrill } from './report-drill';
import { cardHelpOf, PLA_REPORT_HELP, ruleHelpOf } from './report-help';
import { RowLink } from './report-row-link';
import { useDeclaredCapacity } from './use-declared-capacity';

/** The note's clause when some dates have neither plan nor declared target (D31): said once, with the Plans link (page 40 ruling 9). */
const NO_PLAN_CLAUSE = 'no approved plan or declared target covers some of these periods';

/** The OEE per plant date, whether a date lacks an approved plan, and the units and runs the end-to-end tests read. */
function useOeeDays(scope: AnalyticsScope) {
  const env = useEventHubEnv();
  const query = useOeeReport(oeeQuery(scope, 'day', 'operational'), env.timezone);
  const data = query.data?.data;
  const noPlan = data?.groups.some((group) => group.noApprovedPlan) ?? false;
  const attributes = { 'data-unit-ids': scope.unitIds.join(','), 'data-run-ids': [...(data?.calculationRunIds ?? [])].sort().join(',') };
  return { query, data, noPlan, attributes };
}

/**
 * OEE per plant date of a computed plant: the server's rows, dates in the short plant form (page 40 ruling 10). A date
 * no approved plan or declared target covers keeps its words, muted; "Plans ↗" sits once in the card's note (ruling 9). Below 640 px each
 * date stacks (ruling 16).
 */
function OeeDayTable({ scope }: { scope: AnalyticsScope }) {
  const pref = useCalendarPreference();
  const { query, data, noPlan, attributes } = useOeeDays(scope);
  return (
    <AnalyticsCard
      title={reportText(data?.label ?? 'OEE')}
      testId="report-oee"
      query={query}
      response={query.data}
      approvedOnly={scope.approvedOnly}
      isEmpty={data?.groups.length === 0}
      emptyText="No periods start on these dates."
      info={PLA_REPORT_HELP.oeeByDay.shows}
      help={ruleHelpOf(PLA_REPORT_HELP.oeeByDay)}
      attributes={attributes}
      provisionalRows
      incompleteExtra={noPlan ? NO_PLAN_CLAUSE : null}
      noteLink={noPlan ? <NoPlanLink text="" inheritTone /> : undefined}
    >
      {data && (
        <OeeGroupTable
          report={data}
          groupTitle="Plant date"
          caption={`${reportText(data.label)} by day`}
          labelOf={(key) => formatShortDate(key, pref, windowCrossesYear(scope))}
          testId="report-oee-days"
          noPlanLink={false}
          stacked
        />
      )}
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
    <ReportCard title="OEE" testId="report-oee" help={cardHelpOf(PLA_REPORT_HELP.oeeByDay)}>
      <DeclaredUnavailable />
    </ReportCard>
  );
}

type Group = DowntimeReportView['groups'][number];

/** A reason opens its stops; "Not coded" the stops still to code (page 40 ruling 15); an unnamed reason stays text. */
function ReasonName({ group, scope }: { group: Group; scope: AnalyticsScope }) {
  const name = group.label ?? (group.key ? 'Unknown' : 'Not coded');
  const to = group.key ? reasonStopsDrill(scope, group.key) : stopsToCodeDrill(scope);
  return (
    <span data-testid="report-downtime-row" data-key={group.key ?? ''}>
      <RowLink to={to}>{name}</RowLink>
    </span>
  );
}

function downtimeColumns(scope: AnalyticsScope): Array<DataTableColumn<Group>> {
  return [
    { id: 'reason', header: 'Reason', cell: (group) => <ReasonName group={group} scope={scope} /> },
    { id: 'downtime', header: 'Downtime', align: 'right', nowrap: true, cell: (group) => <DurationText seconds={group.value} /> },
    { id: 'share', header: 'Share', align: 'right', nowrap: true, cell: (group) => <LocalizedNumber text={shareText(group.share)} /> },
    { id: 'periods', header: 'Periods', align: 'right', cell: (group) => <NumberText value={group.periods} /> },
  ];
}

/** Downtime by reason: the 2.7 report's allocated seconds per reason in server order (Pareto), 20 per page. */
export function DowntimeReasonCard({ scope }: { scope: AnalyticsScope }) {
  const env = useEventHubEnv();
  const query = useDowntimeReport({ ...scopeBase(scope), groupBy: 'reason' }, env.timezone);
  const data = query.data?.data;
  const columns = useReportColumns(downtimeColumns(scope));
  return (
    <AnalyticsCard
      title="Downtime by reason"
      testId="report-downtime"
      query={query}
      response={query.data}
      approvedOnly={scope.approvedOnly}
      isEmpty={data?.groups.length === 0}
      emptyText="No downtime in these periods."
      info={PLA_REPORT_HELP.downtimeByReason.shows}
      help={ruleHelpOf(PLA_REPORT_HELP.downtimeByReason)}
    >
      {data && <DataTable caption="Downtime by reason" columns={columns} rows={data.groups} getRowKey={(group) => group.key ?? '-'} density="compact" />}
    </AnalyticsCard>
  );
}
