import { useLocation, useNavigate } from 'react-router-dom';
import { ObjectSearchSelect } from '@/features/ux-kit/band';
import { UiIcon } from '@/lib/icons';
import { usePlanOptions } from '../hooks/use-plan-options';
import { planNeighbours, planSwitchHref } from '../model/plan-options';
import { BandStepper } from './band-stepper';

export interface PlanSelectProps {
  /** the open plan; null on `/period-accounting` while no plan is chosen (UI review 9.1) */
  planId: string | null;
  /** the open plan's name while the plan list loads (null until the plan itself is loaded) */
  planName: string | null;
  /**
   * opt-in: the address a chosen or stepped-to plan opens (the plan page, page 34 ruling 2); default the period grid
   * with the grid's filters (`planSwitchHref`)
   */
  hrefOf?: (planId: string) => string;
  /** opt-in false: no ‹ › plan steppers (the plan page, owner 13 Dec 2026: the select already chooses); default true */
  steppers?: boolean;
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
      <BandStepper label="Newer plan" reason={near.newerReason} action={{ onClick: () => near.newer && open(near.newer.id) }}>
        <UiIcon.previous aria-hidden="true" className="h-4 w-4" />
      </BandStepper>
      <BandStepper label="Older plan" reason={near.older || hasMore ? null : near.olderReason} action={{ onClick: () => void stepOlder() }}>
        <UiIcon.next aria-hidden="true" className="h-4 w-4" />
      </BandStepper>
    </div>
  );
}

/**
 * The band's object selector (page 9 rulings 3, 4): the plant's plans in a single-choice search field showing the
 * plan's name only (the unit follows in the band's meta, UI review 9.4), then ‹ the newer and › the older plan of the
 * same unit. Choosing keeps the grid's filters and drops "Go to date"; the remaining pages of plans load when the field
 * is used. With no plan chosen yet the list opens on focus and there is nothing to step from.
 */
export function PlanSelect({ planId, planName, hrefOf, steppers = true }: PlanSelectProps) {
  const navigate = useNavigate();
  const { search } = useLocation();
  const { plans, options, loadAll } = usePlanOptions();
  const open = (id: string) => navigate(hrefOf ? hrefOf(id) : planSwitchHref(id, search));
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
      {planId && steppers && <PlanSteppers planId={planId} open={open} />}
    </>
  );
}
