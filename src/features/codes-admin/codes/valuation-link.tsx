import { Link } from 'react-router-dom';
import { useImpactValuationRates } from '@/api/v2/queries/codes-admin';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { toneIcon } from '@/features/ux-kit/status-tone';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { plural } from '@/features/ux-kit/format/plural';

/** Where valuation rates are kept (decision 23: a cost code carries no cost of its own). */
export const VALUATION_RATES_PATH = '/planning/profiles';

/** The status badge: valued by valuation rate versions (neutral), or "Not valued" (a warning that stays visible). */
function ValuationStatus({ impactCodeId }: { impactCodeId: string }) {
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
  return (
    <StatusBadge tone="warning" icon={toneIcon('warning')} data-testid="valuation-link" data-link="none">
      Not valued
    </StatusBadge>
  );
}

/**
 * The cost code's valuation as one line of the Valuation part (plan 2.6, page 50 ruling 20): valued by valuation rate
 * versions, or "Not valued" — a loss on an unvalued cost code carries no value (pla-sme C2). Cost per hour lives only
 * in valuation rates (decision 23), so the line says where it is set and links there. Money roles only (the caller
 * checks).
 */
export function ValuationLink({ impactCodeId }: { impactCodeId: string }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <ValuationStatus impactCodeId={impactCodeId} />
      <p className="text-sm text-muted-foreground" data-testid="valuation-rates-note">
        Cost per hour is set as a valuation rate on the profile.{' '}
        <Link to={VALUATION_RATES_PATH} className="rounded-sm underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" data-testid="valuation-rates-link">
          Valuation rates
        </Link>
      </p>
    </div>
  );
}
