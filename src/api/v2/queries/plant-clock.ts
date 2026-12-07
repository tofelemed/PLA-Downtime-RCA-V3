import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { v2Request } from '../client';
import type { PlantClockView, PlantDayRange } from '../types/plant-clock';
import { v2Keys } from './query-keys';
import { STALE_TIME } from './stale-times';
import { useV2TenantId } from './use-v2-tenant';

/** Refetch period of "now": the production day rolls at the plant day start without a page reload. */
const CLOCK_REFRESH_MS = 60_000;

const fetchClock = async (signal: AbortSignal, query?: { fromDate: string; toDate: string }) =>
  (await v2Request<PlantClockView>({ method: 'GET', path: '/plant-clock', query, signal })).data;

/**
 * The acting plant's clock as the server computes it (Task 1.3): time zone, today's production day, day start,
 * week and month keys. The browser never derives a production day itself.
 */
export function usePlantClock(): { clock: PlantClockView | null; loading: boolean; error: unknown; refetch: () => void } {
  const tenantId = useV2TenantId();
  const query = useQuery({
    queryKey: v2Keys.resource(tenantId ?? '-', 'plant-clock'),
    enabled: Boolean(tenantId),
    staleTime: STALE_TIME['plant-clock'],
    refetchInterval: CLOCK_REFRESH_MS,
    queryFn: ({ signal }) => fetchClock(signal),
  });
  // pending until the first answer, also while the acting tenant restores (never a guessed zone meanwhile)
  return { clock: query.data ?? null, loading: query.isPending, error: query.error, refetch: () => void query.refetch() };
}

/**
 * The UTC window of the production days `fromDate`…`toDate` (inclusive) from the server; idle until both are set.
 * A new pair keeps the previous answer until its own arrives (a page does not unmount at the production-day
 * rollover), so a consumer that needs exactly these dates compares `range.fromDate` / `range.toDate`. A refused
 * range (422 NO_PUBLISHED_CALENDAR, an invalid date, ...) is `error`.
 */
export function usePlantDayRange(fromDate: string | null, toDate: string | null): { range: PlantDayRange | null; loading: boolean; error: unknown } {
  const tenantId = useV2TenantId();
  const days = fromDate && toDate ? { fromDate, toDate } : undefined;
  const query = useQuery({
    queryKey: [...v2Keys.resource(tenantId ?? '-', 'plant-clock'), 'range', fromDate, toDate] as const,
    enabled: Boolean(tenantId && days),
    staleTime: STALE_TIME['plant-clock'],
    placeholderData: keepPreviousData,
    queryFn: ({ signal }) => fetchClock(signal, days),
  });
  return { range: query.data?.range ?? null, loading: Boolean(days) && query.isPending, error: days ? query.error : null };
}
