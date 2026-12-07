import { usePlantClock } from '@/api/v2/queries/plant-clock';
import { Label } from '@/components/ui/label';
import type { MonthCloseView } from '@/api/v2/types/month-close';
import { BandStepper } from '@/features/plan-dashboard/components/band-stepper';
import { PlantMonthInput } from '@/features/ux-kit/date-inputs/plant-month-input';
import { useCalendarPreference } from '@/lib/dates';
import { UiIcon } from '@/lib/icons';
import { monthLabelOf } from '../model/month-label';

/**
 * The band's month (page 37 rulings 2, 28; Ask 2): the plant month field in the close calendar (24 months back from
 * the server's current plant month, `clock.monthKey`, Task 1.8b; the shown month until the clock answers), then ‹ the newer and › the older month (keys from the server), as the shared band steppers
 * (UI review 37.3: 36 px like the month field).
 */
export function MonthNav({ view, onSelect }: { view: MonthCloseView; onSelect: (month: string) => void }) {
  const pref = useCalendarPreference();
  const latest = usePlantClock().clock?.monthKey ?? view.monthKey;
  const label = (monthKey: string) => monthLabelOf(monthKey, view.calendar, pref.digits);
  return (
    <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto" data-testid="month-nav">
      <div className="min-w-0 flex-1 sm:w-44 sm:flex-none" data-testid="month-label" data-month={view.monthKey}>
        <Label htmlFor="close-month" className="sr-only">
          Month
        </Label>
        <PlantMonthInput id="close-month" value={view.monthKey} calendar={view.calendar} latest={latest} onChange={onSelect} />
      </div>
      <BandStepper label={`Newer month: ${label(view.nextMonthKey)}`} reason={null} action={{ onClick: () => onSelect(view.nextMonthKey) }} attrs={{ 'data-testid': 'month-next' }}>
        <UiIcon.previous aria-hidden="true" className="h-4 w-4" />
      </BandStepper>
      <BandStepper label={`Older month: ${label(view.previousMonthKey)}`} reason={null} action={{ onClick: () => onSelect(view.previousMonthKey) }} attrs={{ 'data-testid': 'month-previous' }}>
        <UiIcon.next aria-hidden="true" className="h-4 w-4" />
      </BandStepper>
    </div>
  );
}
