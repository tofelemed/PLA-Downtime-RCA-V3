import { useAssignableUsers } from '@/api/v2/queries/administration-users';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/features/ux-kit/controls/select';
import { FormField } from '@/features/ux-kit/form-field';
import { fieldDescribedBy } from '@/features/ux-kit/form-field-ids';
import { labelOf } from '@/features/ux-kit/labels';

/**
 * The task form's selects. The shared `FormField` wires only a direct child carrying the field's id, and a select's
 * root has none, so the trigger is wired here: invalid (the danger border, X24) and described by its message or hint
 * (page 28 ruling 11).
 */
const triggerAria = (id: string, messages: { error?: string; hint?: string }) => ({
  'aria-invalid': messages.error ? true : undefined,
  'aria-describedby': fieldDescribedBy(id, messages),
});

export interface ChoiceFieldProps<T extends string> {
  id: string;
  label: string;
  /** '' = nothing chosen yet: the placeholder shows (absence is not a value) */
  value: T | '';
  options: readonly T[];
  labels: Readonly<Record<string, string>>;
  disabled: boolean;
  onChange: (value: T) => void;
  placeholder?: string;
  error?: string;
  required?: boolean;
}

export function ChoiceField<T extends string>(props: ChoiceFieldProps<T>) {
  const isOption = (value: string): value is T => (props.options as readonly string[]).includes(value);
  return (
    <FormField id={props.id} label={props.label} error={props.error} required={props.required}>
      <Select value={props.value} onValueChange={(value) => (isOption(value) ? props.onChange(value) : undefined)} disabled={props.disabled}>
        <SelectTrigger id={props.id} {...triggerAria(props.id, { error: props.error })}>
          <SelectValue placeholder={props.placeholder} />
        </SelectTrigger>
        <SelectContent>
          {props.options.map((option) => (
            <SelectItem key={option} value={option}>
              {labelOf(props.labels, option)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </FormField>
  );
}

export interface AssigneeFieldProps {
  id: string;
  value: string;
  /** the current assignee's name when no longer an active member (kept selectable) */
  fallbackName?: string | null;
  error?: string;
  disabled: boolean;
  onChange: (id: string) => void;
}

/** The plant's active members (up to 500); a former assignee stays by name; required. */
export function AssigneeField({ id, value, fallbackName, error, disabled, onChange }: AssigneeFieldProps) {
  const members = useAssignableUsers();
  const items = members.data?.items ?? [];
  const missing = value && !items.some((member) => member.id === value);
  const hint = members.data?.nextCursor ? 'Showing the first 500 members.' : undefined;
  return (
    <FormField id={id} label="Assignee" error={error} hint={hint} required>
      <Select value={value} onValueChange={onChange} disabled={disabled || members.isLoading}>
        <SelectTrigger id={id} {...triggerAria(id, { error, hint })}>
          <SelectValue placeholder={members.isLoading ? 'Loading people…' : 'Choose who does it'} />
        </SelectTrigger>
        <SelectContent>
          {missing && <SelectItem value={value}>{fallbackName ?? 'Former member'}</SelectItem>}
          {items.map((member) => (
            <SelectItem key={member.id} value={member.id}>
              {member.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </FormField>
  );
}
