import { QUANTITY_DIGITS } from '@/features/ux-kit/format/units';
import { Quantity } from '@/features/ux-kit/quantity';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';

export interface FigureCellProps {
  value: string;
  uom: string | null;
  /** the column heading names the unit (every row shares it): the number alone; else the unit in the cell */
  bare: boolean;
}

/**
 * A quantity in a report table: the number alone under a heading that names the shared unit ("Change (t)", UI review X8,
 * X17), else with its unit per cell. Tonnes with the shared 2 decimals.
 */
export function FigureCell({ value, uom, bare }: FigureCellProps) {
  const { decimal } = useNumberFormat();
  if (!bare) return <Quantity value={value} uom={uom} />;
  return <span className="tabular-nums">{decimal(value, QUANTITY_DIGITS)}</span>;
}
