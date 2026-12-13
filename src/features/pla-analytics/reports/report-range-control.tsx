import { DatePickerField, type LocalDateRange } from '@/features/ux-kit/date-inputs';
import { InlineError } from '@/features/ux-kit/errors';
import { usePickedPlantDays } from '@/features/ux-kit/use-picked-plant-days';
import { ActionIcon } from '@/lib/icons';
import { CHOSEN_DATES, type AnalyticsScope } from '../model/analytics-scope';
import { plantDaysOf } from '../model/window-range';

export interface ReportRangeControlProps {
  scope: AnalyticsScope;
  /** the page's own range is in force */
  custom: boolean;
  timeZone: string;
  dayStart: string | null;
  onChange: (patch: Partial<AnalyticsScope>) => void;
  /** back to the header window */
  onClear: () => void;
}

/** Keeps a range in order: a From after To, or a To before From, makes the range that one day. */
function ordered(days: LocalDateRange, part: 'start' | 'end', isoDate: string): LocalDateRange {
  const next = { ...days, [part]: isoDate };
  return next.start && next.end && next.start > next.end ? { start: isoDate, end: isoDate } : next;
}

/**
 * The report's dates (owner P01 D2, 13 Dec 2026): the production days in force — the header window's, or the page's
 * own range — picked from a calendar only. Picking a day starts the page range ("Custom range ×" puts the header window
 * back). The server cuts the picked days' window (Task 1.8b); a refused pick says why and the window stays.
 */
export function ReportRangeControl({ scope, custom, timeZone, dayStart, onChange, onClear }: ReportRangeControlProps) {
  const days = plantDaysOf(scope, timeZone, dayStart);
  const { pick, refused } = usePickedPlantDays((window) => onChange({ ...window, windowLabel: CHOSEN_DATES }));
  const set = (part: 'start' | 'end') => (isoDate: string) => pick(ordered(days, part, isoDate));
  return (
    <div role="group" aria-label="Dates" className="flex flex-wrap items-center gap-2" data-testid="report-range">
      <DatePickerField label="From" value={days.start} onChange={set('start')} testId="report-from" />
      <span aria-hidden className="text-muted-foreground">
        –
      </span>
      <DatePickerField label="To" value={days.end} onChange={set('end')} testId="report-to" />
      {custom && (
        <button
          type="button"
          onClick={onClear}
          className="inline-flex h-7 items-center gap-1 rounded-full border bg-muted px-2.5 text-xs font-medium hover:bg-muted/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          aria-label="Custom range: clear it to use the header window"
          data-testid="report-custom-clear"
        >
          Custom range
          <ActionIcon.close className="h-3.5 w-3.5" aria-hidden />
        </button>
      )}
      {refused ? <InlineError error={refused} className="self-center" /> : null}
    </div>
  );
}
