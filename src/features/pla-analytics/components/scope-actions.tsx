import { Link } from 'react-router-dom';
import { useScopeWaterfall } from '@/api/v2/queries/pla-analytics';
import type { PlaView } from '@/features/analysis-navigation/analysis-pages';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { exportBlockedReason, exportRequestOf, scopeToParams, waterfallQuery, type AnalyticsScope } from '../model/analytics-scope';
import { downtimeLink } from '../model/links';
import { StatementBandEnd } from '../statement/statement-band-end';
import { ScopeExport } from './scope-export';
import { ExitGlyph } from '@/features/ux-kit/exit-glyph';
import { useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';

const LINK = 'text-sm font-medium text-primary hover:underline';

/**
 * The PLA band's far end (owner D11-7): what every role uses stays for every role — the statement's export and way
 * back to the event, the loss tree's "Downtime stops ↗"; the overview's period-summary export and "Reports & exports ↗"
 * need money (QA PLA Q1 / owner 19 Oct 2026). The overview export reads the same cached scope-waterfall request as
 * the card, so the file and the page are one calculation.
 */
export function ScopeActions({ scope, view }: { scope: AnalyticsScope; view: PlaView }) {
  const { canViewMoney } = useCapabilities();
  const [params] = useLatestSearchParams();
  const breakdown = params.get('breakdown');
  if (view === 'overview') return canViewMoney ? <OverviewExport scope={scope} /> : null;
  return (
    <>
      {view === 'statement' && <StatementBandEnd scope={scope} />}
      {view === 'losses' && (breakdown === null || breakdown === 'tree') && (
        <Link className={LINK} to={downtimeLink(scope)}>
          Downtime stops
          <ExitGlyph />
        </Link>
      )}
      {canViewMoney && (
        <Link className={LINK} to={`/reports?${scopeToParams(scope)}&view=exports`}>
          Reports &amp; exports
          <ExitGlyph />
        </Link>
      )}
    </>
  );
}

function OverviewExport({ scope }: { scope: AnalyticsScope }) {
  const env = useEventHubEnv();
  const query = useScopeWaterfall(waterfallQuery(scope), env.timezone);
  const provisional = query.data?.isProvisional ?? true;
  return <ScopeExport request={exportRequestOf(scope, 'period_summary', provisional)} disabledReason={exportBlockedReason(scope, provisional, 'Approved only')} label="Export period summary" timezone={env.timezone} />;
}
