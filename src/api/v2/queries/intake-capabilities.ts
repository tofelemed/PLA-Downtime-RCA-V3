import { useQuery } from '@tanstack/react-query';
import type { IntakeCapabilitiesView } from '../types/intake-capabilities';
import { v2 } from '../v2';
import { v2Keys } from './query-keys';
import { STALE_TIME } from './stale-times';
import { useV2TenantId } from './use-v2-tenant';

/** The MQTT gateway contract this deployment decodes (P3 3.3a); kept under the connections resource. */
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
