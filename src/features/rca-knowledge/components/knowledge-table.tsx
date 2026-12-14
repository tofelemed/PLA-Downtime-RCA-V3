import { useCallback, useMemo } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useLocation, useNavigate } from 'react-router-dom';
import { v2Keys } from '@/api/v2/queries/query-keys';
import { STALE_TIME } from '@/api/v2/queries/stale-times';
import { usePagedQuery } from '@/api/v2/queries/use-paged-query';
import { useV2TenantId } from '@/api/v2/queries/use-v2-tenant';
import type { RcaKnowledgeView } from '@/api/v2/types/rca-knowledge';
import { v2 } from '@/api/v2/v2';
import { Button } from '@/features/ux-kit/controls/button';
import { DataTable, type DataTableEmpty } from '@/features/ux-kit/data-table';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { ALL, hasAnyFilter, toKnowledgeQuery, type KnowledgeFilterState } from '../model/knowledge-filters';
import { useKnowledgeDay } from '../use-knowledge-day';
import { stackedColumns, wideColumns } from './knowledge-columns';

function usePrefetchEntry() {
  const client = useQueryClient();
  const tenantId = useV2TenantId();
  return useCallback(
    (id: string) => {
      if (!tenantId) return;
      void client.prefetchQuery({
        queryKey: v2Keys.detail(tenantId, 'rca-knowledge', id),
        staleTime: STALE_TIME['rca-knowledge'],
        queryFn: async ({ signal }) => (await v2.get<RcaKnowledgeView, '/api/v2/rca-knowledge/{id}'>('/api/v2/rca-knowledge/{id}', { path: { id }, signal })).data,
      });
    },
    [client, tenantId],
  );
}

/**
 * The empty list says its cause once (page 24 ruling 14): nothing written yet (in the header unit), or nothing matching
 * the card's filters, which "Clear filters" (grey) empties; the header unit is not the card's to clear.
 */
function emptyOf(filters: KnowledgeFilterState, clear: () => void): DataTableEmpty {
  const cardFilters = { ...filters, unitId: ALL };
  if (!hasAnyFilter(cardFilters)) {
    return { text: filters.unitId === ALL ? 'No knowledge entry yet: entries are written when an investigation closes.' : 'No knowledge entry for this unit yet.' };
  }
  return {
    text: 'No entry matches these filters.',
    action: (
      <Button variant="secondary" size="sm" onClick={clear}>
        Clear filters
      </Button>
    ),
  };
}

export interface KnowledgeTableProps {
  /** the card's filters with the header unit laid on (`unitId`) */
  filters: KnowledgeFilterState;
  onClear: () => void;
}

/**
 * Knowledge entries as server pages of 20, newest first; a row opens the entry and carries the list's filters to it
 * (page 24 ruling 20), so the entry's way back and its steppers follow the same list. Stacked rows below 640 px.
 */
export function KnowledgeTable({ filters, onClear }: KnowledgeTableProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const date = useKnowledgeDay();
  const prefetch = usePrefetchEntry();
  const wide = useMediaQuery('(min-width: 640px)', true);
  const request = toKnowledgeQuery(filters, filters.text);
  const query = Object.fromEntries(Object.entries(request).filter(([, value]) => value !== undefined && value !== ''));
  const paged = usePagedQuery<RcaKnowledgeView>({ resource: 'rca-knowledge', path: '/rca-knowledge', query, key: { filters: query } });
  const showUnit = filters.unitId === ALL;
  const columns = useMemo(() => (wide ? wideColumns : stackedColumns)({ date, prefetch, showUnit }), [wide, date, prefetch, showUnit]);
  return (
    <div data-testid="knowledge-list">
      <DataTable
        caption="Knowledge entries"
        columns={columns}
        rows={paged.rows}
        getRowKey={(row) => row.id}
        pager={paged.pager}
        status={paged.status}
        empty={emptyOf(filters, onClear)}
        onRowClick={(row) => navigate(`/rca-knowledge-base/${row.id}`, { state: { knowledgeSearch: location.search } })}
        rowLabel={(row) => `Open entry ${row.title}`}
      />
    </div>
  );
}
