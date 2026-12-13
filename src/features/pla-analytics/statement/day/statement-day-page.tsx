import { useMemo } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { useLossStatement, type LossStatementPage } from '@/api/v2/queries/loss-statement';
import { usePlantDayRange } from '@/api/v2/queries/plant-clock';
import type { LossStatementRowView } from '@/api/v2/types/loss-statement';
import { useV2TenantId } from '@/api/v2/queries/use-v2-tenant';
import { EventHubEnvProvider } from '@/features/event-hub/event-hub-env';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { periodPath } from '@/features/plan-dashboard/model/period-navigation';
import { buttonVariants } from '@/features/ux-kit/controls/button-variants';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf, type DataStateKind } from '@/features/ux-kit/data-state-of';
import { Page, PageHeader } from '@/features/ux-kit/page-layout';
import { useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';
import { formatShortDate, useCalendarPreference } from '@/lib/dates';
import { ReportChrome } from '../../components/report-chrome';
import { parseScope, type AnalyticsScope } from '../../model/analytics-scope';
import { dayScopeOf, isPlantDate, statementParentHref } from '../../model/statement-day';
import { statementQuery } from '../../model/statement-page';
import { DayBody } from './day-body';

/** Periods a day page asks for at once: every period of a plant's day in one page. */
const DAY_PAGE_SIZE = 200;

type Report = ReturnType<typeof useLossStatement>;

/** The day is one period with a statement: that period's statement is the day's. */
const singlePeriod = (first: LossStatementPage | null, periods: LossStatementRowView[]) => (periods.length === 1 && first?.data.total ? periods[0] : null);

/** Loading until the plant clock has cut the day, then the statement's own state; a refused day is an error. */
function dayStateOf(dayError: unknown, ready: boolean, report: Report): DataStateKind {
  if (dayError) return 'error';
  return ready ? dataStateOf(report) : 'loading';
}

/** The day's window from the plant clock (its own day start and zone), then the statement of that window. */
function useDayStatement(date: string | null, scope: AnalyticsScope) {
  const env = useEventHubEnv();
  const day = usePlantDayRange(date, date);
  const bounds = day.range && day.range.fromDate === date ? { start: day.range.start, end: day.range.end } : null;
  const dayScope = bounds ? dayScopeOf(scope, bounds) : null;
  const report = useLossStatement(dayScope ? { ...statementQuery(dayScope), limit: DAY_PAGE_SIZE } : null, env.timezone);
  const pages = report.data?.pages ?? [];
  const first = pages[0] ?? null;
  const periods = pages.flatMap((page) => page.data.items);
  return { dayScope, report, first, periods, single: singlePeriod(first, periods), state: dayStateOf(day.error, dayScope !== null, report), error: day.error ?? report.error };
}

function OpenPeriod({ to }: { to: string }) {
  return (
    <Link to={to} className={buttonVariants({ variant: 'default' })} data-testid="day-open-period">
      Open period
    </Link>
  );
}

function DayContent({ date, scope }: { date: string; scope: AnalyticsScope }) {
  const location = useLocation();
  const pref = useCalendarPreference();
  const { dayScope, report, first, periods, single, state, error } = useDayStatement(date, scope);
  return (
    <>
      <PageHeader
        parent={{ to: statementParentHref(location.search), label: 'Accounting statement' }}
        title={formatShortDate(date, pref)}
        actions={single ? <OpenPeriod to={periodPath(single.planId, single.periodId)} /> : undefined}
      />
      <ReportChrome approvedOnly={scope.approvedOnly} ownEmpty>
        <DataState state={state} error={error} onRetry={() => void report.refetch()}>
          {first && dayScope && <DayBody first={first} periods={periods} scope={dayScope} single={single} />}
        </DataState>
      </ReportChrome>
    </>
  );
}

function DayScreen({ date }: { date: string | null }) {
  const [params] = useLatestSearchParams();
  const location = useLocation();
  const scope = useMemo(() => parseScope(params, Date.now()), [params]);
  return (
    <Page width="wide">
      {date ? (
        <DayContent date={date} scope={scope} />
      ) : (
        <>
          <PageHeader parent={{ to: statementParentHref(location.search), label: 'Accounting statement' }} title="Production day" />
          <DataState state="empty" detail="This address names no production day." />
        </>
      )}
    </Page>
  );
}

/**
 * `/pla-analytics/statement/day/:date` (owner 13 Dec 2026): one production day's accounting, opened from a row of the
 * Accounting statement with its scope (units, revision) in the query — the day's statement and losses by kind, then
 * the statement of each of its periods. The parent link returns to the statement with the same scope.
 */
export function StatementDayPage() {
  const tenantId = useV2TenantId();
  const { date } = useParams();
  if (!tenantId) return <DataState state="no-permission" detail="Choose a plant to analyse its production losses." />;
  return (
    <EventHubEnvProvider tenantId={tenantId}>
      <DayScreen date={isPlantDate(date) ? date : null} />
    </EventHubEnvProvider>
  );
}
