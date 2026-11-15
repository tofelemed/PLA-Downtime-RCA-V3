import { Skeleton } from '@/components/ui/skeleton';
import { useMasterDataSummary } from '@/features/master-data/api/use-master-data-summary';
import type { MasterDataSummaryView } from '@/features/master-data/api/master-data-types';
import { PLANT_TILES, RCA_TILES } from '@/features/master-data/overview/plant-record-tiles';
import { KpiTile, KpiTileRow } from '@/features/pla-analytics/dashboard/kpi-tile';
import type { CardHelpContent } from '@/features/ux-kit/card-help';
import { FriendlyErrorAlert } from '@/features/ux-kit/errors';
import { Section } from '@/features/ux-kit/page-layout';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';

const TILES = [...PLANT_TILES, ...RCA_TILES];

/** "About plant records" (ruling 5): what the counts are; each tile's one-liner from the old overview. */
const RECORDS_HELP: CardHelpContent = {
  eyebrow: 'Configuration',
  title: 'About plant records',
  sections: [
    { heading: 'What it shows', text: 'Active records of the plant selected in the header. Retired ones stay in history and can be restored. Each tile opens its list.' },
    { heading: 'Tiles', terms: TILES.map((tile) => ({ term: tile.title, text: tile.text })) },
  ],
};

function Tiles({ summary }: { summary: MasterDataSummaryView }) {
  const { number } = useNumberFormat();
  return (
    <KpiTileRow className="xl:grid-cols-6">
      {TILES.map((tile) => (
        <KpiTile key={tile.to} testId={`plant-records-${tile.count}`} spec={{ title: tile.title }} value={number(summary[tile.count])} drill={{ to: tile.to, label: 'List', name: `${tile.title} list` }} stacked titleLines={2} />
      ))}
    </KpiTileRow>
  );
}

function TileSkeletons() {
  return (
    <div role="status" aria-label="Loading plant records">
      <KpiTileRow className="xl:grid-cols-6">
        {TILES.map((tile) => <Skeleton key={tile.to} className="h-24" />)}
      </KpiTileRow>
    </div>
  );
}

/**
 * The plant's active record counts (page 43 Ask 43.1, ruling 5), for master-data administrators: six tiles, each opening
 * its list; a refused request shows the error and Retry in place of the tiles, never beside them.
 */
export function PlantRecordsCard() {
  const summary = useMasterDataSummary();
  return (
    <Section framed title="Plant records" help={RECORDS_HELP}>
      {summary.isError && <FriendlyErrorAlert error={summary.error} onRetry={() => void summary.refetch()} />}
      {!summary.isError && summary.data && <Tiles summary={summary.data} />}
      {!summary.isError && !summary.data && <TileSkeletons />}
    </Section>
  );
}
