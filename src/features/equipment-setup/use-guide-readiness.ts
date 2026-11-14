import { useEquipmentReadiness } from '@/api/v2/queries/equipment-readiness';
import { useV2TenantId } from '@/api/v2/queries/use-v2-tenant';
import type { EquipmentReadinessView } from '@/api/v2/types/equipment-readiness';
import { useCurrentUserId } from '@/features/auth/use-current-user-id';
import { useOperationalDayStart } from '@/features/ux-kit/use-operational-day-start';
import { usePlantTimezone } from '@/features/ux-kit/use-plant-timezone';
import { readinessQuery, type ReadinessFilters } from './readiness-model';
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
  /** a unit is chosen and the plant's day start is known, but the window is out of order or longer than 31 days */
  invalidWindow: boolean;
  timezone: string;
  dayStart: string | null;
}

/** Today's key: `proact:equipment-readiness:v2:<tenant>:<user>:<unit>` (filters only). */
function storageKeyOf(tenantId: string | null, userId: string | null, unitId: string): string | null {
  if (!unitId || !tenantId || !userId) return null;
  return `proact:equipment-readiness:v2:${tenantId}:${userId}:${unitId}`;
}

/**
 * The readiness scope and checks of the unit chosen in the band (page 43 G3): the band's line 2 and the readiness card
 * share these filters; the step badges read `snapshot`. No request without a unit or with an invalid window.
 */
export function useGuideReadiness(unitId: string): GuideReadiness {
  const storageKey = storageKeyOf(useV2TenantId(), useCurrentUserId(), unitId);
  const { timezone } = usePlantTimezone();
  const dayStart = useOperationalDayStart();
  const [filters, setFilters] = useReadinessFilters(storageKey, timezone, dayStart ?? '00:00');
  const query = storageKey && dayStart !== null ? readinessQuery(unitId, filters, { start: dayStart, timezone }) : null;
  const validWindow = query !== null;
  const readiness = useEquipmentReadiness(query);
  const snapshot = readiness.isError || !validWindow ? null : readiness.data ?? null;
  const invalidWindow = Boolean(storageKey) && dayStart !== null && !validWindow;
  return { unitId, storageKey, filters, setFilters, readiness, snapshot, validWindow, invalidWindow, timezone, dayStart };
}
