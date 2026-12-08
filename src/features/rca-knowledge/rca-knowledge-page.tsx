import { Navigate, useSearchParams } from 'react-router-dom';
import { useV2TenantId } from '@/api/v2/queries/use-v2-tenant';
import { ViewRow } from '@/features/pla-analytics/components/view-row';
import { resolveView } from '@/features/pla-analytics/model/view-modes';
import { PageFootStrip } from '@/features/ux-kit/band';
import { DataState } from '@/features/ux-kit/data-state';
import { Page, PageHeader } from '@/features/ux-kit/page-layout';
import { applyParamChange, useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';
import { EntriesCard, SharedCard } from './components/knowledge-cards';
import { KnowledgeBand } from './components/knowledge-filters-bar';
import { KnowledgeTable } from './components/knowledge-table';
import { filtersFromParams, KNOWLEDGE_VIEWS, paramsFromFilters, type KnowledgeFilterState } from './model/knowledge-filters';

/** Entries: the band, the entries card and the foot strip to the next view (page 24 rulings 3, 7, 16). */
function EntriesView() {
  const [params, setParams] = useLatestSearchParams();
  const filters = filtersFromParams(params);
  // only the keys a choice changes are laid onto the address written last (filter race: a transition may not show it yet)
  const setFilters = (next: KnowledgeFilterState) =>
    setParams((latest) => applyParamChange(latest, new URLSearchParams(paramsFromFilters(filters)), new URLSearchParams(paramsFromFilters(next))), { replace: true });
  return (
    <>
      <KnowledgeBand value={filters} onChange={setFilters} />
      <EntriesCard>
        <KnowledgeTable filters={filters} onClear={() => setParams({}, { replace: true })} />
      </EntriesCard>
      <PageFootStrip testId="knowledge-foot-strip" next={{ to: `/rca-knowledge-base?${new URLSearchParams({ ...paramsFromFilters(filters), view: 'shared' })}`, label: 'From other plants' }} />
    </>
  );
}

/**
 * The knowledge base (page 24): the header (eyebrow and title), the views row — what this plant learned, and what other
 * plants shared — then the view. The band shows on Entries only, because the other plants' lessons take no filter.
 */
function KnowledgeScreen() {
  const [params] = useSearchParams();
  const legacy = params.get('entry');
  if (legacy) return <Navigate to={`/rca-knowledge-base/${encodeURIComponent(legacy)}`} replace />;
  const view = resolveView(KNOWLEDGE_VIEWS, params.get('view'));
  return (
    <Page width="wide">
      <div className="space-y-5" data-testid="rca-knowledge-v2">
        <PageHeader eyebrow="Asset reliability" title="Knowledge base" />
        <ViewRow param="view" options={KNOWLEDGE_VIEWS} label="Knowledge base views" />
        {view === 'shared' ? <SharedCard /> : <EntriesView />}
      </div>
    </Page>
  );
}

/** `/rca-knowledge-base`: entries searched and paged by the server (20 per page), filters in the URL. */
export function RcaKnowledgePage() {
  const tenantId = useV2TenantId();
  if (!tenantId) return <DataState state="no-permission" detail="Choose a plant to see its RCA knowledge base." />;
  return <KnowledgeScreen />;
}
