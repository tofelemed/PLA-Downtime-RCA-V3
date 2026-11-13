import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import type { MonthCloseView } from '@/api/v2/types/month-close';
import { PlantMonthInput } from '@/features/ux-kit/date-inputs/plant-month-input';
import { currentPlantMonth, useCalendarPreference } from '@/lib/dates';
import { UiIcon } from '@/lib/icons';
import { monthLabelOf } from '../model/month-label';

/**
 * The band's month (page 37 rulings 2, 28; Ask 2): the plant month field in the close calendar (24 months back from
 * the current plant month), then ‹ the newer and › the older month (keys from the server).
 */
export function MonthNav({ view, onSelect }: { view: MonthCloseView; onSelect: (month: string) => void }) {
  const pref = useCalendarPreference();
  const label = (monthKey: string) => monthLabelOf(monthKey, view.calendar, pref.digits);
  return (
    <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto" data-testid="month-nav">
      <div className="min-w-0 flex-1 sm:w-44 sm:flex-none" data-testid="month-label" data-month={view.monthKey}>
        <Label htmlFor="close-month" className="sr-only">
          Month
        </Label>
        <PlantMonthInput id="close-month" value={view.monthKey} calendar={view.calendar} latest={currentPlantMonth(view.deadlines.timezone, view.calendar)} onChange={onSelect} />
      </div>
      <Button type="button" variant="outline" size="icon" className="h-10 w-10" data-testid="month-next" aria-label={`Newer month: ${label(view.nextMonthKey)}`} onClick={() => onSelect(view.nextMonthKey)}>
        <UiIcon.previous aria-hidden="true" className="h-4 w-4" />
      </Button>
      <Button type="button" variant="outline" size="icon" className="h-10 w-10" data-testid="month-previous" aria-label={`Older month: ${label(view.previousMonthKey)}`} onClick={() => onSelect(view.previousMonthKey)}>
        <UiIcon.next aria-hidden="true" className="h-4 w-4" />
      </Button>
    </div>
  );
}
