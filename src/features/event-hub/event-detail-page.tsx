import { Link, useParams } from 'react-router-dom';
import { useProductionEvent } from '@/api/v2/queries/production-events';
import type { ProductionEventView } from '@/api/v2/types/events';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { ExitGlyph } from '@/features/ux-kit/exit-glyph';
import { eventNoun } from '@/features/ux-kit/labels';
import { Page } from '@/features/ux-kit/page-layout';
import { useDocumentTitle } from '@/features/ux-kit/page-layout/use-document-title';
import { WarningNote } from '@/features/ux-kit/report-look/warning-note';
import { AttributedLossesCard } from './components/attributed-losses-card';
import { DayAccountingCard } from './components/day-accounting-card';
import { EventCard } from './components/event-card';
import { EventDetailViews } from './components/event-detail-views';
import { EventPageHeader } from './components/event-page-header';
import { EventVerificationPanel } from './components/event-verification-panel';
import { EventHubFrame } from './event-hub-frame';
import { useEventIdentity } from './hooks/use-event-identity';
import { useScrollToTop } from './hooks/use-scroll-to-top';

/** `/events/:eventId`: one production event as a page (page 30): header with its labels, then the cards in a bento grid. */
export function EventDetailPage() {
  const { eventId = '' } = useParams();
  return (
    <EventHubFrame>
      <EventDetailScreen key={eventId} eventId={eventId} />
    </EventHubFrame>
  );
}

function EventDetailScreen({ eventId }: { eventId: string }) {
  const detail = useProductionEvent(eventId);
  const event = detail.data;
  const identity = useEventIdentity(event);
  useDocumentTitle(identity ? `${identity.title} · Event` : 'Event');
  useScrollToTop(eventId);
  return (
    <Page width="wide">
      <div className="space-y-4" data-testid="event-detail">
        <EventPageHeader event={event} identity={identity} />
        <DataState state={dataStateOf(detail)} error={detail.error} onRetry={() => detail.refetch()}>
          {event && <EventBody event={event} />}
        </DataState>
      </div>
    </Page>
  );
}

/** Ruling 6: a replaced or retracted event says so once, with the way to the newer one. */
function ReplacedNote({ event }: { event: ProductionEventView }) {
  if (!event.supersededByEventId) return null;
  const noun = eventNoun(event.classification.physicalType);
  return (
    <WarningNote lead={`This ${noun} was replaced by a split or merge.`} testId="event-replaced">
      <Link className="font-medium underline-offset-2 hover:underline" to={`/events/${event.supersededByEventId}`}>
        Open the newer {noun}
        <ExitGlyph />
      </Link>
    </WarningNote>
  );
}

/**
 * Owner 13 Dec 2026, bento grid: from 1280 px three columns in two rows — Event (two columns) beside Coding verification
 * and Attributed losses, then the detail views (two columns) beside Day accounting; cards in a row share its height, so
 * no gap is left. Below 1280 px one column in reading order: Event, verification, losses, Day accounting, views.
 */
function EventBody({ event }: { event: ProductionEventView }) {
  const stop = event.classification.physicalType === 'downtime';
  return (
    <>
      <ReplacedNote event={event} />
      <div className="grid gap-4 xl:grid-cols-3" data-testid="event-bento">
        <EventCard event={event} className="xl:col-span-2" />
        <div className="flex min-w-0 flex-col gap-4">
          {stop && event.verification && <EventVerificationPanel event={event} />}
          <AttributedLossesCard event={event} className="flex-1" />
        </div>
        <DayAccountingCard event={event} className="xl:col-start-3 xl:row-start-2" />
        <EventDetailViews event={event} className="xl:col-span-2 xl:col-start-1 xl:row-start-2" />
      </div>
    </>
  );
}
