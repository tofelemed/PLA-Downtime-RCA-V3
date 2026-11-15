import { useCapabilities } from '@/features/auth/use-capabilities';
import { visibleMasterDataSections } from '../components/master-data-sections';

/**
 * Whether the reader may open the master-data page at `to` (its page gate), read from the same sections as the tab row
 * and the sidebar entry (X-1, X-2), so a link never leads to a page that refuses the reader (UI review 48.3).
 */
export function useMayOpenSection(to: string): boolean {
  const capabilities = useCapabilities();
  return visibleMasterDataSections(capabilities).some((section) => section.to === to);
}
