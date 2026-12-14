import type { ProfileView } from '@/api/v2/types/profiles';
import type { FormStep } from '@/features/ux-kit/step-form';
import type { PlanningRefs } from '../hooks/use-planning-refs';
import type { ProfileFormState } from '../hooks/use-profile-form';
import { ProfileKeyPart, RatesPart, ReviewPart, ValidityPart } from './profile-form-parts';

/** The fields of each step, in step order (a refused or missing field opens its step). */
const KEY_FIELDS = ['unitId', 'productId', 'operatingMode'];
const RATE_FIELDS = ['quantityUom', 'rateTimebase', 'capacityModel'];
const VALIDITY_FIELDS = ['effectiveFrom', 'effectiveTo'];

/** The first local error of a step's fields, as the reason its Next is closed; null when the step is complete. */
const blockedBy = (form: ProfileFormState, fields: readonly string[]) => fields.map((key) => form.errors[key]).find(Boolean) ?? null;

/**
 * The steps of the profile form (owner 14 Dec 2026): a new profile Profile · Rates · Validity · Review; a draft keeps its
 * unit, product and operating mode, so Rates · Validity · Review. Each step's Next stays closed, with the reason on hover,
 * until its fields pass the unchanged local checks.
 */
export function profileFormSteps(form: ProfileFormState, refs: PlanningRefs, profile: ProfileView | null): FormStep[] {
  const all = Object.values(form.errors)[0] ?? null;
  return [
    ...(profile ? [] : [{ key: 'profile', label: 'Profile', content: <ProfileKeyPart form={form} refs={refs} />, blockedReason: blockedBy(form, KEY_FIELDS) }]),
    { key: 'rates', label: 'Rates', content: <RatesPart form={form} />, blockedReason: blockedBy(form, RATE_FIELDS) },
    { key: 'validity', label: 'Validity', content: <ValidityPart form={form} refs={refs} />, blockedReason: blockedBy(form, VALIDITY_FIELDS) },
    { key: 'review', label: 'Review', content: <ReviewPart form={form} refs={refs} profile={profile} />, blockedReason: all },
  ];
}

/** The step holding the first field the server refused (failure → back to that step); the first step otherwise. */
export function stepOfRefusal(fieldKeys: readonly string[], creating: boolean): number {
  const groups = creating ? [KEY_FIELDS, RATE_FIELDS, VALIDITY_FIELDS] : [RATE_FIELDS, VALIDITY_FIELDS];
  const index = groups.findIndex((group) => group.some((key) => fieldKeys.includes(key)));
  return Math.max(index, 0);
}
