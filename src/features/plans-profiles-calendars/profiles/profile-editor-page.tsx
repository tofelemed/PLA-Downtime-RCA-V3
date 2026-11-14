import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { Page, PageHeader } from '@/features/ux-kit/page-layout';
import { ProfilesAreaTabs } from '../components/profiles-area-tabs';
import { usePlanningRefs } from '../hooks/use-planning-refs';
import { useProfile } from '../hooks/use-profile-reads';
import { useProfilesBack } from '../hooks/use-profiles-back';
import { ProfileEditor } from './profile-editor';
import { NotDraftNotice, ProfileFormBand } from './profile-form-band';

/** `/planning/profiles/new` (page 53 ruling 16): eyebrow and "New profile"; Cancel returns to the list as it was left. */
export function NewProfilePage() {
  const refs = usePlanningRefs();
  const navigate = useNavigate();
  const { search } = useLocation();
  const back = useProfilesBack();
  return (
    <Page>
      <PageHeader eyebrow="Configuration" title="New profile" breadcrumbs={false} />
      <ProfilesAreaTabs current="profiles" unitId={back.unitId} />
      <ProfileEditor profile={null} refs={refs} cancelTo={back.to} onSaved={(saved) => navigate(`/planning/profiles/${saved.id}${search}`)} />
    </Page>
  );
}

/**
 * `/planning/profiles/:profileId/edit` (page 53 rulings 16, 17): eyebrow and "Edit draft", the read-only band, then the
 * Details form for a draft, or the notice in place of the form for a version that is not a draft ("Profile ↗" at the
 * band's end). The list address stays in `?back=`.
 */
export function EditProfilePage() {
  const { profileId = null } = useParams();
  const { search } = useLocation();
  const navigate = useNavigate();
  const refs = usePlanningRefs();
  const profile = useProfile(profileId);
  const list = useProfilesBack();
  const back = profileId ? `/planning/profiles/${profileId}${search}` : list.to;
  const state = dataStateOf(profile);
  const shown = profile.data;
  const draft = shown?.state === 'draft';
  return (
    <Page>
      <PageHeader eyebrow="Configuration" title="Edit draft" breadcrumbs={false} />
      <ProfilesAreaTabs current="profiles" unitId={list.unitId} />
      {state === 'ready' && shown ? (
        <>
          <ProfileFormBand profile={shown} refs={refs} exitTo={draft ? null : back} />
          {draft ? (
            <ProfileEditor key={`${shown.id}-${shown.rowVersion}`} profile={shown} refs={refs} cancelTo={back} onSaved={(saved) => navigate(`/planning/profiles/${saved.id}${search}`)} />
          ) : (
            <NotDraftNotice profile={shown} />
          )}
        </>
      ) : (
        <DataState state={state} error={profile.error} onRetry={() => void profile.refetch()} />
      )}
    </Page>
  );
}
