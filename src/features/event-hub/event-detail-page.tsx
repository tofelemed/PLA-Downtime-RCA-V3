import { Link, useParams } from 'react-router-dom';
import { useProductionEvent, useProductionEventHistory } from '@/api/v2/queries/production-events';
import type { ProductionEventView } from '@/api/v2/types/events';
import { EventRcaPanel } from '@/features/rca/event-rca-panel';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { ExitGlyph } from '@/features/ux-kit/exit-glyph';
import { eventNoun } from '@/features/ux-kit/labels';
import { Page, PageHeader } from '@/features/ux-kit/page-layout';
import { useDocumentTitle } from '@/features/ux-kit/page-layout/use-document-title';
import { WarningNote } from '@/features/ux-kit/report-look/warning-note';
import { AttributedLossesCard } from './components/attributed-losses-card';
import { DayAccountingCard } from './components/day-accounting-card';
import { EventPageBand } from './components/event-band';
import { EventCard } from './components/event-card';
import { EventDetailViews } from './components/event-detail-views';
import { EventFootStrip } from './components/event-foot-strip';
import { EventStrip } from './components/event-strip';
import { EventVerificationPanel } from './components/event-verification-panel';
import { ImpactedPeriodsCard } from './components/impacted-periods-card';
import { EventHubFrame } from './event-hub-frame';
import { useEventIdentity } from './hooks/use-event-identity';
import { useScrollToTop } from './hooks/use-scroll-to-top';
import { latestRevisionNumber } from './model/source-facts';
import { useEventHubEnv } from './use-event-hub-env';

/** `/events/:eventId`: one production event as a page (page 30): band, state strip, cards, detail views, foot strip. */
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
      <div className="space-y-6" data-testid="event-detail">
        <PageHeader eyebrow="Daily operations" title="Event" breadcrumbs={false} documentTitle={false} />
        <EventPageBand event={event} identity={identity} failed={detail.isError} />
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

/** Rulings 33, 34: the Event card with a 22 rem side column, then the accounting row; stacked in reading order on phones. */
function EventBody({ event }: { event: ProductionEventView }) {
  const env = useEventHubEnv();
  const history = useProductionEventHistory(event.id);
  const latest = latestRevisionNumber(history.data?.revisions ?? []);
  const stop = event.classification.physicalType === 'downtime';
  return (
    <>
      <EventStrip event={event} reviewItems={history.data?.reviewItems ?? []} />
      <ReplacedNote event={event} />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <EventCard event={event} />
        <div className="min-w-0 space-y-6">
          {stop && event.verification && <EventVerificationPanel event={event} />}
          <EventRcaPanel event={event} timezone={env.timezone} />
        </div>
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="min-w-0 space-y-6">
          <AttributedLossesCard event={event} />
          <ImpactedPeriodsCard event={event} />
        </div>
        <DayAccountingCard event={event} />
      </div>
      <EventDetailViews event={event} />
      <EventFootStrip event={event} latestRevision={latest} />
    </>
  );
}
