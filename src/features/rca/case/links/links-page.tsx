import { useRcaLinks } from '@/api/v2/queries/rca-cases';
import { AddLinkForm } from '../../links/add-link-form';
import { LinksTab } from '../../links/links-tab';
import { OutcomePanel } from '../../outcome-panel';
import { useRcaFormat } from '../../use-rca-format';
import { useCaseWorkspace } from '../case-context';
import { CaseCard } from '../components/case-card';
import { LINKS_HELP } from './links-help';
import { OUTCOME_ANCHOR, useScrollToOutcome } from './outcome-anchor';

/**
 * `/rca/:caseId/links` (page 19 rulings 39–41): what the investigation is linked to, each link with its evidence package;
 * "Add a link" as its own card for writers on an open investigation; the outcome figures, anchored at `#outcome` for the
 * case strip's "Approved loss".
 */
export function LinksPage() {
  const { rca, readOnly, closed } = useCaseWorkspace();
  const { timezone } = useRcaFormat();
  const links = useRcaLinks(rca.id);
  useScrollToOutcome(!links.isLoading);
  return (
    <div className="space-y-4">
      <CaseCard title="Links" help={LINKS_HELP} testId="links-card">
        <LinksTab rcaId={rca.id} timezone={timezone} closed={closed} />
      </CaseCard>
      {!readOnly && (
        <CaseCard title="Add a link" testId="add-link-card">
          <AddLinkForm rcaId={rca.id} />
        </CaseCard>
      )}
      <OutcomePanel rcaId={rca.id} id={OUTCOME_ANCHOR} />
    </div>
  );
}
