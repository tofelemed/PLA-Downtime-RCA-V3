import type { ApprovalItem } from '@/api/v2/types/approvals';
import type { GridWorkflowState } from '@/api/v2/types/period-overview';
import { CLOSE_STATE_LABELS } from '@/features/month-close/model/close-labels';
import { caseStatusTone, statusLabel } from '@/features/rca/model/rca-labels';
import { humanize, labelOf, roleLabel, CHANGE_PROPOSAL_STATE_LABELS } from '@/features/ux-kit/labels';
import {
  ADJUSTMENT_STATE_TONES,
  CHANGE_PROPOSAL_TONES,
  DISPOSITION_STATE_TONES,
  MONTH_CLOSE_STATE_TONES,
} from '@/features/ux-kit/labels/status-tones';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { toneIcon, toneOf, type StatusTone } from '@/features/ux-kit/status-tone';
import { VersionStateBadge } from '@/features/ux-kit/version-state-badge';
import { WorkflowBadge } from '@/features/ux-kit/workflow-badge';

/** QA_SHELL: sentence-case state ("Awaiting posting") and role names ("Finance approver"), like other badges. */
export function approvalStateText(item: Pick<ApprovalItem, 'state' | 'requiredRoles'>): { state: string; roles: string } {
  return { state: humanize(item.state), roles: [...new Set(item.requiredRoles.map((role) => roleLabel(role)))].join(' / ') };
}

/** Versioned master data and plans: the version badge ("Draft", "Submitted for approval"). */
const VERSION_KINDS: ReadonlySet<string> = new Set([
  'profile', 'rate', 'valuation-rate', 'transition-standard', 'unit-stream', 'flow-route', 'unit-impact-rule', 'fx-rate', 'demand-status', 'plan',
]);
const MONTH_KINDS: ReadonlySet<string> = new Set(['month-materiality', 'month-finance', 'month-lock']);
const PERIOD_STATES: ReadonlySet<string> = new Set(['draft', 'in_review', 'stale', 'approved']);

interface Look {
  tone: StatusTone;
  word: string;
}

/** The RCA status as stored ("Closure Review"); the inbox may send it in snake case. */
const rcaStatusOf = (state: string) => (state === 'closure_review' ? 'Closure Review' : state);

/** Word and tone of a state from the app's own maps, chosen by workflow (page 41 ruling 7); the rest neutral. */
function lookOf(kind: string, state: string): Look {
  if (kind === 'adjustment') return { tone: toneOf(ADJUSTMENT_STATE_TONES, state), word: humanize(state) };
  if (kind === 'disposition') return { tone: toneOf(DISPOSITION_STATE_TONES, state), word: humanize(state) };
  if (kind === 'change-proposal') return { tone: toneOf(CHANGE_PROPOSAL_TONES, state), word: labelOf(CHANGE_PROPOSAL_STATE_LABELS, state) };
  if (kind === 'rca-closure') return { tone: caseStatusTone(rcaStatusOf(state)), word: statusLabel(rcaStatusOf(state)) };
  if (MONTH_KINDS.has(kind)) return { tone: toneOf(MONTH_CLOSE_STATE_TONES, state), word: labelOf(CLOSE_STATE_LABELS, state) };
  return { tone: 'neutral', word: humanize(state) };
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
  const { tone, word } = lookOf(kind, state);
  return (
    <StatusBadge tone={tone} icon={toneIcon(tone)} data-testid="approval-state" data-state={state}>
      {word}
    </StatusBadge>
  );
}
