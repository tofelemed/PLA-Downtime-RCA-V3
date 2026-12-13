import { useNavigate } from 'react-router-dom';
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
import { ReadingsGlyph } from '../components/readings-note';
import { oeeQuery, scopeBase, type AnalyticsScope } from '../model/analytics-scope';
import { shareText } from '../model/display';
import { hasReadingsOee } from '../model/readings-note';
import { reportText } from '../model/report-text';
import { windowCrossesYear } from '../model/reconciliation-card';
import { useReportColumns } from './report-columns';
import { reasonStopsDrill, stopsToCodeDrill } from './report-drill';
import { PLA_REPORT_HELP, ruleHelpOf } from './report-help';

/** The "!" clause when some dates have neither plan nor declared target (D31): said once for the card (page 40 ruling 9). */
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
 * no approved plan or declared target covers keeps its words, muted; the card's "!" says so once (ruling 9, owner P01
 * D4), as it names the readings basis of a declared unit. Below 640 px each date stacks (ruling 16).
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
      help={ruleHelpOf(PLA_REPORT_HELP.oeeByDay)}
      titleAside={hasReadingsOee(data) ? <ReadingsGlyph report={data} /> : undefined}
      attributes={attributes}
      provisionalRows
      incompleteExtra={noPlan ? NO_PLAN_CLAUSE : null}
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
 * the shown units and calculation runs (`data-unit-ids`, `data-run-ids`) for the end-to-end tests (T24). A unit that
 * declares its losses shows OEE from its declared production, labelled so (owner decision 2026-12-12, superseding
 * page 40 Ask 1 for OEE).
 */
export function OeeByDay({ scope }: { scope: AnalyticsScope }) {
  return <OeeDayTable scope={scope} />;
}

type Group = DowntimeReportView['groups'][number];

const reasonName = (group: Group) => group.label ?? (group.key ? 'Unknown' : 'Not coded');
/** A reason opens its stops; "Not coded" the stops still to code (page 40 ruling 15). */
const reasonTarget = (group: Group, scope: AnalyticsScope) => (group.key ? reasonStopsDrill(scope, group.key) : stopsToCodeDrill(scope));

function downtimeColumns(): Array<DataTableColumn<Group>> {
  return [
    {
      id: 'reason',
      header: 'Reason',
      cell: (group) => (
        <span data-testid="report-downtime-row" data-key={group.key ?? ''}>
          {reasonName(group)}
        </span>
      ),
    },
    { id: 'downtime', header: 'Downtime', align: 'right', nowrap: true, cell: (group) => <DurationText seconds={group.value} /> },
    { id: 'share', header: 'Share', align: 'right', nowrap: true, cell: (group) => <LocalizedNumber text={shareText(group.share)} /> },
    { id: 'periods', header: 'Periods', align: 'right', cell: (group) => <NumberText value={group.periods} /> },
  ];
}

/** Downtime by reason: the 2.7 report's allocated seconds per reason in server order (Pareto), 20 per page; a row opens its stops. */
export function DowntimeReasonCard({ scope }: { scope: AnalyticsScope }) {
  const env = useEventHubEnv();
  const query = useDowntimeReport({ ...scopeBase(scope), groupBy: 'reason' }, env.timezone);
  const data = query.data?.data;
  const columns = useReportColumns(downtimeColumns());
  const navigate = useNavigate();
  return (
    <AnalyticsCard
      title="Downtime by reason"
      testId="report-downtime"
      query={query}
      response={query.data}
      approvedOnly={scope.approvedOnly}
      isEmpty={data?.groups.length === 0}
      emptyText="No downtime in these periods."
    >
      {data && (
        <DataTable
          caption="Downtime by reason"
          columns={columns}
          rows={data.groups}
          getRowKey={(group) => group.key ?? '-'}
          onRowClick={(group) => navigate(reasonTarget(group, scope))}
          rowLabel={(group) => `Open the stops of ${reasonName(group)}`}
          density="compact"
        />
      )}
    </AnalyticsCard>
  );
}
