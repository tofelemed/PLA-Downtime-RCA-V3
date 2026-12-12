import type { ApprovalItem, ApprovalOutcome } from '@/api/v2/types/approvals';
import { resolvedActorText } from '@/features/ux-kit/labels';
import { Section } from '@/features/ux-kit/page-layout';
import { SelfDecisionBadge } from '@/features/ux-kit/self-decision-badge';
import { ApprovalFact } from './approval-facts';
import { reasonLineOf } from './model/approval-reason-line';
import { absentReasonText, outcomeSelfKind } from './model/outcome-words';
import { requesterText } from './model/request-line';
import { useApprovalDates } from './use-approval-dates';

/** "Jonas Weber · 13 Nov 10:42": who decided and when, in the plant's short form. */
function decidedText(outcome: ApprovalOutcome, shortDateTime: (iso: string) => string): string {
  const who = resolvedActorText(outcome.decidedBy, outcome.decidedByName);
  return outcome.decidedAt ? `${who} · ${shortDateTime(outcome.decidedAt)}` : who;
}

/**
 * A record that is no longer pending (page 42 Ask 42.1, owner D22): its decision as a record, read only — who decided
 * and when, the reason ("Not stated" without one, "Not recorded" for a rule retired before its reason was kept), the
 * self-decision flag, and who asked. The outcome itself is the badge beside the page title. No form, no button.
 */
export function ApprovalOutcomeCard({ item, outcome }: { item: ApprovalItem; outcome: ApprovalOutcome }) {
  const { shortDateTime } = useApprovalDates();
  const words = reasonLineOf(item);
  return (
    <Section framed title="Decision" attributes={{ 'data-testid': 'approval-decision-record' }}>
      <dl className="space-y-2 text-sm">
        <ApprovalFact term="Decided by">{decidedText(outcome, shortDateTime)}</ApprovalFact>
        <ApprovalFact term="Reason">{outcome.reason ?? <span className="text-muted-foreground">{absentReasonText(item.kind, outcome.decision)}</span>}</ApprovalFact>
        {outcome.selfDecided && <ApprovalFact term="Separation of duties"><SelfDecisionBadge selfDecided kind={outcomeSelfKind(outcome.decision)} /></ApprovalFact>}
        <ApprovalFact term="Requested by">{requesterText(item)}</ApprovalFact>
        <ApprovalFact term="Created">{shortDateTime(item.createdAt)}</ApprovalFact>
        {words && <ApprovalFact term="Request">{words}</ApprovalFact>}
      </dl>
    </Section>
  );
}
