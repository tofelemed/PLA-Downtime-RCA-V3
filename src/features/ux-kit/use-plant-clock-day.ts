import { usePlantClock } from '@/api/v2/queries/plant-clock';

/** The server plant clock's production day: its day start and today's date; null while loading or not configured. */
export interface PlantClockDay {
  dayStart: string | null;
  today: string | null;
  loading: boolean;
}

/** Today's production day and its day start from the server plant clock (Task 1.8b); never a browser guess. */
export function usePlantClockDay(): PlantClockDay {
  const { clock, loading } = usePlantClock();
  return { dayStart: clock?.dayStart ?? null, today: clock?.operationalDate ?? null, loading };
}
