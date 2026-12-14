import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import { FIELD_CLASS, useSelectClass } from './filter-classes';

export interface BandSelectProps<T extends string> {
  /** the select's id and test id */
  id: string;
  /** its name for screen readers (owner page rules: no visible label, the options name the field) */
  label: string;
  value: T;
  options: readonly T[];
  labelOf: (value: T) => string;
  onChange: (value: T) => void;
  /**
   * opt-in: why an option cannot be chosen now; such an option is disabled and reads "<label> — <reason>" (owner rule:
   * disabled says why; page 10 ruling 5). Null = available. Without it every option is available.
   */
  reasonOf?: (value: T) => string | null;
  /** opt-in: the select's width (e.g. "sm:w-44"), so a long disabled option does not size the closed field */
  widthClass?: string;
}

/** A band field named by its options ("By reason", "By day" …), its label read by screen readers only (owner D8). */
export function BandSelect<T extends string>({ id, label, value, options, labelOf, onChange, reasonOf, widthClass }: BandSelectProps<T>) {
  const selectClass = useSelectClass();
  return (
    <div className={FIELD_CLASS}>
      <Label htmlFor={id} className="sr-only">
        {label}
      </Label>
      <select id={id} data-testid={id} className={cn(selectClass, widthClass)} value={value} onChange={(event) => onChange(event.target.value as T)}>
        {options.map((option) => {
          const reason = reasonOf?.(option) ?? null;
          return (
            <option key={option} value={option} disabled={reason !== null}>
              {reason ? `${labelOf(option)} — ${reason}` : labelOf(option)}
            </option>
          );
        })}
      </select>
    </div>
  );
}
