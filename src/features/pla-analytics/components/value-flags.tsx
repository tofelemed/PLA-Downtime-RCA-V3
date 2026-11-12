import { Badge } from '@/components/ui/badge';

/** Some loss lines of the row have no price: the amount covers the priced lines only. */
export function PartlyValuedBadge({ show }: { show: boolean | undefined }) {
  if (!show) return null;
  return (
    <Badge variant="secondary" className="ml-1">
      partly valued
    </Badge>
  );
}

/** SME V7: the amount rests on a provisional exchange rate (said in words, revalued with the final rate). */
export function ProvisionalFxBadge({ show }: { show: boolean | undefined }) {
  if (!show) return null;
  return (
    <Badge variant="outline" className="ml-1" data-testid="fx-provisional-mark" title="Converted with a provisional exchange rate; revalued when the final rate is approved">
      provisional rate
    </Badge>
  );
}

/** The loss tree's valuation flags beside a value (page 7 ruling 8): partly valued, then provisional rate. */
export function ValueFlags({ status, fxProvisional }: { status: string | undefined; fxProvisional: boolean | undefined }) {
  return (
    <>
      <PartlyValuedBadge show={status === 'mixed'} />
      <ProvisionalFxBadge show={fxProvisional} />
    </>
  );
}
