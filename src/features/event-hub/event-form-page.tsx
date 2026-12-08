import { useParams } from 'react-router-dom';
import { useProductionEvent } from '@/api/v2/queries/production-events';
import type { ProductionEventView } from '@/api/v2/types/events';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { Page, PageHeader } from '@/features/ux-kit/page-layout';
import { EventFormCard } from './components/event-form-card';
import { EventHubFrame } from './event-hub-frame';
import { useBackTarget } from './hooks/use-back-target';
import { usePlantFormat } from './hooks/use-plant-format';
import { useScrollToTop } from './hooks/use-scroll-to-top';
import { editTitleOf } from './model/edit-title';
import { useEventHubEnv } from './use-event-hub-env';
import { useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';

/**
 * `/events/new` (`?unitId=` prefills the unit) and `/events/:eventId/edit`: the event form as a page (page 31).
 * An edit waits for the live event so its revision is the draft base; the 412 review stays a dialog.
 */
export function EventFormPage() {
  const { eventId } = useParams();
  return (
    <EventHubFrame>
      <EventFormScreen key={eventId ?? 'new'} eventId={eventId ?? null} />
    </EventHubFrame>
  );
}

/** E-3 / page 31 ruling 2: "HDPE Extruder 1 · Stop from 17 Oct 08:00" in the short plant form, once the event is loaded. */
function useEditTitle(event: ProductionEventView | undefined): string {
  const env = useEventHubEnv();
  const { shortDateTime } = usePlantFormat();
  return event ? editTitleOf(event, env.unitName, shortDateTime) : 'Edit event';
}

function EventFormScreen({ eventId }: { eventId: string | null }) {
  const detail = useProductionEvent(eventId);
  const [params] = useLatestSearchParams();
  const listBack = useBackTarget();
  const editTitle = useEditTitle(detail.data);
  useScrollToTop(eventId ?? 'new');
  // "Keep draft and close" and Discard return here: the event page on edit, the opener on a new event
  const backTo = eventId ? `/events/${eventId}` : listBack.to;
  return (
    <Page>
      <PageHeader eyebrow="Daily operations" title={eventId ? editTitle : 'New event'} breadcrumbs={false} />
      <div data-testid="event-form">
        {eventId ? (
          <DataState state={dataStateOf(detail)} error={detail.error} onRetry={() => detail.refetch()}>
            {detail.data && <EventFormCard event={detail.data} backTo={backTo} />}
          </DataState>
        ) : (
          <EventFormCard event={null} defaultUnitId={params.get('unitId') ?? ''} backTo={backTo} />
        )}
      </div>
    </Page>
  );
}
