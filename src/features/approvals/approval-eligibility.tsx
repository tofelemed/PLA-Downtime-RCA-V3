import type { ApprovalAction, ApprovalItem } from '@/api/v2/types/approvals';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { useCurrentUserId } from '@/features/auth/use-current-user-id';
import { TONE_SURFACE_CLASS } from '@/features/ux-kit/status-tone';
import { cn } from '@/lib/utils';
import { ACTION_LABELS } from './approval-command';
import { WorkspaceLink } from './approval-row-cells';

const OPEN_RULE = 'A request is never decided by the person who made it.';
const APPROVALS: readonly ApprovalAction[] = ['approve', 'activate'];
const NO_AUTHOR_RULE: ReadonlySet<string> = new Set(['finance-posting', 'month-lock']);

/** "Approve and Reject", "Approve, Reject and Return to author". */
const joinedLabels = (actions: readonly ApprovalAction[]) => {
  const labels = actions.map((action) => ACTION_LABELS[action]);
  return labels.length > 1 ? `${labels.slice(0, -1).join(', ')} and ${labels.at(-1)}` : labels[0];
};

/** The SuperAdmin's own request (warning): it may decide, and the record will show the self-decision (owner 2026-10-16). */
function OwnRequestNote({ item }: { item: ApprovalItem }) {
  const approves = item.actions.some((action) => !action.disabledReason && APPROVALS.includes(action.action));
  const words = approves ? 'Self-approved (SuperAdmin)' : 'Self-decided (SuperAdmin)';
  return (
    <p className={cn('rounded-md border px-3 py-2', TONE_SURFACE_CLASS.warning)} data-testid="approval-own-request">
      You requested this. As SuperAdmin you may decide it; the record will show “{words}”.
    </p>
  );
}

/** Approve closed because the record itself is not ready: what it waits for, and the record's page where that is done. */
function WaitingNote({ item }: { item: ApprovalItem }) {
  return (
    <div className={cn('flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md border px-3 py-2', TONE_SURFACE_CLASS.warning)} data-testid="approval-waits-for">
      <p><span className="font-medium">Approve is not open yet:</span> {item.waitsFor}</p>
      <WorkspaceLink item={item} />
    </div>
  );
}

/** Decisions refused to the reader: one notice naming them together with the server's reason, and what stays open. */
function Refusal({ item }: { item: ApprovalItem }) {
  const blocked = item.actions.filter((action) => action.disabledReason && action.disabledReason !== item.waitsFor);
  const waits = item.actions.some((action) => item.waitsFor && action.disabledReason === item.waitsFor);
  const retireOpen = item.actions.some((action) => action.action === 'retire' && !action.disabledReason);
  if (blocked.length === 0) {
    if (waits) return <WaitingNote item={item} />;
    if (item.actions.length > 0 || item.canDecide) return null;
    return <p data-testid="approval-refusal"><span className="font-medium">You cannot decide this record:</span> {item.decisionBlockedReason}</p>;
  }
  return (
    <div className="space-y-1" data-testid="approval-refusal">
      <p><span className="font-medium">{joinedLabels(blocked.map((action) => action.action))} {blocked.length > 1 ? 'are' : 'is'} not open to you:</span> {blocked[0].disabledReason}</p>
      {retireOpen && <p>You can still retire your draft.</p>}
    </div>
  );
}

type SeparationCase = 'own' | 'open' | 'posting' | 'none';

/** Which separation-of-duties line applies (ruling 8); a posting's requester is not sent, month lock has no rule. */
function separationCase(item: ApprovalItem, isSuperAdmin: boolean, userId: string | null): SeparationCase {
  const ownRequest = item.authorId !== null && item.authorId === userId && !NO_AUTHOR_RULE.has(item.kind);
  if (isSuperAdmin && ownRequest) return 'own';
  if (isSuperAdmin && item.kind === 'finance-posting') return 'posting';
  return decisionOpen(item) && item.kind !== 'month-lock' ? 'open' : 'none';
}

/** A decision is open to the reader: a command without a refusal, or a review form the reader may use. */
const decisionOpen = (item: ApprovalItem) => item.actions.some((action) => !action.disabledReason) || (item.actions.length === 0 && item.canDecide);

const POSTING_NOTE = 'As SuperAdmin you may post a restatement from your own correction; the record will then show “Self-decided (SuperAdmin)”.';

/**
 * The separation-of-duties line, by case (page 42 ruling 8): the rule when a decision is open (none for month lock),
 * the refusal with its reason, or the SuperAdmin's own request in warning. The command checks every rule again.
 */
export function ApprovalEligibility({ item }: { item: ApprovalItem }) {
  const { isSuperAdmin } = useCapabilities();
  const which = separationCase(item, isSuperAdmin, useCurrentUserId());
  return (
    <div className="space-y-2 text-sm" data-testid="approval-separation">
      {which === 'own' && <OwnRequestNote item={item} />}
      {which === 'open' && <p className="text-muted-foreground">{OPEN_RULE}</p>}
      {which === 'posting' && <p className="text-muted-foreground">{POSTING_NOTE}</p>}
      <Refusal item={item} />
    </div>
  );
}
