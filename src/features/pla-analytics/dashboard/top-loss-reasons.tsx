import { Link } from 'react-router-dom';
import { useLossTree } from '@/api/v2/queries/pla-analytics';
import type { LossTreeGroupView } from '@/api/v2/types/pla-analytics';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { ExitGlyph } from '@/features/ux-kit/exit-glyph';
import { Quantity } from '@/features/ux-kit/quantity';
import { lossTreeQuery, type AnalyticsScope } from '../model/analytics-scope';
import { lossGroupLink, noLinkReason } from '../model/links';
import { approvedEmptyText } from './kpi-unavailable';

/** The one word for a reason group without a reason (page 39 ruling 13, the Event Hub's word). */
export const NOT_CODED = 'Not coded';

/** A reason: a link to its events when some of its lines explain one, else its name and why it has no link. */
function ReasonName({ scope, group }: { scope: AnalyticsScope; group: LossTreeGroupView }) {
  const name = group.label ?? NOT_CODED;
  const to = lossGroupLink(scope, 'reason', group);
  if (to) {
    return (
      <Link to={to} className="text-primary hover:underline" data-testid="plan-top-reason-link">
        {name}
        <ExitGlyph />
      </Link>
    );
  }
  const hint = noLinkReason('reason', group);
  return (
    <span>
      {name}
      {hint && <span className="block text-xs text-muted-foreground">{hint}</span>}
    </span>
  );
}

/** The five largest loss reasons of the window in the selected unit (server order and figures), each opening its events. */
export function TopLossReasons({ scope, uom }: { scope: AnalyticsScope; uom: string }) {
  const env = useEventHubEnv();
  const query = useLossTree(lossTreeQuery(scope, { groupBy: 'reason', metric: 'qty', limit: 5 }), env.timezone);
  const groups = (query.data?.data.groups ?? []).filter((group) => group.unit === uom);
  const state = dataStateOf(query, { isEmpty: groups.length === 0 });
  return (
    <div className="space-y-2" data-testid="plan-top-reasons">
      <h3 className="text-sm font-medium">Top loss reasons</h3>
      <DataState state={state} error={query.error} onRetry={() => query.refetch()} detail={approvedEmptyText(query.data, 'No losses recorded in this window.')}>
        <ol className="space-y-1.5 text-sm">
          {groups.map((group) => (
            <li key={group.key ?? 'none'} className="flex items-baseline justify-between gap-3" data-testid="plan-top-reason">
              <span className="min-w-0 break-words">
                <ReasonName scope={scope} group={group} />
              </span>
              <Quantity value={group.amount} uom={group.unit} className="shrink-0 tabular-nums" />
            </li>
          ))}
        </ol>
      </DataState>
    </div>
  );
}
