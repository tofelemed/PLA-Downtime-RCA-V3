import type { KnowledgeLessonStatus } from '@/api/v2/types/rca-knowledge';
import { RCA_LESSON_STATUS_LABELS } from '@/features/ux-kit/labels/rca-labels';
import { KNOWLEDGE_PUBLISH_TONES, RCA_LESSON_STATUS_TONES } from '@/features/ux-kit/labels/status-tones';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { toneIcon, toneOf } from '@/features/ux-kit/status-tone';

/**
 * A lesson's status (page 24 ruling 8, used by the list, the entry and other plants' lessons): tone, glyph and word from
 * the one tone map. Verified practice is success, a caution warning (never red), not verified neutral; an entry written
 * before lesson statuses existed (null) reads "Not verified", as the server's sharing rule treats it.
 */
export function LessonStatusBadge({ status }: { status: KnowledgeLessonStatus | null }) {
  const value = status ?? 'unverified';
  const tone = toneOf(RCA_LESSON_STATUS_TONES, value);
  return (
    <StatusBadge tone={tone} icon={toneIcon(tone)} data-testid="knowledge-lesson-status">
      {RCA_LESSON_STATUS_LABELS[value] ?? value}
    </StatusBadge>
  );
}

/** Whether the entry is published (page 24 ruling 10): Published info with its glyph, Unpublished neutral. */
export function PublicationBadge({ published }: { published: boolean }) {
  const tone = toneOf(KNOWLEDGE_PUBLISH_TONES, published ? 'published' : 'unpublished');
  return (
    <StatusBadge tone={tone} icon={toneIcon(tone)} data-testid="knowledge-publication">
      {published ? 'Published' : 'Unpublished'}
    </StatusBadge>
  );
}
