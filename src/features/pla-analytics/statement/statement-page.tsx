import { useLocation } from 'react-router-dom';
import { useLossStatement, type LossStatementPage } from '@/api/v2/queries/loss-statement';
import type { LossStatementRowView } from '@/api/v2/types/loss-statement';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { useScrollToHash } from '@/features/ux-kit/use-scroll-to-hash';
import type { AnalyticsScope } from '../model/analytics-scope';
import { statementDaysHref } from '../model/statement-day';
import { statementDrills } from '../model/statement-drills';
import { backEventOf, statementQuery } from '../model/statement-page';
import { useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';
import { BackToEvent } from './back-to-event';
import { RecentDaysCard } from './recent-days-card';
import { StatementNotes } from './statement-notes';
import { StatementSummary } from './statement-summary';
import { useRecentDays } from './use-recent-days';

interface StatementBodyProps {
  scope: AnalyticsScope;
  first: LossStatementPage;
  rows: LossStatementRowView[];
}

function StatementBody({ scope, first, rows }: StatementBodyProps) {
  const env = useEventHubEnv();
  const location = useLocation();
  const [params] = useLatestSearchParams();
  const eventId = backEventOf(params);
  const recent = useRecentDays(scope, first, rows, env.timezone);
  // older links to `#per-day` land on the Recent days card
  useScrollToHash(true);
  const drills = statementDrills(scope, statementDaysHref(location.search, scope));
  return (
    <StatementSummary
      statement={first.data.total}
      drills={drills}
      notes={<StatementNotes first={first} />}
      actions={eventId ? <BackToEvent eventId={eventId} /> : undefined}
      emptyText="No complete period to state in this selection."
      extra={{ card: <RecentDaysCard scope={scope} first={first} recent={recent} />, place: 'under-kinds' }}
    />
  );
}

/**
 * PLA "Accounting statement" (owner 13 Dec 2026, round 2): the KPI strip, then a bento — the statement left; the
 * losses by kind and the two latest production days ("All days" opens the paged Per day page) right. One request feeds
 * every card, so a failure shows one error with one Retry. The filters are the shell's, top right; no export here.
 */
export function StatementPage({ scope }: { scope: AnalyticsScope }) {
  const env = useEventHubEnv();
  const report = useLossStatement(statementQuery(scope), env.timezone);
  const pages = report.data?.pages ?? [];
  const first = pages[0];
  return (
    <div className="space-y-4" data-testid="pla-statement-page">
      <DataState state={dataStateOf(report)} error={report.error} onRetry={() => void report.refetch()}>
        {first && <StatementBody scope={scope} first={first} rows={pages.flatMap((page) => page.data.items)} />}
      </DataState>
    </div>
  );
}
