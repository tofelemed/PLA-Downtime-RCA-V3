import { useCodeList } from '@/api/v2/queries/codes-admin';
import type { CodeDetailView, CodeLibraryPath } from '@/api/v2/types/codes-admin';
import { ancestorsLabel } from '../model/code-tree';

/** "Under Electrical" or "Top level" (page 50 ruling 18), from the library's lookup the page already loads. */
export function usePositionText(library: CodeLibraryPath, code: CodeDetailView): string {
  const lookup = useCodeList(library, { includeRetired: true });
  if (!code.parentId) return 'Top level';
  const under = ancestorsLabel(lookup.items, code);
  return under ? `Under ${under}` : 'Under its parent code';
}
