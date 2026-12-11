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

/** Why a rule has no version in force at an instant, while it has approved versions. */
export interface PolicyDateGap {
  /** the instant asked for */
  at: Date;
  /** the start of the next approved version after it; null when none follows */
  appliesFrom: Date | null;
  /** the plant's time zone, for the dates of the message */
  timeZone: string;
}

/**
 * 422 POLICY_NOT_APPROVED (owner N4): no approved version of the kind is in force for the scope. Nothing is
 * seeded and no code default stands in; a person drafts and a second person signs a version off. With `gap` the rule
 * has approved versions and the instant lies outside them: the message then says from when the rule applies, never that
 * it is not configured, and `details` carries both instants.
 */
export function policyNotApproved(
  kind: PolicyKind,
  unitId: string | null,
  gap?: PolicyDateGap,
): UnprocessableEntityException {
  if (!gap) {
    return new UnprocessableEntityException({
      code: 'POLICY_NOT_APPROVED',
      message: `${policyLabel(kind)} is not configured: no approved version is in force. Sign off a version in Plant settings.`,
      details: { kind, unitId },
    });
  }
  return new UnprocessableEntityException({
    code: 'POLICY_NOT_APPROVED',
    message: gapMessage(policyLabel(kind), gap),
    details: {
      kind,
      unitId,
      requestedAt: gap.at.toISOString(),
      appliesFrom: gap.appliesFrom?.toISOString() ?? null,
    },
  });
}

function gapMessage(label: string, gap: PolicyDateGap): string {
  const asked = plantDateTime(gap.at, gap.timeZone);
  return gap.appliesFrom
    ? `${label}: the approved version applies from ${plantDateTime(gap.appliesFrom, gap.timeZone)}, so it does not cover ${asked}.`
    : `${label}: no approved version covers ${asked}.`;
}

/** "11 Dec 2026, 10:17" on the plant's clock. */
export function plantDateTime(at: Date, timeZone: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone,
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(at);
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
  '422 POLICY_NOT_APPROVED (details.kind, details.unitId) when no approved version of the plant rule is in force; nothing is seeded.' +
  ' When approved versions exist but none covers the date, details also has requestedAt and appliesFrom (null when none follows).';
