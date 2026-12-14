import { Button } from '@/features/ux-kit/controls/button';
import type { VersionResource } from '@/api/v2/queries/profile-commands';
import { ConfirmDialog } from '@/features/ux-kit/confirm-dialog';
import { WarningNote } from '@/features/ux-kit/report-look/warning-note';
import type { SaveFeedback } from '@/features/ux-kit/save-result';
import { SaveRefusalAlert } from '../components/save-refusal-alert';
import { IN_FORCE_LEAD, VERSION_NOUN } from './version-actions-model';

export interface RetireButtonProps {
  resource: VersionResource;
  disabled: boolean;
  feedback: SaveFeedback;
  timezone: string;
  onOpen: () => void;
  onConfirm: () => Promise<unknown>;
  /**
   * opt-in (UI review 53.3): the version is the one in force, and this says what retiring it leaves behind
   * (`retireInForceNote`); the confirmation then warns "This is the version in force: …"
   */
  inForceNote?: string;
  /** opt-in (owner 14 Dec 2026): the page header's 32 px button instead of the table row's 28 px one */
  inHeader?: boolean;
}

/**
 * "Retire…" behind a confirmation, in the outline look in every table and at a card foot alike (UI review 53.2, 55.6:
 * one look for Retire in Configuration; the confirmation keeps its destructive button). A refusal shows inside the
 * dialog, which stays open.
 */
export function RetireButton({ resource, disabled, feedback, timezone, onOpen, onConfirm, inForceNote, inHeader = false }: RetireButtonProps) {
  return (
    <ConfirmDialog
      trigger={
        <Button size={inHeader ? 'default' : 'sm'} variant="outline" data-variant="outline" disabled={disabled}>
          Retire…
        </Button>
      }
      title={`Retire this ${VERSION_NOUN[resource]}?`}
      description="It stays in the history and in the figures already calculated with it, but new plans and calculations cannot use it. This cannot be undone."
      confirmLabel={`Retire ${VERSION_NOUN[resource]}`}
      destructive
      onOpenChange={(open) => open && onOpen()}
      onConfirm={onConfirm}
    >
      {inForceNote && (
        <WarningNote lead={IN_FORCE_LEAD} testId="retire-in-force">
          {inForceNote}
        </WarningNote>
      )}
      <SaveRefusalAlert error={feedback.failure} timezone={timezone} />
    </ConfirmDialog>
  );
}
