import type { EquipmentReadinessQuery } from '@/api/v2/queries/equipment-readiness';
import { DAY_MS } from '@/api/v2/queries/time-window';
import type { ReadinessCheckView, ReadinessStatus } from '@/api/v2/types/equipment-readiness';
import { rangeFromDates, type InstantRange } from '@/features/ux-kit/date-inputs';
import type { PlantDaysWindow } from '@/features/ux-kit/use-plant-days-window';
import { addCalendarDays } from '@/lib/dates';

export interface ReadinessFilters { productId: string; operatingMode: string; range: InstantRange }
/** The window field's text when the window is out of order or longer than 31 whole days (page 43 ruling 3). */
export const WINDOW_ERROR = 'Choose an ordered window of at most 31 whole days.';
export const STATUS_LABELS: Record<ReadinessStatus, string> = { ready: 'Passed', missing: 'Missing', needs_attention: 'Needs attention', not_checked: 'Not checked', optional: 'Optional' };
export function stepReadiness(checks: ReadinessCheckView[]): ReadinessStatus {
  if (!checks.length) return 'not_checked';
  for (const status of ['missing', 'needs_attention', 'not_checked', 'optional'] as const) if (checks.some((check) => check.status === status)) return status;
  return 'ready';
}
export function validReadinessRange(range: InstantRange): boolean {
  if (!range) return false;
  const span = Date.parse(range.to ?? '') - Date.parse(range.from ?? '');
  return span > 0 && span <= 31 * DAY_MS;
}
/**
 * The default readiness window: the last whole production day before `today` (the server clock's production day,
 * `clock.operationalDate`), as the inclusive day picker shows it (QA L14: "To (inclusive)"). The picker holds
 * calendar dates; the server cuts their production-day window when the query is sent (QA re-test N2, Task 1.8b).
 */
export function lastPlantDay(timezone: string, today: string): InstantRange {
  const day = addCalendarDays(today, -1);
  return rangeFromDates({ start: day, end: day }, timezone);
}
/** The request over `window`, the server's window of the picked production days; null without it or for an invalid pick. */
export function readinessQuery(unitId: string, filters: ReadinessFilters, window: PlantDaysWindow | null): EquipmentReadinessQuery | null {
  if (!validReadinessRange(filters.range) || !window) return null;
  return { unitId, productId: filters.productId || undefined, operatingMode: filters.operatingMode, from: window.from, to: window.to };
}
