import type { MonthCloseView } from '@/api/v2/types/month-close';
import { Section } from '@/features/ux-kit/page-layout/section';
import { Quantity } from '@/features/ux-kit/quantity';
import { materialityHelp } from '../model/close-help';

function statusOf(view: MonthCloseView): string {
  const { signOffs, policy } = view;
  if (signOffs.materialityRequired) return signOffs.materialityReviewedBy ? 'Required review completed.' : 'An extra review is needed before finance signs off.';
  return policy.materialityEnabled ? 'No extra review required for this month.' : 'Materiality review is not enabled by this policy.';
}

/** "Adjusted this month: 3.20 t", one line per unit of measure (Ask 3, ruling 29); "None" without an adjustment line. */
function AdjustmentTotals({ view }: { view: MonthCloseView }) {
  const totals = view.materiality.adjustmentTotals;
  return (
    <ul className="space-y-0.5 text-sm" data-testid="materiality-totals">
      {totals.length === 0 ? (
        <li>Adjusted this month: None</li>
      ) : (
        totals.map((total) => (
          <li key={total.uom ?? 'none'}>
            <span>Adjusted this month: <Quantity value={total.quantity} uom={total.uom} /></span>
          </li>
        ))
      )}
    </ul>
  );
}

/**
 * "Materiality" (page 37 rulings 15, 29), shown as today: when the policy enables it, the review is required or there
 * are findings. The status sentence, the month's adjustment totals, then each finding with its threshold.
 */
export function CloseMateriality({ view }: { view: MonthCloseView }) {
  const { materiality, signOffs, policy } = view;
  if (!policy.materialityEnabled && !signOffs.materialityRequired && materiality.findings.length === 0) return null;
  return (
    <Section framed title="Materiality" help={materialityHelp(view)}>
      <div className="space-y-2">
        <p className="text-sm text-muted-foreground">{statusOf(view)}</p>
        <AdjustmentTotals view={view} />
        {materiality.findings.length > 0 && (
          <ul className="space-y-0.5 text-sm" data-testid="materiality-findings">
            {materiality.findings.map((finding) => (
              <li key={finding.uom}>
                <span>
                  <Quantity value={finding.quantity} uom={finding.uom} /> adjusted, threshold <Quantity value={finding.threshold} uom={finding.uom} />
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Section>
  );
}
