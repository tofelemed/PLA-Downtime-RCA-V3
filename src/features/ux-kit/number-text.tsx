import { useNumberFormat } from './use-number-format';

export interface NumberTextProps {
  /** a JS number (count, length) or a decimal string from the API */
  value: number | string | null | undefined;
  /** most fraction digits shown; trailing zeros are dropped */
  fractionDigits?: number;
  /** opt-in for breakdown tables: an exact zero reads "—" */
  zeroAsDash?: boolean;
  className?: string;
}

/** A unitless number (`1,234`) in the plant's digits, for table cells and counts; null → "—". */
export function NumberText({ value, fractionDigits = 0, zeroAsDash, className }: NumberTextProps) {
  const { decimal, number } = useNumberFormat();
  const options = { zeroAsDash };
  const text = typeof value === 'number' ? number(value, fractionDigits, options) : decimal(value, fractionDigits, options);
  return <span className={className}>{text}</span>;
}
