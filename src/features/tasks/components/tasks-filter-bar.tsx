import { BandSelect } from '@/features/pla-analytics/components/band-select';
import { DebouncedSearchInput } from '@/features/ux-kit/debounced-search-input';
import { dueWord, priorityWord, statusWord, TASK_DUE_VALUES, TASK_PRIORITY_VALUES, TASK_STATUS_VALUES, type TaskListValues } from '../model/task-list-filters';

export interface TaskListFiltersProps {
  values: TaskListValues;
  onChange: (patch: Partial<TaskListValues>) => void;
}

/**
 * The Tasks card's filters, in its head (owner 14 Dec card heads, as the Investigations card): the search first, then
 * Status, Priority and Overdue only, named by their options, widths fitting their content. The view (All tasks / My
 * tasks) is in the page header. The URL keys and the server filters are unchanged.
 */
export function TaskListFilters({ values, onChange }: TaskListFiltersProps) {
  return (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Task filters" data-testid="task-filters">
      <DebouncedSearchInput id="tasks-search" label="Search tasks" placeholder="Search tasks" className="w-56 max-w-none" value={values.q} onChange={(q) => onChange({ q })} />
      <BandSelect id="tasks-status" label="Status" value={values.status} options={TASK_STATUS_VALUES} labelOf={statusWord} onChange={(status) => onChange({ status })} widthClass="w-auto" />
      <BandSelect id="tasks-priority" label="Priority" value={values.priority} options={TASK_PRIORITY_VALUES} labelOf={priorityWord} onChange={(priority) => onChange({ priority })} widthClass="w-auto" />
      <BandSelect id="tasks-due" label="Due" value={values.overdue} options={TASK_DUE_VALUES} labelOf={dueWord} onChange={(overdue) => onChange({ overdue })} widthClass="w-auto" />
    </div>
  );
}
