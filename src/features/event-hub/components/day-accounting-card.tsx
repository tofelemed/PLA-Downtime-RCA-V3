import type { ReactNode } from 'react';
import { useProductionDay } from '@/api/v2/queries/production-days';
import type { ProductionEventView } from '@/api/v2/types/events';
import type { LossStatementView } from '@/api/v2/types/loss-statement';
import { StatementMarker } from '@/features/plan-dashboard/components/loss-accounting-statement';
import { statementRows, type StatementRow } from '@/features/plan-dashboard/model/loss-accounting-statement';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { DataTable, type DataTableColumn } from '@/features/ux-kit/data-table';
import { QUANTITY_DIGITS } from '@/features/ux-kit/format/units';
import { Section } from '@/features/ux-kit/page-layout';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { cn } from '@/lib/utils';
import { NO_ACCOUNTING_PERIOD } from '../model/accounting-link';

const TITLE = 'Day accounting';

interface DayCardProps {
  statement: LossStatementView | null;
  className?: string;
  children: ReactNode;
}

function DayCard({ statement, className, children }: DayCardProps) {
  return (
    <Section framed title={TITLE} titleAside={statement ? <StatementMarker statement={statement} /> : undefined} className={className} attributes={{ 'data-testid': 'day-accounting' }}>
      {children}
    </Section>
  );
}

/** The server's figure, the unit in the column head; the recovery reads "−8"; unknown is "—", never 0. */
function Figure({ row }: { row: StatementRow }) {
  const numbers = useNumberFormat();
  if (row.value === null) return <span className="text-muted-foreground">—</span>;
  return (
    <span className={cn('tabular-nums', row.total && 'font-semibold')}>
      {row.negative && Number(row.value) !== 0 ? '−' : ''}
      {numbers.decimal(row.value, QUANTITY_DIGITS)}
    </span>
  );
}

function columnsOf(uom: string | null): DataTableColumn<StatementRow>[] {
  return [
    { id: 'line', header: 'Accounting result', cell: (row) => <span className={cn(row.total && 'font-semibold')}>{row.label}</span> },
    { id: 'value', header: uom ?? 'Quantity', align: 'right', nowrap: true, cell: (row) => <Figure row={row} /> },
  ];
}

/** The day's statement, as the server sums it, in the app's compact table; the empty note while no period is calculated. */
function DayStatement({ unitId, localDate, className }: { unitId: string; localDate: string; className?: string }) {
  const day = useProductionDay(unitId, localDate);
  const statement = day.data?.accounting?.statement ?? null;
  const isEmpty = day.data !== undefined && statement === null;
  return (
    <DayCard statement={statement} className={className}>
      <DataState state={dataStateOf(day, { isEmpty })} error={day.error} onRetry={() => void day.refetch()} detail="The day has no calculated period yet.">
        {statement && (
          <div data-testid="day-accounting-statement" data-revision-state={statement.revisionState}>
            <DataTable caption={TITLE} columns={columnsOf(statement.uom)} rows={statementRows(statement)} getRowKey={(row) => row.key} pager="none" density="compact" />
          </div>
        )}
      </DataState>
    </DayCard>
  );
}

/**
 * Task 13 "Day accounting" as one report card (page 30 ruling 22; owner 13 Dec 2026: the table on the app's table
 * standard, no "?"): the statement of the production day the event's period belongs to (the server sums the day's
 * periods), its Approved / Provisional marker in the head. The header's "View accounting" is the page's one link to it.
 */
export function DayAccountingCard({ event, className }: { event: ProductionEventView; className?: string }) {
  const period = event.accountingPeriod ?? null;
  if (!period) {
    return (
      <DayCard statement={null} className={className}>
        <p className="text-sm text-muted-foreground" data-testid="day-accounting-none">
          {NO_ACCOUNTING_PERIOD}.
        </p>
      </DayCard>
    );
  }
  return <DayStatement unitId={event.unitId} localDate={period.localDate} className={className} />;
}
