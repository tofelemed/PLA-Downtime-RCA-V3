import { Link, useLocation, useNavigate } from 'react-router-dom';
import type { LossStatementPage } from '@/api/v2/queries/loss-statement';
import { buttonVariants } from '@/features/ux-kit/controls/button-variants';
import { DataTable } from '@/features/ux-kit/data-table';
import { formatShortDate, useCalendarPreference } from '@/lib/dates';
import { ReportCard } from '../components/report-card';
import type { AnalyticsScope } from '../model/analytics-scope';
import { isMixedUnits, sharedUom, statementDayHref, statementDaysHref, windowIsApproved } from '../model/statement-day';
import { RECENT_COLUMNS } from '../model/statement-recent-days';
import { dayTableShape, statementDayColumns } from './statement-day-columns';
import type { RecentDays } from './use-recent-days';

export interface RecentDaysCardProps {
  scope: AnalyticsScope;
  first: LossStatementPage;
  recent: RecentDays;
}

/**
 * "Recent days" (owner 13 Dec 2026, round 2): the latest two production days' periods on the shared table — the five
 * headline figures, one value per cell, the day as a heading over its periods (or a column when each day has one) —
 * each row opening that day's accounting; "All days" opens the paged Per day page with the same scope.
 */
export function RecentDaysCard({ scope, first, recent }: RecentDaysCardProps) {
  const pref = useCalendarPreference();
  const navigate = useNavigate();
  const location = useLocation();
  const uom = sharedUom(first, recent.rows);
  const dateText = (isoDate: string) => formatShortDate(isoDate, pref);
  const shape = dayTableShape(recent.rows, { oneUnit: scope.unitIds.length === 1, allApproved: windowIsApproved(first) });
  const allDays = (
    <Link to={statementDaysHref(location.search, scope)} className={buttonVariants({ variant: 'secondary', size: 'sm' })} data-testid="statement-all-days">
      All days
    </Link>
  );
  return (
    <ReportCard title={uom ? `Recent days · ${uom}` : 'Recent days'} id="per-day" testId="statement-recent-days" actions={allDays}>
      <DataTable
        caption="Recent days"
        columns={statementDayColumns({ shape, mixedUnits: isMixedUnits(first), dateText, figures: RECENT_COLUMNS })}
        rows={recent.rows}
        getRowKey={(row) => row.periodId}
        groupOf={shape.dateColumn ? undefined : (row) => dateText(row.localDate)}
        pager="none"
        density="compact"
        status={{ isLoading: recent.loading, isError: Boolean(recent.error), error: recent.error, onRetry: recent.retry }}
        empty={{ text: 'No production day in this window yet.' }}
        onRowClick={(row) => navigate(statementDayHref(row.localDate, location.search, scope))}
        rowLabel={(row) => `Open the accounting of ${dateText(row.localDate)}`}
      />
    </ReportCard>
  );
}
