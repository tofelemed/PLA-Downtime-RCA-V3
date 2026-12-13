import { usePlantClock } from '@/api/v2/queries/plant-clock';
import type { MonthCloseView } from '@/api/v2/types/month-close';
import { BandSelect } from '@/features/pla-analytics/components/band-select';
import { parsePlantMonth, shiftPlantMonth, useCalendarPreference } from '@/lib/dates';
import { monthLabelOf } from '../model/month-label';

const SPAN = 24;

/** The months offered: 24 back from the plant's current month, and the shown month when it is outside them. */
function monthsOf(latest: string, value: string): string[] {
  const months = Array.from({ length: SPAN }, (_, i) => shiftPlantMonth(latest, i));
  if (!months.includes(value) && parsePlantMonth(value)) months.unshift(value);
  return months;
}

/**
 * The month of the close (owner decision 1, 13 Dec 2026): one dropdown at the top right of the page, no ‹ › steppers,
 * in the close calendar (page 37 ruling 28) with the plant's digits, back from the server's current plant month.
 */
export function CloseMonthSelect({ view, onSelect }: { view: Pick<MonthCloseView, 'monthKey' | 'calendar'>; onSelect: (month: string) => void }) {
  const { digits } = useCalendarPreference();
  const latest = usePlantClock().clock?.monthKey ?? view.monthKey;
  return (
    <div data-testid="month-label" data-month={view.monthKey}>
      <BandSelect id="close-month" label="Month" value={view.monthKey} options={monthsOf(latest, view.monthKey)} labelOf={(key) => monthLabelOf(key, view.calendar, digits)} onChange={onSelect} />
    </div>
  );
}
