import { Dec, formatDec, toDec } from '../../domain/actuals/decimal';
import { versionSelfApproved } from '../../domain/approvals/self-decision';
import { PolicyStanding } from '../../domain/valuation/policy-standing';
import { AccountingPolicy } from '../../periods/entities/accounting-policy.entity';
import { RevaluationRequested } from '../../valuation/valuation-events';
import { snapshotOf } from '../../valuation/valuation-policy.store';

const iso = (value: Date | null) => (value ? value.toISOString() : null);

export interface ValuationPolicyV2View {
  id: string;
  version: number;
  approved: boolean;
  approvedBy: string | null;
  approvedAt: string | null;
  effectiveFrom: string;
  effectiveTo: string | null;
  /** the stored body, unchanged (v1 may carry the `XXX` placeholder) */
  body: Record<string, unknown>;
  /** reporting currencies as valuation applies them (empty for the `XXX` placeholder) */
  reportingCurrencies: string[];
  notes: string | null;
  /** commissioning backdate reason (null = not backdated, owner 18 Oct 2026) */
  backdateReason: string | null;
  /** a backdate over approved figures revalues them through change proposals */
  restateApproved: boolean;
  createdBy: string | null;
  /** item 1.3: approved by its own author — a SuperAdmin self-approval (owner decision 2026-10-16) */
  selfDecided: boolean;
  /**
   * the version valuation applies now: the highest approved version whose start has passed, one per plant (X-4, page
   * 55 Ask 55.1, UI review 55.1)
   */
  inForce: boolean;
  /**
   * display only (UI review 55.1): where the version's use ends, the next approved version's start, else its stored
   * end; null = open-ended. Approving a version never rewrites its predecessor's stored `effectiveTo`.
   */
  validUntil: string | null;
  createdAt: string;
}

/** Approve response: the version and the revaluation it queued (SME V7). */
export interface ValuationPolicyApproveV2View extends ValuationPolicyV2View {
  revaluation: RevaluationRequested | null;
}

/** One policy version with its standing among the plant's versions (`ValuationPoliciesService.standingsOf`). */
export function toValuationPolicyView(
  policy: AccountingPolicy,
  standing: PolicyStanding,
): ValuationPolicyV2View {
  return {
    id: policy.id,
    version: policy.version,
    approved: policy.approvedAt !== null,
    approvedBy: policy.approvedBy,
    approvedAt: iso(policy.approvedAt),
    effectiveFrom: policy.effectiveFrom.toISOString(),
    effectiveTo: iso(policy.effectiveTo),
    body: policy.body,
    reportingCurrencies: snapshotOf(policy).currencies,
    notes: policy.notes,
    backdateReason: policy.backdateReason,
    restateApproved: policy.restateApproved,
    createdBy: policy.createdBy,
    selfDecided: versionSelfApproved(policy),
    inForce: standing.inForce,
    validUntil: iso(standing.validUntil),
    createdAt: policy.createdAt.toISOString(),
  };
}

/** Canonical decimal string of a stored money / quantity value; null stays null. */
export function moneyText(value: string | number | null): string | null {
  const parsed = toDec(value);
  return parsed === null ? null : formatDec(new Dec(parsed));
}
