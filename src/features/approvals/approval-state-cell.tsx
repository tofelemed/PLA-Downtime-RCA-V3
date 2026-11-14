import type { ApprovalItem } from '@/api/v2/types/approvals';
import type { GridWorkflowState } from '@/api/v2/types/period-overview';
import { humanize, roleLabel } from '@/features/ux-kit/labels';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { toneIcon } from '@/features/ux-kit/status-tone';
import { VersionStateBadge } from '@/features/ux-kit/version-state-badge';
import { WorkflowBadge } from '@/features/ux-kit/workflow-badge';
import { approvalStateLook, PERIOD_STATES, VERSION_KINDS } from './model/state-look';

/** QA_SHELL: sentence-case state ("Awaiting posting") and role names ("Finance approver"), like other badges. */
export function approvalStateText(item: Pick<ApprovalItem, 'state' | 'requiredRoles'>): { state: string; roles: string } {
  return { state: humanize(item.state), roles: [...new Set(item.requiredRoles.map((role) => roleLabel(role)))].join(' / ') };
}

/**
 * A pending record's state as tone, glyph and word, from the same maps as the record's own page (page 41 rulings 6,
 * 7): the version badge, the period workflow badge ("In review (inputs changed)", never "Stale"), the proposal,
 * disposition, investigation and month tones, and the server's word in neutral for the rest.
 */
export function ApprovalStateBadge({ kind, state }: { kind: string; state: string }) {
  if (VERSION_KINDS.has(kind)) return <span data-testid="approval-state" data-state={state}><VersionStateBadge state={state} /></span>;
  if (kind === 'period-review' && PERIOD_STATES.has(state)) {
    return <WorkflowBadge state={state as GridWorkflowState} data-testid="approval-state" data-state={state} />;
  }
  const { tone, word } = approvalStateLook(kind, state);
  return (
    <StatusBadge tone={tone} icon={toneIcon(tone)} data-testid="approval-state" data-state={state}>
      {word}
    </StatusBadge>
  );
}
