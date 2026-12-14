import { Link, useLocation, useParams } from 'react-router-dom';
import type { ProfileView } from '@/api/v2/types/profiles';
import { Button } from '@/features/ux-kit/controls/button';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { ShiftsRatesSubLayout } from '../components/shifts-rates-layout';
import { usePlanningRefs } from '../hooks/use-planning-refs';
import { useProfile } from '../hooks/use-profile-reads';
import { useProfilesBack } from '../hooks/use-profiles-back';
import { ProfileEditor, type ProfileEditorProps } from './profile-editor';
import { NotDraftNotice } from './profile-form-band';
import { profileName } from '../model/profile-name';

/** The saved profile's page, the list address kept (`?back=`). */
const profilePath = (search: string) => (saved: ProfileView) => `/planning/profiles/${saved.id}${search}`;

/** `/planning/profiles/new` (owner 14 Dec 2026): "Shifts & rates › New profile", a step form; Cancel returns to the list as it was left. */
export function NewProfilePage() {
  const refs = usePlanningRefs();
  const { search } = useLocation();
  const back = useProfilesBack();
  return (
    <ShiftsRatesSubLayout parentTo={back.to} title="New profile">
      <ProfileEditor profile={null} refs={refs} cancelTo={back.to} profileTo={profilePath(search)} />
    </ShiftsRatesSubLayout>
  );
}

/** A draft's step form; any other version shows why it is not edited. */
function EditBody(props: ProfileEditorProps & { profile: ProfileView }) {
  if (props.profile.state !== 'draft') return <NotDraftNotice profile={props.profile} />;
  return <ProfileEditor key={props.profile.id} {...props} />;
}

/**
 * `/planning/profiles/:profileId/edit` (owner 14 Dec 2026): "Shifts & rates › Edit <unit × product>", the draft's step
 * form, or the notice in place of the form for a version that is not a draft ("Profile" top right). The list address
 * stays in `?back=`.
 */
export function EditProfilePage() {
  const { profileId = null } = useParams();
  const { search } = useLocation();
  const refs = usePlanningRefs();
  const profile = useProfile(profileId);
  const list = useProfilesBack();
  const back = profileId ? `/planning/profiles/${profileId}${search}` : list.to;
  const state = dataStateOf(profile);
  const shown = profile.data;
  const draft = shown?.state === 'draft';
  const exit = shown && !draft && (
    <Button asChild variant="secondary" data-testid="profile-exit">
      <Link to={back}>Profile</Link>
    </Button>
  );
  return (
    <ShiftsRatesSubLayout parentTo={list.to} title={shown ? `Edit ${profileName(shown, refs)} · version ${shown.version}` : 'Edit draft'} actions={exit || undefined}>
      {state === 'ready' && shown ? (
        <EditBody profile={shown} refs={refs} cancelTo={back} profileTo={profilePath(search)} />
      ) : (
        <DataState state={state} error={profile.error} onRetry={() => void profile.refetch()} />
      )}
    </ShiftsRatesSubLayout>
  );
}
