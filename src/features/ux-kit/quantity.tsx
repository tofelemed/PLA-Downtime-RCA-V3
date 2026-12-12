import { QUANTITY_DIGITS, UNIT_SEPARATOR } from './format/units';
import { useNumberFormat } from './use-number-format';

export interface QuantityProps {
  /** decimal string from the API */
  value: string | null | undefined;
  /** unit of measure; a quantity is never shown without one */
  uom: string | null | undefined;
  /** most fraction digits shown; trailing zeros are dropped */
  fractionDigits?: number;
  /** opt-in for breakdown tables: an exact zero reads "—" */
  zeroAsDash?: boolean;
  className?: string;
}

/** `1,234.5 t` / `4,200 USD` — a decimal string with its explicit unit, separated by a real space (so copied
 * and read-aloud text is "28 t", never "28t"); a missing unit is flagged, not guessed.
 * Digits and separators follow the plant's digits setting; the hover shows the API value as sent. */
export function Quantity({ value, uom, fractionDigits = QUANTITY_DIGITS, zeroAsDash, className }: QuantityProps) {
  const text = useNumberFormat().decimal(value, fractionDigits, { zeroAsDash });
  return (
    <span className={className} title={value ?? undefined}>
      {text === '—' ? text : `${text}${UNIT_SEPARATOR}`}
      {text !== '—' &&
        (uom ? (
          <span className="text-muted-foreground">{uom}</span>
        ) : (
          <span className="text-warning" title="The source did not state a unit">
            (unit unknown)
          </span>
        ))}
    </span>
  );
}
