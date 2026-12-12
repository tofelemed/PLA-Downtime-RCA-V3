import { useState } from 'react';
import { useImpactValuationRates } from '@/api/v2/queries/codes-admin';
import { Button } from '@/features/ux-kit/controls/button';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { toneIcon } from '@/features/ux-kit/status-tone';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { plural } from '@/features/ux-kit/format/plural';
import { CostPerHourForm } from './cost-per-hour-form';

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

/** "Add cost per hour" for finance maintainers, opening the draft form in place (6.5 c1). */
function CostPerHourAction({ impactCodeId }: { impactCodeId: string }) {
  const { canMaintainValuation } = useCapabilities();
  const [open, setOpen] = useState(false);
  if (!canMaintainValuation) return null;
  if (open) return <CostPerHourForm impactCodeId={impactCodeId} onDone={() => setOpen(false)} />;
  return (
    <Button size="sm" variant="outline" onClick={() => setOpen(true)} data-testid="cost-per-hour-add">
      Add cost per hour
    </Button>
  );
}

/**
 * The cost code's valuation as one line of the Valuation part (plan 2.6, page 50 ruling 20): valued by valuation rate
 * versions, or "Not valued" — a loss on an unvalued cost code carries no value (pla-sme C2). Cost per hour lives only
 * in the cost code's valuation rates (decision 23); finance maintainers add one here as a draft a second person
 * approves. Money roles only (the caller checks).
 */
export function ValuationLink({ impactCodeId }: { impactCodeId: string }) {
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <ValuationStatus impactCodeId={impactCodeId} />
        <p className="text-sm text-muted-foreground" data-testid="valuation-rates-note">
          Cost per hour is a valuation rate of this cost code; each version applies once a second person approves it.
        </p>
      </div>
      <CostPerHourAction impactCodeId={impactCodeId} />
    </div>
  );
}
