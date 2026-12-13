import type { ReactNode } from 'react';
import { usePlanScenarios } from '@/api/v2/queries/plans';
import { flattenPages } from '@/api/v2/queries/use-v2-list';
import { BASIS_SHORT_LABELS, DISTRIBUTION_LABELS, labelOf } from '@/features/ux-kit/labels';
import { PlantTimeRange } from '@/features/ux-kit/plant-time-range';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { plantLocalToUtc } from '@/lib/dates';
import type { PlanFormMode } from '../hooks/use-plan-form';
import type { PlanningRefs } from '../hooks/use-planning-refs';
import type { PlanFormValues } from '../model/plan-form';
import { scenarioLabel } from '../model/plan-labels';
import { keepsPlanUnit } from './plan-form-layout';

export interface PlanFormReviewProps {
  values: PlanFormValues;
  mode: PlanFormMode;
  refs: PlanningRefs;
}

interface Fact {
  label: string;
  value: ReactNode;
}

const productsOf = (values: PlanFormValues, refs: PlanningRefs) => values.slices.map((slice) => (slice.productId ? refs.productName(slice.productId) : 'Not chosen')).join(' · ');

/** The plan's own facts, entered on a new plan and a version 1 draft only (later versions keep the plan's). */
function useOwnFacts({ values, mode, refs }: PlanFormReviewProps): Fact[] {
  const scenarios = flattenPages(usePlanScenarios().data?.pages);
  if (keepsPlanUnit(mode)) return [];
  const scenario = scenarios.find((s) => s.id === values.scenarioId);
  const own: Fact[] = mode.kind === 'create' ? [{ label: 'Name', value: values.name.trim() }] : [];
  const unit = { label: 'Unit', value: values.unitId ? refs.unitName(values.unitId) : 'Not chosen' };
  const chosen = mode.kind === 'create' ? [{ label: 'Scenario', value: scenario ? scenarioLabel(scenario) : 'Accounting baseline' }] : [];
  return [...own, unit, ...chosen];
}

/** What the form will save, as entered, in short "label: value" facts; nothing is computed here. */
export function PlanFormReview(props: PlanFormReviewProps) {
  const { values, refs } = props;
  const { decimal } = useNumberFormat();
  const facts: Fact[] = [
    ...useOwnFacts(props),
    { label: 'Window', value: <PlantTimeRange short from={plantLocalToUtc(values.validFrom, refs.timezone)} to={plantLocalToUtc(values.validTo, refs.timezone)} tz={refs.timezone} /> },
    { label: 'Basis', value: labelOf(BASIS_SHORT_LABELS, values.basis) },
    { label: 'Distribution', value: labelOf(DISTRIBUTION_LABELS, values.distribution) },
    ...(values.basis !== 'time' ? [{ label: 'Plan target', value: values.headerTarget ? decimal(values.headerTarget) : 'None' }] : []),
    { label: values.slices.length === 1 ? 'Product' : 'Products', value: productsOf(values, refs) },
    ...(values.basis === 'manual' ? [{ label: 'Manual shift targets', value: String(values.manualTargets?.length ?? 0) }] : []),
  ];
  return (
    <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2" data-testid="plan-form-review">
      {facts.map((fact) => (
        <div key={fact.label} className="flex min-w-0 gap-1.5">
          <dt className="text-muted-foreground">{fact.label}:</dt>
          <dd className="min-w-0">{fact.value}</dd>
        </div>
      ))}
    </dl>
  );
}
