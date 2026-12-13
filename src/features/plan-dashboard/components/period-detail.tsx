import type { ReactNode } from 'react';
import { useReconciliation } from '@/api/v2/queries/period-overview';
import { usePeriodAccounting } from '@/api/v2/queries/production-periods';
import { V2ApiError } from '@/api/v2/errors';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf, type DataStateKind } from '@/features/ux-kit/data-state-of';
import { usePeriodDraftOwner } from '../hooks/use-period-draft-owner';
import { usePeriodReadsAhead } from '../hooks/use-period-reads-ahead';
import { usePeriodRegime } from '../hooks/use-period-regime';
import { usePeriodSelection } from '../hooks/use-period-selection';
import { periodPath, type PeriodSection } from '../model/period-navigation';
import type { PeriodScope } from '../model/period-plan';
import { PeriodPageHeader } from './period-page-header';
import { PeriodSectionNav } from './period-section-nav';
import { PeriodWorkspace } from './period-workspace';

export interface PeriodDetailProps {
  /** null at `/periods/:periodId` (a period without a plan) */
  planId: string | null;
  periodId: string;
  section: PeriodSection;
  timezone: string;
  /** the period's unit and plan; null while they load or failed: the title line and `scopeState` show instead of the period */
  scope: PeriodScope | null;
  scopeState?: ReactNode;
}

/** Shown only when the server answers 404 (page 10 ruling 7): any other failure says what failed, with Retry. */
const NO_REVISION = 'No accounting revision for this view yet (the period is not calculated, or nothing is approved).';

type ReconciliationQuery = ReturnType<typeof useReconciliation>;

function PeriodLoadState({ query, state }: { query: ReconciliationQuery; state: DataStateKind }) {
  const notFound = query.error instanceof V2ApiError && query.error.status === 404;
  return <DataState state={state === 'ready' ? 'loading' : state} error={notFound ? undefined : query.error} detail={notFound ? NO_REVISION : undefined} onRetry={() => void query.refetch()} />;
}

/**
 * The shown revision of the period and its run: the reconciliation on the URL's revision choice, the accounting of that
 * revision, its load state (placeholder data of another view is still loading), and what the header's selects allow.
 */
function useShownRevision(periodId: string, view: ReturnType<typeof usePeriodSelection>['view'], unitId: string) {
  const reconciliation = useReconciliation(periodId, view);
  const data = reconciliation.data;
  const read = data ? { id: periodId, query: { revision: data.revision.revision } } : { id: null, query: {} };
  const accounting = usePeriodAccounting(read.id, read.query);
  const regime = usePeriodRegime(data ?? { unitId });
  const state: DataStateKind = reconciliation.isPlaceholderData ? 'loading' : dataStateOf(reconciliation);
  const ready = state === 'ready' && data ? data : null;
  const choices = ready ? { canShowApproved: ready.publishedRevision !== null, declared: regime.isDeclared } : undefined;
  return { reconciliation, accounting: accounting.data ?? null, state, ready, choices };
}

/**
 * Persistent period owner: the title line (kept in place in every state, so another period can be chosen while this one
 * loads or fails; the ready period's workspace draws it with its actions), the URL-selected revision and ledger, and the
 * authoritative accounting reads.
 */
export function PeriodDetail({ planId, periodId, section, timezone, scope, scopeState }: PeriodDetailProps) {
  const draftOwner = usePeriodDraftOwner();
  const selection = usePeriodSelection();
  const shown = useShownRevision(periodId, selection.view, scope?.unitId ?? '');
  usePeriodReadsAhead({ periodId, ledger: selection.ledger, view: selection.view, onReconciliation: section === '' });
  const { ready } = shown;
  const nav = <PeriodSectionNav basePath={periodPath(planId, periodId)} search={selection.query} />;
  return (
    <>
      {!(scope && ready) && <PeriodPageHeader planId={planId} periodId={periodId} section={section} scope={scope} timezone={timezone} choices={shown.choices} />}
      {!scope && scopeState}
      {scope && !ready && (
        <section data-testid="period-detail" className="space-y-4">
          {nav}
          <PeriodLoadState query={shown.reconciliation} state={shown.state} />
        </section>
      )}
      {scope && ready && (
        <PeriodWorkspace key={`${draftOwner}:${ready.revision.id}`} planId={planId} periodId={periodId} section={section} scope={scope} timezone={timezone} data={ready} accounting={shown.accounting} selection={selection} choices={shown.choices} nav={nav} />
      )}
    </>
  );
}
