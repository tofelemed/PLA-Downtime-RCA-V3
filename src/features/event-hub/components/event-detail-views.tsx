import type { ReactNode } from 'react';
import { useProductionEventHistory } from '@/api/v2/queries/production-events';
import type { ProductionEventHistoryView, ProductionEventView } from '@/api/v2/types/events';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { RepairEvidencePanel } from '@/features/master-data/reliability/work-orders/repair-evidence-panel';
import { ViewRow } from '@/features/pla-analytics/components/view-row';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { Section } from '@/features/ux-kit/page-layout';
import { useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';
import { viewLabel, viewOf, viewsOf, type EventView } from '../model/event-views';
import { currentStateFacts } from '../model/source-facts';
import { StopLinksPanel } from '../stop-links/stop-links-panel';
import { EvidencePanel } from './evidence-panel';
import { ReviewItemsList } from './review-items-list';
import { RevisionTimeline } from './revision-timeline';
import { SourceEffectiveTable } from './source-effective-table';

function HistoryView({ event, view, data }: { event: ProductionEventView; view: EventView; data: ProductionEventHistoryView }) {
  if (view === 'details') return <SourceEffectiveTable revisions={data.revisions} overriddenFields={event.overriddenFields ?? []} current={currentStateFacts(event)} />;
  if (view === 'history') return <RevisionTimeline history={data} sourceName={event.source} />;
  if (view === 'conflicts') return <ReviewItemsList event={event} items={data.reviewItems} revisions={data.revisions} />;
  return <EvidencePanel history={data} eventId={event.id} />;
}

function ViewBody({ event, view }: { event: ProductionEventView; view: EventView }) {
  const history = useProductionEventHistory(event.id);
  if (view === 'repair') return <RepairEvidencePanel eventId={event.id} />;
  if (view === 'related') return <StopLinksPanel event={event} />;
  const data = history.data;
  const body: ReactNode = data ? <HistoryView event={event} view={view} data={data} /> : null;
  return (
    <DataState state={dataStateOf(history)} error={history.error} onRetry={() => history.refetch()}>
      {body}
    </DataState>
  );
}

/**
 * The event's details (page 30 rulings 24, 25; owner 13 Dec 2026): one framed card with the view row "Event details" on
 * top (`?tab=`, keys unchanged, `review` an alias) and the current view under it, no "?". Values and Source conflicts for
 * every reader, Repair and Duplicates & repeats for stops, Evidence and History for audit readers only.
 */
export function EventDetailViews({ event, className }: { event: ProductionEventView; className?: string }) {
  const [params] = useLatestSearchParams();
  const { canViewAuditLogs } = useCapabilities();
  const audience = { isStop: event.classification.physicalType === 'downtime', audit: canViewAuditLogs };
  const view = viewOf(params.get('tab'), audience);
  return (
    <Section framed titleHidden title={viewLabel(view)} headingLevel={3} className={className} attributes={{ 'data-testid': 'event-view' }}>
      <div className="space-y-3" data-testid="event-detail-views">
        <ViewRow param="tab" label="Event details" options={viewsOf(audience)} current={view} keepState />
        <ViewBody event={event} view={view} />
      </div>
    </Section>
  );
}
