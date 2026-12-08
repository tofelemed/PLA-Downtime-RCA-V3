import { Link } from 'react-router-dom';
import { usePeriodSummaryList } from '@/api/v2/queries/period-summaries';
import type { PeriodSummaryView } from '@/api/v2/types/period-overview';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { DataTable, type DataTableColumn } from '@/features/ux-kit/data-table';
import { ResidualBadge } from '@/features/ux-kit/residual-badge';
import { WorkflowBadge } from '@/features/ux-kit/workflow-badge';
import { useCalendarPreference } from '@/lib/dates';
import { periodLabel } from '../model/period-label';
import { ReportCard } from '../components/report-card';
import type { AnalyticsScope } from '../model/analytics-scope';
import { periodListQuery, periodListTitle, periodRowHref, withPeriodList, type PeriodListFilter } from '../model/period-list';
import { noPlanForAll, oneUnitScope, rowsUnit, windowCrossesYear } from '../model/reconciliation-card';
import { periodListHelp } from '../model/reconciliation-help';
import { NoPlanLine, PeriodCell, UnitCell } from './period-cells';
import { useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';

/**
 * Unit only while the rows are on several units (ruling 11, UI review X6), on one line; the period cell is the link
 * (ruling 9); badges for the states (ruling 8), an unknown balance "Not computable" as the count says (UI review 6.5).
 */
function useColumns(filter: PeriodListFilter, scope: AnalyticsScope, quietNoPlan: boolean, sharedUnit: boolean): Array<DataTableColumn<PeriodSummaryView>> {
  const env = useEventHubEnv();
  const pref = useCalendarPreference();
  const withYear = windowCrossesYear(scope);
  return [
    ...(oneUnitScope(scope, env.units) || sharedUnit ? [] : [{ id: 'unit', header: 'Unit', nowrap: true, cell: (row: PeriodSummaryView) => <UnitCell name={env.unitName(row.unitId)} /> }]),
    {
      id: 'period',
      header: 'Period',
      nowrap: true,
      cell: (row) => (
        <PeriodCell
          label={periodLabel(row, env.timezone, pref, withYear)}
          href={periodRowHref(filter, row.planId ?? null, row.periodId)}
          noPlan={!row.planId}
          periodId={row.periodId}
          testIds={{ link: 'period-list-link', label: 'period-list-row' }}
          quietNoPlan={quietNoPlan}
        />
      ),
    },
    { id: 'state', header: 'State', nowrap: true, cell: (row) => <WorkflowBadge state={row.workflowState} /> },
    { id: 'residual', header: 'Unaccounted', cell: (row) => <ResidualBadge state={row.plan?.residualState ?? null} unknownAsNotComputable /> },
  ];
}

/**
 * UX D-6: the periods behind one reconciliation count — every plan of the analytics scope's units and window in that
 * workflow or residual state (current revision, newest first), each opening its period page (its Actuals & quality in
 * the `?periods=quality` list). The server filters; a residual-filtered page may be short, so the list keeps paging
 * ("Show more"). A drill of the status view: the views row and the foot strip close it (page 6 ruling 2).
 */
export function PeriodList({ scope, filter }: { scope: AnalyticsScope; filter: PeriodListFilter }) {
  const [search] = useLatestSearchParams();
  const env = useEventHubEnv();
  const list = usePeriodSummaryList(periodListQuery(scope, filter), 'pla-period-list');
  const quietNoPlan = noPlanForAll(list.rows);
  const unit = rowsUnit(scope, env.units, list.rows, (row) => row.unitId);
  const columns = useColumns(filter, scope, quietNoPlan, unit !== null);
  const title = `${periodListTitle(filter)}${unit ? ` · ${env.unitName(unit)}` : ''}`;
  const back = (
    <Link className="text-sm font-medium text-primary hover:underline" to={withPeriodList(search, '')} data-testid="period-list-back">
      Back to the counts
    </Link>
  );
  return (
    <ReportCard title={title} testId="pla-period-list" help={periodListHelp(scope, filter)} actions={back} attributes={{ 'data-filter': filter.state }}>
      {quietNoPlan && <NoPlanLine />}
      <DataTable
        caption={title}
        columns={columns}
        rows={list.rows}
        getRowKey={(row) => row.periodId}
        pager={list.pager}
        status={list.status}
        density="compact"
        empty={{ text: 'No production periods in this state.' }}
        className="max-w-4xl"
      />
    </ReportCard>
  );
}
