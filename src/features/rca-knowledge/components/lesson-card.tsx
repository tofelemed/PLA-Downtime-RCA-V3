import type { RcaKnowledgeView } from '@/api/v2/types/rca-knowledge';
import { Absent, FactRows, type Fact } from '@/features/rca/case/actions/fact-rows';
import { useFailureModeLabel } from '@/features/rca/use-failure-mode-label';
import { Section } from '@/features/ux-kit/page-layout';
import { lessonHelp } from '../model/entry-help';

const text = (value: string | null, none: string) => (value ? <span className="whitespace-pre-wrap">{value}</span> : <Absent>{none}</Absent>);

function recommendationsOf(entry: RcaKnowledgeView) {
  if (entry.recommendations.length === 0) return <Absent>None recorded</Absent>;
  return (
    <ul className="list-disc space-y-0.5 pl-4">
      {entry.recommendations.map((title) => (
        <li key={title}>{title}</li>
      ))}
    </ul>
  );
}

/**
 * The Lesson card (page 25 ruling 5; owner 14 Dec bento facts): what the investigation learned, as it wrote it — problem,
 * root cause, the failure mode by the plant dictionary's name and the recommendations — as label + value rows. Its "?"
 * holds the lesson status rule; the status itself is in the label row under the title.
 */
export function LessonCard({ entry }: { entry: RcaKnowledgeView }) {
  const modeLabel = useFailureModeLabel(Boolean(entry.failureMode));
  const mode = modeLabel(entry.failureMode);
  const facts: Fact[] = [
    { label: 'Problem', value: text(entry.problemStatement ?? entry.description, 'Not written down'), testId: 'knowledge-problem' },
    { label: 'Root cause', value: text(entry.rootCause, 'Not written down'), testId: 'knowledge-root-cause' },
    { label: 'Failure mode', value: mode ?? <Absent>No failure mode recorded</Absent> },
    { label: 'Recommendations', value: recommendationsOf(entry), testId: 'knowledge-recommendations' },
  ];
  return (
    <Section framed title="Lesson" help={lessonHelp()}>
      <FactRows facts={facts} testId="knowledge-lesson" />
    </Section>
  );
}
