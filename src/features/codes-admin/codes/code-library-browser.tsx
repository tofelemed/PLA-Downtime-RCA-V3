import type { CodeLibraryPath } from '@/api/v2/types/codes-admin';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { Section } from '@/features/ux-kit/page-layout';
import { NewCodeButton } from '../codes-header-actions';
import { useUrlParam } from '../hooks/use-url-param';
import { useUrlText } from '../hooks/use-url-text';
import { LIBRARIES, LIBRARY_PATHS } from '../model/code-fields';
import { libraryHelp } from '../model/codes-help';
import { SHOWN } from '../model/library-band';
import { CodeFlatTable } from './code-flat-table';
import { CodeLibraryBand } from './code-library-band';
import { CodeSearchResults } from './code-search-results';
import { CodeTree } from './code-tree';

/**
 * The "Code libraries" tab (page 50 rulings 4, 7–10): the band, then one framed card titled by the chosen library with
 * "New code" for code writers and its one help; a tree or table, or a search that finds codes at any depth.
 */
export function CodeLibraryBrowser() {
  const { canWriteCodes } = useCapabilities();
  const [library] = useUrlParam<CodeLibraryPath>('library', LIBRARY_PATHS, 'reason-codes');
  const [shown] = useUrlParam('show', SHOWN, 'active');
  const [query] = useUrlText('q');
  const includeRetired = shown === 'all';
  const body = query.trim()
    ? <CodeSearchResults library={library} includeRetired={includeRetired} text={query} />
    : LIBRARIES[library].hierarchical
      ? <CodeTree key={`${library}:${includeRetired}`} library={library} includeRetired={includeRetired} />
      : <CodeFlatTable library={library} includeRetired={includeRetired} />;
  return (
    <div className="space-y-4" data-testid="code-library" data-library={library}>
      <CodeLibraryBand />
      <Section
        framed
        title={LIBRARIES[library].label}
        help={libraryHelp(library)}
        actions={canWriteCodes ? <NewCodeButton /> : undefined}
        attributes={{ 'data-testid': 'code-library-card' }}
      >
        {body}
      </Section>
    </div>
  );
}
