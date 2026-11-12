import { useId, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { ObjectSearchSelect } from '@/features/ux-kit/band';
import { UiIcon } from '@/lib/icons';
import { usePlanOptions } from '../hooks/use-plan-options';
import { planNeighbours, planSwitchHref } from '../model/plan-options';

export interface PlanSelectProps {
  planId: string;
  /** the open plan's name while the plan list loads (null until the plan itself is loaded) */
  planName: string | null;
}

interface StepperProps {
  label: string;
  /** why the step is not possible; null = enabled */
  reason: string | null;
  onClick: () => void;
  children: ReactNode;
}

/** ‹ or › beside the selector; disabled with its reason as the tooltip and the button's description (owner rule). */
function Stepper({ label, reason, onClick, children }: StepperProps) {
  const reasonId = useId();
  return (
    <span title={reason ?? undefined}>
      <Button type="button" variant="outline" size="icon" className="h-9 w-9" aria-label={label} disabled={reason !== null} title={reason ?? undefined} aria-describedby={reason ? reasonId : undefined} onClick={onClick}>
        {children}
      </Button>
      {reason && (
        <span id={reasonId} className="sr-only">
          {reason}
        </span>
      )}
    </span>
  );
}

/**
 * The band's object selector (page 9 rulings 3, 4): the plant's plans in a single-choice search field, then ‹ the newer
 * and › the older plan of the same unit. Choosing keeps the grid's filters and drops "Go to date"; the remaining pages
 * of plans load when the field is used, and › past the oldest loaded plan loads them before stepping.
 */
export function PlanSelect({ planId, planName }: PlanSelectProps) {
  const navigate = useNavigate();
  const { search } = useLocation();
  const { plans, options, loadAll, hasMore } = usePlanOptions();
  const near = planNeighbours(plans, planId);
  const open = (id: string) => navigate(planSwitchHref(id, search));
  const stepOlder = async () => {
    const older = near.older ?? planNeighbours(await loadAll(), planId).older;
    if (older) open(older.id);
  };
  const choose = (next: string[]) => {
    if (next[0] && next[0] !== planId) open(next[0]);
  };
  return (
    <>
      <div className="min-w-0 max-w-full" onFocus={() => void loadAll()} onPointerDown={() => void loadAll()}>
        <ObjectSearchSelect mode="single" label="Plan" allLabel={planName ?? 'Plan'} options={options} selected={[planId]} onChange={choose} testId="plan-select" />
      </div>
      <div className="flex items-center gap-2">
        <Stepper label="Newer plan" reason={near.newerReason} onClick={() => near.newer && open(near.newer.id)}>
          <UiIcon.previous aria-hidden="true" className="h-4 w-4" />
        </Stepper>
        <Stepper label="Older plan" reason={near.older || hasMore ? null : near.olderReason} onClick={() => void stepOlder()}>
          <UiIcon.next aria-hidden="true" className="h-4 w-4" />
        </Stepper>
      </div>
    </>
  );
}
