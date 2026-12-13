import type { ReactNode } from 'react';
import { displayCount } from '@/features/ux-kit/format/plural';
import { StatusBadge } from '@/features/ux-kit/status-badge';

/** "50 of 70" beside a list's title when the server capped its rows (the count is complete, the rows are not). */
export function CappedLabel({ shown, total }: { shown: number; total: number }) {
  if (shown === 0 || shown >= total) return null;
  return (
    <span className="text-xs text-muted-foreground" data-testid="close-capped">
      {displayCount(shown)} of {displayCount(total)}
    </span>
  );
}

/** A count the server reported without its rows. */
export function SampleUnavailable({ total }: { total: number }) {
  return <p role="status" className="text-sm">{displayCount(total)} records reported; sample rows are unavailable.</p>;
}

/** A prerequisite the policy does not hold the close on, as a badge beside the list's title. */
export function NotBlockingBadge({ show }: { show: boolean }) {
  if (!show) return null;
  return (
    <StatusBadge tone="neutral" data-testid="close-not-blocking">
      Does not block close
    </StatusBadge>
  );
}

/** The title's aside: the capped count and the policy badge, on one line. */
export function ListAside({ children }: { children: ReactNode }) {
  return <span className="inline-flex flex-wrap items-center gap-2">{children}</span>;
}
