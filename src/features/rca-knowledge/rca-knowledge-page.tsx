import { Navigate } from 'react-router-dom';
import { useV2TenantId } from '@/api/v2/queries/use-v2-tenant';
import { pageNameOf } from '@/features/auth/navigation-items';
import { ViewRow } from '@/features/pla-analytics/components/view-row';
import { resolveView } from '@/features/pla-analytics/model/view-modes';
import { DataState } from '@/features/ux-kit/data-state';
import { Page, PageHeader } from '@/features/ux-kit/page-layout';
import { useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';
import { EntriesCard, SharedCard } from './components/knowledge-cards';
import { KNOWLEDGE_VIEWS } from './model/knowledge-filters';

const PATH = '/rca-knowledge-base';

/**
 * The knowledge base (page 24; owner 14–15 Dec Reliability pattern): eyebrow "Reliability" and the menu name as title,
 * the two views top right — what this plant learned, and what other plants shared — then the view's one card. No band
 * and no tab row; the entries follow the header unit. Entries are written when an investigation closes, so the page has
 * no "New entry".
 */
function KnowledgeScreen() {
  const [params] = useLatestSearchParams();
  const legacy = params.get('entry');
  if (legacy) return <Navigate to={`${PATH}/${encodeURIComponent(legacy)}`} replace />;
  const view = resolveView(KNOWLEDGE_VIEWS, params.get('view'));
  return (
    <Page width="wide">
      <div className="space-y-4" data-testid="rca-knowledge-v2">
        <PageHeader eyebrow="Reliability" title={pageNameOf(PATH)} actions={<ViewRow param="view" options={KNOWLEDGE_VIEWS} label="Knowledge base views" />} />
        {view === 'shared' ? <SharedCard /> : <EntriesCard />}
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
