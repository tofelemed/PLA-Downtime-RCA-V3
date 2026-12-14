import type { TaskView } from '@/api/v2/types/administration';
import { Absent, FactRows, type Fact } from '@/features/rca/case/actions/fact-rows';
import { resolvedActorText } from '@/features/ux-kit/labels';
import { Section } from '@/features/ux-kit/page-layout';
import { useTaskDates } from '../model/task-dates';
import { taskLinkHelp } from '../model/task-help';
import { LinkedTo } from './task-link';

function assignmentFacts(task: TaskView, dueText: (iso: string) => string): Fact[] {
  return [
    { label: 'Assignee', value: resolvedActorText(task.assigneeId, task.assigneeName), testId: 'task-assignee' },
    { label: 'Due', value: task.dueDate ? dueText(task.dueDate) : <Absent>No due date</Absent>, testId: 'task-due' },
    { label: 'Assigned by', value: resolvedActorText(task.assignedById, task.assignedByName) },
  ];
}

function historyFacts(task: TaskView, atText: (iso: string) => string): Fact[] {
  const facts: Fact[] = [{ label: 'Created', value: atText(task.createdAt) }];
  if (task.updatedAt !== task.createdAt) facts.push({ label: 'Last changed', value: atText(task.updatedAt) });
  facts.push({ label: 'Completed', value: task.completedAt ? atText(task.completedAt) : <Absent>Not completed</Absent>, testId: 'task-completed' });
  return facts;
}

/**
 * The task page's facts as bento cards (owner 15 Dec): Task (what), Assignment (who, by when, by whom), Linked record (the
 * investigation or its action, opening its page) and History (created, last changed, completed). Each fact once.
 */
export function TaskFacts({ task }: { task: TaskView }) {
  const { dueText, atText } = useTaskDates();
  const linked = Boolean(task.linkType);
  return (
    <div className="grid items-start gap-4 lg:grid-cols-2" data-testid="task-facts">
      <Section framed title="Task" headingLevel={2}>
        <FactRows facts={[{ label: 'Description', value: task.description?.trim() || <Absent>No description</Absent>, testId: 'task-description' }]} />
      </Section>
      <Section framed title="Assignment" headingLevel={2}>
        <FactRows facts={assignmentFacts(task, dueText)} />
      </Section>
      <Section framed title="Linked record" headingLevel={2} help={linked ? taskLinkHelp() : undefined}>
        <FactRows facts={[{ label: 'Linked to', value: <LinkedTo task={task} />, testId: 'task-link' }]} />
      </Section>
      <Section framed title="History" headingLevel={2}>
        <FactRows facts={historyFacts(task, atText)} />
      </Section>
    </div>
  );
}
