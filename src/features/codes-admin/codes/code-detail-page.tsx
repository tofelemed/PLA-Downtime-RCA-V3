import { useLocation, useParams } from 'react-router-dom';
import { useCode } from '@/api/v2/queries/codes-admin';
import type { CodeDetailView, CodeLibraryPath } from '@/api/v2/types/codes-admin';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { MasterDataLayout } from '@/features/master-data/components/master-data-layout';
import { ViewRow } from '@/features/pla-analytics/components/view-row';
import type { ViewMode } from '@/features/pla-analytics/model/view-modes';
import { PageFootStrip } from '@/features/ux-kit/band';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { isCodeLibrary, singularLabel } from '../model/code-fields';
import { CodeBand } from './code-band';
import { CodeDetailsCard } from './code-details-card';
import { CodeMappingsTab } from './code-mappings-tab';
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

function useCurrentView(views: readonly ViewMode[]): { view: CodeView; next: ViewMode | undefined } {
  const asked = new URLSearchParams(useLocation().search).get('tab');
  const index = Math.max(0, views.findIndex((mode) => mode.value === asked));
  return { view: views[index].value as CodeView, next: views[index + 1] };
}

function CodeViews({ library, code }: { library: CodeLibraryPath; code: CodeDetailView }) {
  const views = viewsOf(library);
  const { view, next } = useCurrentView(views);
  const { pathname } = useLocation();
  return (
    <>
      <ViewRow param="tab" options={views} label="Views of this code" />
      {view === 'details' && <CodeDetailsCard key={`${code.id}:${code.rowVersion}`} library={library} code={code} />}
      {view === 'mappings' && <CodeMappingsTab reasonId={code.id} active={code.active} />}
      {view === 'versions' && <CodeVersions library={library} code={code} />}
      {next && <PageFootStrip next={{ to: `${pathname}?tab=${next.value}`, label: next.label }} testId="code-foot" />}
    </>
  );
}

function CodePage({ library, codeId }: { library: CodeLibraryPath; codeId: string }) {
  const { canViewOperations } = useCapabilities();
  const query = useCode(library, codeId);
  const code = query.data;
  const title = singularLabel(library);
  return (
    <MasterDataLayout title={title} eyebrow="Configuration" alsoAllowed={canViewOperations} tabTitle={code ? `${code.code} · ${title}` : title}>
      {code ? (
        <div className="space-y-6" data-testid="code-detail" data-code={code.code} data-version={code.version} data-active={code.active}>
          <CodeBand library={library} code={code} />
          <CodeViews library={library} code={code} />
        </div>
      ) : (
        <DataState state={dataStateOf(query)} error={query.error} onRetry={() => void query.refetch()} />
      )}
    </MasterDataLayout>
  );
}

/**
 * `/master-data/codes-rules/:library/:codeId` (page 50 rulings 1, 3, 16, 17): the eyebrow and the library's singular as
 * the title, the code band, the view row (Details · Default mappings · Versions) and a foot strip.
 */
export function CodeDetailPage() {
  const { library, codeId } = useParams();
  const { canViewOperations } = useCapabilities();
  if (!isCodeLibrary(library) || !codeId) {
    return (
      <MasterDataLayout title="Code not found" eyebrow="Configuration" alsoAllowed={canViewOperations}>
        <DataState state="empty" detail="This address does not name a code library." />
      </MasterDataLayout>
    );
  }
  return <CodePage key={`${library}:${codeId}`} library={library} codeId={codeId} />;
}
