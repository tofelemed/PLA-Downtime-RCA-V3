import { DatePickerField, datesFromRange, rangeFromDates, type InstantRange, type LocalDateRange } from '@/features/ux-kit/date-inputs';

export interface ReadinessWindowFieldProps {
  range: InstantRange;
  timeZone: string;
  onChange: (range: InstantRange) => void;
  /** a window longer than 31 days: said beside the fields, and the checks are not sent */
  error: string | null;
}

/** The days stay in order: a From after To, or a To before From, makes the window that one day. */
function ordered(days: LocalDateRange, part: 'start' | 'end', isoDate: string): LocalDateRange {
  const next = { ...days, [part]: isoDate };
  return next.start && next.end && next.start > next.end ? { start: isoDate, end: isoDate } : next;
}

const WINDOW_RULE = 'Whole production days, at most 31.';

/**
 * The readiness window: From and To production days picked from a calendar only (owner 13 Dec 2026, no typing), the
 * window rule on hover. It is the checks' own scope (at most 31 whole days), not an analysis window, so it stays on the
 * card instead of following the header window.
 */
export function ReadinessWindowField({ range, timeZone, onChange, error }: ReadinessWindowFieldProps) {
  const days = datesFromRange(range, timeZone);
  const set = (part: 'start' | 'end') => (isoDate: string) => onChange(rangeFromDates(ordered(days, part, isoDate), timeZone));
  return (
    <div role="group" aria-label="Window" title={WINDOW_RULE} className="flex flex-wrap items-center gap-2" data-testid="readiness-window">
      <DatePickerField label="From" value={days.start} onChange={set('start')} testId="readiness-from" />
      <span aria-hidden className="text-muted-foreground">
        –
      </span>
      <DatePickerField label="To" value={days.end} onChange={set('end')} testId="readiness-to" />
      {error && (
        <p role="alert" className="text-xs text-status-danger-fg" data-testid="readiness-window-error">
          {error}
        </p>
      )}
    </div>
  );
}
