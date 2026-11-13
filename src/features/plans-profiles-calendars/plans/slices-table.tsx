import type { ReactNode } from 'react';
import type { PlanSliceView, PlanVersionView } from '@/api/v2/types/plans';
import { DataTable, StackedCell, type DataTableColumn } from '@/features/ux-kit/data-table';
import { labelOf, SLICE_STREAM_LABELS } from '@/features/ux-kit/labels';
import { PlantTimeRange } from '@/features/ux-kit/plant-time-range';
import { Quantity } from '@/features/ux-kit/quantity';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import type { PlanningRefs } from '../hooks/use-planning-refs';

interface ProductCells {
  version: PlanVersionView;
  refs: PlanningRefs;
  uom: string | null;
}

const muted = (text: string) => <span className="text-xs text-muted-foreground">{text}</span>;

/** The product facts of one row: an empty weight says whether weights apply, an empty target that the plan target applies. */
function cellsOf({ version, refs, uom }: ProductCells) {
  const weighted = version.distribution === 'explicit_weights';
  return {
    product: (slice: PlanSliceView) => refs.productName(slice.productId),
    campaign: (slice: PlanSliceView) => <PlantTimeRange short className="whitespace-nowrap" from={slice.activeFrom} to={slice.activeTo} tz={refs.timezone} />,
    weight: (slice: PlanSliceView): ReactNode => (slice.weight ? <Quantity value={slice.weight} uom={null} /> : muted(weighted ? 'No weight' : 'Not used')),
    target: (slice: PlanSliceView): ReactNode => (slice.target ? <Quantity value={slice.target} uom={uom} /> : muted(version.basis === 'quantity' ? 'Plan target' : 'Not used')),
    stream: (slice: PlanSliceView) => labelOf(SLICE_STREAM_LABELS, slice.stream),
  };
}

function wideColumns(input: ProductCells, withStream: boolean): DataTableColumn<PlanSliceView>[] {
  const cells = cellsOf(input);
  const columns: DataTableColumn<PlanSliceView>[] = [
    { id: 'position', header: '#', align: 'right', width: '3rem', cell: (slice) => slice.position + 1 },
    { id: 'product', header: 'Product', cell: cells.product },
    { id: 'campaign', header: 'Campaign', nowrap: true, cell: cells.campaign },
    { id: 'weight', header: 'Weight', align: 'right', cell: cells.weight },
    { id: 'target', header: 'Product target', align: 'right', cell: cells.target },
  ];
  return withStream ? [...columns, { id: 'stream', header: 'Products run', cell: cells.stream }] : columns;
}

function stackedColumn(input: ProductCells, withStream: boolean): DataTableColumn<PlanSliceView> {
  const cells = cellsOf(input);
  return {
    id: 'product',
    header: 'Product',
    cell: (slice) => (
      <StackedCell
        lines={[
          { parts: [`${slice.position + 1}. ${cells.product(slice)}`], tone: 'strong' },
          { parts: [cells.campaign(slice)] },
          { parts: [<span key="w">Weight {cells.weight(slice)}</span>, <span key="t">Product target {cells.target(slice)}</span>] },
          { parts: withStream ? [cells.stream(slice)] : [], tone: 'muted' },
        ]}
      />
    ),
  };
}

/**
 * The version's products (page 34 ruling 8; was "Product slices"): # · Product · Campaign · Weight · Product target, and
 * "Products run" only when its value differs between rows; stacked below 640 px.
 */
export function SlicesTable({ version, refs, uom = null }: { version: PlanVersionView; refs: PlanningRefs; uom?: string | null }) {
  const wide = useMediaQuery('(min-width: 640px)', true);
  const slices = version.slices ?? [];
  const withStream = new Set(slices.map((slice) => slice.stream)).size > 1;
  const input = { version, refs, uom };
  return (
    <div className="space-y-2" data-testid="plan-slices">
      <h3 className="text-sm font-semibold text-heading">Products</h3>
      <DataTable
        caption="Products"
        columns={wide ? wideColumns(input, withStream) : [stackedColumn(input, withStream)]}
        rows={slices}
        getRowKey={(slice) => slice.id}
        density="compact"
        empty={{ text: 'No products.' }}
      />
    </div>
  );
}
