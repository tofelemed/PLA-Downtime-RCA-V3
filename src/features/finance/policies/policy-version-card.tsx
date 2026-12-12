import { useNavigate } from 'react-router-dom';
import type { ValuationPolicyView, WithRevaluation } from '@/api/v2/types/valuation';
import { Button } from '@/features/ux-kit/controls/button';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { Section } from '@/features/ux-kit/page-layout';
import { ActionIcon } from '@/lib/icons';
import { PolicyStatusBadge } from '../components/policy-status-badge';
import { RevaluationQueued } from '../components/revaluation-queued';
import { policyVersionHelp } from '../model/finance-help';
import { policyStatus } from '../model/policy-status';
import { PolicyApprove } from './policy-approve';
import { PolicyFactGroups } from './policy-fact-groups';

/** "Approve…" (finance approvers; the author's reason beside it) and "New version from this" (finance maintainers). */
function PolicyHeadActions({ policy }: { policy: ValuationPolicyView }) {
  const navigate = useNavigate();
  const { canMaintainValuation } = useCapabilities();
  const status = policyStatus(policy);
  return (
    <>
      <PolicyApprove policy={policy} status={status} />
      {status !== 'placeholder' && canMaintainValuation && (
        <Button variant="outline" size="sm" onClick={() => navigate(`/finance/policies/new?from=${policy.id}`)} data-testid="policy-copy">
          <ActionIcon.duplicate aria-hidden="true" />
          New version from this
        </Button>
      )}
    </>
  );
}

/**
 * One policy version as a framed card "Version n" (page 55 ruling 11, F14): its status and "In force" beside the title,
 * "Approve…" and "New version from this" with the help in its head, the revaluation an approval queued under the head,
 * then every stored setting in four titled groups.
 */
export function PolicyVersionCard({ policy }: { policy: ValuationPolicyView & WithRevaluation }) {
  return (
    <Section
      framed
      title={`Version ${policy.version}`}
      titleAside={<PolicyStatusBadge policy={policy} />}
      actions={<PolicyHeadActions policy={policy} />}
      help={policyVersionHelp()}
      attributes={{ 'data-testid': 'policy-detail', 'data-version': String(policy.version), 'data-status': policyStatus(policy) }}
    >
      <div className="space-y-4">
        <RevaluationQueued revaluation={policy.revaluation} />
        <PolicyFactGroups policy={policy} />
      </div>
    </Section>
  );
}
