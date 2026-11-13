import type { DeltaFigureView, TotalsDeltaView } from '@/api/v2/types/restatement';
import { formatDecimal } from '@/features/ux-kit/format/decimal';
import { useCalendarPreference } from '@/lib/dates';
import { isBlankFigure } from '../model/restatement-rows';
import { RESTATEMENT_FIGURE_LABELS } from '../model/restatement-labels';
import { DELTA_CELL, DELTA_NAME, DELTA_ROW, type DeltaColumns } from './delta-table-layout';

function Cell({ value, label }: { value: string | null; label: string }) {
  const { digits } = useCalendarPreference();
  return (
    <td className={DELTA_CELL} data-label={label}>
      {value === null ? '—' : formatDecimal(value, 2, digits)}
    </td>
  );
}

export interface DeltaRowProps {
  label: string;
  figure: DeltaFigureView;
  uom: string | null;
  columns: DeltaColumns;
}

/** One figure: its name with the unit, the approved and the new value and the change (server figures). */
export function DeltaRow({ label, figure, uom, columns }: DeltaRowProps) {
  const changed = figure.delta !== null && figure.delta !== '0';
  return (
    <tr className={`${DELTA_ROW} ${changed ? 'font-medium' : 'text-muted-foreground'}`}>
      <th scope="row" className={DELTA_NAME}>
        {label}
        {uom ? ` (${uom})` : ''}
      </th>
      <Cell value={figure.old} label={columns[0]} />
      <Cell value={figure.new} label={columns[1]} />
      <Cell value={figure.delta} label={columns[2]} />
    </tr>
  );
}

/** The totals or actuals figures that have a value in either revision; the blank ones are named under the table. */
export function TotalsRows({ rows, columns }: { rows: readonly TotalsDeltaView[]; columns: DeltaColumns }) {
  return (
    <>
      {rows.flatMap((t) =>
        Object.entries(t.figures)
          .filter(([, figure]) => !isBlankFigure(figure))
          .map(([key, figure]) => <DeltaRow key={`${t.uom}-${key}`} label={RESTATEMENT_FIGURE_LABELS[key] ?? key} figure={figure} uom={t.uom} columns={columns} />),
      )}
    </>
  );
}
