import type { ProfileView, RateView } from '@/api/v2/types/profiles';
import { StatusBadge } from '@/features/ux-kit/status-badge';

const TEXT = 'Profile not approved yet';
const TITLE = 'This rate is approved, but its profile version is still a draft: neither applies until the profile is approved.';

/** True for an approved rate on a profile version that is not approved (the server allows it; B6 relies on it). */
export function rateWaitsForProfile(rate: Pick<RateView, 'state'>, profile: Pick<ProfileView, 'state'>): boolean {
  return rate.state === 'approved' && profile.state !== 'approved';
}

/** "Profile not approved yet" beside an approved rate of a draft profile version (S3, owner 10 Dec 2026), else nothing. */
export function ProfileNotApprovedBadge({ rate, profile }: { rate: Pick<RateView, 'state'>; profile: Pick<ProfileView, 'state'> }) {
  if (!rateWaitsForProfile(rate, profile)) return null;
  return (
    <StatusBadge tone="warning" title={TITLE} data-testid="rate-profile-not-approved">
      {TEXT}
    </StatusBadge>
  );
}
