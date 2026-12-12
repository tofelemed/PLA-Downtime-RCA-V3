import { useSharedLessons } from '@/api/v2/queries/rca-knowledge';
import type { SharedLessonView } from '@/api/v2/types/rca-knowledge';
import { Button } from '@/features/ux-kit/controls/button';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { humanize } from '@/features/ux-kit/labels';
import { useKnowledgeDay } from '../use-knowledge-day';
import { LessonStatusBadge } from './lesson-status-badge';

/** "Plant B · Shared 10 Oct 2026 · Failure mode: Seal leak · <equipment category>" (the other plant's own words). */
function sourceLine(lesson: SharedLessonView, day: (iso: string) => string): string {
  return [
    lesson.sourcePlant,
    `Shared ${day(lesson.sharedAt)}`,
    lesson.failureMode ? `Failure mode: ${humanize(lesson.failureMode)}` : null,
    lesson.equipmentCategory,
  ]
    .filter((part): part is string => Boolean(part))
    .join(' · ');
}

function Lesson({ lesson }: { lesson: SharedLessonView }) {
  const day = useKnowledgeDay();
  return (
    <li className="space-y-1 py-3 text-sm first:pt-0 last:pb-0" data-testid="shared-lesson">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-semibold">{lesson.title}</span>
        <LessonStatusBadge status={lesson.lessonStatus} />
      </div>
      <p className="text-xs text-muted-foreground">{sourceLine(lesson, day)}</p>
      {lesson.problemStatement && <p>Problem: {lesson.problemStatement}</p>}
      {lesson.rootCause && <p>Root cause: {lesson.rootCause}</p>}
      {lesson.recommendations.length > 0 && (
        <ul className="list-disc pl-5">
          {lesson.recommendations.map((title) => (
            <li key={title}>{title}</li>
          ))}
        </ul>
      )}
    </li>
  );
}

/**
 * SME CA9: read-only lessons of other plants of the organization, newest first, as one divided list inside its card
 * (page 24 ruling 15: no frame per lesson; the lesson badge from the shared tone map, a caution never red).
 */
export function SharedLessons() {
  const lessons = useSharedLessons();
  return (
    <DataState
      state={dataStateOf(lessons, { isEmpty: lessons.items.length === 0 })}
      error={lessons.error}
      onRetry={() => lessons.refetch()}
      detail="No other plant of your organization has shared a lesson yet."
    >
      <ul className="divide-y">
        {lessons.items.map((lesson) => (
          <Lesson key={lesson.id} lesson={lesson} />
        ))}
      </ul>
      {lessons.hasNextPage && (
        <Button variant="outline" size="sm" className="mt-3" disabled={lessons.isFetchingNextPage} onClick={() => void lessons.fetchNextPage()}>
          Show more
        </Button>
      )}
    </DataState>
  );
}
