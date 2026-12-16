import type { TaskView } from '@/api/v2/types/administration';
import { Absent, FactRows, type Fact } from '@/features/rca/case/actions/fact-rows';
import { resolvedActorText } from '@/features/ux-kit/labels';
import { Section } from '@/features/ux-kit/page-layout';
import { useTaskDates } from '../model/task-dates';
import { taskLinkHelp } from '../model/task-help';
import { LinkedTo } from './task-link';

/** What the task asks for and the record it carries. */
function taskFacts(task: TaskView): Fact[] {
  const description = task.description?.trim();
  return [
    { label: 'Description', value: description ? <span className="whitespace-pre-wrap">{description}</span> : <Absent>No description</Absent>, testId: 'task-description' },
    { label: 'Linked to', value: <LinkedTo task={task} />, testId: 'task-link' },
  ];
}

/** Who set it and its history: assigned by, created, last changed (when it differs), completed. */
function recordFacts(task: TaskView, atText: (iso: string) => string): Fact[] {
  const facts: Fact[] = [
    { label: 'Assigned by', value: resolvedActorText(task.assignedById, task.assignedByName), testId: 'task-assigned-by' },
    { label: 'Created', value: atText(task.createdAt) },
  ];
  if (task.updatedAt !== task.createdAt) facts.push({ label: 'Last changed', value: atText(task.updatedAt) });
  facts.push({ label: 'Completed', value: task.completedAt ? atText(task.completedAt) : <Absent>Not completed</Absent>, testId: 'task-completed' });
  return facts;
}

/**
 * The task page's body (owner 16 Dec, as the action page): a wide Task card (description, linked record opening its page)
 * beside a narrow Record card (assigned by, created, last changed, completed), both the same height. Status, priority,
 * due day and assignee are the header's labels; each fact once.
 */
export function TaskFacts({ task }: { task: TaskView }) {
  const { atText } = useTaskDates();
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]" data-testid="task-facts">
      <Section framed title="Task" headingLevel={2} help={task.linkType ? taskLinkHelp() : undefined}>
        <FactRows facts={taskFacts(task)} />
      </Section>
      <Section framed title="Record" headingLevel={2}>
        <FactRows facts={recordFacts(task, atText)} />
      </Section>
    </div>
  );
}
