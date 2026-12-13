import { eventParentOf } from './model/event-header';
import { useLocation, useParams } from 'react-router-dom';
import { useProductionEvent } from '@/api/v2/queries/production-events';
import type { ProductionEventView } from '@/api/v2/types/events';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { Page, PageHeader } from '@/features/ux-kit/page-layout';
import { useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';
import { EventFormCard } from './components/event-form-card';
import { EventHubFrame } from './event-hub-frame';
import { useBackTarget } from './hooks/use-back-target';
import { usePlantFormat } from './hooks/use-plant-format';
import { useScrollToTop } from './hooks/use-scroll-to-top';
import { editTitleOf } from './model/edit-title';
import { useEventHubEnv } from './use-event-hub-env';

/**
 * `/events/new` (`?unitId=` prefills the unit) and `/events/:eventId/edit`: the event form as a step-wise page (page 31,
 * owner 13 Dec 2026). An edit waits for the live event so its revision is the draft base; the 412 review stays a dialog.
 * A new event starts afresh on every visit ("New event" after a save opens a clean form).
 */
export function EventFormPage() {
  const { eventId } = useParams();
  const { key } = useLocation();
  return (
    <EventHubFrame>
      <EventFormScreen key={eventId ?? `new-${key}`} eventId={eventId ?? null} />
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
  const listBack = eventParentOf(useBackTarget());
  const editTitle = useEditTitle(detail.data);
  useScrollToTop(eventId ?? 'new');
  // "Keep draft and close" and Discard return here: the event page on edit, the opener on a new event
  const backTo = eventId ? `/events/${eventId}` : listBack.to;
  const parent = { to: backTo, label: eventId ? 'Event' : listBack.label };
  if (!eventId) {
    return (
      <Page>
        <EventFormCard event={null} defaultUnitId={params.get('unitId') ?? ''} backTo={backTo} title="New event" parent={parent} />
      </Page>
    );
  }
  return (
    <Page>
      {detail.data ? (
        <EventFormCard event={detail.data} backTo={backTo} title={editTitle} parent={parent} />
      ) : (
        <>
          <PageHeader parent={parent} title={editTitle} />
          <DataState state={dataStateOf(detail)} error={detail.error} onRetry={() => detail.refetch()}>
            {null}
          </DataState>
        </>
      )}
    </Page>
  );
}
