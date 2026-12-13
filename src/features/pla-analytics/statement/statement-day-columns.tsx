import type { LossStatementRowView } from '@/api/v2/types/loss-statement';
import { sharedValueOf, type DataTableColumn } from '@/features/ux-kit/data-table';
import { STATEMENT_COLUMNS } from '../model/statement-page';
import { RevisionBadge } from './revision-badge';
import { StatementFigure } from './statement-figure';

type Row = LossStatementRowView;

/** The period's grain as its row says it: "Day", or the shift's name. */
export const shiftText = (row: Row): string => (row.grain === 'day' ? 'Day' : (row.shiftName ?? 'Shift'));

export interface DayTableShape {
  /** every day has one row: the date is a column, no day headings */
  dateColumn: boolean;
  unitColumn: boolean;
  shiftColumn: boolean;
  revisionColumn: boolean;
}

/**
 * Which columns the rows need (owner page rules: no constant columns, one value per cell): the unit and the shift
 * only when the rows differ in them, the date as a column when no day has two rows (else a heading over its rows).
 */
export function dayTableShape(rows: readonly Row[], options: { oneUnit: boolean; allApproved: boolean }): DayTableShape {
  const dateColumn = new Set(rows.map((row) => row.localDate)).size === rows.length;
  const unitColumn = !options.oneUnit && sharedValueOf(rows, (row) => row.unitId) === undefined;
  const shiftDiffers = sharedValueOf(rows, shiftText) === undefined;
  return { dateColumn, unitColumn, shiftColumn: shiftDiffers || (!dateColumn && !unitColumn), revisionColumn: !options.allApproved };
}

export interface DayColumnsOptions {
  shape: DayTableShape;
  /** the units report in different units of measure: each figure carries its own */
  mixedUnits: boolean;
  dateText: (isoDate: string) => string;
  /** the figures to show, in statement order; all ten by default (the Recent days card shows five) */
  figures?: typeof STATEMENT_COLUMNS;
}

function figureColumns(figures: typeof STATEMENT_COLUMNS, mixedUnits: boolean): Array<DataTableColumn<Row>> {
  return figures.map(({ key, header }) => ({
    id: key,
    header,
    align: 'right' as const,
    cell: (row: Row) => {
      const value = row.statement ? (row.statement[key] as string | null) : null;
      return (
        <span data-testid={`statement-cell-${key}`} data-value={value ?? ''}>
          <StatementFigure value={value} negative={key === 'recovery'} uom={mixedUnits ? row.statement?.uom : null} />
        </span>
      );
    },
  }));
}

/** The Per day table's columns: who and when (date, unit, shift, revision, each when needed), then the figures. */
export function statementDayColumns({ shape, mixedUnits, dateText, figures = STATEMENT_COLUMNS }: DayColumnsOptions): Array<DataTableColumn<Row>> {
  const lead: Array<DataTableColumn<Row> | false> = [
    shape.dateColumn && { id: 'date', header: 'Day', nowrap: true, cell: (row) => dateText(row.localDate) },
    shape.unitColumn && { id: 'unit', header: 'Unit', nowrap: true, cell: (row) => row.unitName ?? 'Unit' },
    shape.shiftColumn && { id: 'shift', header: 'Shift', nowrap: true, cell: shiftText },
    shape.revisionColumn && { id: 'revision', header: 'Revision', cell: (row) => <RevisionBadge state={row.revisionState} /> },
  ];
  return [...lead.filter((column): column is DataTableColumn<Row> => column !== false), ...figureColumns(figures, mixedUnits)];
}
