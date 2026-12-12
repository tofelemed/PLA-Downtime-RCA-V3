import { useState } from 'react';
import { Button } from '@/features/ux-kit/controls/button';
import { useDeleteRotation } from '@/api/v2/queries/calendars';
import type { CrewRotationView } from '@/api/v2/types/calendars';
import { ConfirmDialog } from '@/features/ux-kit/confirm-dialog';
import { useSaveFeedback } from '@/features/ux-kit/save-result';
import { SaveRefusalAlert } from '../components/save-refusal-alert';
import { RotationEditDialog } from './rotation-edit-dialog';

export interface RotationRowActionsProps {
  rotation: CrewRotationView;
  timezone: string;
}

/**
 * Row actions of a crew rotation for calendar writers (7.2b): a started rotation offers "Change end date" only;
 * one that has not started offers "Edit" and "Delete". `started` comes from the server.
 */
export function RotationRowActions({ rotation, timezone }: RotationRowActionsProps) {
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const remove = useDeleteRotation();
  const feedback = useSaveFeedback();
  const confirmDelete = () => feedback.run(() => remove.submit({ id: rotation.id }), 'Rotation deleted');
  return (
    <div className="flex justify-end gap-2" data-testid="rotation-actions">
      <Button type="button" size="sm" variant="outline" className="whitespace-nowrap" onClick={() => setEditing(true)} data-testid="rotation-edit">
        {rotation.started ? 'Change end date' : 'Edit'}
      </Button>
      {!rotation.started && (
        <Button type="button" size="sm" variant="ghost" onClick={() => setConfirming(true)} data-testid="rotation-delete">
          Delete
        </Button>
      )}
      {editing && <RotationEditDialog rotation={rotation} timezone={timezone} onClose={() => setEditing(false)} />}
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title="Delete this rotation?"
        description="It has not started yet, so no shift has used it. Future shifts lose this crew."
        confirmLabel="Delete rotation"
        destructive
        busy={remove.isPending}
        onConfirm={confirmDelete}
      >
        <SaveRefusalAlert error={feedback.failure} timezone={timezone} />
      </ConfirmDialog>
    </div>
  );
}
