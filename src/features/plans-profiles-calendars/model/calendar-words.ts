import type { CalendarVersionView, ShiftTemplate } from '@/api/v2/types/calendars';

/** The calendar of the units without their own: "Plant calendar", or "Site calendar" in a plant that shows its sites. */
export const sharedCalendarName = (showsSites: boolean) => (showsSites ? 'Site calendar' : 'Plant calendar');

/** "Plant calendar" or "HDPE Extruder 1 · own calendar" (page 52 ruling 22: "own calendar", never "override"). */
export const calendarScopeText = (unitId: string | null, unitName: (id: string) => string, showsSites: boolean) =>
  unitId ? `${unitName(unitId)} · own calendar` : sharedCalendarName(showsSites);

/** "00:00 next day (24 h)" for equal times, "06:00 next day" for an end at or before its start (the server's rule; ruling 17). */
export function shiftEndText(shift: Pick<ShiftTemplate, 'startLocal' | 'endLocal'>): string {
  if (shift.endLocal === shift.startLocal) return `${shift.endLocal} next day (24 h)`;
  return shift.endLocal < shift.startLocal ? `${shift.endLocal} next day` : shift.endLocal;
}

/** The state a version's badge shows: "superseded" when the server marks a published version superseded (P4 follow-up 4). */
export const shownVersionState = (version: Pick<CalendarVersionView, 'state' | 'superseded'>) => (version.superseded === true ? 'superseded' : version.state);
