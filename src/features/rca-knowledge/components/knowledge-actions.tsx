import { useId } from 'react';
import { usePublishKnowledge, useShareKnowledge, useVoteKnowledge } from '@/api/v2/queries/rca-knowledge';
import type { RcaKnowledgeView } from '@/api/v2/types/rca-knowledge';
import { Button } from '@/features/ux-kit/controls/button';
import { DisabledReason } from '@/features/ux-kit/disabled-reason';
import { FriendlyErrorAlert } from '@/features/ux-kit/errors';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { ActionIcon } from '@/lib/icons';
import { cn } from '@/lib/utils';

/** The chosen vote: the selected look of a pressed toggle (UI review X12), never the page's primary fill. */
const CHOSEN = 'border-action-primary bg-surface-selected text-action-primary hover:bg-surface-selected';

/** Helpful / not helpful: one vote per user (the server replaces an earlier vote); the chosen one stays selected. */
export function VoteButtons({ entry }: { entry: RcaKnowledgeView }) {
  const { number } = useNumberFormat();
  const vote = useVoteKnowledge();
  const cast = (helpful: boolean) => void vote.submit({ id: entry.id, helpful }).catch(() => undefined);
  const helpful = entry.myVote === 'helpful';
  const notHelpful = entry.myVote === 'not_helpful';
  return (
    <div className="space-y-1">
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Vote">
        <Button size="sm" variant="outline" className={cn(helpful && CHOSEN)} aria-pressed={helpful} disabled={vote.isPending} onClick={() => cast(true)}>
          <ActionIcon.voteUp className="mr-1 h-4 w-4" aria-hidden /> Helpful ({number(entry.helpfulCount)})
        </Button>
        <Button size="sm" variant="outline" className={cn(notHelpful && CHOSEN)} aria-pressed={notHelpful} disabled={vote.isPending} onClick={() => cast(false)}>
          <ActionIcon.voteDown className="mr-1 h-4 w-4" aria-hidden /> Not helpful ({number(entry.notHelpfulCount)})
        </Button>
      </div>
      {vote.error ? <FriendlyErrorAlert error={vote.error} /> : null}
    </div>
  );
}

const SHARE_REASON = 'Publish the entry first: only published entries can be shared.';

/**
 * CA9: share a published lesson with the other plants of the organization (read-only there, with its status), or stop
 * sharing it. On a draft the button stays focusable and says why (UI review X9); a press sends nothing. 409
 * NOT_PUBLISHED from the server stays under the button.
 */
export function ShareControl({ entry }: { entry: RcaKnowledgeView }) {
  const share = useShareKnowledge();
  const reasonId = useId();
  const shared = entry.shareScope === 'organization';
  const blocked = !shared && !entry.isPublished;
  const toggle = () => void share.submit({ entry, share: !shared }).catch(() => undefined);
  return (
    <div className="space-y-1">
      <Button
        size="sm"
        variant="outline"
        className={cn(blocked && 'cursor-not-allowed opacity-50')}
        aria-disabled={blocked || undefined}
        aria-describedby={blocked ? reasonId : undefined}
        disabled={share.isPending}
        onClick={blocked ? undefined : toggle}
        data-testid="knowledge-share"
      >
        {shared ? 'Stop sharing with other plants' : 'Share with other plants'}
      </Button>
      <DisabledReason id={reasonId} reason={blocked ? SHARE_REASON : null} />
      {share.error ? <FriendlyErrorAlert error={share.error} /> : null}
    </div>
  );
}

const UNPUBLISH_NOTE = 'Unpublishing also stops sharing with other plants.';

/** Publish / withdraw with the row version the user saw (412 when someone changed it meanwhile). */
export function PublishControl({ entry }: { entry: RcaKnowledgeView }) {
  const publish = usePublishKnowledge();
  const noteId = useId();
  const stopsSharing = entry.isPublished && entry.shareScope === 'organization';
  const toggle = () => void publish.submit({ entry, publish: !entry.isPublished }).catch(() => undefined);
  return (
    <div className="space-y-1">
      <Button
        size="sm"
        variant={entry.isPublished ? 'outline' : 'default'}
        title={stopsSharing ? UNPUBLISH_NOTE : undefined}
        aria-describedby={stopsSharing ? noteId : undefined}
        disabled={publish.isPending}
        onClick={toggle}
        data-testid="knowledge-publish"
      >
        {entry.isPublished ? 'Unpublish' : 'Publish'}
      </Button>
      {stopsSharing && (
        <span id={noteId} className="sr-only">
          {UNPUBLISH_NOTE}
        </span>
      )}
      {publish.error ? <FriendlyErrorAlert error={publish.error} /> : null}
    </div>
  );
}
