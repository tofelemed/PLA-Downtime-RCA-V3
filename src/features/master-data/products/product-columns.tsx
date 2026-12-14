import { StackedCell, type DataTableColumn } from '@/features/ux-kit/data-table';
import type { MasterProductView } from '../api/master-data-types';
import { RecordStatusBadge } from '../components/record-status-badge';
import { AvailabilityBadge } from './availability-badge';
import { codeNameLabel } from '@/features/ux-kit/format/code-name';

type Column = DataTableColumn<MasterProductView>;

export interface ProductColumnContext {
  /** the Status column only with "Active and retired" */
  showStatus: boolean;
  /** from 640 px the wide table, below it one stacked column */
  wide: boolean;
}

/** From 640 px (page 49 ruling 4): the code as an identifier; the whole row opens the product (owner 14 Dec 2026). */
function wideColumns({ showStatus }: ProductColumnContext): Column[] {
  const columns: Column[] = [
    { id: 'code', header: 'Code', nowrap: true, cell: (p) => <span className="font-mono">{p.code}</span> },
    { id: 'name', header: 'Name', cell: (p) => p.name },
    { id: 'availability', header: 'Available to', cell: (p) => <AvailabilityBadge value={p.availability} /> },
  ];
  if (showStatus) columns.push({ id: 'status', header: 'Status', nowrap: true, cell: (p) => <RecordStatusBadge retired={!p.isActive} /> });
  return columns;
}

/** Below 640 px: "Name · CODE"; the availability badge; the status with "Active and retired". */
function stackedCell(product: MasterProductView, { showStatus }: ProductColumnContext) {
  return (
    <StackedCell
      testId="product-stacked"
      lines={[
        { parts: [codeNameLabel(product)] },
        { parts: [], badge: <AvailabilityBadge value={product.availability} />, tone: 'muted' },
        { parts: [], badge: showStatus ? <RecordStatusBadge retired={!product.isActive} /> : undefined },
      ]}
    />
  );
}

/** The product list's columns: the wide table from 640 px, one stacked column below (no sideways scroll at 390). */
export function productColumns(context: ProductColumnContext): Column[] {
  if (context.wide) return wideColumns(context);
  return [{ id: 'product', header: 'Product', cell: (p) => stackedCell(p, context) }];
}
