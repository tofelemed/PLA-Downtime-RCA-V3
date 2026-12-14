import { useState } from 'react';
import { useCreateProfile, usePatchProfile } from '@/api/v2/queries/profile-commands';
import type { ProfileView } from '@/api/v2/types/profiles';
import { hasUnsavedChanges, useUnsavedChangesGuard } from '@/features/ux-kit/use-unsaved-changes-guard';
import { emptyProfileForm, profileCreateBody, profileFormOf, profilePatchBody, validateProfileForm, type FieldErrors, type ProfileFormValues } from '../model/profile-form';
import { refusalOf } from '../model/refusal';
import type { PlanningRefs } from './use-planning-refs';

/**
 * State of the profile step form (owner 14 Dec 2026): the values, the local checks of the request shape
 * (`validateProfileForm`, unchanged), the create (`POST /profiles`) or the draft edit (`PATCH` with `If-Match`), and the
 * saved version or the refusal for the result screen. Leaving with unsaved input asks first.
 */
export function useProfileForm(profile: ProfileView | null, refs: PlanningRefs) {
  const [initial] = useState<ProfileFormValues>(() => (profile ? profileFormOf(profile, refs.timezone) : emptyProfileForm()));
  const [values, setValues] = useState<ProfileFormValues>(initial);
  const [baseline, setBaseline] = useState<ProfileFormValues>(initial);
  const [saved, setSaved] = useState<ProfileView | null>(null);
  const [failure, setFailure] = useState<unknown>(null);
  // the server's field errors outlive the failure screen: "Back to the form" shows them on their fields
  const [serverErrors, setServerErrors] = useState<FieldErrors>({});
  const create = useCreateProfile();
  const patch = usePatchProfile();
  const pending = create.isPending || patch.isPending;
  const { confirmLeave } = useUnsavedChangesGuard(hasUnsavedChanges(values, baseline, [pending]));
  const errors: FieldErrors = validateProfileForm(values, refs.timezone, !profile);

  const set = <K extends keyof ProfileFormValues>(key: K, value: ProfileFormValues[K]) => setValues((prev) => ({ ...prev, [key]: value }));
  /** a local error once the field holds a value (an empty field says it on the closed Next), else the server's */
  const fieldError = (key: keyof ProfileFormValues) => (values[key] ? errors[key] : undefined) ?? serverErrors[key];

  const save = async () => {
    if (Object.keys(errors).length > 0) return;
    setFailure(null);
    setServerErrors({});
    try {
      const stored = profile ? await patch.submit({ profile, body: profilePatchBody(values, refs.timezone) }) : await create.submit(profileCreateBody(values, refs.timezone));
      setBaseline(values);
      setSaved(stored);
    } catch (error) {
      setFailure(error);
      setServerErrors(refusalOf(error)?.fieldErrors ?? {});
    }
  };

  const startOver = () => {
    const empty = emptyProfileForm();
    setValues(empty);
    setBaseline(empty);
    setSaved(null);
    setFailure(null);
    setServerErrors({});
  };

  return { values, set, errors, serverErrors, fieldError, save, pending, saved, failure, clearFailure: () => setFailure(null), startOver, creating: !profile, confirmLeave };
}

export type ProfileFormState = ReturnType<typeof useProfileForm>;
