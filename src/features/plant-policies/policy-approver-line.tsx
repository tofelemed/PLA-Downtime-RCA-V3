import type { PolicyVersionView } from '@/api/v2/types/plant-policies';
import { useShortForms } from '@/features/ux-kit/format/use-short-forms';
import { systemActorText, useUserNames } from '@/features/ux-kit/labels';
import { SelfDecisionBadge } from '@/features/ux-kit/self-decision-badge';
import { selfDecisionKindOf } from '@/features/ux-kit/self-decision-kind';
import { usePlantTimezone } from '@/features/ux-kit/use-plant-timezone';

/**
 * "Approved by Reza · 30 Nov 10:42", in the one actor wording: the person's name; else the service that approved it
 * ("System (migration)", owner N2); else "System". A SuperAdmin's decision on its own draft carries the
 * self-approval badge (owner N3 revised).
 */
export function PolicyApproverLine({ version }: { version: PolicyVersionView }) {
  const users = useUserNames();
  const { timezone } = usePlantTimezone();
  const { shortDateTime } = useShortForms(timezone);
  const approver = version.approvedBy ? users.nameOf(version.approvedBy) : systemActorText(version.approvedByService);
  return (
    <p className="text-xs text-muted-foreground" data-testid="policy-approver">
      Approved by {approver}
      {version.approvedAt && ` · ${shortDateTime(version.approvedAt)}`}{' '}
      <SelfDecisionBadge selfDecided={version.selfDecided} kind={selfDecisionKindOf(version.state)} />
    </p>
  );
}
