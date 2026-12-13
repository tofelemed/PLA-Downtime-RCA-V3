import { useNavigate } from 'react-router-dom';
import { useProductionPeriod } from '@/api/v2/queries/production-periods';
import { usePagedQuery } from '@/api/v2/queries/use-paged-query';
import type { ReconciliationExceptionView } from '@/api/v2/types/reconciliation-exceptions';
import { exceptionHref, typeLabel } from '@/features/month-close/exceptions/exception-model';
import { withTriggerWords } from '@/features/plan-dashboard/model/stale-reason';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { DataTable, type DataTableColumn } from '@/features/ux-kit/data-table';
import { Section } from '@/features/ux-kit/page-layout';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { StatusIcon } from '@/lib/icons';
import { addCalendarDays } from '@/lib/dates';

/** One period × type per row: a unit's day holds a few periods, so one page of this size holds all of them. */
const PAGE_SIZE = 100;

const COLUMNS: DataTableColumn<ReconciliationExceptionView>[] = [
  {
    id: 'type',
    header: 'Problem',
    nowrap: true,
    cell: (row) => <StatusBadge tone="warning" icon={StatusIcon.warning} data-testid="period-exception-type" data-type={row.type}>{typeLabel(row.type)}</StatusBadge>,
  },
  { id: 'message', header: 'What is wrong', cell: (row) => <span className="[overflow-wrap:anywhere]">{withTriggerWords(row.message)}</span> },
];

const EMPTY = { title: 'No open accounting problems' };

/** The server's open accounting problems of the unit's operational day (`GET /reconciliation/exceptions`), this period's rows. */
function ExceptionRows({ periodId, unitId, localDate }: { periodId: string; unitId: string; localDate: string }) {
  const navigate = useNavigate();
  const query = { fromDate: localDate, toDate: addCalendarDays(localDate, 1), unitIds: [unitId] };
  const list = usePagedQuery<ReconciliationExceptionView>({
    resource: 'close',
    path: '/reconciliation/exceptions',
    query,
    key: { filters: { kind: 'reconciliation-exceptions', ...query } },
    pageSize: PAGE_SIZE,
  });
  const rows = list.rows.filter((row) => row.periodId === periodId);
  return (
    <div data-testid="period-exceptions">
      <DataTable
        caption="Open exceptions"
        columns={COLUMNS}
        rows={rows}
        getRowKey={(row) => row.id}
        pager="none"
        status={list.status}
        empty={EMPTY}
        density="compact"
        onRowClick={(row) => {
          const href = exceptionHref(row.target);
          if (href) navigate(href);
        }}
        rowLabel={(row) => `Open ${typeLabel(row.type)}`}
      />
    </div>
  );
}

/**
 * "Open exceptions": the accounting problems the server stores for the period under review (stored state only, as on
 * Month close › Exceptions); a row opens the screen that fixes it.
 */
export function PeriodExceptionsCard({ periodId }: { periodId: string }) {
  const period = useProductionPeriod(periodId);
  const detail = period.data?.data;
  return (
    <Section framed title="Open exceptions" headingLevel={3}>
      <DataState state={dataStateOf(period)} error={period.error} onRetry={() => void period.refetch()}>
        {detail && <ExceptionRows periodId={periodId} unitId={detail.unitId} localDate={detail.localDate} />}
      </DataState>
    </Section>
  );
}
