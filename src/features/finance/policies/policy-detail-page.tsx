import { useParams } from 'react-router-dom';
import { useValuationPolicy } from '@/api/v2/queries/valuation';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { Page, PageHeader } from '@/features/ux-kit/page-layout';
import { PolicyStatusBadge } from '../components/policy-status-badge';
import { POLICIES_PATH } from '../model/finance-save-results';
import { VALUATION_ENTRY_TITLE } from '../model/valuation-entry';
import { PolicyBand } from './policy-band';
import { PolicyHeadActions, PolicyVersionCard } from './policy-version-card';

/**
 * `/finance/policies/:policyId` (owner 14 Dec 2026): "Loss accounting & valuation › Policy version 2", the parent
 * clickable, the status beside the title; the version dropdown, "Approve…" and "New version from this" top right; then
 * the version's settings as label/value rows in bento cards. The dropdown stays while the version loads or fails, so
 * another version can be chosen.
 */
export function PolicyDetailPage() {
  const { policyId = null } = useParams();
  const policy = useValuationPolicy(policyId);
  const data = policy.data;
  const actions = (
    <>
      <PolicyBand policyId={policyId} policy={data} />
      {data && <PolicyHeadActions policy={data} />}
    </>
  );
  return (
    <Page>
      <PageHeader
        parent={{ to: POLICIES_PATH, label: VALUATION_ENTRY_TITLE }}
        title={data ? `Policy version ${data.version}` : 'Valuation policy'}
        titleAside={data ? <PolicyStatusBadge policy={data} /> : undefined}
        actions={actions}
      />
      {data ? <PolicyVersionCard policy={data} /> : <DataState state={dataStateOf(policy)} error={policy.error} onRetry={() => void policy.refetch()} />}
    </Page>
  );
}
