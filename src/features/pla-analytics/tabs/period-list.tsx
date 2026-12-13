import { Link, useNavigate } from 'react-router-dom';
import { usePeriodSummaryList } from '@/api/v2/queries/period-summaries';
import type { PeriodSummaryView } from '@/api/v2/types/period-overview';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { buttonVariants } from '@/features/ux-kit/controls/button-variants';
import { DataTable, type DataTableColumn } from '@/features/ux-kit/data-table';
import { ResidualBadge } from '@/features/ux-kit/residual-badge';
import { useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';
import { WarnGlyph } from '@/features/ux-kit/warn-glyph';
import { WorkflowBadge } from '@/features/ux-kit/workflow-badge';
import { useCalendarPreference } from '@/lib/dates';
import { ReportCard } from '../components/report-card';
import { ViewAction } from '../components/view-slots';
import type { AnalyticsScope } from '../model/analytics-scope';
import { periodLabel } from '../model/period-label';
import { periodListQuery, periodListTitle, periodRowHref, withPeriodList, type PeriodListFilter } from '../model/period-list';
import { noPlanForAll, oneUnitScope, rowsUnit, windowCrossesYear } from '../model/reconciliation-card';
import { NO_PLAN_ALL, NO_PLAN_ROW, UnitCell } from './period-cells';

interface ColumnOptions {
  /** no row has a plan: the card's "!" says it once */
  quietNoPlan: boolean;
  /** every row is on one unit, named in the title */
  sharedUnit: boolean;
}

/**
 * Unit only while the rows are on several units (ruling 11, UI review X6), on one line; the whole row opens the period
 * (owner P01), so the period is plain text; badges for the states (ruling 8), an unknown balance "Not computable" as the
 * count says (UI review 6.5). A period no approved plan covers gets a "!" after its label.
 */
function useColumns(filter: PeriodListFilter, scope: AnalyticsScope, { quietNoPlan, sharedUnit }: ColumnOptions): Array<DataTableColumn<PeriodSummaryView>> {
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
        <span className="inline-flex items-center gap-1.5">
          <span data-testid="period-list-row" data-period-id={row.periodId} data-href={periodRowHref(filter, row.planId ?? null, row.periodId)}>
            {periodLabel(row, env.timezone, pref, withYear)}
          </span>
          {!row.planId && !quietNoPlan && <WarnGlyph text={NO_PLAN_ROW} testId="no-plan" />}
        </span>
      ),
    },
    { id: 'state', header: 'State', nowrap: true, cell: (row) => <WorkflowBadge state={row.workflowState} /> },
    { id: 'residual', header: 'Unaccounted', cell: (row) => <ResidualBadge state={row.plan?.residualState ?? null} unknownAsNotComputable /> },
  ];
}

/**
 * UX D-6: the periods behind one reconciliation count — every plan of the analytics scope's units and window in that
 * workflow or residual state (current revision, newest first), each row opening its period page (its Actuals & quality
 * in the `?periods=quality` list). The server filters; a residual-filtered page may be short, so the list keeps paging
 * ("Show more"). A drill of the status view: "Back to the counts" closes it from the page's filter row (owner 13 Dec).
 */
export function PeriodList({ scope, filter }: { scope: AnalyticsScope; filter: PeriodListFilter }) {
  const [search] = useLatestSearchParams();
  const env = useEventHubEnv();
  const pref = useCalendarPreference();
  const navigate = useNavigate();
  const list = usePeriodSummaryList(periodListQuery(scope, filter), 'pla-period-list');
  const quietNoPlan = noPlanForAll(list.rows);
  const unit = rowsUnit(scope, env.units, list.rows, (row) => row.unitId);
  const columns = useColumns(filter, scope, { quietNoPlan, sharedUnit: unit !== null });
  const title = `${periodListTitle(filter)}${unit ? ` · ${env.unitName(unit)}` : ''}`;
  return (
    <>
      <ViewAction>
        <Link className={buttonVariants({ variant: 'secondary', size: 'sm' })} to={withPeriodList(search, '')} data-testid="period-list-back">
          Back to the counts
        </Link>
      </ViewAction>
      <ReportCard title={title} testId="pla-period-list" titleAside={quietNoPlan ? <WarnGlyph text={NO_PLAN_ALL} testId="no-plan" /> : undefined} splitHead attributes={{ 'data-filter': filter.state }}>
        <DataTable
          caption={title}
          columns={columns}
          rows={list.rows}
          getRowKey={(row) => row.periodId}
          pager={list.pager}
          status={list.status}
          density="compact"
          empty={{ text: 'No production periods in this state.' }}
          onRowClick={(row) => navigate(periodRowHref(filter, row.planId ?? null, row.periodId))}
          rowLabel={(row) => `Open period ${periodLabel(row, env.timezone, pref, windowCrossesYear(scope))}`}
        />
      </ReportCard>
    </>
  );
}
