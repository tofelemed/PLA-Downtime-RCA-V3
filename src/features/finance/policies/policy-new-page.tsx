import { useValuationPolicies, useValuationPolicy } from '@/api/v2/queries/valuation';
import type { ValuationPolicyView } from '@/api/v2/types/valuation';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { Page, PageHeader } from '@/features/ux-kit/page-layout';
import { useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';
import { PolicyStatusBadge } from '../components/policy-status-badge';
import { POLICIES_PATH } from '../model/finance-save-results';
import { inForceBasis } from '../model/policy-form';
import { VALUATION_ENTRY_TITLE } from '../model/valuation-entry';
import { PolicyForm } from './policy-form';

/** With `?from=`: the version the form copies, once, beside the title with its status (page 55 ruling 12). */
function FromVersion({ source }: { source: ValuationPolicyView }) {
  return (
    <span className="inline-flex items-center gap-2 text-sm text-muted-foreground" data-testid="policy-from-band">
      {`From version ${source.version}`}
      <PolicyStatusBadge policy={source} />
    </span>
  );
}

/**
 * `/finance/policies/new` (`?from=<version>` copies a stored version; owner 14 Dec 2026): "Loss accounting &
 * valuation › New policy version", the parent clickable, the copied version beside the title, then the step form. Its
 * success screen leads to the new version's page, so a second save cannot duplicate it.
 */
export function PolicyNewPage() {
  const [params] = useLatestSearchParams();
  const fromId = params.get('from');
  const source = useValuationPolicy(fromId);
  const policies = useValuationPolicies();
  // a fresh version starts from the basis in force (QA L19), so wait for the list once
  const waiting = fromId !== null ? !source.data : policies.query.isLoading;
  return (
    <Page>
      <PageHeader parent={{ to: POLICIES_PATH, label: VALUATION_ENTRY_TITLE }} title="New policy version" titleAside={source.data ? <FromVersion source={source.data} /> : undefined} />
      {waiting ? (
        <DataState state={fromId !== null ? dataStateOf(source) : 'loading'} error={source.error} onRetry={() => void source.refetch()} />
      ) : (
        <PolicyForm key={source.data?.id ?? 'fresh'} source={source.data ?? null} freshBasis={fromId === null ? inForceBasis(policies.rows) : null} cancelTo={POLICIES_PATH} />
      )}
    </Page>
  );
}
