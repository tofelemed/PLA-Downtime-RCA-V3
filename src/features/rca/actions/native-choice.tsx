import type { ReactNode } from 'react';
import { FormField } from '@/features/ux-kit/form-field';
import { FORM_SELECT_CLASS } from '@/features/ux-kit/form-part';

export interface NativeChoiceProps {
  id: string;
  label: string;
  value: string;
  /** [value, words] in the order shown */
  options: ReadonlyArray<readonly [string, string]>;
  onChange: (value: string) => void;
  /** one line under the field (page 19 ruling 9: a field's former ⓘ, word for word) */
  hint?: ReactNode;
}

/**
 * A labelled native select at the 40 px form height (owner form rule), used by the action and recommendation forms:
 * native for the owner flows' keyboard and the end-to-end specs.
 */
export function NativeChoice({ id, label, value, options, onChange, hint }: NativeChoiceProps) {
  return (
    <FormField id={id} label={label} hint={hint}>
      <select id={id} className={FORM_SELECT_CLASS} value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map(([option, words]) => (
          <option key={option} value={option}>
            {words}
          </option>
        ))}
      </select>
    </FormField>
  );
}
