import { usePlantClock } from '@/api/v2/queries/plant-clock';

export interface PlantTimezone {
  /** the zone to format and convert with; while `source` is `loading` it is an inert 'UTC', never shown or used as plant time */
  timezone: string;
  /**
   * `plant`: the server plant clock's zone; `utc-fallback` (the clock failed) is labelled in the UI, never silently
   * assumed; `loading`: the clock has not answered yet, so no zone is known (1.9 review fix 10)
   */
  source: 'plant' | 'utc-fallback' | 'loading';
}

/**
 * The plant display timezone (D03), from the server plant clock (Task 1.8a). While the clock loads `source` is
 * `loading`: a form that converts typed plant-local times waits (loading state or disabled submit), a display may show
 * a skeleton. Only a failed clock (no plant zone, 422 PLANT_TIMEZONE_MISSING) is a labelled UTC fallback.
 */
export function usePlantTimezone(): PlantTimezone & { loading: boolean } {
  const { clock, loading, error } = usePlantClock();
  if (clock?.timeZone) return { timezone: clock.timeZone, source: 'plant', loading };
  // an answer without a zone is as unknown as a failed one
  if (error || clock) return { timezone: 'UTC', source: 'utc-fallback', loading: false };
  return { timezone: 'UTC', source: 'loading', loading: true };
}
