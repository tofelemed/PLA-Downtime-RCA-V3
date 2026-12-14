import type { RcaKnowledgeView } from '@/api/v2/types/rca-knowledge';
import { useUserNames } from '@/features/ux-kit/labels/use-user-names';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { useKnowledgeDay } from '../use-knowledge-day';
import { LessonStatusBadge, PublicationBadge } from './lesson-status-badge';

/** "Published 18 Oct 2026 by Reza" on the badge's hover (Ask B2, names never ids); nothing on a draft. */
function usePublishedText(entry: RcaKnowledgeView): string | undefined {
  const day = useKnowledgeDay();
  const users = useUserNames([entry.publishedBy]);
  if (!entry.isPublished || !entry.publishedAt) return undefined;
  return `Published ${day(entry.publishedAt)}${entry.publishedBy ? ` by ${users.nameOf(entry.publishedBy)}` : ''}`;
}

/**
 * The entry's one label row under its title (owner P03 D5, as the investigation's): the lesson status, published or not
 * (who and when on hover) and, once shared, "Shared with other plants" (the day on hover). Each fact once: the cards do
 * not repeat them.
 */
export function EntryLabels({ entry }: { entry: RcaKnowledgeView }) {
  const day = useKnowledgeDay();
  const published = usePublishedText(entry);
  return (
    <div role="region" aria-label="Entry state" className="flex min-w-0 flex-wrap items-center gap-1.5" data-testid="entry-labels">
      <LessonStatusBadge status={entry.lessonStatus} />
      <span className="inline-flex" title={published} data-testid="knowledge-published-on">
        <PublicationBadge published={entry.isPublished} />
        {published && <span className="sr-only">{`. ${published}`}</span>}
      </span>
      {entry.shareScope === 'organization' && (
        <StatusBadge tone="neutral" title={entry.sharedAt ? `Shared ${day(entry.sharedAt)}` : undefined} data-testid="knowledge-shared">
          Shared with other plants
        </StatusBadge>
      )}
    </div>
  );
}
