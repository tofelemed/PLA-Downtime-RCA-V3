import { Quantity } from '@/features/ux-kit/quantity';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';

export interface BudgetResultProps {
  combinedStandardUncertainty: string;
  expandedUncertainty: string;
  coverageFactor: string;
  covarianceTerm: string;
  uom: string;
}

/**
 * The server's numbers of a budget (SME E4, page 38 ruling 7): combined standard uncertainty u_c (root sum of squares
 * with covariance), the coverage factor k and the expanded uncertainty U = k·u_c, at 3 decimals with the unit.
 */
export function BudgetResult({ combinedStandardUncertainty, expandedUncertainty, coverageFactor, covarianceTerm, uom }: BudgetResultProps) {
  const format = useNumberFormat();
  return (
    <dl className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1 text-sm" data-testid="budget-result">
      <dt className="text-muted-foreground">Combined standard uncertainty (u_c)</dt>
      <dd className="text-right tabular-nums" data-testid="budget-combined">
        <Quantity value={combinedStandardUncertainty} uom={uom} fractionDigits={3} />
      </dd>
      <dt className="text-muted-foreground">Coverage factor (k)</dt>
      <dd className="text-right tabular-nums">{format.decimal(coverageFactor, 2)}</dd>
      <dt className="text-muted-foreground">Expanded uncertainty (U = k·u_c)</dt>
      <dd className="text-right font-medium tabular-nums" data-testid="budget-expanded">
        <Quantity value={expandedUncertainty} uom={uom} fractionDigits={3} />
      </dd>
      {covarianceTerm !== '0' && (
        <>
          <dt className="text-muted-foreground">Covariance term</dt>
          <dd className="text-right tabular-nums">{format.decimal(covarianceTerm, 3)}</dd>
        </>
      )}
    </dl>
  );
}
