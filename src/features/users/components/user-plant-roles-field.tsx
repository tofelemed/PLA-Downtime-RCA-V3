import { useId } from 'react';
import { useGrantableRolesIn } from '@/api/v2/queries/administration-users';
import { Checkbox } from '@/components/ui/checkbox';
import { roleLabel } from '@/features/ux-kit/labels';

export interface PlantRolesFieldProps {
  /** the chosen home plant (empty = the selected plant): the list is the roles you may grant there */
  tenantId: string;
  value: readonly string[];
  onChange: (roles: string[]) => void;
}

/**
 * The new user's plant roles (2026-12-11): one checkbox per role the caller may grant in the home plant, from the same
 * list the Access tab's grant dialog offers (`GET /v2/users/grantable-roles`). Granted after the user is created.
 */
export function PlantRolesField({ tenantId, value, onChange }: PlantRolesFieldProps) {
  const prefix = useId();
  const grantable = useGrantableRolesIn(tenantId);
  const roles = grantable.data?.scopeRoles ?? [];
  const toggle = (role: string, checked: boolean) =>
    onChange(checked ? [...value, role] : value.filter((held) => held !== role));

  if (grantable.isLoading) return <p className="text-sm text-muted-foreground sm:col-span-2">Loading plant roles…</p>;
  if (roles.length === 0) return <p className="text-sm text-muted-foreground sm:col-span-2">You may not grant plant roles in this plant.</p>;
  return (
    <ul className="grid gap-2 sm:col-span-2 sm:grid-cols-2" data-testid="new-user-plant-roles">
      {roles.map((role) => {
        const id = `${prefix}-${role}`;
        return (
          <li key={role} className="flex items-center gap-2">
            <Checkbox id={id} checked={value.includes(role)} onCheckedChange={(checked) => toggle(role, checked === true)} />
            <label htmlFor={id} className="text-sm">
              {roleLabel(role)}
            </label>
          </li>
        );
      })}
    </ul>
  );
}
