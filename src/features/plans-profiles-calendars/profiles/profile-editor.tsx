import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/features/ux-kit/controls/button';
import { useCreateProfile, usePatchProfile } from '@/api/v2/queries/profile-commands';
import type { ProfileView } from '@/api/v2/types/profiles';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { Section } from '@/features/ux-kit/page-layout';
import { useSaveFeedback } from '@/features/ux-kit/save-result';
import { hasUnsavedChanges, useUnsavedChangesGuard } from '@/features/ux-kit/use-unsaved-changes-guard';
import { SaveRefusalAlert } from '../components/save-refusal-alert';
import type { PlanningRefs } from '../hooks/use-planning-refs';
import { profileFormHelp } from '../model/profile-page-help';
import { emptyProfileForm, profileCreateBody, profileFormOf, profilePatchBody, validateProfileForm, type FieldErrors, type ProfileFormValues } from '../model/profile-form';
import { refusalOf } from '../model/refusal';
import { profileCreatedResult } from './profile-created-result';
import { ProfileKeyPart, RatesPart, ValidityPart, type ProfilePartProps } from './profile-form-parts';

export interface ProfileEditorProps {
  /** absent = create a draft */
  profile: ProfileView | null;
  refs: PlanningRefs;
  /** Cancel, and for a create the result dialog's "Back to Profiles & rates": the list as the user left it */
  cancelTo: string;
  /** after an edit, and when the result dialog of a create is dismissed: open the saved profile */
  onSaved: (profile: ProfileView) => void;
}

/**
 * Create a draft profile version or edit a draft (`If-Match`); approved versions are never edited. A create
 * ends in the result dialog (View profile · Add another · Back to Profiles & rates · Next), an edit in a
 * toast and the profile page; a refusal is the red alert at the top, input kept. The form is clean after a
 * save, so the dialog's links do not ask about unsaved changes.
 */
export function ProfileEditor({ profile, refs, cancelTo, onSaved }: ProfileEditorProps) {
  const [initial] = useState<ProfileFormValues>(() => (profile ? profileFormOf(profile, refs.timezone) : emptyProfileForm()));
  const [values, setValues] = useState<ProfileFormValues>(initial);
  const [baseline, setBaseline] = useState<ProfileFormValues>(initial);
  const [errors, setErrors] = useState<FieldErrors>({});
  const create = useCreateProfile();
  const patch = usePatchProfile();
  const feedback = useSaveFeedback();
  const capabilities = useCapabilities();
  const command = profile ? patch : create;
  useUnsavedChangesGuard(hasUnsavedChanges(values, baseline, [command.isPending]));
  const set: ProfilePartProps['set'] = (key, value) => setValues((prev) => ({ ...prev, [key]: value }));
  const fieldError = (key: string) => errors[key] ?? refusalOf(feedback.failure)?.fieldErrors[key];
  const addAnother = () => {
    const empty = emptyProfileForm();
    setValues(empty);
    setBaseline(empty);
    setErrors({});
    feedback.clearFailure();
  };

  const submit = () => {
    if (profile) return feedback.run(() => patch.submit({ profile, body: profilePatchBody(values, refs.timezone) }), 'Draft profile version updated');
    return feedback.run(() => create.submit(profileCreateBody(values, refs.timezone)), (saved) =>
      profileCreatedResult({ saved, refs, capabilities, onAddAnother: addAnother, onDismiss: () => onSaved(saved), listPath: cancelTo }),
    );
  };

  const save = async () => {
    const found = validateProfileForm(values, refs.timezone, !profile);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    const saved = await submit().catch(() => null);
    if (!saved) return;
    setBaseline(values);
    if (profile) onSaved(saved);
  };

  const fields = { values, refs, set, fieldError };
  return (
    <Section framed title="Details" help={profileFormHelp()} attributes={{ 'data-testid': 'profile-editor' }}>
      <div className="space-y-4">
        <SaveRefusalAlert error={feedback.failure} timezone={refs.timezone} />
        {!profile && <ProfileKeyPart {...fields} />}
        <RatesPart {...fields} />
        <ValidityPart {...fields} />
        <div className="flex gap-2 border-t pt-4">
          <Button onClick={save} disabled={command.isPending} data-testid="profile-save">
            Save draft
          </Button>
          <Button asChild variant="outline">
            <Link to={cancelTo}>Cancel</Link>
          </Button>
        </div>
      </div>
      {feedback.dialog}
    </Section>
  );
}
