import { usePlantClock } from '@/api/v2/queries/plant-clock';
import { isPlantNotConfigured } from './plant-clock-refusal';

/** The server plant clock's production day: its day start and today's date; null while loading or not configured. */
export interface PlantClockDay {
  dayStart: string | null;
  today: string | null;
  loading: boolean;
  /** the clock failed (not a "not configured" refusal): shown with `retry`, never as "not configured" */
  error: unknown;
  retry: () => void;
}

/** Today's production day and its day start from the server plant clock (Task 1.8b); never a browser guess. */
export function usePlantClockDay(): PlantClockDay {
  const { clock, loading, error, refetch } = usePlantClock();
  const failed = error && !isPlantNotConfigured(error) ? error : null;
  return { dayStart: clock?.dayStart ?? null, today: clock?.operationalDate ?? null, loading, error: failed, retry: refetch };
}
