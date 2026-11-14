import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { FilterSelect } from '@/features/admin/shared/filter-select';
import { PageBand } from '@/features/ux-kit/band';
import { DebouncedSearchInput } from '@/features/ux-kit/debounced-search-input';
import { bandSummary, TASK_PRIORITY_OPTIONS, TASK_STATUS_OPTIONS, type TaskListValues } from '../model/task-list-filters';

export type TasksFilterValues = TaskListValues;

export interface TasksFilterBarProps {
  values: TasksFilterValues;
  onChange: (patch: Partial<TasksFilterValues>) => void;
}

/** A band switch with its words (page 27 ruling 3); page 41's "Only what I can decide" reuses it. */
export function Toggle({ id, label, checked, onChange }: { id: string; label: string; checked: boolean; onChange: (on: boolean) => void }) {
  return (
    <div className="flex h-9 items-center gap-2">
      <Switch id={id} checked={checked} onCheckedChange={onChange} />
      <Label htmlFor={id}>{label}</Label>
    </div>
  );
}

/**
 * The Tasks page's band (page 27 rulings 2, 3), above both cards: the search, Status and Priority named by their
 * placeholder and options at fixed widths, then the My tasks and Overdue only switches with their words. Below 640 px it
 * folds into one button reading what it is set to. The URL keys and the server filters are unchanged.
 */
export function TasksFilterBar({ values, onChange }: TasksFilterBarProps) {
  return (
    <PageBand label="Tasks scope" summary={bandSummary(values)} testId="tasks-band">
      <DebouncedSearchInput id="tasks-search" label="Search tasks" placeholder="Search tasks" className="sm:w-64 [&_input]:h-9" value={values.q} onChange={(q) => onChange({ q })} />
      <FilterSelect id="tasks-status" label="Status" className="h-9 sm:w-44" value={values.status} options={TASK_STATUS_OPTIONS} onChange={(status) => onChange({ status })} />
      <FilterSelect id="tasks-priority" label="Priority" className="h-9 sm:w-44" value={values.priority} options={TASK_PRIORITY_OPTIONS} onChange={(priority) => onChange({ priority })} />
      <Toggle id="tasks-mine" label="My tasks" checked={values.mine === '1'} onChange={(on) => onChange({ mine: on ? '1' : '' })} />
      <Toggle id="tasks-overdue" label="Overdue only" checked={values.overdue === '1'} onChange={(on) => onChange({ overdue: on ? '1' : '' })} />
    </PageBand>
  );
}
