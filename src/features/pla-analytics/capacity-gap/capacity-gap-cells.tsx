import type { CapacityGapRowView, CapacityGapStepView, CapacityKindView, CapacityRatioView } from '@/api/v2/types/capacity-gap';
import { formatRatio } from '@/features/downtime-analysis/model/kpi-display';
import { Quantity } from '@/features/ux-kit/quantity';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { derivedReasonText, NOT_SET, rateUnit, stepUnit } from './capacity-gap-model';

/** Why a step or ratio has no figure: "—" or the reason in words, wrapping inside its cell (ruling 16). */
function NoFigure({ reason }: { reason: CapacityGapStepView['reason'] | CapacityRatioView['reason'] }) {
  return <span className="whitespace-normal text-muted-foreground">{derivedReasonText(reason)}</span>;
}

/** A kind's rate in the plant's digits with its unit, the server value on hover (ruling 13); else "not set". */
export function RateCell({ view }: { view: CapacityKindView }) {
  if (view.value === null) return <span className="text-muted-foreground">{NOT_SET}</span>;
  return <Quantity value={view.value} uom={rateUnit(view)} className="whitespace-nowrap" />;
}

/** A step in its upper kind's unit, with its share of the upper kind under it (ruling 14); hovers keep the server values. */
export function StepCell({ row, step }: { row: CapacityGapRowView; step: CapacityGapStepView | undefined }) {
  const { digits } = useNumberFormat();
  if (!step || step.gap === null) return <NoFigure reason={step?.reason ?? null} />;
  return (
    <span>
      <Quantity value={step.gap} uom={stepUnit(row, step)} className="whitespace-nowrap" />
      {step.ratio !== null && (
        <span className="block whitespace-nowrap text-xs text-muted-foreground" title={step.ratio}>
          {formatRatio(step.ratio, 1, digits)}
        </span>
      )}
    </span>
  );
}

/** A utilisation ratio as a percentage, the heading names its whole (ruling 15); the hover keeps the server value. */
export function RatioCell({ view }: { view: CapacityRatioView | undefined }) {
  const { digits } = useNumberFormat();
  if (!view || view.ratio === null) return <NoFigure reason={view?.reason ?? null} />;
  return (
    <span className="whitespace-nowrap" title={view.ratio}>
      {formatRatio(view.ratio, 1, digits)}
    </span>
  );
}
