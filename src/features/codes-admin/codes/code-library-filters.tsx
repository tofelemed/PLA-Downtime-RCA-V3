import type { CodeLibraryPath } from '@/api/v2/types/codes-admin';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { BandSelect } from '@/features/pla-analytics/components/band-select';
import { DebouncedSearchInput } from '@/features/ux-kit/debounced-search-input';
import { useUrlParam } from '../hooks/use-url-param';
import { useUrlText } from '../hooks/use-url-text';
import { LIBRARIES, LIBRARY_PATHS } from '../model/code-fields';
import { SHOWN } from '../model/library-band';

/**
 * The library card's head (owner 14 Dec 2026): the library, named by its options, the search and "Show retired"; 32 px
 * controls sized to their content. The URL keys (`library`, `q`, `show`) are unchanged.
 */
export function CodeLibraryFilters() {
  const [library, setLibrary] = useUrlParam<CodeLibraryPath>('library', LIBRARY_PATHS, 'reason-codes');
  const [shown, setShown] = useUrlParam('show', SHOWN, 'active');
  const [query, setQuery] = useUrlText('q');
  return (
    <div className="flex flex-wrap items-center gap-2" data-testid="code-library-filters">
      <BandSelect<CodeLibraryPath>
        id="code-library-select"
        label="Library"
        value={library}
        options={LIBRARY_PATHS}
        labelOf={(path) => LIBRARIES[path].label}
        onChange={setLibrary}
        widthClass="w-auto"
      />
      <DebouncedSearchInput className="w-56 max-w-none" label="Search codes" value={query} onChange={setQuery} />
      <div className="flex h-8 items-center gap-2">
        <Switch id="codes-retired" checked={shown === 'all'} onCheckedChange={(on) => setShown(on ? 'all' : 'active')} />
        <Label htmlFor="codes-retired" className="whitespace-nowrap text-[13px] font-normal">
          Show retired
        </Label>
      </div>
    </div>
  );
}
