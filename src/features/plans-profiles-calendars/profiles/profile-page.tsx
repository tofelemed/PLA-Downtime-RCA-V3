import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import type { ProfileView } from '@/api/v2/types/profiles';
import { PageBand } from '@/features/ux-kit/band';
import { BandReadOnlyField } from '@/features/ux-kit/band/band-read-only-field';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { ExitGlyph } from '@/features/ux-kit/exit-glyph';
import { Page, PageHeader, useDocumentTitle } from '@/features/ux-kit/page-layout';
import { ProfilesAreaTabs } from '../components/profiles-area-tabs';
import { usePlanningRefs, type PlanningRefs } from '../hooks/use-planning-refs';
import { useProfile } from '../hooks/use-profile-reads';
import { useProfilesBack } from '../hooks/use-profiles-back';
import { ProfileDetail } from './profile-detail';
import { operatingModeLabel } from '../model/plan-labels';

const EXIT = 'text-sm font-medium text-primary hover:underline';

/** "HDPE Extruder 1 × HDPE grade A". */
const profileName = (p: ProfileView, refs: PlanningRefs) => `${refs.unitName(p.unitId)} × ${refs.productName(p.productId)}`;

/** The profile band (page 53 ruling 11): the profile once, then "All profiles ↗" (the list as left) at the end. */
function ProfileBand({ profile, refs, listTo }: { profile: ProfileView | undefined; refs: PlanningRefs; listTo: string }) {
  const name = profile ? `${profileName(profile, refs)} · ${operatingModeLabel(profile.operatingMode)} · Version\u00a0${profile.version}` : 'Profile';
  const end = (
    <Link to={listTo} className={EXIT} data-testid="profile-list-exit">
      All profiles
      <ExitGlyph />
    </Link>
  );
  return (
    <PageBand label="Profile" summary={name} end={end} testId="profile-band">
      {profile && <BandReadOnlyField label="Profile">{name}</BandReadOnlyField>}
    </PageBand>
  );
}

/**
 * `/planning/profiles/:profileId` (page 53 rulings 11–14): eyebrow "Configuration" and "Profile", the area's tab row,
 * the band, then the version card and the rate and valuation rate cards. "All profiles" returns to the list as it was
 * left (`?back=`, kept on the edit page too).
 */
export function ProfilePage() {
  const { profileId = null } = useParams();
  const { search } = useLocation();
  const navigate = useNavigate();
  const profile = useProfile(profileId);
  const refs = usePlanningRefs();
  const back = useProfilesBack();
  const state = dataStateOf(profile);
  const p = profile.data;
  useDocumentTitle(p ? `${profileName(p, refs)} · profile` : 'Configuration · Profile');
  return (
    <Page>
      <PageHeader eyebrow="Configuration" title="Profile" breadcrumbs={false} documentTitle={false} />
      <ProfilesAreaTabs current="profiles" unitId={back.unitId} />
      <ProfileBand profile={p} refs={refs} listTo={back.to} />
      {state === 'ready' && p ? (
        <ProfileDetail profile={p} refs={refs} onEdit={() => navigate(`/planning/profiles/${p.id}/edit${search}`)} />
      ) : (
        <DataState state={state} error={profile.error} onRetry={() => void profile.refetch()} />
      )}
    </Page>
  );
}
