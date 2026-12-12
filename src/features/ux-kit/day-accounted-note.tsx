import { Link } from 'react-router-dom';
import type { DayAccountedV2View } from '@/api/v2/types/reports';
import { periodPath } from '@/features/plan-dashboard/model/period-navigation';
import { formatShortDate, useCalendarPreference } from '@/lib/dates';
import { LINK_CLASS } from '@/features/ux-kit/link-class';
import { cn } from '@/lib/utils';

const DAY_ACCOUNTED_TEXT =
  'This day was recorded as one daily total, so there are no separate shift or crew figures. Open the day to see its totals.';

/** One day: a link to its period workspace (`/periods/:periodId` when no plan covers it, owner 8 Dec 2026). */
function DayLink({ day, label }: { day: DayAccountedV2View; label: string }) {
  return (
    <Link to={periodPath(day.planId, day.periodId)} data-testid="day-accounted-day" className={cn(LINK_CLASS, 'font-medium')}>
      {label}
    </Link>
  );
}

/**
 * P4 4.10a (F4): over a shift or crew view, the days of the window accounted as one daily total, which have no shift
 * or crew row, each opening its period. Renders nothing when there is none.
 */
export function DayAccountedNote({ days }: { days: readonly DayAccountedV2View[] }) {
  const pref = useCalendarPreference();
  if (days.length === 0) return null;
  return (
    <div className="space-y-1 text-sm text-muted-foreground" data-testid="day-accounted-note">
      <p>{DAY_ACCOUNTED_TEXT}</p>
      <p className="flex flex-wrap gap-x-3 gap-y-1">
        {days.map((day) => (
          <DayLink key={day.periodId} day={day} label={formatShortDate(day.localDate, pref, true)} />
        ))}
      </p>
    </div>
  );
}
