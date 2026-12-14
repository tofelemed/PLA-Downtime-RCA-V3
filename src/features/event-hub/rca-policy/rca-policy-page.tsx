import { useNavigate } from 'react-router-dom';
import { pageNameOf } from '@/features/auth/navigation-items';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { MasterDataNav } from '@/features/master-data/components/master-data-nav';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { Page, PageHeader } from '@/features/ux-kit/page-layout';
import { ReadOnlyHint } from '@/features/ux-kit/read-only-hint';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';
import { EventHubFrame } from '../event-hub-frame';
import { useEventHubEnv, type EventHubEnv } from '../use-event-hub-env';
import { useCurrentRcaPolicy } from './rca-policy-api';
import { RcaPolicyForm } from './rca-policy-form';
import { HistoryView } from './rca-policy-history';
import { InForceView } from './rca-policy-in-force';
import { policyHref, STEP_PARAM, WHOLE_PLANT, type PolicyScope } from './rca-policy-scope';
import { VERSION_PARAM, VIEW_PARAM, viewOf, type PolicyView } from './rca-policy-views';

const EYEBROW = 'Configuration';
/** The sidebar entry: the page's title and the parent of its sub views. */
const RCA_LIBRARY = pageNameOf('/master-data/rca/templates');
const SUB_TITLES: Readonly<Record<Exclude<PolicyView, 'inforce'>, string>> = { new: 'New trigger version', history: 'Trigger version history' };

/** The scope in words: "Whole plant" or the unit's name (never its id, never "Unknown" while units load). */
function scopeName(unitId: string | null, env: Pick<EventHubEnv, 'unitName' | 'unitsLoading'>): string {
  if (!unitId) return WHOLE_PLANT;
  return env.unitsLoading ? 'Loading units…' : env.unitName(unitId);
}

/** The URL's scope, view and step; a scope change drops an opened version. */
function usePolicyScreen() {
  const env = useEventHubEnv();
  const { canManageRcaPolicies } = useCapabilities();
  const [params, setParams] = useLatestSearchParams();
  const unitId = params.get('unit');
  const scope: PolicyScope = { unitId, name: scopeName(unitId, env) };
  const changeScope = (next: string | null) => {
    const nextParams = new URLSearchParams(params);
    if (next) nextParams.set('unit', next);
    else nextParams.delete('unit');
    nextParams.delete(VERSION_PARAM);
    setParams(nextParams, { replace: true });
  };
  return { scope, view: viewOf(params.get(VIEW_PARAM), canManageRcaPolicies), step: params.get(STEP_PARAM), changeScope };
}

/** The header: "RCA library" with the library's tabs on In force; "RCA library › <view>" with the scope on a sub view. */
function PolicyHeader({ view, scope }: { view: PolicyView; scope: PolicyScope }) {
  if (view === 'inforce') {
    const actions = (
      <>
        <ReadOnlyHint />
        <MasterDataNav inHeader />
      </>
    );
    return <PageHeader eyebrow={EYEBROW} title={RCA_LIBRARY} breadcrumbs={false} actions={actions} />;
  }
  const badge = <StatusBadge tone="neutral">{scope.name}</StatusBadge>;
  return <PageHeader parent={{ to: policyHref(scope.unitId), label: RCA_LIBRARY }} title={SUB_TITLES[view]} titleAside={badge} />;
}

function RcaPolicyScreen() {
  const navigate = useNavigate();
  const screen = usePolicyScreen();
  const current = useCurrentRcaPolicy(screen.scope.unitId);
  const policy = current.data;
  const body =
    screen.view === 'history' ? (
      <HistoryView unitId={screen.scope.unitId} />
    ) : (
      <DataState state={dataStateOf(current)} error={current.error} onRetry={() => void current.refetch()}>
        {policy && screen.view === 'new' && (
          <RcaPolicyForm key={`${screen.scope.unitId ?? 'plant'}:${policy.id}`} current={policy} scope={screen.scope} initialStep={screen.step} onCancel={() => navigate(policyHref(screen.scope.unitId))} />
        )}
        {policy && screen.view === 'inforce' && <InForceView policy={policy} scope={screen.scope} onScope={screen.changeScope} />}
      </DataState>
    );
  return (
    <Page width="wide">
      <PolicyHeader view={screen.view} scope={screen.scope} />
      {body}
    </Page>
  );
}

/**
 * Configuration › RCA library › RCA triggers (`/master-data/rca/triggers`, owner 14 Dec 2026; the old
 * `/events/rca-triggers` redirects): when an event calls for a root cause analysis (the v2 `rca_policy`, D13 / SME D17),
 * per plant or unit. In force is the tab; a card's Propose opens the new version (manager approvers) at its step, and
 * Version history its own view, both in the URL (`?view=new&step=`, `?view=history&version=`).
 */
export function RcaPolicyPage() {
  return (
    <EventHubFrame>
      <RcaPolicyScreen />
    </EventHubFrame>
  );
}
