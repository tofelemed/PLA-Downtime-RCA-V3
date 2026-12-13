import { useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import type { LossStatementPage } from '@/api/v2/queries/loss-statement';
import type { LossStatementRowView } from '@/api/v2/types/loss-statement';
import { Button } from '@/features/ux-kit/controls/button';
import { DataTable } from '@/features/ux-kit/data-table';
import { formatShortDate, useCalendarPreference } from '@/lib/dates';
import { ReportCard } from '../components/report-card';
import type { AnalyticsScope } from '../model/analytics-scope';
import { isMixedUnits, sharedUom, statementDayHref } from '../model/statement-day';
import { dayTableShape, statementDayColumns } from './statement-day-columns';

export interface StatementDaysCardProps {
  scope: AnalyticsScope;
  first: LossStatementPage;
  rows: LossStatementRowView[];
  more: { hasMore: boolean; loadingMore: boolean; onMore: () => void };
}

/** Every period of the window reads Approved (the counts of the whole window, not the rows loaded so far). */
function windowIsApproved(first: LossStatementPage): boolean {
  const { provisionalCount, missingCount } = first.dataQuality;
  return provisionalCount === 0 && missingCount === 0;
}

/** The KPI cards lead to `#per-day`: the card scrolls into view when the hash names it. */
function useHashScroll() {
  const location = useLocation();
  const anchor = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (location.hash === '#per-day') anchor.current?.scrollIntoView?.({ block: 'start' });
  }, [location.hash]);
  return anchor;
}

/**
 * The Per day card (owner 13 Dec 2026): the window's periods on the shared table — compact, one value per cell, the
 * day as a heading over its periods (or a column when each day has one), the whole row opening that day's accounting.
 * Keyset pages: "Show more" loads further days.
 */
export function StatementDaysCard({ scope, first, rows, more }: StatementDaysCardProps) {
  const pref = useCalendarPreference();
  const navigate = useNavigate();
  const location = useLocation();
  const anchor = useHashScroll();
  const uom = sharedUom(first, rows);
  const dateText = (isoDate: string) => formatShortDate(isoDate, pref);
  const shape = dayTableShape(rows, { oneUnit: scope.unitIds.length === 1, allApproved: windowIsApproved(first) });
  return (
    <div ref={anchor}>
      <ReportCard title={uom ? `Per day · ${uom}` : 'Per day'} id="per-day" testId="statement-rows">
        <DataTable
          caption="Per day"
          columns={statementDayColumns({ shape, mixedUnits: isMixedUnits(first), dateText })}
          rows={rows}
          getRowKey={(row) => row.periodId}
          groupOf={shape.dateColumn ? undefined : (row) => dateText(row.localDate)}
          pager="none"
          stickyFirstColumn
          maxHeight="calc(100dvh - 7rem)"
          density="compact"
          empty={{ text: 'No production period starts in this window.' }}
          onRowClick={(row) => navigate(statementDayHref(row.localDate, location.search, scope))}
          rowLabel={(row) => `Open the accounting of ${dateText(row.localDate)}`}
        />
        {more.hasMore && (
          <Button type="button" variant="secondary" size="sm" disabled={more.loadingMore} onClick={more.onMore} data-testid="statement-more">
            Show more
          </Button>
        )}
      </ReportCard>
    </div>
  );
}
