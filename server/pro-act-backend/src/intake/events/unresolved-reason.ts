import { MappingDiagnostic } from '../../attribute-mapping/attribute-conversion';
import { LinkedQuarantine } from '../normalization/normalization-handler';

/** Attribute names a reason token arrives under (PI default rule, MQTT contract v1, short form). */
const REASON_ATTRIBUTES = ['ReasonCode', 'Reason Code', 'Reason'] as const;

/** The reason token as delivered under the first reason attribute present, or null. */
export function deliveredReasonOf(
  attributes: Readonly<Record<string, unknown>>,
): unknown {
  const named = REASON_ATTRIBUTES.find((name) => attributes[name] != null);
  return named ? attributes[named] : null;
}

/**
 * A reason token delivered but not a code of the tenant (PI frame or MQTT event): the event is created
 * uncoded and the token is parked as an open `unknown_code` item, so a missing code-library entry is
 * seen in the quarantine instead of only as an uncoded event.
 */
export function unresolvedReason(
  diagnostics: readonly MappingDiagnostic[],
  delivered: unknown,
): LinkedQuarantine | null {
  const unresolved = diagnostics.find(
    (entry) => entry.code === 'CODE_UNRESOLVED' && entry.field === 'reason',
  );
  if (!unresolved) return null;
  return {
    errorCode: 'unknown_code',
    detail: {
      reason: unresolved.message,
      field: 'reason',
      delivered: delivered ?? null,
    },
  };
}
