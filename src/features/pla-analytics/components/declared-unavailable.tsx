import type { ReactNode } from 'react';
import { declaredNotAvailable } from '../model/declared-access';

export interface DeclaredUnavailableProps {
  /** the page's exit, at the far end of the row */
  end?: ReactNode;
  /** the scope is one unit (its own mode): the note says "this unit" instead of "this plant" (P4 follow-up 5) */
  unitScope?: boolean;
}

/**
 * Shown instead of a capacity-based report when the plant (or the one chosen unit) declares its losses. The page's exit,
 * when it has one, sits at the far end of the same row (UI review 5.2, 8.5).
 */
export function DeclaredUnavailable({ end, unitScope = false }: DeclaredUnavailableProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-dashed p-4 text-sm text-muted-foreground" data-testid="declared-unavailable">
      <p role="status">{declaredNotAvailable(unitScope)}</p>
      {end}
    </div>
  );
}
