import type { ReactNode } from 'react';
import type { ProductionRowView } from '@/api/v2/types/ops-reports';
import { DataTable, type DataTableColumn } from '@/features/ux-kit/data-table';
import { QUANTITY_DIGITS } from '@/features/ux-kit/format/units';
import { LocalizedNumber } from '@/features/ux-kit/localized-number';
import { NumberText } from '@/features/ux-kit/number-text';
import { shareText } from '@/features/pla-analytics/model/display';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { toneIcon } from '@/features/ux-kit/status-tone';
import { useReportColumns } from '@/features/pla-analytics/reports/report-columns';

/** Tonnes in the app's quantity digits, as on every other Reports table (C-2, UI review 40.5). */
const qty = (value: string | null) => <NumberText value={value} fractionDigits={QUANTITY_DIGITS} />;
const NOT_RECORDED = <span className="text-muted-foreground">Not recorded</span>;
/** A quality figure, or the absence word, never a bare "—" (UI review 40.6). */
const quality = (value: string | null, figure: ReactNode) => (value === null ? NOT_RECORDED : figure);
const productOf = (row: ProductionRowView) => (row.productCode ? `${row.productCode}${row.productName ? ` · ${row.productName}` : ''}` : 'Not recorded');
/** A row's own two counts, compared (no number printed, page 40 ruling 14). */
const incomplete = (row: ProductionRowView) => row.completeSlices < row.slices;
/** "No plan" for a row with no plan target or attainment (page 40 ruling 20). */
const orNoPlan = (row: ProductionRowView, figure: ReactNode) => (row.target === null ? 'No plan' : figure);

const QUALITY_IDS = ['prime', 'wideSpec', 'offGrade', 'yield'];
const noQuality = (row: ProductionRowView) => row.prime === null && row.wideSpec === null && row.offGrade === null && row.primeYield === null;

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
  { id: 'prime', header: 'Prime', align: 'right', nowrap: true, cell: (row) => quality(row.prime, qty(row.prime)) },
  { id: 'wideSpec', header: 'Wide spec', align: 'right', nowrap: true, cell: (row) => quality(row.wideSpec, qty(row.wideSpec)) },
  { id: 'offGrade', header: 'Off-grade', align: 'right', nowrap: true, cell: (row) => quality(row.offGrade, qty(row.offGrade)) },
  { id: 'yield', header: 'Prime yield', align: 'right', nowrap: true, cell: (row) => quality(row.primeYield, <LocalizedNumber text={shareText(row.primeYield)} />) },
  { id: 'capacity', header: 'Capacity', align: 'right', nowrap: true, cell: (row) => qty(row.capacity) },
];

/** The stacked row's one fact in place of four absent quality figures (UI review 40.6). */
const QUALITY_ABSENT: DataTableColumn<ProductionRowView> = { id: 'quality', header: '', cell: () => <span className="text-muted-foreground">Quality not recorded</span> };

/** Below 640 px a product without quality figures says so once instead of four "Not recorded" parts. */
function rowFacts(row: ProductionRowView, facts: ReadonlyArray<DataTableColumn<ProductionRowView>>): ReadonlyArray<DataTableColumn<ProductionRowView>> {
  if (!noQuality(row)) return facts;
  const at = facts.findIndex((column) => QUALITY_IDS.includes(column.id));
  const rest = facts.filter((column) => !QUALITY_IDS.includes(column.id));
  return at < 0 ? facts : [...rest.slice(0, at), QUALITY_ABSENT, ...rest.slice(at)];
}

export interface ProductionRowsProps {
  rows: readonly ProductionRowView[];
  caption: string;
  /** opt-in (a declared plant, owner D22 page 40 Ask 1): the Capacity column leaves the table; the caller says why once */
  withoutCapacity?: boolean;
  /** opt-in (the Shift handover, UI review 40.1): the table's own empty words instead of the generic report empty block */
  emptyText?: string;
}

/**
 * Output rows per product (server figures); a row whose actuals are incomplete carries the warning badge "Actuals
 * incomplete" (page 40 ruling 14: no count worked out on the page). Below 640 px each product stacks (ruling 16). Daily
 * production, Quality, Plan adherence and the Shift handover.
 */
export function ProductionRows({ rows, caption, withoutCapacity = false, emptyText }: ProductionRowsProps) {
  const columns = useReportColumns(withoutCapacity ? COLUMNS.filter((column) => column.id !== 'capacity') : COLUMNS, { rowFacts });
  return (
    <DataTable
      caption={caption}
      columns={columns}
      rows={[...rows]}
      getRowKey={(row) => `${row.productId ?? '-'}|${row.uom ?? '-'}`}
      density="compact"
      empty={emptyText ? { text: emptyText } : undefined}
    />
  );
}
