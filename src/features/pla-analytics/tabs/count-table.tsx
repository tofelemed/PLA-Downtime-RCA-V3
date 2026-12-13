import type { ReactNode } from 'react';
import { DataTable, type DataTableColumn } from '@/features/ux-kit/data-table';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';

export interface CountTableRow {
  key: string;
  /** the state's word or badge */
  label: ReactNode;
  /** the state's word, for the row's accessible action */
  text: string;
  count: number;
}

export interface CountTableProps {
  /** the table's accessible name and its first column's heading ("Workflow", "Quality state") */
  title: string;
  /** what is counted, as the figure column's heading ("Periods", "Product parts") */
  countHeader: string;
  rows: readonly CountTableRow[];
  /** test id of each count cell (its `data-key` and `data-count` are the row's) */
  testId: string;
  /** a non-zero row opens its periods; absent, the rows lead nowhere (no list of their own) */
  onOpen?: (key: string) => void;
  /** the row's action words, e.g. "List the 37 periods: Draft" */
  rowLabel?: (row: CountTableRow) => string;
  /** what an empty count list says instead of the generic "No data" (the server sent no state) */
  emptyText?: string;
}

/**
 * The server's counts per state on the global table (owner 13 Dec 2026): the state, then its count, one value per cell;
 * zeros stay listed (each state is a fact), and only a non-zero row of a state with a list opens it, the whole row.
 */
export function CountTable({ title, countHeader, rows, testId, onOpen, rowLabel, emptyText = 'Nothing counted.' }: CountTableProps) {
  const { number } = useNumberFormat();
  const columns: Array<DataTableColumn<CountTableRow>> = [
    { id: 'state', header: title, cell: (row) => row.label },
    {
      id: 'count',
      header: countHeader,
      align: 'right',
      nowrap: true,
      cell: (row) => (
        <span data-testid={testId} data-key={row.key} data-count={row.count}>
          {number(row.count)}
        </span>
      ),
    },
  ];
  return (
    <DataTable
      caption={title}
      columns={columns}
      rows={rows}
      getRowKey={(row) => row.key}
      pager="none"
      density="compact"
      empty={{ text: emptyText }}
      onRowClick={onOpen ? (row) => onOpen(row.key) : undefined}
      canActivateRow={onOpen ? (row) => row.count > 0 : undefined}
      rowLabel={rowLabel}
    />
  );
}
