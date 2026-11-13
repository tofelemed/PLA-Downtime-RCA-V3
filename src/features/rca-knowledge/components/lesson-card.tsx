import type { ReactNode } from 'react';
import type { RcaKnowledgeView } from '@/api/v2/types/rca-knowledge';
import { Section } from '@/features/ux-kit/page-layout';
import { lessonHelp } from '../model/entry-help';
import { EntryFacts } from './entry-facts';
import { LessonStatusBadge } from './lesson-status-badge';

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="space-y-1.5">
      <h3 className="text-sm font-semibold">{title}</h3>
      {children}
    </div>
  );
}

/**
 * The Lesson card (page 25 ruling 5): the lesson badge beside its title (success only for a verified practice, a caution
 * in warning), the facts, then Problem, Root cause and Recommendations as the investigation wrote them.
 */
export function LessonCard({ entry }: { entry: RcaKnowledgeView }) {
  return (
    <Section framed title="Lesson" titleAside={<LessonStatusBadge status={entry.lessonStatus} />} help={lessonHelp()}>
      <div className="space-y-4">
        <EntryFacts entry={entry} />
        <Part title="Problem">
          <p className="whitespace-pre-wrap text-sm">{entry.problemStatement ?? entry.description ?? 'Not written down.'}</p>
        </Part>
        <Part title="Root cause">
          <p className="whitespace-pre-wrap text-sm">{entry.rootCause ?? 'Not written down.'}</p>
        </Part>
        <Part title="Recommendations">
          {entry.recommendations.length === 0 ? (
            <p className="text-sm text-muted-foreground">None recorded.</p>
          ) : (
            <ul className="list-disc space-y-0.5 pl-5 text-sm">
              {entry.recommendations.map((title) => (
                <li key={title}>{title}</li>
              ))}
            </ul>
          )}
        </Part>
      </div>
    </Section>
  );
}
