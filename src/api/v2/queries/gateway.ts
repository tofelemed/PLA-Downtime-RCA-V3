import { useInfiniteQuery, useQuery, type InfiniteData, type QueryKey } from '@tanstack/react-query';
import { v2Request } from '../client';
import type { CodeAliasCreateBody, CodeAliasListView, CodeAliasView, GatewayAlertPageView, GatewayHealthView } from '../types/gateway';
import { v2 } from '../v2';
import { v2Keys } from './query-keys';
import { STALE_TIME } from './stale-times';
import { useV2Command } from './use-v2-command';
import { useV2TenantId } from './use-v2-tenant';

/** Gateway health is polled while the tab is open: heartbeats arrive every minute or so. */
export const GATEWAY_HEALTH_REFETCH_MS = 30_000;

/** The alias table of a gateway connection (06 §4.2), kept under the connections resource. */
export function useCodeAliases(connectionId: string) {
  const tenantId = useV2TenantId();
  return useQuery({
    queryKey: v2Keys.detail(tenantId ?? '-', 'connections', connectionId, 'code-aliases'),
    enabled: Boolean(tenantId),
    staleTime: STALE_TIME.connections,
    queryFn: async ({ signal }) =>
      (await v2.get<CodeAliasListView, '/api/v2/connections/{id}/code-aliases'>('/api/v2/connections/{id}/code-aliases', { path: { id: connectionId }, signal })).data,
  });
}

function useAliasCommand<TInput, TResult>(run: (input: TInput, idempotencyKey: string) => Promise<TResult>) {
  const tenantId = useV2TenantId();
  return useV2Command<TInput, TResult>({
    run: ({ input, idempotencyKey }) => run(input, idempotencyKey),
    changes: () => (tenantId ? { tenantId, entityType: 'integration_connection' } : null),
  });
}

/** Binds a code the gateway sends to a plant code (422 ALIAS_TARGET_UNKNOWN, 409 ALIAS_EXISTS). */
export function useCreateCodeAlias(connectionId: string) {
  return useAliasCommand<CodeAliasCreateBody, CodeAliasView>(async (body, idempotencyKey) =>
    (await v2.post<CodeAliasView, '/api/v2/connections/{id}/code-aliases'>('/api/v2/connections/{id}/code-aliases', { path: { id: connectionId }, body, idempotencyKey })).data,
  );
}

/** Removes an alias; later messages are looked up as sent. */
export function useDeleteCodeAlias(connectionId: string) {
  return useAliasCommand<string, void>(async (aliasId) => {
    await v2Request<void>({ method: 'DELETE', path: `/connections/${encodeURIComponent(connectionId)}/code-aliases/${encodeURIComponent(aliasId)}` });
  });
}

/** The gateway feed of a connection: gateways, arrivals, point issues and open alerts; refreshed every 30 s. */
export function useGatewayHealth(connectionId: string) {
  const tenantId = useV2TenantId();
  return useQuery({
    queryKey: v2Keys.detail(tenantId ?? '-', 'connections', connectionId, 'gateway-health'),
    enabled: Boolean(tenantId),
    refetchInterval: GATEWAY_HEALTH_REFETCH_MS,
    queryFn: async ({ signal }) =>
      (await v2.get<GatewayHealthView, '/api/v2/connections/{id}/gateway-health'>('/api/v2/connections/{id}/gateway-health', { path: { id: connectionId }, signal })).data,
  });
}

/**
 * Older open feed alerts of a connection (P3 fix wave): keyset pages after the health read's first page, starting at
 * its `alertsNextCursor`; fetched only once a person asks for them.
 */
export function useOlderGatewayAlerts(connectionId: string, firstCursor: string | null, enabled: boolean) {
  const tenantId = useV2TenantId();
  return useInfiniteQuery<GatewayAlertPageView, Error, InfiniteData<GatewayAlertPageView, string | null>, QueryKey, string | null>({
    queryKey: v2Keys.detail(tenantId ?? '-', 'connections', connectionId, `gateway-alerts:${firstCursor ?? ''}`),
    enabled: Boolean(tenantId && firstCursor && enabled),
    initialPageParam: firstCursor,
    queryFn: async ({ pageParam, signal }) =>
      (
        await v2Request<GatewayAlertPageView>({
          method: 'GET',
          path: `/connections/${encodeURIComponent(connectionId)}/gateway-health/alerts`,
          query: pageParam ? { cursor: pageParam } : {},
          signal,
        })
      ).data,
    getNextPageParam: (last) => last.nextCursor ?? null,
  });
}
