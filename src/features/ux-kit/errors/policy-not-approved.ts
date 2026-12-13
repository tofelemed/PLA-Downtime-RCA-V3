import { V2ApiError } from '@/api/v2/errors';

/** 422 POLICY_NOT_APPROVED (owner N4): the plant rule has no approved version in force — a not-configured state, not a failure. */
export function isPolicyNotApproved(error: unknown): error is V2ApiError {
  return error instanceof V2ApiError && error.code === 'POLICY_NOT_APPROVED';
}

/** The same refusal when approved versions exist but none covers the date asked for (its details say from when the rule applies). */
export function isPolicyDateGap(error: unknown): error is V2ApiError {
  return isPolicyNotApproved(error) && typeof error.details?.requestedAt === 'string';
}
