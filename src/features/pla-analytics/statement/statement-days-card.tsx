import { useLocation, useNavigate } from 'react-router-dom';
import type { LossStatementPage } from '@/api/v2/queries/loss-statement';
import type { LossStatementRowView } from '@/api/v2/types/loss-statement';
import { DataTable, type DataTableStatus, type PagerModel } from '@/features/ux-kit/data-table';
import { formatShortDate, useCalendarPreference } from '@/lib/dates';
import { ReportCard } from '../components/report-card';
import type { AnalyticsScope } from '../model/analytics-scope';
import { isMixedUnits, sharedUom, statementDayHref, windowIsApproved } from '../model/statement-day';
import { dayTableShape, statementDayColumns } from './statement-day-columns';

export interface StatementDaysCardProps {
  scope: AnalyticsScope;
  /** the window's first answer (its counts and notes); null while it loads */
  first: LossStatementPage | null;
  /** the rows of the pager's current page */
  rows: LossStatementRowView[];
  pager: PagerModel;
  status: DataTableStatus;
}

/**
 * The Per day page's table (owner 13 Dec 2026, round 2): the window's periods on the shared table — compact, one value
 * per cell, the day as a heading over its periods (or a column when each day has one) — paged by the server's keyset
 * pages, the whole row opening that day's accounting (whose parent link then returns here).
 */
export function StatementDaysCard({ scope, first, rows, pager, status }: StatementDaysCardProps) {
  const pref = useCalendarPreference();
  const navigate = useNavigate();
  const location = useLocation();
  const uom = first ? sharedUom(first, rows) : null;
  const dateText = (isoDate: string) => formatShortDate(isoDate, pref);
  const shape = dayTableShape(rows, { oneUnit: scope.unitIds.length === 1, allApproved: first ? windowIsApproved(first) : false });
  return (
    <ReportCard title={uom ? `Periods · ${uom}` : 'Periods'} testId="statement-rows">
      <DataTable
        caption="Per day"
        columns={statementDayColumns({ shape, mixedUnits: first ? isMixedUnits(first) : false, dateText })}
        rows={rows}
        getRowKey={(row) => row.periodId}
        groupOf={shape.dateColumn ? undefined : (row) => dateText(row.localDate)}
        pager={pager}
        status={status}
        stickyFirstColumn
        density="compact"
        empty={{ text: 'No production period starts in this window.' }}
        onRowClick={(row) => navigate(statementDayHref(row.localDate, location.search, scope, true))}
        rowLabel={(row) => `Open the accounting of ${dateText(row.localDate)}`}
      />
    </ReportCard>
  );
}
