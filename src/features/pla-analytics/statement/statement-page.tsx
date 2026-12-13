import { useLocation } from 'react-router-dom';
import { useLossStatement } from '@/api/v2/queries/loss-statement';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import type { AnalyticsScope } from '../model/analytics-scope';
import { statementDrills } from '../model/statement-drills';
import { backEventOf, statementQuery } from '../model/statement-page';
import { useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';
import { BackToEvent } from './back-to-event';
import { StatementDaysCard } from './statement-days-card';
import { StatementNotes } from './statement-notes';
import { StatementSummary } from './statement-summary';

/**
 * PLA "Accounting statement" (owner 13 Dec 2026, CPA standard): the KPI strip, the statement beside its losses by kind,
 * then the window's periods per day, each row opening that day's accounting page. One request feeds every card, so a
 * failure shows one error with one Retry. The filters are the shell's, top right; no export on this page.
 */
export function StatementPage({ scope }: { scope: AnalyticsScope }) {
  const env = useEventHubEnv();
  const location = useLocation();
  const [params] = useLatestSearchParams();
  const eventId = backEventOf(params);
  const report = useLossStatement(statementQuery(scope), env.timezone);
  const pages = report.data?.pages ?? [];
  const first = pages[0];
  const rows = pages.flatMap((page) => page.data.items);
  const drills = statementDrills(scope, { pathname: location.pathname, search: location.search, hash: '#per-day' });
  return (
    <div className="space-y-4" data-testid="pla-statement-page">
      <DataState state={dataStateOf(report)} error={report.error} onRetry={() => void report.refetch()}>
        {first && (
          <>
            <StatementSummary statement={first.data.total} drills={drills} notes={<StatementNotes first={first} />} actions={eventId ? <BackToEvent eventId={eventId} /> : undefined} emptyText="No complete period to state in this selection." />
            <StatementDaysCard
              scope={scope}
              first={first}
              rows={rows}
              more={{ hasMore: report.hasNextPage, loadingMore: report.isFetchingNextPage, onMore: () => void report.fetchNextPage() }}
            />
          </>
        )}
      </DataState>
    </div>
  );
}
