import type { RcaActionView } from '@/api/v2/types/rca';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Button } from '@/features/ux-kit/controls/button';
import type { ActionAccess } from '../../model/action-access';
import type { ActionStatus } from '../../model/action-queue-filters';

export interface StatusMove {
  status: ActionStatus;
  label: string;
}

/**
 * The status moves the row's select offered, as menu entries (P03 D9): open ↔ in progress for writers and the owner,
 * Reopen a done or cancelled action and Cancel action… (asks why) for RCA writers. Done is "Mark done" in the header.
 */
export function statusMovesOf(action: Pick<RcaActionView, 'status'>, access: ActionAccess, canWriteRca: boolean): StatusMove[] {
  const moves: StatusMove[] = [];
  if (action.status === 'open' && (access.canWork || canWriteRca)) moves.push({ status: 'in_progress', label: 'Mark in progress' });
  if (action.status === 'in_progress' && (access.canWork || canWriteRca)) moves.push({ status: 'open', label: 'Set back to open' });
  if ((action.status === 'done' || action.status === 'cancelled') && canWriteRca) moves.push({ status: 'open', label: 'Reopen' });
  if (action.status !== 'cancelled' && canWriteRca) moves.push({ status: 'cancelled', label: 'Cancel action…' });
  return moves;
}

/** "More" in the action page header: the status moves; nothing when the user has none. */
export function ActionMoreMenu({ moves, onMove, busy }: { moves: readonly StatusMove[]; onMove: (status: ActionStatus) => void; busy: boolean }) {
  if (moves.length === 0) return null;
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button variant="secondary" disabled={busy} data-testid="action-more">
          More
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {moves.map((move) => (
          <DropdownMenuItem key={move.status} data-testid={`action-move-${move.status}`} onSelect={() => onMove(move.status)}>
            {move.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
