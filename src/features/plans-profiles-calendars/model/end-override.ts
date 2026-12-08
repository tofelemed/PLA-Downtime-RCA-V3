import type { CalendarVersionView } from '@/api/v2/types/calendars';
import { addCalendarDays } from '@/lib/dates/zoned-time';
import { draftOf, type CalendarDraft } from './calendar-draft';

/**
 * "End this override" (7.2a, T09): a new version of the unit's calendar with the same content and first day, ending on
 * `endDate` (exclusive). Once published it is the unit's newest version, so the site calendar applies from `endDate`.
 */
export function endOverrideDraft(version: CalendarVersionView, endDate: string): CalendarDraft {
  return { ...draftOf(version), effectiveTo: endDate };
}

/** The first date an override may end on: the next operational date after the plant's today. */
export function earliestEndDate(plantToday: string): string {
  return addCalendarDays(plantToday, 1);
}
