import { useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import type { OverduePeriodView, ReconciliationStatusView } from '@/api/v2/types/pla-analytics';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { periodPath } from '@/features/plan-dashboard/model/period-navigation';
import { DataTable, type DataTableColumn } from '@/features/ux-kit/data-table';
import { ResidualBadge } from '@/features/ux-kit/residual-badge';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { WorkflowBadge } from '@/features/ux-kit/workflow-badge';
import { useCalendarPreference, type CalendarPreference } from '@/lib/dates';
import { ReportCard } from '../components/report-card';
import type { AnalyticsScope } from '../model/analytics-scope';
import { ageText } from '../model/display';
import { periodLabel } from '../model/period-label';
import { noPlanForAll, oneUnitScope, overdueTitle, rowsUnit, windowCrossesYear } from '../model/reconciliation-card';
import { overdueCardHelp } from '../model/reconciliation-help';
import { WarnGlyph } from '@/features/ux-kit/warn-glyph';
import { NO_PLAN_ALL, NO_PLAN_ROW, UnitCell } from './period-cells';

interface OverdueColumns {
  pref: CalendarPreference;
  timezone: string;
  /** the window crosses a year: period dates carry it */
  withYear: boolean;
  /** one unit in scope, or every listed row on the same unit: no Unit column (UI review X6) */
  oneUnit: boolean;
  /** some row is on a later revision than the first: a Revision column (the first is the usual case, so never named alone) */
  laterRevisions: boolean;
  /** no row has a plan: the card's "!" says it once, so no row repeats it */
  quietNoPlan: boolean;
}

/** Some listed period is on revision 2 or later. */
const hasLaterRevision = (rows: readonly OverduePeriodView[]) => rows.some((row) => row.revision !== null && row.revision > 1);

function columnsOf(opts: OverdueColumns): Array<DataTableColumn<OverduePeriodView>> {
  const label = (row: OverduePeriodView) => periodLabel(row, opts.timezone, opts.pref, opts.withYear);
  // Period · Age · State · Unaccounted: identity and lateness read together (UI review 6.7); one value per cell (owner 13 Dec)
  return [
    ...(opts.oneUnit ? [] : [{ id: 'unit', header: 'Unit', nowrap: true, cell: (row: OverduePeriodView) => <UnitCell name={row.unitName ?? 'Unknown unit'} /> }]),
    {
      id: 'period',
      header: 'Period',
      nowrap: true,
      cell: (row) => (
        <span className="inline-flex items-center gap-1.5">
          <span data-testid="overdue-period" data-period-id={row.periodId} data-href={periodPath(row.planId, row.periodId)}>
            {label(row)}
          </span>
          {!row.planId && !opts.quietNoPlan && <WarnGlyph text={NO_PLAN_ROW} testId="no-plan" />}
        </span>
      ),
    },
    { id: 'age', header: 'Age', align: 'right', nowrap: true, cell: (row) => ageText(row.ageSeconds, opts.pref.digits) },
    { id: 'state', header: 'State', nowrap: true, cell: (row) => <WorkflowBadge state={row.workflowState} /> },
    ...(opts.laterRevisions ? [{ id: 'revision', header: 'Revision', align: 'right' as const, cell: (row: OverduePeriodView) => (row.revision === null ? '—' : String(row.revision)) }] : []),
    { id: 'residual', header: 'Unaccounted', cell: (row) => <ResidualBadge state={row.residualState} unknownAsNotComputable /> },
  ];
}

export interface OverdueCardProps {
  data: ReconciliationStatusView;
  scope: AnalyticsScope;
}

/**
 * The overdue periods of the reconciliation SLA as their own card (page 6 ruling 5): count and truncation in the title,
 * a row opening its period page (owner P01: the whole row, no link in a cell), state and balance as badges, 20 rows a
 * page; no Provisional mark (ruling 6). A period no approved plan covers gets a "!" after its label, or one "!" by the
 * title when no row has a plan; it still opens its own page (`/periods/:id`, owner 8 Dec 2026). Anchor
 * `#overdue`: the Dashboard's Overdue tile and the Overdue periods KPI land here (page 39 ruling 8).
 */
export function OverdueCard({ data, scope }: OverdueCardProps) {
  const anchor = useOverdueAnchor();
  const { number } = useNumberFormat();
  const quietNoPlan = noPlanForAll(data.overdue);
  const table = useOverdueTable(data, scope, quietNoPlan);
  return (
    <div ref={anchor} className="flex min-w-0 flex-col [&>*]:flex-1">
      <ReportCard
        title={`${overdueTitle(data.overdueCount, data.overdue.length, number)}${table.unitName ? ` · ${table.unitName}` : ''}`}
        id="overdue"
        testId="pla-overdue"
        help={overdueCardHelp(data.sla, number)}
        titleAside={quietNoPlan ? <WarnGlyph text={NO_PLAN_ALL} testId="no-plan" /> : undefined}
        splitHead
      >
        <DataTable
          caption="Overdue periods"
          columns={table.columns}
          rows={data.overdue}
          getRowKey={(row) => row.periodId}
          empty={{ text: 'Nothing overdue.' }}
          onRowClick={table.open}
          rowLabel={table.rowLabel}
          density="compact"
        />
      </ReportCard>
    </div>
  );
}

/** `#overdue` (the Dashboard's Overdue tile, the Overdue periods KPI) scrolls the card into view. */
function useOverdueAnchor() {
  const location = useLocation();
  const anchor = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (location.hash === '#overdue') anchor.current?.scrollIntoView?.({ block: 'start' });
  }, [location.hash]);
  return anchor;
}

/** The table's columns, the unit named once in the title when every row is on it (UI review 6.1, X6), and the row's open. */
function useOverdueTable(data: ReconciliationStatusView, scope: AnalyticsScope, quietNoPlan: boolean) {
  const env = useEventHubEnv();
  const pref = useCalendarPreference();
  const navigate = useNavigate();
  const withYear = windowCrossesYear(scope);
  const unit = rowsUnit(scope, env.units, data.overdue, (row) => row.unitId);
  const columns = columnsOf({ pref, timezone: env.timezone, withYear, oneUnit: oneUnitScope(scope, env.units) || unit !== null, laterRevisions: hasLaterRevision(data.overdue), quietNoPlan });
  return {
    columns,
    unitName: unit ? (data.overdue[0].unitName ?? env.unitName(unit)) : null,
    open: (row: OverduePeriodView) => navigate(periodPath(row.planId, row.periodId)),
    rowLabel: (row: OverduePeriodView) => `Open period ${periodLabel(row, env.timezone, pref, withYear)}`,
  };
}
