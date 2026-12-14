import { useNavigate } from 'react-router-dom';
import type { ValuationPolicyView, WithRevaluation } from '@/api/v2/types/valuation';
import { Button } from '@/features/ux-kit/controls/button';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { RevaluationQueued } from '../components/revaluation-queued';
import { policyStatus } from '../model/policy-status';
import { PolicyApprove } from './policy-approve';
import { PolicyFactGroups } from './policy-fact-groups';

/** "Approve…" (finance approvers; the author's reason on hover) and "New version from this" (finance maintainers, grey). */
export function PolicyHeadActions({ policy }: { policy: ValuationPolicyView }) {
  const navigate = useNavigate();
  const { canMaintainValuation } = useCapabilities();
  const status = policyStatus(policy);
  return (
    <>
      <PolicyApprove policy={policy} status={status} />
      {status !== 'placeholder' && canMaintainValuation && (
        <Button variant="secondary" onClick={() => navigate(`/finance/policies/new?from=${policy.id}`)} data-testid="policy-copy">
          New version from this
        </Button>
      )}
    </>
  );
}

/**
 * One policy version's body (owner 14 Dec 2026): the revaluation an approval queued, then every stored setting as
 * label/value rows in three bento cards. The title, status and actions are the page header's.
 */
export function PolicyVersionCard({ policy }: { policy: ValuationPolicyView & WithRevaluation }) {
  return (
    <div className="space-y-4" data-testid="policy-detail" data-version={String(policy.version)} data-status={policyStatus(policy)}>
      <RevaluationQueued revaluation={policy.revaluation} />
      <PolicyFactGroups policy={policy} />
    </div>
  );
}
