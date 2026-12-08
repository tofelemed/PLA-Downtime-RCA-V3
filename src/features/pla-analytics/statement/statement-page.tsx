import { useLossStatement } from '@/api/v2/queries/loss-statement';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { formatShortDateTime, useCalendarPreference } from '@/lib/dates';
import type { AnalyticsScope } from '../model/analytics-scope';
import { basisSection } from '../model/statement-page-help';
import { statementQuery } from '../model/statement-page';
import { StatementRowsCard } from './statement-rows-card';
import { StatementTotalCard } from './statement-total-card';
import { useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';

/**
 * PLA "Accounting statement" (Task 13 addendum, owner 27 Oct 2026; redesign D8, D10, D11): the Total of the
 * section's units and window, then the keyset-paged rows (a day, or its shifts) that expand to their statement and
 * open the period. One request feeds both cards, so a failure shows one error with one Retry. `focus=<periodId>`
 * expands and scrolls to a row; the export and "Back to the event ↗" sit at the band's far end.
 */
export function StatementPage({ scope }: { scope: AnalyticsScope }) {
  const env = useEventHubEnv();
  const pref = useCalendarPreference();
  const [params] = useLatestSearchParams();
  const report = useLossStatement(statementQuery(scope), env.timezone);
  const pages = report.data?.pages ?? [];
  const first = pages[0];
  const rows = pages.flatMap((page) => page.data.items);
  const declared = rows.length > 0 && rows.every((row) => row.basis === 'declared');
  const asOf = first?.asOf ? formatShortDateTime(first.asOf, { timeZone: env.timezone, ...pref }) : null;
  const basis = basisSection({ approvedOnly: scope.approvedOnly, policyVersion: first?.policyVersion ?? null, asOf });
  return (
    <div className="space-y-4" data-testid="pla-statement-page">
      <DataState state={dataStateOf(report)} error={report.error} onRetry={() => void report.refetch()}>
        {first && (
          <>
            <StatementTotalCard scope={scope} first={first} declared={declared} timeZone={env.timezone} />
            <StatementRowsCard
              first={first}
              rows={rows}
              focus={params.get('focus')}
              oneUnit={scope.unitIds.length === 1}
              declared={declared}
              basis={basis}
              more={{ hasMore: report.hasNextPage, loadingMore: report.isFetchingNextPage, onMore: () => void report.fetchNextPage() }}
            />
          </>
        )}
      </DataState>
    </div>
  );
}
