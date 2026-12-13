import { Link } from 'react-router-dom';
import type { PlanView } from '@/api/v2/types/plans';
import { Button } from '@/features/ux-kit/controls/button';
import { VersionStateBadge } from '@/features/ux-kit/version-state-badge';
import { inForceText, latestVersionOf } from '../model/plan-list-filters';
import { planRegisterHref } from '@/features/period-register/model/register-links';

/** The plan's name (the row's name; hovering warms the version the row opens). */
export function PlanName({ plan, prefetch }: { plan: PlanView; prefetch: (plan: PlanView) => void }) {
  return (
    <span data-testid="plan-row" data-plan-id={plan.id} onMouseEnter={() => prefetch(plan)}>
      {plan.name}
    </span>
  );
}

/** "Version 1" and the state badge on one line, the version in force under it (page 33 ruling 6, Ask 33.2). */
export function CurrentVersionCell({ plan }: { plan: PlanView }) {
  const inForce = inForceText(plan);
  return (
    <span className="block">
      <span className="inline-flex flex-wrap items-center gap-2 whitespace-nowrap">
        Version {latestVersionOf(plan)}
        <VersionStateBadge state={plan.version.approvalState} />
      </span>
      {inForce && <span className="block text-xs text-muted-foreground">{inForce}</span>}
    </span>
  );
}

/** "Periods": the plan's period accounting (ruling 8), a small secondary row button; the row's own click is not triggered. */
export function PeriodsLink({ plan }: { plan: PlanView }) {
  return (
    <Button asChild size="sm" variant="secondary">
      <Link to={planRegisterHref(plan.id)} aria-label={`Period accounting of ${plan.name}`} data-testid="plan-periods-link" onClick={(event) => event.stopPropagation()}>
        Periods
      </Link>
    </Button>
  );
}
