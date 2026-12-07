import { StatusBadge } from '@/features/ux-kit/status-badge';
import { StatusIcon } from '@/lib/icons';

/** Some loss lines of the row have no price: the amount covers the priced lines only. */
function PartlyValuedBadge() {
  return (
    <StatusBadge tone="warning" icon={StatusIcon.warning}>
      partly valued
    </StatusBadge>
  );
}

/**
 * The valuation flags of a value (page 7 ruling 8): partly valued, as a warning status badge with its glyph and the
 * same words, like "Provisional" and "Not valued" (owner D16, UI review 7.4). They sit under the
 * figure and wrap there, so a flagged value never widens its column.
 */
export function ValueFlags({ status }: { status: string | undefined }) {
  if (status !== 'mixed') return null;
  return (
    <span className="mt-0.5 flex flex-wrap justify-end gap-1 whitespace-normal" data-testid="value-flags">
      <PartlyValuedBadge />
    </span>
  );
}
