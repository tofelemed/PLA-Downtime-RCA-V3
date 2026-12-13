import { useProductionEventHistory } from '@/api/v2/queries/production-events';
import type { ProductionEventView } from '@/api/v2/types/events';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { PageHeader } from '@/features/ux-kit/page-layout';
import { useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';
import { useBackTarget } from '../hooks/use-back-target';
import { eventParentOf } from '../model/event-header';
import type { EventIdentity } from '../model/event-identity';
import { latestRevisionNumber } from '../model/source-facts';
import { EventHeaderActions } from './event-header-actions';
import { EventStrip } from './event-strip';

/** The label row: the history's open conflicts, and its newest revision for the readers of the History view. */
function EventLabels({ event, identity }: { event: ProductionEventView; identity: EventIdentity }) {
  const { canViewAuditLogs } = useCapabilities();
  const history = useProductionEventHistory(event.id);
  const [params] = useLatestSearchParams();
  const latest = canViewAuditLogs ? latestRevisionNumber(history.data?.revisions ?? []) : null;
  return <EventStrip event={event} facts={identity.facts} reviewItems={history.data?.reviewItems ?? []} latestRevision={latest} periodsOpen={params.get('tab') === 'periods'} />;
}

export interface EventPageHeaderProps {
  event: ProductionEventView | undefined;
  identity: EventIdentity | null;
}

/**
 * The event page's header (owner 13 Dec 2026, replaces the band): the opener as the parent link ("Events", no arrow),
 * the event as the title ("Stop · 17 Oct 08:00–09:00"), "View accounting" and "Investigation" beside it, and the one
 * row of labels under it. "Event" while it loads or cannot be read.
 */
export function EventPageHeader({ event, identity }: EventPageHeaderProps) {
  const parent = eventParentOf(useBackTarget());
  const ready = event && identity ? { event, identity } : null;
  const subtitle = identity ? `${identity.field} · ${identity.facts[0]}` : undefined;
  return (
    <PageHeader
      parent={parent}
      title={identity?.field ?? 'Event'}
      documentTitle={false}
      actions={ready ? <EventHeaderActions event={ready.event} subtitle={subtitle} /> : undefined}
      meta={ready ? <EventLabels event={ready.event} identity={ready.identity} /> : undefined}
    />
  );
}
