import type { ErrorFacts } from './error-facts';
import type { ErrorMessage } from './error-message';
import { DAY_NO_COMPUTABLE_FIGURES } from './messages-close';

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;

/** An approved plant rule that starts after the date asked for: the server's message says which rule and from when. */
const POLICY_DATE_GAP: ErrorMessage = { title: 'Plant rule does not cover this date' };

/** Whether some `details.pending[]` entry of the refusal carries `reason`. */
function pendingHasReason(details: ErrorFacts['details'], reason: string): boolean {
  const pending = details?.pending;
  return Array.isArray(pending) && pending.some((entry) => isRecord(entry) && entry.reason === reason);
}

/**
 * The wording of a code whose cause the details name: DAY_NOT_READY is either unapproved shifts (the mapped
 * text) or approved periods without computable figures; POLICY_NOT_APPROVED is a rule nobody approved or one that does not cover the date. Undefined = the code's own mapped text applies.
 */
export function variantMessage(facts: ErrorFacts): ErrorMessage | undefined {
  if (facts.code === 'DAY_NOT_READY' && pendingHasReason(facts.details, 'NO_COMPUTABLE_SLICE')) return DAY_NO_COMPUTABLE_FIGURES;
  if (facts.code === 'POLICY_NOT_APPROVED' && typeof facts.details?.requestedAt === 'string') return POLICY_DATE_GAP;
  return undefined;
}
