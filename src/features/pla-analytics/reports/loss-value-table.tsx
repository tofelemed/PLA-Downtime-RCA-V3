import { Link, type To } from 'react-router-dom';
import type { CurrencyValueView, LossValueReportView } from '@/api/v2/types/period-overview';
import { DataTable, SplitHeading, type DataTableColumn } from '@/features/ux-kit/data-table';
import { plural } from '@/features/ux-kit/format/plural';
import { LocalizedNumber } from '@/features/ux-kit/localized-number';
import { ValueFlags } from '../components/value-flags';
import { valueFigure } from '../model/display';
import { rankedByValue } from '../model/valuation-card';
import { LINK_CLASS } from '@/features/ux-kit/link-class';
import { cn } from '@/lib/utils';

type ValueRow = LossValueReportView['groups'][number];

export interface LossValueTableProps {
  report: Pick<LossValueReportView, 'groups' | 'total'>;
  /** the shown currencies: US dollars only (owner decision 9; nothing is converted) */
  currencies: readonly string[];
  unitName: (id: string) => string;
  /** a unit row's drill (Loss valuation, ruling 11); none on Reports, where the name stays text */
  unitLink?: (key: string) => To | null;
  /** the valuation view, named after the currency in the heading (D11-5) */
  viewLabel?: string;
}

function UnitName({ row, name, to }: { row: ValueRow; name: string; to: To | null }) {
  const testProps = { 'data-testid': 'report-value-row', 'data-key': row.key };
  if (!to) return <span {...testProps}>{name}</span>;
  return (
    <Link to={to} className={cn(LINK_CLASS, 'font-medium')} title="Show the records behind this row" {...testProps}>
      {name}
    </Link>
  );
}

/** A value in one currency: the figure (or "Not valued (reason)") and its flags; "—" when the server has no entry in it. */
function ValueCell({ value }: { value: CurrencyValueView | undefined }) {
  if (!value) return <>—</>;
  return (
    <>
      <LocalizedNumber text={valueFigure(value)} />
      <ValueFlags status={value.status} />
    </>
  );
}

const entryOf = (row: ValueRow, currency: string) => row.currencies.find((entry) => entry.currency === currency);

function columnsOf({ currencies, unitName, unitLink, viewLabel }: Omit<LossValueTableProps, 'report'>): Array<DataTableColumn<ValueRow>> {
  return [
    { id: 'unit', header: 'Unit', cell: (row) => <UnitName row={row} name={unitName(row.key)} to={unitLink?.(row.key) ?? null} /> },
    ...currencies.map<DataTableColumn<ValueRow>>((currency) => ({
      id: currency,
      // two lines with the same words, so the heading never takes the card's width at 390 px (UI review 7.1)
      header: <SplitHeading lines={[`Value (${currency})`]} whole={viewLabel} />,
      headerLabel: `Value (${currency})${viewLabel ? ` · ${viewLabel}` : ''}`,
      align: 'right',
      nowrap: true,
      cell: (row) => <ValueCell value={entryOf(row, currency)} />,
    })),
  ];
}

/** The server total under the value columns, with the number of units it covers, on every pager page (rulings 6, 8). */
function TotalRow({ total, currencies, units }: { total: ValueRow; currencies: readonly string[]; units: number }) {
  return (
    <tr data-testid="report-value-total">
      <td className="px-2 py-1.5">Total ({plural(units, 'unit', 'units')})</td>
      {currencies.map((currency) => (
        <td key={currency} className="whitespace-nowrap px-2 py-1.5 text-right tabular-nums">
          <ValueCell value={entryOf(total, currency)} />
        </td>
      ))}
    </tr>
  );
}

/**
 * Loss value by unit, largest first: one column per shown currency, the figure alone under "Value (USD)", the loss tree's
 * flags, and the server total as the footer — only with two or more rows, since a single row is the total (page 7 ruling 7).
 */
export function LossValueTable({ report, ...columns }: LossValueTableProps) {
  const footer = report.groups.length > 1 ? <TotalRow total={report.total} currencies={columns.currencies} units={report.groups.length} /> : undefined;
  // largest first (UI review 7.6); a readable width keeps the figure near its name (7.5)
  const rows = rankedByValue(report.groups, columns.currencies[0]);
  return <DataTable caption="Loss value by unit" columns={columnsOf(columns)} rows={rows} getRowKey={(row) => row.key} density="compact" footer={footer} className="max-w-3xl" />;
}
