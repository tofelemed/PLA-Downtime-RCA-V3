import type { ReactNode } from 'react';
import { StackedCell, type DataTableColumn } from '@/features/ux-kit/data-table';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';

/** A table of up to three columns fits a phone as it is (page 40 ruling 16). */
const maxUnstacked = 3;

export interface StackOptions {
  /** how many leading columns name the row (its first line, strong); 1 by default */
  lead?: number;
}

const headingOf = <T,>(column: DataTableColumn<T>): string => (typeof column.header === 'string' ? column.header : (column.headerLabel ?? ''));

/** One fact of the row's second line: its column's heading, muted, then the cell ("Plan 41.0"). */
function namedFact<T>(column: DataTableColumn<T>, row: T, index: number): ReactNode {
  const heading = headingOf(column);
  return (
    <span key={column.id}>
      {heading && <span className="text-muted-foreground">{heading} </span>}
      {column.cell(row, index)}
    </span>
  );
}

/**
 * The one column of a report table below 640 px: each row as stacked lines (`StackedCell`), the row's name first, then
 * every other fact named by its column heading, so nothing of the wide row is lost.
 */
export function stackedColumnOf<T>(columns: ReadonlyArray<DataTableColumn<T>>, { lead = 1 }: StackOptions = {}): DataTableColumn<T> {
  const names = columns.slice(0, lead);
  const facts = columns.slice(lead);
  return {
    id: 'stacked',
    header: names.map(headingOf).join(' · '),
    cell: (row, index) => (
      <StackedCell
        testId="report-stacked"
        lines={[
          { parts: names.map((column) => <span key={column.id}>{column.cell(row, index)}</span>), tone: 'strong' },
          { parts: facts.map((column) => namedFact(column, row, index)), keepWhole: true },
        ]}
      />
    ),
  };
}

/**
 * A report table's columns (page 40 ruling 16): as they are from 640 px, and below it one stacked column when the table
 * has more than three. The row's click, links and test ids stay, since the cells are the same.
 */
export function useReportColumns<T>(columns: ReadonlyArray<DataTableColumn<T>>, options?: StackOptions): ReadonlyArray<DataTableColumn<T>> {
  // from 640 px a report table keeps its columns (UI review X16)
  const wide = useMediaQuery('(min-width: 640px)', true);
  return wide || columns.length <= maxUnstacked ? columns : [stackedColumnOf(columns, options)];
}
