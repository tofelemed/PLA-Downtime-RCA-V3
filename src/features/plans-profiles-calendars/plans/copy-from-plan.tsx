import { useId, useState } from 'react';
import { Button } from '@/features/ux-kit/controls/button';
import { usePlanVersion } from '@/api/v2/queries/plans';
import { usePlanOptions } from '@/features/plan-dashboard/hooks/use-plan-options';
import { ObjectSearchSelect } from '@/features/ux-kit/band';
import { DisabledReason } from '@/features/ux-kit/disabled-reason';
import { ActionIcon } from '@/lib/icons';
import { copiedPlanValues, type PlanFormValues } from '../model/plan-form';

export interface CopyFromPlanProps {
  onCopy: (values: Partial<PlanFormValues>) => void;
}

const CHOOSE_FIRST = 'Choose a plan to copy first.';

/**
 * "Start from an existing plan", the first row of a new plan (page 35 ruling 6, Ask 35.2): page 9's plan search over
 * every plan of the plant (the remaining pages load when the field is used), then "Copy into this plan", which copies
 * the unit, basis, target, distribution and products of the plan's current version (replaces the v1 plan templates).
 */
export function CopyFromPlan({ onCopy }: CopyFromPlanProps) {
  const { plans, options, loadAll } = usePlanOptions();
  const [planId, setPlanId] = useState('');
  const reasonId = useId();
  const chosen = plans.find((plan) => plan.id === planId) ?? null;
  const version = usePlanVersion(chosen?.id ?? null, chosen?.currentVersion ?? null);
  const reason = version.data ? null : CHOOSE_FIRST;
  return (
    <div role="group" aria-label="Start from an existing plan" data-testid="plan-copy" className="flex flex-wrap items-center gap-2 border-b border-border-subtle pb-4">
      <div className="w-full min-w-0 sm:w-80" onFocus={() => void loadAll()} onPointerDown={() => void loadAll()}>
        <ObjectSearchSelect
          mode="single"
          label="Plan to copy"
          allLabel={options.length > 0 ? 'Choose a plan to copy' : 'No plans to copy yet.'}
          options={options}
          selected={planId ? [planId] : []}
          onChange={(next) => setPlanId(next[0] ?? '')}
          widthClass="w-full"
          size="form"
          testId="planCopySource"
        />
      </div>
      <Button type="button" variant="secondary" disabled={!version.data} aria-describedby={reason ? reasonId : undefined} data-testid="plan-copy-apply" onClick={() => version.data && onCopy(copiedPlanValues(version.data))}>
        <ActionIcon.duplicate className="h-4 w-4" aria-hidden="true" />
        Copy into this plan
      </Button>
      <DisabledReason id={reasonId} reason={reason} />
    </div>
  );
}
