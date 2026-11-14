import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { useVersionTransition, type VersionResource } from '@/api/v2/queries/profile-commands';
import type { VersionState } from '@/api/v2/types/profiles';
import { approvalAccess } from '@/features/auth/approval-gate';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { useCurrentUserId } from '@/features/auth/use-current-user-id';
import { ConfirmDialog } from '@/features/ux-kit/confirm-dialog';
import { useSaveFeedback, type SaveFeedback } from '@/features/ux-kit/save-result';
import { SaveRefusalAlert } from '../components/save-refusal-alert';
import { transitionToast, VERSION_NOUN } from './version-actions-model';
import { ReviewAndDecideLink, VersionApprove } from './version-approve';

export interface VersionActionsProps {
  resource: VersionResource;
  id: string;
  state: VersionState;
  timezone: string;
  /** shown for drafts only (approved versions are immutable: add a new version instead) */
  onEdit?: () => void;
  testId?: string;
  /** author of the version: only SuperAdmin may approve its own version */
  authorId?: string | null;
  /**
   * opt-in (page 48 Ask 48.2): the approval page that decides this draft. A draft then shows "Review and decide ↗"
   * there instead of Approve, the supersede tick and Retire; an approved version keeps Retire; a retired one nothing.
   */
  decideAt?: string;
  /** opt-in (page 53 ruling 10, pages 48, 51, 53): "Approve…" asks first, with the supersede choice and any refusal inside */
  confirmApprove?: boolean;
  /** the version number, named in the approve confirmation's title */
  version?: number;
}

interface RetireButtonProps {
  resource: VersionResource;
  disabled: boolean;
  feedback: SaveFeedback;
  timezone: string;
  onOpen: () => void;
  onConfirm: () => Promise<unknown>;
}

/** Retire behind a confirmation; a refusal shows inside the dialog, which stays open. */
function RetireButton({ resource, disabled, feedback, timezone, onOpen, onConfirm }: RetireButtonProps) {
  return (
    <ConfirmDialog
      trigger={
        <Button size="sm" variant="ghost" disabled={disabled}>
          Retire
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

/** Who may do what on this version: writers edit drafts, approvers approve and retire (finance's own for valuation rates). */
function useVersionRights(resource: VersionResource, authorId: string | null | undefined) {
  const capabilities = useCapabilities();
  // SME V1: valuation rates (margins, costs) are finance's; profiles and rates stay master data
  const finance = resource === 'valuation-rates';
  const canWrite = finance ? capabilities.canMaintainValuation : capabilities.canWriteProfiles;
  const canApprove = finance ? capabilities.canApproveValuation : capabilities.canApproveProfiles;
  const access = approvalAccess(canApprove, authorId, useCurrentUserId(), capabilities.isSuperAdmin);
  return { canWrite, canApprove, access };
}

/** The transition commands of one version, each with its own refusal (approve, retire) and the supersede choice. */
function useVersionCommands(resource: VersionResource, id: string) {
  const transition = useVersionTransition();
  const approveFeedback = useSaveFeedback();
  const retireFeedback = useSaveFeedback();
  const [supersede, setSupersede] = useState(false);
  const run = (action: 'approve' | 'retire') => transition.submit({ resource, id, action, supersede });
  return {
    busy: transition.isPending,
    approveFeedback,
    retireFeedback,
    supersede: { checked: supersede, onChange: setSupersede },
    approve: () => approveFeedback.run(() => run('approve'), transitionToast(resource, 'approve')),
    retire: () => retireFeedback.run(() => run('retire'), transitionToast(resource, 'retire')),
    clearRefusals: () => {
      approveFeedback.clearFailure();
      retireFeedback.clearFailure();
    },
  };
}

/**
 * Approve / retire of one version. The server decides who may and whether it overlaps an approved
 * version; "supersede" asks the server to close the one approved predecessor at this version's start.
 * Retiring asks for confirmation first, and approving too with `confirmApprove`. Success is a toast; a refusal
 * (with the conflicting versions of an overlap) shows once, where the action happened: an approve refusal next to
 * the buttons or inside its confirmation, a retire refusal inside the confirmation. With `decideAt` a draft is
 * decided on its approval page.
 */
export function VersionActions({ resource, id, state, timezone, onEdit, testId, authorId, decideAt, confirmApprove = false, version }: VersionActionsProps) {
  const { canWrite, canApprove, access } = useVersionRights(resource, authorId);
  const commands = useVersionCommands(resource, id);
  if (state === 'retired') return decideAt ? null : <span className="text-xs text-muted-foreground">Retired — kept as history</span>;
  const canEdit = state === 'draft' && Boolean(onEdit) && canWrite;
  if (!canApprove && !canEdit) return null;
  const draftDecidedElsewhere = state === 'draft' && Boolean(decideAt);
  return (
    <div className="space-y-2" data-testid={testId ?? 'version-actions'}>
      {!confirmApprove && <SaveRefusalAlert error={commands.approveFeedback.failure} timezone={timezone} />}
      <div className="flex flex-wrap items-center gap-2">
        {canEdit && (
          <Button size="sm" variant="outline" onClick={onEdit} data-testid="profile-edit">
            Edit draft
          </Button>
        )}
        {canApprove && draftDecidedElsewhere && decideAt && <ReviewAndDecideLink to={decideAt} />}
        {canApprove && state === 'draft' && !decideAt && (
          <VersionApprove
            resource={resource}
            version={version}
            access={access}
            busy={commands.busy}
            supersede={commands.supersede}
            feedback={commands.approveFeedback}
            timezone={timezone}
            confirm={confirmApprove}
            onApprove={commands.approve}
            onOpen={commands.clearRefusals}
          />
        )}
        {canApprove && !draftDecidedElsewhere && (
          <RetireButton resource={resource} disabled={commands.busy} feedback={commands.retireFeedback} timezone={timezone} onOpen={commands.clearRefusals} onConfirm={commands.retire} />
        )}
      </div>
    </div>
  );
}
