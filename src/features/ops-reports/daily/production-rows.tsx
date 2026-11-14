import type { ReactNode } from 'react';
import type { ProductionRowView } from '@/api/v2/types/ops-reports';
import { DataTable, type DataTableColumn } from '@/features/ux-kit/data-table';
import { LocalizedNumber } from '@/features/ux-kit/localized-number';
import { NumberText } from '@/features/ux-kit/number-text';
import { shareText } from '@/features/pla-analytics/model/display';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { toneIcon } from '@/features/ux-kit/status-tone';
import { useReportColumns } from '@/features/pla-analytics/reports/report-columns';

const qty = (value: string | null) => <NumberText value={value} fractionDigits={1} />;
const productOf = (row: ProductionRowView) => (row.productCode ? `${row.productCode}${row.productName ? ` · ${row.productName}` : ''}` : 'Not recorded');
/** A row's own two counts, compared (no number printed, page 40 ruling 14). */
const incomplete = (row: ProductionRowView) => row.completeSlices < row.slices;
/** "No plan" for a row with no plan target or attainment (page 40 ruling 20). */
const orNoPlan = (row: ProductionRowView, figure: ReactNode) => (row.target === null ? 'No plan' : figure);

const COLUMNS: Array<DataTableColumn<ProductionRowView>> = [
  {
    id: 'product',
    header: 'Product',
    cell: (row) => (
      <span data-testid="production-row" data-product={row.productId ?? ''}>
        {productOf(row)}
        {row.uom && <span className="ml-1 text-xs text-muted-foreground">({row.uom})</span>}
        {incomplete(row) && (
          <StatusBadge tone="warning" icon={toneIcon('warning')} className="ml-2" data-testid="production-incomplete">
            Actuals incomplete
          </StatusBadge>
        )}
      </span>
    ),
  },
  { id: 'target', header: 'Plan', align: 'right', nowrap: true, cell: (row) => orNoPlan(row, qty(row.target)) },
  { id: 'actual', header: 'Actual', align: 'right', nowrap: true, cell: (row) => qty(row.actual) },
  { id: 'attainment', header: 'Plan attainment', align: 'right', nowrap: true, cell: (row) => orNoPlan(row, <LocalizedNumber text={shareText(row.planAttainment)} />) },
  { id: 'prime', header: 'Prime', align: 'right', nowrap: true, cell: (row) => qty(row.prime) },
  { id: 'wideSpec', header: 'Wide spec', align: 'right', nowrap: true, cell: (row) => qty(row.wideSpec) },
  { id: 'offGrade', header: 'Off-grade', align: 'right', nowrap: true, cell: (row) => qty(row.offGrade) },
  { id: 'yield', header: 'Prime yield', align: 'right', nowrap: true, cell: (row) => <LocalizedNumber text={shareText(row.primeYield)} /> },
  { id: 'capacity', header: 'Capacity', align: 'right', nowrap: true, cell: (row) => qty(row.capacity) },
];

export interface ProductionRowsProps {
  rows: readonly ProductionRowView[];
  caption: string;
  /** opt-in (a declared plant, owner D22 page 40 Ask 1): the Capacity column leaves the table; the caller says why once */
  withoutCapacity?: boolean;
}

/**
 * Output rows per product (server figures); a row whose actuals are incomplete carries the warning badge "Actuals
 * incomplete" (page 40 ruling 14: no count worked out on the page). Below 640 px each product stacks (ruling 16). Daily
 * production, Quality and the Shift handover.
 */
export function ProductionRows({ rows, caption, withoutCapacity = false }: ProductionRowsProps) {
  const columns = useReportColumns(withoutCapacity ? COLUMNS.filter((column) => column.id !== 'capacity') : COLUMNS);
  return <DataTable caption={caption} columns={columns} rows={[...rows]} getRowKey={(row) => `${row.productId ?? '-'}|${row.uom ?? '-'}`} density="compact" />;
}
