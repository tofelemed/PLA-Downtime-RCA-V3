import { useMemo } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useCreateTask, useTask, useUpdateTask } from '@/api/v2/queries/administration-tasks';
import type { TaskView } from '@/api/v2/types/administration';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { PageGate } from '@/features/admin/shared/page-gate';
import { usePlantDates } from '@/features/admin/shared/use-plant-dates';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { resolvedActorText } from '@/features/ux-kit/labels/actor-labels';
import { Page, PageHeader, withReturnTo } from '@/features/ux-kit/page-layout';
import { TaskOverdueBadge } from './components/task-badges';
import { DeleteTaskButton, MarkCompleteButton } from './components/task-detail-actions';
import { TaskForm } from './components/task-form';
import { formOfTask, newTaskForm, toCreateTask, toUpdateTask, type TaskFormValues } from './model/task-form';
import { useTaskDates } from './model/task-dates';
import { useTaskReturn } from './model/task-return';
import { useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';
import { LINK_CLASS } from '@/features/ux-kit/link-class';
import { cn } from '@/lib/utils';

const EYEBROW = 'Asset reliability';

/** `/tasks/new` (optionally `?linkType=RCA&linkId=…`) and `/tasks/:taskId` (was the task dialog). */
export function TaskFormPage() {
  const { canViewOperations } = useCapabilities();
  const { taskId } = useParams();
  return (
    <PageGate title="Task" allowed={canViewOperations} deniedText="You don't have permission to see tasks.">
      {taskId ? <EditTask id={taskId} /> : <NewTask />}
    </PageGate>
  );
}

/** A read-only role cannot create (ruling 15): the server would refuse, so the form is not offered. */
function NewTaskRefusal() {
  const back = useTaskReturn();
  return (
    <Page>
      <PageHeader eyebrow={EYEBROW} title="New task" breadcrumbs={false} />
      <DataState state="no-permission" detail="Your role in this plant can view tasks but not create them." />
      <p>
        <Link to={back.to} className={cn(LINK_CLASS, 'text-sm font-medium')}>
          {back.label}
        </Link>
      </p>
    </Page>
  );
}

function NewTask() {
  const { canWriteTasks } = useCapabilities();
  return canWriteTasks ? <NewTaskForm /> : <NewTaskRefusal />;
}

/** Creates the task, then opens its own page (replace) keeping the way back (ruling 12); a refusal stays inline. */
function NewTaskForm() {
  const navigate = useNavigate();
  const [params] = useLatestSearchParams();
  const { session } = useAuth();
  const dates = usePlantDates();
  const create = useCreateTask();
  const { toast } = useToast();
  const back = useTaskReturn();
  const initial = useMemo(() => newTaskForm(session?.user.id ?? '', params.get('linkType'), params.get('linkId')), [session, params]);
  const submit = async (values: TaskFormValues) => {
    const task = await create.submit(toCreateTask(values, dates.endOfDay));
    toast({ title: 'Task created' });
    navigate(withReturnTo(`/tasks/${task.id}`, back.to), { replace: true });
  };
  return (
    <Page>
      <PageHeader eyebrow={EYEBROW} title="New task" breadcrumbs={false} />
      <TaskForm mode="create" initial={initial} readOnly={false} onSubmit={submit} />
    </Page>
  );
}

function EditTask({ id }: { id: string }) {
  const task = useTask(id);
  const back = useTaskReturn();
  if (!task.data) {
    return (
      <Page>
        <PageHeader eyebrow={EYEBROW} title="Task" breadcrumbs={false} />
        <DataState state={dataStateOf(task)} error={task.error} onRetry={() => void task.refetch()} back={{ to: back.to, label: back.place }} />
      </Page>
    );
  }
  return <TaskDetail task={task.data} />;
}

/** "Assigned by Reza · created 7 Nov 09:12", then "· completed 9 Nov 14:20" once completed (rulings 4, 6). */
function metaLine(task: TaskView, atText: (iso: string | null | undefined) => string): string {
  const created = `Assigned by ${resolvedActorText(task.assignedById, task.assignedByName)} · created ${atText(task.createdAt)}`;
  return task.completedAt ? `${created} · completed ${atText(task.completedAt)}` : created;
}

/** An existing task: its title as the h1; the facts, Overdue and Mark complete in the card head; Delete at its foot. */
function TaskDetail({ task }: { task: TaskView }) {
  const navigate = useNavigate();
  const { canWriteTasks } = useCapabilities();
  const dates = usePlantDates();
  const { atText } = useTaskDates();
  const update = useUpdateTask();
  const { toast } = useToast();
  const back = useTaskReturn();
  const original = useMemo(() => formOfTask(task, dates.dayOf), [task, dates]);
  const submit = async (values: TaskFormValues) => {
    const body = toUpdateTask(values, original, dates.endOfDay);
    if (Object.keys(body).length === 0) return navigate(back.to);
    await update.submit({ id: task.id, body });
    toast({ title: 'Task updated' });
  };
  const head = {
    badge: task.overdue ? <TaskOverdueBadge /> : undefined,
    meta: metaLine(task, atText),
    actions: canWriteTasks ? (dirty: boolean) => <MarkCompleteButton task={task} dirty={dirty} /> : undefined,
  };
  return (
    <Page>
      <PageHeader eyebrow={EYEBROW} title={task.title} breadcrumbs={false} />
      <TaskForm
        key={task.updatedAt}
        mode="edit"
        initial={original}
        assigneeName={task.assigneeName}
        rcaActionId={task.rcaActionId}
        readOnly={!canWriteTasks}
        onSubmit={submit}
        head={head}
        end={canWriteTasks ? <DeleteTaskButton task={task} back={back.to} /> : undefined}
      />
    </Page>
  );
}
