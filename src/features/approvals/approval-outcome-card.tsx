import type { ReactNode } from 'react';
import type { ApprovalItem, ApprovalOutcome } from '@/api/v2/types/approvals';
import { resolvedActorText } from '@/features/ux-kit/labels';
import { Section } from '@/features/ux-kit/page-layout';
import { SelfDecisionBadge } from '@/features/ux-kit/self-decision-badge';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { toneIcon } from '@/features/ux-kit/status-tone';
import { reasonLineOf } from './model/approval-reason-line';
import { absentReasonText, outcomeLabel, outcomeSelfKind, outcomeTone } from './model/outcome-words';
import { requesterText } from './model/request-line';
import { useApprovalDates } from './use-approval-dates';

function Fact({ term, children }: { term: string; children: ReactNode }) {
  return (
    <div className="grid gap-1 sm:grid-cols-[10rem_minmax(0,1fr)] sm:gap-3">
      <dt className="text-muted-foreground">{term}</dt>
      <dd className="min-w-0 break-words">{children}</dd>
    </div>
  );
}

/** "Jonas Weber · 13 Nov 10:42": who decided and when, in the plant's short form. */
function decidedText(outcome: ApprovalOutcome, shortDateTime: (iso: string) => string): string {
  const who = resolvedActorText(outcome.decidedBy, outcome.decidedByName);
  return outcome.decidedAt ? `${who} · ${shortDateTime(outcome.decidedAt)}` : who;
}

/**
 * A record that is no longer pending (page 42 Ask 42.1, owner D22): its decision as a record, read only — the outcome,
 * who decided and when, the reason ("Not stated" without one, "Not recorded" for a rule retired before its reason was
 * kept), the self-decision flag, and who asked. No form, no button.
 */
export function ApprovalOutcomeCard({ item, outcome }: { item: ApprovalItem; outcome: ApprovalOutcome }) {
  const { shortDateTime } = useApprovalDates();
  const tone = outcomeTone(outcome.decision);
  const words = reasonLineOf(item);
  return (
    <Section framed title="Decision" attributes={{ 'data-testid': 'approval-decision-record' }}
      titleAside={<StatusBadge tone={tone} icon={toneIcon(tone)}>{outcomeLabel(item.kind, outcome.decision)}</StatusBadge>}>
      <dl className="space-y-2 text-sm">
        <Fact term="Decided by">{decidedText(outcome, shortDateTime)}</Fact>
        <Fact term="Reason">{outcome.reason ?? <span className="text-muted-foreground">{absentReasonText(item.kind, outcome.decision)}</span>}</Fact>
        {outcome.selfDecided && <Fact term="Separation of duties"><SelfDecisionBadge selfDecided kind={outcomeSelfKind(outcome.decision)} /></Fact>}
        <Fact term="Requested by">{`${requesterText(item)} · created ${shortDateTime(item.createdAt)}`}</Fact>
        {words && <Fact term="Request">{words}</Fact>}
      </dl>
    </Section>
  );
}
