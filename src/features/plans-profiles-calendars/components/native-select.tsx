import { useNativeSelectClass } from '@/features/ux-kit/controls/control-place';
import { FORM_SELECT_CLASS } from '@/features/ux-kit/form-part';

export const SELECT_CLASS = 'h-8 w-full rounded-md border border-input bg-background px-2 text-[13px] max-md:h-10';

export interface Option {
  value: string;
  label: string;
}

export interface NativeSelectProps {
  id: string;
  value: string;
  options: readonly Option[];
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  invalid?: boolean;
  /** accessible name when no visible `<label for>` points at the select */
  ariaLabel?: string;
  /** opt-in `form`: a form's select (page 35 ruling 4); default `band`. 32 px (40 px below 768 px, P01 D3); a band select in a card head or a table row takes its place's size (owner 14 Dec 2026) */
  size?: 'band' | 'form';
  /** set by the enclosing `FormField` (required marker, hint / error ids) */
  'aria-required'?: boolean;
  'aria-describedby'?: string;
}

/** Plain `<select>` (keyboard- and test-friendly, as in the 3.2 / 3.3 screens). */
export function NativeSelect({ id, value, options, onChange, placeholder, disabled, invalid, ariaLabel, size = 'band', ...aria }: NativeSelectProps) {
  const bandClass = `${useNativeSelectClass()} w-full`;
  return (
    <select
      id={id}
      className={size === 'form' ? FORM_SELECT_CLASS : bandClass}
      value={value}
      disabled={disabled}
      aria-label={ariaLabel}
      aria-invalid={invalid || undefined}
      aria-required={aria['aria-required']}
      aria-describedby={aria['aria-describedby'] ?? (invalid ? `${id}-error` : undefined)}
      onChange={(event) => onChange(event.target.value)}
    >
      {placeholder !== undefined && <option value="">{placeholder}</option>}
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  );
}
