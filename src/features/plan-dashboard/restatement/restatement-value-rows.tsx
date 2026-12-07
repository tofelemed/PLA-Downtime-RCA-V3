import type { RestatementValuesView, ValueDeltaView } from '@/api/v2/types/restatement';
import { USD_DIGITS, usdEntries } from '@/features/ux-kit/format/money-format';
import { formatDecimal } from '@/features/ux-kit/format/decimal';
import { DEFAULT_BASIS_LABELS, labelOf } from '@/features/ux-kit/labels';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { DELTA_CELL, DELTA_NAME, DELTA_ROW, type DeltaColumns } from './delta-table-layout';

/** The figure alone: its currency is in the row label (UI review 10.15, M2); US dollars with 2 decimals. */
function Amount({ value, label }: { value: string | null; label: string }) {
  const { digits } = useNumberFormat();
  return (
    <td className={DELTA_CELL} data-label={label}>
      {value === null ? '— (not valued)' : formatDecimal(value, USD_DIGITS, digits)}
    </td>
  );
}

/** A view's name in lower case mid-phrase ("contribution margin", UI review 10.16). */
const viewName = (view: string | null) => {
  if (!view) return 'not valued';
  const label = labelOf(DEFAULT_BASIS_LABELS, view);
  return label.charAt(0).toLowerCase() + label.slice(1);
};

/** "Loss value, contribution margin (USD)": one view, or both when the restatement moved the period to another default view. */
function valueLabel(values: RestatementValuesView, currency: string): string {
  const views = values.viewChanged ? `${viewName(values.oldView)} → ${viewName(values.newView)}` : viewName(values.newView);
  return `Loss value, ${views} (${currency})`;
}

function ValueRow({ label, row, columns }: { label: string; row: ValueDeltaView; columns: DeltaColumns }) {
  const changed = row.delta !== null && row.delta !== '0';
  return (
    <tr className={`${DELTA_ROW} ${changed ? 'font-medium' : 'text-muted-foreground'}`} data-testid="restatement-value">
      <th scope="row" className={DELTA_NAME}>
        {label}
      </th>
      <Amount value={row.old} label={columns[0]} />
      <Amount value={row.new} label={columns[1]} />
      <Amount value={row.delta} label={columns[2]} />
    </tr>
  );
}

/**
 * The loss value a restatement changes (QA audit P-2), in US dollars: each revision in its own
 * default valuation view, as the server valued it; the change is the server's. A value-only restatement
 * (new policy or rate, quantities unchanged) shows here.
 */
export function RestatementValueRows({ values, columns }: { values: RestatementValuesView | null | undefined; columns: DeltaColumns }) {
  if (!values || values.currencies.length === 0) return null;
  return (
    <>
      {usdEntries(values.currencies, (row) => row.currency).map((row) => (
        <ValueRow key={row.currency} label={valueLabel(values, row.currency)} row={row} columns={columns} />
      ))}
    </>
  );
}
