import { useId } from 'react';
import { Button } from '@/features/ux-kit/controls/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import type { EventHubState } from '../hooks/use-event-hub-state';

const NOTHING_TICKED = 'Tick events to merge or code them.';
const MERGE_NEEDS_TWO = 'Merge: tick two or more events of the same unit.';
const LOSS_DAY_NOT_MERGED = 'A production loss day cannot be merged.';

/** Why Merge (and, with nothing ticked, Bulk code) is disabled, in one line beside them; none when both are offered. */
function disabledReason(count: number, hub: EventHubState): string | null {
  if (count === 0) return NOTHING_TICKED;
  if (hub.canMerge) return null;
  return hub.hasProductionLoss ? LOSS_DAY_NOT_MERGED : MERGE_NEEDS_TWO;
}

/**
 * Selection actions of the event list (page 29 ruling 12): "n selected" once something is ticked, Merge, Bulk code, the
 * reason beside them while one is disabled, Code all matching and Clear selection (buttons never wrap).
 */
export function SelectionToolbar({ hub }: { hub: EventHubState }) {
  const { number } = useNumberFormat();
  const reasonId = useId();
  const count = hub.selectedEvents.length;
  const reason = disabledReason(count, hub);
  return (
    <div className="flex flex-wrap items-center gap-2 [&_button]:whitespace-nowrap" role="toolbar" aria-label="Selection actions">
      {count > 0 && (
        <span className="whitespace-nowrap text-sm text-muted-foreground" data-testid="selection-count">
          {number(count)} selected
        </span>
      )}
      <Tooltip>
        <TooltipTrigger asChild>
          <span tabIndex={hub.canMerge ? undefined : 0}>
            <Button size="sm" variant="outline" disabled={!hub.canMerge} aria-describedby={hub.canMerge ? undefined : reasonId} onClick={() => hub.openDialog({ kind: 'merge' })}>
              Merge
            </Button>
          </span>
        </TooltipTrigger>
        {!hub.canMerge && <TooltipContent>{hub.hasProductionLoss ? LOSS_DAY_NOT_MERGED : MERGE_NEEDS_TWO}</TooltipContent>}
      </Tooltip>
      <Button size="sm" variant="outline" disabled={count === 0} aria-describedby={count === 0 ? reasonId : undefined} onClick={() => hub.openDialog({ kind: 'bulk' })}>
        Bulk code
      </Button>
      {reason && (
        <span id={reasonId} className="text-xs text-muted-foreground" data-testid="selection-reason">
          {reason}
        </span>
      )}
      <Button size="sm" variant="ghost" onClick={() => hub.openDialog({ kind: 'select-all' })} data-testid="code-all-matching">
        Code all matching…
      </Button>
      {count > 0 && (
        <Button size="sm" variant="ghost" onClick={hub.clearSelection}>
          Clear selection
        </Button>
      )}
    </div>
  );
}
