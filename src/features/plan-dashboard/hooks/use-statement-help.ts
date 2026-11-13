import type { LossStatementView } from '@/api/v2/types/loss-statement';
import type { CardHelpContent } from '@/features/ux-kit/card-help';
import { QUANTITY_DIGITS } from '@/features/ux-kit/format/units';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { statementHelp, type StatementHelpOptions } from '../model/statement-help';

/**
 * The help dialog of a loss accounting statement with the server's figures in the plant's digits and 2-decimal tonnes,
 * for the statement's own help button or for the card head that carries it (`captionInHead`, UI review X20). None
 * without a statement.
 */
export function useStatementHelp(statement: LossStatementView | null | undefined, options?: StatementHelpOptions): CardHelpContent | undefined {
  const numbers = useNumberFormat();
  if (!statement) return undefined;
  const unit = statement.uom ?? '';
  const format = (value: string | null) => (value === null ? '—' : `${numbers.decimal(value, QUANTITY_DIGITS)} ${unit}`.trim());
  return statementHelp(statement, format, options);
}
