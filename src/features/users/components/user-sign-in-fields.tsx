import { useGrantableRoles } from '@/api/v2/queries/administration-users';
import { usePlantOptions } from '@/api/v2/queries/administration-config';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/features/ux-kit/controls/select';
import { FormField } from '@/features/admin/shared/form-field';
import { fieldDescribedBy } from '@/features/ux-kit/form-field-ids';
import { roleLabel } from '@/features/ux-kit/labels';
import { signInTypeShortHint, type UserFormValues } from '../model/user-form';

interface SignInTypeFieldProps {
  id: string;
  mode: 'create' | 'edit';
  value: string;
  /** the type the user has now (kept selectable even when you could not give it) */
  current: string;
  error?: string;
  onChange: (role: UserFormValues['role']) => void;
}

/**
 * QA re-test 2026-10-19 (DECISIONS "Legacy role = sign-in / display compatibility only"): the legacy role is the
 * sign-in type. It gives the first plant role in the home plant, and counts as a plant role only while the
 * user holds no plant role there; what the user may do is the plant roles (chosen on the new-user form, then under
 * Plant access). Its one-line hint on hover (owner 14 Dec 2026: no hint text under fields).
 */
export function SignInTypeField({ id, mode, value, current, error, onChange }: SignInTypeFieldProps) {
  const grantable = useGrantableRoles();
  const roles: readonly string[] = grantable.data?.roles ?? [];
  const options = current && !roles.includes(current) ? [current, ...roles] : roles;
  return (
    <FormField htmlFor={id} label="Sign-in type" error={error} required={mode === 'create'}>
      <Select value={value} onValueChange={(role) => onChange(role as UserFormValues['role'])} disabled={grantable.isLoading}>
        <SelectTrigger id={id} title={signInTypeShortHint(mode)} className="w-56 max-w-full" aria-invalid={error ? true : undefined} aria-describedby={fieldDescribedBy(id, { error })}>
          <SelectValue placeholder={grantable.isLoading ? 'Loading sign-in types…' : 'Choose a sign-in type'} />
        </SelectTrigger>
        <SelectContent>
          {options.map((role) => (
            <SelectItem key={role} value={role} disabled={!roles.includes(role)}>
              {roleLabel(role)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </FormField>
  );
}

/** The home plant of a new user, for super and organization administrators; empty = the selected plant. */
export function PlantField({ id, value, onChange }: { id: string; value: string; onChange: (tenantId: string) => void }) {
  const plants = usePlantOptions();
  const items = plants.data?.items ?? [];
  return (
    <FormField htmlFor={id} label="Home plant">
      <Select value={value} onValueChange={onChange} disabled={plants.isLoading}>
        <SelectTrigger id={id} className="w-72 max-w-full" title="Left empty, the user's home plant is the plant selected in the header.">
          <SelectValue placeholder="The selected plant" />
        </SelectTrigger>
        <SelectContent>
          {items.map((plant) => (
            <SelectItem key={plant.id} value={plant.id}>
              {plant.organizationName ? `${plant.name} (${plant.organizationName})` : plant.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </FormField>
  );
}
