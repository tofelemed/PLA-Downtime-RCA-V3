import { ValidationError } from 'class-validator';
import { ValidationFailedException } from '../common/errors/validation-failed.exception';

/** The field message of a missing change reason (the client words it under the field). */
export const CHANGE_REASON_REQUIRED = 'changeReason must not be empty';

/** The refusal a DTO rule would give: VALIDATION_FAILED with a field error on `changeReason` (422 on /api/v2). */
function missingReason(): ValidationFailedException {
  const error = Object.assign(new ValidationError(), {
    property: 'changeReason',
    constraints: { isNotBlank: CHANGE_REASON_REQUIRED },
    children: [],
  });
  return new ValidationFailedException([error]);
}

/**
 * A new plan version and every later draft say why they change the plan (QA P-3, owner D25, UI review 35.10): the
 * reason, trimmed; missing, empty or blank is refused.
 */
export function requireChangeReason(reason: string | null | undefined): string {
  const trimmed = reason?.trim();
  if (!trimmed) throw missingReason();
  return trimmed;
}

/** A draft of version 2 or later keeps a reason after the save (the one sent, else the stored one); version 1 needs none. */
export function laterDraftReason(
  version: number,
  reason: string | null | undefined,
): void {
  if (version > 1) requireChangeReason(reason);
}
