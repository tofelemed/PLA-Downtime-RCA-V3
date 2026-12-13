import { Link } from 'react-router-dom';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { Section } from '@/features/ux-kit/page-layout';
import { useSiteWords } from '@/features/ux-kit/use-shows-sites';
import { MasterDataLayout } from '../components/master-data-layout';
import { visibleMasterDataSections } from '../components/master-data-sections';
import { LINK_CLASS } from '@/features/ux-kit/link-class';

/**
 * `/master-data` for a user who is not a master-data administrator but writes one of its reliability
 * pages (e.g. a manager approver or a reliability engineer): the pages the user may open, nothing else.
 */
export function ReachablePagesOverview() {
  const capabilities = useCapabilities();
  const words = useSiteWords();
  const pages = visibleMasterDataSections(capabilities).filter((s) => !s.end);
  return (
    <MasterDataLayout title="Master data" description="Equipment setup, code libraries and the plant-data pages your role can reach." alsoAllowed={capabilities.canReachMasterData}>
      <Section title="Your pages">
        <ul className="space-y-1 text-sm" aria-label="Master data pages you can open">
          {pages.map((page) => (
            <li key={page.to}>
              <Link className={LINK_CLASS} to={page.to}>{page.label}</Link> — {words(page.text)}
            </li>
          ))}
        </ul>
      </Section>
    </MasterDataLayout>
  );
}
