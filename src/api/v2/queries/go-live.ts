import { useQuery } from '@tanstack/react-query';
import type { MasterUnitView } from '@/features/master-data/api/master-data-types';
import { v2Request } from '../client';
import type { GoLiveCheckV2View } from '../types/equipment-readiness';
import { v2 } from '../v2';
import { v2Keys } from './query-keys';
import { useV2Command } from './use-v2-command';
import { useV2TenantId } from './use-v2-tenant';

/** The go-live gate of one unit (7.8): read-only, refreshed like the readiness snapshot. */
export function useGoLiveCheck(unitId: string | null) {
  const tenantId = useV2TenantId();
  return useQuery({
    queryKey: v2Keys.list(tenantId ?? '-', 'master-data', { scope: { unitIds: unitId ? [unitId] : [] }, filters: { kind: 'go-live', unitId } }),
    enabled: Boolean(tenantId && unitId),
    staleTime: 0,
    refetchOnWindowFocus: true,
    refetchInterval: 60_000,
    refetchIntervalInBackground: false,
    retry: 1,
    queryFn: async ({ signal }) => (await v2.get<GoLiveCheckV2View, '/api/v2/equipment-setup/go-live'>('/api/v2/equipment-setup/go-live', { query: { unitId: unitId! }, signal })).data,
  });
}

/** Marks a unit live; the server re-runs the gate (422 READINESS_FAILED, 409 UNIT_ALREADY_LIVE). */
export function useGoLive() {
  const tenantId = useV2TenantId();
  return useV2Command<string, MasterUnitView>({
    run: async ({ input, idempotencyKey }) => (await v2Request<MasterUnitView>({ method: 'POST', path: `/units/${encodeURIComponent(input)}/go-live`, body: {}, idempotencyKey })).data,
    changes: (unitId) => (tenantId ? { tenantId, entityType: 'unit', entityId: unitId } : null),
    retries: 0,
  });
}
