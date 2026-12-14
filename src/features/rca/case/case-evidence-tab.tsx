import { useRcaLinks } from '@/api/v2/queries/rca-cases';
import { useScrollToHash } from '@/features/ux-kit/use-scroll-to-hash';
import { useCaseWorkspace } from './case-context';
import { EvidenceListPage } from './evidence/evidence-list-page';
import { LinksPage } from './links/links-page';

/** DOM id of the linked records on the Evidence tab: the label row's "(+n)" and the old `/links` open `…/evidence#links`. */
export const LINKS_ANCHOR = 'links';

/**
 * The Evidence tab (owner P03 D8): what we know — the evidence items, then the records the investigation is linked to
 * (events, approved loss lines, occurrences, work orders; the first evidence of what happened). The sections' insides
 * are the Evidence and Links pages' own.
 */
export function CaseEvidenceTab() {
  const { rca } = useCaseWorkspace();
  const links = useRcaLinks(rca.id);
  useScrollToHash(!links.isLoading);
  return (
    <div className="space-y-4">
      <EvidenceListPage />
      <div id={LINKS_ANCHOR} className="scroll-mt-24">
        <LinksPage />
      </div>
    </div>
  );
}
