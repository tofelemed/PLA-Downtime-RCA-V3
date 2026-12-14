import { Link } from 'react-router-dom';
import type { RcaActionView } from '@/api/v2/types/rca';
import { labelOf, TASK_STATUS_LABELS, useUserNames } from '@/features/ux-kit/labels';
import { LINK_CLASS } from '@/features/ux-kit/link-class';
import { Section, useCurrentAddress, withReturnTo } from '@/features/ux-kit/page-layout';
import { WarnGlyph } from '@/features/ux-kit/warn-glyph';
import { useCanWriteRca } from '../../actions/use-can-write-rca';
import { useRcaFormat } from '../../use-rca-format';
import { useCaseWorkspace } from '../case-context';
import { CreateTaskButton } from './create-task-button';
import { Absent, FactRows, type Fact } from './fact-rows';

const CLOSED_TASK = new Set(['Completed', 'Cancelled']);
const FINISHED = new Set(['done', 'cancelled']);

/** A writer may create a task for an unfinished action of an open investigation without an open task (one per action). */
function useMayCreateTask(action: RcaActionView): boolean {
  const canWriteRca = useCanWriteRca();
  const { readOnly } = useCaseWorkspace();
  const openTask = Boolean(action.linkedTask && !CLOSED_TASK.has(action.linkedTask.status));
  return canWriteRca && !readOnly && !FINISHED.has(action.status) && !openTask;
}

function taskFacts(action: RcaActionView, here: string, nameOf: (id: string) => string, day: (iso: string) => string): Fact[] {
  const task = action.linkedTask;
  if (!task) return [{ label: 'Task', value: <Absent>No task</Absent> }];
  return [
    {
      label: 'Task',
      value: (
        <Link to={withReturnTo(`/tasks/${encodeURIComponent(task.id)}`, here)} className={LINK_CLASS}>
          {labelOf(TASK_STATUS_LABELS, task.status)}
        </Link>
      ),
      testId: 'action-task',
    },
    { label: 'Assignee', value: nameOf(task.assigneeId) },
    { label: 'Due', value: task.dueDate ? day(task.dueDate) : <Absent>No due date</Absent> },
    ...(task.completedAt ? [{ label: 'Completed', value: day(task.completedAt) }] : []),
  ];
}

/**
 * The Task Management task carrying out the action (item 5; P03 D9): its status (the task's page returns here), assignee,
 * due and completion; "Create task" in the head for writers; the "!" when the task is done but the action is not — a done
 * task never completes the action.
 */
export function ActionTaskCard({ action }: { action: RcaActionView }) {
  const here = useCurrentAddress();
  const users = useUserNames([action.linkedTask?.assigneeId]);
  const { shortDay } = useRcaFormat();
  const mayCreate = useMayCreateTask(action);
  const pending = Boolean(action.taskCompletedAt) && action.status !== 'done';
  const notice = pending ? <WarnGlyph text="Task completed: record the completion evidence to complete the action." testId="action-task-completed-hint" /> : undefined;
  return (
    <Section framed title="Task" headingLevel={2} notices={notice} actions={mayCreate ? <CreateTaskButton action={action} /> : undefined} actionsBesideHelp attributes={{ 'data-testid': 'action-task-card' }}>
      <FactRows facts={taskFacts(action, here, users.nameOf, shortDay)} />
    </Section>
  );
}
