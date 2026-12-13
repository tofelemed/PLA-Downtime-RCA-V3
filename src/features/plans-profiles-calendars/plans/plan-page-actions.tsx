import { Link } from 'react-router-dom';
import { Button } from '@/features/ux-kit/controls/button';
import { usePlansListHref } from '../hooks/use-plans-list-href';
import { planRegisterHref } from '@/features/period-register/model/register-links';

/**
 * The plan page's header actions (owner 13 Dec 2026): "Period accounting" and "All plans" beside the title, both
 * secondary (neither is the page's main action), no arrows.
 */
export function PlanExits({ planId }: { planId: string | null }) {
  const list = usePlansListHref();
  return (
    <>
      {planId && (
        <Button asChild variant="secondary">
          <Link to={planRegisterHref(planId)} data-testid="plan-open-periods">
            Period accounting
          </Link>
        </Button>
      )}
      <Button asChild variant="secondary">
        <Link to={list} data-testid="plan-all-plans">
          All plans
        </Link>
      </Button>
    </>
  );
}
