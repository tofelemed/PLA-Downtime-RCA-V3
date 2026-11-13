import { dateToText } from '@/features/ux-kit/date-inputs/date-input-model';
import { useCalendarPreference } from '@/lib/dates';
import { outsidePlanMessage } from '../model/period-grid-params';

export interface OutsidePlanNoteProps {
  /** the "Go to date" of the address */
  date: string;
  /** inclusive plant dates of the plan window */
  bounds: { min: string; max: string };
}

/**
 * "<date> is outside this plan (<min> – <max>): showing it from the plan start." — the band's last line at every width
 * (page 9 ruling 8), so it stays on screen while the filters are folded on a phone.
 */
export function OutsidePlanNote({ date, bounds }: OutsidePlanNoteProps) {
  const { calendar, digits } = useCalendarPreference();
  const outside = outsidePlanMessage(date, bounds, (value) => dateToText(value, calendar, digits));
  if (!outside) return null;
  return (
    <p role="status" className="text-xs text-muted-foreground" data-testid="grid-date-outside">
      {outside}
    </p>
  );
}
