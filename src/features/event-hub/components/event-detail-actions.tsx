import { useId, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import type { ProductionEventView } from '@/api/v2/types/events';
import { Button } from '@/features/ux-kit/controls/button';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { ActionIcon } from '@/lib/icons';
import { EVENT_WRITERS_TEXT } from '../model/event-hub-help';
import { isProductionLoss } from '../model/production-loss';
import { CloseStopDialog } from './close-stop-dialog';
import { RetractEventDialog } from './retract-event-dialog';
import { SplitDialog } from './split-dialog';

/** History is append-only; superseded and retracted events are read-only (409 on any operation). */
const isOperable = (event: ProductionEventView) => event.states.physical === 'open' || event.states.physical === 'closed';

const REPLACED_REASON = 'A replaced event keeps its history and takes no change.';

/**
 * The Event card head's commands (page 30 ruling 10): Edit / code (primary, sub-page), Split and Close stop (short
 * dialogs). Hidden for read-only roles and replaced or retracted events; a production loss day (declared mode) cannot be
 * split or closed (the server answers 409 UNSUPPORTED_FOR_KIND).
 */
export function EventCommands({ event }: { event: ProductionEventView }) {
  const { canWriteEvents } = useCapabilities();
  const navigate = useNavigate();
  const { state } = useLocation();
  const [dialog, setDialog] = useState<'split' | 'close' | null>(null);
  if (!canWriteEvents || !isOperable(event)) return <EventReadOnlyChip event={event} />;
  const close = () => setDialog(null);
  const lossDay = isProductionLoss(event);
  return (
    <>
      <Button size="sm" onClick={() => navigate(`/events/${event.id}/edit`, { replace: true, state })}>
        <ActionIcon.edit aria-hidden className="mr-1 h-4 w-4" />
        Edit / code
      </Button>
      {!lossDay && <Button size="sm" variant="secondary" onClick={() => setDialog('split')}>Split</Button>}
      {event.isOpen && !lossDay && <Button size="sm" variant="secondary" onClick={() => setDialog('close')}>Close stop</Button>}
      {dialog === 'split' && (
        <SplitDialog event={event} onClose={close} onDone={(ids) => (ids[0] ? navigate(`/events/${ids[0]}`, { replace: true, state }) : close())} />
      )}
      {dialog === 'close' && <CloseStopDialog event={event} onClose={close} onDone={close} />}
    </>
  );
}

/** "Retract this stop" apart at the card's foot (ruling 14): manual, live events, event writers only. */
export function EventRetract({ event }: { event: ProductionEventView }) {
  const { canWriteEvents } = useCapabilities();
  if (!canWriteEvents || !isOperable(event) || event.sourceKind !== 'manual') return null;
  return <RetractEventDialog event={event} onDone={() => undefined} />;
}

/**
 * Why there are no commands (ruling 15): "Read only" for a role that reads events only, "Replaced: read only" for a
 * replaced or retracted event; the reason shows on hover and focus. Nothing for a viewer-only role's own hint.
 */
export function EventReadOnlyChip({ event }: { event: ProductionEventView }) {
  const reasonId = useId();
  const replaced = !isOperable(event);
  const reason = replaced ? REPLACED_REASON : EVENT_WRITERS_TEXT;
  return (
    <>
      <StatusBadge tone="neutral" icon={ActionIcon.view} tabIndex={0} title={reason} aria-describedby={reasonId} data-testid="event-read-only">
        {replaced ? 'Replaced: read only' : 'Read only'}
      </StatusBadge>
      <span id={reasonId} className="sr-only">
        {reason}
      </span>
    </>
  );
}
