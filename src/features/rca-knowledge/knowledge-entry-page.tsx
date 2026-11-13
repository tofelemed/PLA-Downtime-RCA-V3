import { Navigate, useLocation, useParams } from 'react-router-dom';
import { useRcaKnowledgeEntry } from '@/api/v2/queries/rca-knowledge';
import { useV2TenantId } from '@/api/v2/queries/use-v2-tenant';
import { DataState } from '@/features/ux-kit/data-state';
import { Page, PageHeader, useDocumentTitle } from '@/features/ux-kit/page-layout';
import { EntryBand } from './components/entry-band';
import { KnowledgeDetail } from './components/knowledge-detail';
import type { KnowledgeNavState } from './model/entry-nav';

/**
 * One entry (page 25 rulings 1–4): the header (eyebrow and "Knowledge entry"; the entry's title is said once, in the
 * band's field, and the browser tab reads "<title> · Knowledge entry"), the band, then the entry.
 */
function EntryScreen({ entryId }: { entryId: string }) {
  const location = useLocation();
  const knowledgeSearch = (location.state as KnowledgeNavState | null)?.knowledgeSearch;
  const entry = useRcaKnowledgeEntry(entryId);
  useDocumentTitle(entry.data ? `${entry.data.title} · Knowledge entry` : 'Knowledge entry');
  return (
    <Page width="wide">
      <div className="space-y-5">
        <PageHeader eyebrow="Asset reliability" title="Knowledge entry" breadcrumbs={false} documentTitle={false} />
        <EntryBand entryId={entryId} entry={entry.data ?? null} knowledgeSearch={knowledgeSearch} />
        <KnowledgeDetail key={entryId} id={entryId} />
      </div>
    </Page>
  );
}

/** `/rca-knowledge-base/:entryId`: one knowledge entry (deep-linkable from cases and similar RCAs). */
export function KnowledgeEntryPage() {
  const tenantId = useV2TenantId();
  const { entryId } = useParams();
  if (!tenantId) return <DataState state="no-permission" detail="Choose a plant to see its RCA knowledge base." />;
  if (!entryId) return <Navigate to="/rca-knowledge-base" replace />;
  return <EntryScreen entryId={entryId} />;
}
