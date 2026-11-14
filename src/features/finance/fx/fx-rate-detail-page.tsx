import { useParams } from 'react-router-dom';
import { useFxRate } from '@/api/v2/queries/valuation';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { Page, PageHeader } from '@/features/ux-kit/page-layout';
import { FinanceAreaTabs } from '../components/finance-area-tabs';
import { FxRateBand } from './fx-rate-band';
import { FxRateCard } from './fx-rate-card';

/**
 * `/finance/fx/:fxId` (page 55 ruling 13): eyebrow "Configuration" and "Exchange rate", the tab row, the band (the rate
 * selector, "All exchange rates ↗"), then the version card with approve and retire. The band stays while the version
 * loads or fails.
 */
export function FxRateDetailPage() {
  const { fxId = null } = useParams();
  const rate = useFxRate(fxId);
  return (
    <Page>
      <PageHeader eyebrow="Configuration" title="Exchange rate" breadcrumbs={false} />
      <FinanceAreaTabs current="fx" />
      <FxRateBand fxId={fxId} rate={rate.data} />
      {rate.data ? <FxRateCard rate={rate.data} /> : <DataState state={dataStateOf(rate)} error={rate.error} onRetry={() => void rate.refetch()} />}
    </Page>
  );
}
