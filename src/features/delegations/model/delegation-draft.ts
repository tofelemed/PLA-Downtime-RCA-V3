import type { CreateRoleDelegationInput, DelegableRole } from '@/api/v2/types/role-delegations';

/** The approval roles a holder may hand over, in the server's order. */
export const DELEGABLE_ROLES: readonly DelegableRole[] = ['manager_approver', 'production_accountant', 'finance_approver', 'quality_approver', 'metrology_approver'];

/** The server's longest delegation (`MAX_DELEGATION_DAYS`). */
const MAX_DAYS = 90;
const DAY_MS = 86_400_000;

/** The New delegation form as typed: instants as ISO UTC (or null), the place as a unit id ('' = the whole plant). */
export type Draft = Omit<CreateRoleDelegationInput, 'role' | 'validFrom' | 'validUntil' | 'scopeKind' | 'scopeId'> & {
  role: DelegableRole | '';
  validFrom: string | null;
  validUntil: string | null;
  unitId: string;
};

export const EMPTY_DRAFT: Draft = { delegatorId: '', delegateId: '', role: '', reason: '', validFrom: null, validUntil: null, unitId: '' };

export interface DraftErrors {
  validUntil?: string;
}

/**
 * The delegable roles in a role list, in the server's order (page 61 ruling 9): for a holder the session's roles in
 * this plant, for an administrator the chosen person's plant roles. The server still checks that the person holds the
 * role on that scope themselves.
 */
export function rolesHeldBy(roles: readonly string[]): DelegableRole[] {
  return DELEGABLE_ROLES.filter((role) => roles.includes(role));
}

/** The server's interval rules (`delegationRefusal`), checked before sending (ruling 10); none until both dates are set. */
export function draftErrors(draft: Draft, now: Date): DraftErrors {
  if (!draft.validFrom || !draft.validUntil) return {};
  const until = Date.parse(draft.validUntil);
  const span = until - Date.parse(draft.validFrom);
  if (!(span > 0)) return { validUntil: 'Until must be after From.' };
  if (span > MAX_DAYS * DAY_MS) return { validUntil: 'A delegation lasts at most 90 days.' };
  if (until <= now.getTime()) return { validUntil: 'The delegation would already be over.' };
  return {};
}

const isMissing = (draft: Draft) => !draft.delegatorId || !draft.delegateId || !draft.role || !draft.validFrom || !draft.validUntil || !draft.reason.trim();

/** Why "Delegate" waits, beside it: a field still empty, else the broken interval rule; null when it may be sent. */
export function missingReason(draft: Draft, errors: DraftErrors): string | null {
  if (isMissing(draft)) return 'Fill in every field first.';
  return errors.validUntil ?? null;
}

/** `POST /role-delegations` with exactly the declared fields: the whole plant is the tenant scope, else the unit. */
export function toInput(draft: Draft, tenantId: string): CreateRoleDelegationInput {
  const scope = draft.unitId ? { scopeKind: 'unit' as const, scopeId: draft.unitId } : { scopeKind: 'tenant' as const, scopeId: tenantId };
  return {
    delegatorId: draft.delegatorId,
    delegateId: draft.delegateId,
    role: draft.role as DelegableRole,
    ...scope,
    reason: draft.reason.trim(),
    validFrom: draft.validFrom as string,
    validUntil: draft.validUntil as string,
  };
}
