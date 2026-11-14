import type { CodeLibraryPath } from '@/api/v2/types/codes-admin';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { BandSelect } from '@/features/pla-analytics/components/band-select';
import { PageBand } from '@/features/ux-kit/band';
import { DebouncedSearchInput } from '@/features/ux-kit/debounced-search-input';
import { useUrlParam } from '../hooks/use-url-param';
import { useUrlText } from '../hooks/use-url-text';
import { LIBRARIES, LIBRARY_PATHS } from '../model/code-fields';
import { libraryBandSummary, SHOWN } from '../model/library-band';

/**
 * The Code libraries band (page 50 ruling 4): the library, unlabelled and named by its options, the search and the
 * "Show retired" switch; the URL keys (`library`, `q`, `show`) are unchanged. Below 640 px one summary button.
 */
export function CodeLibraryBand() {
  const [library, setLibrary] = useUrlParam<CodeLibraryPath>('library', LIBRARY_PATHS, 'reason-codes');
  const [shown, setShown] = useUrlParam('show', SHOWN, 'active');
  const [query, setQuery] = useUrlText('q');
  return (
    <PageBand label="Code library" summary={libraryBandSummary(library, shown === 'all', query)} testId="code-library-filters">
      <BandSelect<CodeLibraryPath>
        id="code-library-select"
        label="Library"
        value={library}
        options={LIBRARY_PATHS}
        labelOf={(path) => LIBRARIES[path].label}
        onChange={setLibrary}
        widthClass="sm:w-56"
      />
      <DebouncedSearchInput className="max-w-none sm:w-72 [&_input]:h-9" label="Search codes" value={query} onChange={setQuery} />
      <div className="flex h-9 items-center gap-2">
        <Switch id="codes-retired" checked={shown === 'all'} onCheckedChange={(on) => setShown(on ? 'all' : 'active')} />
        <Label htmlFor="codes-retired">Show retired</Label>
      </div>
    </PageBand>
  );
}
