import { V2ApiError } from '@/api/v2/errors';
import type { UserFormErrors, UserFormValues } from './user-form';

/** The steps of the user forms (owner 14 Dec 2026): Account → Roles → Plant access (new users only) → Review. */
export type UserStepKey = 'account' | 'roles' | 'access' | 'review';

/** The fields each step holds: its Next waits for their checks. */
export const USER_STEP_FIELDS: Readonly<Record<UserStepKey, readonly (keyof UserFormValues)[]>> = {
  account: ['name', 'email', 'password', 'tenantId'],
  roles: ['role'],
  access: ['plantRoles'],
  review: [],
};

/** The step's first failing check (its Next stays closed, the reason on hover); null when the step is complete. */
export function stepBlockedReason(key: UserStepKey, checks: UserFormErrors): string | null {
  if (key === 'review') return Object.values(checks).find(Boolean) ?? null;
  const field = USER_STEP_FIELDS[key].find((name) => checks[name]);
  return field ? (checks[field] ?? null) : null;
}

/**
 * The step a refused save returns to: a refused sign-in type (a `role` field error or a role check's code) goes to
 * Roles, anything else (e-mail taken, password policy, home plant) to Account.
 */
export function refusedStepKey(error: unknown): UserStepKey {
  if (!(error instanceof V2ApiError)) return 'account';
  const roleField = error.fieldErrors.some((fieldError) => fieldError.field === 'role');
  return roleField || /ROLE/i.test(error.code) ? 'roles' : 'account';
}
