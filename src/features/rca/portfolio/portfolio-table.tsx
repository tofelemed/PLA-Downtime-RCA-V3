import type { ReactNode } from 'react';
import type { RcaPortfolioCauseKind, RcaPortfolioRowView } from '@/api/v2/types/rca-portfolio';
import { DataTable, StackedCell, unitHeading, type DataTableColumn } from '@/features/ux-kit/data-table';
import { plural } from '@/features/ux-kit/format/plural';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { CaseSample } from './portfolio-case-sample';
import { ActionsCell, CasesCell, CasesCount, CauseCell, OverdueBadge, StatusCounts } from './portfolio-cells';
import { actionParts, NO_COUNTS, verdictParts } from './portfolio-model';
import { ApprovedLossCell, ClaimedCell, RealizedCell, VerdictsCell } from './portfolio-outcome-cells';

interface ColumnContext {
  number: (value: number) => string;
  currency: string;
  withMoney: boolean;
  kind: RcaPortfolioCauseKind;
}

type Column = DataTableColumn<RcaPortfolioRowView>;

/**
 * From 640 px (ruling 23.3): # · Cause · Investigations (the drill) · Approved loss · Actions · Effectiveness · Claimed
 * avoided · Realised difference, the chain cause → loss → action → outcome; the money headings carry the currency.
 */
function wideColumns({ number, currency, withMoney, kind }: ColumnContext): Column[] {
  const money = (column: Column) => (withMoney ? [column] : []);
  return [
    // the position in the server's order, not a client ranking
    { id: 'rank', header: '#', align: 'right', cell: (_, index) => number(index + 1) },
    { id: 'cause', header: 'Cause', cell: (row) => <CauseCell row={row} kind={kind} /> },
    { id: 'cases', header: 'Investigations', cell: (row) => <CasesCell row={row} /> },
    ...money({ id: 'approved', ...unitHeading('Approved loss', currency), align: 'right', cell: (row) => <ApprovedLossCell row={row} currency={currency} /> }),
    { id: 'actions', header: 'Actions', cell: (row) => <ActionsCell row={row} /> },
    { id: 'verdicts', header: 'Effectiveness', cell: (row) => <VerdictsCell row={row} /> },
    ...money({ id: 'claimed', ...unitHeading('Claimed avoided', currency), align: 'right', cell: (row) => <ClaimedCell row={row} currency={currency} /> }),
    { id: 'realized', header: 'Realised difference', align: 'right', cell: (row) => <RealizedCell row={row} /> },
  ];
}

/** A line of counts reads "None" when every count is zero (screenshot check F2). */
const orNone = (parts: string[]) => (parts.length > 0 ? parts : [NO_COUNTS]);

/** "4 actions · 2 open · 1 done", zeros left out; "None" for a row with no action (F2). */
function actionsLine(actions: RcaPortfolioRowView['actions'], number: (value: number) => string): string[] {
  const parts = actionParts(actions, number);
  return actions.total === 0 && parts.length === 0 ? [NO_COUNTS] : [plural(actions.total, 'action', 'actions'), ...parts];
}

/** The phone lines of one row in decision order (ruling 23.13); money lines only for money roles. */
function stackedLines(row: RcaPortfolioRowView, index: number, { number, currency, withMoney, kind }: ColumnContext) {
  const moneyLine = (key: string, label: string, cell: ReactNode) => ({ parts: withMoney ? [<span key={key}>{label} {cell}</span>] : [], tone: 'muted' as const });
  return [
    { parts: [`#${number(index + 1)}`, <CauseCell key="cause" row={row} kind={kind} />], tone: 'strong' as const },
    { parts: [<CasesCount key="count" row={row} />, <StatusCounts key="statuses" row={row} />] },
    { parts: row.cases.sample.length > 0 ? [<CaseSample key="sample" row={row} />] : [] },
    moneyLine('approved', 'Approved loss', <ApprovedLossCell row={row} currency={currency} withCurrency />),
    { parts: actionsLine(row.actions, number), badge: <OverdueBadge overdue={row.actions.overdue} />, tone: 'muted' as const },
    { parts: orNone(verdictParts(row.effectiveness, number)), tone: 'muted' as const },
    moneyLine('claimed', 'Claimed', <ClaimedCell row={row} currency={currency} withCurrency />),
    { parts: [<span key="realized">Realised <RealizedCell row={row} /></span>], tone: 'muted' as const },
  ];
}

/** Below 640 px each cause is stacked lines (rulings S11, 23.13), every fact of the wide row kept. */
function stackedColumns(context: ColumnContext): Column[] {
  return [{ id: 'cause', header: 'Cause', cell: (row, index) => <StackedCell testId="portfolio-stacked" lines={stackedLines(row, index, context)} /> }];
}

export interface PortfolioTableProps {
  rows: RcaPortfolioRowView[];
  currency: string;
  /** false for a role without the money capability (the server leaves the amounts out) */
  withMoney: boolean;
  /** the band's cause kind: names the no-code row */
  kind: RcaPortfolioCauseKind;
}

/** The server's rows as they come; nothing is summed, netted or re-sorted in the browser, and no total row. */
export function PortfolioTable({ rows, currency, withMoney, kind }: PortfolioTableProps) {
  const { number } = useNumberFormat();
  const wide = useMediaQuery('(min-width: 640px)', true);
  const context = { number, currency, withMoney, kind };
  return (
    <DataTable
      caption="Loss, cause, action and outcome by cause"
      columns={wide ? wideColumns(context) : stackedColumns(context)}
      scrollable
      rows={rows}
      getRowKey={(row) => row.key}
      empty={{ text: 'No investigation was opened in this window.' }}
      density="compact"
    />
  );
}
