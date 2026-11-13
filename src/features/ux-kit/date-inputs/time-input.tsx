import { useId } from 'react';
import { Input } from '@/components/ui/input';
import { useCalendarPreference } from '@/lib/dates';
import { FieldMessages } from './field-messages';
import { isCompleteTimeText, parseTimeText, timeToText } from './time-text';
import { useTypedEntry } from './use-typed-entry';

export interface TimeInputProps {
  id?: string;
  /** accessible name when no `<label for>` names the field */
  ariaLabel?: string;
  /** `HH:MM` or `''` */
  value: string;
  /** receives a valid `HH:MM` only */
  onChange: (time: string) => void;
  disabled?: boolean;
  required?: boolean;
  /** h-9 instead of the default height */
  compact?: boolean;
  /** tooltip on the field's wrapper (a disabled input gets no pointer events) */
  title?: string;
  /** set by `FormField` or the caller: a hint, an error or a disabled reason */
  'aria-describedby'?: string;
  'aria-invalid'?: boolean;
  'aria-required'?: boolean;
  'data-testid'?: string;
}

const joinIds = (...ids: (string | false | undefined)[]): string | undefined => ids.filter(Boolean).join(' ') || undefined;

/**
 * A 24-hour time typed as `HH:MM` in the plant digits, whatever the browser's locale (UI review X23, X25). A whole `HH:MM`
 * or `HHMM` is taken as it is typed; `8:30` is read when the field is left or Enter is pressed; anything else stays
 * visible with "Enter the time as HH:MM (24-hour)." and changes nothing. A cleared field keeps the time it had.
 */
export function TimeInput({ id, ariaLabel, value, onChange, disabled, required, compact, title, ...aria }: TimeInputProps) {
  const { digits } = useCalendarPreference();
  const errorId = useId();
  const entry = useTypedEntry({
    value,
    onChange,
    read: (text) => {
      const parsed = parseTimeText(text);
      return parsed.value || parsed.error ? parsed : { value, error: null };
    },
    complete: isCompleteTimeText,
    show: (time) => timeToText(time, digits),
  });
  return (
    <div className="w-[8rem] shrink-0" title={title}>
      <Input
        id={id}
        type="text"
        className={compact ? 'h-9 w-[8rem]' : 'w-[8rem]'}
        inputMode="numeric"
        autoComplete="off"
        placeholder="HH:MM"
        maxLength={5}
        dir="ltr"
        aria-label={ariaLabel}
        aria-invalid={entry.error !== null || aria['aria-invalid'] === true}
        aria-describedby={joinIds(entry.error !== null && errorId, aria['aria-describedby'])}
        aria-required={aria['aria-required']}
        data-testid={aria['data-testid']}
        value={entry.text}
        disabled={disabled}
        required={required}
        onChange={(event) => entry.type(event.target.value)}
        onBlur={entry.commit}
        onKeyDown={entry.onKeyDown}
      />
      <FieldMessages hintId={`${errorId}-hint`} errorId={errorId} error={entry.error} />
    </div>
  );
}
