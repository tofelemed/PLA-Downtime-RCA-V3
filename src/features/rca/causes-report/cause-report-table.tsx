import { useNavigate } from 'react-router-dom';
import type { RcaCauseReportItemView } from '@/api/v2/types/rca-cause-report';
import { DataTable, StackedCell, unitHeading, type DataTableColumn } from '@/features/ux-kit/data-table';
import { REPORTING_CURRENCY } from '@/features/ux-kit/format/money-format';
import { plural } from '@/features/ux-kit/format/plural';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { CauseCell, CauseLink, LossCell, RetiredBadge } from './cause-report-cells';
import { causeCasesHref } from './cause-report-model';

type Column = DataTableColumn<RcaCauseReportItemView>;

interface ColumnContext {
  number: (value: number) => string;
  withMoney: boolean;
}

/**
 * From 640 px (owner 14 Dec 2026, the shared table): # (the position in the server's order) · Code · Cause (the name and
 * a neutral "Retired") · Investigations · Causes recorded · Approved loss with the currency in the heading (money roles).
 */
function wideColumns({ number, withMoney }: ColumnContext): Column[] {
  const columns: Column[] = [
    { id: 'rank', header: '#', align: 'right', cell: (_, index) => number(index + 1) },
    { id: 'code', header: 'Code', nowrap: true, cell: (item) => item.code },
    { id: 'cause', header: 'Cause', cell: (item) => <CauseCell item={item} /> },
    { id: 'cases', header: 'Investigations', align: 'right', cell: (item) => number(item.cases) },
    { id: 'causes', header: 'Causes recorded', align: 'right', cell: (item) => number(item.causes) },
  ];
  if (!withMoney) return columns;
  return [...columns, { id: 'loss', ...unitHeading('Approved loss', REPORTING_CURRENCY), align: 'right', nowrap: true, cell: (item) => <LossCell item={item} /> }];
}

/**
 * Below 640 px each cause is stacked lines (rulings S11, 22.11): "#1 · CODE · Name" (and "Retired"); "2 investigations ·
 * 3 causes recorded"; "Approved loss 1,501 USD" for money roles. Every fact of the wide row is kept.
 */
function stackedColumns({ number, withMoney }: ColumnContext): Column[] {
  return [
    {
      id: 'cause',
      header: 'Cause',
      cell: (item, index) => (
        <StackedCell
          testId="cause-report-stacked"
          lines={[
            { parts: [`#${number(index + 1)}`, item.code, <CauseLink key="cause" item={item} />], tone: 'strong', badge: <RetiredBadge item={item} /> },
            { parts: [plural(item.cases, 'investigation', 'investigations'), plural(item.causes, 'cause recorded', 'causes recorded')], tone: 'muted', keepWhole: true },
            { parts: withMoney ? [<span key="loss">Approved loss <LossCell item={item} withCurrency /></span>] : [], tone: 'muted' },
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

/**
 * The server's ranked causes as they come; nothing is summed or re-sorted in the browser, and no total row. The shared
 * table (owner 14 Dec 2026): the whole row opens the investigations naming the code, the cause's name being the keyboard
 * path.
 */
export function CauseReportTable({ items, withMoney }: CauseReportTableProps) {
  const { number } = useNumberFormat();
  const navigate = useNavigate();
  const wide = useMediaQuery('(min-width: 640px)', true);
  const context = { number, withMoney };
  return (
    <DataTable
      caption="Recurring causes"
      columns={wide ? wideColumns(context) : stackedColumns(context)}
      scrollable
      rows={items}
      getRowKey={(item) => item.causeCodeId}
      empty={{ text: 'No investigation names a cause code of the library yet.' }}
      density="compact"
      onRowClick={(item) => navigate(causeCasesHref(item.causeCodeId))}
      rowsHaveLink
    />
  );
}
