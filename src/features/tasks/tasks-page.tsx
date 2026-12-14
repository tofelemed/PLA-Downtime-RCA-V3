import { useEffect, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useTaskSummary, useTasksPage } from '@/api/v2/queries/administration-tasks';
import { PageGate } from '@/features/admin/shared/page-gate';
import { useUrlFilters } from '@/features/admin/shared/use-url-filters';
import { pageNameOf } from '@/features/auth/navigation-items';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { DataTable } from '@/features/ux-kit/data-table';
import { Page, PageHeader, Section, useCurrentAddress, withReturnTo } from '@/features/ux-kit/page-layout';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { NewTaskButton } from './components/new-task-button';
import { taskColumns } from './components/task-columns';
import { TaskSummary } from './components/task-summary';
import { TaskViewTabs } from './components/task-view-tabs';
import { TaskListFilters } from './components/tasks-filter-bar';
import { useTaskDates } from './model/task-dates';
import { taskListHelp } from './model/task-help';
import { isFiltered, TASK_LIST_DEFAULTS, toFilters } from './model/task-list-filters';
import { TASKS_EYEBROW } from './model/task-return';

const LIST_ANCHOR = 'task-list';

/** Action items of the selected plant (owner requirement "v2 only": replaces the v1 Tasks page). */
export function TasksPage() {
  const { canViewOperations } = useCapabilities();
  return (
    <PageGate title={pageNameOf('/tasks')} eyebrow={TASKS_EYEBROW} allowed={canViewOperations} deniedText="You don't have permission to see tasks.">
      <TasksScreen />
    </PageGate>
  );
}

/** A KPI card lands on the list card (ruling 9). */
function useScrollToList() {
  const { hash, search } = useLocation();
  useEffect(() => {
    if (hash === `#${LIST_ANCHOR}`) document.getElementById(LIST_ANCHOR)?.scrollIntoView?.({ block: 'start' });
  }, [hash, search]);
}

/**
 * `/tasks` (Reliability › Tasks, owner 15 Dec): eyebrow "Reliability" and the title, the views All tasks · My tasks and
 * "New task" top right; the six KPI cards; the "Tasks" card with its filters in the head and the shared table. A row
 * opens the task with this list's address in `back`, so the task page returns here as left.
 */
function TasksScreen() {
  const navigate = useNavigate();
  const here = useCurrentAddress();
  const { canWriteTasks } = useCapabilities();
  const { dueText } = useTaskDates();
  const wide = useMediaQuery('(min-width: 640px)', true);
  const [values, setValues] = useUrlFilters(TASK_LIST_DEFAULTS);
  const filters = toFilters(values);
  const tasks = useTasksPage(filters);
  const summary = useTaskSummary(filters);
  const columns = useMemo(() => taskColumns({ dueText, canWrite: canWriteTasks, wide, withAssignee: true }), [dueText, canWriteTasks, wide]);
  useScrollToList();
  const emptyText = isFiltered(values) ? 'No task matches the filters.' : 'No tasks in this plant yet.';
  const actions = (
    <>
      <TaskViewTabs values={values} />
      <NewTaskButton />
    </>
  );
  return (
    <Page width="wide">
      <div className="space-y-4">
        <PageHeader eyebrow={TASKS_EYEBROW} title={pageNameOf('/tasks')} actions={actions} />
        <TaskSummary summary={summary.data} isError={summary.isError} error={summary.error} onRetry={() => void summary.refetch()} values={values} />
        <Section framed id={LIST_ANCHOR} title="Tasks" filters={<TaskListFilters values={values} onChange={setValues} />} help={taskListHelp()}>
          <DataTable
            caption="Tasks"
            columns={columns}
            rows={tasks.rows}
            getRowKey={(task) => task.id}
            pager={tasks.pager}
            status={tasks.status}
            density="compact"
            empty={{ title: 'No tasks', text: emptyText }}
            onRowClick={(task) => navigate(withReturnTo(`/tasks/${task.id}`, here))}
            rowLabel={(task) => `Open task ${task.title}`}
          />
        </Section>
      </div>
    </Page>
  );
}
