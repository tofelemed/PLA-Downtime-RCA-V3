import type { TaskSummaryView } from '@/api/v2/types/administration';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { KpiCard, type KpiCardProps } from '@/features/ux-kit/kpi-card';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { EntityIcon, StatusIcon } from '@/lib/icons';
import { TASK_LIST_DEFAULTS, tileSearch, type TaskListValues, type TaskTileKey } from '../model/task-list-filters';

/** What every count follows; Status and Overdue only filter the list, not the counts. */
const BASIS = 'Counts follow the search, the priority and the view.';

interface TileSpec {
  key: TaskTileKey;
  figure: keyof Omit<TaskSummaryView, 'asOf'>;
  label: string;
  icon: KpiCardProps['icon'];
  iconTone: KpiCardProps['iconTone'];
  meaning: string;
}

/** The six counts in order (page 27 ruling 10): the closed states together, Overdue last as a part of Open and In progress. */
const TILES: readonly TileSpec[] = [
  { key: 'all', figure: 'total', label: 'All tasks', icon: EntityIcon.task, iconTone: 'action', meaning: 'Open + In progress + Completed + Cancelled.' },
  { key: 'open', figure: 'open', label: 'Open', icon: StatusIcon.pending, iconTone: 'neutral', meaning: 'Not started yet.' },
  { key: 'inProgress', figure: 'inProgress', label: 'In progress', icon: StatusIcon.time, iconTone: 'info', meaning: 'Being worked on.' },
  { key: 'completed', figure: 'completed', label: 'Completed', icon: StatusIcon.success, iconTone: 'neutral', meaning: 'Done.' },
  { key: 'cancelled', figure: 'cancelled', label: 'Cancelled', icon: StatusIcon.empty, iconTone: 'neutral', meaning: 'Stopped, kept as a record.' },
  { key: 'overdue', figure: 'overdue', label: 'Overdue', icon: StatusIcon.warning, iconTone: 'warning', meaning: 'Open or in progress past the due plant day; part of Open and In progress, never added to them.' },
];

export interface TaskSummaryProps {
  summary: TaskSummaryView | undefined;
  /** the failed summary call; the cards give way to the error with a retry */
  error?: unknown;
  isError?: boolean;
  onRetry?: () => void;
  /** the list's filters: each card's drill keeps them and sets its own (ruling 9) */
  values?: TaskListValues;
}

/**
 * The Tasks page's KPI cards (owner P01 KPI card, P03 D2 pattern): label + icon + value, the meaning on hover, the whole
 * card opening the list below with its status (or Overdue only). The server counts; nothing is counted here.
 */
export function TaskSummary({ summary, error, isError = false, onRetry, values = TASK_LIST_DEFAULTS }: TaskSummaryProps) {
  const { number } = useNumberFormat();
  if (isError) return <DataState state={dataStateOf({ isLoading: false, isError, error })} error={error} onRetry={onRetry} />;
  return (
    <div role="group" aria-label="Task counts" className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6" data-testid="task-kpis">
      {TILES.map((tile) => (
        <KpiCard
          key={tile.key}
          label={tile.label}
          value={summary ? number(summary[tile.figure]) : null}
          to={{ search: tileSearch(values, tile.key), hash: 'task-list' }}
          icon={tile.icon}
          iconTone={tile.iconTone}
          caption={`${tile.meaning} ${BASIS}`}
          testId={`task-tile-${tile.key}`}
        />
      ))}
    </div>
  );
}
