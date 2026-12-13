import { useId } from 'react';
import { Button } from '@/features/ux-kit/controls/button';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import type { EventHubState } from '../hooks/use-event-hub-state';

const MERGE_NEEDS_TWO = 'Merge: tick two or more events of the same unit.';
const LOSS_DAY_NOT_MERGED = 'A production loss day cannot be merged.';

/** Why Merge is off while rows are ticked (its hover and description); none when it is offered. */
function mergeBlocked(hub: EventHubState): string | null {
  if (hub.canMerge) return null;
  return hub.hasProductionLoss ? LOSS_DAY_NOT_MERGED : MERGE_NEEDS_TWO;
}

/** The ticked rows' actions: "n selected", Merge, Bulk code and Clear selection (only once a row is ticked). */
function TickedActions({ hub, count }: { hub: EventHubState; count: number }) {
  const { number } = useNumberFormat();
  const reasonId = useId();
  const blocked = mergeBlocked(hub);
  return (
    <>
      <span className="whitespace-nowrap text-xs text-muted-foreground" data-testid="selection-count">
        {number(count)} selected
      </span>
      <span title={blocked ?? undefined}>
        <Button size="sm" variant="secondary" disabled={blocked !== null} aria-describedby={blocked ? reasonId : undefined} onClick={() => hub.openDialog({ kind: 'merge' })}>
          Merge
        </Button>
      </span>
      {blocked && (
        <span id={reasonId} className="sr-only" data-testid="selection-reason">
          {blocked}
        </span>
      )}
      <Button size="sm" variant="secondary" onClick={() => hub.openDialog({ kind: 'bulk' })}>
        Bulk code
      </Button>
      <Button size="sm" variant="ghost" onClick={hub.clearSelection}>
        Clear selection
      </Button>
    </>
  );
}

/**
 * Selection actions of the Events card head (owner 13 Dec 2026: no extra buttons or text): "Code all matching" while
 * nothing is ticked; once rows are ticked, "n selected" with Merge, Bulk code and Clear selection. Buttons at the size
 * of the card's title (`sm`), never wrapping.
 */
export function SelectionToolbar({ hub }: { hub: EventHubState }) {
  const count = hub.selectedEvents.length;
  return (
    <div className="flex flex-wrap items-center gap-2 [&_button]:whitespace-nowrap" role="toolbar" aria-label="Selection actions">
      {count > 0 ? (
        <TickedActions hub={hub} count={count} />
      ) : (
        <Button size="sm" variant="secondary" onClick={() => hub.openDialog({ kind: 'select-all' })} data-testid="code-all-matching">
          Code all matching
        </Button>
      )}
    </div>
  );
}
