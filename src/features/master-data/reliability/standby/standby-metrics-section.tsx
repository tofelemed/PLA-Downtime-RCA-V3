import type { ReactNode } from 'react';
import { useStandbyMetrics, type StandbyWindow } from '@/api/v2/queries/reliability-standby';
import { DataTable } from '@/features/ux-kit/data-table';
import { PageDatesChip } from '@/features/ux-kit/global-window';
import { Section } from '@/features/ux-kit/page-layout';
import { useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { CardHeadEnd } from '../shared/card-head-end';
import type { ReliabilityFormat } from '../shared/use-reliability-format';
import { measureColumns } from './standby-columns';
import { measuresHelp } from './standby-help';
import { StandbyLogCard } from './standby-log-card';
import { useStandbyAssets, type StandbyAssets } from './use-standby-assets';
import { useStandbyWindow } from './use-standby-window';

const TITLE = 'Measures';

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

/** A measures row opened: the log card shows that asset and comes into view. */
const showLogCard = () => document.getElementById('standby-log-card')?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });

interface MeasuresCardProps {
  window: StandbyWindow;
  format: ReliabilityFormat;
  assets: StandbyAssets;
  /** an older link's own dates: the chip that drops them, on the head's left */
  datesChip?: ReactNode;
  onDrill: (assetId: string) => void;
}

/** The measures per standby asset (ruling 22), as the server computed them for the window; a row opens its log. */
function MeasuresCard({ window, format, assets, datesChip, onDrill }: MeasuresCardProps) {
  const metrics = useStandbyMetrics(window);
  const wide = useMediaQuery('(min-width: 640px)', true);
  return (
    <Section framed title={TITLE} titleAside={datesChip} actions={<CardHeadEnd title={TITLE} help={measuresHelp()} />} attributes={{ 'data-testid': 'standby-measures' }}>
      <DataTable
        caption="Standby measures per asset"
        columns={measureColumns({ format, assets }, wide)}
        rows={metrics.data ?? []}
        getRowKey={(m) => m.assetId}
        onRowClick={(m) => onDrill(m.assetId)}
        rowLabel={(m) => `Show the log of ${assets.codeOf(m.assetId)}`}
        status={{ isLoading: metrics.isLoading, isError: metrics.isError, error: metrics.error, onRetry: () => void metrics.refetch() }}
        empty={{ title: 'No standby equipment in this window', text: 'No standby equipment in this window.' }}
      />
    </Section>
  );
}

/**
 * The Measures and Log entries cards (page 47 rulings 21–23) over the header window (owner 14 Dec 2026), or the dates of
 * the link that opened the page until cleared. Every figure is the server's (SME D9): failed starts per start demand and
 * test failures counted separately; the operating MTBF on the asset's own running time.
 */
export function StandbyMetricsSection({ format, canWrite }: { format: ReliabilityFormat; canWrite: boolean }) {
  const { window, fromLink, clearLink } = useStandbyWindow(format.timezone);
  const assets = useStandbyAssets();
  const [assetId, setAssetId] = useLogAsset();
  const drill = (id: string) => {
    setAssetId(id);
    showLogCard();
  };
  const chip = fromLink ? <PageDatesChip onClear={clearLink} testId="standby-dates-chip" /> : undefined;
  return (
    <>
      <MeasuresCard window={window} format={format} assets={assets} datesChip={chip} onDrill={drill} />
      <StandbyLogCard window={window} format={format} assets={assets} assetId={assetId} onShowEvery={() => setAssetId('')} canWrite={canWrite} />
    </>
  );
}
