import type { LossStatementView } from '@/api/v2/types/loss-statement';
import type { CardHelpContent, HelpSection } from '@/features/ux-kit/card-help';
import { statementHelp, type FigureText } from '@/features/plan-dashboard/model/statement-help';
import { ledgerRows, lossKindRows, totalTiles } from './statement-total';

export type { FigureText };

/**
 * Everything that explains the statement's Total card (owner D10): the statement's help with the figures in the
 * card's order (tiles, losses by kind, how it is accounted), then the page's own parts (`extra`).
 */
export function statementTotalHelp(statement: LossStatementView, text: FigureText, extra: readonly HelpSection[] = []): CardHelpContent {
  const figures = [...totalTiles(statement), ...lossKindRows(statement), ...ledgerRows(statement)];
  return statementHelp(statement, text, { eyebrow: 'Accounting statement', title: 'About the total', figures, extra });
}
