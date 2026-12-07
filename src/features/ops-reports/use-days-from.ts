import { useMemo } from 'react';
import type { LocalDateRange } from '@/features/ux-kit/date-inputs';
import { usePlantDaysWindow } from '@/features/ux-kit/use-plant-days-window';

/**
 * A report span from the server's start of `days.start` (`GET /v2/plant-clock`, Task 1.8b) to `to`, the report
 * window's own end: month to date, twelve months. Null while the server answers or when `days` is unknown.
 */
export function useDaysFrom(days: LocalDateRange | null, to: string): { from: string; to: string } | null {
  const window = usePlantDaysWindow(days);
  const from = window?.from ?? null;
  return useMemo(() => (from ? { from, to } : null), [from, to]);
}
