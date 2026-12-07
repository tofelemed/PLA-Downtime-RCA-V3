import { V2ApiError } from '@/api/v2/errors';

/** The plant clock's refusals that mean "not set up yet", never a failure to retry (Tasks 1.3–1.7). */
const NOT_CONFIGURED = new Set(['NO_PUBLISHED_CALENDAR', 'PLANT_TIMEZONE_MISSING']);

/**
 * True for a 422 NO_PUBLISHED_CALENDAR / PLANT_TIMEZONE_MISSING: the page says what to set up. Any other error (network,
 * 500, 403, ...) is a failure shown with Retry, never as "not configured" (1.9 review fix 14).
 */
export function isPlantNotConfigured(error: unknown): boolean {
  return error instanceof V2ApiError && error.status === 422 && NOT_CONFIGURED.has(error.code);
}
