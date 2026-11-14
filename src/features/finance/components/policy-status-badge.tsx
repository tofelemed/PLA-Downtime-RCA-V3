import type { ValuationPolicyView } from '@/api/v2/types/valuation';
import { InForceBadge } from '@/features/ux-kit/in-force-badge';
import { POLICY_STATUS_LABELS } from '@/features/ux-kit/labels/codes-finance-labels';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { toneIcon } from '@/features/ux-kit/status-tone';
import { POLICY_STATUS_TONES, policyStatus } from '../model/policy-status';

/**
 * A policy version's status through the shared `StatusBadge` (page 55 ruling 5, F7): "Approved" success with its glyph,
 * "Not approved" and "Earlier setup (no currency)" neutral; then "In force" from the server's mark.
 */
export function PolicyStatusBadge({ policy }: { policy: ValuationPolicyView }) {
  const status = policyStatus(policy);
  const tone = POLICY_STATUS_TONES[status];
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      <StatusBadge tone={tone} icon={toneIcon(tone)} data-testid="policy-status" data-status={status}>
        {POLICY_STATUS_LABELS[status]}
      </StatusBadge>
      {policy.inForce === true && <InForceBadge />}
    </span>
  );
}
