import type { ReactNode } from 'react';
import type { RcaPortfolioCauseKind, RcaPortfolioRowView } from '@/api/v2/types/rca-portfolio';
import { StackedCell, type DataTableColumn } from '@/features/ux-kit/data-table';
import { plural } from '@/features/ux-kit/format/plural';
import { twoLineHeading } from '../components/two-line-heading';
import { ActionsCell, CasesCount, CauseCell, CodeCell, OverdueBadge, StatusCell, StatusCounts } from './portfolio-cells';
import { actionParts, NO_COUNTS, verdictParts } from './portfolio-model';
import { ApprovedLossCell, ClaimedCell, RealizedCell, VerdictsCell } from './portfolio-outcome-cells';

/** What the cells need: the plant's number format, the currency, the money gate and the chosen cause kind. */
export interface PortfolioColumnContext {
  number: (value: number) => string;
  currency: string;
  /** `canViewMoney`: without it no money column (the server leaves the amounts out) */
  withMoney: boolean;
  /** the chosen cause kind: names the no-code row */
  kind: RcaPortfolioCauseKind;
  /** some row has an overdue action: without one the Overdue column would be empty on every row (no constant columns) */
  withOverdue: boolean;
  /** the no-code row's drill: its newest investigations in a dialog */
  onOpenSample: (row: RcaPortfolioRowView) => void;
}

type Column = DataTableColumn<RcaPortfolioRowView>;

/** The case side: which code, how many investigations, their status (one value, the breakdown on hover). */
function causeColumns({ number, kind, onOpenSample }: PortfolioColumnContext): Column[] {
  return [
    // the position in the server's order, not a client ranking
    { id: 'rank', header: '#', align: 'right', cell: (_, index) => number(index + 1) },
    { id: 'code', header: 'Code', nowrap: true, cell: (row) => <CodeCell row={row} /> },
    { id: 'cause', header: 'Cause', nowrap: true, cell: (row) => <CauseCell row={row} kind={kind} cut onOpenSample={() => onOpenSample(row)} /> },
    { id: 'cases', header: 'Investigations', align: 'right', cell: (row) => <CasesCount row={row} /> },
    { id: 'statuses', header: 'Status', nowrap: true, cell: (row) => <StatusCell row={row} /> },
  ];
}

/**
 * From 640 px (owner 14–16 Dec 2026, the shared table): # · Code · Cause · Investigations · Status · Approved loss ·
 * Actions · Overdue · Effectiveness · Claimed avoided · Realized difference — the chain cause → loss → action → outcome,
 * one value per cell on one line (Overdue only when an action is overdue), fitting the card from 1366 px; the newest
 * investigations sit on the row's drill. The money headings carry the currency and are left out without money.
 */
export function wideColumns(context: PortfolioColumnContext): Column[] {
  const { currency, withMoney, withOverdue } = context;
  const money = (column: Column) => (withMoney ? [column] : []);
  const overdue: Column[] = withOverdue ? [{ id: 'overdue', header: 'Overdue', nowrap: true, cell: (row) => <OverdueBadge overdue={row.actions.overdue} compact /> }] : [];
  return [
    ...causeColumns(context),
    ...money({ id: 'approved', ...twoLineHeading('Approved', 'loss', currency), align: 'right', cell: (row) => <ApprovedLossCell row={row} currency={currency} compact /> }),
    { id: 'actions', header: 'Actions', nowrap: true, cell: (row) => <ActionsCell row={row} /> },
    ...overdue,
    { id: 'verdicts', header: 'Effectiveness', nowrap: true, cell: (row) => <VerdictsCell row={row} /> },
    ...money({ id: 'claimed', ...twoLineHeading('Claimed', 'avoided', currency), align: 'right', cell: (row) => <ClaimedCell row={row} currency={currency} /> }),
    { id: 'realized', ...twoLineHeading('Realized', 'difference'), align: 'right', cell: (row) => <RealizedCell row={row} /> },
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
function stackedLines(row: RcaPortfolioRowView, index: number, { number, currency, withMoney, kind, onOpenSample }: PortfolioColumnContext) {
  const moneyLine = (key: string, label: string, cell: ReactNode) => ({ parts: withMoney ? [<span key={key}>{label} {cell}</span>] : [], tone: 'muted' as const });
  const code = row.causeCode ? [row.causeCode.code] : [];
  return [
    { parts: [`#${number(index + 1)}`, ...code, <CauseCell key="cause" row={row} kind={kind} onOpenSample={() => onOpenSample(row)} />], tone: 'strong' as const },
    { parts: [plural(row.cases.total, 'investigation', 'investigations'), <StatusCounts key="statuses" row={row} />] },
    moneyLine('approved', 'Approved loss', <ApprovedLossCell row={row} currency={currency} withCurrency />),
    { parts: actionsLine(row.actions, number), badge: <OverdueBadge overdue={row.actions.overdue} />, tone: 'muted' as const },
    { parts: orNone(verdictParts(row.effectiveness, number)), tone: 'muted' as const },
    moneyLine('claimed', 'Claimed', <ClaimedCell row={row} currency={currency} withCurrency />),
    { parts: [<span key="realized">Realized <RealizedCell row={row} /></span>], tone: 'muted' as const },
  ];
}

/** Below 640 px each cause is stacked lines (rulings S11, 23.13), every fact of the wide row kept; the newest investigations on the drill. */
export function stackedColumns(context: PortfolioColumnContext): Column[] {
  return [{ id: 'cause', header: 'Cause', cell: (row, index) => <StackedCell testId="portfolio-stacked" lines={stackedLines(row, index, context)} /> }];
}
