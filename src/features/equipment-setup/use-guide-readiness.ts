import { useEquipmentReadiness } from '@/api/v2/queries/equipment-readiness';
import { useV2TenantId } from '@/api/v2/queries/use-v2-tenant';
import type { EquipmentReadinessView } from '@/api/v2/types/equipment-readiness';
import { useCurrentUserId } from '@/features/auth/use-current-user-id';
import { datesFromRange } from '@/features/ux-kit/date-inputs';
import { usePlantClockDay } from '@/features/ux-kit/use-plant-clock-day';
import { usePlantDaysWindow } from '@/features/ux-kit/use-plant-days-window';
import { usePlantTimezone } from '@/features/ux-kit/use-plant-timezone';
import { readinessQuery, validReadinessRange, type ReadinessFilters } from './readiness-model';
import { useReadinessFilters } from './use-readiness-filters';

export interface GuideReadiness {
  unitId: string;
  /** the filters' sessionStorage key of this plant, user and unit; null while no unit is chosen */
  storageKey: string | null;
  filters: ReadinessFilters;
  setFilters: (filters: ReadinessFilters) => void;
  readiness: ReturnType<typeof useEquipmentReadiness>;
  /** null on an error, an invalid window or no unit: no green check carries over */
  snapshot: EquipmentReadinessView | null;
  validWindow: boolean;
  /** a unit is chosen and the plant clock has answered, but the window is out of order or longer than 31 days */
  invalidWindow: boolean;
  timezone: string;
  /** the server clock's day start; null while it loads or when the plant has none configured */
  dayStart: string | null;
  /** the plant clock failed (not "not configured"): the card shows it with Retry instead of an invalid window */
  clockError: unknown;
  retryClock: () => void;
}

/** Today's key: `proact:equipment-readiness:v2:<tenant>:<user>:<unit>` (filters only). */
function storageKeyOf(tenantId: string | null, userId: string | null, unitId: string): string | null {
  if (!unitId || !tenantId || !userId) return null;
  return `proact:equipment-readiness:v2:${tenantId}:${userId}:${unitId}`;
}

/** The picked days' production-day window from the server (Task 1.8b); null while it loads or for an invalid pick. */
function useReadinessWindow(filters: ReadinessFilters, timezone: string) {
  return usePlantDaysWindow(validReadinessRange(filters.range) ? datesFromRange(filters.range, timezone) : null);
}

/**
 * The readiness scope and checks of the unit chosen in the band (page 43 G3): the band's line 2 and the readiness card
 * share these filters; the step badges read `snapshot`. No request without a unit or with an invalid window.
 */
export function useGuideReadiness(unitId: string): GuideReadiness {
  const storageKey = storageKeyOf(useV2TenantId(), useCurrentUserId(), unitId);
  const { timezone } = usePlantTimezone();
  const { dayStart, today, loading, error: clockError, retry: retryClock } = usePlantClockDay();
  const [filters, setFilters] = useReadinessFilters(storageKey, timezone, today);
  const window = useReadinessWindow(filters, timezone);
  const query = storageKey ? readinessQuery(unitId, filters, window) : null;
  const validWindow = query !== null;
  const readiness = useEquipmentReadiness(query);
  const snapshot = readiness.isError || !validWindow ? null : readiness.data ?? null;
  const invalidWindow = Boolean(storageKey) && !loading && !clockError && !validReadinessRange(filters.range);
  return { unitId, storageKey, filters, setFilters, readiness, snapshot, validWindow, invalidWindow, timezone, dayStart, clockError, retryClock };
}
