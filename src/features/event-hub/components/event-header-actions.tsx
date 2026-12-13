import { Link } from 'react-router-dom';
import type { ProductionEventView } from '@/api/v2/types/events';
import { EventRcaDialog } from '@/features/rca/event-rca-dialog';
import { Button } from '@/features/ux-kit/controls/button';
import { accountingHrefOf } from '../model/accounting-link';

export interface EventHeaderActionsProps {
  event: ProductionEventView;
  /** the event in one line for the Investigation dialog ("Stop · 17 Oct 08:00–09:00 · HDPE Extruder 1") */
  subtitle?: string;
}

/**
 * The event page header's actions (owner 13 Dec 2026): "View accounting" (secondary, the page's one link to the
 * statement; none while no period covers the event — Day accounting says why) and "Investigation" (primary, a dialog).
 */
export function EventHeaderActions({ event, subtitle }: EventHeaderActionsProps) {
  const href = accountingHrefOf(event);
  return (
    <>
      {href && (
        <Button variant="secondary" asChild>
          <Link to={href} data-testid="view-accounting">
            View accounting
          </Link>
        </Button>
      )}
      <EventRcaDialog event={event} subtitle={subtitle} />
    </>
  );
}
