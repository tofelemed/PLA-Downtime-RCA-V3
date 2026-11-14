import type { ShiftTemplate } from '@/api/v2/types/calendars';

/** "Site calendar" or "HDPE Extruder 1 · own calendar" (page 52 ruling 22: "own calendar", never "override"). */
export const calendarScopeText = (unitId: string | null, unitName: (id: string) => string) => (unitId ? `${unitName(unitId)} · own calendar` : 'Site calendar');

/** "00:00 next day (24 h)" for equal times, "06:00 next day" for an end at or before its start (the server's rule; ruling 17). */
export function shiftEndText(shift: Pick<ShiftTemplate, 'startLocal' | 'endLocal'>): string {
  if (shift.endLocal === shift.startLocal) return `${shift.endLocal} next day (24 h)`;
  return shift.endLocal < shift.startLocal ? `${shift.endLocal} next day` : shift.endLocal;
}
