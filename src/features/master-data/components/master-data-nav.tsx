import { useLocation } from 'react-router-dom';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { AreaTabs } from '@/features/ux-kit/page-layout';
import { masterDataGroupOf, visibleMasterDataSections } from './master-data-sections';
import { currentMasterDataTab, masterDataTabs } from './master-data-tabs';

/** The accessible name of a Configuration entry's tab row on a page that has its own row of lists (Valuation, Profiles & rates). */
export const ENTRY_TABS_LABEL = 'Pages of this configuration entry';

/**
 * The pages of the current Setup entry the user may open, as one wrapping row of links ("Plant & equipment":
 * units, assets, products, hierarchy, plant flow; 21 Oct 2026). Shown on the list pages and on their record /
 * form sub-pages, with the list the record belongs to highlighted. Nothing when the entry has a single page, except on a
 * refusal (`refusal`), where the pages the reader may open are the way on. A page with its own row of lists below names
 * this one apart (`label`, `ENTRY_TABS_LABEL`). `inHeader`: the row sits top right in the page header (owner 14 Dec 2026).
 */
export function MasterDataNav({ refusal = false, label, inHeader = false }: { refusal?: boolean; label?: string; inHeader?: boolean }) {
  const capabilities = useCapabilities();
  const { pathname, search } = useLocation();
  const group = masterDataGroupOf(pathname);
  const sections = visibleMasterDataSections(capabilities).filter((section) => section.group === group);
  // a refusal page shows the pages of the area the reader may open, even a single one: the way on (page 51 S2, X-1)
  return <AreaTabs tabs={masterDataTabs(sections)} current={currentMasterDataTab(sections, pathname, search)} showSingle={refusal} label={label} inHeader={inHeader} />;
}
