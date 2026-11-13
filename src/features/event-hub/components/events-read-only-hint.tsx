import { useId } from 'react';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { ReadOnlyHint } from '@/features/ux-kit/read-only-hint';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { ActionIcon } from '@/lib/icons';
import { EVENT_WRITERS_TEXT } from '../model/event-hub-help';

/**
 * Why the Event Hub offers no New event, Code, Split, Merge or Bulk code: a read-only role, or a role that may
 * write elsewhere but reads events only (owner decision 2026-10-19: the production accountant has read-only coding).
 * A neutral "Read only" badge in the Events card head; who records stops shows on hover and focus (page 29 ruling 10).
 */
export function EventsReadOnlyHint() {
  const { isReadOnly } = useCapabilities();
  const reasonId = useId();
  if (isReadOnly) return <ReadOnlyHint />;
  return (
    <>
      <StatusBadge tone="neutral" icon={ActionIcon.view} tabIndex={0} title={EVENT_WRITERS_TEXT} aria-describedby={reasonId} data-testid="events-read-only-hint">
        Read only
      </StatusBadge>
      <span id={reasonId} className="sr-only">
        {EVENT_WRITERS_TEXT}
      </span>
    </>
  );
}
