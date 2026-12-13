import { usePlantClock } from '@/api/v2/queries/plant-clock';
import { plantDaysOf } from '@/features/pla-analytics/model/window-range';
import { DatePickerField, type LocalDateRange } from '@/features/ux-kit/date-inputs';
import { InlineError } from '@/features/ux-kit/errors';
import { usePickedPlantDays } from '@/features/ux-kit/use-picked-plant-days';
import { ActionIcon } from '@/lib/icons';
import { customRangeStart, type EventFilterState } from '../model/event-filters';
import { useEventHubEnv } from '../use-event-hub-env';
import { ShiftSelect, type PickedWindow } from './shift-select';

/** The label of a range of production days picked on the page. */
export const CUSTOM_RANGE = 'Custom range';

export interface EventRangeControlProps {
  filters: EventFilterState;
  /** the page's own window is in force (picked days, a shift, a drill link's window) */
  custom: boolean;
  onChange: (next: EventFilterState) => void;
  /** back to the header's window */
  onClear: () => void;
}

/** Keeps a range in order: a From after To, or a To before From, makes the range that one day. */
function ordered(days: LocalDateRange, part: 'start' | 'end', isoDate: string): LocalDateRange {
  const next = { ...days, [part]: isoDate };
  return next.start && next.end && next.start > next.end ? { start: isoDate, end: isoDate } : next;
}

/** The page's own window replaces the header's in the filters (and so in the URL). */
const pageWindowOf = (filters: EventFilterState, window: PickedWindow): EventFilterState => ({
  ...filters,
  from: window.from,
  to: window.to,
  windowLabel: window.label,
  relativeWindow: null,
  headerWindow: undefined,
});

/** The production days the list's window touches, as the date fields show them. */
function useShownDays(filters: EventFilterState): LocalDateRange {
  const env = useEventHubEnv();
  const dayStart = usePlantClock().clock?.dayStart ?? null;
  const shown = customRangeStart(filters);
  return shown.from && shown.to ? plantDaysOf({ from: shown.from, to: shown.to }, env.timezone, dayStart) : { start: '', end: '' };
}

function ClearChip({ onClear }: { onClear: () => void }) {
  return (
    <button
      type="button"
      onClick={onClear}
      className="inline-flex h-7 items-center gap-1 rounded-full border bg-muted px-2.5 text-xs font-medium hover:bg-muted/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      aria-label="Custom range: clear it to use the header window"
      data-testid="event-custom-clear"
    >
      {CUSTOM_RANGE}
      <ActionIcon.close className="h-3.5 w-3.5" aria-hidden />
    </button>
  );
}

/**
 * The list's dates (owner P01 D2, as on Reports): the production days in force — the header window's, or the page's own
 * — picked from a calendar only, and a shift of the one chosen unit. A pick overrides the header's window on this page
 * ("Custom range ×" puts it back); the server cuts the picked days (Task 1.8b) and a refused pick says why.
 */
export function EventRangeControl({ filters, custom, onChange, onClear }: EventRangeControlProps) {
  const days = useShownDays(filters);
  const { pick, refused } = usePickedPlantDays((window) => onChange(pageWindowOf(filters, { ...window, label: CUSTOM_RANGE })));
  const set = (part: 'start' | 'end') => (isoDate: string) => pick(ordered(days, part, isoDate));
  const unitId = filters.unitIds.length === 1 ? filters.unitIds[0] : null;
  return (
    <div role="group" aria-label="Dates" className="flex flex-wrap items-center gap-2" data-testid="event-range">
      <DatePickerField label="From" value={days.start} onChange={set('start')} testId="event-from" />
      <span aria-hidden className="text-muted-foreground">
        –
      </span>
      <DatePickerField label="To" value={days.end} onChange={set('end')} testId="event-to" />
      {unitId && <ShiftSelect unitId={unitId} from={filters.from} to={filters.to} onChoose={(window) => onChange(pageWindowOf(filters, window))} />}
      {custom && <ClearChip onClear={onClear} />}
      {refused ? <InlineError error={refused} className="self-center" /> : null}
    </div>
  );
}
