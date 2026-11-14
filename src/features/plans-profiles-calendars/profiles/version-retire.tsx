import { Button } from '@/components/ui/button';
import type { VersionResource } from '@/api/v2/queries/profile-commands';
import { ConfirmDialog } from '@/features/ux-kit/confirm-dialog';
import type { SaveFeedback } from '@/features/ux-kit/save-result';
import { SaveRefusalAlert } from '../components/save-refusal-alert';
import { VERSION_NOUN } from './version-actions-model';

export interface RetireButtonProps {
  resource: VersionResource;
  disabled: boolean;
  feedback: SaveFeedback;
  timezone: string;
  onOpen: () => void;
  onConfirm: () => Promise<unknown>;
  /** opt-in (page 53 ruling 12): "Retire…" in the destructive look, for a card foot where it stands apart */
  apart?: boolean;
}

/** Retire behind a confirmation; a refusal shows inside the dialog, which stays open. */
export function RetireButton({ resource, disabled, feedback, timezone, onOpen, onConfirm, apart = false }: RetireButtonProps) {
  return (
    <ConfirmDialog
      trigger={
        <Button size="sm" variant={apart ? 'destructive' : 'ghost'} disabled={disabled}>
          {apart ? 'Retire…' : 'Retire'}
        </Button>
      }
      title={`Retire this ${VERSION_NOUN[resource]}?`}
      description="It stays in the history and in the figures already calculated with it, but new plans and calculations cannot use it. This cannot be undone."
      confirmLabel={`Retire ${VERSION_NOUN[resource]}`}
      destructive
      onOpenChange={(open) => open && onOpen()}
      onConfirm={onConfirm}
    >
      <SaveRefusalAlert error={feedback.failure} timezone={timezone} />
    </ConfirmDialog>
  );
}
