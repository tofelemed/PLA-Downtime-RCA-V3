import { useId, type ReactNode } from 'react';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { RequiredMarker } from '@/features/ux-kit/form-field';
import { ISO_WEEKDAYS, weekendError, withDay } from './weekend-days';

export interface WeekendDaysFieldProps {
  value: readonly number[];
  onChange: (days: number[]) => void;
  disabled?: boolean;
  required?: boolean;
  hint?: ReactNode;
}

/**
 * The Monday–Sunday checkbox group of a plant's weekend days (Task 1.6): the create form and Plant settings. A
 * group named "Weekend days"; seven ticked days show the refusal under it.
 */
export function WeekendDaysField({ value, onChange, disabled, required, hint }: WeekendDaysFieldProps) {
  const id = useId();
  const error = weekendError(value);
  const describedBy = [hint ? `${id}-hint` : '', error ? `${id}-error` : ''].filter(Boolean).join(' ') || undefined;
  return (
    <fieldset className="min-w-0 space-y-2 sm:col-span-2" aria-describedby={describedBy}>
      <legend className="text-sm font-medium">
        Weekend days
        {required && <RequiredMarker />}
      </legend>
      <div className="flex flex-wrap gap-x-4 gap-y-2">
        {ISO_WEEKDAYS.map((day) => (
          <div key={day.iso} className="flex items-center gap-2">
            <Checkbox id={`${id}-${day.iso}`} aria-label={day.name} checked={value.includes(day.iso)} disabled={disabled} onCheckedChange={(checked) => onChange(withDay(value, day.iso, checked === true))} />
            <Label htmlFor={`${id}-${day.iso}`} className="font-normal">{day.short}</Label>
          </div>
        ))}
      </div>
      {hint && !error && <p id={`${id}-hint`} className="text-xs text-muted-foreground">{hint}</p>}
      {error && <p id={`${id}-error`} role="alert" className="text-xs text-destructive">{error}</p>}
    </fieldset>
  );
}
