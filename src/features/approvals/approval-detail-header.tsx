import { Link } from 'react-router-dom';
import type { ApprovalItem } from '@/api/v2/types/approvals';
import { Button } from '@/features/ux-kit/controls/button';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { toneIcon } from '@/features/ux-kit/status-tone';
import { ApprovalStateBadge } from './approval-state-cell';
import { approvalRecordFact } from './model/approval-titles';
import type { WorkspaceLink } from './model/workspace-links';
import { outcomeLabel, outcomeTone } from './model/outcome-words';
import { isWaitingForRecompute, WAITING_FOR_RECOMPUTE } from './model/waiting-for-recompute';

/** The state once, on the title's line: the pending state's badge, or a decided record's outcome. */
export function ApprovalStateOrOutcome({ item }: { item: ApprovalItem }) {
  if (!item.outcome && isWaitingForRecompute(item)) {
    // owner P02 D11: a stale submission is nobody's decision until a writer recomputes it, as in the inbox
    return (
      <StatusBadge tone="neutral" data-testid="approval-state" data-state={item.state}>
        {WAITING_FOR_RECOMPUTE}
      </StatusBadge>
    );
  }
  if (!item.outcome) return <ApprovalStateBadge kind={item.kind} state={item.state} />;
  const tone = outcomeTone(item.outcome.decision);
  return (
    <StatusBadge tone={tone} icon={toneIcon(tone)} data-testid="approval-outcome" data-decision={item.outcome.decision}>
      {outcomeLabel(item.kind, item.outcome.decision)}
    </StatusBadge>
  );
}

/** Workflow, unit and the record's number, once, as short "label: value" facts under the title. */
export function ApprovalHeaderFacts({ item }: { item: ApprovalItem }) {
  const record = approvalRecordFact(item);
  const facts = [{ label: 'Workflow', value: item.kindLabel }, { label: 'Unit', value: item.unitName ?? 'Plant-wide' }, ...(record ? [record] : [])];
  return (
    <dl className="flex flex-wrap gap-x-5 gap-y-1" data-testid="approval-facts">
      {facts.map((fact) => (
        <div key={fact.label} className="flex gap-1.5">
          <dt>{fact.label}:</dt>
          <dd className="text-foreground">{fact.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** The record's own page, the header's one action: an outlined button named by its destination, no arrow. */
export function ApprovalWorkspaceButton({ link }: { link: WorkspaceLink }) {
  if (!link.href) return null;
  return (
    <Button variant="secondary" size="sm" asChild>
      <Link to={link.href} data-testid="approval-workspace">{link.label}</Link>
    </Button>
  );
}
