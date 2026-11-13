import type { TaskSummaryView } from '@/api/v2/types/administration';
import { Skeleton } from '@/components/ui/skeleton';
import { KpiTile, KpiTileRow, type KpiDrill } from '@/features/pla-analytics/dashboard/kpi-tile';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { activeTile, TASK_LIST_DEFAULTS, tileSearch, type TaskListValues, type TaskTileKey } from '../model/task-list-filters';

/** The six counts in order (page 27 ruling 10): the closed states together, Overdue last as a part of Open and In progress. */
const TILES: ReadonlyArray<{ key: TaskTileKey; figure: keyof Omit<TaskSummaryView, 'asOf'>; label: string; rows: string }> = [
  { key: 'all', figure: 'total', label: 'All tasks', rows: 'all the tasks' },
  { key: 'open', figure: 'open', label: 'Open', rows: 'the open tasks' },
  { key: 'inProgress', figure: 'inProgress', label: 'In progress', rows: 'the tasks in progress' },
  { key: 'completed', figure: 'completed', label: 'Completed', rows: 'the completed tasks' },
  { key: 'cancelled', figure: 'cancelled', label: 'Cancelled', rows: 'the cancelled tasks' },
  { key: 'overdue', figure: 'overdue', label: 'Overdue', rows: 'the overdue tasks' },
];

export interface TaskSummaryProps {
  summary: TaskSummaryView | undefined;
  loading: boolean;
  /** the failed summary call; the tiles give way to the error with a retry */
  error?: unknown;
  isError?: boolean;
  onRetry?: () => void;
  /** the list's filters: each tile's drill keeps them and sets its own (ruling 9) */
  values?: TaskListValues;
}

/** "List ↓": the list below with the tile's filter, scrolled to (Ask 2, ruling 9). */
const drillOf = (values: TaskListValues, tile: (typeof TILES)[number]): KpiDrill => ({
  to: { search: tileSearch(values, tile.key), hash: 'task-list' },
  label: 'List',
  inPage: true,
  name: `List ${tile.rows}`,
});

/** Task counts of the current filters, counted by the server, in the shared tile (ruling 4); each lists its tasks. */
export function TaskSummary({ summary, loading, error, isError = false, onRetry, values = TASK_LIST_DEFAULTS }: TaskSummaryProps) {
  const { number } = useNumberFormat();
  if (isError) return <DataState state={dataStateOf({ isLoading: false, isError, error })} error={error} onRetry={onRetry} />;
  const active = activeTile(values);
  return (
    <div role="group" aria-label="Task counts">
      <KpiTileRow className="xl:grid-cols-6">
        {TILES.map((tile) => (
          <KpiTile
            key={tile.key}
            testId={`task-tile-${tile.key}`}
            spec={{ title: tile.label, highlight: tile.key === active }}
            value={loading || !summary ? <Skeleton className="h-7 w-10" /> : number(summary[tile.figure])}
            drill={drillOf(values, tile)}
            stacked
          />
        ))}
      </KpiTileRow>
    </div>
  );
}
