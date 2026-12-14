import { useState } from 'react';
import { Button } from '@/features/ux-kit/controls/button';
import { DialogShell } from '@/features/ux-kit/controls/dialog-shell';
import { DisabledReason } from '@/features/ux-kit/disabled-reason';
import { FriendlyErrorAlert } from '@/features/ux-kit/errors/friendly-error-alert';
import { ChoiceSelectField } from '../plant-equipment/form-fields';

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
  /** what moves with the item, on the field's hover ("Its sub-causes move with it." / "Its sub-nodes move with it.") */
  hint?: string;
}

/**
 * "Move under…" (owner 14 Dec 2026, the shared dialog): a new parent (or the top level) for a node and its subtree;
 * keyboard instead of drag. A refused move stays open and says why, so another parent can be picked.
 */
export function MoveNodeDialog({ name, targets, currentParentId, onMove, onClose, hint = 'Its sub-items move with it.' }: MoveNodeDialogProps) {
  const [parent, setParent] = useState(currentParentId ?? TOP);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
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
  const footer = (
    <>
      <DisabledReason id="move-reason" reason={unchanged ? 'Choose another place first.' : null} />
      <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
      <Button type="button" disabled={busy || unchanged} aria-describedby={unchanged ? 'move-reason' : undefined} onClick={() => void move()}>
        Move
      </Button>
    </>
  );
  const options = [{ value: TOP, label: 'Top level' }, ...targets.map((target) => ({ value: target.id, label: target.label }))];
  return (
    <DialogShell open onOpenChange={(open) => !open && onClose()} title={`Move ${name}`} footer={footer} testId="move-node-dialog">
      <div className="space-y-3">
        <ChoiceSelectField id="move-parent" label="Move under" value={parent} onChange={setParent} options={options} hint={hint} widthClass="w-80" />
        {error !== null && <FriendlyErrorAlert error={error} title={`Could not move ${name}`} />}
      </div>
    </DialogShell>
  );
}
