import { Link } from 'react-router-dom';
import type { ProfileView } from '@/api/v2/types/profiles';
import { PageBand } from '@/features/ux-kit/band';
import { BandReadOnlyField } from '@/features/ux-kit/band/band-read-only-field';
import { ExitGlyph } from '@/features/ux-kit/exit-glyph';
import { labelOf, VERSION_STATE_LABELS } from '@/features/ux-kit/labels';
import { WarningNote } from '@/features/ux-kit/report-look';
import type { PlanningRefs } from '../hooks/use-planning-refs';
import { operatingModeLabel } from '../model/plan-labels';

const MAIN_EXIT = 'rounded-md border border-border-strong px-3 py-1.5 text-sm font-medium text-primary hover:bg-surface-hover';

export interface ProfileFormBandProps {
  profile: ProfileView;
  refs: PlanningRefs;
  /** "Profile ↗" at the far end, only while the form is not on screen (the not-a-draft notice) */
  exitTo: string | null;
}

/**
 * The edit form's read-only band (page 53 ruling 16, P18): the profile, its operating mode and "Version 2 · Draft",
 * each stated once; unit, product and operating mode never change on a draft, so they leave the form.
 */
export function ProfileFormBand({ profile, refs, exitTo }: ProfileFormBandProps) {
  const end = exitTo ? (
    <Link to={exitTo} className={MAIN_EXIT} data-testid="profile-exit">
      Profile
      <ExitGlyph />
    </Link>
  ) : undefined;
  return (
    <PageBand label="Profile" end={end} testId="profile-form-band">
      <BandReadOnlyField label="Profile">{`${refs.unitName(profile.unitId)} × ${refs.productName(profile.productId)}`}</BandReadOnlyField>
      <BandReadOnlyField label="Operating mode">{operatingModeLabel(profile.operatingMode)}</BandReadOnlyField>
      <BandReadOnlyField label="Version">{`Version\u00a0${profile.version} · ${labelOf(VERSION_STATE_LABELS, profile.state)}`}</BandReadOnlyField>
    </PageBand>
  );
}

/**
 * The edit address of a version that is not a draft (page 53 ruling 17, as page 35 Ask 35.1 (b) for plans): the notice
 * in place of the form.
 */
export function NotDraftNotice({ profile }: { profile: ProfileView }) {
  const state = labelOf(VERSION_STATE_LABELS, profile.state).toLowerCase();
  return (
    <WarningNote lead={`Version ${profile.version} is ${state}:`} testId="profile-not-draft">
      {state} versions never change. A change is a new profile version with the same unit, product and operating mode.
    </WarningNote>
  );
}
