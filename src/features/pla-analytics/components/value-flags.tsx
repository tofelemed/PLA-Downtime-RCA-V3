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

/** SME V7: the amount rests on a provisional exchange rate (said in words, revalued with the final rate). */
function ProvisionalFxBadge() {
  return (
    <StatusBadge tone="warning" icon={StatusIcon.warning} data-testid="fx-provisional-mark" title="Converted with a provisional exchange rate; revalued when the final rate is approved">
      provisional rate
    </StatusBadge>
  );
}

/**
 * The valuation flags of a value (page 7 ruling 8): partly valued, then provisional rate, as warning status badges with
 * their glyph and the same words, like "Provisional" and "Not valued" (owner D16, UI review 7.4). They sit under the
 * figure and wrap there, so a flagged value never widens its column.
 */
export function ValueFlags({ status, fxProvisional }: { status: string | undefined; fxProvisional: boolean | undefined }) {
  const partly = status === 'mixed';
  if (!partly && !fxProvisional) return null;
  return (
    <span className="mt-0.5 flex flex-wrap justify-end gap-1 whitespace-normal" data-testid="value-flags">
      {partly && <PartlyValuedBadge />}
      {fxProvisional && <ProvisionalFxBadge />}
    </span>
  );
}
