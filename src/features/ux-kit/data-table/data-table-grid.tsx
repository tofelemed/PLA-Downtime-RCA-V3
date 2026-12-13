import { Fragment, type ReactNode } from 'react';
import { TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { cn } from '@/lib/utils';
import { useReportLook } from '../report-look/use-report-look';
import { cellClass, headClass, renderCellValue, rowActivationProps, rowHintOf, rowLabelHint, HEAD_BAND, REPORT_HEAD, STICKY_FIRST_CELL } from './data-table-cells';
import { EmptyRow, SkeletonRows } from './data-table-states';
import { OverflowRegion } from './overflow-region';
import type { DataTableColumn, DataTableDensity, DataTableEmpty } from './data-table-types';

export interface DataTableGridProps<T> {
  caption: string;
  /** a footer row (server total), shown with the rows */
  footer?: ReactNode;
  columns: ReadonlyArray<DataTableColumn<T>>;
  rows: readonly T[];
  getRowKey: (row: T) => string;
  getRowAnchor?: (row: T) => string | undefined;
  density: DataTableDensity;
  stickyHeader: boolean;
  maxHeight?: number | string;
  isLoading: boolean;
  empty?: DataTableEmpty;
  onRowClick?: (row: T) => void;
  canActivateRow?: (row: T) => boolean;
  rowLabel?: (row: T) => string;
  rowsHaveLink?: boolean;
  scrollable?: boolean;
  stickyFirstColumn?: boolean;
  groupOf?: (row: T) => string;
}


/** The footer's first cell (the "Total" label) stays with the sticky first column. */
const STICKY_FOOT = '[&_tfoot_tr>:first-child]:sticky [&_tfoot_tr>:first-child]:start-0 [&_tfoot_tr>:first-child]:z-[1] [&_tfoot_tr>:first-child]:bg-card';

interface GridHeaderProps<T> {
  columns: ReadonlyArray<DataTableColumn<T>>;
  density: DataTableDensity;
  sticky: boolean;
  stickyFirst: boolean;
}

function GridHeader<T>({ columns, density, sticky, stickyFirst }: GridHeaderProps<T>) {
  const report = useReportLook() !== null;
  return (
    <TableHeader className={cn(HEAD_BAND, sticky && 'sticky top-0 z-10 shadow-[inset_0_-1px_0_var(--border)]')}>
      <TableRow className="hover:bg-transparent">
        {columns.map((column, index) => (
          <TableHead key={column.id} scope="col" aria-label={column.headerLabel} className={cn(headClass(column, density), report && REPORT_HEAD, stickyFirst && index === 0 && cn(STICKY_FIRST_CELL, HEAD_BAND))} style={{ width: column.width }}>
            {column.header}
          </TableHead>
        ))}
      </TableRow>
    </TableHeader>
  );
}

/** The heading row of a run of rows that share a value (UI review 8.2): one cell over every column, its words kept in view. */
function GroupRow({ label, span }: { label: string; span: number }) {
  return (
    <TableRow className="bg-surface-raised hover:bg-surface-raised">
      <th scope="rowgroup" colSpan={span} className="px-3 py-1.5 text-left text-[13px] font-semibold">
        <span className="sticky start-3">{label}</span>
      </th>
    </TableRow>
  );
}

/** A row's click and keyboard props and its screen-reader action text; none for a row `canActivateRow` turns down. */
function rowActivation<T>(row: T, props: DataTableGridProps<T>) {
  const { onRowClick, canActivateRow, rowsHaveLink } = props;
  if (!onRowClick || canActivateRow?.(row) === false) return { activation: rowActivationProps(undefined), hint: undefined };
  return { activation: rowActivationProps(() => onRowClick(row), rowsHaveLink), hint: rowHintOf(row, props) };
}

function GridRows<T>(props: DataTableGridProps<T>) {
  const { columns, rows, getRowKey, getRowAnchor, density, caption, stickyFirstColumn, groupOf } = props;
  return (
    <>
      {rows.map((row, index) => {
        const { activation, hint } = rowActivation(row, props);
        const group = groupOf?.(row);
        const opensGroup = group !== undefined && (index === 0 || groupOf?.(rows[index - 1]) !== group);
        return (
          <Fragment key={getRowKey(row)}>
            {opensGroup && <GroupRow label={group} span={columns.length} />}
            <TableRow {...activation} id={getRowAnchor?.(row)} className={cn(getRowAnchor && 'scroll-mt-24', activation.className)}>
              {columns.map((column, columnIndex) => (
                <TableCell key={column.id} className={cn(cellClass(column, density), stickyFirstColumn && columnIndex === 0 && STICKY_FIRST_CELL)}>
                  {columnIndex === 0 && rowLabelHint(hint)}
                  {renderCellValue(column, row, index, caption)}
                </TableCell>
              ))}
            </TableRow>
          </Fragment>
        );
      })}
    </>
  );
}

/**
 * The `<table>` of a non-virtualized `DataTable`: visually hidden caption, `th scope="col"`, sticky
 * header inside its own scroll box (ui/table's wrapper would capture `position: sticky`, so the
 * wrapper is rendered here with `maxHeight`). The box is an `OverflowRegion`: focusable and faded at
 * its end edge while the table is wider than the card (UI review X5).
 */
export function DataTableGrid<T>(props: DataTableGridProps<T>) {
  const { caption, columns, rows, density, stickyHeader, maxHeight, isLoading, empty, scrollable, stickyFirstColumn = false } = props;
  const body = isLoading ? (
    <SkeletonRows columnCount={columns.length} />
  ) : rows.length === 0 ? (
    <EmptyRow columnCount={columns.length} empty={empty} />
  ) : (
    <GridRows {...props} />
  );
  return (
    <OverflowRegion label={caption} alwaysRegion={scrollable} style={{ maxHeight }} attributes={{ 'data-sticky-header': stickyHeader ? 'true' : undefined }}>
      <table className={cn('w-full caption-bottom text-[13px]', stickyFirstColumn && STICKY_FOOT)} aria-busy={isLoading || undefined}>
        <caption className="sr-only">{caption}</caption>
        <GridHeader columns={columns} density={density} sticky={stickyHeader} stickyFirst={stickyFirstColumn} />
        <TableBody>{body}</TableBody>
        {props.footer && !isLoading && rows.length > 0 && <tfoot className="border-t-2 border-border-strong font-semibold">{props.footer}</tfoot>}
      </table>
    </OverflowRegion>
  );
}
