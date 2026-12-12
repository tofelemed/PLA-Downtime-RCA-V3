import { type ReactNode, useId } from 'react';
import { Input } from '@/features/ux-kit/controls/input';
import { useCalendarPreference, type CalendarSystem } from '@/lib/dates';
import { boundsError, dateToText, isCompleteDateText, parseDateText } from './date-input-model';
import { describedBy } from './described-by';
import { FieldMessages } from './field-messages';
import { type TypedReading, useTypedEntry } from './use-typed-entry';
import { WithTrailing } from './with-trailing';

/** Props of {@link PersianDateField}: an ISO date in, an ISO date (or `''`) out. */
export interface PersianDateFieldProps {
  id: string;
  value: string;
  onChange: (isoDate: string) => void;
  ariaLabel?: string;
  min?: string;
  max?: string;
  disabled?: boolean;
  required?: boolean;
  /** an error owned by the caller (e.g. a range out of order) */
  error?: string | null;
  /** `persian` (default) or `gregorian`: typed in the plant date format instead of the browser's picker */
  calendar?: CalendarSystem;
  /** shown after the input on the same line (e.g. a calendar button) */
  trailing?: ReactNode;
  /** a field sized to a 10-character date, for toolbars (32 px like every control since P01 D3) */
  compact?: boolean;
}

/** Typed text → ISO date, refused when unreadable or outside `[min, max]`. */
function readDate(text: string, calendar: CalendarSystem, min?: string, max?: string): TypedReading {
  const parsed = parseDateText(text, calendar);
  return { value: parsed.value, error: parsed.error ?? boundsError(parsed.value, calendar, min, max) };
}

/**
 * Text entry in the plant date format: Jalali `YYYY/MM/DD` (Latin or Persian digits, `/` or `-`) with the
 * Gregorian equivalent as a hint, or Gregorian `YYYY-MM-DD`. A whole 10-character date is taken as it is typed; other
 * text is read on blur and Enter, and unreadable text stays visible with an inline error (`useTypedEntry`).
 */
export function PersianDateField({ id, value, onChange, ariaLabel, min, max, disabled, required, error, calendar = 'persian', trailing, compact }: PersianDateFieldProps) {
  const { digits } = useCalendarPreference();
  const hintId = useId();
  const errorId = useId();
  const entry = useTypedEntry({
    value,
    onChange,
    read: (text) => readDate(text, calendar, min, max),
    complete: isCompleteDateText,
    show: (iso) => dateToText(iso, calendar, digits),
  });

  const shownError = entry.error ?? error ?? null;
  const hint = calendar === 'persian' && value && !entry.error ? `Gregorian ${value}` : null;
  const messages = { hintId, hint, errorId, error: shownError };
  return (
    <div>
      <WithTrailing trailing={trailing}>
        <Input
          id={id}
          type="text"
          // a toolbar date is as wide as its 10 characters, not its column (UI review X1)
          className={compact ? 'w-[8.5rem] md:w-[7.5rem]' : undefined}
          inputMode="numeric"
          autoComplete="off"
          placeholder={calendar === 'persian' ? 'YYYY/MM/DD' : 'YYYY-MM-DD'}
          dir="ltr"
          value={entry.text}
          aria-label={ariaLabel}
          aria-invalid={shownError !== null}
          aria-describedby={describedBy(messages)}
          aria-required={required || undefined}
          disabled={disabled}
          onChange={(event) => entry.type(event.target.value)}
          onBlur={entry.commit}
          onKeyDown={entry.onKeyDown}
        />
      </WithTrailing>
      <FieldMessages {...messages} />
    </div>
  );
}
