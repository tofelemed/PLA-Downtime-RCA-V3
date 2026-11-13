import { FormField } from '@/features/ux-kit/form-field';
import { useUserNames } from '@/features/ux-kit/labels';
import { useAssignableUsers } from '../use-assignable-users';
import { NATIVE_SELECT_CLASS } from './native-select';

export interface OwnerSelectProps {
  id: string;
  value: string;
  onChange: (ownerId: string) => void;
  label?: string;
  /** text of the empty choice */
  noneLabel?: string;
  /**
   * opt-in: the select's look; default the 36 px `NATIVE_SELECT_CLASS` (the evidence form). The action and recommendation
   * forms pass the shared 40 px `FORM_SELECT_CLASS` (page 19 rulings 37, 38).
   */
  selectClass?: string;
  /** opt-in: the field's validation message; the select gets the danger border and is described by it */
  error?: string | null;
  /** test id of the message (default `field-error-<id>`) */
  errorTestId?: string;
}

/**
 * Owner of an action: the active members of the plant (`GET /v2/users/directory`). A current owner who
 * is no longer in the directory stays selectable by name, so editing never drops them silently.
 */
export function OwnerSelect({ id, value, onChange, label = 'Owner', noneLabel = 'No owner', selectClass = NATIVE_SELECT_CLASS, error, errorTestId }: OwnerSelectProps) {
  const { users, isLoading } = useAssignableUsers();
  const names = useUserNames(value ? [value] : []);
  const listed = users.some((user) => user.id === value);
  return (
    <FormField id={id} label={label} hint={isLoading ? 'Loading the plant members…' : undefined} error={error} errorTestId={errorTestId}>
      <select id={id} className={selectClass} value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">{noneLabel}</option>
        {value && !listed && <option value={value}>{names.nameOf(value)}</option>}
        {users.map((user) => (
          <option key={user.id} value={user.id}>
            {user.name}
          </option>
        ))}
      </select>
    </FormField>
  );
}
