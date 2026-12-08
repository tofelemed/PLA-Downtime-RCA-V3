import { useEffect, type ReactNode } from 'react';
import { useProductionEventHistory } from '@/api/v2/queries/production-events';
import type { ProductionEventHistoryView, ProductionEventView } from '@/api/v2/types/events';
import { RepairEvidencePanel } from '@/features/master-data/reliability/work-orders/repair-evidence-panel';
import { ViewRow } from '@/features/pla-analytics/components/view-row';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { Section } from '@/features/ux-kit/page-layout';
import { viewHelp } from '../model/event-detail-help';
import { viewLabel, viewOf, viewsOf, type EventView } from '../model/event-views';
import { currentStateFacts } from '../model/source-facts';
import { StopLinksPanel } from '../stop-links/stop-links-panel';
import { EvidencePanel } from './evidence-panel';
import { ReviewItemsList } from './review-items-list';
import { RevisionTimeline } from './revision-timeline';
import { SourceEffectiveTable } from './source-effective-table';
import { useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';

/** Old `?tab=periods` links: the Periods card is the page's `#periods` (page 30 Ask 2). */
function useScrollToPeriods(asked: string | null) {
  useEffect(() => {
    if (asked === 'periods') document.getElementById('periods')?.scrollIntoView?.({ block: 'start' });
  }, [asked]);
}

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
 * The event's details (page 30 rulings 24, 25): the shared view row "Event details" (`?tab=`, keys unchanged, `review`
 * an alias) in work order — Values, Source conflicts, Evidence, History, then Repair and Duplicates & repeats for stops —
 * and the current view in one framed, titleless card with its help. The open conflict count is in the state strip.
 */
export function EventDetailViews({ event }: { event: ProductionEventView }) {
  const [params] = useLatestSearchParams();
  const isStop = event.classification.physicalType === 'downtime';
  const asked = params.get('tab');
  const view = viewOf(asked, isStop);
  useScrollToPeriods(asked);
  return (
    <section aria-labelledby="event-details-title" className="space-y-3" data-testid="event-detail-views">
      <h2 id="event-details-title" className="sr-only">
        Details
      </h2>
      <ViewRow param="tab" label="Event details" options={viewsOf(isStop)} current={view} keepState />
      <Section framed titleHidden title={viewLabel(view)} headingLevel={3} help={viewHelp(view, { manual: event.sourceKind === 'manual' })} attributes={{ 'data-testid': 'event-view' }}>
        <ViewBody event={event} view={view} />
      </Section>
    </section>
  );
}
