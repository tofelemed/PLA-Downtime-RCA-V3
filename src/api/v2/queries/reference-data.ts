import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { v2Request } from '../client';
import type { QueryParams } from '../request-url';
import type { QueryOf } from '../schema-types';
import type { ListResponse } from '../types/envelopes';
import type { CodeView, SiteView } from '../types/flags';
import { v2Keys } from './query-keys';
import { fromSessionBootstrap } from './session-bootstrap';
import { STALE_TIME } from './stale-times';
import { useV2InfiniteList } from './use-v2-list';
import { useV2TenantId } from './use-v2-tenant';

export type CodeLibrary =
  | 'reason-codes'
  | 'impact-codes'
  | 'oee-codes'
  | 'failure-code-groups'
  | 'loss-category-defs';

export type CodeLibraryFilters = Omit<QueryOf<'/api/v2/reason-codes', 'get'>, 'cursor'>;

/** A code library page by page (master data: fresh for 5 minutes). */
export function useCodeLibrary(library: CodeLibrary, filters: CodeLibraryFilters = {}) {
  return useV2InfiniteList<CodeView>({
    resource: 'codes',
    path: `/${library}`,
    query: { limit: 500, ...filters } as QueryParams,
    key: { filters: { library, ...filters } },
  });
}

/**
 * Every page of a code library (FE-04): further keyset pages load until the library is complete
 * (`complete`); `includeRetired` adds the codes no longer effective, so old events keep their name (FE-05).
 */
export function useAllCodes(library: CodeLibrary, filters: CodeLibraryFilters = {}) {
  const query = useCodeLibrary(library, filters);
  const { hasNextPage, isFetchingNextPage, fetchNextPage, isError } = query;
  useEffect(() => {
    if (hasNextPage && !isFetchingNextPage && !isError) void fetchNextPage();
  }, [hasNextPage, isFetchingNextPage, isError, fetchNextPage]);
  return { ...query, complete: query.isSuccess && !hasNextPage };
}

/** Sites of the tenant with their IANA timezone (plan 2.1); the plant timezone is the plant clock's (`usePlantTimezone`). */
export function useSites() {
  const tenantId = useV2TenantId();
  return useQuery({
    queryKey: v2Keys.list(tenantId ?? '-', 'sites'),
    enabled: Boolean(tenantId),
    staleTime: STALE_TIME.sites,
    queryFn: async ({ signal }) =>
      fromSessionBootstrap('sites', async () =>
        (await v2Request<ListResponse<SiteView>>({ method: 'GET', path: '/sites', query: { limit: 100 }, signal })).data),
  });
}
