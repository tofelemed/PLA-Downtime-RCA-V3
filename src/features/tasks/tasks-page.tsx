import { useEffect, useMemo } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useTaskSummary, useTasksPage } from '@/api/v2/queries/administration-tasks';
import { Button } from '@/features/ux-kit/controls/button';
import { PageGate } from '@/features/admin/shared/page-gate';
import { useUrlFilters } from '@/features/admin/shared/use-url-filters';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { DataTable } from '@/features/ux-kit/data-table';
import { Page, PageHeader, Section, useCurrentAddress, withReturnTo } from '@/features/ux-kit/page-layout';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { ActionIcon } from '@/lib/icons';
import { taskColumns } from './components/task-columns';
import { TaskSummary } from './components/task-summary';
import { TasksFilterBar } from './components/tasks-filter-bar';
import { useTaskDates } from './model/task-dates';
import { taskCountsHelp, taskListHelp } from './model/task-help';
import { isFiltered, TASK_LIST_DEFAULTS, toFilters } from './model/task-list-filters';

const LIST_ANCHOR = 'task-list';

/** Action items of the selected plant (owner requirement "v2 only": replaces the v1 Tasks page). */
export function TasksPage() {
  const { canViewOperations } = useCapabilities();
  return (
    <PageGate title="Tasks" allowed={canViewOperations} deniedText="You don't have permission to see tasks.">
      <TasksScreen />
    </PageGate>
  );
}

/** A tile's "List ↓" lands on the list card (ruling 9). */
function useScrollToList() {
  const { hash, search } = useLocation();
  useEffect(() => {
    if (hash === `#${LIST_ANCHOR}`) document.getElementById(LIST_ANCHOR)?.scrollIntoView?.({ block: 'start' });
  }, [hash, search]);
}

function NewTaskLink() {
  return (
    <Button asChild>
      <Link to="/tasks/new">
        <ActionIcon.add aria-hidden="true" />
        New task
      </Link>
    </Button>
  );
}

/**
 * Page 27: the eyebrow and the title; the band (search, Status, Priority, My tasks, Overdue only) above the cards "Task
 * counts" (six tiles that list their tasks) and "Task list" (New task in its head); one help button per card. A row opens
 * the task with this list's address in `back`, so the task page returns here as left.
 */
function TasksScreen() {
  const navigate = useNavigate();
  const here = useCurrentAddress();
  const { canWriteTasks } = useCapabilities();
  const { dueText, atText } = useTaskDates();
  const wide = useMediaQuery('(min-width: 640px)', true);
  const [values, setValues] = useUrlFilters(TASK_LIST_DEFAULTS);
  const filters = toFilters(values);
  const tasks = useTasksPage(filters);
  const summary = useTaskSummary(filters);
  const columns = useMemo(() => taskColumns({ dueText, canWrite: canWriteTasks, wide, withAssignee: true }), [dueText, canWriteTasks, wide]);
  useScrollToList();
  const emptyText = isFiltered(values) ? 'No task matches the filters.' : 'No tasks in this plant yet.';
  return (
    <Page width="wide">
      <PageHeader eyebrow="Asset reliability" title="Tasks" />
      <TasksFilterBar values={values} onChange={setValues} />
      <Section framed title="Task counts" help={taskCountsHelp({ asOf: summary.data ? atText(summary.data.asOf) : null })}>
        <TaskSummary summary={summary.data} loading={summary.isLoading} isError={summary.isError} error={summary.error} onRetry={() => void summary.refetch()} values={values} />
      </Section>
      <Section framed id={LIST_ANCHOR} title="Task list" actions={canWriteTasks && <NewTaskLink />} help={taskListHelp()}>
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
    </Page>
  );
}
