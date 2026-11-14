import { useState } from 'react';
import { useAssignableUsers } from '@/api/v2/queries/administration-users';
import { useRoleHolders } from '@/api/v2/queries/role-delegations';
import type { DelegableRole } from '@/api/v2/types/role-delegations';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { DELEGABLE_ROLES, draftErrors, EMPTY_DRAFT, missingReason, rolesHeldBy, type Draft, type DraftErrors } from './model/delegation-draft';

export interface PersonOption {
  value: string;
  label: string;
}

export interface DelegationFormModel {
  /** the draft as it will be sent: an administrator's delegator only once chosen, the role always one the delegator holds */
  draft: Draft;
  set: (patch: Partial<Draft>) => void;
  /** active members of the plant (the delegate, the holder's own name) */
  people: PersonOption[];
  /** an administrator's "Hands over" choices: active members holding a delegable role */
  holders: PersonOption[];
  roleOptions: DelegableRole[];
  errors: DraftErrors;
  /** why "Delegate" waits, or null */
  blocked: string | null;
}

/** The role the draft keeps: the one typed while still offered, else the first offered (never a default role). */
const pickRole = (offered: readonly DelegableRole[], typed: Draft['role']): Draft['role'] => (typed && offered.includes(typed) ? typed : offered[0] ?? '');

const optionsOf = (people: readonly { id: string; name: string }[]): PersonOption[] => people.map((person) => ({ value: person.id, label: person.name }));

/**
 * The New delegation form's state (page 61 rulings 9 and 10). A holder hands over a delegable role of their own (the
 * session's roles in this plant); an administrator first chooses who hands over, then that person's roles. The role
 * starts on the first one offered, never on Manager (approver) by default. The interval rules mirror the server's.
 */
export function useDelegationForm(isAdmin: boolean, userId: string): DelegationFormModel {
  const { roles } = useCapabilities();
  const users = useAssignableUsers();
  const holderRows = useRoleHolders(DELEGABLE_ROLES, isAdmin).data?.items ?? [];
  const [typed, setTyped] = useState<Draft>({ ...EMPTY_DRAFT, delegatorId: userId });
  const set = (patch: Partial<Draft>) => setTyped((current) => ({ ...current, ...patch }));
  const chosen = holderRows.find((holder) => holder.id === typed.delegatorId);
  const roleOptions = isAdmin ? rolesHeldBy(chosen?.plantRoles ?? []) : rolesHeldBy(roles);
  const draft: Draft = { ...typed, delegatorId: isAdmin && !chosen ? '' : typed.delegatorId, role: pickRole(roleOptions, typed.role) };
  const errors = draftErrors(draft, new Date());
  return {
    draft,
    set,
    people: optionsOf((users.data?.items ?? []).filter((user) => user.isActive)),
    holders: optionsOf(holderRows),
    roleOptions,
    errors,
    blocked: missingReason(draft, errors),
  };
}
