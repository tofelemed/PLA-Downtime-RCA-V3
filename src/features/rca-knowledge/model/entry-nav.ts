import type { RcaKnowledgeFilters } from '@/api/v2/queries/rca-knowledge';
import { filtersFromParams, toKnowledgeQuery } from './knowledge-filters';

/** The navigation state a list row hands the entry (page 24 ruling 20): the list's own search, e.g. "?published=unpublished". */
export interface KnowledgeNavState {
  knowledgeSearch?: string;
}

/** The knowledge list read for a neighbour: the list's filters, one entry, and for the newer one the oldest first. */
export type NeighbourQuery = RcaKnowledgeFilters & { limit: number; sort?: 'createdAt' };

export type NeighbourSide = 'newer' | 'older';

/** The list filters of the search a row carried (only the list's own keys; "all" and anything else dropped). */
export function listFiltersOf(knowledgeSearch: string | undefined): RcaKnowledgeFilters {
  const state = filtersFromParams(new URLSearchParams(knowledgeSearch ?? ''));
  const query = toKnowledgeQuery(state, state.text);
  return Object.fromEntries(Object.entries(query).filter(([, value]) => value !== undefined)) as RcaKnowledgeFilters;
}

/**
 * The read of the entry's neighbour in the list's order (newest written first, page 25 ruling 2): the older one was
 * written before it (`to` is exclusive); the newer one at least a millisecond after it, read oldest first.
 */
export function neighbourQuery(entry: { createdAt: string }, filters: RcaKnowledgeFilters, side: NeighbourSide): NeighbourQuery {
  if (side === 'older') return { ...filters, to: entry.createdAt, limit: 1 };
  return { ...filters, from: new Date(Date.parse(entry.createdAt) + 1).toISOString(), sort: 'createdAt', limit: 1 };
}

/** Another entry, keeping the list it was opened from. */
export function entryLink(id: string, knowledgeSearch: string | undefined): { to: string; state: KnowledgeNavState | undefined } {
  return { to: `/rca-knowledge-base/${id}`, state: knowledgeSearch ? { knowledgeSearch } : undefined };
}

/** Back to the list, with the filters it had. */
export function backHref(knowledgeSearch: string | undefined): string {
  return `/rca-knowledge-base${knowledgeSearch ?? ''}`;
}
