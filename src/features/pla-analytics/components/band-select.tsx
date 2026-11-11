import { Label } from '@/components/ui/label';
import { FIELD_CLASS, SELECT_CLASS } from './filter-classes';

export interface BandSelectProps<T extends string> {
  /** the select's id and test id */
  id: string;
  /** its name for screen readers (owner page rules: no visible label, the options name the field) */
  label: string;
  value: T;
  options: readonly T[];
  labelOf: (value: T) => string;
  onChange: (value: T) => void;
}

/** A band field named by its options ("By reason", "By day" …), its label read by screen readers only (owner D8). */
export function BandSelect<T extends string>({ id, label, value, options, labelOf, onChange }: BandSelectProps<T>) {
  return (
    <div className={FIELD_CLASS}>
      <Label htmlFor={id} className="sr-only">
        {label}
      </Label>
      <select id={id} data-testid={id} className={SELECT_CLASS} value={value} onChange={(event) => onChange(event.target.value as T)}>
        {options.map((option) => (
          <option key={option} value={option}>
            {labelOf(option)}
          </option>
        ))}
      </select>
    </div>
  );
}
