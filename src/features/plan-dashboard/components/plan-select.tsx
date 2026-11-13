import { useId, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { ObjectSearchSelect } from '@/features/ux-kit/band';
import { UiIcon } from '@/lib/icons';
import { cn } from '@/lib/utils';
import { usePlanOptions } from '../hooks/use-plan-options';
import { planNeighbours, planSwitchHref } from '../model/plan-options';

export interface PlanSelectProps {
  /** the open plan; null on `/period-accounting` while no plan is chosen (UI review 9.1) */
  planId: string | null;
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

/**
 * ‹ or › beside the selector. Without a step it stays focusable, so keyboard and touch users reach its reason (owner
 * rule, UI review 9.14, the X9 pattern of the exports): `aria-disabled`, the reason as the tooltip and the button's
 * description, and a press does nothing.
 */
function Stepper({ label, reason, onClick, children }: StepperProps) {
  const reasonId = useId();
  const blocked = reason !== null;
  return (
    <span title={reason ?? undefined}>
      <Button
        type="button"
        variant="outline"
        size="icon"
        className={cn('h-9 w-9', blocked && 'cursor-not-allowed opacity-50')}
        aria-label={label}
        aria-disabled={blocked || undefined}
        title={reason ?? undefined}
        aria-describedby={blocked ? reasonId : undefined}
        onClick={blocked ? undefined : onClick}
      >
        {children}
      </Button>
      {blocked && (
        <span id={reasonId} className="sr-only">
          {reason}
        </span>
      )}
    </span>
  );
}

/** ‹ the newer and › the older plan of the open plan's unit; › past the oldest loaded plan loads the rest first. */
function PlanSteppers({ planId, open }: { planId: string; open: (id: string) => void }) {
  const { plans, loadAll, hasMore } = usePlanOptions();
  const near = planNeighbours(plans, planId);
  const stepOlder = async () => {
    const older = near.older ?? planNeighbours(await loadAll(), planId).older;
    if (older) open(older.id);
  };
  return (
    <div className="flex items-center gap-2">
      <Stepper label="Newer plan" reason={near.newerReason} onClick={() => near.newer && open(near.newer.id)}>
        <UiIcon.previous aria-hidden="true" className="h-4 w-4" />
      </Stepper>
      <Stepper label="Older plan" reason={near.older || hasMore ? null : near.olderReason} onClick={() => void stepOlder()}>
        <UiIcon.next aria-hidden="true" className="h-4 w-4" />
      </Stepper>
    </div>
  );
}

/**
 * The band's object selector (page 9 rulings 3, 4): the plant's plans in a single-choice search field showing the
 * plan's name only (the unit follows in the band's meta, UI review 9.4), then ‹ the newer and › the older plan of the
 * same unit. Choosing keeps the grid's filters and drops "Go to date"; the remaining pages of plans load when the field
 * is used. With no plan chosen yet the list opens on focus and there is nothing to step from.
 */
export function PlanSelect({ planId, planName }: PlanSelectProps) {
  const navigate = useNavigate();
  const { search } = useLocation();
  const { plans, options, loadAll } = usePlanOptions();
  const open = (id: string) => navigate(planSwitchHref(id, search));
  const choose = (next: string[]) => {
    if (next[0] && next[0] !== planId) open(next[0]);
  };
  const shownName = planName ?? plans.find((plan) => plan.id === planId)?.name;
  return (
    <>
      <div className="min-w-0 max-w-full" onFocus={() => void loadAll()} onPointerDown={() => void loadAll()}>
        <ObjectSearchSelect
          mode="single"
          label="Plan"
          allLabel={planId ? (planName ?? 'Plan') : 'Choose a plan'}
          selectedLabel={shownName}
          openOnFocus={!planId}
          options={options}
          selected={planId ? [planId] : []}
          onChange={choose}
          testId="plan-select"
        />
      </div>
      {planId && <PlanSteppers planId={planId} open={open} />}
    </>
  );
}
