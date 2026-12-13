import { Link } from 'react-router-dom';
import { useLossStatement } from '@/api/v2/queries/loss-statement';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { exportBlockedReason, type AnalyticsScope } from '../model/analytics-scope';
import { backEventOf, statementQuery } from '../model/statement-page';
import { StatementExport } from './statement-export';
import { ExitGlyph } from '@/features/ux-kit/exit-glyph';
import { useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';
import { SECONDARY_LINK_CLASS } from '@/features/ux-kit/controls/button-variants';

/** "Back to the event ↗" when the statement was opened from an event (`source=event:<id>`), the main exit. */
function BackToEvent() {
  const [params] = useLatestSearchParams();
  const eventId = backEventOf(params);
  if (!eventId) return null;
  return (
    <Link to={`/events/${eventId}`} className={SECONDARY_LINK_CLASS} data-testid="statement-back-to-event">
      Back to the event
      <ExitGlyph />
    </Link>
  );
}

/**
 * The Accounting statement's band end, for every role (owner D11-7): the way back to the event and the CSV export,
 * which reads "provisional" from the same cached statement request as the page.
 */
export function StatementBandEnd({ scope }: { scope: AnalyticsScope }) {
  const env = useEventHubEnv();
  const query = statementQuery(scope);
  const report = useLossStatement(query, env.timezone);
  const provisional = (report.data?.pages ?? []).some((page) => page.isProvisional);
  return (
    <>
      <BackToEvent />
      <StatementExport query={query} blockedReason={exportBlockedReason(scope, provisional, 'Approved only')} timezone={env.timezone} />
    </>
  );
}
