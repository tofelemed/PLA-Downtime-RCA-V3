import { useRcaSummary } from '@/api/v2/queries/rca-cases';
import { Skeleton } from '@/components/ui/skeleton';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { rcaTileDrill, type RcaCountKey } from './dashboard-drills';
import { KpiTile, KpiTileRow } from './kpi-tile';

const TILES: ReadonlyArray<{ key: RcaCountKey; title: string }> = [
  { key: 'open', title: 'Open investigations' },
  { key: 'overdue', title: 'Overdue investigations' },
  { key: 'critical', title: 'Open critical' },
  { key: 'overdueActions', title: 'Overdue actions' },
  { key: 'effectivenessPending', title: 'Effectiveness pending' },
];

/**
 * The five RCA counts of the caller's scope (server counts; plant-wide, not windowed). Each value is plain and the
 * tile's foot opens its filtered list (page 39 ruling 8); Effectiveness pending opens the actions waiting for their
 * result (owner D22, Ask 4). What each count means is in the card's help.
 */
export function RcaTiles() {
  const query = useRcaSummary();
  const data = query.data;
  const { number } = useNumberFormat();
  return (
    <div className="space-y-3" data-testid="dashboard-rca">
      {query.isLoading ? (
        <Skeleton className="h-20 w-full" />
      ) : (
        <DataState state={dataStateOf(query)} error={query.error} onRetry={() => query.refetch()}>
          {data && (
            <KpiTileRow>
              {TILES.map((tile) => (
                <KpiTile
                  key={tile.key}
                  spec={{ title: tile.title }}
                  value={
                    <span data-testid={`dashboard-rca-${tile.key}`} data-count={data[tile.key]}>
                      {number(data[tile.key])}
                    </span>
                  }
                  drill={{ ...rcaTileDrill(tile.key), name: `${tile.title}: open the list` }}
                  stacked
                  testId={`dashboard-rca-${tile.key}-tile`}
                />
              ))}
            </KpiTileRow>
          )}
        </DataState>
      )}
    </div>
  );
}
