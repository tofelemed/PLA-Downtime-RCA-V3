import { QUANTITY_DIGITS } from '@/features/ux-kit/format/units';
import { Quantity } from '@/features/ux-kit/quantity';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';

export interface FigureCellProps {
  value: string;
  uom: string | null;
  /** the column heading names the unit (every row shares it): the number alone; else the unit in the cell */
  bare: boolean;
}

/** One minus sign (U+2212) for a negative figure (UI review X8, 10.17). */
const MINUS = String.fromCharCode(0x2212);

/**
 * A quantity in a report table: the number alone under a heading that names the shared unit ("Change (t)", UI review X8,
 * X17), else with its unit per cell. Tonnes with the shared 2 decimals; a negative figure with the minus sign.
 */
export function FigureCell({ value, uom, bare }: FigureCellProps) {
  const { decimal } = useNumberFormat();
  if (!bare) return <Quantity value={value} uom={uom} />;
  return <span className="tabular-nums">{decimal(value, QUANTITY_DIGITS).replace(/^-/, MINUS)}</span>;
}
