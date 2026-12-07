import { useQuery } from '@tanstack/react-query';
import type { IntakeCapabilitiesView } from '../types/intake-capabilities';
import { v2 } from '../v2';
import { v2Keys } from './query-keys';
import { STALE_TIME } from './stale-times';
import { useV2TenantId } from './use-v2-tenant';

/** Which intake paths this deployment runs (`LEGACY_INTAKE_ENABLED`, P3 3.2); kept under the connections resource. */
export function useIntakeCapabilities() {
  const tenantId = useV2TenantId();
  return useQuery({
    queryKey: v2Keys.detail(tenantId ?? '-', 'connections', 'capabilities'),
    enabled: Boolean(tenantId),
    staleTime: STALE_TIME.connections,
    queryFn: async ({ signal }) =>
      (await v2.get<IntakeCapabilitiesView, '/api/v2/intake/capabilities'>('/api/v2/intake/capabilities', { signal })).data,
  });
}

/**
 * Whether PI Web API, source mappings and the other legacy intake paths are offered. False until the answer is
 * known: the server default is off, so the console never shows a path it would then refuse.
 */
export function useLegacyIntakeEnabled(): boolean {
  return useIntakeCapabilities().data?.legacyIntakeEnabled === true;
}
