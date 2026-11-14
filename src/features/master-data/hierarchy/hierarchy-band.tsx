import { Link } from 'react-router-dom';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { PageBand } from '@/features/ux-kit/band';
import { DebouncedSearchInput } from '@/features/ux-kit/debounced-search-input';
import { ExitGlyph } from '@/features/ux-kit/exit-glyph';

/** The page's main exit, outlined with ↗ (owner band pattern). */
const MAIN_EXIT = 'rounded-md border border-border-strong px-3 py-1.5 text-sm font-medium text-primary hover:bg-surface-hover';

export interface HierarchyBandProps {
  q: string;
  onSearch: (q: string) => void;
}

/**
 * The hierarchy's band (page 48 ruling 3): the search first, unlabelled and named by its placeholder (`?q=`), and for
 * tenant administrators "Organizations & plants ↗" at the far end. It does not fold: one field and one link fit at 390.
 */
export function HierarchyBand({ q, onSearch }: HierarchyBandProps) {
  const { canAdministerTenant } = useCapabilities();
  const end = canAdministerTenant ? (
    <Link to="/setup/plants" className={MAIN_EXIT}>
      Organizations &amp; plants
      <ExitGlyph />
    </Link>
  ) : undefined;
  return (
    <PageBand label="Hierarchy scope" end={end} testId="hierarchy-band">
      <DebouncedSearchInput
        value={q}
        onChange={onSearch}
        label="Search units and assets"
        placeholder="Search units and assets"
        className="w-full max-w-none sm:w-72 [&_input]:h-9"
      />
    </PageBand>
  );
}
