import type { ListFilters } from '../hooks/use-list-filters';

export type LibraryKind = 'template' | 'cause' | 'checklist';

const PLACE: Readonly<Record<LibraryKind, string>> = { template: 'in this plant', cause: 'in the cause library', checklist: 'in this plant' };

/**
 * A library list's empty words follow its filters (page 54 ruling 11): the search, then the status — "No active template
 * yet.", "No retired template.", "No template in this plant yet." — never one sentence for every case.
 */
export function libraryEmptyOf(kind: LibraryKind, filters: Pick<ListFilters, 'q' | 'status'>): { title: string; text: string } {
  if (filters.q.trim()) return { title: `No ${kind} matches the search`, text: `No ${kind} matches the search.` };
  if (filters.status === 'retired') return { title: `No retired ${kind}`, text: `No retired ${kind}.` };
  if (filters.status === 'all') return { title: `No ${kind} yet`, text: `No ${kind} ${PLACE[kind]} yet.` };
  return { title: `No active ${kind} yet`, text: `No active ${kind} yet.` };
}
