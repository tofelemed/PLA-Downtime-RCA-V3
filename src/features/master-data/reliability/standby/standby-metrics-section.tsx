import { useStandbyMetrics, type StandbyWindow } from '@/api/v2/queries/reliability-standby';
import { plantDaysText } from '@/features/rca/reliability/window-text';
import { PageBand } from '@/features/ux-kit/band';
import { DataTable } from '@/features/ux-kit/data-table';
import { DateRangeInput } from '@/features/ux-kit/date-inputs';
import { Section } from '@/features/ux-kit/page-layout';
import { useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { useCalendarPreference } from '@/lib/dates';
import { useAssetLookup } from '../shared/use-asset-lookup';
import { usePlantWindow } from '../shared/use-plant-window';
import type { ReliabilityFormat } from '../shared/use-reliability-format';
import { measureColumns } from './standby-columns';
import { measuresHelp } from './standby-help';
import { StandbyLogCard } from './standby-log-card';

/** The log's asset (Ask 47.3) in the URL (`?assetId=`), so reload and Back keep the drill. */
function useLogAsset(): [string, (assetId: string) => void] {
  const [params, setParams] = useLatestSearchParams();
  const set = (assetId: string) =>
    setParams((current) => {
      const next = new URLSearchParams(current);
      if (assetId) next.set('assetId', assetId);
      else next.delete('assetId');
      return next;
    }, { replace: true });
  return [params.get('assetId') ?? '', set];
}

/** "Log ↓": the log card shows that asset, and comes into view below the measures. */
const showLogCard = () => document.getElementById('standby-log-card')?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });

interface MeasuresCardProps {
  window: StandbyWindow;
  format: ReliabilityFormat;
  onDrill: (assetId: string) => void;
}

/** The measures per standby asset (ruling 22), as the server computed them for the window. */
function MeasuresCard({ window, format, onDrill }: MeasuresCardProps) {
  const metrics = useStandbyMetrics(window);
  const { assets, labelOf } = useAssetLookup();
  const wide = useMediaQuery('(min-width: 640px)', true);
  const assetCode = (id: string) => assets.find((asset) => asset.id === id)?.code ?? labelOf(id);
  return (
    <Section framed title="Measures" help={measuresHelp()} attributes={{ 'data-testid': 'standby-measures' }}>
      <DataTable
        caption="Standby measures per asset"
        columns={measureColumns({ format, assetLabel: labelOf, assetCode, onDrill }, wide)}
        rows={metrics.data ?? []}
        getRowKey={(m) => m.assetId}
        status={{ isLoading: metrics.isLoading, isError: metrics.isError, error: metrics.error, onRetry: () => void metrics.refetch() }}
        empty={{ title: 'No standby equipment in this window', text: 'No standby equipment in this window.' }}
      />
    </Section>
  );
}

/**
 * The Measures view (page 47 rulings 21–23): the band holds the window (default the last 30 plant days, kept in the URL
 * as `from` / `to`), then the Measures and Log entries cards. Every figure is the server's (SME D9): failed starts per
 * start demand and test failures counted separately; the operating MTBF on the asset's own running time.
 */
export function StandbyMetricsSection({ format, canWrite }: { format: ReliabilityFormat; canWrite: boolean }) {
  const { range, setRange, window } = usePlantWindow(30, format.timezone, true);
  const preference = useCalendarPreference();
  const [assetId, setAssetId] = useLogAsset();
  const summary = window ? plantDaysText(window, { timeZone: format.timezone, ...preference }) : 'Choose the window';
  const drill = (id: string) => {
    setAssetId(id);
    showLogCard();
  };
  return (
    <>
      <PageBand label="Standby window" summary={summary} testId="standby-window">
        <DateRangeInput label="Window" value={range} timeZone={format.timezone} onChange={setRange} textEntry calendarPicker toolbar />
      </PageBand>
      {window && (
        <>
          <MeasuresCard window={window} format={format} onDrill={drill} />
          <StandbyLogCard window={window} format={format} assetId={assetId} onShowEvery={() => setAssetId('')} canWrite={canWrite} />
        </>
      )}
    </>
  );
}
