import { useMemo } from 'react';
import { usePlantClock } from '@/api/v2/queries/plant-clock';
import type { PlantMonthClock } from './window-bounds';

/** The server plant clock's zone, day start and month calendar, as the month presets need them; null until it answers. */
export function usePlantMonthClock(): PlantMonthClock | null {
  const { clock } = usePlantClock();
  const timeZone = clock?.timeZone;
  const dayStart = clock?.dayStart ?? null;
  const calendarSystem = clock?.calendarSystem;
  return useMemo(() => (timeZone && calendarSystem ? { timeZone, dayStart, calendarSystem } : null), [timeZone, dayStart, calendarSystem]);
}
