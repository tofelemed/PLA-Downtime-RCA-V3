import { UnprocessableEntityException } from '@nestjs/common';
import { PolicyKind } from '../periods/entities/accounting-policy.entity';
import { isPlantPolicyKind, plantPolicy } from './plant-policy-kinds';

/** Names of the kinds the plant-rule registry does not hold. */
const OTHER_LABELS: Readonly<Record<string, string>> = {
  loss_accounting: 'Loss accounting',
  source_authority: 'Source priority',
  valuation_basis: 'Valuation policy',
};

/** The rule's name on screens and in messages. */
export function policyLabel(kind: PolicyKind): string {
  return isPlantPolicyKind(kind)
    ? plantPolicy(kind).label
    : (OTHER_LABELS[kind] ?? kind);
}

/**
 * 422 POLICY_NOT_APPROVED (owner N4): no approved version of the kind is in force for the scope. Nothing is
 * seeded and no code default stands in; a person drafts and a second person signs a version off.
 */
export function policyNotApproved(
  kind: PolicyKind,
  unitId: string | null,
): UnprocessableEntityException {
  return new UnprocessableEntityException({
    code: 'POLICY_NOT_APPROVED',
    message: `${policyLabel(kind)} is not configured: no approved version is in force. Sign off a version in Plant settings.`,
    details: { kind, unitId },
  });
}

/** True for the 422 `policyNotApproved` answers. */
export function isPolicyNotApproved(error: unknown): boolean {
  if (!(error instanceof UnprocessableEntityException)) return false;
  const response = error.getResponse();
  return (
    typeof response === 'object' &&
    response !== null &&
    (response as { code?: unknown }).code === 'POLICY_NOT_APPROVED'
  );
}

/** OpenAPI note of the routes that read a plant rule (C04, owner N4). */
export const POLICY_NOT_APPROVED_NOTE =
  '422 POLICY_NOT_APPROVED (details.kind, details.unitId) when no approved version of the plant rule is in force; nothing is seeded.';
