import { Button } from '@/features/ux-kit/controls/button';
import { ConfirmDialog } from '@/features/ux-kit/confirm-dialog';

/**
 * The form's page actions, top right (ruling 21 on the P01 header): "Keep draft and close" leaves with the draft kept,
 * Discard asks first and removes the draft. Save is the last step's primary button.
 */
export function EventFormActions({ onKeepDraft, onDiscard }: { onKeepDraft: () => void; onDiscard: () => void }) {
  return (
    <>
      <Button type="button" variant="secondary" onClick={onKeepDraft}>
        Keep draft and close
      </Button>
      <ConfirmDialog
        trigger={
          <Button type="button" variant="secondary">
            Discard
          </Button>
        }
        title="Discard your changes?"
        description="The unsaved changes of this form are removed from this browser."
        confirmLabel="Discard changes"
        destructive
        onConfirm={onDiscard}
      />
    </>
  );
}
