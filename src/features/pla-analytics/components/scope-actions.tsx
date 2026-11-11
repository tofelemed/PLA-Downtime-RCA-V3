import { Link } from 'react-router-dom';
import { useScopeWaterfall } from '@/api/v2/queries/pla-analytics';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { exportBlockedReason, exportRequestOf, scopeToParams, waterfallQuery, type AnalyticsScope } from '../model/analytics-scope';
import { ScopeExport } from './scope-export';

/**
 * The PLA band's far end: on the overview the export of the shown scope (read from the same cached scope-waterfall
 * request as the card, so the file and the page are one calculation), elsewhere the exit to Reports & exports.
 * QA PLA Q1 / owner 19 Oct 2026: nothing for roles without money (operators).
 */
export function ScopeActions({ scope, overview }: { scope: AnalyticsScope; overview: boolean }) {
  const { canViewMoney } = useCapabilities();
  if (!canViewMoney) return null;
  if (!overview) {
    return (
      <Link className="text-sm font-medium text-primary hover:underline" to={`/reports?${scopeToParams(scope)}&view=exports`}>
        Reports &amp; exports ↗
      </Link>
    );
  }
  return <OverviewExport scope={scope} />;
}

function OverviewExport({ scope }: { scope: AnalyticsScope }) {
  const env = useEventHubEnv();
  const query = useScopeWaterfall(waterfallQuery(scope), env.timezone);
  const provisional = query.data?.isProvisional ?? true;
  return <ScopeExport request={exportRequestOf(scope, 'period_summary', provisional)} disabledReason={exportBlockedReason(scope, provisional, 'Approved only')} label="Export period summary" timezone={env.timezone} />;
}
