import type { ReactNode } from 'react';
import { DECLARED_NOT_AVAILABLE } from '../model/declared-access';

/**
 * Shown instead of a capacity-based report when the plant declares its losses. The page's exit, when it has one, sits at
 * the far end of the same row (UI review 5.2, 8.5).
 */
export function DeclaredUnavailable({ end }: { end?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-dashed p-4 text-sm text-muted-foreground" data-testid="declared-unavailable">
      <p role="status">{DECLARED_NOT_AVAILABLE}</p>
      {end}
    </div>
  );
}
