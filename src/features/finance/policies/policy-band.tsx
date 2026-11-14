import { Link, useNavigate } from 'react-router-dom';
import { useValuationPolicies } from '@/api/v2/queries/valuation';
import type { ValuationPolicyView } from '@/api/v2/types/valuation';
import { BandSelect } from '@/features/pla-analytics/components/band-select';
import { PageBand } from '@/features/ux-kit/band';
import { ExitGlyph } from '@/features/ux-kit/exit-glyph';
import { POLICY_STATUS_LABELS } from '@/features/ux-kit/labels/codes-finance-labels';
import { POLICIES_PATH } from '../model/finance-save-results';
import { policyStatus } from '../model/policy-status';

const EXIT = 'text-sm font-medium text-primary hover:underline';

/** "Version 2 · Approved". */
const versionLabel = (policy: ValuationPolicyView) => `Version ${policy.version} · ${POLICY_STATUS_LABELS[policyStatus(policy)]}`;

export interface PolicyBandProps {
  policyId: string | null;
  /** the shown version once loaded (kept among the options while the list loads) */
  policy: ValuationPolicyView | undefined;
}

/**
 * The policy version page's band (page 55 ruling 10, F13): the version select (every version newest first, "Version 2 ·
 * Approved"; choosing opens it) and "All policy versions ↗" at the end; below 640 px one summary button ("Version 2").
 */
export function PolicyBand({ policyId, policy }: PolicyBandProps) {
  const navigate = useNavigate();
  const { rows } = useValuationPolicies();
  const versions = policy && !rows.some((row) => row.id === policy.id) ? [policy, ...rows] : rows;
  const labels = new Map(versions.map((row) => [row.id, versionLabel(row)]));
  const ids = versions.map((row) => row.id);
  const end = (
    <Link to={POLICIES_PATH} className={EXIT} data-testid="policy-list-exit">
      All policy versions
      <ExitGlyph />
    </Link>
  );
  return (
    <PageBand label="Valuation policy" summary={policy ? `Version\u00a0${policy.version}` : 'Valuation policy'} end={end} testId="policy-band">
      {policyId && ids.length > 0 && (
        <BandSelect id="policyVersion" label="Version" value={policyId} options={ids} labelOf={(id) => labels.get(id) ?? 'Version'} onChange={(id) => navigate(`/finance/policies/${id}`)} widthClass="sm:w-56" />
      )}
    </PageBand>
  );
}
