import { Link, useNavigate } from 'react-router-dom';
import type { CurrencyValueView } from '@/api/v2/types/period-overview';
import { DataTable, type DataTableColumn } from '@/features/ux-kit/data-table';
import { REPORTING_CURRENCY } from '@/features/ux-kit/format/money-format';
import { plural } from '@/features/ux-kit/format/plural';
import { Quantity } from '@/features/ux-kit/quantity';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { StatusIcon } from '@/lib/icons';
import { useCalendarPreference, type DigitSystem } from '@/lib/dates';
import { breakdownFigure, breakdownNotes, breakdownStatus } from '@/features/valuation-breakdown/breakdown-model';
import { valueFigure } from '../model/display';
import type { ValuationRow } from '../model/valuation-page';

export type ValuationTableKind = 'unit' | 'component';

export interface ValuationTableProps {
  kind: ValuationTableKind;
  rows: readonly ValuationRow[];
  /** the server's total, as the footer with two or more rows (a single row is the total; page 7 ruling 7) */
  total: CurrencyValueView | null;
}

const KIND = {
  unit: { title: 'Unit', noun: ['unit', 'units'], caption: 'Loss value by unit', rowTestId: 'report-value-row', totalTestId: 'report-value-total' },
  component: { title: 'Component', noun: ['component', 'components'], caption: 'Economic impact by component', rowTestId: 'breakdown-row', totalTestId: 'breakdown-total' },
} as const;

/** A unit's figure is "Not valued (reason)" in the cell; an economic part's reasons are its Notes (one value per cell). */
function figureOf(kind: ValuationTableKind, row: Pick<ValuationRow, 'key' | 'value'>, digits: DigitSystem | undefined): string {
  if (kind === 'component') return breakdownFigure(row, digits);
  return row.value ? valueFigure(row.value, digits) : '—';
}

const notesOf = (kind: ValuationTableKind, value: CurrencyValueView | null) => (kind === 'component' ? breakdownNotes(value) : (breakdownStatus(value) ?? ''));

/** A unit's note is the warning badge "partly valued" (owner D16); an economic part's notes stay words with the reasons. */
function NotesCell({ kind, value }: { kind: ValuationTableKind; value: CurrencyValueView | null }) {
  const notes = notesOf(kind, value);
  if (kind === 'component' || notes === '') return <>{notes}</>;
  return (
    <StatusBadge tone="warning" icon={StatusIcon.warning}>
      {notes}
    </StatusBadge>
  );
}

/** The row's name in the plain table text (owner P01: the whole row opens its drill, no link look); the link is the keyboard path. */
function RowName({ row, testId }: { row: ValuationRow; testId: string }) {
  const testProps = { 'data-testid': testId, 'data-key': row.key };
  if (!row.to) return <span {...testProps}>{row.label}</span>;
  return (
    <Link to={row.to} className="rounded-sm text-inherit no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" {...testProps}>
      {row.label}
    </Link>
  );
}

function columnsOf({ kind, rows, total }: ValuationTableProps, digits: DigitSystem | undefined): Array<DataTableColumn<ValuationRow>> {
  const withNotes = rows.some((row) => notesOf(kind, row.value) !== '') || (rows.length > 1 && breakdownStatus(total) !== null);
  return [
    { id: 'name', header: KIND[kind].title, cell: (row) => <RowName row={row} testId={KIND[kind].rowTestId} /> },
    { id: 'value', header: `Value (${REPORTING_CURRENCY})`, align: 'right', nowrap: true, cell: (row) => figureOf(kind, row, digits) },
    ...(kind === 'component'
      ? [{ id: 'quantity', header: 'Quantity', align: 'right' as const, nowrap: true, cell: (row: ValuationRow) => (row.quantities?.length ? row.quantities.map((q) => <Quantity key={q.uom ?? '-'} value={q.quantity} uom={q.uom} />) : '—') }]
      : []),
    ...(withNotes ? [{ id: 'notes', header: 'Notes', cell: (row: ValuationRow) => <NotesCell kind={kind} value={row.value} /> }] : []),
  ];
}

/** The server total under the columns, with the number of rows it covers; nothing is added up here. */
function TotalRow({ kind, total, rows, columnIds }: { kind: ValuationTableKind; total: CurrencyValueView | null; rows: number; columnIds: readonly string[] }) {
  const { digits } = useCalendarPreference();
  const cellOf = (id: string) => {
    if (id === 'name') return `Total (${plural(rows, KIND[kind].noun[0], KIND[kind].noun[1])})`;
    if (id === 'value') return figureOf(kind, { key: 'total', value: total }, digits);
    return id === 'notes' ? (breakdownStatus(total) ?? '') : '';
  };
  return (
    <tr data-testid={KIND[kind].totalTestId}>
      {columnIds.map((id) => (
        <td key={id} className={id === 'value' ? 'whitespace-nowrap px-2 py-1.5 text-right tabular-nums' : 'px-2 py-1.5'}>
          {cellOf(id)}
        </td>
      ))}
    </tr>
  );
}

/**
 * A valuation card's rows on the global table (owner 13 Dec 2026): compact, one value per cell, the US dollar figure under
 * "Value (USD)" (missing reads "Not valued", never 0), Notes only when a row has one; a row with a drill opens it as a
 * whole. The server total is the footer.
 */
export function ValuationTable(props: ValuationTableProps) {
  const navigate = useNavigate();
  const { digits } = useCalendarPreference();
  const columns = columnsOf(props, digits);
  const footer = props.rows.length > 1 ? <TotalRow kind={props.kind} total={props.total} rows={props.rows.length} columnIds={columns.map((column) => column.id)} /> : undefined;
  return (
    <DataTable
      caption={KIND[props.kind].caption}
      columns={columns}
      rows={props.rows}
      getRowKey={(row) => row.key}
      density="compact"
      footer={footer}
      onRowClick={(row) => row.to && navigate(row.to)}
      canActivateRow={(row) => row.to !== null}
      rowsHaveLink
    />
  );
}
