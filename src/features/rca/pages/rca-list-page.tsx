import { Navigate } from 'react-router-dom';
import { useV2TenantId } from '@/api/v2/queries/use-v2-tenant';
import { usePlantSelection } from '@/contexts/PlantSelectionContext';
import { pageNameOf } from '@/features/auth/navigation-items';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { DataState } from '@/features/ux-kit/data-state';
import { Page, PageHeader } from '@/features/ux-kit/page-layout';
import { applyFilterUpdate, useLatestSearchParams, type FilterUpdate } from '@/features/ux-kit/use-latest-search-params';
import { ActionQueueTab } from '../actions/action-queue-tab';
import { OwnerActionsScreen } from '../actions/owner-actions-screen';
import { actionFiltersFromParams, paramsFromActionFilters, type ActionQueueFilters } from '../model/action-queue-filters';
import { filtersFromParams, legacyRedirect, paramsFromFilters, type CaseListFilters } from '../model/case-filters';
import { RecommendedTab } from '../recommendations/recommended-tab';
import { CasesTab } from './cases-tab';
import { NewInvestigationButton } from './new-investigation-button';
import { RcaListTabs, type RcaListTab } from './rca-list-tabs';

/** The tab a `?tab=` value names; anything else is Investigations (the default, Ask 2). */
const tabOf = (value: string | null): RcaListTab => (value === 'actions' || value === 'recommended' ? value : 'cases');

/** The tab's card; the URL holds every filter (page 18 rulings 2–8), the header holds the unit (owner P03 D3). */
function TabBody({ tab }: { tab: RcaListTab }) {
  const [params, setParams] = useLatestSearchParams();
  const unitId = usePlantSelection().selection?.unit?.id ?? null;
  // the filters are read from the latest address and only the keys a choice changes are written (filter race)
  const setFilters = (next: FilterUpdate<CaseListFilters>) =>
    setParams((latest) => applyFilterUpdate(latest, filtersFromParams, paramsFromFilters, next), { replace: true });
  const setActionFilters = (next: FilterUpdate<ActionQueueFilters>) =>
    setParams((latest) => applyFilterUpdate(latest, actionFiltersFromParams, paramsFromActionFilters, next), { replace: true });
  if (tab === 'recommended') return <RecommendedTab />;
  if (tab === 'actions') return <ActionQueueTab filters={actionFiltersFromParams(params)} onChange={setActionFilters} />;
  return <CasesTab filters={filtersFromParams(params)} onChange={setFilters} onClear={() => setParams({}, { replace: true })} unitId={unitId} />;
}

function ListScreen() {
  const [params] = useLatestSearchParams();
  const legacy = legacyRedirect(params);
  if (legacy) return <Navigate to={legacy} replace />;
  const tab = tabOf(params.get('tab'));
  const actions = (
    <>
      <RcaListTabs current={tab} />
      <NewInvestigationButton />
    </>
  );
  return (
    <div data-testid="rca-v2">
      <Page width="wide">
        <div className="space-y-4">
          <PageHeader eyebrow="Reliability" title={pageNameOf('/rca')} actions={actions} />
          <TabBody tab={tab} />
        </div>
      </Page>
    </div>
  );
}

/**
 * `/rca`, the RCA analysis register (owner P03 D1): the title with the tabs Investigations · Actions · Recommended and
 * "New investigation" top right; each tab one card with its filters in the head. Readers without analysis roles see
 * their own RCA actions instead.
 */
export function RcaListPage() {
  const tenantId = useV2TenantId();
  const { canViewAnalysis } = useCapabilities();
  if (!tenantId) return <DataState state="no-permission" detail="Choose a plant to see its investigations." />;
  return canViewAnalysis ? <ListScreen /> : <OwnerActionsScreen />;
}
