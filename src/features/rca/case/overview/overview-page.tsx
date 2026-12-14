import { useScrollToHash } from '@/features/ux-kit/use-scroll-to-hash';
import { OutcomePanel } from '../../outcome-panel';
import { useCaseWorkspace } from '../case-context';
import { WORKFLOW_ANCHOR } from '../workflow/workflow-anchor';
import { ClosureCard } from './closure-card';
import { NextStepCard } from './next-step-card';
import { ProblemCard } from './problem-card';

/** DOM id of the Outcome card: the "Approved loss" label and the old `/links#outcome` open it. */
export const OUTCOME_ANCHOR = 'outcome';

const ROW_CLASS = 'grid items-start gap-4 xl:grid-cols-2';

/**
 * Overview of an investigation (owner P03 D7, D8; rca-sme O1: why → what next → did it work), as a bento without empty
 * space. Open: Next step | Problem, then Closure & effectiveness | Outcome. Closed: Closure & effectiveness (the
 * `#rca-workflow` anchor) | Problem, then Outcome across. `#rca-workflow` and `#outcome` scroll to their card.
 */
export function OverviewPage() {
  const { rca } = useCaseWorkspace();
  useScrollToHash();
  if (rca.status === 'Closed') {
    return (
      <div className="space-y-4" data-testid="overview-layout" data-stage="closed">
        <div className={ROW_CLASS}>
          <ClosureCard id={WORKFLOW_ANCHOR} />
          <ProblemCard />
        </div>
        <OutcomePanel rcaId={rca.id} id={OUTCOME_ANCHOR} />
      </div>
    );
  }
  return (
    <div className="space-y-4" data-testid="overview-layout" data-stage="open">
      <div className={ROW_CLASS}>
        <NextStepCard />
        <ProblemCard />
      </div>
      <div className={ROW_CLASS}>
        <ClosureCard />
        <OutcomePanel rcaId={rca.id} id={OUTCOME_ANCHOR} />
      </div>
    </div>
  );
}
