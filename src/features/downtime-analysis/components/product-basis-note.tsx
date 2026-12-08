export const PRODUCT_BASIS_TEXT = 'Durations count whole periods that ran the selected product.';

export interface ProductBasisNoteProps {
  /** the report's `productFilterBasis`: `period` with a product filter, null without one, absent from older servers */
  basis: 'period' | null | undefined;
}

/**
 * F11 (5.8): stop time is stored per period, not per product, so a product filter keeps the whole periods that ran the
 * product. The server says so (`productFilterBasis`); the note repeats it under the figures.
 */
export function ProductBasisNote({ basis }: ProductBasisNoteProps) {
  if (basis !== 'period') return null;
  return (
    <p className="text-xs text-muted-foreground" data-testid="product-basis-note">
      {PRODUCT_BASIS_TEXT}
    </p>
  );
}
