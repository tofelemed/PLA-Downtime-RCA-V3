import { Link, useNavigate } from 'react-router-dom';
import type { MonthCloseView } from '@/api/v2/types/month-close';
import type { ReconciliationExceptionView } from '@/api/v2/types/reconciliation-exceptions';
import { Button } from '@/features/ux-kit/controls/button';
import { DataTable, type DataTableColumn } from '@/features/ux-kit/data-table';
import { StackedCell } from '@/features/ux-kit/data-table/stacked-cell';
import { Section } from '@/features/ux-kit/page-layout/section';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { WorkflowBadge } from '@/features/ux-kit/workflow-badge';
import { StatusIcon } from '@/lib/icons';
import { periodName } from '@/features/ux-kit/labels';
import { type CalendarPreference, formatShortDate, useCalendarPreference } from '@/lib/dates';
import { NO_UNIT_PLAN_TEXT, NoPlanLink } from '../components/no-plan-notice';
import { ExceptionFilters } from './exception-filters';
import { exceptionHref, exceptionLinkText, typeLabel } from './exception-model';
import { useCloseExceptions } from './use-close-exceptions';
import { useExceptionParams } from './use-exception-params';

/** The screen that fixes the row, as a small secondary button (the row opens it too); the words when there is none. */
function FixLink({ row }: { row: ReconciliationExceptionView }) {
  const href = exceptionHref(row.target);
  if (!href) return <NoPlanLink text={NO_UNIT_PLAN_TEXT} />;
  return (
    <Button asChild size="sm" variant="secondary">
      <Link to={href} data-testid="exception-link" onClick={(event) => event.stopPropagation()}>
        {exceptionLinkText(row.target)}
      </Link>
    </Button>
  );
}

const ProblemBadge = ({ row }: { row: ReconciliationExceptionView }) => (
  <StatusBadge tone="warning" icon={StatusIcon.warning} data-testid="exception-type" data-type={row.type}>{typeLabel(row.type)}</StatusBadge>
);

/** The unit and the shared period name (owner P02 D14). */
const periodText = (row: ReconciliationExceptionView, pref: CalendarPreference) => `${row.unitName ?? 'Unit'} · ${periodName(row, (day) => formatShortDate(day, pref, false))}`;

function wideColumns(pref: CalendarPreference): DataTableColumn<ReconciliationExceptionView>[] {
  return [
    { id: 'type', header: 'Problem', cell: (row) => <ProblemBadge row={row} /> },
    { id: 'period', header: 'Period', nowrap: true, cell: (row) => <span data-testid="exception-row" data-period-id={row.periodId}>{periodText(row, pref)}</span> },
    { id: 'message', header: 'What is wrong', cell: (row) => <span data-testid="exception-message">{row.message}</span> },
    { id: 'workflow', header: 'Workflow', nowrap: true, cell: (row) => <WorkflowBadge state={row.workflowState} /> },
    { id: 'fix', header: '', headerLabel: 'Actions', align: 'right', cell: (row) => <FixLink row={row} /> },
  ];
}

/** Below 640 px one column of stacked rows with every fact of the wide row (page 37 ruling 22). */
function narrowColumns(pref: CalendarPreference): DataTableColumn<ReconciliationExceptionView>[] {
  return [{
    id: 'exception',
    header: 'Exception',
    cell: (row) => (
      <StackedCell
        testId="exception-row"
        attributes={{ 'data-period-id': row.periodId }}
        lines={[
          { parts: [periodText(row, pref)], badge: <ProblemBadge row={row} /> },
          { parts: [<span key="m" data-testid="exception-message">{row.message}</span>] },
          { parts: [], badge: <WorkflowBadge state={row.workflowState} /> },
        ]}
        action={<FixLink row={row} />}
      />
    ),
  }];
}

const EMPTY = { title: 'No open accounting problems', text: 'No period of this month that is not approved has a stored problem matching these filters.' };

/**
 * Month close → Exceptions (plan 2.4; page 37 ruling 19): every open accounting problem of the month's periods that
 * are not approved, as the server lists them (stored state only). Unit and problem sit at the right of the card head
 * (owner 13 Dec 2026: a short filter set goes top right); the whole row opens the screen that fixes it.
 */
export function CloseExceptions({ view }: { view: Pick<MonthCloseView, 'firstDate' | 'endDate'> }) {
  const pref = useCalendarPreference();
  const navigate = useNavigate();
  const wide = useMediaQuery('(min-width: 640px)', true);
  const filters = useExceptionParams();
  const list = useCloseExceptions({ fromDate: view.firstDate, toDate: view.endDate, type: filters.type, unitId: filters.unitId });
  const openRow = (row: ReconciliationExceptionView) => {
    const href = exceptionHref(row.target);
    if (href) navigate(href);
  };
  const head = <ExceptionFilters type={filters.type} unitId={filters.unitId} onChange={filters.set} />;
  return (
    <Section framed title="Accounting exceptions" titleHidden actions={head} attributes={{ 'data-testid': 'close-exceptions' }}>
      <DataTable
        caption="Accounting exceptions"
        columns={wide ? wideColumns(pref) : narrowColumns(pref)}
        rows={list.rows}
        pager={list.pager}
        status={list.status}
        empty={EMPTY}
        getRowKey={(row) => row.id}
        onRowClick={openRow}
        rowsHaveLink
        density="compact"
      />
    </Section>
  );
}
