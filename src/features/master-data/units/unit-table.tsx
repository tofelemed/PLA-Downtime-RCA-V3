import { useNavigate } from 'react-router-dom';
import type { SiteView } from '@/api/v2/types/sites';
import { DataTable } from '@/features/ux-kit/data-table';
import { useCurrentAddress, withReturnTo } from '@/features/ux-kit/page-layout';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import type { MasterUnitView } from '../api/master-data-types';
import type { useRecordPage } from '../api/use-record-queries';
import type { ListFilters } from '../hooks/use-list-filters';
import { unitColumns } from './unit-columns';
import { useUnitLiveText } from './unit-live';

export interface UnitTableProps {
  units: ReturnType<typeof useRecordPage<MasterUnitView>>;
  filters: ListFilters;
  /** the plant's sites when it has more than one (Ask 45.1); null: no Site column */
  sites: readonly SiteView[] | null;
}

/** The actual reason of an empty list (page 45 ruling 9): a search, the retired list, or no unit at all. */
function emptyTextOf(filters: ListFilters): string {
  if (filters.q.trim()) return 'No unit matches the search.';
  if (filters.status === 'retired') return 'No retired units.';
  return 'No units in this plant yet.';
}

/**
 * The units table (owner 14 Dec 2026, the shared table): the whole row opens the unit with this list's address as the way
 * back (`?back=`); one stacked column below 640 px; the keyset pager of 20; the error with Retry, never the empty text.
 */
export function UnitTable({ units, filters, sites }: UnitTableProps) {
  const navigate = useNavigate();
  const here = useCurrentAddress();
  const wide = useMediaQuery('(min-width: 640px)', true);
  const liveText = useUnitLiveText();
  const hrefOf = (unit: MasterUnitView) => withReturnTo(`/master-data/units/${unit.id}`, here);
  const columns = unitColumns(wide, { showStatus: filters.status === 'all', sites, liveText });
  return (
    <DataTable
      caption="Production units"
      columns={columns}
      rows={units.rows}
      getRowKey={(unit) => unit.id}
      onRowClick={(unit) => navigate(hrefOf(unit))}
      rowLabel={(unit) => `Open unit ${unit.name}`}
      pager={units.pager}
      status={units.status}
      empty={{ title: 'No units', text: emptyTextOf(filters) }}
    />
  );
}
