import { Link } from 'react-router-dom';
import type { ProductionEventView } from '@/api/v2/types/events';
import { Button } from '@/features/ux-kit/controls/button';
import { ExitGlyph } from '@/features/ux-kit/exit-glyph';
import { accountingHrefOf, NO_ACCOUNTING_PERIOD } from '../model/accounting-link';

/**
 * Task 13 "View accounting" (every event kind, every role that reads the event): opens the Accounting
 * statement on the event's period; disabled with the reason while no period covers the event.
 */
export function ViewAccountingButton({ event }: { event: ProductionEventView }) {
  const href = accountingHrefOf(event);
  if (!href) {
    return (
      <span title={NO_ACCOUNTING_PERIOD} data-testid="view-accounting-unavailable">
        <Button size="sm" variant="outline" disabled aria-describedby="view-accounting-reason">
          View accounting
        </Button>
        <span id="view-accounting-reason" className="sr-only">
          {NO_ACCOUNTING_PERIOD}
        </span>
      </span>
    );
  }
  return (
    <Button size="sm" variant="outline" asChild>
      <Link to={href} data-testid="view-accounting">
        View accounting
      </Link>
    </Button>
  );
}

/** A row's link as a clickable badge (owner 13 Dec 2026): the chips' size and shape, the action colour, no arrow. */
const ROW_BADGE_CLASS =
  'inline-flex items-center whitespace-nowrap rounded-full border border-border-strong bg-surface-selected px-2.5 py-0.5 text-xs font-semibold text-action-primary hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';
const ROW_LINK_CLASS = 'whitespace-nowrap text-xs font-medium text-primary hover:underline';
const BAND_LINK_CLASS = 'whitespace-nowrap text-sm font-medium text-primary hover:underline';

/** How the link reads: a list row's text exit (page 14 ruling 14), the Event Hub row's badge, or the event page's band exit. */
export type ViewAccountingLook = 'row' | 'badge' | 'band';

/**
 * The same link in an event list row: a small text exit ending with the exit glyph (page 14 ruling 14), or on the Event
 * Hub a clickable badge beside the state chips (`look="badge"`, owner 13 Dec 2026); a click opens the statement, not the
 * row. `band`: the event page's one link to the statement, a flat exit at the band's far end (page 30 ruling 4).
 */
export function ViewAccountingLink({ event, band = false, look }: { event: ProductionEventView; band?: boolean; look?: ViewAccountingLook }) {
  const href = accountingHrefOf(event);
  if (!href) return null;
  const shown = look ?? (band ? 'band' : 'row');
  if (shown === 'badge') {
    return (
      <Link to={href} className={ROW_BADGE_CLASS} data-testid="row-view-accounting" onClick={(e) => e.stopPropagation()}>
        View accounting
      </Link>
    );
  }
  return (
    <Link to={href} className={shown === 'band' ? BAND_LINK_CLASS : ROW_LINK_CLASS} data-testid={shown === 'band' ? 'view-accounting' : 'row-view-accounting'}>
      View accounting
      <ExitGlyph />
    </Link>
  );
}
