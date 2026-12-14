import { useNavigate } from 'react-router-dom';
import { useValuationPolicies } from '@/api/v2/queries/valuation';
import type { ValuationPolicyView } from '@/api/v2/types/valuation';
import { BandSelect } from '@/features/pla-analytics/components/band-select';
import { POLICY_STATUS_LABELS } from '@/features/ux-kit/labels/codes-finance-labels';
import { policyStatus } from '../model/policy-status';

/** "Version 2 · Approved". */
const versionLabel = (policy: ValuationPolicyView) => `Version ${policy.version} · ${POLICY_STATUS_LABELS[policyStatus(policy)]}`;

export interface PolicyBandProps {
  policyId: string | null;
  /** the shown version once loaded (kept among the options while the list loads) */
  policy: ValuationPolicyView | undefined;
}

/**
 * The policy version page's one dropdown, top right in the header (owner 14 Dec 2026; page 55 ruling 10): every
 * version newest first ("Version 2 · Approved"), choosing opens it. The parent link in the title leads back to the list.
 */
export function PolicyBand({ policyId, policy }: PolicyBandProps) {
  const navigate = useNavigate();
  const { rows } = useValuationPolicies();
  const versions = policy && !rows.some((row) => row.id === policy.id) ? [policy, ...rows] : rows;
  const labels = new Map(versions.map((row) => [row.id, versionLabel(row)]));
  const ids = versions.map((row) => row.id);
  if (!policyId || ids.length === 0) return null;
  return (
    <div data-testid="policy-band">
      <BandSelect id="policyVersion" label="Version" value={policyId} options={ids} labelOf={(id) => labels.get(id) ?? 'Version'} onChange={(id) => navigate(`/finance/policies/${id}`)} widthClass="sm:w-56" />
    </div>
  );
}
