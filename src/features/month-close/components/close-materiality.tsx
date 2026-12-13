import type { MonthCloseView } from '@/api/v2/types/month-close';
import { Section } from '@/features/ux-kit/page-layout/section';
import { Quantity } from '@/features/ux-kit/quantity';
import { materialityHelp } from '../model/close-help';

/** "Adjusted · 3.20 t", one line per unit of measure (Ask 3, ruling 29); "None" without an adjustment line. */
function AdjustmentTotals({ view }: { view: MonthCloseView }) {
  const totals = view.materiality.adjustmentTotals;
  return (
    <div className="contents" data-testid="materiality-totals">
      <dt className="text-muted-foreground">Adjusted</dt>
      <dd className="space-y-0.5">
        {totals.length === 0 ? <span className="block">None</span> : totals.map((total) => <Quantity key={total.uom ?? 'none'} value={total.quantity} uom={total.uom} className="block" />)}
      </dd>
    </div>
  );
}

/** Each unit of measure whose adjustments reached the threshold: "12.5 t · threshold 10 t". */
function Findings({ view }: { view: MonthCloseView }) {
  const { findings } = view.materiality;
  if (findings.length === 0) return null;
  return (
    <div className="contents" data-testid="materiality-findings">
      <dt className="text-muted-foreground">Above threshold</dt>
      <dd className="space-y-0.5">
        {findings.map((finding) => (
          <span key={finding.uom} className="block">
            <Quantity value={finding.quantity} uom={finding.uom} /> · threshold <Quantity value={finding.threshold} uom={finding.uom} />
          </span>
        ))}
      </dd>
    </div>
  );
}

/**
 * "Materiality" (page 37 rulings 15, 29; owner decision 1): when the policy enables it, the review is required or there
 * are findings — the month's adjustment totals and each finding with its threshold. Whether the review is required and
 * who did it are on the Materiality step of Close steps.
 */
export function CloseMateriality({ view }: { view: MonthCloseView }) {
  const { materiality, signOffs, policy } = view;
  if (!policy.materialityEnabled && !signOffs.materialityRequired && materiality.findings.length === 0) return null;
  return (
    <Section framed title="Materiality" help={materialityHelp(view)}>
      <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 text-sm">
        <AdjustmentTotals view={view} />
        <Findings view={view} />
      </dl>
    </Section>
  );
}
