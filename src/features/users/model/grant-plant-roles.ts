import { grantScopeIn } from '@/api/v2/queries/administration-users';
import { V2ApiError } from '@/api/v2/errors';
import type { ScopeRole } from '@/api/v2/types/administration';
import { describeError } from '@/features/ux-kit/errors';
import { roleLabel } from '@/features/ux-kit/labels';

/** The plant roles a new user gets in the home plant (`tenantId` empty = the selected plant). */
export interface PlantRoleGrantRequest {
  userId: string;
  roles: readonly string[];
  tenantId: string;
}

/** A role the server refused after the user was created. */
export interface PlantRoleGrantFailure {
  role: string;
  error: unknown;
}

/** The sign-in type already gave this role in the home plant (409 SCOPE_EXISTS): held, so not a failure. */
function alreadyHeld(error: unknown): boolean {
  return error instanceof V2ApiError && error.code === 'SCOPE_EXISTS';
}

/**
 * Grants each chosen plant role through the Access tab's grant (`POST /v2/user-scopes`, same rank and approval rules),
 * one after the other; returns the refusals so the form can name them. A role the user already holds counts as granted.
 */
export async function grantPlantRoles({ userId, roles, tenantId }: PlantRoleGrantRequest): Promise<PlantRoleGrantFailure[]> {
  const failures: PlantRoleGrantFailure[] = [];
  for (const role of roles) {
    try {
      await grantScopeIn({ userId, role: role as ScopeRole }, tenantId);
    } catch (error) {
      if (!alreadyHeld(error)) failures.push({ role, error });
    }
  }
  return failures;
}

/** "User created; role Production accountant could not be granted: <plain reason>" */
export function grantFailureText({ role, error }: PlantRoleGrantFailure): string {
  return `User created; role ${roleLabel(role)} could not be granted: ${describeError(error).message}`;
}
