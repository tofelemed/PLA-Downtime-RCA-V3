import { Link } from 'react-router-dom';
import { buttonVariants } from '@/features/ux-kit/controls/button-variants';

/** "Back to the event" when the statement was opened from an event (`source=event:<id>`, pla-sme D5). */
export function BackToEvent({ eventId }: { eventId: string }) {
  return (
    <Link to={`/events/${eventId}`} className={buttonVariants({ variant: 'secondary', size: 'sm' })} data-testid="statement-back-to-event">
      Back to the event
    </Link>
  );
}
