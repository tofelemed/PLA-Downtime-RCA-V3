import { useId } from 'react';
import type { RcaKnowledgeView } from '@/api/v2/types/rca-knowledge';
import { Button } from '@/features/ux-kit/controls/button';
import { DisabledReason } from '@/features/ux-kit/disabled-reason';
import { ActionIcon } from '@/lib/icons';
import { cn } from '@/lib/utils';
import type { EntryCommands } from '../hooks/use-entry-commands';

/** The chosen vote: the selected look of a pressed toggle (UI review X12), never the page's primary fill. */
const CHOSEN = 'border-action-primary bg-surface-selected text-action-primary hover:bg-surface-selected';

/** Helpful / not helpful: one vote per user (the server replaces an earlier vote); the chosen one stays selected. */
export function VoteButtons({ entry, vote }: { entry: RcaKnowledgeView; vote: EntryCommands['vote'] }) {
  const cast = (helpful: boolean) => void vote.submit({ id: entry.id, helpful }).catch(() => undefined);
  const helpful = entry.myVote === 'helpful';
  const notHelpful = entry.myVote === 'not_helpful';
  return (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Vote">
      <Button variant="secondary" className={cn(helpful && CHOSEN)} aria-pressed={helpful} disabled={vote.isPending} onClick={() => cast(true)}>
        <ActionIcon.voteUp className="mr-1 h-4 w-4" aria-hidden /> Helpful
      </Button>
      <Button variant="secondary" className={cn(notHelpful && CHOSEN)} aria-pressed={notHelpful} disabled={vote.isPending} onClick={() => cast(false)}>
        <ActionIcon.voteDown className="mr-1 h-4 w-4" aria-hidden /> Not helpful
      </Button>
    </div>
  );
}

export const SHARE_REASON = 'Publish the entry first: only published entries can be shared.';
export const SHARER_REASON = 'Only manager approvers share entries with other plants.';
export const PUBLISHER_REASON = 'Only reliability engineers and manager approvers publish entries.';
const UNPUBLISH_NOTE = 'Unpublishing also stops sharing with other plants.';

/** The reason Share is refused, or null when it can be pressed. */
function shareReasonOf(entry: RcaKnowledgeView, allowed: boolean): string | null {
  if (!allowed) return SHARER_REASON;
  if (entry.shareScope !== 'organization' && !entry.isPublished) return SHARE_REASON;
  return null;
}

export interface EntryCommandProps {
  entry: RcaKnowledgeView;
  commands: EntryCommands;
  /** the role may use the command (the server checks again) */
  allowed: boolean;
}

/**
 * CA9, a grey header button: share a published lesson with the other plants of the organization (read-only there), or
 * stop sharing it. On a draft, or for a role that may not share, it is disabled and gives the reason on hover.
 */
export function ShareButton({ entry, commands, allowed }: EntryCommandProps) {
  const reasonId = useId();
  const shared = entry.shareScope === 'organization';
  const reason = shareReasonOf(entry, allowed);
  const toggle = () => void commands.share.submit({ entry, share: !shared }).catch(() => undefined);
  return (
    <>
      <DisabledReason id={reasonId} reason={reason} />
      <Button variant="secondary" disabled={Boolean(reason) || commands.share.isPending} aria-describedby={reason ? reasonId : undefined} onClick={toggle} data-testid="knowledge-share">
        {shared ? 'Stop sharing' : 'Share with other plants'}
      </Button>
    </>
  );
}

/**
 * Publish (primary) on a draft, Unpublish (grey) on a published entry, with the row version the user saw (412 when
 * someone changed it meanwhile); Unpublish says on hover that it also stops sharing. Disabled with the reason for roles
 * that may not publish.
 */
export function PublishButton({ entry, commands, allowed }: EntryCommandProps) {
  const reasonId = useId();
  const stopsSharing = entry.isPublished && entry.shareScope === 'organization';
  const note = allowed ? (stopsSharing ? UNPUBLISH_NOTE : null) : PUBLISHER_REASON;
  const toggle = () => void commands.publish.submit({ entry, publish: !entry.isPublished }).catch(() => undefined);
  return (
    <>
      <DisabledReason id={reasonId} reason={note} />
      <Button
        variant={entry.isPublished ? 'secondary' : 'default'}
        title={allowed && stopsSharing ? UNPUBLISH_NOTE : undefined}
        aria-describedby={note ? reasonId : undefined}
        disabled={!allowed || commands.publish.isPending}
        onClick={toggle}
        data-testid="knowledge-publish"
      >
        {entry.isPublished ? 'Unpublish' : 'Publish'}
      </Button>
    </>
  );
}
