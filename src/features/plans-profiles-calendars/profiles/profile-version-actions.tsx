import { Button } from '@/features/ux-kit/controls/button';
import { useProfileRates } from '@/api/v2/queries/profiles';
import { flattenPages } from '@/api/v2/queries/use-v2-list';
import type { ProfileView } from '@/api/v2/types/profiles';
import { WarningNote } from '@/features/ux-kit/report-look';
import { useVersionCommands, useVersionRights } from './use-version-commands';
import { lacksPlanningOrSustainedRate, NO_RATE_WARNING, retireInForceNote } from './version-actions-model';
import { VersionApprove } from './version-approve';
import { RetireButton } from './version-retire';

export interface ProfilePageActionsProps {
  profile: ProfileView;
  timezone: string;
  onEdit: () => void;
}

/** B6: the approval dialog warns when the draft has no planning or sustained rate (the server refuses it then) */
function useNoRateWarning(profileId: string, enabled: boolean) {
  const rates = useProfileRates(enabled ? profileId : null);
  if (!enabled || !rates.isSuccess || !lacksPlanningOrSustainedRate(flattenPages(rates.data?.pages))) return undefined;
  return (
    <WarningNote lead="No rates yet:" testId="profile-no-rate-warning">
      {NO_RATE_WARNING}
    </WarningNote>
  );
}

/** A retired version has no actions; otherwise approvers retire (and approve drafts), writers edit drafts. */
const hasPageActions = (profile: ProfileView, canApprove: boolean, canWrite: boolean) =>
  profile.state !== 'retired' && (canApprove || (profile.state === 'draft' && canWrite));

/**
 * The profile page's actions top right (owner 14 Dec 2026): "Retire…" (grey, profile approvers, warning when the version
 * is in force, 53.3), on a draft "Approve…" (grey, profile approvers; asks first, with the supersede choice, the no-rate
 * warning and any refusal inside) and "Edit draft" (primary, profile writers). A retired version has none: its badge says it.
 */
export function ProfilePageActions({ profile, timezone, onEdit }: ProfilePageActionsProps) {
  const { canWrite, canApprove, access } = useVersionRights('profiles', profile.createdBy);
  const commands = useVersionCommands('profiles', profile.id);
  const draft = profile.state === 'draft';
  const noRateWarning = useNoRateWarning(profile.id, draft && canApprove);
  if (!hasPageActions(profile, canApprove, canWrite)) return null;
  return (
    <span className="inline-flex flex-wrap items-center gap-2" data-testid="profile-actions">
      {canApprove && (
        <RetireButton
          resource="profiles"
          disabled={commands.busy}
          feedback={commands.retireFeedback}
          timezone={timezone}
          onOpen={commands.clearRefusals}
          onConfirm={commands.retire}
          inForceNote={profile.inForce === true ? retireInForceNote('profiles') : undefined}
          inHeader
        />
      )}
      {draft && canApprove && (
        <VersionApprove
          resource="profiles"
          version={profile.version}
          access={access}
          busy={commands.busy}
          supersede={commands.supersede}
          feedback={commands.approveFeedback}
          timezone={timezone}
          confirm
          onApprove={commands.approve}
          onOpen={commands.clearRefusals}
          warning={noRateWarning}
          inHeader
        />
      )}
      {draft && canWrite && (
        <Button onClick={onEdit} data-testid="profile-edit">
          Edit draft
        </Button>
      )}
    </span>
  );
}
