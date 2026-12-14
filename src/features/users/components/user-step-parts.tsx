import { useId } from 'react';
import { usePlantOptions } from '@/api/v2/queries/administration-config';
import { FormField } from '@/features/admin/shared/form-field';
import { RecordFacts, type RecordFact } from '@/features/master-data/plant-equipment/record-facts';
import { Input } from '@/features/ux-kit/controls/input';
import { roleLabel, roleListLabel } from '@/features/ux-kit/labels';
import { MIN_PASSWORD_LENGTH, type UserFormErrors, type UserFormValues } from '../model/user-form';
import { PlantRolesField } from './user-plant-roles-field';
import { PlantField, SignInTypeField } from './user-sign-in-fields';

/** What every step of the user forms reads (owner 14 Dec 2026: Account → Roles → Plant access → Review). */
export interface UserStepsInput {
  mode: 'create' | 'edit';
  values: UserFormValues;
  set: (patch: Partial<UserFormValues>) => void;
  /** the live checks of the values: each step's Next waits for its own */
  checks: UserFormErrors;
  /** the messages shown under the fields (after a refused save) */
  errors: UserFormErrors;
  /** super and organization administrators choose the home plant of a new user */
  choosePlant: boolean;
  /** on edit: the sign-in type the user has now (kept selectable) */
  currentRole?: string;
}

const STEP_CLASS = 'flex flex-col gap-4';

/** Name, e-mail, password (never shown) and, for super and organization administrators, the home plant. */
export function AccountStep({ mode, values, set, errors, choosePlant }: UserStepsInput) {
  const ids = { name: useId(), email: useId(), password: useId(), plant: useId() };
  const passwordHint = mode === 'create' ? `At least ${MIN_PASSWORD_LENGTH} characters.` : 'Leave empty to keep the current password.';
  return (
    <div className={STEP_CLASS}>
      <FormField htmlFor={ids.name} label="Name" error={errors.name} required>
        <Input id={ids.name} value={values.name} autoComplete="off" className="w-72 max-w-full" onChange={(e) => set({ name: e.target.value })} />
      </FormField>
      <FormField htmlFor={ids.email} label="E-mail" error={errors.email} required>
        <Input id={ids.email} type="email" value={values.email} autoComplete="off" className="w-80 max-w-full" onChange={(e) => set({ email: e.target.value })} />
      </FormField>
      <FormField htmlFor={ids.password} label={mode === 'create' ? 'Password' : 'New password'} error={errors.password} required={mode === 'create'}>
        <Input id={ids.password} type="password" value={values.password} autoComplete="new-password" title={passwordHint} className="w-56 max-w-full" onChange={(e) => set({ password: e.target.value })} />
      </FormField>
      {mode === 'create' && choosePlant && <PlantField id={ids.plant} value={values.tenantId} onChange={(tenantId) => set({ tenantId, plantRoles: [] })} />}
    </div>
  );
}

/** The sign-in type: how the user signs in, not what they may do (its hint on hover). */
export function RolesStep({ mode, values, set, errors, currentRole }: UserStepsInput) {
  const id = useId();
  return (
    <div className={STEP_CLASS}>
      <SignInTypeField id={id} mode={mode} value={values.role} current={currentRole ?? ''} error={errors.role} onChange={(role) => set({ role })} />
    </div>
  );
}

/** The plant roles granted in the home plant once the user is created. */
export function PlantAccessStep({ values, set }: UserStepsInput) {
  return (
    <fieldset className={STEP_CLASS}>
      <legend className="mb-2 text-[13px] font-medium">Plant roles</legend>
      <PlantRolesField tenantId={values.tenantId} value={values.plantRoles} onChange={(plantRoles) => set({ plantRoles })} />
    </fieldset>
  );
}

/** A chosen home plant by name (only super and organization administrators choose one, from the same list). */
function PlantName({ tenantId }: { tenantId: string }) {
  const plants = usePlantOptions().data?.items ?? [];
  return <>{plants.find((plant) => plant.id === tenantId)?.name ?? tenantId}</>;
}

/** What will be saved, as entered; the password only as set or unchanged. */
export function ReviewStep({ mode, values }: UserStepsInput) {
  const plant = values.tenantId ? <PlantName tenantId={values.tenantId} /> : 'The selected plant';
  const facts: RecordFact[] = [
    { label: 'Name', value: values.name.trim() },
    { label: 'E-mail', value: values.email.trim() },
    { label: mode === 'create' ? 'Password' : 'New password', value: values.password ? 'Set (hidden)' : 'Unchanged' },
    { label: 'Sign-in type', value: values.role ? roleLabel(values.role) : '' },
  ];
  if (mode === 'create') {
    facts.push({ label: 'Home plant', value: plant }, { label: 'Plant roles', value: values.plantRoles.length ? roleListLabel(values.plantRoles) : 'None' });
  }
  return <RecordFacts testId="user-review" facts={facts} />;
}

