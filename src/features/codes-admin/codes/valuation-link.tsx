import { useImpactValuationRates } from '@/api/v2/queries/codes-admin';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { toneIcon } from '@/features/ux-kit/status-tone';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { plural } from '@/features/ux-kit/format/plural';

/**
 * The impact code's valuation as one line of the Valuation part (plan 2.6, page 50 ruling 20): valued by valuation rate
 * versions, or by the cost on the code only (both neutral facts), or "Not valued" — a warning that stays visible, since
 * a loss on an unvalued impact code carries no value (pla-sme C2). Money roles only (the caller checks).
 */
export function ValuationLink({ impactCodeId, costPerHour }: { impactCodeId: string; costPerHour: string | null }) {
  const { number } = useNumberFormat();
  const rates = useImpactValuationRates(impactCodeId);
  if (rates.isLoading) return null;
  if (rates.items.length > 0) {
    return (
      <StatusBadge tone="neutral" data-testid="valuation-link" data-link="rates">
        Valued by {plural(rates.items.length, 'valuation rate version', 'valuation rate versions', number)}
      </StatusBadge>
    );
  }
  if (costPerHour) {
    return (
      <StatusBadge tone="neutral" data-testid="valuation-link" data-link="cost">
        Cost on the code only: {number(Number(costPerHour), 2)} per hour (no valuation rate)
      </StatusBadge>
    );
  }
  return (
    <StatusBadge tone="warning" icon={toneIcon('warning')} data-testid="valuation-link" data-link="none">
      Not valued
    </StatusBadge>
  );
}
