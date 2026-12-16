import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { useTask } from '@/api/v2/queries/administration-tasks';
import type { TaskView } from '@/api/v2/types/administration';
import { PageGate } from '@/features/admin/shared/page-gate';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { Page, PageHeader } from '@/features/ux-kit/page-layout';
import { NEW_TASK_REFUSED } from './components/new-task-button';
import { NewTaskForm } from './components/new-task-form';
import { TaskLabels } from './components/task-badges';
import { TaskHeaderActions } from './components/task-detail-actions';
import { TaskEditDialog } from './components/task-edit-dialog';
import { TaskFacts } from './components/task-facts';
import { TASKS_EYEBROW, useTaskReturn } from './model/task-return';

/** `/tasks/new` (optionally `?linkType=RCA&linkId=…`) and `/tasks/:taskId`: "Tasks › <page>", the parent clickable. */
export function TaskFormPage() {
  const { canViewOperations } = useCapabilities();
  const { taskId } = useParams();
  return (
    <PageGate title="Task" eyebrow={TASKS_EYEBROW} allowed={canViewOperations} deniedText="You don't have permission to see tasks.">
      {taskId ? <TaskPage id={taskId} /> : <NewTaskPage />}
    </PageGate>
  );
}

/** "Tasks › New task": the step form for writers; a read-only role gets the refusal (ruling 15), the server would refuse. */
function NewTaskPage() {
  const { canWriteTasks } = useCapabilities();
  const back = useTaskReturn();
  return (
    <Page>
      <div className="space-y-4">
        <PageHeader title="New task" parent={back.parent} />
        {canWriteTasks ? <NewTaskForm /> : <DataState state="no-permission" detail={NEW_TASK_REFUSED} back={{ to: back.to, label: back.place }} />}
      </div>
    </Page>
  );
}

function TaskPage({ id }: { id: string }) {
  const task = useTask(id);
  const back = useTaskReturn();
  if (!task.data) {
    return (
      <Page>
        <div className="space-y-4">
          <PageHeader title="Task" parent={back.parent} />
          <DataState state={dataStateOf(task)} error={task.error} onRetry={() => void task.refetch()} back={{ to: back.to, label: back.place }} />
        </div>
      </Page>
    );
  }
  return <TaskRecord task={task.data} />;
}

/**
 * One task's page (owner 16 Dec, as the RCA action page): "Tasks › <task>" with the status, Overdue, priority, due and
 * assignee labels under it; More (Delete task…), Edit and Mark complete top right for writers; a wide Task card beside a
 * narrow Record card. Edit opens the Edit task dialog.
 */
function TaskRecord({ task }: { task: TaskView }) {
  const back = useTaskReturn();
  const [editing, setEditing] = useState(false);
  return (
    <Page width="wide">
      <div className="space-y-4" data-testid="task-record">
        <PageHeader title={task.title} parent={back.parent} description={<TaskLabels task={task} />} actions={<TaskHeaderActions task={task} back={back.to} onEdit={() => setEditing(true)} />} />
        <TaskFacts task={task} />
        {editing && <TaskEditDialog key={task.updatedAt} task={task} onClose={() => setEditing(false)} />}
      </div>
    </Page>
  );
}
