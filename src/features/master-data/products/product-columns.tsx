import { StackedCell, type DataTableColumn } from '@/features/ux-kit/data-table';
import type { MasterProductView } from '../api/master-data-types';
import { RecordLink } from '../components/record-link';
import { RecordStatusBadge } from '../components/record-status-badge';
import { NotSet } from '../components/not-set';
import { AvailabilityBadge } from './availability-badge';

type Column = DataTableColumn<MasterProductView>;

export interface ProductColumnContext {
  /** the Status column only with "Active and retired" */
  showStatus: boolean;
  /** from 640 px the wide table, below it one stacked column */
  wide: boolean;
  /** warms the product's page on hover or focus */
  prefetch: (productId: string) => void;
}

const productPath = (product: MasterProductView) => `/master-data/products/${product.id}`;

/** From 640 px (page 49 ruling 4): today's columns, the code as an identifier, "Not set" for a missing unit. */
function wideColumns({ showStatus, prefetch }: ProductColumnContext): Column[] {
  const columns: Column[] = [
    { id: 'code', header: 'Code', nowrap: true, cell: (p) => <span className="font-mono text-xs">{p.code}</span> },
    { id: 'name', header: 'Name', cell: (p) => <RecordLink to={productPath(p)} onPrefetch={() => prefetch(p.id)}>{p.name}</RecordLink> },
    { id: 'uom', header: 'Unit of measure', nowrap: true, cell: (p) => p.uom ?? <NotSet /> },
    { id: 'availability', header: 'Available to', cell: (p) => <AvailabilityBadge value={p.availability} /> },
  ];
  if (showStatus) columns.push({ id: 'status', header: 'Status', nowrap: true, cell: (p) => <RecordStatusBadge retired={!p.isActive} /> });
  return columns;
}

/**
 * Below 640 px: "CODE — Name" as the link; "Measured in t" (or "Unit of measure not set", UI review 49.3) with the
 * availability badge; the status with "Active and retired".
 */
function stackedCell(product: MasterProductView, { showStatus, prefetch }: ProductColumnContext) {
  return (
    <StackedCell
      testId="product-stacked"
      lines={[
        { parts: [<RecordLink key="name" to={productPath(product)} onPrefetch={() => prefetch(product.id)}>{`${product.code} — ${product.name}`}</RecordLink>] },
        { parts: [product.uom ? `Measured in ${product.uom}` : 'Unit of measure not set'], badge: <AvailabilityBadge value={product.availability} />, tone: 'muted' },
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
