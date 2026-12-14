import { useLocation, useParams } from 'react-router-dom';
import { useCode } from '@/api/v2/queries/codes-admin';
import type { CodeDetailView, CodeLibraryPath } from '@/api/v2/types/codes-admin';
import { useCapabilities } from '@/features/auth/use-capabilities';
import type { ViewMode } from '@/features/pla-analytics/model/view-modes';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { codeNameLabel } from '@/features/ux-kit/format/code-name';
import { CODES_PAGE_PATH } from '@/features/master-data/components/master-data-tabs';
import { CodesSubLayout } from '../components/codes-layout';
import { useEditMode } from '../hooks/use-edit-mode';
import { isCodeLibrary, singularLabel } from '../model/code-fields';
import { libraryListPath } from '../model/codes-save-result';
import { CodeDetailsCard } from './code-details-card';
import { CodeMappingsTab } from './code-mappings-tab';
import { CodePageActions } from './code-page-actions';
import { CodeStatusBadge } from './code-status-badge';
import { CodeVersions } from './code-versions';

type CodeView = 'details' | 'mappings' | 'versions';

/** Details · Default mappings (reason codes only) · Versions, `?tab=` unchanged (page 50 ruling 17). */
function viewsOf(library: CodeLibraryPath): ViewMode[] {
  return [
    { value: 'details', label: 'Details' },
    ...(library === 'reason-codes' ? [{ value: 'mappings', label: 'Default mappings' }] : []),
    { value: 'versions', label: 'Versions' },
  ];
}

function useCurrentView(views: readonly ViewMode[]): CodeView {
  const asked = new URLSearchParams(useLocation().search).get('tab');
  const index = Math.max(0, views.findIndex((mode) => mode.value === asked));
  return views[index].value as CodeView;
}

function CodeViewBody({ library, code, view }: { library: CodeLibraryPath; code: CodeDetailView; view: CodeView }) {
  const edit = useEditMode();
  if (view === 'mappings') return <CodeMappingsTab reasonId={code.id} active={code.active} />;
  if (view === 'versions') return <CodeVersions library={library} code={code} />;
  return <CodeDetailsCard key={`${code.id}:${code.rowVersion}`} library={library} code={code} editing={edit.editing} onDone={edit.stop} />;
}

function CodePage({ library, codeId }: { library: CodeLibraryPath; codeId: string }) {
  const { canViewOperations } = useCapabilities();
  const query = useCode(library, codeId);
  const code = query.data;
  const singular = singularLabel(library);
  const views = viewsOf(library);
  const view = useCurrentView(views);
  return (
    <CodesSubLayout
      parentTo={libraryListPath(library)}
      title={code ? codeNameLabel(code) : singular}
      titleAside={code && !code.active ? <CodeStatusBadge active={false} /> : undefined}
      actions={code ? <CodePageActions library={library} code={code} views={views} view={view} /> : undefined}
      tabTitle={code ? `${code.code} · ${singular}` : singular}
      alsoAllowed={canViewOperations}
    >
      {code ? (
        <div className="space-y-4" data-testid="code-detail" data-code={code.code} data-version={code.version} data-active={code.active}>
          <CodeViewBody library={library} code={code} view={view} />
        </div>
      ) : (
        <DataState state={dataStateOf(query)} error={query.error} onRetry={() => void query.refetch()} />
      )}
    </CodesSubLayout>
  );
}

/**
 * `/master-data/codes-rules/:library/:codeId` (owner 14 Dec 2026): "Codes & failures › <name · code>", the parent
 * opening the code's library; the views (Details · Default mappings · Versions) and the code's actions top right; the
 * details read as label and value rows until "Edit".
 */
export function CodeDetailPage() {
  const { library, codeId } = useParams();
  const { canViewOperations } = useCapabilities();
  if (!isCodeLibrary(library) || !codeId) {
    return (
      <CodesSubLayout parentTo={CODES_PAGE_PATH} title="Code not found" alsoAllowed={canViewOperations}>
        <DataState state="empty" detail="This address does not name a code library." />
      </CodesSubLayout>
    );
  }
  return <CodePage key={`${library}:${codeId}`} library={library} codeId={codeId} />;
}
