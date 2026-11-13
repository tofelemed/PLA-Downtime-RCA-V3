import type { ReactNode } from 'react';
import type { RcaKnowledgeView } from '@/api/v2/types/rca-knowledge';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { useUserNames } from '@/features/ux-kit/labels/use-user-names';
import { Section } from '@/features/ux-kit/page-layout';
import { ReadOnlyHint } from '@/features/ux-kit/read-only-hint';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { publicationHelp } from '../model/entry-help';
import { useKnowledgeDay } from '../use-knowledge-day';
import { useKnowledgePermissions } from '../use-knowledge-permissions';
import { PublishControl, ShareControl } from './knowledge-actions';
import { PublicationBadge } from './lesson-status-badge';

/** One row: the state on the left, its action beside it (page 25 ruling 11). */
function StateRow({ state, action }: { state: ReactNode; action: ReactNode }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 border-b py-3 first:pt-0 last:border-b-0 last:pb-0">
      <div className="flex min-w-0 flex-wrap items-center gap-2 text-sm">{state}</div>
      {action}
    </div>
  );
}

/** Who may act, for those who cannot (ruling 12): words only, no capability changes. */
function WhoMayAct({ canPublish, canShare }: { canPublish: boolean; canShare: boolean }) {
  const { isReadOnly } = useCapabilities();
  if (isReadOnly) return <ReadOnlyHint />;
  if (!canPublish) return <p className="text-sm text-muted-foreground">Reliability engineers and manager approvers publish entries; manager approvers share them with other plants.</p>;
  if (!canShare) return <p className="text-sm text-muted-foreground">Manager approvers share entries with other plants.</p>;
  return null;
}

/** Published or not; once published, the day and who published it (Ask B2), names never ids. */
function PublishedState({ entry }: { entry: RcaKnowledgeView }) {
  const day = useKnowledgeDay();
  const users = useUserNames([entry.publishedBy]);
  const by = entry.publishedBy ? ` by ${users.nameOf(entry.publishedBy)}` : '';
  return (
    <>
      <PublicationBadge published={entry.isPublished} />
      {entry.isPublished && entry.publishedAt && <span className="text-xs text-muted-foreground">{`${day(entry.publishedAt)}${by}`}</span>}
    </>
  );
}

/** Shared with the other plants (neutral, a classification) and the day it was shared, or that it is not. */
function SharedState({ entry }: { entry: RcaKnowledgeView }) {
  const day = useKnowledgeDay();
  if (entry.shareScope !== 'organization') return <span className="text-muted-foreground">Not shared with other plants</span>;
  return (
    <>
      <StatusBadge tone="neutral">Shared with other plants</StatusBadge>
      {entry.sharedAt && <span className="text-xs text-muted-foreground">{day(entry.sharedAt)}</span>}
    </>
  );
}

/**
 * The Publication card (page 25 rulings 11–12, Ask B2): published or not, by whom and when, beside Publish / Unpublish;
 * shared or not, and when, beside Share / Stop sharing; then who may act, for those who cannot.
 */
export function PublicationCard({ entry }: { entry: RcaKnowledgeView }) {
  const { canPublish, canShare } = useKnowledgePermissions();
  return (
    <Section framed title="Publication" help={publicationHelp()}>
      <div>
        <StateRow state={<PublishedState entry={entry} />} action={canPublish && <PublishControl entry={entry} />} />
        <StateRow state={<SharedState entry={entry} />} action={canShare && <ShareControl entry={entry} />} />
      </div>
      <WhoMayAct canPublish={canPublish} canShare={canShare} />
    </Section>
  );
}
