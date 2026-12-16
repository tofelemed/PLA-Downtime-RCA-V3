import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { RcaPortfolioCauseKind, RcaPortfolioRowView } from '@/api/v2/types/rca-portfolio';
import { DataTable } from '@/features/ux-kit/data-table';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { stackedColumns, wideColumns } from './portfolio-columns';
import { CaseSampleDialog } from './portfolio-case-sample';
import { noCodeLabel, portfolioCasesHref } from './portfolio-model';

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
 * table (owner 14–16 Dec 2026): the whole row opens the code's investigations (the cause's name is the keyboard path);
 * the no-code row opens its newest investigations in a dialog (the list cannot filter for "no code"). From 640 px a
 * table that fits its card from 1366 px, below it one stacked cell per row.
 */
export function PortfolioTable({ rows, currency, withMoney, kind }: PortfolioTableProps) {
  const { number } = useNumberFormat();
  const navigate = useNavigate();
  const wide = useMediaQuery('(min-width: 640px)', true);
  const [sampleRow, setSampleRow] = useState<RcaPortfolioRowView | null>(null);
  const context = { number, currency, withMoney, kind, withOverdue: rows.some((row) => row.actions.overdue > 0), onOpenSample: setSampleRow };
  const open = (row: RcaPortfolioRowView) => {
    const href = portfolioCasesHref(row.causeCode?.id ?? null);
    if (href) navigate(href);
    else setSampleRow(row);
  };
  return (
    <>
      <DataTable
        caption="Loss, cause, action and outcome by cause"
        columns={wide ? wideColumns(context) : stackedColumns(context)}
        rows={rows}
        getRowKey={(row) => row.key}
        empty={{ text: 'No investigation was opened in this window.' }}
        density="compact"
        onRowClick={open}
        canActivateRow={(row) => row.causeCode !== null || row.cases.sample.length > 0}
        rowsHaveLink
      />
      <CaseSampleDialog row={sampleRow} title={noCodeLabel(kind)} onClose={() => setSampleRow(null)} />
    </>
  );
}
