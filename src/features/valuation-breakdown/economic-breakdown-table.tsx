import { Link, type To } from 'react-router-dom';
import type { EconomicComponentGroupView, LossValueGroupView } from '@/api/v2/types/period-overview';
import { useDisplayCurrency } from '@/features/display-currency/use-display-currency';
import { DataTable, SplitHeading, type DataTableColumn } from '@/features/ux-kit/data-table';
import { plural } from '@/features/ux-kit/format/plural';
import { LocalizedNumber } from '@/features/ux-kit/localized-number';
import { Quantity } from '@/features/ux-kit/quantity';
import { useCalendarPreference, type DigitSystem } from '@/lib/dates';
import { breakdownFigure, breakdownNotes, breakdownRows, breakdownStatus, shownCurrency, type BreakdownRow } from './breakdown-model';

export interface EconomicBreakdownTableProps {
  components: readonly EconomicComponentGroupView[];
  caption: string;
  /** the server's economic-impact total, as the footer with two or more rows (page 7 ruling 13); the period page passes none */
  total?: LossValueGroupView;
  /** where a part leads (page 7 ruling 12); null = no list of its own, the label stays text */
  rowLink?: (key: string) => To | null;
  /** the valuation view, named beside the currency in the value heading (owner D11-5) */
  viewLabel?: string;
}

interface ColumnOptions {
  currency: string;
  digits: DigitSystem | undefined;
  rowLink?: EconomicBreakdownTableProps['rowLink'];
  viewLabel?: string;
}

function ComponentLabel({ row, to }: { row: BreakdownRow; to: To | null }) {
  const testProps = { 'data-testid': 'breakdown-row', 'data-key': row.key };
  if (!to) return <span {...testProps}>{row.label}</span>;
  return (
    <Link to={to} className="font-medium text-primary underline underline-offset-4" title="Show the records behind this row" {...testProps}>
      {row.label}
    </Link>
  );
}

function columnsOf({ currency, digits, rowLink, viewLabel }: ColumnOptions): Array<DataTableColumn<BreakdownRow>> {
  return [
    { id: 'component', header: 'Component', cell: (row) => <ComponentLabel row={row} to={rowLink?.(row.key) ?? null} /> },
    {
      id: 'value',
      // two lines with the same words, so the heading never takes the card's width at 390 px (UI review 7.1)
      header: <SplitHeading lines={[`Value (${currency})`]} whole={viewLabel} />,
      headerLabel: `Value (${currency})${viewLabel ? ` · ${viewLabel}` : ''}`,
      align: 'right',
      nowrap: true,
      cell: (row) => <LocalizedNumber text={breakdownFigure(row, digits)} />,
    },
    {
      id: 'quantity',
      header: 'Quantity',
      align: 'right',
      nowrap: true,
      cell: (row) => (row.quantities.length === 0 ? '—' : row.quantities.map((q) => <Quantity key={q.uom ?? '-'} value={q.quantity} uom={q.uom} />)),
    },
    { id: 'status', header: 'Notes', cell: (row) => <span className="text-xs text-muted-foreground">{breakdownNotes(row.value)}</span> },
  ];
}

/** The server total under the columns, on every page: the figure, an empty Quantity and the total's flags in Notes. */
function TotalRow({ total, currency, parts, digits }: { total: LossValueGroupView; currency: string; parts: number; digits: DigitSystem | undefined }) {
  const value = total.currencies.find((entry) => entry.currency === currency) ?? null;
  return (
    <tr data-testid="breakdown-total">
      <td className="px-2 py-1.5">Total ({plural(parts, 'component', 'components')})</td>
      <td className="whitespace-nowrap px-2 py-1.5 text-right tabular-nums">
        <LocalizedNumber text={breakdownFigure({ key: total.key, value }, digits)} />
      </td>
      <td className="px-2 py-1.5" />
      <td className="px-2 py-1.5 text-xs font-normal text-muted-foreground">{breakdownStatus(value)}</td>
    </tr>
  );
}

/**
 * VA-04: the economic view broken down by component as the server summed it (approved revisions, else the open draft),
 * in the display currency (US dollars while the switch is hidden), the figure alone under a heading that names it.
 * Nothing is added up here: the total is the server's, shown only when there are two or more parts (page 7 ruling 7).
 */
export function EconomicBreakdownTable({ components, caption, total, rowLink, viewLabel }: EconomicBreakdownTableProps) {
  const display = useDisplayCurrency().currency;
  const { digits } = useCalendarPreference();
  const currency = shownCurrency(components, display);
  if (components.length === 0) return <p className="text-sm text-muted-foreground">No economic value to break down for these periods.</p>;
  const footer = total && components.length > 1 ? <TotalRow total={total} currency={currency} parts={components.length} digits={digits} /> : undefined;
  return (
    <DataTable
      caption={caption}
      columns={columnsOf({ currency, digits, rowLink, viewLabel })}
      rows={breakdownRows(components, currency)}
      getRowKey={(row) => row.key}
      density="compact"
      footer={footer}
    />
  );
}
