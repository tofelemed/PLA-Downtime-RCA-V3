import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { VersionStateBadge } from '@/features/ux-kit/version-state-badge';
import { ShiftsRatesSubLayout } from '../components/shifts-rates-layout';
import { usePlanningRefs } from '../hooks/use-planning-refs';
import { useProfile } from '../hooks/use-profile-reads';
import { useProfilesBack } from '../hooks/use-profiles-back';
import { ProfileDetail } from './profile-detail';
import { ProfilePageActions } from './profile-version-actions';
import { profileName } from '../model/profile-name';

/**
 * `/planning/profiles/:profileId` (owner 14 Dec 2026): "Shifts & rates › <unit × product>", the parent opening the list
 * as it was left (`?back=`, kept on the edit page); the version's state beside the title, its actions top right; then the
 * version card and the rate and valuation rate cards.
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
  return (
    <ShiftsRatesSubLayout
      parentTo={back.to}
      title={p ? profileName(p, refs) : 'Profile'}
      titleAside={p ? <VersionStateBadge state={p.state} inForce={p.inForce === true} /> : undefined}
      tabTitle={p ? `${profileName(p, refs)} · profile` : 'Configuration · Profile'}
      actions={p ? <ProfilePageActions profile={p} timezone={refs.timezone} onEdit={() => navigate(`/planning/profiles/${p.id}/edit${search}`)} /> : undefined}
    >
      {state === 'ready' && p ? <ProfileDetail profile={p} refs={refs} /> : <DataState state={state} error={profile.error} onRetry={() => void profile.refetch()} />}
    </ShiftsRatesSubLayout>
  );
}
