import type { CodeLibraryPath } from '@/api/v2/types/codes-admin';
import { LIBRARIES } from './code-fields';

/** `?show=`: active codes only, or every code with the retired ones. */
export const SHOWN = ['active', 'all'] as const;

/** The folded band's words (page 50 ruling 4): "Reason codes", plus " · retired shown" and the search text when set. */
export function libraryBandSummary(library: CodeLibraryPath, includeRetired: boolean, query: string): string {
  const parts = [LIBRARIES[library].label];
  if (includeRetired) parts.push('retired shown');
  if (query.trim()) parts.push(`“${query.trim()}”`);
  return parts.join(' · ');
}
