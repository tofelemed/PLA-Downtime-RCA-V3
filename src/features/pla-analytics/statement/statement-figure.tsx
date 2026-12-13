import { QUANTITY_DIGITS } from '@/features/ux-kit/format/units';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';

export interface StatementFigureProps {
  /** the decimal string as sent; null = unknown, shown "—", never 0 */
  value: string | null;
  /** the recovery offset: shown "−8" */
  negative?: boolean;
  /** the figure's own unit, when the table mixes units of measure */
  uom?: string | null;
}

/** One statement figure: the plant's digits, no trailing zeros, the recovery with its minus, signs as sent. */
export function StatementFigure({ value, negative, uom }: StatementFigureProps) {
  const numbers = useNumberFormat();
  if (value === null) return <span className="text-muted-foreground">—</span>;
  const sign = negative && Number(value) !== 0 ? '−' : '';
  return (
    <span className="whitespace-nowrap tabular-nums">
      {sign}
      {numbers.decimal(value, QUANTITY_DIGITS)}
      {uom ? ` ${uom}` : ''}
    </span>
  );
}
