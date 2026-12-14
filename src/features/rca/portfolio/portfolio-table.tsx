import { useNavigate } from 'react-router-dom';
import type { RcaPortfolioCauseKind, RcaPortfolioRowView } from '@/api/v2/types/rca-portfolio';
import { DataTable } from '@/features/ux-kit/data-table';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { stackedColumns, wideColumns } from './portfolio-columns';
import { portfolioCasesHref } from './portfolio-model';

export interface PortfolioTableProps {
  rows: RcaPortfolioRowView[];
  currency: string;
  /** false for a role without the money capability (the server leaves the amounts out) */
  withMoney: boolean;
  /** the chosen cause kind: names the no-code row */
  kind: RcaPortfolioCauseKind;
}

/**
 * The server's rows as they come; nothing is summed, netted or re-sorted in the browser, and no total row. The shared
 * table (owner 14 Dec 2026): the whole row opens the code's investigations (the cause's name is the keyboard path); the
 * no-code row opens nothing (the list cannot filter for "no code"). From 640 px a table that scrolls inside its own box,
 * below it one stacked cell per row.
 */
export function PortfolioTable({ rows, currency, withMoney, kind }: PortfolioTableProps) {
  const { number } = useNumberFormat();
  const navigate = useNavigate();
  const wide = useMediaQuery('(min-width: 640px)', true);
  const context = { number, currency, withMoney, kind, withOverdue: rows.some((row) => row.actions.overdue > 0) };
  const hrefOf = (row: RcaPortfolioRowView) => portfolioCasesHref(row.causeCode?.id ?? null);
  return (
    <DataTable
      caption="Loss, cause, action and outcome by cause"
      columns={wide ? wideColumns(context) : stackedColumns(context)}
      scrollable
      rows={rows}
      getRowKey={(row) => row.key}
      empty={{ text: 'No investigation was opened in this window.' }}
      density="compact"
      onRowClick={(row) => {
        const href = hrefOf(row);
        if (href) navigate(href);
      }}
      canActivateRow={(row) => hrefOf(row) !== null}
      rowsHaveLink
    />
  );
}
