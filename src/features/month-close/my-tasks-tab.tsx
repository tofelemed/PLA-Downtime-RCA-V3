import { useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTasksPage, type TaskFilters } from '@/api/v2/queries/administration-tasks';
import { taskColumns } from '@/features/tasks/components/task-columns';
import { useTaskDates } from '@/features/tasks/model/task-dates';
import { DataTable } from '@/features/ux-kit/data-table';
import { useCurrentAddress, withReturnTo } from '@/features/ux-kit/page-layout';
import { ReportLookContext } from '@/features/ux-kit/report-look';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { MyWorkCard } from './my-work-card';
import { MY_WORK_LOOK } from './my-work-look';

/** The signed-in user's open tasks, earliest due first (server filters of `GET /v2/tasks`). */
const MY_OPEN_TASKS: TaskFilters = { assignedToMe: true, statuses: ['Open', 'In Progress'], sort: 'dueDate' };

/** The full Tasks page filtered to the user's tasks. */
const MY_TASKS_HREF = '/tasks?mine=1';

/**
 * "My work" → Tasks: a compact, read-only list of the user's open tasks (no assignee column — they are
 * all the user's); a row opens the task with this tab in `back`, and the footer opens the Tasks page filtered to
 * "My tasks". The table is the Tasks page's (page 27): short due day with the Overdue badge, stacked rows on phones.
 */
export function MyTasksTab() {
  const navigate = useNavigate();
  const here = useCurrentAddress();
  const { dueText } = useTaskDates();
  const wide = useMediaQuery('(min-width: 640px)', true);
  const tasks = useTasksPage(MY_OPEN_TASKS);
  const columns = useMemo(() => taskColumns({ dueText, canWrite: false, wide, withAssignee: false }), [dueText, wide]);
  return (
    <ReportLookContext.Provider value={MY_WORK_LOOK}>
      <MyWorkCard
        title="My open tasks"
        testId="my-work-tasks"
        actions={
          <Link className="text-sm underline" to={MY_TASKS_HREF}>
            All my tasks
          </Link>
        }
      >
        <DataTable
          caption="My open tasks"
          columns={columns}
          rows={tasks.rows}
          getRowKey={(task) => task.id}
          pager={tasks.pager}
          status={tasks.status}
          density="compact"
          empty={{ title: 'No open tasks', text: 'No open or in-progress task is assigned to you.' }}
          onRowClick={(task) => navigate(withReturnTo(`/tasks/${task.id}`, here))}
          rowLabel={(task) => `Open task ${task.title}`}
        />
      </MyWorkCard>
    </ReportLookContext.Provider>
  );
}
