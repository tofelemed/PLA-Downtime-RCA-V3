import type { CodeLibraryPath } from '@/api/v2/types/codes-admin';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { Section } from '@/features/ux-kit/page-layout';
import { NewCodeButton } from '../codes-header-actions';
import { useUrlParam } from '../hooks/use-url-param';
import { useUrlText } from '../hooks/use-url-text';
import { LIBRARIES, LIBRARY_PATHS } from '../model/code-fields';
import { SHOWN } from '../model/library-band';
import { CodeFlatTable } from './code-flat-table';
import { CodeLibraryFilters } from './code-library-filters';
import { CodeSearchResults } from './code-search-results';
import { CodeTree } from './code-tree';

/**
 * The "Code libraries" tab (owner 14 Dec 2026): one framed card whose head holds the library, the search and "Show
 * retired" on the left (the library names the card, its title is for screen readers) and "New code" (code writers) at
 * the right end; a tree or table, or a search that finds codes at any depth.
 */
export function CodeLibraryBrowser() {
  const [library] = useUrlParam<CodeLibraryPath>('library', LIBRARY_PATHS, 'reason-codes');
  const [shown] = useUrlParam('show', SHOWN, 'active');
  const [query] = useUrlText('q');
  const includeRetired = shown === 'all';
  const { canWriteCodes } = useCapabilities();
  const body = query.trim()
    ? <CodeSearchResults library={library} includeRetired={includeRetired} text={query} />
    : LIBRARIES[library].hierarchical
      ? <CodeTree key={`${library}:${includeRetired}`} library={library} includeRetired={includeRetired} />
      : <CodeFlatTable library={library} includeRetired={includeRetired} />;
  return (
    <div data-testid="code-library" data-library={library}>
      <Section framed titleHidden title={LIBRARIES[library].label} titleAside={<CodeLibraryFilters />} actions={canWriteCodes ? <NewCodeButton /> : undefined} attributes={{ 'data-testid': 'code-library-card' }}>
        {body}
      </Section>
    </div>
  );
}
