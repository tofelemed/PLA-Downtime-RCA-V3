import { useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { usePrefetchRcaCase, useRcaCasePage } from '@/api/v2/queries/rca-cases';
import { useReevaluateRecommendations } from '@/api/v2/queries/rca-reevaluations';
import { DataTable, type DataTableEmpty } from '@/features/ux-kit/data-table';
import { useUserNames } from '@/features/ux-kit/labels';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import type { CaseNavState } from '../model/case-sections';
import type { CaseListFilters } from '../model/case-filters';
import { toCaseQuery } from '../model/case-filters';
import { useRcaFormat } from '../use-rca-format';
import { useUnitNames } from '../use-unit-names';
import { stackedColumns, wideColumns } from './case-columns';

export interface CaseTableProps {
  filters: CaseListFilters;
  /** the header unit (owner P03 D3); null or absent = every unit */
  unitId?: string | null;
  empty: DataTableEmpty;
}

/**
 * The cases of the scope, 20 per server page, newest first, with trigger event and action counts; the whole row opens
 * the case, carrying the list's query for its way back. Below 640 px the rows stack (page 18 ruling 14). The empty state
 * is the tab's (ruling 18).
 */
export function CaseTable({ filters, unitId, empty }: CaseTableProps) {
  const navigate = useNavigate();
  const { search } = useLocation();
  const wide = useMediaQuery('(min-width: 640px)', true);
  const { unitName } = useUnitNames();
  const { shortDay, shortDateTime } = useRcaFormat();
  const { number } = useNumberFormat();
  const prefetch = usePrefetchRcaCase();
  const paged = useRcaCasePage({ ...toCaseQuery(filters), unitId: unitId ?? undefined });
  const leadIds = useMemo(() => paged.rows.map((row) => row.teamLeadId), [paged.rows]);
  const users = useUserNames(leadIds);
  const reevaluations = useReevaluateRecommendations();
  const reevaluate = useMemo(() => new Set((reevaluations.data ?? []).flatMap((rec) => (rec.rcaId ? [rec.rcaId] : []))), [reevaluations.data]);
  const columns = useMemo(() => {
    const context = { unitName, userName: users.nameOf, shortDay, shortDateTime, number, prefetch, reevaluate };
    return wide ? wideColumns(context) : stackedColumns(context);
  }, [wide, unitName, users.nameOf, shortDay, shortDateTime, number, prefetch, reevaluate]);
  return (
    <div data-testid="case-list">
      <DataTable
        caption="Investigations"
        columns={columns}
        rows={paged.rows}
        getRowKey={(row) => row.id}
        pager={paged.pager}
        status={paged.status}
        empty={empty}
        // page 19 ruling 3: the investigation's band exit returns to the list as the user left it
        onRowClick={(row) => navigate(`/rca/${row.id}`, { state: { rcaListSearch: search } satisfies CaseNavState })}
        rowLabel={(row) => `Open investigation ${row.title}`}
      />
    </div>
  );
}
