import { useRcaLinks } from '@/api/v2/queries/rca-cases';
import { LinkedRecordsCard } from '../../links/linked-records-card';
import { OutcomePanel } from '../../outcome-panel';
import { useCaseWorkspace } from '../case-context';
import { OUTCOME_ANCHOR, useScrollToOutcome } from './outcome-anchor';

/**
 * `/rca/:caseId/links` until the workspace sends it to Evidence (P03 D8): the linked records card the Evidence tab
 * shows, then the outcome figures, anchored at `#outcome` for the case strip's "Approved loss".
 */
export function LinksPage() {
  const { rca } = useCaseWorkspace();
  const links = useRcaLinks(rca.id);
  useScrollToOutcome(!links.isLoading);
  return (
    <div className="space-y-4">
      <LinkedRecordsCard />
      <OutcomePanel rcaId={rca.id} id={OUTCOME_ANCHOR} />
    </div>
  );
}
