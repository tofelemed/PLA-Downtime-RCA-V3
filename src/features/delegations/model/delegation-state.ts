import type { RoleDelegationView } from '@/api/v2/types/role-delegations';

export type DelegationState = 'revoked' | 'in_force' | 'planned' | 'ended';

/**
 * A delegation's state: revoked and in force as the server sends them (`revokedAt`, `inForce`); otherwise planned
 * before its start, else ended (page 61 ruling 15: worked out from the start time until the server sends a state).
 */
export function delegationState(d: Pick<RoleDelegationView, 'revokedAt' | 'inForce' | 'validFrom'>, now: number): DelegationState {
  if (d.revokedAt) return 'revoked';
  if (d.inForce) return 'in_force';
  return Date.parse(d.validFrom) > now ? 'planned' : 'ended';
}
