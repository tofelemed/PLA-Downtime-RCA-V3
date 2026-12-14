import { Skeleton } from '@/components/ui/skeleton';
import { useMasterDataSummary } from '@/features/master-data/api/use-master-data-summary';
import type { MasterDataSummaryView } from '@/features/master-data/api/master-data-types';
import { PLANT_TILES, RCA_TILES } from '@/features/master-data/overview/plant-record-tiles';
import { FriendlyErrorAlert } from '@/features/ux-kit/errors';
import { KpiCard } from '@/features/ux-kit/kpi-card';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';

const TILES = [...PLANT_TILES, ...RCA_TILES];
/** Six cards in one row from 1024 px, three from 640 px, two on a phone. */
const GRID_CLASS = 'grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6';

function Cards({ summary }: { summary: MasterDataSummaryView }) {
  const { number } = useNumberFormat();
  return (
    <div className={GRID_CLASS}>
      {TILES.map((tile) => (
        <KpiCard key={tile.to} testId={`plant-records-${tile.count}`} label={tile.title} icon={tile.icon} value={number(summary[tile.count])} to={tile.to} caption={`Active records: ${tile.text}`} />
      ))}
    </div>
  );
}

function CardSkeletons() {
  return (
    <div role="status" aria-label="Loading plant records" className={GRID_CLASS}>
      {TILES.map((tile) => <Skeleton key={tile.to} className="h-[4.5rem]" />)}
    </div>
  );
}

/**
 * The plant's active record counts for master-data administrators, as KPI cards (owner P01: label, icon and value; the
 * meaning on hover; the whole card opens its list). A refused request shows the error and Retry in their place.
 */
export function PlantRecordsCard() {
  const summary = useMasterDataSummary();
  return (
    <section aria-label="Plant records" data-testid="plant-records">
      {summary.isError && <FriendlyErrorAlert error={summary.error} onRetry={() => void summary.refetch()} />}
      {!summary.isError && summary.data && <Cards summary={summary.data} />}
      {!summary.isError && !summary.data && <CardSkeletons />}
    </section>
  );
}
