import { useQuery } from '@tanstack/react-query';
import { v2Request } from '@/api/v2/client';
import { v2Keys } from '@/api/v2/queries/query-keys';
import { STALE_TIME } from '@/api/v2/queries/stale-times';
import { useV2TenantId } from '@/api/v2/queries/use-v2-tenant';
import type { QueryParams } from '@/api/v2/request-url';
import type { ListResponse } from '@/api/v2/types/envelopes';
import type { RcaKnowledgeView } from '@/api/v2/types/rca-knowledge';
import { listFiltersOf, neighbourQuery, type NeighbourSide } from '../model/entry-nav';

/** One side's neighbour: a stepper says "No … entry in this list" only once its read has answered. */
export interface Neighbour {
  entry: RcaKnowledgeView | null;
  status: 'loading' | 'ready' | 'failed';
}

export type EntryNeighbours = Record<NeighbourSide, Neighbour>;

function useNeighbour(entry: Pick<RcaKnowledgeView, 'id' | 'createdAt'> | null, knowledgeSearch: string | undefined, side: NeighbourSide): Neighbour {
  const tenantId = useV2TenantId();
  const query: QueryParams = entry ? { ...neighbourQuery(entry, listFiltersOf(knowledgeSearch), side) } : {};
  const read = useQuery({
    queryKey: v2Keys.list(tenantId ?? '-', 'rca-knowledge', { filters: { neighbour: side, of: entry?.id ?? '-', ...query } }),
    enabled: Boolean(tenantId && entry),
    staleTime: STALE_TIME['rca-knowledge'],
    queryFn: async ({ signal }) => (await v2Request<ListResponse<RcaKnowledgeView>>({ method: 'GET', path: '/rca-knowledge', query, signal })).data.items[0] ?? null,
  });
  return { entry: read.data ?? null, status: read.isError ? 'failed' : read.isSuccess ? 'ready' : 'loading' };
}

/**
 * The entries before and after this one in the list it was opened from (page 25 Ask B1): two reads of one entry each,
 * with the list's filters, through the list endpoint (no other read exists). Without a list, the whole knowledge base.
 */
export function useEntryNeighbours(entry: Pick<RcaKnowledgeView, 'id' | 'createdAt'> | null, knowledgeSearch: string | undefined): EntryNeighbours {
  return { newer: useNeighbour(entry, knowledgeSearch, 'newer'), older: useNeighbour(entry, knowledgeSearch, 'older') };
}
