import { Button } from '@/features/ux-kit/controls/button';
import { useProfileRates } from '@/api/v2/queries/profiles';
import { flattenPages } from '@/api/v2/queries/use-v2-list';
import type { ProfileView } from '@/api/v2/types/profiles';
import { WarningNote } from '@/features/ux-kit/report-look';
import { useVersionCommands, useVersionRights } from './use-version-commands';
import { lacksPlanningOrSustainedRate, NO_RATE_WARNING, retireInForceNote } from './version-actions-model';
import { VersionApprove } from './version-approve';
import { RetireButton } from './version-retire';

export interface ProfileVersionActionsProps {
  profile: ProfileView;
  timezone: string;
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

/**
 * The version card's head actions (page 53 ruling 12): "Edit draft" (outline, profile writers) and "Approve…" (primary,
 * profile approvers; asks first, with the supersede choice and any refusal inside), on a draft only.
 */
export function ProfileHeadActions({ profile, timezone, onEdit }: ProfileVersionActionsProps & { onEdit: () => void }) {
  const { canWrite, canApprove, access } = useVersionRights('profiles', profile.createdBy);
  const commands = useVersionCommands('profiles', profile.id);
  const noRateWarning = useNoRateWarning(profile.id, profile.state === 'draft' && canApprove);
  if (profile.state !== 'draft' || (!canWrite && !canApprove)) return null;
  return (
    <span className="inline-flex flex-wrap items-center gap-2" data-testid="profile-actions">
      {canWrite && (
        <Button size="sm" variant="outline" onClick={onEdit} data-testid="profile-edit">
          Edit draft
        </Button>
      )}
      {canApprove && (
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
        />
      )}
    </span>
  );
}

/**
 * The version card's foot (page 53 ruling 12): "Retire…" apart, in the outline look as in the tables (UI review 55.6),
 * for profile approvers, warning when the version is in force (53.3); a retired version reads "Retired: kept as
 * history." there.
 */
export function ProfileRetireFoot({ profile, timezone }: ProfileVersionActionsProps) {
  const { canApprove } = useVersionRights('profiles', profile.createdBy);
  const commands = useVersionCommands('profiles', profile.id);
  if (profile.state === 'retired') {
    return (
      <p className="border-t pt-3 text-sm text-muted-foreground" data-testid="profile-retire-foot">
        Retired: kept as history.
      </p>
    );
  }
  if (!canApprove) return null;
  return (
    <div className="flex justify-end border-t pt-3" data-testid="profile-retire-foot">
      <RetireButton
        resource="profiles"
        disabled={commands.busy}
        feedback={commands.retireFeedback}
        timezone={timezone}
        onOpen={commands.clearRefusals}
        onConfirm={commands.retire}
        inForceNote={profile.inForce === true ? retireInForceNote('profiles') : undefined}
      />
    </div>
  );
}
