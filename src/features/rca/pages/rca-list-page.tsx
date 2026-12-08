import { Navigate, useSearchParams } from 'react-router-dom';
import { useV2TenantId } from '@/api/v2/queries/use-v2-tenant';
import { pageNameOf } from '@/features/auth/navigation-items';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { PageFootStrip } from '@/features/ux-kit/band';
import { DataState } from '@/features/ux-kit/data-state';
import { Page, PageHeader } from '@/features/ux-kit/page-layout';
import { applyParamChange, useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';
import { ActionQueueTab } from '../actions/action-queue-tab';
import { OwnerActionsScreen } from '../actions/owner-actions-screen';
import { actionFiltersFromParams, paramsFromActionFilters, type ActionQueueFilters } from '../model/action-queue-filters';
import { filtersFromParams, legacyRedirect, paramsFromFilters, type CaseListFilters } from '../model/case-filters';
import { RecommendedTab } from '../recommendations/recommended-tab';
import { CasesTab } from './cases-tab';
import { RcaListTabs, type RcaListTab } from './rca-list-tabs';

/** The tab a `?tab=` value names; anything else is Investigations (the default, Ask 2). */
const tabOf = (value: string | null): RcaListTab => (value === 'actions' || value === 'recommended' ? value : 'cases');

/** The tab's band, card and foot strip; the URL holds every filter (page 18 rulings 2–8, 19). */
function TabBody({ tab }: { tab: RcaListTab }) {
  const [params, setParams] = useLatestSearchParams();
  // only the keys a choice changes are laid onto the address written last (filter race: a transition may not show it yet)
  const changed = (before: Record<string, string>, after: Record<string, string>) =>
    setParams((latest) => applyParamChange(latest, new URLSearchParams(before), new URLSearchParams(after)), { replace: true });
  const setFilters = (next: CaseListFilters) => changed(paramsFromFilters(filtersFromParams(params)), paramsFromFilters(next));
  const setActionFilters = (next: ActionQueueFilters) => changed(paramsFromActionFilters(actionFiltersFromParams(params)), paramsFromActionFilters(next));
  if (tab === 'recommended') return <RecommendedTab />;
  if (tab === 'actions') {
    return (
      <>
        <ActionQueueTab filters={actionFiltersFromParams(params)} onChange={setActionFilters} />
        <PageFootStrip next={{ to: '/rca?tab=recommended', label: 'Recommended' }} />
      </>
    );
  }
  return <CasesTab filters={filtersFromParams(params)} onChange={setFilters} onClear={() => setParams({}, { replace: true })} />;
}

function ListScreen() {
  const [params] = useSearchParams();
  const legacy = legacyRedirect(params);
  if (legacy) return <Navigate to={legacy} replace />;
  const tab = tabOf(params.get('tab'));
  return (
    <div data-testid="rca-v2">
      <Page width="wide">
        <PageHeader eyebrow="Asset reliability" title={pageNameOf('/rca')} />
        <RcaListTabs current={tab} />
        <TabBody tab={tab} />
      </Page>
    </div>
  );
}

/** `/rca`: the investigations (search, status, priority, target-date, open and cause-code filters; 20 per page), the actions (`?tab=actions`) and open recommendations (`?tab=recommended`). */
export function RcaListPage() {
  const tenantId = useV2TenantId();
  const { canViewAnalysis } = useCapabilities();
  if (!tenantId) return <DataState state="no-permission" detail="Choose a plant to see its investigations." />;
  return canViewAnalysis ? <ListScreen /> : <OwnerActionsScreen />;
}
