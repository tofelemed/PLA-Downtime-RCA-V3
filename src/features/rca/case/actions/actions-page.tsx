import { ActionsTab } from '../../actions/actions-tab';
import { ACTIONS_ANCHOR } from '../../model/action-anchor';
import { useCaseWorkspace } from '../case-context';
import { CaseCard } from '../components/case-card';
import { actionsHelp } from './actions-help';
import { RecommendationsSection } from './recommendations-section';

/**
 * `/rca/:caseId/actions`: the recommendations of the analysis and the tracked actions with verification (page 19 phase
 * E). The Actions card has no count (each fact once, ruling 34) and is the deep-link target `#rca-actions`.
 */
export function ActionsPage() {
  const { rca } = useCaseWorkspace();
  return (
    <div className="space-y-4">
      <RecommendationsSection />
      <div id={ACTIONS_ANCHOR} data-highlight-label="the actions of this investigation" className="scroll-mt-24 rounded-lg" data-testid="actions-anchor">
        <CaseCard title="Actions" help={actionsHelp()} testId="actions-card">
          <ActionsTab rcaId={rca.id} />
        </CaseCard>
      </div>
    </div>
  );
}
