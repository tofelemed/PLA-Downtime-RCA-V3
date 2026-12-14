import type { ReactNode } from 'react';
import type { RcaPortfolioCauseKind, RcaPortfolioRowView } from '@/api/v2/types/rca-portfolio';
import { StackedCell, unitHeading, type DataTableColumn } from '@/features/ux-kit/data-table';
import { plural } from '@/features/ux-kit/format/plural';
import { CaseSample } from './portfolio-case-sample';
import { ActionsCell, CasesCount, CauseCell, CodeCell, OverdueBadge, StatusCounts } from './portfolio-cells';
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
}

type Column = DataTableColumn<RcaPortfolioRowView>;

/** The case side: which code, how many investigations, by status, the newest ones. */
function causeColumns({ number, kind }: PortfolioColumnContext): Column[] {
  return [
    // the position in the server's order, not a client ranking
    { id: 'rank', header: '#', align: 'right', cell: (_, index) => number(index + 1) },
    { id: 'code', header: 'Code', nowrap: true, cell: (row) => <CodeCell row={row} /> },
    { id: 'cause', header: 'Cause', cell: (row) => <CauseCell row={row} kind={kind} /> },
    { id: 'cases', header: 'Investigations', align: 'right', cell: (row) => <CasesCount row={row} /> },
    { id: 'statuses', header: 'By status', cell: (row) => <StatusCounts row={row} /> },
    { id: 'sample', header: 'Newest', nowrap: true, cell: (row) => <CaseSample row={row} /> },
  ];
}

/**
 * From 640 px (owner 14–15 Dec 2026, the shared table): # · Code · Cause · Investigations · By status · Newest · Approved
 * loss · Actions · Overdue · Effectiveness · Claimed avoided · Realized difference — the chain cause → loss → action →
 * outcome, one value per cell (Overdue only when an action is overdue); the money headings carry the currency and are left out without money.
 */
export function wideColumns(context: PortfolioColumnContext): Column[] {
  const { currency, withMoney, withOverdue } = context;
  const money = (column: Column) => (withMoney ? [column] : []);
  const overdue: Column[] = withOverdue ? [{ id: 'overdue', header: 'Overdue', nowrap: true, cell: (row) => <OverdueBadge overdue={row.actions.overdue} /> }] : [];
  return [
    ...causeColumns(context),
    ...money({ id: 'approved', ...unitHeading('Approved loss', currency), align: 'right', cell: (row) => <ApprovedLossCell row={row} currency={currency} /> }),
    { id: 'actions', header: 'Actions', cell: (row) => <ActionsCell row={row} /> },
    ...overdue,
    { id: 'verdicts', header: 'Effectiveness', cell: (row) => <VerdictsCell row={row} /> },
    ...money({ id: 'claimed', ...unitHeading('Claimed avoided', currency), align: 'right', cell: (row) => <ClaimedCell row={row} currency={currency} /> }),
    { id: 'realized', header: 'Realized difference', align: 'right', cell: (row) => <RealizedCell row={row} /> },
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
function stackedLines(row: RcaPortfolioRowView, index: number, { number, currency, withMoney, kind }: PortfolioColumnContext) {
  const moneyLine = (key: string, label: string, cell: ReactNode) => ({ parts: withMoney ? [<span key={key}>{label} {cell}</span>] : [], tone: 'muted' as const });
  const code = row.causeCode ? [row.causeCode.code] : [];
  return [
    { parts: [`#${number(index + 1)}`, ...code, <CauseCell key="cause" row={row} kind={kind} />], tone: 'strong' as const },
    { parts: [plural(row.cases.total, 'investigation', 'investigations'), <StatusCounts key="statuses" row={row} />] },
    { parts: row.cases.sample.length > 0 ? [<CaseSample key="sample" row={row} />] : [] },
    moneyLine('approved', 'Approved loss', <ApprovedLossCell row={row} currency={currency} withCurrency />),
    { parts: actionsLine(row.actions, number), badge: <OverdueBadge overdue={row.actions.overdue} />, tone: 'muted' as const },
    { parts: orNone(verdictParts(row.effectiveness, number)), tone: 'muted' as const },
    moneyLine('claimed', 'Claimed', <ClaimedCell row={row} currency={currency} withCurrency />),
    { parts: [<span key="realized">Realized <RealizedCell row={row} /></span>], tone: 'muted' as const },
  ];
}

/** Below 640 px each cause is stacked lines (rulings S11, 23.13), every fact of the wide row kept. */
export function stackedColumns(context: PortfolioColumnContext): Column[] {
  return [{ id: 'cause', header: 'Cause', cell: (row, index) => <StackedCell testId="portfolio-stacked" lines={stackedLines(row, index, context)} /> }];
}
