import { usePagedQuery } from '@/api/v2/queries/use-paged-query';
import type { SourceMappingView } from '@/api/v2/types/integration-mappings';

/**
 * The data-source rules that point at one unit or asset, inactive ones included (`GET /v2/source-mappings`): one query
 * key, so the mappings card and the unit page's empty-extras check share one request.
 */
export function useSourceMappings(targetId: string) {
  return usePagedQuery<SourceMappingView>({
    resource: 'source-mappings',
    path: '/source-mappings',
    query: { targetId, includeInactive: true },
    key: { filters: { targetId, includeInactive: true } },
  });
}
