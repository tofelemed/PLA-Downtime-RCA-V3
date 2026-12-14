import { Navigate, useLocation, useParams } from 'react-router-dom';
import { useRcaKnowledgeEntry } from '@/api/v2/queries/rca-knowledge';
import { useV2TenantId } from '@/api/v2/queries/use-v2-tenant';
import { usePlantSelection } from '@/contexts/PlantSelectionContext';
import { pageNameOf } from '@/features/auth/navigation-items';
import { DataState } from '@/features/ux-kit/data-state';
import { Page, PageHeader } from '@/features/ux-kit/page-layout';
import { EntryHeaderActions } from './components/entry-header-actions';
import { EntryLabels } from './components/entry-labels';
import { KnowledgeDetail } from './components/knowledge-detail';
import { useEntryCommands } from './hooks/use-entry-commands';
import { backHref, type KnowledgeNavState } from './model/entry-nav';

const LIST_PATH = '/rca-knowledge-base';

/**
 * One entry (page 25; owner 14–15 Dec sub page pattern): "Knowledge base › <entry>", the parent the way back to the list
 * with the filters it was opened from; the label row under the title; top right the entry dropdown and the commands by
 * role; then the entry's bento cards. The header renders while the entry loads and when it fails.
 */
function EntryScreen({ entryId }: { entryId: string }) {
  const location = useLocation();
  const knowledgeSearch = (location.state as KnowledgeNavState | null)?.knowledgeSearch;
  const unitId = usePlantSelection().selection?.unit?.id ?? null;
  const entry = useRcaKnowledgeEntry(entryId);
  const commands = useEntryCommands();
  const data = entry.data ?? null;
  return (
    <Page width="wide">
      <div className="space-y-4">
        <PageHeader
          parent={{ to: backHref(knowledgeSearch), label: pageNameOf(LIST_PATH) }}
          title={data?.title ?? 'Knowledge entry'}
          meta={data ? <EntryLabels entry={data} /> : undefined}
          actions={<EntryHeaderActions entryId={entryId} entry={data} knowledgeSearch={knowledgeSearch} unitId={unitId} commands={commands} />}
        />
        <KnowledgeDetail entry={entry} commands={commands} />
      </div>
    </Page>
  );
}

/** `/rca-knowledge-base/:entryId`: one knowledge entry (deep-linkable from investigations and similar past investigations). */
export function KnowledgeEntryPage() {
  const tenantId = useV2TenantId();
  const { entryId } = useParams();
  if (!tenantId) return <DataState state="no-permission" detail="Choose a plant to see its RCA knowledge base." />;
  if (!entryId) return <Navigate to={LIST_PATH} replace />;
  return <EntryScreen key={entryId} entryId={entryId} />;
}
