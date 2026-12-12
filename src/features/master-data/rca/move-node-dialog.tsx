import { useRef, useState } from 'react';
import { Button } from '@/features/ux-kit/controls/button';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DisabledReason } from '@/features/ux-kit/disabled-reason';
import { focusFirstField } from '@/features/ux-kit/focus-first-field';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/features/ux-kit/controls/select';
import { FriendlyErrorAlert } from '@/features/ux-kit/errors/friendly-error-alert';

const TOP = '__top__';

export interface MoveTarget {
  id: string;
  label: string;
}

export interface MoveNodeDialogProps {
  /** name of what is moved, e.g. "Seal failure" */
  name: string;
  /** possible new parents (the item's own subtree already left out) */
  targets: readonly MoveTarget[];
  currentParentId: string | null;
  onMove: (parentId: string | null) => void | Promise<unknown>;
  onClose: () => void;
  /** the field's hint: what moves with the item ("Its sub-causes move with it." / "Its sub-nodes move with it.") */
  hint?: string;
}

/**
 * "Move under…": a new parent (or the top level) for a node and its subtree; keyboard instead of drag.
 * A refused move stays open and says why (in plain language) so the user can pick another parent.
 */
export function MoveNodeDialog({ name, targets, currentParentId, onMove, onClose, hint = 'Its sub-items move with it.' }: MoveNodeDialogProps) {
  const [parent, setParent] = useState(currentParentId ?? TOP);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const body = useRef<HTMLDivElement>(null);
  const unchanged = parent === (currentParentId ?? TOP);
  const move = async () => {
    setBusy(true);
    setError(null);
    try {
      await onMove(parent === TOP ? null : parent);
      onClose();
    } catch (failure) {
      setError(failure);
      setBusy(false);
    }
  };
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[85vh] overflow-y-auto" aria-describedby={undefined} onOpenAutoFocus={(event) => focusFirstField(body.current, event)}>
        <DialogHeader>
          <DialogTitle>Move {name}</DialogTitle>
        </DialogHeader>
        <div ref={body} className="space-y-1.5">
          <Label htmlFor="move-parent">Move under</Label>
          <Select value={parent} onValueChange={setParent}>
            <SelectTrigger id="move-parent" aria-describedby="move-parent-hint">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={TOP}>Top level</SelectItem>
              {targets.map((target) => (
                <SelectItem key={target.id} value={target.id}>
                  {target.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p id="move-parent-hint" className="text-xs text-muted-foreground">
            {hint}
          </p>
        </div>
        {error !== null && <FriendlyErrorAlert error={error} title={`Could not move ${name}`} />}
        <DisabledReason id="move-reason" reason={unchanged ? 'Choose another place first.' : null} />
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button disabled={busy || unchanged} aria-describedby={unchanged ? 'move-reason' : undefined} onClick={() => void move()}>
            Move
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
