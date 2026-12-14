import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/features/ux-kit/controls/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/features/ux-kit/controls/select';
import { FormField } from '@/features/ux-kit/form-field';
import { cn } from '@/lib/utils';

interface FieldBase {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  required?: boolean;
  /** what the field needs, on hover (owner 14 Dec 2026: no hint text under fields) */
  hint?: string;
  disabled?: boolean;
}

export interface TextInputFieldProps extends FieldBase {
  /** the input's width, sized to its content (default `w-72`) */
  widthClass?: string;
  maxLength?: number;
  placeholder?: string;
  /** a code: monospace */
  mono?: boolean;
}

/** A labelled one-line text field sized to its content; its hint on hover, its error under it. */
export function TextInputField({ id, label, value, onChange, error, required, hint, disabled, widthClass = 'w-72', maxLength, placeholder, mono }: TextInputFieldProps) {
  return (
    <FormField id={id} label={label} error={error} required={required}>
      <Input id={id} value={value} title={hint} placeholder={placeholder} maxLength={maxLength} disabled={disabled} className={cn(widthClass, 'max-w-full', mono && 'font-mono')} onChange={(event) => onChange(event.target.value)} />
    </FormField>
  );
}

/** A labelled long text (description, spec), three lines, at most 36 rem wide. */
export function TextAreaField({ id, label, value, onChange, error, required, hint, disabled }: FieldBase) {
  return (
    <FormField id={id} label={label} error={error} required={required}>
      <Textarea id={id} rows={3} value={value} title={hint} disabled={disabled} className="max-w-xl" onChange={(event) => onChange(event.target.value)} />
    </FormField>
  );
}

export interface ChoiceSelectFieldProps extends FieldBase {
  /** value → label */
  options: ReadonlyArray<{ value: string; label: string }>;
  widthClass?: string;
}

/**
 * A labelled select of fixed choices, sized to them. A stored value that is not among the choices (legacy data such as
 * "Operational") stays selectable, so opening and saving a record never changes it silently.
 */
export function ChoiceSelectField({ id, label, value, onChange, options, error, required, hint, disabled, widthClass = 'w-48' }: ChoiceSelectFieldProps) {
  const all = value && !options.some((option) => option.value === value) ? [{ value, label: value }, ...options] : options;
  return (
    <FormField id={id} label={label} error={error} required={required}>
      <Select value={value || undefined} onValueChange={onChange} disabled={disabled}>
        <SelectTrigger id={id} title={hint} className={cn(widthClass, 'max-w-full')}>
          <SelectValue placeholder="Not set" />
        </SelectTrigger>
        <SelectContent>
          {all.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </FormField>
  );
}

/** One step's fields, stacked, each at its own width. */
export const STEP_CLASS = 'flex flex-col gap-4';
/** An edit form's fields: wrapping rows, each at its own width. */
export const EDIT_FIELDS_CLASS = 'flex flex-wrap items-start gap-x-6 gap-y-4';
