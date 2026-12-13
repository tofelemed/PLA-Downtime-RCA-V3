import { PageDatesChip } from '@/features/ux-kit/global-window';
import type { EventFilterState } from '../model/event-filters';
import { ShiftSelect, type PickedWindow } from './shift-select';

export interface EventRangeControlProps {
  filters: EventFilterState;
  /** the page's own window is in force (a shift, a drill link's window) */
  custom: boolean;
  onChange: (next: EventFilterState) => void;
  /** back to the header's window */
  onClear: () => void;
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

/**
 * The list's own window (owner 13 Dec 2026, round 3): dates are the header's ("Custom range" there), so the page keeps
 * only a shift of the one chosen unit, and "Clear dates ×" while a shift or a link's dates override the header window.
 */
export function EventRangeControl({ filters, custom, onChange, onClear }: EventRangeControlProps) {
  const unitId = filters.unitIds.length === 1 ? filters.unitIds[0] : null;
  if (!unitId && !custom) return null;
  return (
    <div role="group" aria-label="Dates" className="flex flex-wrap items-center gap-2" data-testid="event-range">
      {unitId && <ShiftSelect unitId={unitId} from={filters.from} to={filters.to} onChoose={(window) => onChange(pageWindowOf(filters, window))} />}
      {custom && <PageDatesChip onClear={onClear} testId="event-custom-clear" />}
    </div>
  );
}
