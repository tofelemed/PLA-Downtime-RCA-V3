import type { ApprovalItem } from '@/api/v2/types/approvals';
import { SUGGESTION_LABELS } from '@/features/event-hub/stop-links/stop-links-text';
import { PROPOSAL_TRIGGER_LABELS } from '@/features/month-close/model/close-labels';
import { staleReasonText } from '@/features/plan-dashboard/model/stale-reason';
import { humanize } from '@/features/ux-kit/labels';

const REVISION_PREFIX = /^Revision \d+ · /;

/** "Inputs changed after submission: loss event changed", only for a revision whose inputs changed. */
function periodReason(item: Pick<ApprovalItem, 'state' | 'summary'>): string | null {
  if (item.state !== 'stale') return null;
  const stale = item.summary.replace(REVISION_PREFIX, '').trim();
  const what = staleReasonText(stale || null);
  return what ? `Inputs changed after submission: ${what}` : 'Inputs changed after submission';
}

/**
 * The request's own words, where it carries them (page 42 ruling 7): why a duplicate stop was suggested, what triggered
 * a change proposal, what changed under a revision in review, and a rule's description. Every other summary is left
 * out: its facts are in What changes, with names instead of ids or raw stored values.
 */
export function reasonLineOf(item: Pick<ApprovalItem, 'kind' | 'state' | 'summary'>): string | null {
  const summary = item.summary.trim();
  if (item.kind === 'period-review') return periodReason(item);
  if (!summary) return null;
  if (item.kind === 'stop-merge') return `Suggested because ${SUGGESTION_LABELS[summary as keyof typeof SUGGESTION_LABELS] ?? humanize(summary).toLowerCase()}`;
  if (item.kind === 'change-proposal') return `Trigger: ${PROPOSAL_TRIGGER_LABELS[summary] ?? humanize(summary)}`;
  if (item.kind === 'rule') return summary;
  return null;
}
