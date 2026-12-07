import { usePlantClock } from '@/api/v2/queries/plant-clock';

export interface PlantTimezone {
  timezone: string;
  /** `plant`: the server plant clock's zone; `utc-fallback` (the clock failed) is labelled in the UI, never silently assumed */
  source: 'plant' | 'utc-fallback';
}

/**
 * The plant display timezone (D03), from the server plant clock (Task 1.8a). While the clock loads the zone reads
 * UTC with `loading`; only a failed clock (no plant zone, 422 PLANT_TIMEZONE_MISSING) is a labelled UTC fallback.
 */
export function usePlantTimezone(): PlantTimezone & { loading: boolean } {
  const { clock, loading, error } = usePlantClock();
  if (clock?.timeZone) return { timezone: clock.timeZone, source: 'plant', loading };
  // an answer without a zone is as unknown as a failed one
  return { timezone: 'UTC', source: error || clock ? 'utc-fallback' : 'plant', loading };
}
