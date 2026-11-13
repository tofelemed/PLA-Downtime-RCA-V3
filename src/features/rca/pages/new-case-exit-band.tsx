import { Link } from 'react-router-dom';
import { pageNameOf } from '@/features/auth/navigation-items';
import { PageBand } from '@/features/ux-kit/band';
import { ExitGlyph } from '@/features/ux-kit/exit-glyph';

const MAIN_EXIT = 'rounded-md border border-border-strong px-3 py-1.5 text-sm font-medium text-primary hover:bg-surface-hover';

/**
 * The band of New investigation when the form is not shown (no access, page 20 ruling 14): only its exit at the far end,
 * "Back to the event ↗" when opened for an event, else "RCA analysis ↗". The event's kind is not read for a refusal, so
 * it stays "event".
 */
export function NewCaseExitBand({ eventId }: { eventId: string | null }) {
  const exit = eventId ? { to: `/events/${encodeURIComponent(eventId)}`, label: 'Back to the event' } : { to: '/rca', label: pageNameOf('/rca') };
  const end = (
    <Link to={exit.to} className={MAIN_EXIT}>
      {exit.label}
      <ExitGlyph />
    </Link>
  );
  return (
    <PageBand label={eventId ? 'Event being investigated' : 'New investigation'} end={end}>
      {null}
    </PageBand>
  );
}
