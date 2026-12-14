import type { ProfileView } from '@/api/v2/types/profiles';
import { labelOf, VERSION_STATE_LABELS } from '@/features/ux-kit/labels';
import { WarningNote } from '@/features/ux-kit/report-look';

/**
 * The edit address of a version that is not a draft (page 53 ruling 17, as page 35 Ask 35.1 (b) for plans): the notice
 * in place of the form; "Profile" top right leads back to the version.
 */
export function NotDraftNotice({ profile }: { profile: ProfileView }) {
  const state = labelOf(VERSION_STATE_LABELS, profile.state).toLowerCase();
  return (
    <WarningNote lead={`Version ${profile.version} is ${state}:`} testId="profile-not-draft">
      {state} versions never change. A change is a new profile version with the same unit, product and operating mode.
    </WarningNote>
  );
}
