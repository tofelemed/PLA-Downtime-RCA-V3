import { useParams } from 'react-router-dom';
import { useValuationPolicy } from '@/api/v2/queries/valuation';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { Page, PageHeader } from '@/features/ux-kit/page-layout';
import { FinanceAreaTabs } from '../components/finance-area-tabs';
import { PolicyBand } from './policy-band';
import { PolicyVersionCard } from './policy-version-card';

/**
 * `/finance/policies/:policyId` (page 55 rulings 10, 11): eyebrow "Configuration" and "Valuation policy", the tab row,
 * the band (the version select, "All policy versions ↗"), then the version card with its approval. The band stays while
 * the version loads or fails, so another version can be chosen.
 */
export function PolicyDetailPage() {
  const { policyId = null } = useParams();
  const policy = useValuationPolicy(policyId);
  return (
    <Page>
      <PageHeader eyebrow="Configuration" title="Valuation policy" breadcrumbs={false} />
      <FinanceAreaTabs current="policies" />
      <PolicyBand policyId={policyId} policy={policy.data} />
      {policy.data ? <PolicyVersionCard policy={policy.data} /> : <DataState state={dataStateOf(policy)} error={policy.error} onRetry={() => void policy.refetch()} />}
    </Page>
  );
}
