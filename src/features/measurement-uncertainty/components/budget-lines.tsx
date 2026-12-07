import type { UncertaintyBudgetView } from '@/api/v2/types/uncertainty';
import { useUserNames } from '@/features/ux-kit/labels';
import { SelfDecisionBadge } from '@/features/ux-kit/self-decision-badge';
import { selfDecisionKindOf } from '@/features/ux-kit/self-decision-kind';
import { budgetDay, budgetInstant } from '../model/budget-dates';
import { useBudgetDateContext } from './use-budget-date-context';

interface LineProps {
  budget: UncertaintyBudgetView;
  timezone: string;
}

/** "Calibration: CAL-… · Further evidence: … · Review due 10 Feb 2027" (page 38 ruling 9). */
export function EvidenceLine({ budget, timezone }: LineProps) {
  const ctx = useBudgetDateContext(timezone);
  const parts = [
    `Calibration: ${budget.calibrationRef}`,
    ...(budget.evidenceRef ? [`Further evidence: ${budget.evidenceRef}`] : []),
    `Review due ${budgetDay(budget.reviewDueAt, ctx)}`,
  ];
  return <p className="text-sm text-muted-foreground [overflow-wrap:anywhere]" data-testid="budget-evidence">{parts.join(' · ')}</p>;
}

/**
 * "Proposed by Sara Nouri · 13 Oct 09:10 · approved by Kaveh Ahmadi · 13 Oct 11:02: <reason>" with the self-decision
 * badge (page 38 ruling 10, Ask 1 times); a budget waiting for approval reads "Proposed by …" only.
 */
export function DecisionLine({ budget, timezone }: LineProps) {
  const users = useUserNames();
  const ctx = useBudgetDateContext(timezone);
  const when = (iso: string) => budgetInstant(iso, ctx);
  const verb = budget.state === 'rejected' ? 'rejected' : 'approved';
  const decided = budget.decidedBy ? ` · ${verb} by ${users.nameOf(budget.decidedBy)}${budget.decidedAt ? ` · ${when(budget.decidedAt)}` : ''}` : '';
  const reason = budget.decisionReason ? `: ${budget.decisionReason}` : '';
  return (
    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground" data-testid="budget-decision">
      <span>Proposed by {users.nameOf(budget.authorId)} · {when(budget.createdAt)}{decided}{reason}</span>
      <SelfDecisionBadge selfDecided={budget.selfDecided} kind={selfDecisionKindOf(budget.state)} />
    </p>
  );
}
