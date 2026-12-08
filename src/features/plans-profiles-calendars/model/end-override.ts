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

/** A copy of the version with its days cleared, or, to end a unit override (7.2a), its days kept and ending on the next production day. */
export function newVersionSeed(version: CalendarVersionView, endOverride: boolean, plantToday: string): CalendarDraft {
  if (endOverride && version.unitId) return endOverrideDraft(version, earliestEndDate(plantToday));
  return { ...draftOf(version), effectiveFrom: '' };
}
