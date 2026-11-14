import { useLocation, useNavigate, useParams } from 'react-router-dom';
import type { ProfileView } from '@/api/v2/types/profiles';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { Page, PageHeader, useDocumentTitle } from '@/features/ux-kit/page-layout';
import { ProfilesAreaTabs } from '../components/profiles-area-tabs';
import { usePlanningRefs, type PlanningRefs } from '../hooks/use-planning-refs';
import { useProfile } from '../hooks/use-profile-reads';
import { useProfilesBack } from '../hooks/use-profiles-back';
import { ProfileBand } from './profile-band';
import { ProfileDetail } from './profile-detail';

/** "HDPE Extruder 1 × HDPE grade A". */
const profileName = (p: ProfileView, refs: PlanningRefs) => `${refs.unitName(p.unitId)} × ${refs.productName(p.productId)}`;

/**
 * `/planning/profiles/:profileId` (page 53 rulings 11–14): eyebrow "Configuration" and "Profile", the area's tab row,
 * the band (the profile selector, "All profiles ↗"), then the version card and the rate and valuation rate cards. "All
 * profiles" returns to the list as it was left (`?back=`, kept on the edit page and when another profile is chosen).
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
      <ProfileBand profileId={profileId} profile={p} refs={refs} listTo={back.to} />
      {state === 'ready' && p ? (
        <ProfileDetail profile={p} refs={refs} onEdit={() => navigate(`/planning/profiles/${p.id}/edit${search}`)} />
      ) : (
        <DataState state={state} error={profile.error} onRetry={() => void profile.refetch()} />
      )}
    </Page>
  );
}
