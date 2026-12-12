import { Link } from 'react-router-dom';
import type { ApprovalItem } from '@/api/v2/types/approvals';
import { Button } from '@/features/ux-kit/controls/button';
import { HeadExitLink } from '@/features/month-close/head-exit-link';
import { PageBand } from '@/features/ux-kit/band';
import { ExitGlyph } from '@/features/ux-kit/exit-glyph';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { toneIcon } from '@/features/ux-kit/status-tone';
import { ApprovalStateBadge } from './approval-state-cell';
import { approvalRecordLine } from './model/approval-titles';
import { outcomeLabel, outcomeTone } from './model/outcome-words';
import { approvalStateLook } from './model/state-look';
import { useWorkspaceLink } from './use-workspace-link';

/** The state once: the pending state's badge, or a decided record's outcome (page 42 ruling 2, Ask 42.1). */
function StateOrOutcome({ item }: { item: ApprovalItem }) {
  if (!item.outcome) return <ApprovalStateBadge kind={item.kind} state={item.state} />;
  const tone = outcomeTone(item.outcome.decision);
  return (
    <StatusBadge tone={tone} icon={toneIcon(tone)} data-testid="approval-outcome" data-decision={item.outcome.decision}>
      {outcomeLabel(item.kind, item.outcome.decision)}
    </StatusBadge>
  );
}

/**
 * The record's own page (main exit, outlined with ↗), then the inbox as it was left (flat with ↗). No exit to a unit page
 * the reader may not open: the band already names the unit (P5 follow-up).
 */
function BandExits({ item, backTo }: { item: ApprovalItem; backTo: string }) {
  const workspace = useWorkspaceLink(item);
  return (
    <>
      {workspace?.href && (
        <Button variant="outline" asChild>
          <Link to={workspace.href}>
            {workspace.label}
            <ExitGlyph />
          </Link>
        </Button>
      )}
      <HeadExitLink to={backTo} label="Pending approvals" />
    </>
  );
}

/**
 * The approval page's object band (page 42 ruling 2): the workflow as a neutral badge, the record line, the unit and the
 * state, stated once; the exits at the far end. Below 640 px it folds into one button reading "workflow · record · state".
 */
export function ApprovalBand({ item, backTo }: { item: ApprovalItem; backTo: string }) {
  const line = approvalRecordLine(item);
  const stateWord = item.outcome ? outcomeLabel(item.kind, item.outcome.decision) : approvalStateLook(item.kind, item.state).word;
  const summary = [item.kindLabel, line, stateWord].filter(Boolean).join(' · ');
  return (
    <PageBand label="Approval" summary={summary} testId="approval-band" end={<BandExits item={item} backTo={backTo} />}>
      <div className="flex min-h-10 flex-wrap items-center gap-x-3 gap-y-2 text-sm">
        <StatusBadge tone="neutral" data-testid="approval-workflow">{item.kindLabel}</StatusBadge>
        {line && <span>{line}</span>}
        <span>{item.unitName ?? 'Plant-wide'}</span>
        <StateOrOutcome item={item} />
      </div>
    </PageBand>
  );
}
