import { type KeyboardEvent, useEffect, useId, useState } from 'react';
import { Input } from '@/components/ui/input';
import { useCalendarPreference } from '@/lib/dates';
import { FieldMessages } from './field-messages';
import { parseTimeText, timeToText } from './time-text';

/** Why the time field waits (skill §13 rule 15: a dependent control says why it is disabled). */
export const TIME_WAITS_FOR_DATE = 'Choose the date first';

export interface TimeFieldProps {
  /** accessible name, e.g. "Measured from time" */
  label: string;
  /** `HH:MM` or `''` */
  value: string;
  /** a date is chosen: without one the field is disabled and says why */
  hasDate: boolean;
  /** the whole date-time field is disabled: no reason of its own */
  disabled?: boolean;
  required?: boolean;
  compact?: boolean;
  /** receives a valid `HH:MM` only */
  onChange: (time: string) => void;
}

/** The typed text of the time: read on blur and Enter; only a valid `HH:MM` reaches `onChange`. */
function useTimeText(value: string, onChange: (time: string) => void) {
  const { digits } = useCalendarPreference();
  const [text, setText] = useState(() => timeToText(value, digits));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setText(timeToText(value, digits));
    setError(null);
  }, [value, digits]);

  const commit = () => {
    const parsed = parseTimeText(text);
    setError(parsed.error);
    if (parsed.error) return;
    // blank keeps the time the field had: a date always has a time (00:00 by default)
    setText(timeToText(parsed.value || value, digits));
    if (parsed.value && parsed.value !== value) onChange(parsed.value);
  };
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    commit();
  };
  return { text, setText, error, commit, onKeyDown };
}

const joinIds = (...ids: (string | false)[]): string | undefined => ids.filter(Boolean).join(' ') || undefined;

/**
 * The 24-hour time of a {@link DateTimeInput}, typed as `HH:MM` in the plant digits (UI review X23: never the browser's
 * 12-hour control). Disabled until a date is chosen; then it carries "Choose the date first" as a tooltip on its wrapper
 * (a disabled input gets no pointer events) and as its accessible description.
 */
export function TimeField({ label, value, hasDate, disabled, required, compact, onChange }: TimeFieldProps) {
  const reasonId = useId();
  const errorId = useId();
  const { text, setText, error, commit, onKeyDown } = useTimeText(value, onChange);
  const waiting = !disabled && !hasDate;
  return (
    <div className="w-[8rem] shrink-0" title={waiting ? TIME_WAITS_FOR_DATE : undefined}>
      <Input
        type="text"
        className={compact ? 'h-9 w-[8rem]' : 'w-[8rem]'}
        inputMode="numeric"
        autoComplete="off"
        placeholder="HH:MM"
        maxLength={5}
        dir="ltr"
        aria-label={label}
        aria-invalid={error !== null}
        aria-describedby={joinIds(waiting && reasonId, error !== null && errorId)}
        value={text}
        disabled={disabled || !hasDate}
        required={required}
        onChange={(event) => setText(event.target.value)}
        onBlur={commit}
        onKeyDown={onKeyDown}
      />
      <FieldMessages hintId={reasonId} errorId={errorId} error={error} />
      {waiting && (
        <span id={reasonId} className="sr-only">
          {TIME_WAITS_FOR_DATE}
        </span>
      )}
    </div>
  );
}
