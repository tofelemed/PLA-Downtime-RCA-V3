import type { RestatementValuesView, ValueDeltaView } from '@/api/v2/types/restatement';
import { entriesInCurrency } from '@/features/display-currency/money-format';
import { useDisplayCurrency } from '@/features/display-currency/use-display-currency';
import { formatDecimal } from '@/features/ux-kit/format/decimal';
import { DEFAULT_BASIS_LABELS, labelOf } from '@/features/ux-kit/labels';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';

/** The figure alone: its currency is in the row label (UI review 10.15, M2); IRR whole, other currencies 2 decimals. */
function Amount({ value, currency }: { value: string | null; currency: string }) {
  const { digits } = useNumberFormat();
  return <td className="px-2 text-right tabular-nums">{value === null ? '— (not valued)' : formatDecimal(value, currency === 'IRR' ? 0 : 2, digits)}</td>;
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

function ValueRow({ label, row }: { label: string; row: ValueDeltaView }) {
  const changed = row.delta !== null && row.delta !== '0';
  return (
    <tr className={changed ? 'font-medium' : 'text-muted-foreground'} data-testid="restatement-value">
      <th scope="row" className="px-2 text-left font-normal">
        {label}
      </th>
      <Amount value={row.old} currency={row.currency} />
      <Amount value={row.new} currency={row.currency} />
      <Amount value={row.delta} currency={row.currency} />
    </tr>
  );
}

/**
 * The loss value a restatement changes (QA audit P-2), in the display currency: each revision in its own
 * default valuation view, as the server valued it; the change is the server's. A value-only restatement
 * (new policy or rate, quantities unchanged) shows here.
 */
export function RestatementValueRows({ values }: { values: RestatementValuesView | null | undefined }) {
  const { currency } = useDisplayCurrency();
  if (!values || values.currencies.length === 0) return null;
  return (
    <>
      {entriesInCurrency(values.currencies, (row) => row.currency, currency).map((row) => (
        <ValueRow key={row.currency} label={valueLabel(values, row.currency)} row={row} />
      ))}
    </>
  );
}
