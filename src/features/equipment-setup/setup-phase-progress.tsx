import { Link, useLocation } from 'react-router-dom';
import type { ViewChoice } from '@/features/pla-analytics/model/view-modes';
import { viewHref } from '@/features/pla-analytics/model/view-modes';
import { NumberText } from '@/features/ux-kit/number-text';
import { useLatestLinkClick } from '@/features/ux-kit/use-latest-link-click';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { cn } from '@/lib/utils';
import { phaseReadiness } from './next-step';
import { useReadinessChecks } from './readiness-context';
import { ReadinessBadge } from './readiness-status';
import { SETUP_PHASES, stepsOfPhase, type SetupPhase } from './setup-steps';

/** The `?phase=` view: the six phases in work order, the first the default (no parameter). */
export const PHASE_VIEWS: ViewChoice = {
  param: 'phase',
  options: SETUP_PHASES.map((phase) => ({ value: phase.id, label: phase.title })),
};

const NODE_CLASS =
  'flex h-full min-w-0 flex-col gap-1 border-t-2 pt-2 no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

/** "7 steps", or the phase's readiness badge once the chosen unit's checks cover it. */
function PhaseState({ phase }: { phase: SetupPhase }) {
  const { number } = useNumberFormat();
  const status = phaseReadiness(useReadinessChecks(), phase.id);
  if (status) return <span aria-label="Phase readiness"><ReadinessBadge status={status} /></span>;
  const count = stepsOfPhase(phase.id).length;
  return <span className="text-xs text-muted-foreground">{number(count)} {count === 1 ? 'step' : 'steps'}</span>;
}

/**
 * The guide's six phases as one progress line (owner 14 Dec 2026), like Month close's steps: each node its number, title
 * and state; the shown phase in the action colour. A node is a link that keeps the scope (`?unitId=`), built from the
 * address as it is at click time (filter race review).
 */
export function SetupPhaseProgress({ current }: { current: SetupPhase }) {
  const location = useLocation();
  const latestClick = useLatestLinkClick();
  return (
    <nav aria-label="Setup phases">
      <ol className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3 lg:grid-cols-6">
        {SETUP_PHASES.map((phase, index) => {
          const shown = phase.id === current.id;
          return (
            <li key={phase.id} className="min-w-0">
              <Link
                to={viewHref(location, PHASE_VIEWS, phase.id)}
                onClick={latestClick((address) => viewHref(address, PHASE_VIEWS, phase.id))}
                aria-current={shown ? 'page' : undefined}
                title={phase.description}
                className={cn(NODE_CLASS, shown ? 'border-primary text-action-primary' : 'border-border text-foreground hover:border-border-strong')}
                data-testid={`setup-phase-${phase.id}`}
              >
                <span className="text-[13px] font-semibold leading-snug">
                  <span aria-hidden className="me-1.5 tabular-nums text-muted-foreground">
                    <NumberText value={index + 1} />
                  </span>
                  <span data-testid="setup-phase-title">{phase.title}</span>
                </span>
                <PhaseState phase={phase} />
              </Link>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
