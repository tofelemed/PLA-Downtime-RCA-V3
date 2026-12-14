import type { SharedLessonView } from '@/api/v2/types/rca-knowledge';
import { Absent, FactRows, type Fact } from '@/features/rca/case/actions/fact-rows';
import { Button } from '@/features/ux-kit/controls/button';
import { DialogShell } from '@/features/ux-kit/controls/dialog-shell';
import { useKnowledgeDay } from '../use-knowledge-day';
import { LessonStatusBadge } from './lesson-status-badge';

function recommendationsOf(lesson: SharedLessonView) {
  if (lesson.recommendations.length === 0) return <Absent>None recorded</Absent>;
  return (
    <ul className="list-disc space-y-0.5 pl-4">
      {lesson.recommendations.map((title) => (
        <li key={title}>{title}</li>
      ))}
    </ul>
  );
}

function factsOf(lesson: SharedLessonView): Fact[] {
  return [
    { label: 'Lesson status', value: <LessonStatusBadge status={lesson.lessonStatus} /> },
    { label: 'Problem', value: lesson.problemStatement ? <span className="whitespace-pre-wrap">{lesson.problemStatement}</span> : <Absent>Not written down</Absent> },
    { label: 'Root cause', value: lesson.rootCause ? <span className="whitespace-pre-wrap">{lesson.rootCause}</span> : <Absent>Not written down</Absent> },
    { label: 'Recommendations', value: recommendationsOf(lesson) },
  ];
}

export interface SharedLessonDialogProps {
  lesson: SharedLessonView;
  onClose: () => void;
}

/**
 * One lesson another plant shared (CA9), read-only, on the dialog shell: the plant and the day it was shared under the
 * title, then its status, problem, root cause and recommendations as label + value rows.
 */
export function SharedLessonDialog({ lesson, onClose }: SharedLessonDialogProps) {
  const day = useKnowledgeDay();
  return (
    <DialogShell
      open
      onOpenChange={(open) => (open ? undefined : onClose())}
      size="md"
      title={lesson.title}
      subtitle={`${lesson.sourcePlant} · Shared ${day(lesson.sharedAt)}`}
      testId="shared-lesson"
      footer={
        <Button variant="secondary" onClick={onClose}>
          Close
        </Button>
      }
    >
      <FactRows facts={factsOf(lesson)} />
    </DialogShell>
  );
}
