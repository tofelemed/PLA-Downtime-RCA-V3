import { AddLinkForm } from '../../links/add-link-form';
import { LinksTab } from '../../links/links-tab';
import { useRcaFormat } from '../../use-rca-format';
import { useCaseWorkspace } from '../case-context';
import { CaseCard } from '../components/case-card';
import { LINKS_HELP } from './links-help';

/**
 * The linked records of the Evidence tab (page 19 rulings 39–40; P03 D8): what the investigation is linked to, each link
 * with its evidence package; "Add a link" as its own card for writers on an open investigation. The outcome moved to
 * Overview (P03 D8).
 */
export function LinksPage() {
  const { rca, readOnly, closed } = useCaseWorkspace();
  const { timezone } = useRcaFormat();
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
    </div>
  );
}
