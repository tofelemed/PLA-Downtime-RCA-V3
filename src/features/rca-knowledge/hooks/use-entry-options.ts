import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { v2Request } from '@/api/v2/client';
import { v2Keys } from '@/api/v2/queries/query-keys';
import { STALE_TIME } from '@/api/v2/queries/stale-times';
import { useV2TenantId } from '@/api/v2/queries/use-v2-tenant';
import type { QueryParams } from '@/api/v2/request-url';
import type { ListResponse } from '@/api/v2/types/envelopes';
import type { RcaKnowledgeView } from '@/api/v2/types/rca-knowledge';
import type { ObjectSearchOption } from '@/features/ux-kit/band';
import { listFiltersOf } from '../model/entry-nav';
import { useKnowledgeDay } from '../use-knowledge-day';

/** How many entries the entry field offers; the list page's search finds the rest (page 25 ruling 2). */
const OPTION_LIMIT = 100;

/**
 * The entry field's choices (page 25 ruling 2): the 100 newest entries of the list it was opened from, in the header
 * unit, read once the field is first used (focus or press, like the plan selector), each "<title> · <closed day>" so
 * similar titles differ.
 */
export function useEntryOptions(knowledgeSearch: string | undefined, unitId: string | null): { options: ObjectSearchOption[]; load: () => void } {
  const tenantId = useV2TenantId();
  const day = useKnowledgeDay();
  const [wanted, setWanted] = useState(false);
  const query: QueryParams = { ...listFiltersOf(knowledgeSearch), ...(unitId ? { unitId } : {}), limit: OPTION_LIMIT };
  const read = useQuery({
    queryKey: v2Keys.list(tenantId ?? '-', 'rca-knowledge', { filters: { entryOptions: true, ...query } }),
    enabled: Boolean(tenantId) && wanted,
    staleTime: STALE_TIME['rca-knowledge'],
    queryFn: async ({ signal }) => (await v2Request<ListResponse<RcaKnowledgeView>>({ method: 'GET', path: '/rca-knowledge', query, signal })).data.items,
  });
  const options = useMemo(() => (read.data ?? []).map((entry) => ({ value: entry.id, label: `${entry.title} · ${day(entry.closedAt ?? entry.createdAt)}` })), [read.data, day]);
  return { options, load: () => setWanted(true) };
}
