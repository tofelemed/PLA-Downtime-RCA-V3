import { useQuery } from '@tanstack/react-query';
import { v2Request } from '../client';
import type { UserView } from '../types/administration';
import type { ListResponse } from '../types/envelopes';
import type { CreateRoleDelegationInput, DelegableRole, RoleDelegationView } from '../types/role-delegations';
import { v2Keys } from './query-keys';
import { STALE_TIME } from './stale-times';
import { usePagedQuery } from './use-paged-query';
import { useV2Command } from './use-v2-command';
import { useV2TenantId } from './use-v2-tenant';

/** SME R1 / R6: the plant's delegations (`in_force` or all), newest first, keyset pages of 20 (page 61 ruling 11). */
export function useRoleDelegations(state: 'in_force' | 'all') {
  return usePagedQuery<RoleDelegationView>({
    resource: 'user-scopes',
    path: '/role-delegations',
    query: { state },
    key: { filters: { kind: 'role-delegations', state } },
  });
}

/**
 * The active members holding one of `roles` in the plant, with their plant roles (`GET /v2/users?plantRoles=`, page 60
 * B1): an administrator's "Hands over" choices on a new delegation (page 61 ruling 9). Off until `enabled`.
 */
export function useRoleHolders(roles: readonly DelegableRole[], enabled: boolean) {
  const tenantId = useV2TenantId();
  return useQuery({
    queryKey: v2Keys.list(tenantId ?? '-', 'users', { filters: { holders: [...roles] } }),
    enabled: Boolean(tenantId) && enabled,
    staleTime: STALE_TIME.users,
    queryFn: async ({ signal }) =>
      (await v2Request<ListResponse<UserView>>({ method: 'GET', path: '/users', query: { plantRoles: [...roles], isActive: true, limit: 500 }, signal })).data,
  });
}

const changed = (tenantId: string | null) => (tenantId ? { tenantId, entityType: 'user_scope', window: null } : null);

export function useCreateDelegation() {
  const tenantId = useV2TenantId();
  return useV2Command<CreateRoleDelegationInput, RoleDelegationView>({
    run: async ({ input, idempotencyKey }) =>
      (await v2Request<RoleDelegationView>({ method: 'POST', path: '/role-delegations', body: input, idempotencyKey })).data,
    changes: () => changed(tenantId),
    retries: 0,
  });
}

export function useRevokeDelegation() {
  const tenantId = useV2TenantId();
  return useV2Command<{ id: string; reason: string }, RoleDelegationView>({
    run: async ({ input, idempotencyKey }) =>
      (await v2Request<RoleDelegationView>({ method: 'POST', path: `/role-delegations/${input.id}/revoke`, body: { reason: input.reason }, idempotencyKey })).data,
    changes: () => changed(tenantId),
    retries: 0,
  });
}
