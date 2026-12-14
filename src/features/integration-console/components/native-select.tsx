import { useNativeSelectClass } from '@/features/ux-kit/controls/control-place';
import { FORM_SELECT_CLASS } from '@/features/ux-kit/form-part';

export interface NativeSelectProps {
  id: string;
  value: string;
  onChange: (value: string) => void;
  options: ReadonlyArray<{ value: string; label: string }>;
  placeholder?: string;
  disabled?: boolean;
  testId?: string;
  /** accessible name when no visible <label for> points at the select (table cells) */
  ariaLabel?: string;
  /** opt-in `form`: a form's select (pages 43–63 C-2); default `band`. 32 px (40 px below 768 px, P01 D3); a band select in a card head or a table row takes its place's size (owner 14 Dec 2026) */
  size?: 'band' | 'form';
  /** opt-in: the hint or error lines that describe the select (wired by the kit `FormField`, page 61) */
  'aria-describedby'?: string;
  'aria-invalid'?: boolean;
}

/** Plain `<select>` styled like the inputs (keyboard and tablet friendly). */
export function NativeSelect({ id, value, onChange, options, placeholder, disabled, testId, ariaLabel, size = 'band', ...aria }: NativeSelectProps) {
  const bandClass = `${useNativeSelectClass()} w-full`;
  return (
    <select
      id={id}
      data-testid={testId}
      aria-label={ariaLabel}
      aria-describedby={aria['aria-describedby']}
      aria-invalid={aria['aria-invalid']}
      value={value}
      disabled={disabled}
      onChange={(event) => onChange(event.target.value)}
      className={size === 'form' ? FORM_SELECT_CLASS : bandClass}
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
