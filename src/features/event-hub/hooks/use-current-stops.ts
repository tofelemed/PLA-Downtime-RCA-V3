import { useProductionEvents } from '@/api/v2/queries/production-events';
import { defaultFilters, currentStopsQuery } from '../model/event-filters';
import { useEventHubEnv } from '../use-event-hub-env';

/** The server computes elapsed time as of `asOf`; refreshed every 30 s and on realtime notices. */
const CURRENT_STOPS_REFRESH_MS = 30_000;

/**
 * The ongoing (open) events of the chosen units (§16.2 current stops), independent of any list window: the one query
 * of the current-stops panel, also read by a page that lays itself out around it (the Downtime overview, page 13 F4).
 * Same key, so both share one request.
 */
export function useCurrentStops(unitIds: readonly string[]) {
  const env = useEventHubEnv();
  const filters = { ...defaultFilters({ from: '', to: '', label: '' }), unitIds: [...unitIds] };
  return useProductionEvents(currentStopsQuery(filters), env.timezone, { refetchInterval: CURRENT_STOPS_REFRESH_MS });
}
