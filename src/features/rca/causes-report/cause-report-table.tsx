import type { RcaCauseReportItemView } from '@/api/v2/types/rca-cause-report';
import { useDisplayCurrency } from '@/features/display-currency/use-display-currency';
import { DataTable, StackedCell, unitHeading, type DataTableColumn } from '@/features/ux-kit/data-table';
import { plural } from '@/features/ux-kit/format/plural';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { CasesLink, CauseCell, LossCell } from './cause-report-cells';

interface ColumnContext {
  number: (value: number) => string;
  currency: string;
  withMoney: boolean;
}

/**
 * From 640 px (ruling 22.4): # (the position in the server's order) · Cause · Investigations (the drill) · Causes
 * recorded · Approved loss with the currency in the heading (money roles). Seven columns became five; nothing removed.
 */
function wideColumns({ number, currency, withMoney }: ColumnContext): Array<DataTableColumn<RcaCauseReportItemView>> {
  const columns: Array<DataTableColumn<RcaCauseReportItemView>> = [
    { id: 'rank', header: '#', align: 'right', cell: (_, index) => number(index + 1) },
    { id: 'cause', header: 'Cause', cell: (item) => <CauseCell item={item} /> },
    { id: 'cases', header: 'Investigations', align: 'right', cell: (item) => <CasesLink item={item} text={number(item.cases)} /> },
    { id: 'causes', header: 'Causes recorded', align: 'right', cell: (item) => number(item.causes) },
  ];
  if (!withMoney) return columns;
  return [...columns, { id: 'loss', ...unitHeading('Approved loss', currency), align: 'right', cell: (item) => <LossCell item={item} currency={currency} /> }];
}

/**
 * Below 640 px each cause is stacked lines (rulings S11, 22.11): "#1 · CODE · Name" (and "Retired"); "2 investigations"
 * (the drill) · "3 causes recorded"; "Approved loss 1,500.50 USD" for money roles.
 */
function stackedColumns({ number, currency, withMoney }: ColumnContext): Array<DataTableColumn<RcaCauseReportItemView>> {
  return [
    {
      id: 'cause',
      header: 'Cause',
      cell: (item, index) => (
        <StackedCell
          testId="cause-report-stacked"
          lines={[
            { parts: [`#${number(index + 1)}`, <CauseCell key="cause" item={item} />], tone: 'strong' },
            { parts: [<CasesLink key="cases" item={item} text={plural(item.cases, 'investigation', 'investigations')} />, plural(item.causes, 'cause recorded', 'causes recorded')], tone: 'muted', keepWhole: true },
            { parts: withMoney ? [<span key="loss">Approved loss <LossCell item={item} currency={currency} withCurrency /></span>] : [], tone: 'muted' },
          ]}
        />
      ),
    },
  ];
}

export interface CauseReportTableProps {
  items: RcaCauseReportItemView[];
  /** false for a role without the money capability (the server leaves the amounts out) */
  withMoney: boolean;
}

/** The server's ranked causes as they come; nothing is summed or re-sorted in the browser, and no total row. */
export function CauseReportTable({ items, withMoney }: CauseReportTableProps) {
  const { number } = useNumberFormat();
  const { currency } = useDisplayCurrency();
  const wide = useMediaQuery('(min-width: 640px)', true);
  const context = { number, currency, withMoney };
  return (
    <DataTable
      caption="Recurring causes"
      columns={wide ? wideColumns(context) : stackedColumns(context)}
      scrollable
      rows={items}
      getRowKey={(item) => item.causeCodeId}
      empty={{ text: 'No investigation names a cause code of the library yet.' }}
      density="compact"
    />
  );
}
