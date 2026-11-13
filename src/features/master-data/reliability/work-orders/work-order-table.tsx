import { useWorkOrderOperationsPage, type WorkOrderFilters } from '@/api/v2/queries/reliability-work-orders';
import { DataTable } from '@/features/ux-kit/data-table';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { useAssetLookup } from '../shared/use-asset-lookup';
import type { ReliabilityFormat } from '../shared/use-reliability-format';
import { workOrderColumns } from './work-order-columns';
import { emptyOf } from './work-order-empty';
import { useOperationTimes } from './work-order-times';

export interface WorkOrderTableProps {
  filters: WorkOrderFilters;
  format: ReliabilityFormat;
  /** shown on the stop's own page, so the Stop column (a link to the same page, QA L13) is left out */
  onStopPage?: boolean;
  density?: 'compact';
  /** opt-in (page 26 ruling 14): the reader imports the CMMS export, so an empty list without filters says to import it */
  writer?: boolean;
}

/**
 * CMMS operations per stop or asset, as the server filters and orders them (keyset pages of 20, oldest first). From
 * 640 px the wide table, below it one stacked row per operation; the stop's Repair tab (page 30) shares both.
 */
export function WorkOrderTable({ filters, format, onStopPage = false, density, writer = false }: WorkOrderTableProps) {
  const page = useWorkOrderOperationsPage(filters);
  const { labelOf } = useAssetLookup();
  const times = useOperationTimes(format.timezone);
  const wide = useMediaQuery('(min-width: 640px)', true);
  return (
    <DataTable
      caption="Work-order operations"
      columns={workOrderColumns({ times, assetLabel: labelOf, withStop: !onStopPage }, wide)}
      rows={page.rows}
      pager={page.pager}
      getRowKey={(o) => o.id}
      status={page.status}
      density={density}
      empty={emptyOf({ writer, ...filters })}
    />
  );
}
