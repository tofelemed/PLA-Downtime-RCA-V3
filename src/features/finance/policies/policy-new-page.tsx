import { useNavigate } from 'react-router-dom';
import { useValuationPolicies, useValuationPolicy } from '@/api/v2/queries/valuation';
import type { ValuationPolicyView } from '@/api/v2/types/valuation';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { PageBand } from '@/features/ux-kit/band';
import { BandReadOnlyField } from '@/features/ux-kit/band/band-read-only-field';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { Page, PageHeader } from '@/features/ux-kit/page-layout';
import { useSaveResult } from '@/features/ux-kit/save-result';
import { FinanceAreaTabs } from '../components/finance-area-tabs';
import { PolicyStatusBadge } from '../components/policy-status-badge';
import { POLICIES_PATH, policyVersionResult } from '../model/finance-save-results';
import { inForceBasis } from '../model/policy-form';
import { PolicyForm } from './policy-form';
import { useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';

/** With `?from=`: the version the form copies, stated once in a read-only band with its status (page 55 ruling 12). */
function FromVersionBand({ source }: { source: ValuationPolicyView }) {
  return (
    <PageBand label="Valuation policy" testId="policy-from-band">
      <BandReadOnlyField label="From version">{`From version ${source.version}`}</BandReadOnlyField>
      <PolicyStatusBadge policy={source} />
    </PageBand>
  );
}

/**
 * `/finance/policies/new` (`?from=<version>` copies a stored version): a new valuation policy version, saved as not
 * approved. The header is the eyebrow and "New policy version"; what saving does is in the Details card's help. Saving
 * ends in the result dialog (View policy version · Back to Valuation · Next); dismissing it opens the new version's
 * page, so a second save cannot duplicate it.
 */
export function PolicyNewPage() {
  const navigate = useNavigate();
  const capabilities = useCapabilities();
  const result = useSaveResult();
  const [params] = useLatestSearchParams();
  const fromId = params.get('from');
  const source = useValuationPolicy(fromId);
  const policies = useValuationPolicies();
  // a fresh version starts from the basis in force (QA L19), so wait for the list once
  const waiting = fromId !== null ? !source.data : policies.query.isLoading;
  return (
    <Page>
      <PageHeader eyebrow="Configuration" title="New policy version" breadcrumbs={false} />
      <FinanceAreaTabs current="policies" />
      {source.data && <FromVersionBand source={source.data} />}
      {waiting ? (
        <DataState state={fromId !== null ? dataStateOf(source) : 'loading'} error={source.error} onRetry={() => void source.refetch()} />
      ) : (
        <PolicyForm
          key={source.data?.id ?? 'fresh'}
          source={source.data ?? null}
          freshBasis={fromId === null ? inForceBasis(policies.rows) : null}
          onSaved={(policy) => result.open(policyVersionResult(policy, capabilities, () => navigate(`/finance/policies/${policy.id}`, { replace: true })))}
          cancelTo={POLICIES_PATH}
        />
      )}
      {result.element}
    </Page>
  );
}
