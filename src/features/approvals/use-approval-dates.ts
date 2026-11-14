import { useMemo, useState } from 'react';
import { withYearOutside } from '@/features/event-hub/model/list-date';
import { useShortForms } from '@/features/ux-kit/format/use-short-forms';
import { usePlantTimezone } from '@/features/ux-kit/use-plant-timezone';
import { useCalendarPreference } from '@/lib/dates';
import type { TitleDates } from './model/approval-titles';

/**
 * The plant's short forms for the approval pages (page 41 rulings 9, 13): titles with their production day, and times
 * as "18 Oct 19:39", each with the year only outside the current plant year; the zone is named once by the shell.
 */
export function useApprovalDates(): { titleDates: TitleDates; shortDateTime: (iso: string | null | undefined) => string } {
  const { timezone } = usePlantTimezone();
  const pref = useCalendarPreference();
  const { shortDateTime } = useShortForms(timezone);
  const [now] = useState(() => new Date().toISOString());
  const titleDates = useMemo(() => {
    const outside = withYearOutside({ timeZone: timezone, ...pref }, now);
    return { ...pref, withYear: (day: string) => outside(day) };
  }, [timezone, pref, now]);
  return { titleDates, shortDateTime };
}
